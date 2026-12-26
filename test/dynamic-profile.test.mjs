import test from 'node:test';
import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { runCli } from '../dist/cli.js';
import {
  DYNAMIC_PROFILE_CATALOG,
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
  assert.deepEqual(stData.cards, ['background', 'collaboration', 'cognition', 'boundaries']);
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

const save = (baseRevision, text = 'Uses structured data.') => ({
  action: 'save', card: 'background', baseRevision, explicitConfirmation: true, text,
});
const observe = (baseRevision = 0, text = 'Familiar with APIs.') => ({
  action: 'observe', card: 'background', text, baseRevision, basis: 'Implemented an API in the current task.',
  originId: randomUUID(),
});
const decide = (action, id, baseRevision) => ({
  action, card: 'background', id, baseRevision, explicitConfirmation: true,
});

test('bilingual catalog exposes four optional cards without a preference vocabulary', () => {
  assert.deepEqual(DYNAMIC_PROFILE_CATALOG.cards.map(c => c.card),
    ['background', 'collaboration', 'cognition', 'boundaries']);
  for (const c of DYNAMIC_PROFILE_CATALOG.cards) {
    for (const key of ['zh', 'en', 'descriptionZh', 'descriptionEn']) assert.ok(c[key].trim());
    assert.equal(c.keys, undefined);
  }
});

test('manual saves, retraction and restore preserve versions and never restore implicitly', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  const original = store.apply(save(0, '  第一行\r\n第二行  '));
  const edit = store.apply(save(1, 'Notes on testing'));
  store.apply(decide('retract', edit.id, 2));
  assert.deepEqual(store.snapshot().entries.map(e => e.expireReason), ['superseded', 'user-retracted']);
  assert.equal(store.snapshot().totals.confirmed, 0);
  const text = store.snapshot().entries[0].text;
  assert.equal(text, '第一行\n第二行');
  assert.throws(() => store.apply({ ...save(3, text), restoreId: randomUUID() }));
  store.apply({ ...save(3, text), restoreId: original.id });
  const snapshot = store.snapshot();
  assert.equal(snapshot.revisions.background, 4);
  assert.equal(snapshot.entries.at(-1).derivedFrom, original.id);
  assert.equal(snapshot.entries.at(-1).sourceKind, 'user-explicit');
  assert.equal(snapshot.entries.at(-1).state, 'confirmed');
  assert.notEqual(snapshot.entries.at(-1).id, original.id);
  assert.deepEqual(snapshot, buildDynamicProfileUiSnapshot(env, root));
});

test('one origin per card, rejection, exact acceptance, rewrite and stale proposals', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  const proposal = observe();
  const first = store.apply(proposal);
  const other = store.apply({ ...proposal, card: 'collaboration' });
  const second = store.apply(observe());
  const third = store.apply(observe());
  assert.throws(() => store.apply(proposal), /Duplicate/);
  assert.equal(store.snapshot().totals.confirmed, 0);
  assert.throws(() => store.apply(decide('reject', other.id, 0)));
  store.apply(decide('reject', second.id, 0));
  assert.equal(store.snapshot().revisions.background, 0);
  assert.throws(() => store.apply(decide('accept', second.id, 0)));
  store.apply(decide('accept', first.id, 0));
  const byId = id => store.snapshot().entries.find(e => e.id === id);
  assert.equal(byId(first.id).expireReason, 'accepted');
  assert.equal(byId(second.id).expireReason, 'rejected');
  assert.equal(byId(third.id).expireReason, 'stale');
  assert.equal(byId(other.id).state, 'observing');
  assert.equal(store.snapshot().entries.at(-1).text, proposal.text);
  assert.throws(() => store.apply({ ...proposal, baseRevision: 1 }), /Duplicate/);
  const next = store.apply(observe(1));
  store.apply({ ...decide('rewrite-accept', next.id, 1), text: 'Rewritten.' });
  const current = store.snapshot().entries.at(-1);
  assert.equal(current.derivedFrom, next.id);
  assert.equal(current.text, 'Rewritten.');
  assert.equal(current.state, 'confirmed');
  assert.equal(byId(next.id).text, proposal.text);
  assert.throws(() => store.apply({ ...save(2), restoreId: next.id }));
});

test('separate writers cannot overwrite newer data or approve stale suggestions', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const a = dynamicProfileStore(profileHome, env, root);
  const b = dynamicProfileStore(profileHome, env, root);
  const proposal = a.apply(observe());
  b.apply(save(0));
  const before = snapshotHashes(profileHome);
  assert.throws(() => a.apply(save(0)), /Refresh/);
  assert.throws(() => a.apply(decide('accept', proposal.id, 1)), /Refresh/);
  assert.throws(() => a.apply(observe(0)), /Refresh/);
  fs.mkdirSync(path.join(profileHome, '.lock'));
  assert.throws(() => b.apply(save(1)), /busy/);
  assert.deepEqual(snapshotHashes(profileHome), before);
});

test('Unicode limits include astral characters, basis limit, and sensitive or self-validating inputs fail closed', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  for (const text of ['  ', 'x\u0000y', '\ud800', '\udc00', 'a\tb', '👀'.repeat(401),
    'password: example', '密钥：样例', '原话：敏感示例', 'Bearer example']) {
    assert.throws(() => store.apply(save(0, text)));
  }
  for (const basis of ['silence', 'self-rating', 'profile-induced', '用户未反对', '用户保持沉默',
    'AI自评', 'AI 自身输出', 'my own output', '密钥：样例', ' ', '字'.repeat(121)]) {
    assert.throws(() => store.apply({ ...observe(), basis }));
  }
  assert.equal(fs.existsSync(profileHome), false);
  store.apply({ ...observe(0, '👀'.repeat(400)), basis: '字'.repeat(120) });
  store.apply(save(0, '界'.repeat(400)));
  assert.equal(store.snapshot().entries[0].expireReason, 'stale');
});

test('legacy, corrupt, future and invalid stores never get replaced or exposed', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  store.apply(save(0));
  const file = path.join(profileHome, 'dynamic-profile.json');
  const valid = JSON.parse(fs.readFileSync(file, 'utf8'));
  const [entry] = valid.entries;
  const invalid = [
    '{', Buffer.from([0xff]), JSON.stringify({ version: 3, entries: [] }),
    ...[
      { ...valid, entries: [entry, { ...entry, id: randomUUID() }] },
      { ...valid, entries: [{ ...entry, derivedFrom: randomUUID() }] },
      { ...valid, entries: [{ ...entry, state: 'observing' }] },
      { ...valid, entries: [{ ...entry, sourceKind: 'ai-suggestion' }] },
      { ...valid, entries: [{ ...entry, text: ' ' }] },
      { ...valid, entries: [{ ...entry, createdAt: 'yesterday' }] },
      { ...valid, revisions: { ...valid.revisions, background: 9 } },
      { ...valid, grants: ['write'] },
    ].map(d => JSON.stringify(d)),
    Buffer.alloc(1024 * 1024 + 1),
  ];
  for (const raw of [...invalid, JSON.stringify({ version: 1, entries: [{ private: 'legacy-content' }] })]) {
    fs.writeFileSync(file, raw);
    const before = snapshotHashes(profileHome);
    const snapshot = buildDynamicProfileUiSnapshot(env, root);
    assert.equal(snapshot.status, invalid.includes(raw) ? 'unavailable' : 'legacy');
    if (snapshot.status === 'legacy') {
      assert.equal(snapshot.version, 1);
      const blocked = cli(['user-profile', 'save'], { env, cwd: root, stdin: JSON.stringify(save(0)) });
      assert.equal(blocked.exitCode, 1);
      assert.match(blocked.stderr, /Version 1.*Archive/);
    }
    assert.deepEqual(snapshot.entries, []);
    assert.throws(() => store.apply(save(1)));
    const result = cli(['user-profile', 'clear'], { env, cwd: root });
    assert.equal(result.exitCode, 1);
    assert.doesNotMatch(JSON.stringify(snapshot) + result.stderr, /legacy-content/);
    assert.deepEqual(snapshotHashes(profileHome), before);
  }
});

test('link aliases, blocked parents and pending files cannot redirect a write', t => {
  const { root, profileHome, env, tailorHome } = makeTempEnv(t);
  fs.mkdirSync(tailorHome);
  const alias = path.join(root, 'linked');
  fs.symlinkSync(tailorHome, alias, process.platform === 'win32' ? 'junction' : 'dir');
  for (const dir of [root, alias, path.join(alias, 'missing'), path.join(tailorHome, '..nested')]) {
    assert.throws(() => dynamicProfileStore(dir, env, root).apply(save(0)));
  }
  assert.deepEqual(fs.readdirSync(tailorHome), []);
  fs.mkdirSync(profileHome);
  const file = path.join(profileHome, 'dynamic-profile.json');
  const protectedFile = path.join(tailorHome, 'protected');
  fs.writeFileSync(protectedFile, 'unchanged');
  fs.linkSync(protectedFile, file);
  const store = dynamicProfileStore(profileHome, env, root);
  assert.throws(() => store.apply(save(0)));
  assert.equal(fs.readFileSync(protectedFile, 'utf8'), 'unchanged');
  fs.writeFileSync(file + '.pending', 'interrupted');
  assert.throws(() => store.apply(save(0)), /interrupted/);
});

test('CLI enforces subcommand, filters, stdin byte limits, UTF-8 and safe errors', t => {
  const { root, env, profileHome } = makeTempEnv(t);
  const alternate = path.join(root, 'alternate');
  const exec = (cmd, stdin, extra = []) => cli(['user-profile', cmd, '--json', '--profile-home', alternate, ...extra],
    { env, cwd: root, stdin });
  const valid = JSON.stringify(save(0, '用例'));
  const padded = valid + ' '.repeat(8192 - Buffer.byteLength(valid));
  for (const [cmd, input] of [['save', padded + ' '], ['observe', valid], ['confirm', valid],
    ['save', JSON.stringify({ ...save(0), extra: 'private-value' })], ['save', 'private-value']]) {
    const r = exec(cmd, input);
    assert.equal(r.exitCode, 1);
    assert.doesNotMatch(r.stderr, /private-value|用例/);
  }
  const bytes = Buffer.from(valid);
  bytes[bytes.indexOf('用')] = 255;
  const badUtf8 = spawnSync(process.execPath, ['dist/cli.js', 'user-profile', 'save'], { env, input: bytes });
  assert.equal(badUtf8.status, 1);
  assert.equal(fs.existsSync(profileHome), false);
  assert.equal(fs.existsSync(alternate), false);
  assert.equal(exec('save', padded).exitCode, 0);
  const proposal = JSON.parse(exec('observe', JSON.stringify(observe(1))).stdout);
  const result = exec('accept', JSON.stringify(decide('accept', proposal.id, 1)));
  assert.equal(result.exitCode, 0, result.stderr);
  const list = exec('list', '', ['--card', 'background', '--state', 'confirmed']);
  assert.equal(JSON.parse(list.stdout).entries.length, 1);
  assert.equal(exec('list', '', ['--card', 'communication']).exitCode, 1);
  assert.equal(exec('status', '', ['--state', 'confirmed']).exitCode, 1);
  assert.equal(fs.existsSync(profileHome), false);
});

test('competing CLI processes can commit only one save against the same revision', async t => {
  const { env, root, profileHome } = makeTempEnv(t);
  function write(text) {
    return new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, ['dist/cli.js', 'user-profile', 'save', '--json'],
        { env, windowsHide: true });
      let out = '';
      let err = '';
      proc.stdout.on('data', chunk => { out += chunk; });
      proc.stderr.on('data', chunk => { err += chunk; });
      proc.on('error', reject);
      proc.on('close', code => resolve({ code, out, err, text }));
      proc.stdin.end(JSON.stringify(save(0, text)));
    });
  }
  const results = await Promise.all([write('First draft 甲'), write('Second draft 乙')]);
  const winner = results.find(r => r.code === 0);
  const loser = results.find(r => r.code === 1);
  assert.ok(winner && loser);
  assert.match(loser.err, /busy|Refresh/);
  assert.doesNotMatch(loser.err, /draft/);
  const data = dynamicProfileStore(profileHome, env, root).snapshot();
  assert.equal(data.revisions.background, 1);
  assert.equal(data.entries.length, 1);
  assert.equal(data.entries[0].text, winner.text);
  assert.equal(data.entries[0].id, JSON.parse(winner.out).id);
  assert.deepEqual(fs.readdirSync(profileHome), ['dynamic-profile.json']);
});

test('observe rejects directive voice and personality labels while allowing objective context and user writes', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  for (const text of [
    '部署前必须征得同意。',
    '禁止擅自修改多个模块。',
    '不要擅自修改配置。',
    'Always start replies with a summary.',
    'Never push without approval.',
    '用户是 INTJ，偏好独立工作。',
    '有明显完美主义倾向。',
  ]) {
    assert.throws(() => store.apply(observe(0, text)), err => {
      assert.match(err.message, /objective work context/);
      assert.ok(!err.message.includes(text));
      return true;
    });
  }
  assert.equal(fs.existsSync(profileHome), false);

  store.apply(observe(0, '熟悉接口设计，较少接触部署。'));
  store.apply(observe(0, 'Never used Docker before.'));
  assert.equal(store.snapshot().totals.observing, 2);

  // User-explicit writes are never blocked by the observe voice guardrail.
  store.apply(save(0, '部署前必须先人工核对一次配置。'));
  const obs = store.apply(observe(1, '关注变更影响面。'));
  store.apply({ ...decide('rewrite-accept', obs.id, 1), text: 'Always check diff before release.' });
  assert.equal(store.snapshot().totals.confirmed, 1);
  assert.equal(store.snapshot().totals.expired, 4);
});

test('supersedesId updates only active observing items and enforces 5 active observations per card', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  const confirmed = store.apply(save(0, 'User locked background.'));
  assert.throws(() => store.apply({ ...observe(1, 'Tries to replace user card.'), supersedesId: confirmed.id }), /Refresh/);

  const ids = [];
  for (let i = 1; i <= 5; i++) {
    ids.push(store.apply(observe(1, 'Observation item ' + i)).id);
  }
  assert.equal(store.snapshot().entries.filter(e => e.card === 'background' && e.state === 'observing').length, 5);
  assert.throws(() => store.apply(observe(1, 'Observation item 6')), /limit reached/);

  const updated = store.apply({ ...observe(1, 'Refined observation item 5'), supersedesId: ids[4] });
  const snap = store.snapshot();
  assert.equal(snap.entries.filter(e => e.card === 'background' && e.state === 'observing').length, 5);
  assert.equal(snap.entries.find(e => e.id === ids[4]).expireReason, 'ai-updated');
  assert.equal(snap.entries.find(e => e.id === confirmed.id).state, 'confirmed');
  assert.throws(() => store.apply({ ...observe(1, 'Cannot supersede expired item'), supersedesId: ids[4] }), /Refresh/);
  assert.equal(snap.entries.find(e => e.id === updated.id).state, 'observing');
  assert.throws(() => store.apply({ ...observe(0, 'Wrong card'), card: 'cognition', supersedesId: ids[0] }), /Refresh/);
});

test('merge-accept merges multiple observations atomically with derivedFromIds and rejects invalid sets', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  const prev = store.apply(save(0, 'Old confirmed background.'));
  const a = store.apply(observe(1, 'Familiar with SQLite indexing.'));
  const b = store.apply(observe(1, 'Uses CLI scripts for local checks.'));
  const c = store.apply(observe(1, 'Prefers compact tables for reviews.'));

  const merge = (ids, text = 'Combined background.') => ({
    action: 'merge-accept', card: 'background', baseRevision: 1, explicitConfirmation: true, ids, text,
  });
  assert.throws(() => store.apply(merge([a.id])));
  assert.throws(() => store.apply(merge([a.id, a.id])));
  assert.throws(() => store.apply(merge([a.id, prev.id])), /Refresh/);

  const otherCard = store.apply({ ...observe(0, 'Works in small steps.'), card: 'collaboration' });
  assert.throws(() => store.apply(merge([a.id, otherCard.id])), /Refresh/);

  const merged = store.apply(merge([a.id, b.id], 'Familiar with SQLite indexing.\nUses CLI scripts for local checks.'));
  const snap = store.snapshot();
  const byId = id => snap.entries.find(e => e.id === id);
  assert.equal(byId(prev.id).expireReason, 'superseded');
  assert.equal(byId(a.id).expireReason, 'accepted');
  assert.equal(byId(b.id).expireReason, 'accepted');
  assert.equal(byId(c.id).expireReason, 'stale');
  assert.equal(byId(otherCard.id).state, 'observing');
  assert.deepEqual(byId(merged.id).derivedFromIds, [a.id, b.id]);
  assert.equal(byId(merged.id).derivedFrom, undefined);
  assert.equal(snap.revisions.background, 2);

  // Stored disk validation rejects both derivedFrom and derivedFromIds on the same entry.
  const file = path.join(profileHome, 'dynamic-profile.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  raw.entries.find(e => e.id === merged.id).derivedFrom = a.id;
  fs.writeFileSync(file, JSON.stringify(raw));
  assert.equal(buildDynamicProfileUiSnapshot(env, root).status, 'unavailable');
});

test('nudge counter triggers at 3 updates, resets on ack-nudge or user action, and stays v2-compatible', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  // Uninitialized ack-nudge is a no-op and does not create files.
  const noop = cli(['user-profile', 'ack-nudge', '--json'], { env, cwd: root, stdin: JSON.stringify({ action: 'ack-nudge' }) });
  assert.equal(noop.exitCode, 0);
  assert.equal(JSON.parse(noop.stdout).updatesSinceAck, 0);
  assert.equal(fs.existsSync(profileHome), false);

  const o1 = store.apply(observe(0, 'Note one.'));
  assert.equal(o1.updatesSinceAck, 1);
  assert.equal(o1.shouldNudge, false);
  const o2 = store.apply({ ...observe(0, 'Note two.'), card: 'collaboration' });
  assert.equal(o2.updatesSinceAck, 2);
  assert.equal(o2.shouldNudge, false);
  const o3 = store.apply({ ...observe(0, 'Note three.'), card: 'cognition' });
  assert.equal(o3.updatesSinceAck, 3);
  assert.equal(o3.shouldNudge, true);

  const st = JSON.parse(cli(['user-profile', 'status', '--json'], { env, cwd: root }).stdout);
  assert.equal(st.nudge.updatesSinceAck, 3);
  assert.equal(st.nudge.shouldNudge, true);

  const ack = JSON.parse(cli(['user-profile', 'ack-nudge', '--json'], { env, cwd: root, stdin: JSON.stringify({ action: 'ack-nudge' }) }).stdout);
  assert.equal(ack.updatesSinceAck, 0);
  assert.ok(ack.lastNotifiedAt);
  assert.equal(store.snapshot().nudge.updatesSinceAck, 0);
  assert.equal(store.snapshot().nudge.shouldNudge, false);

  // User action also resets nudge counter.
  store.apply({ ...observe(0, 'Note four.'), card: 'boundaries' });
  assert.equal(store.snapshot().nudge.updatesSinceAck, 1);
  store.apply(decide('reject', o1.id, 0));
  assert.equal(store.snapshot().nudge.updatesSinceAck, 0);

  // Backward compatibility: Stage 1 v2 file without `nudge` loads cleanly without migration.
  const file = path.join(profileHome, 'dynamic-profile.json');
  const stage1 = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete stage1.nudge;
  fs.writeFileSync(file, JSON.stringify(stage1));
  const compat = buildDynamicProfileUiSnapshot(env, root);
  assert.equal(compat.status, 'ready');
  assert.equal(compat.version, 2);
  assert.equal(compat.nudge.updatesSinceAck, 0);
  assert.equal(compat.nudge.shouldNudge, false);
});
