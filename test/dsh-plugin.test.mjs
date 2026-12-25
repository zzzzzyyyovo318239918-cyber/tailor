import test from 'node:test';
import vm from 'node:vm';
import { buildUiState } from '../dist/ui.js';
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
    const headers = { origin: server.base, 'X-Tailor-Panel': 'rule', 'Content-Type': 'application/json' };
    const post = (rule, enabled, changes = {}) => fetch(server.base + ROUTE_PREFIX + '/api/rule', {
      method: 'POST', headers: { ...headers, ...changes },
      body: JSON.stringify({ id: rule.id, enabled, updated: rule.updated }),
    });
    const snapshot = await fetch(server.base + STATE_PATH);
    const session = snapshot.headers.get('X-Tailor-Session');
    assert.ok(session);
    const [rule] = (await snapshot.json()).rules;
    assert.equal((await post(rule, false, { origin: 'dsh-app://app' })).status, 403);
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
    assert.equal(state.version, '0.3.0');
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

test('DSH Manual tab renders ZHE-12 bilingual profile settings and calls POST /tailor-dsh/api/profile', async () => {
  async function mountPanel(data, fetchImpl) {
    let panel, effect, cursor, nodes;
    const slots = [];
    const React = {
      useState(initial) {
        const i = cursor++;
        if (!(i in slots)) slots[i] = initial;
        return [slots[i], (v) => { slots[i] = typeof v === 'function' ? v(slots[i]) : v; }];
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
        if (typeof type === 'function') return type(props);
        const node = { ...props, tag: type, children, focus() {} };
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
      window,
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
  const profileHome = path.join(t.root, 'profile-home');
  const env = { ...t.env, TAILOR_PROFILE_HOME: profileHome };
  assert.equal(runCli(['init'], { env, cwd: t.root }).exitCode, 0);
  const uninitData = buildUiState({ home: t.home, env, cwd: t.root });
  const requests = [];
  const uninit = await mountPanel(uninitData, async (url, init) => {
    requests.push({ url, init });
    return {
      ok: true,
      headers: { get: () => 'sess-1' },
      text: async () => JSON.stringify(uninitData),
      json: async () => uninitData,
    };
  });
  let nodes = uninit.render();
  nodes.find(n => n.role === 'tab' && n.children[0] === '说明书').onClick();
  nodes = uninit.render();
  assert.ok(hasText(nodes, '动态用户画像 (ZHE-12)'));
  assert.ok(hasText(nodes, '未初始化 · 设置后自动创建'));
  assert.ok(hasText(nodes, '沟通偏好'));
  assert.ok(hasText(nodes, '工作习惯'));
  assert.ok(hasText(nodes, '解释深度（按领域）'));
  assert.equal(nodes.filter(n => n.role === 'switch').length, 0);

  // Trigger a global preference selection and confirm isolated POST header & payload.
  const orderSelect = nodes.find(n => n.id === 'dp-select-communication-answer-order');
  assert.ok(orderSelect);
  orderSelect.onChange({ target: { value: 'conclusion-first' } });
  await new Promise(resolve => setImmediate(resolve));
  const postCall = requests.find(r => r.url === PROFILE_PATH);
  assert.ok(postCall);
  assert.equal(postCall.init.method, 'POST');
  assert.equal(postCall.init.headers['X-Tailor-Panel'], 'profile');
  assert.equal(postCall.init.headers['X-Tailor-Session'], 'sess-1');
  assert.deepEqual(JSON.parse(postCall.init.body), {
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    explicitConfirmation: true,
  });

  // Switch to EN and assert zero CJK characters leak across the Manual tab.
  nodes = uninit.render();
  nodes.find(n => n.tag === 'select' && n.value === 'zh').onChange({ target: { value: 'en' } });
  nodes = uninit.render();
  assert.ok(hasText(nodes, 'Dynamic User Profile (ZHE-12)'));
  assert.ok(hasText(nodes, 'Communication'));
  assert.ok(hasText(nodes, 'Explanation Depth'));
  assert.ok(!nodes.some(n => n.children.some(c => typeof c === 'string' && /[\u4e00-\u9fff]/.test(c) && c !== '简体中文')));

  const readyData = {
    ...uninitData,
    dynamic_profile: {
      ...uninitData.dynamic_profile,
      status: 'ready',
      totals: { total: 2, confirmed: 1, observing: 1, expired: 0, conflicts: 1, usable: 0 },
      entries: [
        {
          id: 'dp-1',
          dimension: 'communication',
          key: 'answer-order',
          value: 'conclusion-first',
          scope: 'global',
          effectiveState: 'confirmed',
          conflict: true,
          sourceKind: 'user-explicit',
          evidenceCount: 1,
          usable: false,
          expireReason: null,
        },
        {
          id: 'dp-2',
          dimension: 'workflow',
          key: 'edit-mode',
          value: 'plan-before-edit',
          scope: 'global',
          effectiveState: 'observing',
          conflict: false,
          sourceKind: 'work-signal',
          evidenceCount: 2,
          usable: false,
          expireReason: null,
        },
      ],
    },
  };
  const ready = await mountPanel(readyData);
  nodes = ready.render();
  nodes.find(n => n.role === 'tab' && n.children[0] === '说明书').onClick();
  nodes = ready.render();
  assert.ok(hasText(nodes, '已接入 · 隔离设置'));
  assert.ok(hasText(nodes, '沟通偏好 · 回答顺序：先给结论'));
  assert.ok(hasText(nodes, '工作习惯 · 修改前节奏：先出方案再改'));
  assert.ok(hasText(nodes, '冲突暂停'));
  assert.ok(nodes.some(n => n.id === 'dp-confirm-dp-2'));
  assert.ok(nodes.some(n => n.id === 'dp-expire-dp-2'));
  assert.equal(nodes.filter(n => n.role === 'switch').length, 0);

  nodes.find(n => n.tag === 'select' && n.value === 'zh').onChange({ target: { value: 'en' } });
  nodes = ready.render();
  assert.ok(hasText(nodes, 'Ready · Isolated settings'));
  assert.ok(hasText(nodes, 'Conflict'));
  assert.ok(!nodes.some(n => n.children.some(c => typeof c === 'string' && /[\u4e00-\u9fff]/.test(c) && c !== '简体中文')));
});

test('DSH profile endpoint enforces security guards and writes only to TAILOR_PROFILE_HOME', async () => {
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
    const headers = { origin: server.base, 'X-Tailor-Panel': 'profile', 'Content-Type': 'application/json' };
    const post = (body, extraHeaders = {}) => fetch(server.base + PROFILE_PATH, {
      method: 'POST',
      headers: { ...headers, ...extraHeaders },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const setBody = { action: 'set', dimension: 'communication', key: 'length', value: 'concise', explicitConfirmation: true };
    assert.equal((await post(setBody, { origin: 'dsh-app://app' })).status, 403);
    assert.equal((await post(setBody, { origin: 'https://example.com' })).status, 403);
    assert.equal((await post(setBody, { 'X-Tailor-Panel': 'rule' })).status, 403);
    assert.equal((await post('x'.repeat(1100))).status, 413);
    assert.equal((await post({ ...setBody, explicitConfirmation: false })).status, 400);
    assert.equal((await post('{bad-json')).status, 400);

    const setRes = await post(setBody, { origin: 'dsh-app://app', 'X-Tailor-Session': session });
    assert.equal(setRes.status, 200);
    const afterSet = await setRes.json();
    assert.equal(afterSet.dynamic_profile.totals.confirmed, 1);
    assert.equal(fs.existsSync(path.join(profileHome, 'dynamic-profile.json')), true);
    const entryId = afterSet.dynamic_profile.entries[0].id;

    const retractRes = await post({ action: 'retract', id: entryId, explicitConfirmation: true });
    assert.equal(retractRes.status, 200);
    const afterRetract = await retractRes.json();
    assert.equal(afterRetract.dynamic_profile.totals.expired, 1);
    assert.equal(afterRetract.dynamic_profile.entries[0].expireReason, 'user-retracted');

    const confirmRes = await post({ action: 'confirm', id: entryId, explicitConfirmation: true });
    assert.equal(confirmRes.status, 200);
    const afterConfirm = await confirmRes.json();
    assert.equal(afterConfirm.dynamic_profile.totals.confirmed, 1);
    assert.deepEqual(filesSnapshot(t.home), tailorBefore);
  } finally {
    await server.close();
  }
});
