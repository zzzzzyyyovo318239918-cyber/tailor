import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runCli } from '../dist/cli.js';
import { buildUiState, startUiServer } from '../dist/ui.js';
import { UI_PAGE } from '../dist/ui-page.js';
import { dynamicProfileStore } from '../dist/dynamic-profile.js';
import { setPanelProfile } from '../dist/panel-profile.js';
import vm from 'node:vm';

test('panel switches language across views and saves only explicit rule changes', async () => {
  const env = makeEnv();
  seed(env.home, env.run, env.root);
  const state = buildUiState({ home: env.home, env: env.env, cwd: env.root });
  const nodes = new Map();
  class Element {
    children = [];
    style = { setProperty() {} };
    set id(value) { this.name = value; nodes.set(value, this); }
    get id() { return this.name; }
    appendChild(child) { this.children.push(child); }
    removeChild() { this.children.shift(); }
    get firstChild() { return this.children[0]; }
    addEventListener(type, handler) { this[type] = handler; }
    setAttribute(key, value) { this[key] = value; }
    focus() {}
  }
  for (const [, id] of UI_PAGE.matchAll(/ id="([^"]+)"/g)) new Element().id = id;
  const document = {
    documentElement: {},
    getElementById: id => nodes.get(id),
    createElement: () => new Element(),
    createElementNS: () => new Element(),
    createTextNode: textContent => ({ textContent }),
    querySelector: () => new Element(),
    querySelectorAll: () => [...nodes.values()].filter(node => node.role === 'switch'),
  };
  const writes = [];
  const window = {
    __tailorLoadState: () => ({ ok: true, json: async () => state }),
    __tailorSetRule: async change => {
      writes.push({ ...change });
      return { ...state, rules: state.rules.map(r => r.id === change.id ? { ...r, state: 'disabled' } : r) };
    },
  };
  vm.runInNewContext(UI_PAGE.split('<script>')[1].split('</script>')[0], { document, window });
  await new Promise(resolve => setImmediate(resolve));
  const language = nodes.get('language');
  language.value = 'en';
  language.change();
  for (const tab of ['growth', 'health', 'profile', 'overview', 'rules']) nodes.get('tab-' + tab).click();
  assert.equal(nodes.get('tab-rules').textContent, 'Rules');
  assert.equal(writes.length, 0);
  nodes.get('switch-r-0001').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(writes, [{ id: 'r-0001', enabled: false, updated: state.rules.find(r => r.id === 'r-0001').updated }]);
  assert.equal(nodes.get('switch-r-0001')['aria-checked'], 'false');
  language.value = 'zh';
  language.change();
  assert.equal(nodes.get('tab-rules').textContent, '规则');
});

const CLI_PATH = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-ui-test-'));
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

function rawStatus(port, pathName, headers) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: pathName, method: 'GET', headers },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForUrl(getOutput, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const match = /http:\/\/127\.0\.0\.1:\d+/.exec(getOutput());
    if (match) return match[0];
    await delay(50);
  }
  throw new Error('Timed out waiting for the UI server URL.');
}

test('ui validates initialized store, positional args, and --port', () => {
  const t = makeEnv();

  const uninit = t.run(['ui']);
  assert.equal(uninit.exitCode, 1);
  assert.match(uninit.stderr, /not initialized/);

  assert.equal(t.run(['init']).exitCode, 0);

  const ok = t.run(['ui']);
  assert.equal(ok.exitCode, 0, ok.stderr);
  assert.equal(ok.ui.port, 7575);
  assert.equal(ok.ui.home, t.home);
  assert.equal(ok.ui.cwd, t.root);

  const ephem = t.run(['ui', '--port', '0']);
  assert.equal(ephem.exitCode, 0, ephem.stderr);
  assert.equal(ephem.ui.port, 0);

  const badAlpha = t.run(['ui', '--port', 'abc']);
  assert.equal(badAlpha.exitCode, 1);
  assert.match(badAlpha.stderr, /Invalid --port value "abc"/);

  const badRange = t.run(['ui', '--port', '70000']);
  assert.equal(badRange.exitCode, 1);
  assert.match(badRange.stderr, /Invalid --port value "70000"/);

  const extra = t.run(['ui', 'extra']);
  assert.equal(extra.exitCode, 1);
  assert.match(extra.stderr, /no positional arguments/);

  const help = t.run(['--help']);
  assert.equal(help.exitCode, 0);
  assert.match(help.stdout, /tailor ui \[--port <n>\]/);
});

test('buildUiState combines rules, candidates, legacy, report, prune, doctor, and profile', () => {
  const t = makeEnv();
  const run = (argv) => t.run(argv);
  seed(t.home, run, t.root);

  const state = buildUiState({ home: t.home, env: t.env, cwd: t.root });

  assert.equal(state.home, t.home);
  assert.match(state.version, /^\d+\.\d+\.\d+/);
  assert.deepEqual(state.counts, state.doctor.counts);
  assert.equal(state.counts.active_rules, 1);
  assert.equal(state.counts.disabled_rules, 1);
  assert.equal(state.counts.candidates, 1);
  assert.equal(state.counts.legacy, 1);

  assert.deepEqual(state.rules.map((rule) => rule.id), ['r-0001', 'r-0002']);
  assert.equal(state.rules[0].state, 'active');
  assert.equal(state.rules[1].state, 'disabled');
  assert.equal(state.rules[0].source.kind, 'manual');
  assert.equal(state.rules[1].superseded_by, null);

  assert.equal(state.candidates.length, 1);
  assert.equal(state.candidates[0].id, 'c-0001');
  assert.equal(state.candidates[0].state, 'candidate');
  assert.deepEqual(state.candidates[0].conflicts, []);
  assert.equal(state.candidates[0].source.quote, 'keep replies short');

  assert.equal(state.legacy.length, 1);
  assert.equal(state.legacy[0].id, 'l-0001');
  assert.match(state.legacy[0].text, /Check status\./);

  assert.equal(state.report.growth.corrections_total, 1);
  assert.equal(state.report.growth.recurrences, 1);
  assert.equal(state.report.growth.recurrence_rate, 1);
  assert.equal(state.report.growth.top_recurring.length, 1);
  assert.equal(state.report.growth.top_recurring[0].rule_id, 'r-0001');
  assert.equal(state.report.sync_targets.length, 1);
  assert.equal(state.report.sync_targets[0].target, 'dsh');

  assert.equal(state.prune.thresholds.recurrence_min, 2);
  assert.ok(Array.isArray(state.prune.high_recurrence.items));
  assert.ok(Array.isArray(state.prune.pending_candidates.items));
  assert.ok(Array.isArray(state.prune.near_duplicates.items));
  assert.ok(Array.isArray(state.prune.budget.items));

  assert.equal(state.profile.totals.active_global_rules, 1);
  assert.equal(state.profile.totals.corrections, 0);
  assert.equal(state.profile.totals.manual, 1);
  assert.equal(state.profile.categories.workflow.length, 1);

  assert.equal(typeof state.doctor.ok, 'boolean');
  assert.ok(Array.isArray(state.doctor.findings));
  assert.ok(Array.isArray(state.doctor.targets));
});

test('ui --json prints the read-only state projection and never writes the store', () => {
  const t = makeEnv();
  const run = (argv) => t.run(argv);

  const uninit = t.run(['ui', '--json']);
  assert.equal(uninit.exitCode, 1);
  assert.match(uninit.stderr, /not initialized/);

  seed(t.home, run, t.root);
  const before = homeSnapshot(t.home);
  const res = t.run(['ui', '--json']);
  assert.equal(res.exitCode, 0, res.stderr);
  assert.equal(res.ui, undefined);
  assert.equal(res.stderr, '');
  assert.equal(res.stdout.endsWith('\n'), true);
  assert.equal(res.stdout.trim().split('\n').length, 1);
  const state = JSON.parse(res.stdout);
  assert.equal(state.home, t.home);
  assert.ok(Array.isArray(state.rules));
  assert.ok(Array.isArray(state.candidates));
  assert.ok(Array.isArray(state.legacy));
  assert.equal(state.counts.active_rules, 1);
  assert.equal(state.counts.disabled_rules, 1);
  assert.equal(state.counts.candidates, 1);
  assert.equal(state.rules[0].id, 'r-0001');
  assert.equal(typeof state.doctor.ok, 'boolean');
  assert.equal(state.profile.totals.active_global_rules, 1);
  assert.equal(state.report.growth.corrections_total, 1);
  assert.ok(state.prune && state.prune.thresholds);
  assert.deepEqual(homeSnapshot(t.home), before);

  const withPort = t.run(['ui', '--json', '--port', '0']);
  assert.equal(withPort.exitCode, 1);
  assert.match(withPort.stderr, /--json cannot be combined with --port/);

  const help = t.run(['--help']);
  assert.match(help.stdout, /tailor ui \[--port <n>\] \[--json\]/);
  assert.match(help.stdout, /--json prints the same read-only state projection/);
});

test('ui server serves the read-only dashboard with security headers and host checks', async () => {
  const t = makeEnv();
  const run = (argv) => t.run(argv);
  seed(t.home, run, t.root);

  const before = homeSnapshot(t.home);
  const handle = await startUiServer({ home: t.home, env: t.env, cwd: t.root, port: 0 });
  try {
    assert.match(handle.url, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.notEqual(handle.port, 0);
    assert.equal(handle.home, t.home);

    const htmlRes = await fetch(`${handle.url}/`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type') ?? '', /text\/html/);
    assert.match(htmlRes.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    assert.match(htmlRes.headers.get('content-security-policy') ?? '', /script-src 'unsafe-inline'/);
    assert.equal(htmlRes.headers.get('cache-control'), 'no-store');
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(htmlRes.headers.get('referrer-policy'), 'no-referrer');
    const html = await htmlRes.text();
    assert.match(html, /<title>Tailor/);
    assert.match(html, /\/api\/state/);
    assert.doesNotMatch(html, /<script[^>]+src=/i);
    assert.doesNotMatch(html, /<link[^>]+href=["']https?:/i);
    // The SVG namespace is an identifier, never a resource request.
    assert.doesNotMatch(html.replace("createElementNS('http://www.w3.org/2000/svg', tag)", ''), /https?:\/\/|innerHTML|setInterval/i);
    assert.match(html, /只读面板/);
    // The status badge is a DOM node. Passing it as el's text renders [object HTMLSpanElement].
    assert.match(html, /add\(el\('td'\), statusPill\(tg\.status\)\)/);

    const stateRes = await fetch(`${handle.url}/api/state`);
    assert.equal(stateRes.status, 200);
    assert.match(stateRes.headers.get('content-type') ?? '', /application\/json/);
    assert.equal(stateRes.headers.get('cache-control'), 'no-store');
    assert.equal(stateRes.headers.get('x-content-type-options'), 'nosniff');
    assert.match(stateRes.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    const data = await stateRes.json();
    const cli = JSON.parse(run(['ui', '--json']).stdout);
    for (const sample of [cli, data]) {
      const expected = buildUiState({ home: t.home, env: t.env, cwd: t.root, now: new Date(sample.generated_at) });
      assert.deepEqual(sample, JSON.parse(JSON.stringify(expected)));
    }
    assert.equal(data.home, t.home);
    assert.equal(data.rules.length, 2);
    assert.equal(data.candidates.length, 1);
    assert.equal(data.legacy.length, 1);
    assert.equal(data.report.growth.corrections_total, 1);
    assert.ok(data.prune && data.doctor && data.profile);
    assert.deepEqual(data.counts, data.doctor.counts);

    const favicon = await fetch(`${handle.url}/favicon.ico`);
    assert.equal(favicon.status, 204);

    const missing = await fetch(`${handle.url}/nope`);
    assert.equal(missing.status, 404);
    const missingBody = await missing.json();
    assert.equal(missingBody.error, 'Not found.');

    const post = await fetch(`${handle.url}/api/state`, { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('allow'), 'GET');
    assert.match(await post.text(), /Method Not Allowed/);

    assert.equal(await rawStatus(handle.port, '/api/state', { Host: 'evil.example' }), 400);
    assert.equal(await rawStatus(handle.port, '/api/state', { Host: `127.0.0.1:${handle.port + 1}` }), 400);
    assert.equal(await rawStatus(handle.port, '/api/state', { Host: `127.0.0.1:${handle.port}` }), 200);
    assert.equal(await rawStatus(handle.port, '/api/state', { Host: `localhost:${handle.port}` }), 200);
  } finally {
    await handle.close();
  }
  assert.deepEqual(homeSnapshot(t.home), before);
});

test('startUiServer refuses an uninitialized store', async () => {
  const t = makeEnv();
  await assert.rejects(
    () => startUiServer({ home: t.home, env: t.env, cwd: t.root, port: 0 }),
    /not initialized/,
  );
});

test('tailor ui starts from the CLI entry and serves /api/state', async () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);

  const child = spawn(process.execPath, [CLI_PATH, 'ui', '--port', '0'], {
    cwd: t.root,
    env: t.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout.on('data', (chunk) => {
    out += chunk.toString('utf8');
  });
  child.stderr.on('data', (chunk) => {
    err += chunk.toString('utf8');
  });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  try {
    const url = await waitForUrl(() => out, 15000);
    assert.match(out, /Tailor UI is running at/);
    assert.match(out, /press Ctrl\+C to stop/);
    assert.equal(err, '');

    const res = await fetch(`${url}/api/state`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.rules.length, 2);

    const page = await fetch(`${url}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /只读仪表盘/);
  } finally {
    child.kill();
    await Promise.race([exited, delay(5000)]);
  }
});

function profileFixture() {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const home = t.env.TAILOR_PROFILE_HOME;
  const store = dynamicProfileStore(home, t.env, t.root);
  const snapshot = () => buildUiState({ home: t.home, env: t.env, cwd: t.root });
  const save = payload => {
    setPanelProfile(t.env, t.root, { ...payload });
    return snapshot();
  };
  const aiUpdate = (card, text, baseRevision = 0, basis = 'Reviewed a sample task.') => {
    const res = store.apply({ action: 'ai-update', card, text, basis, baseRevision, originId: crypto.randomUUID() });
    return res.id;
  };
  return { ...t, profileHome: home, snapshot, save, aiUpdate };
}

const painted = () => new Promise(resolve => setImmediate(resolve));

async function mountProfile(snapshot, setProfile, cached = false) {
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
    set innerHTML(_) { assert.fail('Dynamic text must not use markup'); }
  }
  for (const [, id] of UI_PAGE.matchAll(/ id="([^"]+)"/g)) new Element('static').id = id;
  const document = {
    documentElement: {},
    getElementById: id => nodes.get(id),
    createElement: tag => new Element(tag),
    createElementNS: (ns, tag) => {
      assert.equal(ns, 'http://www.w3.org/2000/svg');
      return new Element(tag);
    },
    createTextNode: textContent => ({ textContent }),
    querySelector: () => new Element('q'),
    querySelectorAll: () => [],
  };
  const window = {
    __tailorLoadState: () => ({ ok: true, snapshot: cached, json: async () => snapshot() }),
    ...(setProfile ? { __tailorSetProfile: setProfile } : {}),
  };
  vm.runInNewContext(UI_PAGE.split('<script>')[1].split('</script>')[0], { document, window, TextEncoder });
  await painted();
  nodes.get('tab-profile').click();
  function flatten(node) {
    return [node, ...(node.children ?? []).flatMap(flatten)];
  }
  const view = () => flatten(nodes.get('view'));
  const get = id => view().find(n => n.id === 'dp-' + id);
  const type = (zone, key, value) => {
    const input = get('input-' + zone + '-' + key);
    input.value = value;
    input.input();
  };
  const refresh = async () => {
    nodes.get('refresh').click();
    await painted();
  };
  return { nodes, view, get, type, refresh };
}

test('SVG summaries cover five tabs, zero values, actual rate, target limits and live rule filters', async () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const state = buildUiState({ home: t.home, env: t.env, cwd: t.root });
  const ui = await mountProfile(() => state);
  const charts = () => ui.view().filter(n => n.tag === 'svg');
  const tab = name => ui.nodes.get('tab-' + name).click();
  for (const name of ['overview', 'rules', 'growth', 'health', 'profile']) {
    tab(name);
    assert.ok(charts().length >= 2, name);
    for (const svg of charts()) {
      assert.equal(svg.role, 'img');
      assert.ok(svg.viewBox && svg['aria-label']);
      assert.equal(svg.children[0].tag, 'title');
      assert.equal(svg.children[0].textContent, svg['aria-label']);
      assert.doesNotMatch(JSON.stringify(svg), /NaN|Infinity/);
    }
  }
  Object.assign(state, profileFixture().snapshot());
  state.report.growth.recurrence_rate = 0.0125;
  state.doctor.targets = [{ target: 'codex', scope: 'global', status: 'drift', block_bytes: 72000, budget_bytes: 65536 }];
  tab('overview');
  assert.ok(ui.view().some(n => n['stroke-dasharray'] === '1.25 100'));
  assert.ok(charts().some(n => n['aria-label'].includes('72000 / 65536')));
  state.doctor.targets[0].status = 'error';
  tab('health');
  assert.ok(ui.view().some(n => n.className?.includes('pill-danger') && n.textContent === '错误'));
  tab('overview');
  const cat = state.rules.find(r => r.state === 'active').category;
  ui.view().find(n => n['data-category'] === cat).click();
  assert.equal(ui.nodes.get('rules-count').textContent, '显示 1 / 2 条规则');
  const input = ui.view().find(n => n.type === 'search');
  input.value = 'no-matches';
  input.input();
  assert.equal(ui.nodes.get('rules-count').textContent, '显示 0 / 2 条规则');
  assert.ok(charts().every(n => n.children.filter(c => c.tag === 'rect').slice(1).every(c => !Number(c.width))));
});

test('large histories keep every original reachable but defer older comparisons until requested', async () => {
  const state = profileFixture().snapshot();
  const dp = state.dynamic_profile;
  dp.status = 'ready';
  dp.entries = Array.from({ length: 101 }, (_, i) => ({
    id: String(i), card: 'background', zone: 'user', actor: 'user', baseRevision: i,
    state: i === 100 ? 'active' : 'history', text: 'revision-' + i, archiveReason: 'user-updated',
  }));
  const ui = await mountProfile(() => state);
  assert.equal(ui.view().filter(n => n.className === 'dp-history-item').length, 100);
  assert.equal(ui.view().filter(n => n.tag === 'ins').length, 8);
  ui.view().find(n => n.textContent === '对比视图').click();
  assert.ok(ui.view().some(n => n.tag === 'del' && n.textContent === 'revision-90'));
  assert.ok(ui.view().some(n => n.tag === 'ins' && n.textContent === 'revision-91'));
});

test('read-only history compares older to newer within each card and zone, preserving clear and literal text', async () => {
  const t = profileFixture();
  const save = (text, baseRevision) => t.save({ action: 'user-save', card: 'background', text, baseRevision, explicitConfirmation: true });
  save('旧 v1', 0);
  t.aiUpdate('background', 'Other zone.');
  t.aiUpdate('cognition', 'Other card.');
  save('新 v2', 1);
  save('新 <script>', 2);
  const ui = await mountProfile(t.snapshot);
  const tagged = tag => ui.view().filter(n => n.tag === tag).map(n => n.textContent);
  const click = label => ui.view().find(n => n.textContent === label).click();
  const pools = ui.view().filter(n => n.tag === 'svg' && n['aria-label'].endsWith('/ 1800'));
  assert.equal(pools.length, 2);
  const widths = svg => svg.children.filter(n => n.tag === 'rect').slice(1).map(n => n.width);
  assert.deepEqual(widths(pools[0]), [Buffer.byteLength('新 <script>') / 1800 * 1000, 0, 0, 0]);
  assert.deepEqual(widths(pools[1]), [11 / 1800 * 1000, 0, 11 / 1800 * 1000, 0]);
  assert.deepEqual(tagged('del'), ['旧', 'v1']);
  assert.deepEqual(tagged('ins'), ['新', 'v2']);
  assert.equal(ui.view().filter(n => n.textContent === '首次记录').length, 1);
  click('纯原文');
  assert.deepEqual(tagged('del'), []);
  assert.ok(ui.view().some(n => n.textContent === '新 v2'));
  click('查看相对上一版改动');
  assert.deepEqual(tagged('del'), ['v2']);
  assert.deepEqual(tagged('ins'), ['<script>']);
  assert.deepEqual(tagged('script'), []);
  const id = t.snapshot().dynamic_profile.entries.at(-1).id;
  t.save({ action: 'user-clear', card: 'background', baseRevision: 3, id, explicitConfirmation: true });
  await ui.refresh();
  assert.ok(ui.view().some(n => n.textContent === '用户已清空'));
  assert.ok(tagged('ins').includes('<script>'));
  assert.ok(!ui.view().some(n => n.textContent === '查看相对上一版改动'));
});

test('read-only profile snapshot shows dual zones and budgets, and Web/cached views never expose editing', async () => {
  const t = profileFixture();
  const empty = t.snapshot().dynamic_profile;
  assert.equal(empty.version, 3);
  assert.equal(empty.status, 'uninitialized');
  assert.equal(empty.writeEnabled, false);
  assert.deepEqual(empty.grants, []);
  assert.deepEqual(empty.catalog.cards.map(c => c.card), ['background', 'collaboration', 'cognition', 'boundaries']);
  assert.ok(empty.catalog.cards.every(c => c.zh && c.en && c.descriptionZh && c.descriptionEn));
  assert.equal(fs.existsSync(t.profileHome), false);
  const text = '<script>alert(1)</script>';
  const basis = '<img src=x onerror=alert(2)>'.padEnd(140, '中'); // >360 B
  assert.throws(() => t.aiUpdate('background', text, 0, basis));
  const okBasis = 'Reviewed sample <img src=x>.'.padEnd(120, '中');
  assert.ok(Buffer.byteLength(okBasis, 'utf8') <= 360);
  t.aiUpdate('background', text, 0, okBasis);
  const before = treeSnapshot(t.root);
  assert.equal(t.snapshot().dynamic_profile.totals.activeAi, 1);
  assert.equal(t.snapshot().dynamic_profile.totals.activeUser, 0);
  for (const ui of [await mountProfile(t.snapshot), await mountProfile(t.snapshot, t.save, true)]) {
    assert.equal(ui.view().filter(n => n.className === 'dp-card').length, 4);
    assert.equal(ui.view().filter(n => n.className === 'dp-zone').length, 8);
    assert.equal(ui.view().filter(n => n.className === 'dp-budget-item').length, 2);
    assert.ok(ui.view().some(n => n.textContent === text));
    assert.ok(ui.view().some(n => n.textContent?.includes(okBasis)));
    assert.ok(!ui.view().some(n => ['textarea', 'select', 'button', 'script', 'img'].includes(n.tag)));
  }
  assert.deepEqual(treeSnapshot(t.root), before);
  assert.doesNotMatch(UI_PAGE, /window\.__tailorSetProfile\s*=(?!=)|innerHTML|dp-select|copy-prompt|merge-accept|rewrite-accept/);
});

test('dual-zone edits require explicit save, enforce UTF-8 byte & pool caps, and restore both zones', async () => {
  const t = profileFixture();
  const before = homeSnapshot(t.home);
  const calls = [];
  const ui = await mountProfile(t.snapshot, async change => {
    calls.push({ ...change });
    return t.save(change);
  });
  const { get, type, nodes } = ui;
  get('edit-user-cognition').click();
  type('user', 'cognition', 'Draft for another card');
  get('edit-user-background').click();
  for (const invalid of ['   ', 'a\x00b', '\ud800', '🍀'.repeat(151), '界'.repeat(201)]) {
    type('user', 'background', invalid);
    assert.ok(get('save-user-background').disabled);
  }
  const text = '🍀'.repeat(149) + '\nabc'; // 596 + 1 + 3 = 600 B
  type('user', 'background', '  ' + text + ' ');
  assert.match(get('count-user-background').textContent, /600 \/ 600 B/);
  assert.equal(get('save-user-background').disabled, false);
  nodes.get('language').value = 'en';
  nodes.get('language').change();
  await ui.refresh();
  assert.equal(get('input-user-background').value.trim(), text);
  assert.equal(get('input-user-cognition').value, 'Draft for another card');
  assert.equal(get('save-user-background').textContent, 'Save');
  assert.equal(calls.length, 0);

  const save = get('save-user-background');
  save.click();
  save.click();
  await painted();
  assert.deepEqual(calls, [{ action: 'user-save', card: 'background', text, baseRevision: 0, explicitConfirmation: true }]);
  const originalUser = t.snapshot().dynamic_profile.entries[0];
  get('edit-user-background').click();
  type('user', 'background', 'unsaved');
  get('cancel-user-background').click();
  assert.equal(calls.length, 1);
  get('edit-user-background').click();
  type('user', 'background', 'Updated context');
  get('save-user-background').click();
  await painted();
  get('clear-user-background').click();
  await painted();
  assert.equal(t.snapshot().dynamic_profile.totals.activeUser, 0);
  get('restore-' + originalUser.id + '-background').click();
  assert.equal(get('input-user-background').value, text);
  assert.equal(calls.length, 3);
  get('save-user-background').click();
  await painted();
  assert.equal(calls[3].restoreId, originalUser.id);
  assert.equal(t.snapshot().dynamic_profile.entries.find(e => e.zone === 'user' && e.state === 'active').text, text);
  assert.equal(get('input-user-cognition').value, 'Draft for another card');
  assert.equal(t.snapshot().dynamic_profile.revisions.cognition.user, 0);
  assert.deepEqual(homeSnapshot(t.home), before);
});

test('AI auto-profile supports user edit, clear, restore from history and full v1.7 bilingual badges', async () => {
  const t = profileFixture();
  const ai1 = t.aiUpdate('background', 'Uses TypeScript daily.');
  const calls = [];
  const ui = await mountProfile(t.snapshot, change => {
    calls.push({ ...change });
    return t.save(change);
  });
  const textAll = () => ui.view().map(n => n.textContent ?? '').join(' ');
  assert.ok(textAll().includes('仅本地保存 · 不同步'));
  assert.ok(textAll().includes('我的说明'));
  assert.ok(textAll().includes('AI 自动画像'));
  assert.ok(textAll().includes('Uses TypeScript daily.'));
  assert.ok(textAll().includes('AI 已更新'));

  ui.get('edit-ai-background').click();
  ui.type('ai', 'background', 'Uses TypeScript and Node.');
  ui.get('save-ai-background').click();
  await painted();
  ui.get('clear-ai-background').click();
  await painted();
  assert.equal(t.snapshot().dynamic_profile.totals.activeAi, 0);
  assert.ok(textAll().includes('历史记录 (2)'));
  assert.ok(textAll().includes('用户已改写'));
  assert.ok(textAll().includes('用户已清空'));

  ui.get('restore-' + ai1 + '-background').click();
  assert.equal(ui.get('input-ai-background').value, 'Uses TypeScript daily.');
  ui.get('save-ai-background').click();
  await painted();
  assert.deepEqual(calls.map(c => c.action), ['ai-save', 'ai-clear', 'ai-save']);
  assert.equal(calls[2].restoreId, ai1);
  assert.equal(t.snapshot().dynamic_profile.totals.activeAi, 1);
});

test('v1/v2 legacy data, write errors and concurrent edits cannot silently replace profile content', async () => {
  const t = profileFixture();
  const ui = await mountProfile(t.snapshot, () => { throw new Error('private error'); });
  ui.get('edit-user-boundaries').click();
  ui.type('user', 'boundaries', 'Draft');
  ui.get('save-user-boundaries').click();
  await painted();
  assert.equal(ui.get('input-user-boundaries').value, 'Draft');
  assert.ok(ui.view().some(n => n.role === 'alert'));
  assert.ok(!ui.view().some(n => n.textContent?.includes('private error')));
  t.save({ action: 'user-save', card: 'boundaries', text: 'Changed elsewhere', baseRevision: 0, explicitConfirmation: true });
  await ui.refresh();
  assert.equal(ui.get('input-user-boundaries').value, 'Draft');
  assert.equal(ui.get('save-user-boundaries').disabled, true);
  assert.ok(ui.view().some(n => n.textContent === 'Changed elsewhere'));

  for (const version of [1, 2]) {
    const old = profileFixture();
    fs.mkdirSync(old.profileHome);
    fs.writeFileSync(path.join(old.profileHome, 'dynamic-profile.json'), JSON.stringify({ version, entries: [] }));
    const before = treeSnapshot(old.root);
    const legacy = await mountProfile(old.snapshot, old.save);
    assert.ok(legacy.view().some(n => n.textContent?.includes('旧版画像')));
    assert.equal(legacy.get('edit-user-background'), undefined);
    assert.equal(legacy.get('edit-ai-background'), undefined);
    assert.deepEqual(treeSnapshot(old.root), before);
  }
});

test('buildUiState keeps report.growth.prune aligned with state.prune', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0);
  assert.equal(t.run(['candidate', 'Mid-age draft.', '--quote', 'fifteen days', '--category', 'output']).exitCode, 0);
  const now = new Date('2026-12-20T12:00:00+08:00');
  const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
  const candFile = path.join(t.home, 'candidates', 'c-0001.md');
  fs.writeFileSync(
    candFile,
    fs.readFileSync(candFile, 'utf8').replace(/^updated: ".*"$/m, `updated: ${JSON.stringify(daysAgo(15))}`),
    'utf8',
  );
  const events = [
    { at: daysAgo(15), type: 'correction.observed', quote: 'first', agent: 'dsh', project: null, rule_id: 'r-0001', source: 'session' },
    { at: daysAgo(15), type: 'correction.observed', quote: 'second', agent: 'dsh', project: null, rule_id: 'r-0001', source: 'session' },
  ];
  fs.writeFileSync(path.join(t.home, 'events.jsonl'), events.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');

  const state = buildUiState({ home: t.home, env: t.env, cwd: t.root, now });
  assert.equal(state.report.growth.corrections_total, 0);
  assert.deepEqual(state.report.growth.prune, {
    high_recurrence: state.prune.high_recurrence.items.length,
    pending_candidates: state.prune.pending_candidates.items.length,
    near_duplicates: state.prune.near_duplicates.items.length,
    budget: state.prune.budget.items.length,
  });
  assert.deepEqual(state.report.growth.prune, {
    high_recurrence: 1,
    pending_candidates: 0,
    near_duplicates: 0,
    budget: 0,
  });
});
