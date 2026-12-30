import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/cli.js';
import { dynamicProfileStore } from '../dist/dynamic-profile.js';
import { buildUiState } from '../dist/ui.js';
import { UI_PAGE } from '../dist/ui-page.js';
import { VERSION } from '../dist/index.js';
import {
  MCP_UI_MIME_TYPE,
  MCP_UI_RESOURCE_URI,
  buildMcpUiPage,
  createMcpHandler,
  startMcpStdio,
} from '../dist/mcp.js';

const CLI_PATH = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-mcp-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = {
    ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome,
    TAILOR_PROFILE_HOME: path.join(root, 'profile-home'), TAILOR_PILOT_HOME: path.join(root, 'pilot-home'),
  };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  delete env.DSH_AGENTS_HOME;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

function treeSnapshot(dir) {
  const result = {};
  if (!fs.existsSync(dir)) return result;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      result[`${name}/`] = treeSnapshot(full);
    } else {
      result[name] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  }
  return result;
}

function homeSnapshot(home) {
  return {
    rules: treeSnapshot(path.join(home, 'rules')),
    candidates: treeSnapshot(path.join(home, 'candidates')),
    legacy: treeSnapshot(path.join(home, 'legacy')),
    reports: treeSnapshot(path.join(home, 'reports')),
    config: fs.readFileSync(path.join(home, 'config.json'), 'utf8'),
    events: fs.readFileSync(path.join(home, 'events.jsonl'), 'utf8'),
  };
}

function seed(home, run, root) {
  assert.equal(run(['init']).exitCode, 0);
  assert.equal(run(['add', 'Lead with the conclusion first.', '--category', 'workflow']).exitCode, 0); // r-0001
  assert.equal(run(['add', 'Ask with option buttons.', '--category', 'communication']).exitCode, 0); // r-0002
  assert.equal(run(['disable', 'r-0002']).exitCode, 0);
  assert.equal(
    run(['candidate', 'Keep replies concise.', '--quote', 'keep replies short', '--agent', 'dsh', '--category', 'output']).exitCode,
    0,
  ); // c-0001
  const legacyFile = path.join(root, 'legacy.md');
  fs.writeFileSync(legacyFile, '# Legacy\n- Check status.\n', 'utf8');
  assert.equal(run(['import', legacyFile]).exitCode, 0); // l-0001
  const corr = run(['correction', 'conclusion first please', '--rule', 'r-0001', '--json']);
  assert.equal(corr.exitCode, 0, corr.stderr);
  const syncRes = run(['sync', '--target', 'dsh']);
  assert.equal(syncRes.exitCode, 0, syncRes.stderr);
}

function call(handler, method, params, id = 1) {
  return handler.handleMessage({ jsonrpc: '2.0', id, method, params });
}

test('mcp initialize negotiates protocol and advertises tools/resources capabilities', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root });

  const init = call(handler, 'initialize', { protocolVersion: '2024-11-05' }, 1);
  assert.equal(init.jsonrpc, '2.0');
  assert.equal(init.id, 1);
  assert.equal(init.result.protocolVersion, '2024-11-05');
  assert.equal(init.result.serverInfo.name, 'tailor');
  assert.equal(typeof init.result.serverInfo.version, 'string');
  assert.equal(init.result.capabilities.tools.listChanged, false);
  assert.equal(init.result.capabilities.resources.subscribe, false);
  assert.match(init.result.instructions, /read-only/i);

  const fallback = call(handler, 'initialize', { protocolVersion: '1999-01-01' }, 2);
  assert.notEqual(fallback.result.protocolVersion, '1999-01-01');

  const notification = handler.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notification, null);
  assert.deepEqual(call(handler, 'ping', {}, 3).result, {});
});

test('mcp tools/list exposes settings tailor.open and app-only tailor.refresh', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root });
  const response = call(handler, 'tools/list', {}, 1);
  const tools = response.result.tools;
  assert.ok(Array.isArray(tools));
  const open = tools.find((tool) => tool.name === 'tailor.open');
  const refresh = tools.find((tool) => tool.name === 'tailor.refresh');
  assert.ok(open);
  assert.ok(refresh);
  assert.equal(open.inputSchema.type, 'object');
  assert.deepEqual(open.inputSchema.properties, {});
  assert.equal(open.inputSchema.additionalProperties, false);
  assert.equal(open.annotations.readOnlyHint, true);
  assert.equal(open._meta.ui.resourceUri, MCP_UI_RESOURCE_URI);
  assert.deepEqual(open._meta.ui.visibility, ['app']);
  assert.deepEqual(open._meta['openai/ui'].entrypoints, [
    { type: 'settings', searchTerms: ['tailor', 'rules', 'dashboard'] },
  ]);
  assert.deepEqual(refresh._meta.ui.visibility, ['app']);
  assert.equal(refresh._meta['openai/ui'], undefined);
});

test('the settings resource fingerprint covers the version, inline dashboard and default bridge', () => {
  const html = buildMcpUiPage({});
  const start = UI_PAGE.indexOf('<script>');
  const bridge = html.slice(start, start + html.length - UI_PAGE.length);
  assert.ok(bridge.startsWith('<script>'));
  const hash = crypto.createHash('sha256').update([VERSION, UI_PAGE, bridge].join('\n')).digest('hex').slice(0, 12);
  assert.equal(MCP_UI_RESOURCE_URI, 'ui://tailor/dashboard/' + hash);
});

const appCapabilities = {
  extensions: {
    'io.modelcontextprotocol/ui': { mimeTypes: [MCP_UI_MIME_TYPE] },
    'com.google.antigravity/ui': { entrypoints: ['aux_pane', 'global', 'file'] },
  },
};

test('Antigravity plugin starts from a standalone copy and serves the local dashboard over stdio', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const before = homeSnapshot(t.home);
  const dir = path.join(t.root, '插件 copy');
  fs.cpSync(fileURLToPath(new URL('../antigravity-plugin', import.meta.url)), dir, { recursive: true });
  const config = JSON.parse(fs.readFileSync(path.join(dir, 'mcp_config.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'tailor');
  assert.ok(fs.existsSync(path.join(dir, manifest.logo)));
  assert.deepEqual(config.mcpServers, { dashboard: { command: 'node', args: ['${PLUGIN_ROOT}/server.mjs'] } });
  const args = config.mcpServers.dashboard.args.map(a => a.replace('${PLUGIN_ROOT}', () => dir));
  const frames = [
    ['initialize', { protocolVersion: '2025-06-18', capabilities: appCapabilities }],
    ['tools/list', {}],
    ['tools/call', { name: 'tailor_open', arguments: {} }],
    ['resources/read', { uri: MCP_UI_RESOURCE_URI }],
    ['tools/call', { name: 'tailor_refresh', arguments: {} }],
    ['tools/call', { name: 'tailor.add', arguments: {} }],
  ];
  const input = frames.map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params })).join('\n') + '\n';
  const child = spawnSync(process.execPath, args, { cwd: t.root, env: t.env, input, encoding: 'utf8', timeout: 10000 });
  assert.equal(child.status, 0, child.stderr);
  const [, list, launch, page, refresh, write] = child.stdout.trim().split('\n').map(line => JSON.parse(line));
  const [open, helper] = list.result.tools;
  assert.deepEqual(list.result.tools.map(tool => tool.name), [
    'tailor_open',
    'tailor_refresh',
    'tailor_set_rule',
    'tailor_set_profile',
    'tailor_resolve_candidate',
    'tailor_sync_hosts',
  ]);
  for (const tool of list.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, tool.name === 'tailor_open' || tool.name === 'tailor_refresh');
    assert.equal(tool._meta['openai/ui'], undefined);
  }
  assert.deepEqual(open._meta.ui.visibility, ['app']);
  assert.deepEqual(helper._meta.ui.visibility, ['app']);
  assert.ok(open._meta.ui.resourceUri.startsWith(MCP_UI_RESOURCE_URI + '/'));
  assert.deepEqual(open._meta['com.google.antigravity/ui'].entrypoints, [{ type: 'global', title: 'Tailor' }]);
  assert.equal(helper._meta['com.google.antigravity/ui'], undefined);
  assert.equal(launch.result.structuredContent, undefined);
  assert.ok(!JSON.stringify(launch).includes(t.home));
  const [content] = page.result.contents;
  assert.equal(content.mimeType, MCP_UI_MIME_TYPE);
  assert.equal(content._meta['openai/ui'], undefined);
  assert.match(content.text, /Lead with the conclusion first/);
  assert.ok(content.text.includes('createElementNS') && content.text.includes('dp-diff-add'));
  assert.match(content.text, /protocolVersion: '2026-01-26'/);
  assert.match(content.text, /name: 'tailor_refresh'/);
  const state = refresh.result.structuredContent;
  const expected = buildUiState({ home: t.home, env: t.env, cwd: t.root, now: new Date(state.generated_at) });
  assert.deepEqual(state, expected);
  assert.equal(write.error.code, -32602);
  assert.deepEqual(homeSnapshot(t.home), before);
});

test('Antigravity text clients cannot read dashboard data even by direct RPC', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const handler = createMcpHandler({ home: t.home, cwd: t.root, env: t.env, host: 'antigravity' });
  assert.deepEqual(handler.toolDefinitions(), []);
  for (const capabilities of [{}, { extensions: { 'com.google.antigravity/ui': { entrypoints: ['global'] } } },
    { extensions: { 'io.modelcontextprotocol/ui': {}, 'com.google.antigravity/ui': { entrypoints: ['aux_pane'] } } }]) {
    const init = call(handler, 'initialize', { capabilities });
    assert.match(init.result.instructions, /tailor ui --port 0/);
    assert.deepEqual(call(handler, 'tools/list', {}).result.tools, []);
    assert.deepEqual(call(handler, 'resources/list', {}).result.resources, []);
    assert.equal(call(handler, 'resources/read', { uri: MCP_UI_RESOURCE_URI }).error.code, -32602);
    assert.equal(call(handler, 'tools/call', { name: 'tailor_refresh' }).error.code, -32602);
  }
  const codex = createMcpHandler({ home: t.home, cwd: t.root, env: t.env });
  call(codex, 'initialize', { capabilities: appCapabilities });
  assert.equal(codex.toolDefinitions()[0]._meta['com.google.antigravity/ui'], undefined);
});

test('mcp tools/call returns structured state and resource/read returns the UI page', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root });

  const open = call(handler, 'tools/call', { name: 'tailor.open', arguments: {} }, 1);
  assert.equal(open.result.isError, false);
  const state = open.result.structuredContent;
  assert.equal(state.home, t.home);
  assert.equal(state.counts.active_rules, 1);
  assert.equal(state.counts.disabled_rules, 1);
  assert.equal(state.counts.candidates, 1);
  assert.equal(state.rules.length, 2);
  assert.equal(state.candidates.length, 1);
  assert.equal(state.report.growth.corrections_total, 1);
  assert.equal(state.report.growth.recurrences, 1);
  assert.equal(state.report.growth.recurrence_rate, 1);
  assert.equal(state.doctor.ok, true);
  assert.equal('profile' in state, false);
  assert.equal(state.dynamic_profile.version, 3);
  assert.equal(typeof open.result.content[0].text, 'string');
  assert.match(open.result.content[0].text, /1 active rule/);
  assert.match(open.result.content[0].text, /100\.0%/);

  const refresh = call(handler, 'tools/call', { name: 'tailor.refresh', arguments: {} }, 2);
  assert.equal(refresh.result.isError, false);
  assert.equal(refresh.result.structuredContent.counts.events, state.counts.events);

  const resources = call(handler, 'resources/list', {}, 3);
  const uri = open.result._meta.ui.resourceUri;
  assert.deepEqual(resources.result.resources.map((resource) => resource.uri), [uri]);
  assert.equal(resources.result.resources[0].mimeType, MCP_UI_MIME_TYPE);

  const read = call(handler, 'resources/read', { uri }, 4);
  const content = read.result.contents[0];
  assert.equal(read.result.contents.length, 1);
  assert.equal(content.uri, uri);
  assert.equal(content.mimeType, MCP_UI_MIME_TYPE);
  assert.equal(content._meta['openai/ui'].preferredDisplayMode, 'fullscreen');
  assert.deepEqual(content._meta['openai/ui'].availableDisplayModes, ['fullscreen']);
  assert.ok(content.text.includes('__tailorLoadState'));
  assert.ok(content.text.includes('ui/initialize'));
  assert.ok(content.text.includes('tailor.refresh'));
  assert.ok(content.text.includes('Lead with the conclusion first.'));
  assert.ok(content.text.includes('data:') === false || content.text.length > 0);

  const missing = call(handler, 'resources/read', { uri: 'ui://tailor/nope' }, 5);
  assert.equal(missing.error.code, -32602);
  const unknownTool = call(handler, 'tools/call', { name: 'tailor.write', arguments: {} }, 6);
  assert.equal(unknownTool.error.code, -32602);
});

for (const host of ['codex', 'antigravity']) {
  test(host + ' app bridge manages dual-zone isolated profile cards', async () => {
    const t = makeEnv();
    const { env } = t;
    const profileHome = env.TAILOR_PROFILE_HOME;
    seed(t.home, t.run, t.root);
    const beforeTailor = homeSnapshot(t.home);
    const beforeTargets = treeSnapshot(t.userHome);
    const handler = createMcpHandler({ home: t.home, env, cwd: t.root, host });
    call(handler, 'initialize', { capabilities: appCapabilities });
    const [open, , , profileSetter] = handler.toolDefinitions();
    assert.equal(profileSetter.name, host === 'antigravity' ? 'tailor_set_profile' : 'tailor.setProfile');
    assert.deepEqual(profileSetter._meta.ui.visibility, ['app']);
    assert.equal(profileSetter.annotations.readOnlyHint, false);
    const schema = profileSetter.inputSchema;
    assert.deepEqual(schema.properties.card.enum, ['background', 'collaboration', 'cognition', 'boundaries']);
    assert.deepEqual(schema.properties.action.enum, ['user-save', 'user-clear', 'ai-save', 'ai-clear']);
    assert.equal(schema.properties.ids, undefined);
    assert.deepEqual(schema.required, ['action', 'card', 'baseRevision', 'explicitConfirmation', 'capability']);
    assert.equal(schema.additionalProperties, false);
    const uri = open._meta.ui.resourceUri;
    const html = call(handler, 'resources/read', { uri }).result.contents[0].text;
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    let receive;
    const parent = {
      postMessage({ id, method, params }) {
        if (id == null) return;
        const reply = method === 'ui/initialize' ? { result: {} } : call(handler, method, params);
        queueMicrotask(() => receive({ source: parent, data: { ...reply, jsonrpc: '2.0', id } }));
      },
    };
    const window = { parent, addEventListener: (_, fn) => { receive = fn; } };
    const document = { documentElement: { classList: { add() {} } } };
    vm.runInNewContext(script, { window, document, setTimeout, clearTimeout });

    const refresh = async () => (await (await window.__tailorLoadState()).json()).dynamic_profile;
    const start = await refresh();
    assert.equal(start.version, 3);
    assert.equal(start.writeEnabled, false);
    assert.deepEqual(start.grants, []);
    const card = 'background';
    const edit = (baseRevision, fields) => window.__tailorSetProfile({
      card, baseRevision, explicitConfirmation: true, ...fields,
    }).then(state => state.dynamic_profile);
    const save = { action: 'user-save', text: '常用工具'.repeat(50) }; // 600 UTF-8 bytes
    await assert.rejects(edit(0, { ...save, explicitConfirmation: false }));
    await assert.rejects(edit(0, { ...save, profileHome: t.home }));
    await assert.rejects(edit(0, { ...save, text: save.text + 'a' })); // 601 UTF-8 bytes
    await assert.rejects(edit(0, { action: 'ai-update', text: 'Auto note', basis: 'Observed', originId: crypto.randomUUID() }));
    await assert.rejects(edit(0, { action: 'ack-nudge' }));
    await assert.rejects(edit(0, { action: 'save', text: 'Legacy v2' }));
    assert.equal(fs.existsSync(profileHome), false);

    const first = await edit(0, save);
    const userEntry = first.entries.find(e => e.zone === 'user' && e.state === 'active');
    assert.equal(userEntry.text, save.text);
    assert.equal(userEntry.actor, 'user');
    await assert.rejects(edit(0, save), /Dynamic profile changed/);
    const cleared = await edit(1, { action: 'user-clear', id: userEntry.id });
    assert.equal(cleared.totals.activeUser, 0);
    assert.equal(cleared.entries[0].archiveReason, 'user-cleared');
    const restored = await edit(2, { ...save, restoreId: userEntry.id });
    assert.equal(restored.entries.find(e => e.zone === 'user' && e.state === 'active').derivedFrom, userEntry.id);

    const store = dynamicProfileStore(profileHome, env, t.root);
    const ai1 = store.apply({
      action: 'ai-update', card, baseRevision: 0, text: 'Initial AI statement.',
      basis: 'Observed in this task', originId: crypto.randomUUID(),
    });
    const editedAi = await edit(1, { action: 'ai-save', text: 'User revised AI statement.' });
    assert.equal(editedAi.entries.find(e => e.id === ai1.id).archiveReason, 'user-edited');
    const aiActive = editedAi.entries.find(e => e.zone === 'ai' && e.state === 'active');
    const clearedAi = await edit(2, { action: 'ai-clear', id: aiActive.id });
    assert.equal(clearedAi.totals.activeAi, 0);
    const restoredAi = await edit(3, { action: 'ai-save', text: 'Initial AI statement.', restoreId: ai1.id });
    assert.equal(restoredAi.entries.find(e => e.zone === 'ai' && e.state === 'active').derivedFrom, ai1.id);
    // AI can still auto-update after user edit/clear/restore without touching user zone.
    store.apply({
      action: 'ai-update', card, baseRevision: 4, text: 'Fresh AI statement.',
      basis: 'Observed again', originId: crypto.randomUUID(),
    });
    const afterAi = await refresh();
    assert.equal(afterAi.revisions[card].user, 3);
    assert.equal(afterAi.revisions[card].ai, 5);
    assert.equal(afterAi.totals.activeUser, 1);
    assert.equal(afterAi.totals.activeAi, 1);

    assert.deepEqual(homeSnapshot(t.home), beforeTailor);
    assert.deepEqual(treeSnapshot(t.userHome), beforeTargets);
    assert.equal(fs.existsSync(env.TAILOR_PILOT_HOME), false);
  });

  test(host + ' profile tool counts UTF-8 bytes with capability and rejects stale sessions without reflecting input', () => {
    const t = makeEnv();
    seed(t.home, t.run, t.root);
    const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root, host });
    call(handler, 'initialize', { capabilities: appCapabilities });
    const [open, , , setter] = handler.toolDefinitions();
    const uri = open._meta.ui.resourceUri;
    const page = call(handler, 'resources/read', { uri }).result.contents[0].text;
    const capability = page.match(/var switchCapability = "([a-f0-9]+)"/)[1];
    const args = { action: 'user-save', card: 'cognition', baseRevision: 0, text: 'Synthetic正文', capability, explicitConfirmation: true };
    const submit = fields => call(handler, 'tools/call', { name: setter.name, arguments: { ...args, ...fields } });
    assert.equal(submit({ capability: 'wrong' }).error.code, -32602);
    for (const fields of [
      { action: 'set' }, { action: 'clear' }, { action: 'ack-nudge' },
      { action: 'save' }, { action: 'observe' }, { action: 'merge-accept' },
      { action: 'ai-update', text: 'Obs', basis: 'Observed', originId: crypto.randomUUID() },
      { explicitConfirmation: false },
      { card: 'unknown' }, { home: t.root }, { ['__proto__']: {} },
    ]) {
      const denied = submit(fields);
      assert.equal(denied.result.isError, true);
      assert.ok(!JSON.stringify(denied).includes(args.text));
      assert.ok(!JSON.stringify(denied).includes(capability));
    }
    const padded = args.text + 'a'.repeat(8192 - Buffer.byteLength(JSON.stringify(args)));
    // At the transport limit the separate 600-byte validation still applies.
    assert.equal(submit({ text: padded }).result.isError, true);
    const tooLarge = submit({ text: padded + 'b' });
    assert.equal(tooLarge.error.code, -32602);
    assert.match(tooLarge.error.message, /too large/);
    assert.ok(!JSON.stringify(tooLarge).includes(args.text));
    call(handler, 'initialize', { capabilities: appCapabilities });
    assert.equal(submit({}).error.code, -32602);
    assert.equal(fs.existsSync(t.env.TAILOR_PROFILE_HOME), false);
  });

  test(host + ' app bridge toggles a rule, rejects stale writes and refreshes its fallback', async () => {
    const t = makeEnv();
    seed(t.home, t.run, t.root);
    const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root, host });
    call(handler, 'initialize', { capabilities: appCapabilities });
    const [open, , setter] = handler.toolDefinitions();
    assert.deepEqual(setter._meta.ui.visibility, ['app']);
    assert.equal(setter.annotations.readOnlyHint, false);
    const uri = open._meta.ui.resourceUri;
    const html = call(handler, 'resources/read', { uri }).result.contents[0].text;
    const restarted = createMcpHandler({ home: t.home, env: t.env, cwd: t.root, host });
    call(restarted, 'initialize', { capabilities: appCapabilities });
    if (host === 'codex') {
      assert.equal(restarted.toolDefinitions()[0]._meta.ui.resourceUri, uri);
      const prevFingerprint = 'ui://tailor/dashboard/' + (uri.endsWith('0123456789ab') ? 'fedcba987654' : '0123456789ab');
      const prevRead = call(restarted, 'resources/read', { uri: prevFingerprint });
      assert.equal(prevRead.result.contents[0].uri, prevFingerprint);
      assert.ok(prevRead.result.contents[0].text.includes('__tailorLoadState'));
      assert.equal(call(restarted, 'resources/read', { uri: prevFingerprint + '/extra' }).error.code, -32602);
      assert.equal(call(restarted, 'resources/read', { uri: 'ui://tailor/dashboard/zzzzzzzzzzzz' }).error.code, -32602);
      const legacy = 'ui://tailor/dashboard/0123456789ab/' + 'a'.repeat(24);
      assert.equal(call(restarted, 'resources/read', { uri: legacy }).result.contents[0].uri, legacy);
      assert.equal(call(restarted, 'resources/read', { uri: legacy + '/extra' }).error.code, -32602);
    } else {
      assert.notEqual(restarted.toolDefinitions()[0]._meta.ui.resourceUri, uri);
      assert.equal(call(restarted, 'resources/read', { uri }).error.code, -32602);
      assert.equal(call(restarted, 'resources/read', { uri: 'ui://tailor/dashboard/0123456789ab' }).error.code, -32602);
    }
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    let receive;
    let offline = false;
    const parent = {
      postMessage({ id, method, params }) {
        if (id == null) return;
        const reply = method === 'ui/initialize' ? { result: {} }
          : offline ? { result: { isError: true } } : call(host === 'codex' ? restarted : handler, method, params);
        queueMicrotask(() => receive({ source: parent, data: { ...reply, jsonrpc: '2.0', id } }));
      },
    };
    const window = { parent, addEventListener: (_, handler) => { receive = handler; } };
    const document = { documentElement: { classList: { add() {} } } };
    vm.runInNewContext(script, { window, document, setTimeout, clearTimeout });
    const rule = state => state.rules.find(r => r.id === 'r-0001');
    const initial = rule(await (await window.__tailorLoadState()).json());
    const change = { id: initial.id, enabled: false, updated: initial.updated };
    const invalid = call(handler, 'tools/call', { name: setter.name, arguments: { ...change, capability: 'invalid' } });
    assert.equal(invalid.error.code, -32602);
    await assert.rejects(window.__tailorSetRule({ ...change, enabled: 'false' }));
    const disabled = rule(await window.__tailorSetRule(change));
    assert.equal(disabled.state, 'disabled');
    await assert.rejects(window.__tailorSetRule({ ...change, enabled: true, updated: 'stale' }));
    offline = true;
    const cached = await window.__tailorLoadState();
    assert.equal(cached.snapshot, true);
    assert.equal(rule(await cached.json()).state, 'disabled');
    offline = false;
    const restored = await window.__tailorSetRule({ ...change, enabled: true, updated: disabled.updated });
    assert.equal(rule(restored).state, 'active');
  });
}

test('mcp reads are strictly read-only and failures do not leak protocol output', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const before = homeSnapshot(t.home);
  const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root });
  call(handler, 'initialize', {});
  call(handler, 'tools/list', {});
  call(handler, 'tools/call', { name: 'tailor.open', arguments: {} });
  call(handler, 'tools/call', { name: 'tailor.refresh', arguments: {} });
  call(handler, 'resources/list', {});
  call(handler, 'resources/read', { uri: MCP_UI_RESOURCE_URI });
  assert.deepEqual(homeSnapshot(t.home), before);

  const missingHome = makeEnv();
  const broken = createMcpHandler({ home: missingHome.home, env: missingHome.env, cwd: missingHome.root });
  const result = call(broken, 'tools/call', { name: 'tailor.open', arguments: {} }, 1);
  assert.equal(result.result.isError, true);
  assert.match(result.result.content[0].text, /Tailor error:/);
  assert.equal(call(broken, 'resources/read', { uri: MCP_UI_RESOURCE_URI }, 2).error.code, -32603);

  assert.equal(handler.handleMessage(null).error.code, -32600);
  assert.equal(call(handler, 'tailor/unknown', {}, 3).error.code, -32601);
  assert.equal(call(handler, 'tools/call', { arguments: {} }, 4).error.code, -32602);
});

test('mcp UI page embeds state safely and keeps the web fallback hook', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const handler = createMcpHandler({ home: t.home, env: t.env, cwd: t.root });
  const state = call(handler, 'tools/call', { name: 'tailor.open', arguments: {} }, 1).result.structuredContent;
  const text = '</script><script>unexpected()</script>\u2028\u2029';
  state.dynamic_profile.entries = [{ card: 'cognition', text }];
  const html = buildMcpUiPage(state);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('<script>'));
  assert.ok(html.includes('window.__tailorLoadState'));
  assert.ok(html.includes('/api/state'));
  assert.ok(html.includes(state.generated_at));
  assert.ok(html.includes('.embedded .app'));
  assert.ok(html.includes('--host-safe-bottom'));
  assert.ok(html.includes("classList.add('embedded')"));
  assert.ok(!html.includes('</script><script>unexpected()'));
  const embedded = html.match(/var embeddedState = (.+);/)[1];
  assert.equal(JSON.parse(embedded).dynamic_profile.entries[0].text, text);
});

test('MCP dashboard marks cached data after refresh failure and clears the warning on recovery', async () => {
  const html = buildMcpUiPage({ version: 'initial' });
  const bridge = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  let receive;
  let result = { isError: true };
  const parent = {
    postMessage({ id, method }) {
      if (id == null) return;
      const reply = method === 'ui/initialize' ? {} : result;
      queueMicrotask(() => receive({ source: parent, data: { jsonrpc: '2.0', id, result: reply } }));
    },
  };
  const window = { parent, addEventListener: (_, handler) => { receive = handler; } };
  const document = { documentElement: { classList: { add() {} } } };
  vm.runInNewContext(bridge, { window, document, setTimeout, clearTimeout });
  const cached = await window.__tailorLoadState();
  assert.equal(cached.snapshot, true);
  assert.equal((await cached.json()).version, 'initial');
  result = { structuredContent: { version: 'fresh' } };
  const live = await window.__tailorLoadState();
  assert.equal(live.snapshot, false);
  result = {};
  const fallback = await window.__tailorLoadState();
  assert.equal(fallback.snapshot, true);
  assert.equal((await fallback.json()).version, 'fresh');
});

test('mcp stdio transport handles JSON-RPC frames and parse errors', async () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const input = new PassThrough();
  const output = new PassThrough();
  output.setEncoding('utf8');
  let buffer = '';
  output.on('data', (chunk) => {
    buffer += chunk;
  });
  const done = startMcpStdio({ home: t.home, env: t.env, cwd: t.root, input, output });
  input.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  input.write('this is not json\n');
  input.write(Buffer.concat([
    Buffer.from('{"jsonrpc":"2.0","id":"'), Buffer.from([0xff]), Buffer.from('","method":"ping"}\n'),
  ]));
  const valid = Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: '卡片', method: 'ping' }) + '\r\n');
  const split = valid.indexOf('卡') + 1;
  input.write(valid.subarray(0, split));
  input.write(valid.subarray(split));
  input.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  input.end();
  await done;
  await new Promise((resolve) => setImmediate(resolve));
  const lines = buffer.trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(lines.length, 5);
  assert.equal(lines[0].id, 1);
  assert.equal(lines[0].result.serverInfo.name, 'tailor');
  assert.equal(lines[1].id, null);
  assert.equal(lines[1].error.code, -32700);
  assert.equal(lines[2].error.code, -32700);
  assert.equal(lines[3].id, '卡片');
  assert.equal(lines[4].id, 2);
  assert.ok(lines[4].result.tools.some((tool) => tool.name === 'tailor.open'));
});

test('tailor mcp CLI runs over stdio and exits cleanly when stdin closes', async () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const child = spawn(process.execPath, [CLI_PATH, 'mcp'], {
    cwd: t.root,
    env: { ...t.env, TAILOR_HOME: t.home },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    out += chunk;
  });
  child.stderr.on('data', (chunk) => {
    err += chunk;
  });
  const closed = new Promise((resolve) => child.on('close', (code) => resolve(code)));
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'tailor.open', arguments: {} } }) + '\n');
  child.stdin.end();
  const code = await closed;
  assert.equal(code, 0, err);
  assert.equal(err, '');
  const lines = out.trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].result.serverInfo.name, 'tailor');
  assert.equal(lines[1].result.structuredContent.counts.active_rules, 1);

  const help = t.run(['--help']);
  assert.equal(help.exitCode, 0);
  assert.match(help.stdout, /tailor mcp/);
  const withArg = t.run(['mcp', 'extra']);
  assert.equal(withArg.exitCode, 1);
  assert.match(withArg.stderr, /mcp takes no positional/);
  const missing = t.run(['mcp', '--home', path.join(t.root, 'does-not-exist')]);
  assert.equal(missing.exitCode, 1);
  assert.match(missing.stderr, /not initialized/);
});
