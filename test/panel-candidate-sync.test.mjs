import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/cli.js';
import { setPanelCandidate } from '../dist/panel-candidate.js';
import { runPanelSync } from '../dist/panel-sync.js';
import { buildUiState, startUiServer } from '../dist/ui.js';
import { UI_PAGE } from '../dist/ui-page.js';
import { createMcpHandler } from '../dist/mcp.js';
import {
  CANDIDATE_PATH,
  STATE_PATH,
  SYNC_PATH,
  createRouteHandler,
} from '../dsh-plugin/host.js';

const REPO_DIR = fileURLToPath(new URL('..', import.meta.url));

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-panel-cs-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  const profileHome = path.join(root, 'profile-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = {
    ...process.env,
    TAILOR_HOME: home,
    USERPROFILE: userHome,
    HOME: userHome,
    TAILOR_PROFILE_HOME: profileHome,
  };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.AGY_CONFIG_DIR;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root, readStdin: options.readStdin });
  return { root, home, userHome, profileHome, env, run };
}

function startDshServer(options) {
  const handler = createRouteHandler(options);
  const server = http.createServer((req, res) => handler(req, res));
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        base: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

test('setPanelCandidate validates confirmation, staleness, locks, reject, and mandatory conflict resolution', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Existing active rule.', '--category', 'workflow']).exitCode, 0); // r-0001
  assert.equal(
    t.run(['candidate', 'Clean candidate rule.', '--quote', 'clean quote', '--agent', 'codex']).exitCode,
    0,
  ); // c-0001
  assert.equal(
    t.run([
      'candidate',
      'Conflicting candidate rule.',
      '--quote',
      'conflict quote',
      '--agent',
      'antigravity',
      '--conflicts-with',
      'r-0001',
    ]).exitCode,
    0,
  ); // c-0002
  assert.equal(
    t.run(['candidate', 'Rejectable candidate.', '--quote', 'reject me', '--agent', 'dsh']).exitCode,
    0,
  ); // c-0003

  const c1 = JSON.parse(t.run(['show', 'c-0001', '--json']).stdout);
  const c2 = JSON.parse(t.run(['show', 'c-0002', '--json']).stdout);
  const c3 = JSON.parse(t.run(['show', 'c-0003', '--json']).stdout);

  // Missing explicitConfirmation, bad id, extra keys, stale updated
  assert.throws(
    () => setPanelCandidate(t.home, { action: 'confirm', id: 'c-0001', updated: c1.updated, explicitConfirmation: false }),
    /Invalid candidate request/,
  );
  assert.throws(
    () => setPanelCandidate(t.home, { action: 'confirm', id: 'r-0001', updated: c1.updated, explicitConfirmation: true }),
    /Invalid candidate request/,
  );
  assert.throws(
    () => setPanelCandidate(t.home, { action: 'confirm', id: 'c-0001', updated: 'stale', explicitConfirmation: true }),
    /Candidate changed/,
  );
  assert.throws(
    () => setPanelCandidate(t.home, { action: 'confirm', id: 'c-0001', updated: c1.updated, explicitConfirmation: true, extra: 1 }),
    /Invalid candidate request/,
  );

  // Lock contention rejects cleanly
  const lockPath = path.join(t.home, 'candidates', 'c-0001.panel-lock');
  fs.mkdirSync(lockPath);
  try {
    assert.throws(
      () => setPanelCandidate(t.home, { action: 'confirm', id: 'c-0001', updated: c1.updated, explicitConfirmation: true }),
      /busy|EEXIST/i,
    );
  } finally {
    fs.rmdirSync(lockPath);
  }

  // Confirm clean candidate
  const res1 = setPanelCandidate(t.home, {
    action: 'confirm',
    id: 'c-0001',
    updated: c1.updated,
    explicitConfirmation: true,
  });
  assert.equal(res1.action, 'confirm');
  assert.equal(res1.ruleId, 'r-0002');
  assert.equal(fs.existsSync(path.join(t.home, 'candidates', 'c-0001.md')), false);

  // Conflict candidate MUST specify decision and matching targets
  assert.throws(
    () => setPanelCandidate(t.home, { action: 'confirm', id: 'c-0002', updated: c2.updated, explicitConfirmation: true }),
    /unresolved conflicts/i,
  );
  assert.throws(
    () =>
      setPanelCandidate(t.home, {
        action: 'confirm',
        id: 'c-0002',
        updated: c2.updated,
        explicitConfirmation: true,
        decision: 'supersede',
        targets: ['r-0002'],
      }),
    /not in candidate conflicts|must match/i,
  );

  // Supersede resolves conflict and disables old rule
  const res2 = setPanelCandidate(t.home, {
    action: 'confirm',
    id: 'c-0002',
    updated: c2.updated,
    explicitConfirmation: true,
    decision: 'supersede',
    targets: ['r-0001'],
  });
  assert.equal(res2.ruleId, 'r-0003');
  const oldRule = JSON.parse(t.run(['show', 'r-0001', '--json']).stdout);
  assert.equal(oldRule.state, 'disabled');
  assert.equal(oldRule.superseded_by, 'r-0003');

  // Reject candidate
  const res3 = setPanelCandidate(t.home, {
    action: 'reject',
    id: 'c-0003',
    updated: c3.updated,
    explicitConfirmation: true,
  });
  assert.equal(res3.action, 'reject');
  assert.equal(fs.existsSync(path.join(t.home, 'candidates', 'c-0003.md')), false);
});

test('runPanelSync syncs all configured global targets, preserves handwritten content, and updates UiState.sync', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with conclusion.', '--category', 'communication']).exitCode, 0);

  const dshFile = path.join(t.userHome, '.dsh', 'AGENTS.md');
  fs.mkdirSync(path.dirname(dshFile), { recursive: true });
  const handwritten = '# Custom DSH Header\n\nUntouched line.\n';
  fs.writeFileSync(dshFile, handwritten, 'utf8');

  const beforeState = buildUiState({ home: t.home, env: t.env, cwd: t.root });
  assert.equal(beforeState.sync.needsSync, true);
  assert.deepEqual(beforeState.sync.driftedTargets, ['dsh', 'codex', 'antigravity']);

  assert.throws(() => runPanelSync(t.home, t.env, t.root, { explicitConfirmation: false }), /Invalid sync request/);

  const first = runPanelSync(t.home, t.env, t.root, { explicitConfirmation: true });
  assert.equal(first.ok, true);
  assert.deepEqual(
    first.targets.map((item) => [item.target, item.status]),
    [
      ['dsh', 'written'],
      ['codex', 'written'],
      ['antigravity', 'written'],
    ],
  );
  assert.ok(fs.readFileSync(dshFile, 'utf8').startsWith(handwritten));

  const afterState = buildUiState({ home: t.home, env: t.env, cwd: t.root });
  assert.equal(afterState.sync.needsSync, false);
  assert.deepEqual(afterState.sync.driftedTargets, []);

  // Idempotent second call
  const second = runPanelSync(t.home, t.env, t.root, { explicitConfirmation: true });
  assert.equal(second.ok, true);
  assert.ok(second.targets.every((item) => item.status === 'unchanged'));
});

test('DSH HTTP routes enforce session/header auth for candidate and sync while Web tailor ui stays strictly 405 GET-only', async () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Active rule.', '--category', 'workflow']).exitCode, 0);
  assert.equal(
    t.run(['candidate', 'Panel candidate.', '--quote', 'panel quote', '--agent', 'dsh']).exitCode,
    0,
  );

  // Web tailor ui must reject POST on every endpoint with 405
  const web = await startUiServer({ home: t.home, env: t.env, cwd: t.root, port: 0 });
  try {
    for (const p of ['/api/candidate', '/api/sync', '/api/rule', '/api/profile', '/api/state']) {
      const res = await fetch(`${web.url}${p}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(res.status, 405, `Web POST ${p} must return 405`);
      assert.equal(res.headers.get('allow'), 'GET');
    }
  } finally {
    await web.close();
  }

  // DSH routes work with valid session & headers and reject unauthorized calls
  const dsh = await startDshServer({ home: t.home, env: t.env, cwd: t.root, tailorDir: REPO_DIR });
  try {
    const snapRes = await fetch(dsh.base + STATE_PATH);
    const session = snapRes.headers.get('X-Tailor-Session');
    assert.ok(session);
    const snap = await snapRes.json();
    const cand = snap.candidates[0];

    const badSession = await fetch(dsh.base + CANDIDATE_PATH, {
      method: 'POST',
      headers: {
        origin: dsh.base,
        'Content-Type': 'application/json',
        'X-Tailor-Panel': 'candidate',
        'X-Tailor-Session': 'wrong',
      },
      body: JSON.stringify({ action: 'confirm', id: cand.id, updated: cand.updated, explicitConfirmation: true }),
    });
    assert.equal(badSession.status, 403);

    const confirmRes = await fetch(dsh.base + CANDIDATE_PATH, {
      method: 'POST',
      headers: {
        origin: dsh.base,
        'Content-Type': 'application/json',
        'X-Tailor-Panel': 'candidate',
        'X-Tailor-Session': session,
      },
      body: JSON.stringify({ action: 'confirm', id: cand.id, updated: cand.updated, explicitConfirmation: true }),
    });
    assert.equal(confirmRes.status, 200);
    const afterConfirm = await confirmRes.json();
    assert.equal(afterConfirm.candidates.length, 0);
    assert.equal(afterConfirm.counts.active_rules, 2);

    const badSyncPanel = await fetch(dsh.base + SYNC_PATH, {
      method: 'POST',
      headers: {
        origin: dsh.base,
        'Content-Type': 'application/json',
        'X-Tailor-Panel': 'wrong',
        'X-Tailor-Session': session,
      },
      body: JSON.stringify({ explicitConfirmation: true }),
    });
    assert.equal(badSyncPanel.status, 403);

    const syncRes = await fetch(dsh.base + SYNC_PATH, {
      method: 'POST',
      headers: {
        origin: dsh.base,
        'Content-Type': 'application/json',
        'X-Tailor-Panel': 'sync',
        'X-Tailor-Session': session,
      },
      body: JSON.stringify({ explicitConfirmation: true }),
    });
    assert.equal(syncRes.status, 200);
    const syncBody = await syncRes.json();
    assert.equal(syncBody.result.ok, true);
    assert.equal(syncBody.state.sync.needsSync, false);
  } finally {
    await dsh.close();
  }
});

for (const host of ['codex', 'antigravity']) {
  test(`${host} MCP bridge supports candidate confirm/reject and one-click host sync with capability guard`, async () => {
    const t = makeFixture();
    assert.equal(t.run(['init']).exitCode, 0);
    assert.equal(t.run(['add', 'Base rule.', '--category', 'workflow']).exitCode, 0);
    assert.equal(
      t.run(['candidate', 'MCP candidate.', '--quote', 'mcp quote', '--agent', host]).exitCode,
      0,
    );
    const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root, host });
    const appCapabilities = {
      extensions: {
        'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] },
        'com.google.antigravity/ui': { entrypoints: ['global'] },
      },
    };
    handler.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { capabilities: appCapabilities } });
    const tools = handler.toolDefinitions();
    const resolveName = host === 'antigravity' ? 'tailor_resolve_candidate' : 'tailor.resolveCandidate';
    const syncName = host === 'antigravity' ? 'tailor_sync_hosts' : 'tailor.syncHosts';
    assert.ok(tools.some((tool) => tool.name === resolveName));
    assert.ok(tools.some((tool) => tool.name === syncName));

    const openUri = tools[0]._meta.ui.resourceUri;
    const html = handler.handleMessage({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: openUri } })
      .result.contents[0].text;
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    let receive;
    const parent = {
      postMessage({ id, method, params }) {
        if (id == null) return;
        const reply = method === 'ui/initialize'
          ? { result: {} }
          : handler.handleMessage({ jsonrpc: '2.0', id, method, params });
        queueMicrotask(() => receive({ source: parent, data: { ...reply, jsonrpc: '2.0', id } }));
      },
    };
    const window = { parent, addEventListener: (_, fn) => { receive = fn; } };
    const document = { documentElement: { classList: { add() {} } } };
    vm.runInNewContext(script, { window, document, setTimeout, clearTimeout });

    const initial = await (await window.__tailorLoadState()).json();
    const cand = initial.candidates[0];
    const afterConfirm = await window.__tailorResolveCandidate({
      action: 'confirm',
      id: cand.id,
      updated: cand.updated,
      explicitConfirmation: true,
    });
    assert.equal(afterConfirm.candidates.length, 0);
    assert.equal(afterConfirm.counts.active_rules, 2);

    const synced = await window.__tailorSyncHosts();
    assert.equal(synced.result.ok, true);
    assert.equal(synced.state.sync.needsSync, false);
  });
}

test('UI_PAGE renders candidate actions, sync button, and high-recurrence guardrail badge only as authorized', async () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'High recurrence rule.', '--category', 'workflow']).exitCode, 0); // r-0001
  assert.equal(t.run(['correction', 'missed once', '--rule', 'r-0001']).exitCode, 0);
  assert.equal(t.run(['correction', 'missed twice', '--rule', 'r-0001']).exitCode, 0);
  assert.equal(
    t.run(['candidate', 'Pending conflict rule.', '--quote', 'conflict quote', '--conflicts-with', 'r-0001']).exitCode,
    0,
  ); // c-0001

  const state = buildUiState({ home: t.home, env: t.env, cwd: t.root });
  const mount = async (writableHooks) => {
    const nodes = new Map();
    class Element {
      children = [];
      style = { setProperty() {} };
      constructor(tag) { this.tag = tag; }
      set id(value) { this.name = value; nodes.set(value, this); }
      get id() { return this.name; }
      appendChild(child) { this.children.push(child); }
      removeChild() { this.children.shift(); }
      get firstChild() { return this.children[0]; }
      addEventListener(type, handler) { this[type] = handler; }
      setAttribute(key, value) { this[key] = value; }
      focus() {}
      set innerHTML(_) { assert.fail('UI_PAGE must never use innerHTML'); }
    }
    for (const [, id] of UI_PAGE.matchAll(/ id="([^"]+)"/g)) new Element('static').id = id;
    const document = {
      documentElement: {},
      getElementById: (id) => nodes.get(id),
      createElement: (tag) => new Element(tag),
      createElementNS: () => new Element('svg'),
      createTextNode: (textContent) => ({ textContent }),
      querySelector: () => new Element('q'),
      querySelectorAll: () => [],
    };
    const window = {
      __tailorLoadState: () => ({ ok: true, json: async () => state }),
      ...(writableHooks ?? {}),
    };
    vm.runInNewContext(UI_PAGE.split('<script>')[1].split('</script>')[0], { document, window, TextEncoder });
    await new Promise((resolve) => setImmediate(resolve));
    const flatten = (n) => [n, ...(n?.children ?? []).flatMap(flatten)];
    return { nodes, view: () => flatten(nodes.get('view')) };
  };

  // Read-only Web view: no sync button visible, no candidate write buttons, guardrail badge shown on Rules tab
  const readonlyUi = await mount(null);
  assert.equal(readonlyUi.nodes.get('sync-hosts').hidden, true);
  assert.equal(readonlyUi.nodes.get('sync-banner').hidden, false);
  assert.equal(readonlyUi.view().some((n) => n.id?.startsWith('cand-')), false);
  readonlyUi.nodes.get('tab-rules').click();
  assert.ok(readonlyUi.view().some((n) => n.textContent?.includes('文字提示词多次漏执行')));

  // Writable native panel: sync button visible, conflict candidate shows Supersede / Keep Both / Reject
  const resolved = [];
  let syncCalls = 0;
  const writableUi = await mount({
    __tailorSetRule: async () => state,
    __tailorResolveCandidate: async (payload) => {
      resolved.push(payload);
      return { ...state, candidates: [] };
    },
    __tailorSyncHosts: async () => {
      syncCalls += 1;
      return {
        state: { ...state, sync: { ...state.sync, needsSync: false, driftedTargets: [] } },
        result: { ok: true, targets: [{ target: 'dsh', status: 'written' }] },
      };
    },
  });
  assert.equal(writableUi.nodes.get('sync-hosts').hidden, false);
  assert.ok(writableUi.view().some((n) => n.id === 'cand-supersede-c-0001'));
  assert.ok(writableUi.view().some((n) => n.id === 'cand-keep-c-0001'));
  assert.ok(writableUi.view().some((n) => n.id === 'cand-reject-c-0001'));

  writableUi.view().find((n) => n.id === 'cand-supersede-c-0001').click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].decision, 'supersede');
  assert.deepEqual(resolved[0].targets, ['r-0001']);

  writableUi.nodes.get('sync-hosts').click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(syncCalls, 1);
  assert.equal(writableUi.nodes.get('sync-banner').hidden, true);
});
