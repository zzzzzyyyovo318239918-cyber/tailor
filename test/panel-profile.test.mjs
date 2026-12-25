import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runCli } from '../dist/cli.js';
import { dynamicProfileStore } from '../dist/dynamic-profile.js';
import { setPanelProfile } from '../dist/panel-profile.js';

function makeFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-panel-profile-'));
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
  assert.equal(runCli(['init'], { env, cwd: root }).exitCode, 0);
  assert.equal(runCli(['add', 'Keep formal rules untouched.', '--category', 'boundary'], { env, cwd: root }).exitCode, 0);
  return { root, tailorHome, pilotHome, profileHome, env };
}

function treeHashes(dir) {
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

test('setPanelProfile sets global preferences with auto-supersede, promotes observing, confirms expired, and retracts', t => {
  const { root, tailorHome, pilotHome, profileHome, env } = makeFixture(t);
  const beforeTailor = treeHashes(tailorHome);
  const beforePilot = treeHashes(pilotHome);
  const store = dynamicProfileStore(profileHome, env, root);
  const t0 = 1_700_000_000_000;

  // First set creates confirmed global entry.
  const s1 = setPanelProfile(env, root, {
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    explicitConfirmation: true,
  }, t0);
  assert.equal(s1.status, 'confirmed');
  assert.equal(s1.state, 'confirmed');
  assert.deepEqual(s1.superseded, []);

  // Idempotent repeat returns unchanged.
  const sDup = setPanelProfile(env, root, {
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    explicitConfirmation: true,
  }, t0 + 10);
  assert.equal(sDup.status, 'unchanged');
  assert.equal(sDup.id, s1.id);

  // Add an observing entry for steps-first in the same global slot.
  const obs = store.observe({
    dimension: 'communication',
    key: 'answer-order',
    value: 'steps-first',
    scope: 'global',
    originId: randomUUID(),
  }, t0 + 20);
  assert.equal(obs.state, 'observing');

  // Setting to steps-first promotes the observing entry and supersedes conclusion-first.
  const s2 = setPanelProfile(env, root, {
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'steps-first',
    explicitConfirmation: true,
  }, t0 + 30);
  assert.equal(s2.status, 'confirmed');
  assert.equal(s2.id, obs.id);
  assert.deepEqual(s2.superseded, [s1.id]);

  const snapAfterSwitch = store.snapshot(t0 + 40);
  assert.equal(snapAfterSwitch.totals.confirmed, 1);
  assert.equal(snapAfterSwitch.totals.observing, 0);
  assert.equal(snapAfterSwitch.totals.conflicts, 0);
  assert.equal(snapAfterSwitch.totals.usable, 1);
  const oldEntry = snapAfterSwitch.entries.find(e => e.id === s1.id);
  assert.equal(oldEntry.effectiveState, 'expired');
  assert.equal(oldEntry.expireReason, 'superseded');

  // Add another observing entry (context-first), then switch to conclusion-first via set -> supersedes both active rows.
  const obsCtx = store.observe({
    dimension: 'communication',
    key: 'answer-order',
    value: 'context-first',
    scope: 'global',
    originId: randomUUID(),
  }, t0 + 45);
  const s3 = setPanelProfile(env, root, {
    action: 'set',
    dimension: 'communication',
    key: 'answer-order',
    value: 'conclusion-first',
    explicitConfirmation: true,
  }, t0 + 50);
  assert.equal(s3.status, 'confirmed');
  assert.deepEqual(new Set(s3.superseded), new Set([s2.id, obsCtx.id]));

  // Retract marks entry expired with user-retracted.
  const r1 = setPanelProfile(env, root, {
    action: 'retract',
    id: s3.id,
    explicitConfirmation: true,
  }, t0 + 60);
  assert.equal(r1.status, 'expired');
  assert.equal(r1.reason, 'user-retracted');

  // Confirm promotes an expired entry back to confirmed.
  const c1 = setPanelProfile(env, root, {
    action: 'confirm',
    id: s3.id,
    explicitConfirmation: true,
  }, t0 + 70);
  assert.equal(c1.status, 'confirmed');
  assert.equal(c1.id, s3.id);

  assert.deepEqual(treeHashes(tailorHome), beforeTailor);
  assert.deepEqual(treeHashes(pilotHome), beforePilot);
});

test('setPanelProfile rejects missing confirmation, invalid actions, paths, free text, and overlap', t => {
  const { root, tailorHome, env } = makeFixture(t);
  const badPayloads = [
    null,
    [],
    { action: 'set', dimension: 'communication', key: 'length', value: 'concise', explicitConfirmation: false },
    { action: 'clear', explicitConfirmation: true },
    { action: 'observe', dimension: 'communication', key: 'length', value: 'concise', explicitConfirmation: true },
    { action: 'set', dimension: 'communication', key: 'length', value: 'concise', scope: 'project', explicitConfirmation: true },
    { action: 'set', dimension: 'communication', key: 'length', value: 'concise', profileHome: 'C:\\evil', explicitConfirmation: true },
    { action: 'set', dimension: 'communication', key: 'length', value: 'concise', note: 'FREE-TEXT-SECRET', explicitConfirmation: true },
    { action: 'set', dimension: 'decision', key: 'x', value: 'y', explicitConfirmation: true },
    { action: 'retract', id: 'not-a-uuid', reason: 'ttl-expired', explicitConfirmation: true },
    { action: 'confirm', id: randomUUID(), explicitConfirmation: true, extra: 'BAD' },
  ];

  for (const payload of badPayloads) {
    assert.throws(
      () => setPanelProfile(env, root, payload),
      err => !/FREE-TEXT-SECRET|C:\\evil|ttl-expired/.test(err.message),
    );
  }

  // Isolation overlap with TAILOR_HOME is rejected.
  assert.throws(
    () => setPanelProfile({ ...env, TAILOR_PROFILE_HOME: path.join(tailorHome, 'nested-profile') }, root, {
      action: 'set',
      dimension: 'communication',
      key: 'length',
      value: 'concise',
      explicitConfirmation: true,
    }),
    /isolated/,
  );
});
