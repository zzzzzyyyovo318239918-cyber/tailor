import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runCli } from '../dist/cli.js';
import { matchUi, UI_ASSETS } from '../dist/install-ui.js';
import { runManager } from '../dist/ui-hosts.js';

const windows = process.platform === 'win32';
const pkg = fileURLToPath(new URL('../', import.meta.url));
const dshSource = path.join(pkg, 'dsh-plugin');
const id = 'tailor@tailor-local';
function fixture(bins = ['dsh', 'claude', 'codex', 'agy', 'tailor']) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor panel 测试 '));
  const env = { PATH: cwd, HOME: cwd, USERPROFILE: cwd, LOCALAPPDATA: cwd,
    DSH_HOME: path.join(cwd, 'dsh-home'), TAILOR_HOME: path.join(cwd, 'tailor-home'),
    CODEX_HOME: path.join(cwd, 'codex-home'), CLAUDE_CONFIG_DIR: path.join(cwd, 'claude-home') };
  if (windows) env.SystemRoot = process.env.SystemRoot;
  for (const name of bins) {
    const file = path.join(cwd, name + (windows ? '.cmd' : ''));
    fs.writeFileSync(file, windows ? '@echo off\r\necho called > sentinel\r\n' : '#!/bin/sh\n: > sentinel\n', { mode: 0o755 });
  }
  const ctx = { cwd, env };
  return { ...ctx, run: (...args) => runCli(['install-ui', ...args], ctx) };
}

test('discovery maps all panels from another cwd without running managers or initializing homes', () => {
  const f = fixture();
  const before = fs.readdirSync(f.cwd);
  const result = f.run('--json');
  assert.equal(result.exitCode, 0);
  const [dsh, claude, codex, ag] = JSON.parse(result.stdout);
  assert.equal(dsh.source, dshSource);
  assert.match(dsh.panel, /sidebar/);
  assert.match(claude.panel, /\/tailor/);
  assert.match(codex.panel, /Open settings/);
  assert.equal(codex.status, windows ? 'ready' : 'failed');
  assert.equal(ag.status, 'ready');
  assert.match(ag.cli, /agy(\.cmd)?$/);
  assert.equal(ag.source, path.join(pkg, 'antigravity-plugin'));
  assert.equal(f.run('--dry-run').installUi, undefined);
  assert.equal(f.run().installUi.matches.length, 4);
  const redirected = spawnSync(process.execPath, [path.join(pkg, 'dist/cli.js'), 'install-ui'],
    { cwd: f.cwd, env: f.env, input: 'yes\nyes\nyes\n', encoding: 'utf8' });
  assert.equal(redirected.status, 0);
  assert.match(redirected.stdout, /--apply/);
  assert.deepEqual(fs.readdirSync(f.cwd), before);
});

test('unknown, ambiguous and duplicate approvals fail before any manager can run', () => {
  const f = fixture();
  for (const args of [['--apply', 'dsh,all'], ['--apply', 'claude,claude-code'], ['--apply', ''],
    ['--apply', 'dsh', '--dry-run'], ['--apply', 'dsh', '--apply', 'claude'], ['--apply', '--json'],
    ['--dsh-profile', '../other'], ['--apply', 'toString'], ['--yes'], ['codex']]) {
    assert.equal(f.run(...args).exitCode, 1, args.join(' '));
  }
  assert.equal(fs.existsSync(path.join(f.cwd, 'sentinel')), false);
});

test('Windows npm shims keep spaces and ampersands inside a single argument', { skip: !windows }, () => {
  const f = fixture([]);
  const shim = path.join(f.cwd, 'sample & tool.cmd');
  fs.writeFileSync(shim, '@echo off\r\necho %2\r\n');
  assert.equal(runManager(shim, ['add', 'local & panel'], f).trim(), '"local & panel"');
  assert.throws(() => runManager(shim, ['%PATH%'], f), /Unsafe Windows/);
});

test('missing CLIs and desktop-only Antigravity give actionable fallback without execution', () => {
  const f = fixture(['claude', 'antigravity']);
  if (windows) {
    const app = path.join(f.cwd, 'Programs/Antigravity/Antigravity.exe');
    fs.mkdirSync(path.dirname(app), { recursive: true });
    fs.writeFileSync(app, '');
  }
  if (process.platform === 'darwin') f.env.TAILOR_DSH_BIN = 'invalid';
  const result = f.run('--apply', 'dsh,claude,antigravity', '--json');
  assert.equal(result.exitCode, 1);
  const rows = JSON.parse(result.stdout);
  assert.deepEqual(rows.map(m => m.status), [process.platform === 'darwin' ? 'failed' : 'missing', 'failed', 'missing']);
  if (windows) assert.match(rows[2].message, /Desktop app detected/);
  assert.match(rows[2].message, /TAILOR_AGY_BIN.*antigravity-plugin/);
  assert.match(rows[1].message, /PATH/);
  assert.ok(rows.every(m => m.fallback === 'tailor ui --port 0'));
  assert.equal(fs.existsSync(path.join(f.cwd, 'sentinel')), false);
});

test('DSH uses only the selected profile and verifies the bundle plus its local package link', () => {
  const f = fixture();
  let calls = 0;
  const manager = (file, args) => {
    calls++;
    assert.deepEqual(args, ['plugin', '--profile', 'web', 'add', dshSource]);
    const dir = path.join(f.env.DSH_HOME, 'profiles/web');
    fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dsh: { profile: { bundles: ['dsh-tailor-panel'] } } }));
    fs.symlinkSync(dshSource, path.join(dir, 'node_modules/dsh-tailor-panel'), 'junction');
    return '';
  };
  const run = () => matchUi(f, ['dsh'], 'web', manager)[0];
  assert.equal(run().status, 'installed');
  assert.equal(run().status, 'existing');
  assert.equal(calls, 1);
  assert.equal(fs.existsSync(path.join(f.env.DSH_HOME, 'profiles/desktop')), false);
  assert.equal(matchUi(f, ['dsh'], 'desktop', () => '')[0].status, 'failed');
});

for (const host of ['claude-code', 'codex']) {
  const codex = host === 'codex';
  test(host + ' registers a packaged marketplace once, checks enablement and skips a repeat', { skip: codex && !windows }, () => {
    const f = fixture();
    const source = path.join(pkg, codex ? 'codex-plugin' : 'claude-plugin');
    let market = false;
    let installed = false;
    const writes = [];
    const manager = (file, args) => {
      if (args[1] === 'marketplace' && args[2] === 'list') {
        const markets = market ? [{ name: 'tailor-local', [codex ? 'root' : 'path']: source }] : [];
        return JSON.stringify(codex ? { marketplaces: markets } : markets);
      }
      if (args[1] === 'list') {
        const list = installed ? [{ [codex ? 'pluginId' : 'id']: id, enabled: true }] : [];
        return JSON.stringify(codex ? { installed: list } : list);
      }
      writes.push(args);
      if (args[1] === 'marketplace') market = true;
      else installed = true;
      return '';
    };
    const run = () => matchUi(f, [host], 'desktop', manager)[0];
    assert.equal(run().status, 'installed');
    assert.equal(run().status, 'existing');
    assert.deepEqual(writes, [
      ['plugin', 'marketplace', 'add', source],
      codex ? ['plugin', 'add', id, '--json'] : ['plugin', 'install', id, '--scope', 'user'],
    ]);
  });
}

test('Claude user registration and project enablement are reported separately', () => {
  const f = fixture();
  const [result] = matchUi(f, ['claude-code'], 'desktop', (file, args) => {
    assert.ok(args.includes('list'));
    if (args[1] === 'marketplace') return JSON.stringify([{ name: 'tailor-local', path: path.join(pkg, 'claude-plugin') }]);
    return JSON.stringify([{ id, enabled: true, projectEnabled: false }]);
  });
  assert.equal(result.status, 'existing');
  assert.match(result.message, /not enabled for this project/);
  assert.ok(result.fallback);
});

test('another marketplace source, a disabled plugin and invalid manager replies never trigger installation', () => {
  const f = fixture();
  const calls = [];
  for (const [source, plugins] of [[f.cwd, []], [path.join(pkg, 'claude-plugin'), [{ id, enabled: false }]], [null, []]]) {
    const [result] = matchUi(f, ['claude-code'], 'desktop', (file, args) => {
      calls.push(args);
      if (!source) return 'not JSON';
      return JSON.stringify(args[1] === 'marketplace' ? [{ name: 'tailor-local', path: source }] : plugins);
    });
    assert.equal(result.status, 'failed');
  }
  assert.ok(calls.every(args => args.includes('list')));
});

test('one broken manager cannot abort other hosts, and an unconfirmed install is reported as failed', () => {
  const f = fixture();
  let attempted = false;
  const results = matchUi(f, ['dsh', 'claude-code', 'antigravity'], 'desktop', (file, args) => {
    if (args[1] === '--profile') throw new Error('profile in use');
    if (args[1] === 'marketplace') return JSON.stringify([{ name: 'tailor-local', path: path.join(pkg, 'claude-plugin') }]);
    if (args[1] === 'install') attempted = true;
    return '[]';
  });
  assert.ok(attempted);
  assert.deepEqual(results.map(m => m.status), ['failed', 'failed', 'failed']);
  assert.match(results[2].message, /did not confirm/);
  assert.match(results[0].message, /fully quit/);
  assert.match(results[1].message, /did not confirm/);
});

test('Windows agy discovery honors a pin, prefers the user install over PATH and never runs a preview', { skip: !windows }, () => {
  const f = fixture(['agy']);
  const portable = path.join(f.cwd, 'agy.cmd');
  const standard = path.join(f.cwd, 'agy/bin/agy.exe');
  const preview = () => JSON.parse(f.run('--dry-run', '--json').stdout).find(m => m.host === 'antigravity');
  assert.equal(preview().cli, portable);
  fs.mkdirSync(path.dirname(standard), { recursive: true });
  fs.writeFileSync(standard, '');
  assert.equal(preview().cli, standard);
  f.env.TAILOR_AGY_BIN = portable;
  assert.equal(preview().cli, portable);
  f.env.TAILOR_AGY_BIN = 'relative.exe';
  assert.equal(preview().status, 'failed');
  assert.equal(fs.existsSync(path.join(f.cwd, 'sentinel')), false);
});

test('agy cannot replace an unlisted directory or a case variant', () => {
  const f = fixture(['agy']);
  const target = path.join(f.cwd, '.gemini/config/plugins/tailor');
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'sentinel'), 'keep');
  for (const list of [[], [{ name: 'Tailor' }]]) {
    const calls = [];
    const [result] = matchUi(f, ['antigravity'], 'desktop', (_, args) => {
      calls.push(args[1]);
      return JSON.stringify(list);
    });
    assert.equal(result.status, 'failed');
    assert.deepEqual(calls, list.length ? ['list'] : ['list', 'validate']);
    assert.equal(fs.readFileSync(path.join(target, 'sentinel'), 'utf8'), 'keep');
  }
});

test('agy staging denial keeps the filesystem cause and does not retry or copy directly', { skip: !windows }, () => {
  const f = fixture(['agy']);
  const calls = [];
  const [result] = matchUi(f, ['antigravity'], 'desktop', (_, args) => {
    calls.push(args[1]);
    if (args[1] === 'install') {
      return runManager(process.execPath, ['-e',
        "console.error('plugin is in use '.repeat(30) + 'mkdir plugins/.install-123: Access is denied.'); process.exit(1)"], f);
    }
    return '[]';
  });
  assert.deepEqual(calls, ['list', 'validate', 'install']);
  assert.equal(result.status, 'failed');
  assert.match(result.message, /Access is denied.*LOCALAPPDATA.*TAILOR_AGY_BIN/);
  assert.equal(result.fallback, 'tailor ui --port 0');
  assert.equal(fs.existsSync(path.join(f.cwd, '.gemini')), false);
});

test('agy validates and installs a self-contained plugin once, then checks the registered copy', () => {
  const f = fixture(['agy']);
  const source = path.join(pkg, 'antigravity-plugin');
  const dir = path.join(f.cwd, 'installed');
  const calls = [];
  const manager = (file, args) => {
    assert.match(file, /agy(\.cmd)?$/);
    calls.push(args);
    if (args[1] === 'list') return JSON.stringify(fs.existsSync(dir)
      ? [{ name: 'tailor', enabled: true, mcpServers: ['dashboard'], path: dir }] : []);
    if (args[1] === 'install') fs.cpSync(source, dir, { recursive: true });
    return '';
  };
  const run = () => matchUi(f, ['antigravity'], 'desktop', manager)[0];
  assert.equal(run().status, 'installed');
  assert.equal(run().status, 'existing');
  fs.writeFileSync(path.join(dir, 'server.mjs'), '// other version');
  assert.equal(run().status, 'failed');
  const list = ['plugin', 'list', '--json'];
  assert.deepEqual(calls, [list, ['plugin', 'validate', '--strict', source], ['plugin', 'install', source], list, list, list]);
});

test('DSH and Antigravity asset checklists verify panel-rule.js, panel-profile.js, dynamic-profile.js, and profile-sync.js', () => {
  for (const file of ['../dist/panel-rule.js', '../dist/panel-profile.js', '../dist/dynamic-profile.js', '../dist/profile-sync.js']) {
    assert.ok(UI_ASSETS.dsh.includes(file), `dsh assets must include ${file}`);
  }
  for (const file of UI_ASSETS.dsh) {
    assert.ok(fs.existsSync(path.join(dshSource, file)), `missing DSH asset ${file}`);
  }
  const agSource = path.join(pkg, 'antigravity-plugin');
  for (const file of ['dist/panel-rule.js', 'dist/panel-profile.js', 'dist/dynamic-profile.js', 'dist/profile-sync.js']) {
    assert.ok(UI_ASSETS.antigravity.includes(file), `antigravity assets must include ${file}`);
  }
  for (const file of UI_ASSETS.antigravity) {
    assert.ok(fs.existsSync(path.join(agSource, file)), `missing Antigravity asset ${file}`);
  }

  for (const target of ['dist/panel-rule.js', 'dist/panel-profile.js', 'dist/dynamic-profile.js', 'dist/profile-sync.js']) {
    const f = fixture(['agy']);
    const dir = path.join(f.cwd, 'installed');
    fs.cpSync(agSource, dir, { recursive: true });
    fs.writeFileSync(path.join(dir, target), '// tampered');
    const manager = () => JSON.stringify([{ name: 'tailor', enabled: true, mcpServers: ['dashboard'], path: dir }]);
    const modified = matchUi(f, ['antigravity'], 'desktop', manager)[0];
    assert.equal(modified.status, 'failed');
    assert.match(modified.message, /incomplete or different/);

    fs.rmSync(path.join(dir, target));
    const missing = matchUi(f, ['antigravity'], 'desktop', manager)[0];
    assert.equal(missing.status, 'failed');
    assert.match(missing.message, /incomplete or different/);
  }
});

test('agy never replaces disabled or ambiguous entries and stops on failed validation', () => {
  const f = fixture(['agy']);
  for (const row of [{ name: 'tailor', enabled: false }, { name: 'tailor', enabled: true },
    { name: 'tailor', enabled: true, version: '0.0.1' }, { id: 'tailor' }, null]) {
    const calls = [];
    const [result] = matchUi(f, ['antigravity'], 'desktop', (_, args) => {
      calls.push(args[1]);
      if (args[1] === 'validate') throw new Error('validation failed');
      return JSON.stringify(row ? [row] : []);
    });
    assert.equal(result.status, 'failed');
    if (row?.version) assert.match(result.message, /0\.0\.1.*Automatic upgrades are disabled/);
    if (row?.enabled === false) assert.match(result.message, /Tailor is disabled/);
    assert.deepEqual(calls, row ? ['list'] : ['list', 'validate']);
  }
});
