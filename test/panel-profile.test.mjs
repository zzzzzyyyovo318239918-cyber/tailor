import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runCli } from '../dist/cli.js';
import { buildDynamicProfileUiSnapshot, dynamicProfileStore } from '../dist/dynamic-profile.js';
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

const userSave = {
  action: 'user-save', card: 'background', text: 'Uses SQL', baseRevision: 0, explicitConfirmation: true,
};

test('explicit panel v3 actions affect only the isolated store, with no sync or rule events', t => {
  const { root, tailorHome, pilotHome, profileHome, env } = makeFixture(t);
  fs.mkdirSync(pilotHome);
  fs.writeFileSync(path.join(pilotHome, 'observations.json'), '{}');
  const targetHome = path.join(root, 'target');
  fs.mkdirSync(targetHome);
  fs.writeFileSync(path.join(targetHome, 'AGENTS.md'), 'unchanged');
  const protectedHashes = () => [tailorHome, pilotHome, targetHome].map(treeHashes);
  const before = protectedHashes();
  const store = dynamicProfileStore(profileHome, env, root);
  const send = payload => setPanelProfile(env, root, payload);

  const first = send(userSave);
  const aiEntry = store.apply({
    action: 'ai-update', card: userSave.card, baseRevision: 0,
    originId: randomUUID(), text: 'Uses SQL and Python.', basis: 'Wrote a query in Python.',
  });
  const editedAi = send({
    action: 'ai-save', card: userSave.card, baseRevision: 1, explicitConfirmation: true, text: 'Prefers SQLite and Python.',
  });
  assert.equal(store.snapshot().entries.find(e => e.id === aiEntry.id).archiveReason, 'user-edited');
  send({ action: 'ai-clear', card: userSave.card, baseRevision: 2, explicitConfirmation: true, id: editedAi.id });
  assert.equal(store.snapshot().totals.activeAi, 0);
  send({
    action: 'ai-save', card: userSave.card, baseRevision: 3, explicitConfirmation: true,
    text: 'Uses SQL and Python.', restoreId: aiEntry.id,
  });
  assert.equal(store.snapshot().totals.activeAi, 1);

  send({ action: 'user-clear', card: userSave.card, baseRevision: 1, explicitConfirmation: true, id: first.id });
  assert.equal(store.snapshot().totals.activeUser, 0);
  send({ ...userSave, restoreId: first.id, baseRevision: 2 });
  assert.equal(store.snapshot().entries.find(e => e.zone === 'user' && e.state === 'active').text, userSave.text);
  assert.deepEqual(protectedHashes(), before);
});

test('panel rejects AI, ack-nudge, legacy v2, forged, oversized, or unconfirmed requests without echoing input', t => {
  const { env, root, profileHome } = makeFixture(t);
  for (const change of [
    null, [], Object.assign(Object.create(null), userSave),
    { ...userSave, explicitConfirmation: false },
    { action: 'ai-update', card: 'background', baseRevision: 0, basis: 'private-value', text: 'private-value', originId: randomUUID() },
    { action: 'ai-update', card: 'background', baseRevision: 0, basis: 'private-value', text: 'private-value', originId: randomUUID(), explicitConfirmation: true },
    { action: 'ack-nudge' },
    { action: 'ack-nudge', explicitConfirmation: true },
    { ...userSave, action: 'save' },
    { ...userSave, action: 'retract' },
    { ...userSave, action: 'accept' },
    { ...userSave, action: 'merge-accept' },
    { ...userSave, action: 'observe', basis: 'private-value', originId: randomUUID() },
    { ...userSave, action: 'clear' },
    { ...userSave, text: ' ' },
    { ...userSave, card: 'workflow' },
    { ...userSave, baseRevision: -1 },
    { ...userSave, text: 'private-value', state: 'active' },
    { ...userSave, text: 'private-value', zone: 'ai' },
    { ...userSave, text: 'private-value', actor: 'ai' },
    { ...userSave, profileHome: 'private-value' },
    { ...userSave, home: 'private-value' },
    { ...userSave, text: ' '.repeat(8192) + 'private-value' },
    { ...userSave, [Symbol()]: true },
  ]) {
    assert.throws(() => setPanelProfile(env, root, change), err => !/private-value/.test(err.message));
  }
  assert.equal(fs.existsSync(profileHome), false);
});

test('active host home and environment home both block overlapping reads and writes', t => {
  const { env, root, tailorHome, pilotHome } = makeFixture(t);
  const configured = path.join(root, 'configured');
  for (const home of [configured, tailorHome, pilotHome]) {
    const dataDir = path.join(home, 'profile');
    const overridden = { ...env, TAILOR_PROFILE_HOME: dataDir };
    assert.throws(() => setPanelProfile(overridden, root, userSave, Date.now(), configured), /isolated/);
    assert.equal(buildDynamicProfileUiSnapshot(overridden, root, configured).status, 'unavailable');
    assert.equal(fs.existsSync(dataDir), false);
  }
});
