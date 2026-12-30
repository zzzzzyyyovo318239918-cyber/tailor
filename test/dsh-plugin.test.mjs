import test from 'node:test';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { dynamicProfileStore } from '../dist/dynamic-profile.js';
import { buildUiState } from '../dist/ui.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/cli.js';
import { VERSION } from '../dist/index.js';
import {
  HEALTH_PATH,
  PROFILE_PATH,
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
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome,
    TAILOR_PROFILE_HOME: path.join(root, 'profile-home'), TAILOR_PILOT_HOME: path.join(root, 'pilot-home') };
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
  assert.doesNotMatch(client, /innerHTML|dangerouslySetInnerHTML/i);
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

test('DSH overview shortcuts, localized search, reset and keyboard navigation share panel state', async () => {
  const t = makeEnv();
  for (const args of [['init'], ['add', 'First', '--category', 'communication'],
    ['add', 'Second', '--category', 'workflow'], ['disable', 'r-0002']]) {
    assert.equal(runCli(args, { env: t.env, cwd: t.root }).exitCode, 0);
  }
  const data = buildUiState({ home: t.home, env: t.env, cwd: t.root });
  // Exercise the registered panel with host hooks and element props, without a DOM or React dependency.
  let panel, effect, cursor, nodes, focus;
  const slots = [];
  const React = {
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], (v) => { slots[i] = typeof v === 'function' ? v(slots[i]) : v; }];
    },
    useEffect(fn) { effect = fn; },
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    createElement(type, props = {}, ...children) {
      if (typeof type === 'function') return type(props);
      const node = { ...props, tag: type, children, focus() { focus = node; } };
      if (node.ref) {
        node.ref.current = node;
        node.querySelectorAll = () => nodes.filter(n => n.role === 'tab');
      }
      nodes.push(node);
      return node;
    },
  };
  const window = { __ModuleLoader__: { load({ factory }) {
    factory(() => React).apply({ slots: {
      inject: (_, register) => register(),
      register: (slot, component) => { if (slot.name === 'main') panel = component; },
    } });
  } } };
  vm.runInNewContext(fs.readFileSync(path.join(PLUGIN_DIR, 'client.js'), 'utf8'), {
    window, fetch: async () => ({ ok: true, text: async () => JSON.stringify(data) }),
  });
  function render() { nodes = []; cursor = 0; panel(); }
  const ids = () => nodes.filter(n => n.className === 'mono rule-id').map(n => n.children[0]);
  render();
  effect();
  await new Promise(resolve => setImmediate(resolve));
  render();
  nodes.filter(n => n.className === 'jump')[1].onClick();
  render();
  assert.deepEqual(ids(), ['r-0002']);
  nodes.find(n => n.tag === 'input').onChange({ target: { value: '沟通' } });
  render();
  assert.deepEqual(ids(), []);
  nodes.find(n => n.children[0] === '清除筛选').onClick();
  assert.equal(focus.tag, 'input');
  render();
  assert.deepEqual(ids(), ['r-0001', 'r-0002']);
  nodes.find(n => n.tag === 'input').onChange({ target: { value: '流程' } });
  render();
  assert.deepEqual(ids(), ['r-0002']);
  nodes.find(n => n.tabIndex === 0).onKeyDown({ key: 'Home', preventDefault() {} });
  render();
  nodes.find(n => n.className === 'jump').onClick();
  render();
  assert.deepEqual(ids(), ['r-0001']);
  assert.equal(focus.id, 'tailor-tab-rules');
  nodes.find(n => n.tag === 'select' && n.value === 'zh').onChange({ target: { value: 'en' } });
  render();
  assert.ok(nodes.some(n => n.children[0] === 'Clear filters'));
  assert.ok(nodes.some(n => n.children[0] === 'First'));
  assert.equal(nodes.find(n => n.role === 'switch')['aria-checked'], true);
  for (const label of ['Overview', 'Rules', 'Growth', 'Health', 'Manual']) {
    nodes.find(n => n.role === 'tab' && n.children[0] === label).onClick();
    render();
    assert.ok(!nodes.some(n => n.children.some(c => typeof c === 'string' && /[\u4e00-\u9fff]/.test(c) && c !== '简体中文')));
  }
});

test('DSH rule switch requires local same-origin JSON and returns current state', async () => {
  const t = makeEnv();
  for (const args of [['init'], ['add', 'First', '--category', 'communication']]) {
    assert.equal(runCli(args, { env: t.env, cwd: t.root }).exitCode, 0);
  }
  const server = await startHandler({ ...t, cwd: t.root, tailorDir: REPO_DIR });
  try {
    const snapshot = await fetch(server.base + STATE_PATH);
    const session = snapshot.headers.get('X-Tailor-Session');
    assert.ok(session);
    const headers = { origin: server.base, 'X-Tailor-Panel': 'rule', 'Content-Type': 'application/json', 'X-Tailor-Session': session };
    const post = (rule, enabled, changes = {}) => fetch(server.base + ROUTE_PREFIX + '/api/rule', {
      method: 'POST', headers: { ...headers, ...changes },
      body: JSON.stringify({ id: rule.id, enabled, updated: rule.updated }),
    });
    const [rule] = (await snapshot.json()).rules;
    assert.equal((await post(rule, false, { 'X-Tailor-Session': '' })).status, 403);
    assert.equal((await post(rule, false, { origin: 'dsh-app://app', 'X-Tailor-Session': '' })).status, 403);
    assert.equal((await post(rule, false, { origin: 'https://example.com' })).status, 403);
    assert.equal((await post(rule, false, { 'X-Tailor-Panel': '' })).status, 403);
    assert.equal((await post(rule, 'false')).status, 400);
    const disabled = await (await post(rule, false)).json();
    assert.equal(disabled.counts.active_rules, 0);
    assert.equal((await post(disabled.rules[0], true, { origin: 'dsh-app://other' })).status, 403);
    const enabled = await (await post(disabled.rules[0], true, { origin: 'dsh-app://app', 'X-Tailor-Session': session })).json();
    assert.equal(enabled.counts.active_rules, 1);
  } finally {
    await server.close();
  }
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
    assert.equal(state.version, VERSION);
    assert.equal(state.home, t.home);
    assert.equal(state.counts.active_rules, 0);
    assert.equal(state.rules.length, 0);
    assert.ok(state.report && state.prune && state.doctor && state.dynamic_profile);
    assert.equal('profile' in state, false);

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

test('DSH Manual keeps bilingual dual-zone drafts, UTF-8 budget bars, full history and no approval UI', async () => {
  async function mountPanel(data, fetchImpl) {
    let panel, effect, cursor, nodes;
    let slots = [];
    const components = new Map();
    const React = {
      useState(initial) {
        const i = cursor++;
        if (!(i in slots)) slots[i] = initial;
        const state = slots;
        return [state[i], (v) => { state[i] = typeof v === 'function' ? v(state[i]) : v; }];
      },
      useEffect(fn) { effect = fn; },
      useRef(value) {
        const i = cursor++;
        if (!(i in slots)) slots[i] = { current: value };
        return slots[i];
      },
      useCallback: (fn) => fn,
      useMemo: (fn) => fn(),
      createElement(type, props = {}, ...children) {
        if (typeof type === 'function') {
          // Hook state belongs to the keyed component, never to a sibling or another tab.
          const parent = slots, position = cursor;
          const key = type.name + ':' + (props?.key || '');
          if (!components.has(key)) components.set(key, []);
          slots = components.get(key);
          cursor = 0;
          try { return type(props); }
          finally { slots = parent; cursor = position; }
        }
        const node = { ...props, tag: type, children, focus() {} };
        if (typeof node.ref === 'function') node.ref(node);
        else if (node.ref) {
          node.ref.current = node;
          node.querySelectorAll = () => nodes.filter(n => n.role === 'tab');
        }
        nodes.push(node);
        return node;
      },
    };
    const window = { __ModuleLoader__: { load({ factory }) {
      factory(() => React).apply({ slots: {
        inject: (_, register) => register(),
        register: (slot, component) => { if (slot.name === 'main') panel = component; },
      } });
    } } };
    vm.runInNewContext(fs.readFileSync(path.join(PLUGIN_DIR, 'client.js'), 'utf8'), {
      window,
      TextEncoder,
      fetch: fetchImpl ?? (async () => ({
        ok: true,
        headers: { get: () => 'sess-1' },
        text: async () => JSON.stringify(data),
        json: async () => data,
      })),
    });
    const render = () => { nodes = []; cursor = 0; panel(); return nodes; };
    render();
    effect();
    await new Promise(resolve => setImmediate(resolve));
    return { render };
  }

  function hasText(list, text) {
    return list.some(n => n.children.some(c => c === text));
  }

  const t = makeEnv();
  const env = t.env;
  assert.equal(runCli(['init'], { env, cwd: t.root }).exitCode, 0);
  const store = dynamicProfileStore(env.TAILOR_PROFILE_HOME, env, t.root);
  const snapshot = () => buildUiState({ home: t.home, env, cwd: t.root });
  const posts = [];
  const { render } = await mountPanel(snapshot(), async (url, init) => {
    if (url === PROFILE_PATH) {
      posts.push(init);
      try { store.apply(JSON.parse(init.body)); }
      catch { return { ok: false, status: 409 }; }
    }
    return {
      ok: true,
      headers: { get: () => 'sess-1' },
      text: async () => JSON.stringify(snapshot()),
      json: async () => snapshot(),
    };
  });
  const byId = id => render().find(n => n.id === id);
  for (const tab of ['overview', 'rules', 'growth', 'health', 'profile']) {
    byId('tailor-tab-' + tab).onClick();
    const charts = render().filter(n => n.tag === 'svg' && n.role === 'img');
    assert.ok(charts.length >= 2, tab);
    for (const chart of charts) {
      assert.ok(chart.viewBox && chart['aria-label']);
      assert.equal(chart.children[0].tag, 'title');
      assert.equal(chart.children[0].children[0], chart['aria-label']);
      assert.doesNotMatch(JSON.stringify(chart), /NaN|Infinity/);
    }
  }
  const inputUser = (card, value) => byId('dp-text-user-' + card).onChange({ target: { value } });
  const inputAi = (card, value) => byId('dp-text-ai-' + card).onChange({ target: { value } });
  const refresh = async () => {
    render().find(n => n.children[0] === 'Refresh').onClick();
    await new Promise(resolve => setImmediate(resolve));
  };
  byId('tailor-tab-profile').onClick();
  const initial = render();
  assert.equal(initial.filter(n => n.tag === 'svg' && n['aria-label']?.endsWith('/ 1800')).length, 2);
  assert.ok(hasText(initial, '动态用户画像'));
  assert.equal(initial.filter(n => n.className === 'dp-topic').length, 4);
  assert.equal(initial.filter(n => n.className === 'dp-zone').length, 8);
  assert.equal(initial.filter(n => n.className === 'dp-budget-item').length, 2);
  assert.equal(initial.filter(n => n.tag === 'select').length, 1); // Language only
  assert.ok(hasText(initial, '我的说明'));
  assert.ok(hasText(initial, 'AI 自动画像'));
  assert.ok(!initial.some(n => n.id?.includes('copy-prompt') || n.id?.includes('merge-') || n.id?.includes('accept-')));
  for (const card of snapshot().dynamic_profile.catalog.cards) {
    assert.ok(hasText(initial, card.zh));
    assert.ok(hasText(initial, card.descriptionZh));
  }

  byId('dp-edit-user-background').onClick();
  for (const value of ['  ', 'a\0b', '\ud800', '😀'.repeat(151), '界'.repeat(201)]) {
    inputUser('background', value);
    assert.ok(byId('dp-save-user-background').disabled);
  }
  const exact600 = '😀'.repeat(149) + '\nABC'; // 596 + 1 + 3 = 600 B
  inputUser('background', ' ' + exact600.replace('\n', '\r\n') + ' ');
  assert.match(byId('dp-count-user-background').children[0], /600 \/ 600 B/);
  assert.equal(byId('dp-save-user-background').disabled, false);
  byId('dp-cancel-user-background').onClick();

  byId('dp-edit-user-background').onClick();
  byId('dp-edit-user-cognition').onClick();
  inputUser('cognition', 'Unrelated draft');
  byId('tailor-tab-overview').onClick();
  byId('tailor-tab-profile').onClick();
  const literal = '</script><img src=x onerror=alert(1)>';
  inputUser('background', literal);
  render().find(n => n.tag === 'select' && n.value === 'zh').onChange({ target: { value: 'en' } });
  await refresh();
  const english = render();
  assert.ok(hasText(english, 'Dynamic user profile'));
  assert.ok(hasText(english, 'My notes'));
  assert.ok(hasText(english, 'AI auto-profile'));
  for (const card of snapshot().dynamic_profile.catalog.cards) {
    assert.ok(hasText(english, card.en));
    assert.ok(hasText(english, card.descriptionEn));
  }
  assert.ok(!english.some(n => n.children.some(c => typeof c === 'string' && /[\u4e00-\u9fff]/.test(c) && c !== '简体中文')));
  assert.equal(byId('dp-text-user-background').value, literal);
  assert.equal(posts.length, 0);

  const save = byId('dp-save-user-background');
  await Promise.all([save.onClick(), save.onClick()]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].method, 'POST');
  assert.equal(posts[0].headers['X-Tailor-Panel'], 'profile');
  assert.equal(posts[0].headers['X-Tailor-Session'], 'sess-1');
  assert.deepEqual(JSON.parse(posts[0].body), {
    card: 'background', action: 'user-save', explicitConfirmation: true, text: literal, baseRevision: 0,
  });
  assert.ok(hasText(render(), literal));
  assert.equal(render().some(n => n.tag === 'img'), false);
  assert.equal(byId('dp-text-user-cognition').value, 'Unrelated draft');
  assert.equal(snapshot().dynamic_profile.revisions.cognition.user, 0);
  byId('dp-cancel-user-cognition').onClick();

  const originalUserId = snapshot().dynamic_profile.entries[0].id;
  byId('dp-edit-user-background').onClick();
  inputUser('background', 'Revised user note');
  await byId('dp-save-user-background').onClick();
  const beforeCompare = posts.length;
  render().find(n => n.children[0] === 'Show changes from previous version').onClick();
  const parts = render().filter(n => n.className?.startsWith('dp-diff-'));
  assert.equal(parts.filter(n => n.tag !== 'ins').map(n => n.children[0]).join(''), literal);
  assert.equal(parts.filter(n => n.tag !== 'del').map(n => n.children[0]).join(''), 'Revised user note');
  render().find(n => n.children[0] === 'Original text').onClick();
  assert.equal(posts.length, beforeCompare);
  assert.ok(!render().some(n => n.tag === 'img' || n.tag === 'del'));
  await byId('dp-clear-user-background').onClick();
  assert.equal(snapshot().dynamic_profile.totals.activeUser, 0);
  byId('dp-restore-' + originalUserId).onClick();
  assert.equal(byId('dp-text-user-background').value, literal);
  await byId('dp-save-user-background').onClick();
  assert.equal(JSON.parse(posts.at(-1).body).restoreId, originalUserId);

  // AI auto-profile renders basis, supports user edit, clear, restore from AI history, and subsequent AI update.
  const ai1 = store.apply({
    action: 'ai-update', card: 'background', baseRevision: 0,
    text: 'Familiar with TypeScript.', basis: 'Worked on TS modules.', originId: randomUUID(),
  });
  await refresh();
  assert.ok(hasText(render(), 'Familiar with TypeScript.'));
  assert.ok(render().some(n => n.textContent === 'Basis · Worked on TS modules.'));
  byId('dp-edit-ai-background').onClick();
  inputAi('background', 'Familiar with TypeScript and Node.');
  await byId('dp-save-ai-background').onClick();
  assert.equal(JSON.parse(posts.at(-1).body).action, 'ai-save');
  await byId('dp-clear-ai-background').onClick();
  assert.equal(JSON.parse(posts.at(-1).body).action, 'ai-clear');
  assert.equal(snapshot().dynamic_profile.totals.activeAi, 0);
  // Restore from AI-authored history item opens AI draft without writing until Save.
  byId('dp-restore-' + ai1.id).onClick();
  assert.equal(byId('dp-text-ai-background').value, 'Familiar with TypeScript.');
  await byId('dp-save-ai-background').onClick();
  assert.equal(JSON.parse(posts.at(-1).body).restoreId, ai1.id);
  // Verify English mode has zero stray Chinese even with full history rendered.
  assert.ok(!render().some(n => n.children.some(c => typeof c === 'string' && /[\u4e00-\u9fff]/.test(c) && c !== '简体中文')));

  // A write on another host must not silently rebase an open draft.
  byId('dp-edit-user-background').onClick();
  inputUser('background', 'Keep this draft');
  store.apply({
    card: 'background', action: 'user-save', explicitConfirmation: true,
    baseRevision: snapshot().dynamic_profile.revisions.background.user, text: 'Another host',
  });
  await byId('dp-save-user-background').onClick();
  assert.ok(render().some(n => n.role === 'alert'));
  await refresh();
  assert.equal(byId('dp-text-user-background').value, 'Keep this draft');
  assert.ok(byId('dp-save-user-background').disabled);
  assert.ok(hasText(render(), 'Another host'));

  const noSession = await mountPanel(snapshot(), async () => ({
    ok: true, text: async () => JSON.stringify(snapshot()),
  }));
  noSession.render().find(n => n.id === 'tailor-tab-profile').onClick();
  assert.equal(noSession.render().some(n => n.id?.startsWith('dp-edit-')), false);
  assert.ok(hasText(noSession.render(), '只读'));
  const long = snapshot();
  long.dynamic_profile.entries = Array.from({ length: 40 }, (_, i) => ({
    id: String(i), card: 'background', zone: 'user', actor: 'user', state: i === 39 ? 'active' : 'history',
    text: 'revision-' + i, archiveReason: 'user-updated',
  }));
  const archive = await mountPanel(long);
  archive.render().find(n => n.id === 'tailor-tab-profile').onClick();
  assert.equal(archive.render().filter(n => n.tag === 'ins').length, 8);
  archive.render().find(n => n.children[0] === '对比视图').onClick();
  assert.equal(archive.render().filter(n => n.tag === 'ins').length, 9);

  for (const patch of [
    { status: 'legacy' },
    { status: 'unavailable' },
    { status: 'ready', version: 2 },
  ]) {
    const state = snapshot();
    Object.assign(state.dynamic_profile, patch);
    const readonly = await mountPanel(state);
    readonly.render().find(n => n.id === 'tailor-tab-profile').onClick();
    const nodes = readonly.render();
    assert.equal(nodes.some(n => n.id?.startsWith('dp-edit-')), false);
    assert.ok(nodes.some(n => n.role === 'alert'));
    assert.ok(hasText(nodes, '只读'));
  }
});

test('DSH profile endpoint enforces v3 security guards and writes only to TAILOR_PROFILE_HOME', async () => {
  const t = makeEnv();
  const profileHome = path.join(t.root, 'profile-home');
  const env = { ...t.env, TAILOR_PROFILE_HOME: profileHome };
  assert.equal(runCli(['init'], { env, cwd: t.root }).exitCode, 0);
  assert.equal(runCli(['add', 'Untouched formal rule.'], { env, cwd: t.root }).exitCode, 0);
  const tailorBefore = filesSnapshot(t.home);
  const server = await startHandler({ home: t.home, env, cwd: t.root, tailorDir: REPO_DIR });
  try {
    const snapRes = await fetch(server.base + STATE_PATH);
    const session = snapRes.headers.get('X-Tailor-Session');
    assert.ok(session);
    const headers = { origin: server.base, 'X-Tailor-Panel': 'profile', 'Content-Type': 'application/json', 'X-Tailor-Session': session };
    const post = (body, extraHeaders = {}) => fetch(server.base + PROFILE_PATH, {
      method: 'POST',
      headers: { ...headers, ...extraHeaders },
      body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
    const base = { card: 'background', baseRevision: 0, explicitConfirmation: true };
    const save = { ...base, action: 'user-save', text: '图'.repeat(200) }; // exact 600 UTF-8 bytes
    for (const changes of [
      { origin: 'dsh-app://app', 'X-Tailor-Session': '' }, { 'X-Tailor-Session': 'expired' },
      { origin: 'https://example.com' }, { 'X-Tailor-Panel': 'rule' }, { 'Content-Type': 'text/plain' },
    ]) assert.equal((await post(save, changes)).status, 403);
    for (const body of [
      { ...save, explicitConfirmation: false }, { ...save, profileHome: t.root }, { ...save, text: 'z'.repeat(601) },
      { ...base, action: 'save', text: 'Legacy v2' },
      { action: 'set', dimension: 'communication', key: 'length', value: 'concise', explicitConfirmation: true },
      { action: 'ack-nudge' },
      { card: 'background', baseRevision: 0, action: 'ai-update', text: 'Example', basis: 'Example', originId: randomUUID() },
      '{bad-json',
      Buffer.concat([Buffer.from(JSON.stringify({ ...save, text: '' }).slice(0, -2)), Buffer.of(0xff), Buffer.from('"}')]),
    ]) assert.equal((await post(body)).status, 400);
    const encoded = JSON.stringify(save);
    const padded = encoded + ' '.repeat(8192 - Buffer.byteLength(encoded));
    assert.equal((await post(padded + ' ')).status, 413);
    assert.equal(fs.existsSync(profileHome), false);
    const setRes = await post(padded, { origin: 'dsh-app://app' });
    assert.equal(setRes.status, 200);
    const afterSet = (await setRes.json()).dynamic_profile;
    assert.equal(afterSet.totals.activeUser, 1);
    assert.equal(afterSet.entries[0].text, save.text);
    assert.deepEqual(afterSet.grants, []);
    assert.equal(afterSet.writeEnabled, false);
    const saved = filesSnapshot(profileHome);
    assert.equal((await post(save)).status, 409);
    assert.deepEqual(filesSnapshot(profileHome), saved);

    const id = afterSet.entries[0].id;
    const clearRes = await post({ ...base, action: 'user-clear', id, baseRevision: 1 });
    assert.equal(clearRes.status, 200);
    const afterClear = (await clearRes.json()).dynamic_profile;
    assert.equal(afterClear.totals.history, 1);
    assert.equal(afterClear.entries[0].archiveReason, 'user-cleared');
    const restored = await post({ ...save, restoreId: id, baseRevision: 2 });
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).dynamic_profile.totals.activeUser, 1);
    assert.deepEqual(filesSnapshot(t.home), tailorBefore);
    assert.equal(fs.existsSync(env.TAILOR_PILOT_HOME), false);
  } finally {
    await server.close();
  }
});

test('GET routes enforce Host header and loopback remoteAddress without leaking session tokens', async () => {
  const t = makeEnv();
  assert.equal(runCli(['init'], { env: t.env, cwd: t.root }).exitCode, 0);
  const options = { home: t.home, tailorDir: REPO_DIR, cwd: t.root, env: t.env };
  const server = await startHandler(options);
  const port = new URL(server.base).port;
  const rawGet = (route, host) => new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: route,
      method: 'GET',
      headers: host === undefined ? {} : { host },
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) }));
    });
    req.on('error', reject);
    req.end();
  });
  try {
    for (const route of [STATE_PATH, HEALTH_PATH]) {
      for (const badHost of ['evil.example:1234', '127.0.0.1.evil.example:1234']) {
        const res = await rawGet(route, badHost);
        assert.equal(res.status, 403, `${route} must reject Host: ${badHost}`);
        assert.equal(res.body.error, 'Host');
        assert.equal(res.headers['x-tailor-session'], undefined);
      }
      const ok = await rawGet(route, `localhost:${port}`);
      assert.equal(ok.status, 200);
    }
  } finally {
    await server.close();
  }

  const handler = createRouteHandler(options);
  const invoke = async (remoteAddress, host, route = STATE_PATH) => {
    let status;
    let headers = {};
    let body = '';
    const req = {
      method: 'GET',
      url: route,
      headers: host === undefined ? {} : { host },
      socket: { remoteAddress },
    };
    const res = {
      writableEnded: false,
      destroyed: false,
      writeHead(code, extra) { status = code; headers = extra; },
      end(chunk) { body = chunk ? chunk.toString('utf8') : ''; this.writableEnded = true; },
    };
    await handler(req, res);
    return { status, headers, body: JSON.parse(body) };
  };
  for (const addr of ['192.168.1.50', undefined]) {
    const res = await invoke(addr, '127.0.0.1:7575');
    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'Local only');
    assert.equal(res.headers['X-Tailor-Session'], undefined);
  }
  const missingHost = await invoke('127.0.0.1', undefined);
  assert.equal(missingHost.status, 403);
  assert.equal(missingHost.body.error, 'Host');
  assert.equal(missingHost.headers['X-Tailor-Session'], undefined);
  for (const addr of ['::1', '::ffff:127.0.0.1']) {
    const ok = await invoke(addr, '[::1]:7575', HEALTH_PATH);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.ok, true);
  }
});
