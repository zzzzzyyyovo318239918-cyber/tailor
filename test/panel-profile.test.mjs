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

const save = {
  action: 'save', card: 'background', text: 'Uses SQL', baseRevision: 0, explicitConfirmation: true,
};

test('explicit panel actions affect only the isolated store, with no sync or rule events', t => {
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
  const first = send(save);
  const proposal = store.apply({ action: 'observe', card: save.card, baseRevision: 1,
    originId: randomUUID(), text: 'Uses SQL and Python.', basis: 'Wrote a query in Python.' });
  const userAction = { card: save.card, explicitConfirmation: true };
  const update = send({ ...userAction, action: 'accept', baseRevision: 1, id: proposal.id });
  assert.equal(store.snapshot().entries.at(-1).derivedFrom, proposal.id);
  send({ ...userAction, action: 'retract', baseRevision: 2, id: update.id });
  assert.equal(store.snapshot().totals.confirmed, 0);
  send({ ...save, restoreId: first.id, baseRevision: 3 });
  assert.equal(store.snapshot().entries.at(-1).text, save.text);
  assert.deepEqual(protectedHashes(), before);
});

test('panel rejects AI, legacy, forged, oversized, unsafe, or unconfirmed requests without echoing input', t => {
  const { env, root, profileHome } = makeFixture(t);
  for (const change of [
    null, [], Object.assign(Object.create(null), save), { ...save, explicitConfirmation: false },
    { ...save, action: 'clear' }, { ...save, action: 'set' }, { ...save, action: 'confirm' },
    { ...save, text: ' ' }, { ...save, card: 'workflow' }, { ...save, baseRevision: -1 },
    { ...save, text: 'private-value', state: 'confirmed' }, { ...save, profileHome: 'private-value' },
    { ...save, home: 'private-value' }, { ...save, sourceKind: 'user-explicit' },
    { ...save, text: ' '.repeat(8192) + 'private-value' }, { ...save, [Symbol()]: true },
    { ...save, action: 'observe', basis: 'private-value', originId: randomUUID() },
    { action: 'observe', card: 'background', baseRevision: 0, basis: 'private-value',
      text: 'private-value', originId: randomUUID() },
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
    assert.throws(() => setPanelProfile(overridden, root, save, Date.now(), configured), /isolated/);
    assert.equal(buildDynamicProfileUiSnapshot(overridden, root, configured).status, 'unavailable');
    assert.equal(fs.existsSync(dataDir), false);
  }
});
