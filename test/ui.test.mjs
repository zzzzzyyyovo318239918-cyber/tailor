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
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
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
    assert.doesNotMatch(html, /https?:\/\//);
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

test('buildUiState exposes read-only dynamic_profile reservation without mutating stores', () => {
  const t = makeEnv();
  seed(t.home, t.run, t.root);
  const profileHome = path.join(t.root, 'dynamic-profile-home');
  const env = { ...t.env, TAILOR_PROFILE_HOME: profileHome };

  const uninit = buildUiState({ home: t.home, env, cwd: t.root });
  assert.equal(uninit.dynamic_profile.status, 'uninitialized');
  assert.equal(uninit.dynamic_profile.writeEnabled, false);
  assert.deepEqual(uninit.dynamic_profile.grants, []);
  assert.deepEqual(uninit.dynamic_profile.dimensions, ['communication', 'workflow', 'expertise']);
  assert.equal(fs.existsSync(profileHome), false);

  const obs = runCli(['user-profile', 'observe', '--json'], {
    env,
    cwd: t.root,
    readStdin: () => JSON.stringify({
      dimension: 'communication',
      key: 'answer-order',
      value: 'conclusion-first',
      scope: 'global',
      originId: crypto.randomUUID(),
    }),
  });
  assert.equal(obs.exitCode, 0);

  const ready = buildUiState({ home: t.home, env, cwd: t.root });
  assert.equal(ready.dynamic_profile.status, 'ready');
  assert.equal(ready.dynamic_profile.writeEnabled, false);
  assert.equal(ready.dynamic_profile.totals.observing, 1);
  assert.equal(ready.dynamic_profile.totals.usable, 0);
  assert.equal(ready.dynamic_profile.catalog.dimensions.length, 3);
});

test('UI page keeps Web profile read-only and invokes __tailorSetProfile only when host provides it', async () => {
  function mountPage(state, setProfile) {
    const nodes = new Map();
    const allElements = [];
    class Element {
      children = [];
      style = { setProperty() {} };
      constructor(tag) { this.tag = tag; allElements.push(this); }
      set id(value) { this.name = value; nodes.set(value, this); }
      get id() { return this.name; }
      appendChild(child) { this.children.push(child); }
      removeChild() { this.children.shift(); }
      get firstChild() { return this.children[0]; }
      addEventListener(type, handler) { this[type] = handler; }
      setAttribute(key, value) { this[key] = value; }
      focus() {}
    }
    for (const [, id] of UI_PAGE.matchAll(/ id="([^"]+)"/g)) new Element('static').id = id;
    const document = {
      documentElement: {},
      getElementById: id => nodes.get(id),
      createElement: tag => new Element(tag),
      createTextNode: textContent => ({ textContent }),
      querySelector: () => new Element('q'),
      querySelectorAll: () => [...nodes.values()].filter(node => node.role === 'switch'),
    };
    const window = {
      __tailorLoadState: () => ({ ok: true, json: async () => state }),
      ...(setProfile ? { __tailorSetProfile: setProfile } : {}),
    };
    vm.runInNewContext(UI_PAGE.split('<script>')[1].split('</script>')[0], { document, window });
    return { nodes, allElements };
  }

  const t = makeEnv();
  const profileHome = path.join(t.root, 'profile-home');
  const env = { ...t.env, TAILOR_PROFILE_HOME: profileHome };
  seed(t.home, t.run, t.root);
  const state = buildUiState({ home: t.home, env, cwd: t.root });

  // Web mode: no __tailorSetProfile -> zero profile selects or write buttons.
  const web = mountPage(state, null);
  await new Promise(resolve => setImmediate(resolve));
  web.nodes.get('tab-profile').click();
  assert.equal(web.allElements.filter(e => typeof e.id === 'string' && e.id.startsWith('dp-select-')).length, 0);
  assert.equal(web.allElements.filter(e => typeof e.id === 'string' && (e.id.startsWith('dp-retract-') || e.id.startsWith('dp-confirm-'))).length, 0);
  assert.equal(fs.existsSync(profileHome), false);

  // MCP writable mode: explicit select invokes __tailorSetProfile once.
  const calls = [];
  const mcp = mountPage(state, async payload => {
    calls.push(payload);
    return {
      ...state,
      dynamic_profile: {
        ...state.dynamic_profile,
        status: 'ready',
        totals: { ...state.dynamic_profile.totals, total: 1, confirmed: 1, usable: 1 },
        entries: [{
          id: 'dp-1',
          dimension: payload.dimension,
          key: payload.key,
          value: payload.value,
          scope: 'global',
          effectiveState: 'confirmed',
          conflict: false,
          sourceKind: 'user-explicit',
          evidenceCount: 0,
          usable: true,
          expireReason: null,
        }],
      },
    };
  });
  await new Promise(resolve => setImmediate(resolve));
  mcp.nodes.get('tab-profile').click();
  const sel = mcp.nodes.get('dp-select-communication-answer-order');
  assert.ok(sel);
  sel.change({ target: { value: 'conclusion-first' } });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls.map(c => ({ ...c })), [{
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    explicitConfirmation: true,
  }]);
  assert.ok(mcp.nodes.get('dp-retract-communication-answer-order'));
});
