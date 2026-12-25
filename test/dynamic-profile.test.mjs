import test from 'node:test';
import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runCli } from '../dist/cli.js';
import {
  DYNAMIC_PROFILE_CATALOG,
  DYNAMIC_PROFILE_DIMENSIONS,
  PROFILE_ENUM_VALUES,
  buildDynamicProfileUiSnapshot,
  dynamicProfileStore,
} from '../dist/dynamic-profile.js';

function makeTempEnv(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-dprofile-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tailorHome = path.join(root, 'tailor-home');
  const pilotHome = path.join(root, 'pilot-home');
  const profileHome = path.join(root, 'profile-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = {
    ...process.env,
    HOME: userHome,
    USERPROFILE: userHome,
    TAILOR_HOME: tailorHome,
    TAILOR_PILOT_HOME: pilotHome,
    TAILOR_PROFILE_HOME: profileHome,
  };
  return { root, tailorHome, pilotHome, profileHome, userHome, env };
}

function cli(args, { env, cwd, stdin = '' }) {
  return runCli(args, { env, cwd, readStdin: () => stdin });
}

function snapshotHashes(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      const rel = path.relative(dir, full).replace(/\\/g, '/');
      if (entry.isDirectory()) walk(full);
      else out[rel] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  }
  walk(dir);
  return out;
}

test('uninitialized user-profile status/list/snapshot do not write files', t => {
  const { root, profileHome, env } = makeTempEnv(t);

  const st = cli(['user-profile', 'status', '--json'], { env, cwd: root });
  assert.equal(st.exitCode, 0);
  const stData = JSON.parse(st.stdout);
  assert.equal(stData.initialized, false);
  assert.deepEqual(stData.dimensions, ['communication', 'workflow', 'expertise']);
  assert.equal(stData.formalRulesTouched, 0);

  const list = cli(['user-profile', 'list', '--json'], { env, cwd: root });
  assert.equal(list.exitCode, 0);
  assert.deepEqual(JSON.parse(list.stdout).entries, []);

  const snap = cli(['user-profile', 'snapshot', '--json'], { env, cwd: root });
  assert.equal(snap.exitCode, 0);
  const snapData = JSON.parse(snap.stdout);
  assert.equal(snapData.status, 'uninitialized');
  assert.equal(snapData.writeEnabled, false);
  assert.deepEqual(snapData.grants, []);
  assert.equal(fs.existsSync(profileHome), false);
});

test('isolation guardrails reject --home, Tailor/pilot overlap, and formal markers', t => {
  const { root, tailorHome, pilotHome, profileHome, env } = makeTempEnv(t);
  fs.mkdirSync(tailorHome, { recursive: true });
  fs.writeFileSync(path.join(tailorHome, 'config.json'), '{}');
  fs.mkdirSync(pilotHome, { recursive: true });
  fs.writeFileSync(path.join(pilotHome, 'observations.json'), '{}');

  const withHome = cli(['user-profile', 'status', '--home', tailorHome, '--json'], { env, cwd: root });
  assert.equal(withHome.exitCode, 1);
  assert.match(withHome.stderr, /TAILOR_PROFILE_HOME/);

  const nestedTailor = cli(['user-profile', 'status', '--profile-home', path.join(tailorHome, 'profile'), '--json'], { env, cwd: root });
  assert.equal(nestedTailor.exitCode, 1);
  assert.match(nestedTailor.stderr, /isolated/);

  const nestedPilot = cli(['user-profile', 'status', '--profile-home', path.join(pilotHome, 'profile'), '--json'], { env, cwd: root });
  assert.equal(nestedPilot.exitCode, 1);
  assert.match(nestedPilot.stderr, /isolated/);

  const marked = path.join(root, 'marked-dir');
  fs.mkdirSync(marked, { recursive: true });
  fs.writeFileSync(path.join(marked, 'rules'), '');
  const withMarker = cli(['user-profile', 'status', '--profile-home', marked, '--json'], { env, cwd: root });
  assert.equal(withMarker.exitCode, 1);
  assert.match(withMarker.stderr, /isolated/);

  assert.equal(fs.existsSync(profileHome), false);
});

test('closed 3D enum validation rejects unapproved dimensions, free text, paths, and does not echo input', t => {
  const { root, env } = makeTempEnv(t);
  const badInputs = [
    { dimension: 'decision', key: 'x', value: 'y', scope: 'global', originId: randomUUID() },
    { dimension: 'risk', key: 'x', value: 'y', scope: 'global', originId: randomUUID() },
    { dimension: 'expertise', key: 'frontend', value: 'expert-level', scope: 'global', originId: randomUUID() },
    { dimension: 'communication', key: 'answer-order', value: 'conclusion-first', scope: 'global', originId: randomUUID(), note: 'SECRET-TEXT-123' },
    { dimension: 'workflow', key: 'edit-mode', value: 'plan-before-edit', scope: 'project', projectId: 'C:\\secret\\repo', originId: randomUUID() },
    { dimension: 'communication', key: 'length', value: 'concise', scope: 'global', originId: 'not-a-uuid' },
  ];

  for (const payload of badInputs) {
    const res = cli(['user-profile', 'observe', '--json'], { env, cwd: root, stdin: JSON.stringify(payload) });
    assert.equal(res.exitCode, 1);
    assert.doesNotMatch(res.stderr, /SECRET-TEXT-123|C:\\secret\\repo|expert-level/);
  }
});

test('observing never auto-promotes, deduplicates originId, and blocks self-validation counters', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const firstOrigin = randomUUID();
  const base = {
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    scope: 'global',
  };

  const r1 = cli(['user-profile', 'observe', '--json'], { env, cwd: root, stdin: JSON.stringify({ ...base, originId: firstOrigin }) });
  assert.equal(r1.exitCode, 0);
  const created = JSON.parse(r1.stdout);
  assert.equal(created.status, 'created');
  assert.equal(created.state, 'observing');
  assert.equal(created.evidenceCount, 1);

  const dup = cli(['user-profile', 'observe', '--json'], { env, cwd: root, stdin: JSON.stringify({ ...base, originId: firstOrigin }) });
  assert.equal(dup.exitCode, 0);
  assert.equal(JSON.parse(dup.stdout).status, 'duplicate');
  assert.equal(JSON.parse(dup.stdout).evidenceCount, 1);

  for (let i = 0; i < 4; i += 1) {
    const next = cli(['user-profile', 'observe', '--json'], { env, cwd: root, stdin: JSON.stringify({ ...base, originId: randomUUID() }) });
    assert.equal(next.exitCode, 0);
    const parsed = JSON.parse(next.stdout);
    assert.equal(parsed.state, 'observing');
  }

  for (const forbidden of ['profile-induced', 'self-rating', 'silence']) {
    const blocked = cli(['user-profile', 'observe', '--json'], {
      env,
      cwd: root,
      stdin: JSON.stringify({ ...base, originId: randomUUID(), counter: [forbidden] }),
    });
    assert.equal(blocked.exitCode, 1);
    assert.match(blocked.stderr, /Self-validation evidence rejected/);
  }

  const snap = buildDynamicProfileUiSnapshot(env, root);
  assert.equal(snap.status, 'ready');
  assert.equal(snap.totals.observing, 1);
  assert.equal(snap.totals.confirmed, 0);
  assert.equal(snap.totals.usable, 0);
  assert.equal(snap.entries[0].evidenceCount, 5);
  assert.equal(snap.entries[0].usable, false);
  assert.equal(fs.existsSync(path.join(profileHome, 'dynamic-profile.json')), true);
});

test('explicit confirmation, conflict pause, expiration, re-confirmation, and TTL expiry', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  const t0 = 1_700_000_000_000;
  const projectId = randomUUID();

  // Direct confirm requires explicitConfirmation: true
  assert.throws(() => store.confirm({
    explicitConfirmation: false,
    dimension: 'expertise',
    key: 'git',
    value: 'deep-dive',
    scope: 'project',
    projectId,
  }, t0));

  const obs = store.observe({
    dimension: 'workflow',
    key: 'verify-cadence',
    value: 'batch-verify',
    scope: 'global',
    originId: randomUUID(),
  }, t0);
  const confirmed = store.confirm({ id: obs.id, explicitConfirmation: true }, t0 + 10);
  assert.equal(confirmed.state, 'confirmed');

  // Conflicting value in the same slot pauses both entries (usable=false)
  const conflict = store.confirm({
    explicitConfirmation: true,
    dimension: 'workflow',
    key: 'verify-cadence',
    value: 'step-verify',
    scope: 'global',
  }, t0 + 20);
  let snap = store.snapshot(t0 + 30);
  assert.equal(snap.totals.conflicts, 2);
  assert.equal(snap.totals.usable, 0);

  // Expire one entry -> conflict clears and the remaining confirmed entry becomes usable
  const exp = store.expire(conflict.id, 'user-retracted', t0 + 40);
  assert.equal(exp.state, 'expired');
  snap = store.snapshot(t0 + 50);
  assert.equal(snap.totals.conflicts, 0);
  assert.equal(snap.totals.expired, 1);
  assert.equal(snap.totals.usable, 1);

  // Explicit re-confirmation restores an expired entry
  const reconf = store.confirm({ id: conflict.id, explicitConfirmation: true }, t0 + 60);
  assert.equal(reconf.state, 'confirmed');
  assert.equal(store.snapshot(t0 + 70).totals.conflicts, 2);

  // Temporary scope expires automatically at expiresAt
  const temp = store.confirm({
    explicitConfirmation: true,
    dimension: 'communication',
    key: 'length',
    value: 'concise',
    scope: 'temporary',
    expiresAt: t0 + 1000,
  }, t0 + 100);
  assert.equal(store.list({ state: 'confirmed' }, t0 + 500).some(e => e.id === temp.id), true);
  const afterTtl = store.list({ state: 'expired' }, t0 + 1000).find(e => e.id === temp.id);
  assert.ok(afterTtl);
  assert.equal(afterTtl.expireReason, 'ttl-expired');
  assert.equal(afterTtl.usable, false);
});

test('corrupted store fails closed in UI snapshot and clear leaves Tailor/pilot homes intact', t => {
  const { root, tailorHome, pilotHome, profileHome, env } = makeTempEnv(t);
  fs.mkdirSync(tailorHome, { recursive: true });
  fs.writeFileSync(path.join(tailorHome, 'sentinel.txt'), 'keep');
  fs.mkdirSync(pilotHome, { recursive: true });
  fs.writeFileSync(path.join(pilotHome, 'sentinel.txt'), 'keep');
  const beforeTailor = snapshotHashes(tailorHome);
  const beforePilot = snapshotHashes(pilotHome);

  fs.mkdirSync(profileHome, { recursive: true });
  fs.writeFileSync(path.join(profileHome, 'dynamic-profile.json'), '{bad json');

  const brokenSnap = buildDynamicProfileUiSnapshot(env, root);
  assert.equal(brokenSnap.status, 'unavailable');
  assert.equal(brokenSnap.writeEnabled, false);
  assert.deepEqual(brokenSnap.grants, []);

  // Replace with valid entry via CLI subprocess check and then clear
  fs.unlinkSync(path.join(profileHome, 'dynamic-profile.json'));
  const obs = cli(['user-profile', 'observe', '--json'], {
    env,
    cwd: root,
    stdin: JSON.stringify({
      dimension: 'expertise',
      key: 'testing',
      value: 'deep-dive',
      scope: 'global',
      originId: randomUUID(),
    }),
  });
  assert.equal(obs.exitCode, 0);

  const sub = spawnSync(process.execPath, [path.resolve('dist/cli.js'), 'user-profile', 'snapshot', '--json'], {
    env,
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(sub.status, 0);
  assert.equal(JSON.parse(sub.stdout).totals.observing, 1);

  const cleared = cli(['user-profile', 'clear', '--json'], { env, cwd: root });
  assert.equal(cleared.exitCode, 0);
  assert.equal(JSON.parse(cleared.stdout).cleared, true);
  assert.equal(fs.existsSync(profileHome), false);
  assert.deepEqual(snapshotHashes(tailorHome), beforeTailor);
  assert.deepEqual(snapshotHashes(pilotHome), beforePilot);
});

test('DYNAMIC_PROFILE_CATALOG matches PROFILE_ENUM_VALUES 1:1 with non-empty zh/en labels', () => {
  assert.deepEqual(
    DYNAMIC_PROFILE_CATALOG.dimensions.map(d => d.dimension),
    [...DYNAMIC_PROFILE_DIMENSIONS],
  );
  let totalKeys = 0;
  let totalValues = 0;
  for (const dimDef of DYNAMIC_PROFILE_CATALOG.dimensions) {
    assert.ok(dimDef.zh.trim().length > 0 && dimDef.en.trim().length > 0);
    const enumKeys = Object.keys(PROFILE_ENUM_VALUES[dimDef.dimension]);
    assert.deepEqual(dimDef.keys.map(k => k.key), enumKeys);
    for (const keyDef of dimDef.keys) {
      totalKeys += 1;
      assert.ok(keyDef.zh.trim().length > 0 && keyDef.en.trim().length > 0);
      const enumValues = [...PROFILE_ENUM_VALUES[dimDef.dimension][keyDef.key]];
      assert.deepEqual(keyDef.options.map(o => o.value), enumValues);
      for (const optDef of keyDef.options) {
        totalValues += 1;
        assert.ok(optDef.zh.trim().length > 0 && optDef.en.trim().length > 0);
      }
    }
  }
  assert.equal(totalKeys, 18);
  assert.equal(totalValues, 54);
  for (const mapName of ['states', 'scopes', 'sourceKinds', 'expireReasons']) {
    for (const label of Object.values(DYNAMIC_PROFILE_CATALOG[mapName])) {
      assert.ok(label.zh.trim().length > 0 && label.en.trim().length > 0);
    }
  }
});
