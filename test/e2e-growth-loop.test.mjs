import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CANDIDATE_PATH, ROUTE_PREFIX, STATE_PATH, SYNC_PATH, createRouteHandler } from '../dsh-plugin/host.js';

const REPO_DIR = fileURLToPath(new URL('..', import.meta.url));
const CLI_PATH = path.join(REPO_DIR, 'dist', 'cli.js');

function runCliProc(argv, env, cwd, input) {
  const res = spawnSync(process.execPath, [CLI_PATH, ...argv], {
    cwd,
    env,
    input,
    encoding: 'utf8',
    timeout: 15000,
  });
  return { status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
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
  throw new Error(`Timed out waiting for UI server URL. Output:\n${getOutput()}`);
}

function startMcpProc(env, cwd) {
  const child = spawn(process.execPath, [CLI_PATH, 'mcp'], {
    cwd,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let buf = '';
  let err = '';
  const waiters = new Map();
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => {
    err += chunk;
  });
  child.stdout.on('data', (chunk) => {
    buf += chunk;
    while (true) {
      const idx = buf.indexOf('\n');
      if (idx < 0) break;
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      const resolve = waiters.get(msg.id);
      if (resolve) {
        waiters.delete(msg.id);
        resolve(msg);
      }
    }
  });
  let nextId = 1;
  const rpc = (method, params) => {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(id);
        reject(new Error(`MCP RPC timeout on ${method}. stderr: ${err}`));
      }, 10000);
      waiters.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  };
  const close = () =>
    new Promise((resolve) => {
      child.once('close', () => resolve(err));
      child.stdin.end();
    });
  return { rpc, close };
}

test('real subprocess E2E: self-review + profile ai-update + execution-gap -> MCP stdio & DSH HTTP confirm/toggle/sync -> tri-host 3-block verify + doctor ok + Web 405', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-e2e-growth-loop-'));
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

  try {
    // 0. Seed handwritten host files across DSH, Codex, and Antigravity
    const hostFiles = {
      dsh: {
        path: path.join(userHome, '.dsh', 'AGENTS.md'),
        handwritten: '# DSH Handwritten Notes\n\nKeep byte-for-byte intact.\n',
      },
      codex: {
        path: path.join(userHome, '.codex', 'AGENTS.md'),
        handwritten: '# Codex Handwritten Notes\n\nUntouched header.\n',
      },
      antigravity: {
        path: path.join(userHome, '.gemini', 'config', 'GEMINI.md'),
        handwritten: '# Antigravity Handwritten Notes\n\nPreserved section.\n',
      },
    };
    for (const host of Object.values(hostFiles)) {
      fs.mkdirSync(path.dirname(host.path), { recursive: true });
      fs.writeFileSync(host.path, host.handwritten, 'utf8');
    }

    // 1. Init store, enable persistent dual-zone profile sync, add baseline rule
    assert.equal(runCliProc(['init'], env, root).status, 0);
    assert.equal(runCliProc(['sync', '--set-profile-sync', 'user,ai'], env, root).status, 0);
    assert.equal(
      runCliProc(['add', 'Lead with the conclusion first.', '--category', 'communication'], env, root).status,
      0,
    ); // r-0001

    // 2. AI self-review candidate + user-profile user-save & ai-update + execution-gap corrections
    const cand1Res = runCliProc(
      [
        'candidate',
        'Verify typecheck and build before handoff.',
        '--category',
        'workflow',
        '--source-kind',
        'self-review',
        '--agent',
        'antigravity',
        '--basis',
        'Reworked once after missing a build error on a refactor.',
      ],
      env,
      root,
    );
    assert.equal(cand1Res.status, 0, cand1Res.stderr); // c-0001

    const cand2Res = runCliProc(
      [
        'candidate',
        'Keep diff summaries concise.',
        '--category',
        'output',
        '--source-kind',
        'self-review',
        '--agent',
        'dsh',
        '--basis',
        'Expanded verbose diff commentary twice in one task.',
      ],
      env,
      root,
    );
    assert.equal(cand2Res.status, 0, cand2Res.stderr); // c-0002

    const userSaveRes = runCliProc(
      ['user-profile', 'user-save', '--profile-home', profileHome, '--json'],
      env,
      root,
      JSON.stringify({
        action: 'user-save',
        card: 'cognition',
        baseRevision: 0,
        explicitConfirmation: true,
        text: 'Prefers concise plain-language explanations.',
      }),
    );
    assert.equal(userSaveRes.status, 0, userSaveRes.stderr);

    const aiUpdateRes = runCliProc(
      ['user-profile', 'ai-update', '--profile-home', profileHome, '--json'],
      env,
      root,
      JSON.stringify({
        action: 'ai-update',
        card: 'background',
        baseRevision: 0,
        originId: crypto.randomUUID(),
        text: 'Works across Windows PowerShell, DSH, Codex, and Antigravity.',
        basis: 'Observed cross-host CLI workflow during this task.',
      }),
    );
    assert.equal(aiUpdateRes.status, 0, aiUpdateRes.stderr);

    for (const summary of [
      'Omitted upfront conclusion in initial diagnosis summary.',
      'Delayed conclusion until end of second troubleshooting reply.',
    ]) {
      const gapRes = runCliProc(
        ['correction', summary, '--rule', 'r-0001', '--agent', 'codex', '--source', 'self-review'],
        env,
        root,
      );
      assert.equal(gapRes.status, 0, gapRes.stderr);
    }

    // 3. Real MCP stdio child process: confirm c-0001, toggle r-0001 off/on, trigger one-click tri-host sync
    const mcp = startMcpProc(env, root);
    try {
      const initReply = await mcp.rpc('initialize', { protocolVersion: '2025-06-18' });
      assert.equal(initReply.result.serverInfo.name, 'tailor');
      const toolsReply = await mcp.rpc('tools/list', {});
      const openUri = toolsReply.result.tools[0]._meta.ui.resourceUri;
      const pageReply = await mcp.rpc('resources/read', { uri: openUri });
      const html = pageReply.result.contents[0].text;
      const capability = html.match(/var switchCapability = "([a-f0-9]+)"/)[1];
      assert.ok(capability);

      const refreshReply = await mcp.rpc('tools/call', { name: 'tailor.refresh', arguments: {} });
      const state0 = refreshReply.result.structuredContent;
      assert.equal(state0.sync.needsSync, true);
      const c1 = state0.candidates.find((c) => c.id === 'c-0001');
      assert.equal(c1.source.kind, 'self-review');

      const confirmReply = await mcp.rpc('tools/call', {
        name: 'tailor.resolveCandidate',
        arguments: {
          action: 'confirm',
          id: c1.id,
          updated: c1.updated,
          explicitConfirmation: true,
          capability,
        },
      });
      assert.equal(confirmReply.result.isError, false);
      assert.equal(confirmReply.result.structuredContent.counts.active_rules, 2);

      const r1 = confirmReply.result.structuredContent.rules.find((r) => r.id === 'r-0001');
      const toggleOff = await mcp.rpc('tools/call', {
        name: 'tailor.setRule',
        arguments: { id: 'r-0001', enabled: false, updated: r1.updated, capability },
      });
      assert.equal(toggleOff.result.isError, false);
      const r1Off = toggleOff.result.structuredContent.rules.find((r) => r.id === 'r-0001');
      assert.equal(r1Off.state, 'disabled');

      const toggleOn = await mcp.rpc('tools/call', {
        name: 'tailor.setRule',
        arguments: { id: 'r-0001', enabled: true, updated: r1Off.updated, capability },
      });
      assert.equal(toggleOn.result.isError, false);

      const syncReply = await mcp.rpc('tools/call', {
        name: 'tailor.syncHosts',
        arguments: { explicitConfirmation: true, capability },
      });
      assert.equal(syncReply.result.isError, false);
      assert.equal(syncReply.result._meta.syncResult.ok, true);
      assert.equal(syncReply.result.structuredContent.sync.needsSync, false);
    } finally {
      const mcpErr = await mcp.close();
      assert.equal(mcpErr, '');
    }

    // 4. Real DSH HTTP route: confirm c-0002, toggle & re-sync
    const dshHandler = createRouteHandler({ home, env, cwd: root, tailorDir: REPO_DIR });
    const dshServer = http.createServer((req, res) => dshHandler(req, res));
    await new Promise((resolve) => dshServer.listen(0, '127.0.0.1', resolve));
    const dshBase = `http://127.0.0.1:${dshServer.address().port}`;
    try {
      const stateRes = await fetch(dshBase + STATE_PATH);
      const session = stateRes.headers.get('X-Tailor-Session');
      const dshState = await stateRes.json();
      const c2 = dshState.candidates.find((c) => c.id === 'c-0002');
      assert.ok(c2);

      const confirmRes = await fetch(dshBase + CANDIDATE_PATH, {
        method: 'POST',
        headers: {
          origin: dshBase,
          'Content-Type': 'application/json',
          'X-Tailor-Panel': 'candidate',
          'X-Tailor-Session': session,
        },
        body: JSON.stringify({
          action: 'confirm',
          id: c2.id,
          updated: c2.updated,
          explicitConfirmation: true,
        }),
      });
      assert.equal(confirmRes.status, 200);
      const afterC2 = await confirmRes.json();
      assert.equal(afterC2.counts.active_rules, 3);
      assert.equal(afterC2.sync.needsSync, true);

      const syncRes = await fetch(dshBase + SYNC_PATH, {
        method: 'POST',
        headers: {
          origin: dshBase,
          'Content-Type': 'application/json',
          'X-Tailor-Panel': 'sync',
          'X-Tailor-Session': session,
        },
        body: JSON.stringify({ explicitConfirmation: true }),
      });
      assert.equal(syncRes.status, 200);
      const syncPayload = await syncRes.json();
      assert.equal(syncPayload.result.ok, true);
      assert.equal(syncPayload.state.sync.needsSync, false);
    } finally {
      await new Promise((done) => dshServer.close(done));
    }

    // 5. Verify DSH / Codex / Antigravity files: 3 blocks + byte-for-byte handwritten preservation
    for (const [name, host] of Object.entries(hostFiles)) {
      const raw = fs.readFileSync(host.path, 'utf8');
      assert.ok(raw.startsWith(host.handwritten), `${name} handwritten content must stay byte-for-byte intact`);
      assert.equal(fs.readFileSync(`${host.path}.tailor.bak`, 'utf8'), host.handwritten);
      assert.ok(raw.includes('<!-- tailor:begin'), `${name} missing rules block`);
      assert.ok(raw.includes('- (r-0001) Lead with the conclusion first.'), `${name} missing r-0001`);
      assert.ok(raw.includes('- (r-0002) Verify typecheck and build before handoff.'), `${name} missing r-0002`);
      assert.ok(raw.includes('- (r-0003) Keep diff summaries concise.'), `${name} missing r-0003`);
      assert.ok(raw.includes('<!-- tailor-profile:begin'), `${name} missing user profile block`);
      assert.ok(raw.includes('Prefers concise plain-language explanations.'), `${name} missing user profile text`);
      assert.ok(raw.includes('<!-- tailor-profile-ai:begin'), `${name} missing AI profile block`);
      assert.ok(raw.includes('Works across Windows PowerShell, DSH, Codex, and Antigravity.'), `${name} missing AI profile text`);
      assert.ok(!raw.includes('Observed cross-host CLI workflow'), `${name} must never leak AI basis`);
    }

    // 6. Verify tailor doctor --json is completely green
    const doctorProc = runCliProc(['doctor', '--profile-home', profileHome, '--json'], env, root);
    assert.equal(doctorProc.status, 0, doctorProc.stdout + doctorProc.stderr);
    const doctorJson = JSON.parse(doctorProc.stdout);
    assert.equal(doctorJson.ok, true);
    assert.equal(doctorJson.counts.errors, 0);
    assert.equal(doctorJson.counts.warnings, 0);
    assert.equal(doctorJson.targets.length, 3);
    assert.ok(doctorJson.targets.every((tg) => tg.status === 'ok' && tg.profile_status === 'ok' && tg.ai_profile_status === 'ok'));

    // 7. Real `tailor ui --port 0` subprocess: GET works and all POST write attempts return 405
    const uiChild = spawn(process.execPath, [CLI_PATH, 'ui', '--port', '0'], {
      cwd: root,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let uiOut = '';
    uiChild.stdout.on('data', (chunk) => {
      uiOut += chunk.toString('utf8');
    });
    const uiExited = new Promise((resolve) => uiChild.once('exit', resolve));
    try {
      const uiUrl = await waitForUrl(() => uiOut, 15000);
      const getState = await fetch(`${uiUrl}/api/state`);
      assert.equal(getState.status, 200);
      const webState = await getState.json();
      assert.equal(webState.sync.needsSync, false);
      assert.equal(webState.report.growth.by_source.self_review_gaps, 2);
      assert.equal(webState.prune.high_recurrence.items.length, 1);

      for (const route of ['/api/candidate', '/api/sync', '/api/rule', '/api/profile', '/api/state']) {
        const res = await fetch(`${uiUrl}${route}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        assert.equal(res.status, 405, `Web POST ${route} must return 405`);
        assert.equal(res.headers.get('allow'), 'GET');
      }
    } finally {
      uiChild.kill();
      await Promise.race([uiExited, delay(5000)]);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
