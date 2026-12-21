import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/cli.js';
import {
  HEALTH_PATH,
  ROUTE_PREFIX,
  STATE_PATH,
  createRouteHandler,
  resolvePluginOptions,
} from '../dsh-plugin/host.js';
import * as hostPlugin from '../dsh-plugin/index.js';

const REPO_DIR = fileURLToPath(new URL('..', import.meta.url));
const PLUGIN_DIR = path.join(REPO_DIR, 'dsh-plugin');

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-dsh-plugin-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  delete env.DSH_AGENTS_HOME;
  delete env.TAILOR_DIR;
  return { root, home, userHome, env };
}

function startHandler(options) {
  const handler = createRouteHandler(options);
  const server = http.createServer((req, res) => handler(req, res));
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const base = `http://127.0.0.1:${address.port}`;
      resolve({
        base,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

function filesSnapshot(dir) {
  const result = {};
  if (!fs.existsSync(dir)) return result;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) result[name + '/'] = filesSnapshot(full);
    else result[name] = fs.readFileSync(full, 'utf8');
  }
  return result;
}

test('plugin manifest, locales, icon and client entry are valid', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-tailor-panel');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-layout'));
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar'));
  for (const [key, value] of Object.entries(pkg.exports)) {
    if (key === './locale/*.json') continue;
    assert.ok(fs.existsSync(path.join(PLUGIN_DIR, value)), `exports ${key} -> ${value} must exist`);
  }
  assert.ok(fs.existsSync(path.join(PLUGIN_DIR, 'cordis.patch.yml')));
  assert.match(fs.readFileSync(path.join(PLUGIN_DIR, 'cordis.patch.yml'), 'utf8'), /name: 'dsh-tailor-panel'/);
  const icon = fs.statSync(path.join(PLUGIN_DIR, 'icon.svg'));
  assert.ok(icon.size > 0 && icon.size <= 256 * 1024, 'icon must be a non-empty image under 256 KiB');
  for (const locale of ['en.json', 'zh.json']) {
    const data = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'locale', locale), 'utf8'));
    assert.ok(typeof data.meta.title === 'string' && data.meta.title.length > 0);
    assert.ok(typeof data.meta.description === 'string' && data.meta.description.length > 0);
    assert.ok(typeof data.meta.detail === 'string' && data.meta.detail.length > 0);
  }

  const clientPath = path.join(PLUGIN_DIR, 'client.js');
  const client = fs.readFileSync(clientPath, 'utf8');
  assert.match(client, /window\.__ModuleLoader__\.load\(/);
  assert.match(client, /id: 'dsh-tailor-panel'/);
  assert.match(client, /ctx\.slots\.inject\('main'/);
  assert.match(client, /name: 'main'/);
  assert.match(client, /key: 'tailor'/);
  assert.match(client, /ctx\.slots\.inject\('sidebar\.panellist'/);
  assert.match(client, /name: 'sidebar\.panellist'/);
  assert.match(client, /id: 'tailor'/);
  assert.ok(!/innerHTML\s*=/.test(client), 'client must not assign innerHTML');
  assert.ok(!/https?:\/\//.test(client), 'client must not load external assets');
  const check = spawnSync(process.execPath, ['--check', clientPath], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
});

test('host plugin registers a prefix route on webServer through ctx.effect', () => {
  assert.equal(hostPlugin.name, 'dsh-tailor-panel');
  assert.deepEqual(hostPlugin.inject, ['webServer']);
  const calls = [];
  const ctx = {
    webServer: {
      register(spec) {
        calls.push(spec);
        return () => {
          spec.disposed = true;
        };
      },
    },
    effect(fn, label) {
      assert.equal(typeof label, 'string');
      return fn();
    },
  };
  hostPlugin.apply(ctx, {});
  assert.equal(calls.length, 1);
  assert.equal(calls[0].kind, 'prefix');
  assert.equal(calls[0].path, ROUTE_PREFIX);
  assert.equal(typeof calls[0].handler, 'function');
});

test('resolvePluginOptions finds the repo build and honors overrides', () => {
  const env = { TAILOR_HOME: path.join(os.tmpdir(), 'tailor-env-home'), TAILOR_DIR: REPO_DIR };
  const options = resolvePluginOptions({}, env, REPO_DIR);
  assert.equal(options.home, path.resolve(env.TAILOR_HOME));
  assert.equal(options.tailorDir, path.resolve(REPO_DIR));
  assert.ok(fs.existsSync(path.join(options.tailorDir, 'dist', 'ui.js')));
  const config = resolvePluginOptions({ home: path.join(REPO_DIR, 'custom-home'), tailorDir: REPO_DIR }, {}, REPO_DIR);
  assert.equal(config.home, path.join(REPO_DIR, 'custom-home'));
  assert.equal(config.tailorDir, path.resolve(REPO_DIR));
});

test('state route serves read-only UI state, health, 405 and 404', async () => {
  const t = makeEnv();
  const init = runCli(['init'], { env: t.env, cwd: t.root });
  assert.equal(init.exitCode, 0, init.stderr);
  const options = { home: t.home, tailorDir: REPO_DIR, cwd: t.root, env: t.env };
  const before = filesSnapshot(t.root);
  const server = await startHandler(options);
  try {
    const health = await fetch(`${server.base}${HEALTH_PATH}`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('cache-control'), 'no-store');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    const healthBody = await health.json();
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.service, 'dsh-tailor-panel');
    assert.equal(healthBody.home, t.home);

    const stateRes = await fetch(`${server.base}${STATE_PATH}`);
    assert.equal(stateRes.status, 200);
    assert.match(stateRes.headers.get('content-type'), /^application\/json/);
    const state = await stateRes.json();
    assert.equal(state.version, '0.2.0');
    assert.equal(state.home, t.home);
    assert.equal(state.counts.active_rules, 0);
    assert.equal(state.rules.length, 0);
    assert.ok(state.report && state.prune && state.doctor && state.profile);

    const post = await fetch(`${server.base}${STATE_PATH}`, { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('allow'), 'GET');
    assert.equal((await post.json()).error, 'Method not allowed.');

    const missing = await fetch(`${server.base}${ROUTE_PREFIX}/nope`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'Not found.');
  } finally {
    await server.close();
  }
  assert.deepEqual(filesSnapshot(t.root), before, 'state route must not write anything');
});

test('state route reports a friendly error for uninitialized home and missing build', async () => {
  const t = makeEnv();
  const uninit = await startHandler({ home: t.home, tailorDir: REPO_DIR, cwd: t.root, env: t.env });
  try {
    const res = await fetch(`${uninit.base}${STATE_PATH}`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.match(body.error, /not initialized/);
  } finally {
    await uninit.close();
  }

  const emptyDir = path.join(t.root, 'empty-tailor');
  fs.mkdirSync(emptyDir, { recursive: true });
  const missingBuild = await startHandler({ home: t.home, tailorDir: emptyDir, cwd: t.root, env: t.env });
  try {
    const res = await fetch(`${missingBuild.base}${STATE_PATH}`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.match(body.error, /Tailor UI build not found/);
  } finally {
    await missingBuild.close();
  }
});
