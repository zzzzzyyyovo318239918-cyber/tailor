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

const userSave = (baseRevision, text = 'Uses structured data.', card = 'background', extra = {}) => ({
  action: 'user-save', card, baseRevision, explicitConfirmation: true, text, ...extra,
});
const userClear = (baseRevision, id, card = 'background') => ({
  action: 'user-clear', card, baseRevision, explicitConfirmation: true, id,
});
const aiUpdate = (baseRevision = 0, text = 'Familiar with APIs.', card = 'background', extra = {}) => ({
  action: 'ai-update',
  card,
  baseRevision,
  text,
  basis: 'Implemented an API in the current task.',
  originId: randomUUID(),
  ...extra,
});
const aiSave = (baseRevision, text = 'User-edited AI profile.', card = 'background', extra = {}) => ({
  action: 'ai-save', card, baseRevision, explicitConfirmation: true, text, ...extra,
});
const aiClear = (baseRevision, id, card = 'background') => ({
  action: 'ai-clear', card, baseRevision, explicitConfirmation: true, id,
});

test('uninitialized user-profile status/list/snapshot return v3 empty state without writing files', t => {
  const { root, profileHome, env } = makeTempEnv(t);

  const st = cli(['user-profile', 'status', '--json'], { env, cwd: root });
  assert.equal(st.exitCode, 0);
  const stData = JSON.parse(st.stdout);
  assert.equal(stData.initialized, false);
  assert.equal(stData.version, 3);
  assert.deepEqual(stData.cards, ['background', 'collaboration', 'cognition', 'boundaries']);
  assert.deepEqual(stData.revisions.background, { user: 0, ai: 0 });
  assert.deepEqual(stData.totals, { total: 0, active: 0, activeUser: 0, activeAi: 0, history: 0 });
  assert.deepEqual(stData.budget, {
    zoneMaxBytes: 600,
    userPoolBytes: 0,
    userPoolMaxBytes: 1800,
    aiPoolBytes: 0,
    aiPoolMaxBytes: 1800,
    totalActiveBytes: 0,
    totalActiveMaxBytes: 3600,
    basisMaxBytes: 360,
  });
  assert.equal(stData.formalRulesTouched, 0);

  const list = cli(['user-profile', 'list', '--json'], { env, cwd: root });
  assert.equal(list.exitCode, 0);
  assert.deepEqual(JSON.parse(list.stdout).entries, []);

  const snap = cli(['user-profile', 'snapshot', '--json'], { env, cwd: root });
  assert.equal(snap.exitCode, 0);
  const snapData = JSON.parse(snap.stdout);
  assert.equal(snapData.status, 'uninitialized');
  assert.equal(snapData.version, 3);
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

test('bilingual catalog exposes four optional cards without a preference vocabulary', () => {
  assert.deepEqual(DYNAMIC_PROFILE_CATALOG.cards.map(c => c.card),
    ['background', 'collaboration', 'cognition', 'boundaries']);
  for (const c of DYNAMIC_PROFILE_CATALOG.cards) {
    for (const key of ['zh', 'en', 'descriptionZh', 'descriptionEn']) assert.ok(c[key].trim());
    assert.equal(c.keys, undefined);
  }
});

test('dual zones are fully decoupled with independent revisions and full history', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  const u1 = store.apply(userSave(0, '  第一行\r\n第二行  '));
  assert.equal(u1.zone, 'user');
  assert.equal(u1.revision, 1);
  assert.deepEqual(store.snapshot().revisions.background, { user: 1, ai: 0 });

  const a1Payload = aiUpdate(0, 'Familiar with SQL indexes.');
  const a1 = store.apply(a1Payload);
  assert.equal(a1.zone, 'ai');
  assert.equal(a1.revision, 1);
  assert.deepEqual(store.snapshot().revisions.background, { user: 1, ai: 1 });
  assert.equal(store.snapshot().entries.find(e => e.id === u1.id).state, 'active');

  // Same originId allowed on another card, rejected on the same card even at current revision.
  assert.throws(() => store.apply({ ...a1Payload, baseRevision: 1 }), /Duplicate/);
  const otherCard = store.apply({ ...a1Payload, card: 'collaboration', baseRevision: 0 });
  assert.equal(otherCard.card, 'collaboration');

  // User edits AI zone, then clears it; AI can still auto-update without approval.
  const aEdit = store.apply(aiSave(1, 'Edited AI summary.'));
  assert.equal(aEdit.revision, 2);
  store.apply(aiClear(2, aEdit.id));
  assert.deepEqual(store.snapshot().revisions.background, { user: 1, ai: 3 });

  const a2 = store.apply(aiUpdate(3, 'Updated after user clear.'));
  assert.equal(a2.revision, 4);
  const a3 = store.apply(aiUpdate(4, 'Second AI auto-update.'));
  assert.equal(a3.revision, 5);

  // User saves and clears user zone; AI zone stays untouched.
  const u2 = store.apply(userSave(1, 'Updated user notes.'));
  store.apply(userClear(2, u2.id));
  assert.deepEqual(store.snapshot().revisions.background, { user: 3, ai: 5 });

  const snap = store.snapshot();
  const byId = id => snap.entries.find(e => e.id === id);
  assert.equal(byId(u1.id).text, '第一行\n第二行');
  assert.equal(byId(u1.id).archiveReason, 'user-updated');
  assert.equal(byId(u2.id).archiveReason, 'user-cleared');
  assert.equal(byId(a1.id).archiveReason, 'user-edited');
  assert.equal(byId(aEdit.id).archiveReason, 'user-cleared');
  assert.equal(byId(a2.id).archiveReason, 'ai-updated');
  assert.equal(byId(a3.id).state, 'active');

  // Dual-zone restore checks: user-save accepts only user history; ai-save accepts both ai & user history in ai zone.
  assert.throws(() => store.apply(userSave(3, 'Cross zone', 'background', { restoreId: a1.id })), /Refresh/);
  assert.throws(() => store.apply(aiSave(5, 'Cross zone', 'background', { restoreId: u1.id })), /Refresh/);
  assert.throws(() => store.apply(aiSave(5, 'Cross card', 'background', { restoreId: otherCard.id })), /Refresh/);
  assert.throws(() => store.apply(aiSave(5, 'Active id', 'background', { restoreId: a3.id })), /Refresh/);

  const uRestored = store.apply(userSave(3, '第一行\n第二行', 'background', { restoreId: u1.id }));
  assert.equal(byId(uRestored.id), undefined);
  assert.equal(store.snapshot().entries.find(e => e.id === uRestored.id).derivedFrom, u1.id);

  const aRestoredFromAi = store.apply(aiSave(5, 'Familiar with SQL indexes.', 'background', { restoreId: a1.id }));
  assert.equal(store.snapshot().entries.find(e => e.id === aRestoredFromAi.id).derivedFrom, a1.id);
  assert.equal(store.snapshot().entries.find(e => e.id === aRestoredFromAi.id).actor, 'user');

  const aRestoredFromUser = store.apply(aiSave(6, 'Edited AI summary.', 'background', { restoreId: aEdit.id }));
  assert.equal(store.snapshot().entries.find(e => e.id === aRestoredFromUser.id).derivedFrom, aEdit.id);
  assert.deepEqual(store.snapshot(), buildDynamicProfileUiSnapshot(env, root));
});

test('UTF-8 byte limits and independent 1800 B pools reject overages without truncation', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  // Single zone: 600 B exact passes, 601 B / 201 CJK / 151 4-byte emoji fail.
  for (const text of ['  ', 'x\u0000y', '\ud800', '\udc00', 'a\tb',
    'a'.repeat(601), '界'.repeat(201), '👀'.repeat(151),
    'password: example', '密钥：样例', '原话：敏感示例', 'Bearer example']) {
    assert.throws(() => store.apply(userSave(0, text)));
  }
  // Basis: 360 B exact passes, 361 B and self-validation fail.
  for (const basis of ['silence', 'self-rating', 'profile-induced', '用户未反对', '用户保持沉默',
    'AI自评', 'AI 自身输出', 'my own output', '密钥：样例', ' ', 'a'.repeat(361), '字'.repeat(121)]) {
    assert.throws(() => store.apply(aiUpdate(0, 'Objective context.', 'background', { basis })));
  }
  assert.equal(fs.existsSync(profileHome), false);

  // Fill user pool to exact 1,800 B (3 cards * 600 B).
  store.apply(userSave(0, '界'.repeat(200), 'background'));
  store.apply(userSave(0, '👀'.repeat(150), 'collaboration'));
  store.apply(userSave(0, 'a'.repeat(600), 'cognition'));
  assert.equal(store.snapshot().budget.userPoolBytes, 1800);
  // 4th card in user pool is rejected even by 1 byte.
  assert.throws(() => store.apply(userSave(0, 'x', 'boundaries')), /pool byte budget/);
  // Replacing own card reuses its 600 B slot.
  store.apply(userSave(1, 'b'.repeat(600), 'background'));
  assert.equal(store.snapshot().budget.userPoolBytes, 1800);

  // AI pool is completely independent and still has full 1,800 B available.
  store.apply(aiUpdate(0, '界'.repeat(200), 'background', { basis: '字'.repeat(120) }));
  store.apply(aiUpdate(0, '👀'.repeat(150), 'collaboration', { basis: 'a'.repeat(360) }));
  store.apply(aiUpdate(0, 'c'.repeat(600), 'cognition'));
  assert.equal(store.snapshot().budget.aiPoolBytes, 1800);
  assert.equal(store.snapshot().budget.totalActiveBytes, 3600);
  assert.throws(() => store.apply(aiUpdate(0, 'x', 'boundaries')), /pool byte budget/);
  // Replacing own AI card reuses its 600 B slot.
  store.apply(aiUpdate(1, 'd'.repeat(600), 'background'));
  assert.equal(store.snapshot().budget.aiPoolBytes, 1800);
});

test('strengthened 3-category guardrail blocks ai-update only and never blocks user writes', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  const blocked = [
    // Category 1: explicit directives
    '部署前必须征得同意。',
    '禁止擅自修改多个模块。',
    '不要擅自修改配置。',
    'Always start replies with a summary.',
    'Never push without approval.',
    // Category 2: implicit / AI-directed constraints
    '请先列出风险再动代码。',
    '助手应当主动检查测试。',
    '回复前先写一段结论。',
    'AI should summarize before editing.',
    'The assistant must check logs first.',
    'Please review tests before changing code.',
    // Category 3: personality / psychological labels
    '用户是 INTJ，偏好独立工作。',
    '属于九型人格 1 号。',
    '有明显完美主义倾向。',
    '用户控制欲强且情绪化。',
    'Shows strong perfectionism traits.',
  ];
  for (const text of blocked) {
    assert.throws(() => store.apply(aiUpdate(0, text)), err => {
      assert.match(err.message, /objective statements/);
      assert.ok(!err.message.includes(text));
      return true;
    }, 'Expected guardrail to reject: ' + text);
  }
  assert.equal(fs.existsSync(profileHome), false);

  // Compliant objective statements pass (including non-directive uses of "Never" and "需要").
  store.apply(aiUpdate(0, '熟悉接口设计，较少接触部署。', 'background'));
  store.apply(aiUpdate(0, 'Never used Docker before.', 'collaboration'));
  store.apply(aiUpdate(0, '需要频繁在 Windows 和 Linux 环境之间切换。', 'cognition'));
  assert.equal(store.snapshot().totals.activeAi, 3);

  // User manual writes (user-save and ai-save) are NEVER blocked by the guardrail.
  store.apply(userSave(0, '部署前必须先人工核对一次配置。', 'background'));
  store.apply(aiSave(1, 'Always check diff before release. INTJ.', 'background'));
  assert.equal(store.snapshot().totals.activeUser, 1);
  assert.equal(store.snapshot().totals.activeAi, 3);
});

test('P0 guardrail fixes eliminate false positives and NFKC self-evidence bypass', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  // G-1: noun compounds starting with 应 must not be misread as "AI 应该".
  store.apply(aiUpdate(0, '熟悉 TypeScript，日常工作涉及 AI 应用、AI 应对与 AI 应急预案。', 'background'));
  // G-3: English present/past perfect factual statements using invariant verbs must pass.
  store.apply(aiUpdate(0, 'Has never run Kubernetes in production; have never read legacy specs.', 'collaboration'));
  store.apply(aiUpdate(0, "He's never put secrets in config files.", 'boundaries'));
  store.apply(aiUpdate(0, 'They’ve never run migrations manually.', 'cognition'));

  // Still blocked: true directives targeting AI or bare imperatives.
  for (const text of [
    'AI 应先确认影响范围。',
    'AI 应该输出简洁总结。',
    'AI 应当先运行测试。',
    'Never run migrations directly.',
    'Must never read private keys.',
    "Don't never run destructive commands.",
  ]) {
    assert.throws(() => store.apply(aiUpdate(1, text, 'background')), /objective statements/, text);
  }

  // G-2: full-width NFKC homoglyphs must not bypass SELF_EVIDENCE in basis.
  for (const basis of [
    'ＡＩ自评认为用户偏好简洁。',
    'ｓｉｌｅｎｃｅ from user on previous reply.',
    'ＭＯＤＥＬ　ｏｕｔｐｕｔ confirmed the preference.',
  ]) {
    assert.throws(() => store.apply(aiUpdate(1, 'Objective statement.', 'background', { basis })), err => {
      assert.match(err.message, /Self-validation/);
      assert.ok(!err.message.includes(basis));
      return true;
    }, basis);
  }
});

test('v1, v2, corrupt, future and invalid stores stay protected and never expose contents', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);
  store.apply(userSave(0));
  const file = path.join(profileHome, 'dynamic-profile.json');
  const valid = JSON.parse(fs.readFileSync(file, 'utf8'));
  const [entry] = valid.entries;
  const invalid = [
    '{',
    Buffer.from([0xff]),
    JSON.stringify({ version: 4, entries: [] }),
    ...[
      { ...valid, entries: [entry, { ...entry, id: randomUUID() }] },
      { ...valid, entries: [{ ...entry, derivedFrom: randomUUID() }] },
      { ...valid, entries: [{ ...entry, actor: 'ai' }] },
      { ...valid, entries: [{ ...entry, state: 'history' }] },
      { ...valid, entries: [{ ...entry, text: ' ' }] },
      { ...valid, entries: [{ ...entry, createdAt: 'yesterday' }] },
      { ...valid, revisions: { ...valid.revisions, background: { user: 9, ai: 0 } } },
      { ...valid, grants: ['write'] },
    ].map(d => JSON.stringify(d)),
    Buffer.alloc(1024 * 1024 + 1),
  ];
  const legacies = [
    { version: 1, raw: JSON.stringify({ version: 1, entries: [{ private: 'legacy-content' }] }) },
    {
      version: 2,
      raw: JSON.stringify({
        version: 2,
        revisions: { background: 0, collaboration: 0, cognition: 0, boundaries: 0 },
        entries: [{ private: 'legacy-content' }],
      }),
    },
  ];
  for (const raw of invalid) {
    fs.writeFileSync(file, raw);
    const before = snapshotHashes(profileHome);
    const snapshot = buildDynamicProfileUiSnapshot(env, root);
    assert.equal(snapshot.status, 'unavailable');
    assert.deepEqual(snapshot.entries, []);
    assert.throws(() => store.apply(userSave(1)));
    assert.deepEqual(snapshotHashes(profileHome), before);
  }
  for (const legacy of legacies) {
    fs.writeFileSync(file, legacy.raw);
    const before = snapshotHashes(profileHome);
    const snapshot = buildDynamicProfileUiSnapshot(env, root);
    assert.equal(snapshot.status, 'legacy');
    assert.equal(snapshot.version, legacy.version);
    assert.deepEqual(snapshot.entries, []);
    const blocked = cli(['user-profile', 'user-save'], { env, cwd: root, stdin: JSON.stringify(userSave(0)) });
    assert.equal(blocked.exitCode, 1);
    assert.match(blocked.stderr, /Legacy profile \(v1\/v2\)/);
    assert.doesNotMatch(JSON.stringify(snapshot) + blocked.stderr, /legacy-content/);
    assert.deepEqual(snapshotHashes(profileHome), before);
  }
});

test('link aliases, blocked parents and pending files cannot redirect a write', t => {
  const { root, profileHome, env, tailorHome } = makeTempEnv(t);
  fs.mkdirSync(tailorHome);
  const alias = path.join(root, 'linked');
  fs.symlinkSync(tailorHome, alias, process.platform === 'win32' ? 'junction' : 'dir');
  for (const dir of [root, alias, path.join(alias, 'missing'), path.join(tailorHome, '..nested')]) {
    assert.throws(() => dynamicProfileStore(dir, env, root).apply(userSave(0)));
  }
  assert.deepEqual(fs.readdirSync(tailorHome), []);
  fs.mkdirSync(profileHome);
  const file = path.join(profileHome, 'dynamic-profile.json');
  const protectedFile = path.join(tailorHome, 'protected');
  fs.writeFileSync(protectedFile, 'unchanged');
  fs.linkSync(protectedFile, file);
  const store = dynamicProfileStore(profileHome, env, root);
  assert.throws(() => store.apply(userSave(0)));
  assert.equal(fs.readFileSync(protectedFile, 'utf8'), 'unchanged');
  fs.writeFileSync(file + '.pending', 'interrupted');
  assert.throws(() => store.apply(userSave(0)), /interrupted/);
});

test('CLI enforces v3 subcommands, --zone/--state filters, 8 KiB stdin cap, UTF-8 and safe errors', t => {
  const { root, env, profileHome } = makeTempEnv(t);
  const alternate = path.join(root, 'alternate');
  const exec = (cmd, stdin, extra = []) => cli(['user-profile', cmd, '--json', '--profile-home', alternate, ...extra],
    { env, cwd: root, stdin });
  const valid = JSON.stringify(userSave(0, '用例'));
  const padded = valid + ' '.repeat(8192 - Buffer.byteLength(valid));
  for (const [cmd, input] of [
    ['user-save', padded + ' '],
    ['ai-update', valid],
    ['save', valid],
    ['observe', valid],
    ['accept', valid],
    ['merge-accept', valid],
    ['clear-all', valid],
    ['user-save', JSON.stringify({ ...userSave(0), extra: 'private-value' })],
    ['user-save', 'private-value'],
  ]) {
    const r = exec(cmd, input);
    assert.equal(r.exitCode, 1);
    assert.doesNotMatch(r.stderr, /private-value|用例/);
  }
  const bytes = Buffer.from(valid);
  bytes[bytes.indexOf('用')] = 255;
  const badUtf8 = spawnSync(process.execPath, ['dist/cli.js', 'user-profile', 'user-save'], { env, input: bytes });
  assert.equal(badUtf8.status, 1);
  assert.equal(fs.existsSync(profileHome), false);
  assert.equal(fs.existsSync(alternate), false);

  assert.equal(exec('user-save', padded).exitCode, 0);
  const aiRes = exec('ai-update', JSON.stringify(aiUpdate(0)));
  assert.equal(aiRes.exitCode, 0, aiRes.stderr);
  assert.equal(JSON.parse(exec('list', '', ['--card', 'background', '--zone', 'user', '--state', 'active']).stdout).entries.length, 1);
  assert.equal(JSON.parse(exec('list', '', ['--card', 'background', '--zone', 'ai', '--state', 'active']).stdout).entries.length, 1);
  assert.equal(exec('list', '', ['--zone', 'invalid']).exitCode, 1);
  assert.equal(exec('list', '', ['--state', 'confirmed']).exitCode, 1);
  assert.equal(exec('status', '', ['--zone', 'user']).exitCode, 1);
  assert.equal(fs.existsSync(profileHome), false);
});

test('competing CLI processes can commit only one user-save against the same revision', async t => {
  const { env, root, profileHome } = makeTempEnv(t);
  function write(text) {
    return new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, ['dist/cli.js', 'user-profile', 'user-save', '--json'],
        { env, windowsHide: true });
      let out = '';
      let err = '';
      proc.stdout.on('data', chunk => { out += chunk; });
      proc.stderr.on('data', chunk => { err += chunk; });
      proc.on('error', reject);
      proc.on('close', code => resolve({ code, out, err, text }));
      proc.stdin.end(JSON.stringify(userSave(0, text)));
    });
  }
  const results = await Promise.all([write('First draft 甲'), write('Second draft 乙')]);
  const winner = results.find(r => r.code === 0);
  const loser = results.find(r => r.code === 1);
  assert.ok(winner && loser);
  assert.match(loser.err, /busy|Refresh/);
  assert.doesNotMatch(loser.err, /draft/);
  const data = dynamicProfileStore(profileHome, env, root).snapshot();
  assert.equal(data.revisions.background.user, 1);
  assert.equal(data.revisions.background.ai, 0);
  assert.equal(data.entries.length, 1);
  assert.equal(data.entries[0].text, winner.text);
  assert.equal(data.entries[0].id, JSON.parse(winner.out).id);
  assert.deepEqual(fs.readdirSync(profileHome), ['dynamic-profile.json']);
});

test('nudge counter triggers at 3 ai-update calls and resets on ack-nudge or any user write', t => {
  const { root, profileHome, env } = makeTempEnv(t);
  const store = dynamicProfileStore(profileHome, env, root);

  const noop = cli(['user-profile', 'ack-nudge', '--json'], { env, cwd: root, stdin: JSON.stringify({ action: 'ack-nudge' }) });
  assert.equal(noop.exitCode, 0);
  assert.equal(JSON.parse(noop.stdout).updatesSinceAck, 0);
  assert.equal(fs.existsSync(profileHome), false);

  const o1 = store.apply(aiUpdate(0, 'Note one.', 'background'));
  assert.equal(o1.updatesSinceAck, 1);
  assert.equal(o1.shouldNudge, false);
  const o2 = store.apply(aiUpdate(0, 'Note two.', 'collaboration'));
  assert.equal(o2.updatesSinceAck, 2);
  assert.equal(o2.shouldNudge, false);
  const o3 = store.apply(aiUpdate(0, 'Note three.', 'cognition'));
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

  store.apply(aiUpdate(0, 'Note four.', 'boundaries'));
  assert.equal(store.snapshot().nudge.updatesSinceAck, 1);
  store.apply(aiSave(1, 'User edited note one.', 'background'));
  assert.equal(store.snapshot().nudge.updatesSinceAck, 0);
});
