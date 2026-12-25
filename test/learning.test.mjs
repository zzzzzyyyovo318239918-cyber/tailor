import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { learningStore } from '../dist/learning-store.js';
import { independentTasks } from '../dist/learning-evidence.js';

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const projectId = randomUUID();
  const root = path.join(home, 'learning');
  const file = path.join(root, 'evidence', projectId + '.json');
  const store = learningStore(home, projectId);
  function sample(extra = {}) {
    const taskId = randomUUID();
    return {
      projectId, taskId, originId: taskId, category: 'development',
      fact: {
        event: 1, signal: 'rework', subject: 'tests', state: 'omitted', scope: 'project',
        context: 'yes', capable: 'yes', authorized: 'yes', effect: 'internal',
        rule: 'none', counter: [],
      },
      ...extra,
    };
  }
  return { home, projectId, root, file, store, sample };
}

const read = file => fs.readFileSync(file, 'utf8');
const invalid = /^Error: Learning data invalid, out of scope or unavailable\.$/;

test('A1 no initialization or write without a project grant', t => {
  const { home, store, sample } = fixture(t);
  assert.equal(store.enabled(), false);
  assert.equal(store.disable(), false);
  assert.equal(store.record(sample()).status, 'disabled');
  assert.deepEqual(store.list(), []);
  assert.equal(store.forget(randomUUID()), false);
  assert.deepEqual(fs.readdirSync(home), []);
});

test('A2 project identity and fact scope are independently checked', t => {
  const { home, store, sample, file } = fixture(t);
  const otherId = randomUUID();
  const other = learningStore(home, otherId);
  store.enable();
  assert.equal(other.enabled(), false);
  assert.equal(other.record(sample({ projectId: otherId })).status, 'disabled');
  assert.throws(() => store.record(sample({ projectId: otherId })), invalid);
  for (const scope of ['other-project', 'unknown']) {
    assert.throws(() => store.record(sample({ fact: { ...sample().fact, scope } })), invalid);
  }
  assert.equal(fs.existsSync(file), false);
  const { id } = store.record(sample());
  other.enable();
  assert.equal(other.forget(id), false);
  assert.deepEqual(other.list(), []);
  other.record(sample({ projectId: otherId }));
  assert.throws(() => independentTasks([...other.list(), ...store.list()]));
  assert.equal(store.list()[0].id, id);
  store.disable();
  assert.equal(other.enabled(), true);
});

test('A3 closed input, no raw echo or preview prose, explicit feedback stays outside', t => {
  const { store, sample, home, file, root } = fixture(t);
  store.enable();
  const raw = 'synthetic-private-text';
  assert.throws(() => learningStore(home, '../' + raw), invalid);
  for (const change of [{ text: raw }, { category: raw }, { taskId: '/tmp/' + raw },
    { originId: raw }, { projectId: raw }, { risk: 'R0' }, { id: randomUUID() }]) {
    assert.throws(() => store.record(sample(change)), invalid);
  }
  for (const change of [{ answer: raw }, { event: raw }, { signal: 'correction' },
    { counter: [raw] }, { counter: Array(1) }, { subject: raw }, { rule: raw }]) {
    assert.throws(() => store.record(sample({ fact: { ...sample().fact, ...change } })), invalid);
  }
  assert.equal(fs.existsSync(file), false);
  store.record(sample());
  assert.doesNotMatch(read(file), /synthetic-private|improvement|safeguard|validation|Map changed/);
  assert.deepEqual(fs.readdirSync(root).sort(), ['evidence', 'settings.json']);
  assert.deepEqual(fs.readdirSync(home), ['learning']);
  assert.throws(() => store.forget(raw), invalid);
});

test('A4 existing handles see disable immediately and may still delete', t => {
  const { store, home, projectId, sample } = fixture(t);
  const second = learningStore(home, projectId);
  store.enable();
  const { id } = second.record(sample());
  store.disable();
  assert.equal(second.record(sample()).status, 'disabled');
  assert.equal(second.list()[0].id, id);
  assert.equal(second.forget(id), true);
  store.enable();
  assert.deepEqual(store.list(), []);
});

test('B3/B4 repeat, later round and host copy retain a single independent source', t => {
  const { store, sample, file } = fixture(t);
  store.enable();
  const input = sample();
  const { id } = store.record(input);
  const first = read(file);
  for (const item of [input, { ...input, taskId: randomUUID() }]) {
    assert.deepEqual(store.record(item), { status: 'duplicate', id });
  }
  assert.equal(read(file), first);
  store.record({ ...input, fact: { ...input.fact, event: 2 } });
  assert.equal(store.list().length, 2);
  assert.equal(independentTasks(store.list()), 1);
  assert.throws(() => store.record({ ...input, originId: randomUUID() }), invalid);
  assert.throws(() => store.record({ ...input, fact: { ...input.fact, subject: 'context' } }), invalid);
  assert.equal(independentTasks(store.list()), 1);
});

test('B6 unknown independence adds no independent task, distinct events survive', t => {
  const { store, sample } = fixture(t);
  store.enable();
  store.record(sample({ originId: null }));
  store.record(sample({ originId: null }));
  assert.equal(independentTasks(store.list()), 0);
  store.record(sample());
  store.record(sample());
  assert.equal(independentTasks(store.list()), 2);
  assert.equal(store.list().length, 4);
});

test('L1 projection retains burden, cause, gates, risk and later counterevidence', t => {
  const { store, sample } = fixture(t);
  store.enable();
  const input = sample();
  const { id } = store.record(input);
  const [first] = store.list();
  assert.equal(first.cost, 'rework');
  assert.equal(first.possibleCause, 'step-omitted');
  assert.equal(first.avoidable, 'possible');
  assert.equal(first.risk, 'R1');
  const fact = { ...input.fact, counter: ['changed-goal'] };
  assert.deepEqual(store.record({ ...input, fact }), { status: 'updated', id });
  assert.equal(store.record(input).status, 'duplicate');
  const [after] = store.list();
  assert.deepEqual(after.fact.counter, ['changed-goal']);
  assert.equal(after.avoidable, 'unknown');
  assert.equal(after.possibleCause, null);
  assert.equal(after.expiresAt, first.expiresAt);
  store.record(sample({ fact: { ...input.fact, authorized: 'no', effect: 'external' } }));
  const blocked = store.list()[1];
  assert.equal(blocked.risk, 'R4');
  assert.equal(blocked.avoidable, 'no');
  assert.equal(blocked.fact.authorized, 'no');
});

test('D1 single deletion persists, is idempotent and leaves unrelated evidence', t => {
  const { store, sample, file, home, projectId } = fixture(t);
  store.enable();
  const { id } = store.record(sample());
  const keep = store.record(sample());
  assert.equal(store.forget(id), true);
  assert.equal(store.forget(id), false);
  assert.ok(!read(file).includes(id));
  const remaining = learningStore(home, projectId).list();
  assert.deepEqual(remaining.map(row => row.id), [keep.id]);
  assert.equal(independentTasks(remaining), 1);
});

test('D3 exact 30-day boundary, access cleanup while disabled', t => {
  const { store, sample, file } = fixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  store.enable();
  const { id } = store.record(sample());
  const ttl = 30 * 86400000;
  assert.equal(store.list()[0].expiresAt, now + ttl);
  now += ttl - 1;
  store.record(sample());
  assert.equal(store.list().length, 2);
  store.disable();
  now++;
  assert.equal(store.enabled(), false);
  assert.ok(!read(file).includes(id));
  assert.equal(store.list().length, 1);
  now += ttl;
  assert.deepEqual(store.list(), []);
});

test('D3 capacity evicts the oldest observation, duplicates do not displace rows', t => {
  const { store, sample } = fixture(t);
  store.enable();
  const input = sample();
  const first = store.record(input);
  for (let i = 1; i < 200; i++) store.record(sample());
  assert.equal(store.record(input).status, 'duplicate');
  const last = store.record(sample());
  const rows = store.list();
  assert.equal(rows.length, 200);
  assert.ok(!rows.some(row => row.id === first.id));
  assert.equal(rows.at(-1).id, last.id);
});

test('D5 a competing process fails visibly during rename and can safely retry', t => {
  const { home, projectId, store, sample, file } = fixture(t);
  store.enable();
  const pending = sample();
  const module = new URL('../dist/learning-store.js', import.meta.url);
  const script = `import { learningStore } from '${module.href}';
    const store = learningStore(process.argv[1], process.argv[2]);
    try { store.record(JSON.parse(process.argv[3])); }
    catch (error) { console.log(error.message); }`;
  const rename = fs.renameSync;
  let child;
  const hook = t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === file) {
      child = spawnSync(process.execPath,
        ['--input-type=module', '-e', script, home, projectId, JSON.stringify(pending)],
        { encoding: 'utf8', timeout: 10000 });
    }
    return rename(from, to);
  });
  const first = store.record(sample());
  hook.mock.restore();
  assert.equal(child.status, 0, child.stderr);
  assert.match(child.stdout, /busy or interrupted/);
  const second = store.record(pending);
  assert.equal(store.record(pending).status, 'duplicate');
  assert.deepEqual(store.list().map(row => row.id), [first.id, second.id]);
});

test('D5 lock contention and interrupted writes fail explicitly without overwriting', t => {
  const { store, sample, root, file } = fixture(t);
  store.enable();
  store.record(sample());
  const original = read(file);
  const lock = path.join(root, '.lock');
  fs.mkdirSync(lock);
  assert.throws(() => store.record(sample()), /busy or interrupted/);
  assert.throws(() => store.disable(), /busy or interrupted/);
  assert.ok(fs.existsSync(lock));
  fs.rmdirSync(lock);
  fs.writeFileSync(file + '.pending', '{');
  assert.throws(() => store.record(sample()), /busy or interrupted/);
  assert.throws(() => store.list(), /busy or interrupted/);
  assert.equal(read(file + '.pending'), '{');
  assert.equal(read(file), original);
});

test('D5 malformed, forged and duplicate records cannot be silently replaced', t => {
  const { store, sample, root, file } = fixture(t);
  store.enable();
  store.record(sample());
  const data = JSON.parse(read(file));
  const [row] = data.rows;
  for (const bad of ['{', 'null', JSON.stringify({ ...data, rows: [row, row] }),
    JSON.stringify({ ...data, rows: [{ ...row, risk: 'R0' }] }),
    JSON.stringify({ ...data, rows: [{ ...row, text: 'synthetic' }] })]) {
    fs.writeFileSync(file, bad);
    assert.throws(() => store.record(sample()), invalid);
    assert.throws(() => store.list(), invalid);
    assert.equal(read(file), bad);
  }
  const config = path.join(root, 'settings.json');
  fs.writeFileSync(config, 'synthetic-broken');
  assert.throws(() => store.enable(), invalid);
  assert.throws(() => store.record(sample()), invalid);
  assert.equal(read(config), 'synthetic-broken');
});

test('D5 redirected evidence directory cannot write outside learning', t => {
  const { store, sample, home, root } = fixture(t);
  store.enable();
  const target = path.join(home, 'synthetic-target');
  fs.mkdirSync(target);
  fs.symlinkSync(target, path.join(root, 'evidence'), 'junction');
  assert.throws(() => store.record(sample()), invalid);
  assert.deepEqual(fs.readdirSync(target), []);
});

test('E1 new process reads identical provenance and recognizes a replay', t => {
  const { home, projectId, store, sample } = fixture(t);
  store.enable();
  const input = sample();
  const { id } = store.record(input);
  const module = new URL('../dist/learning-store.js', import.meta.url);
  const script = `import { learningStore } from '${module.href}';
    const store = learningStore(process.argv[1], process.argv[2]);
    console.log(JSON.stringify([store.record(JSON.parse(process.argv[3])), store.list()]));`;
  const child = spawnSync(process.execPath,
    ['--input-type=module', '-e', script, home, projectId, JSON.stringify(input)], { encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), [{ status: 'duplicate', id }, store.list()]);
  assert.equal(store.list()[0].originId, input.originId);
});

import { runCli } from '../dist/cli.js';
import { listRules, listCandidates, listLegacy } from '../dist/store.js';
import { renderManagedBlock } from '../dist/sync.js';

function scenario(t) {
  const f = fixture(t);
  f.store.enable();
  function add(change = {}, extra = {}) {
    return f.store.record(f.sample({ fact: { ...f.sample().fact, ...change }, ...extra })).id;
  }
  const groups = () => f.store.review().groups;
  const pending = () => groups().filter(g => g.status === 'pending');
  return { ...f, add, groups, pending };
}

test('B1–B4/B6 only independent eligible tasks promote once, with inactive provenance', t => {
  const { store, sample, add, groups, pending, home, projectId } = scenario(t);
  const input = sample();
  const first = store.record(input);
  const [initial] = groups();
  assert.equal(initial.grade, 'C');
  assert.equal(initial.status, 'observing');
  assert.equal(initial.method, null);
  store.record(input);
  store.record({ ...input, taskId: randomUUID(), fact: { ...input.fact, event: 2 } });
  add({}, { originId: null });
  const otherId = randomUUID();
  const other = learningStore(home, otherId);
  other.enable();
  other.record(sample({ projectId: otherId }));
  assert.equal(groups()[0].independentTasks, 1);
  assert.deepEqual(pending(), []);
  const second = add();
  const [proposal] = pending();
  assert.equal(proposal.id, initial.id);
  assert.equal(proposal.grade, 'B');
  assert.equal(proposal.active, false);
  assert.equal(proposal.independentTasks, 2);
  assert.ok(proposal.evidenceIds.includes(first.id) && proposal.evidenceIds.includes(second));
  assert.match(proposal.method, /regression/);
  assert.match(proposal.expectedBenefit, /rework/);
  assert.match(proposal.verification.check, /permissions/);
  add();
  assert.equal(pending().length, 1);
  assert.equal(pending()[0].independentTasks, 3);
});

test('B5 exact problem, category, method, cause and scope stay separate', t => {
  const { add, groups, pending } = scenario(t);
  add();
  add({ state: 'repeated', priorValid: 'yes' });
  add({ subject: 'context' });
  add({ scope: 'task' });
  add({}, { category: 'review' });
  assert.equal(groups().length, 5);
  assert.deepEqual(pending(), []);
  add({ state: 'repeated', priorValid: 'yes' });
  assert.equal(pending()[0].cause, 'valid-result-not-reused');
  assert.match(pending()[0].method, /Reuse/);
});

test('C1–C3/C6 negative, missing gates and high risks cannot recommend', t => {
  const { add, groups, store } = scenario(t);
  for (const change of [
    { counter: ['changed-goal'] }, { counter: ['interruption'] }, { signal: 'silence' },
    { authorized: 'no' }, { capable: 'no' }, { context: 'unknown' }, { effect: 'unknown' },
    { effect: 'preference' }, { effect: 'external' }, { subject: 'rule' }, { subject: 'external' },
  ]) {
    const ids = [add(change), add(change)];
    const [g] = groups();
    assert.equal(g.independentTasks, 0);
    assert.equal(g.grade, 'D');
    assert.equal(g.cause, null);
    assert.equal(g.method, null);
    assert.notEqual(g.status, 'pending');
    for (const id of ids) store.forget(id);
  }
});

test('C4 applicable rules require execution repair or observation, never duplication', t => {
  const { add, groups, pending, store } = scenario(t);
  for (const rule of ['missed', 'not-loaded', 'followed']) {
    const ids = [add({ rule }), add({ rule })];
    assert.equal(groups()[0].executionGap, rule !== 'followed');
    assert.equal(groups()[0].status, 'observing');
    assert.deepEqual(pending(), []);
    ids.push(add(), add());
    assert.deepEqual(pending(), []);
    for (const id of ids) store.forget(id);
  }
});

test('C5/D1 counter updates, failed checks and conflicts pause, deletion recomputes', t => {
  const { add, groups, pending, store, sample } = scenario(t);
  const first = add();
  const input = sample();
  const second = store.record(input);
  const id = pending()[0].id;
  const failed = add({ state: 'provided', quality: 'worse' });
  const paused = groups().find(g => g.id === id);
  assert.equal(paused.status, 'paused');
  assert.equal(paused.independentTasks, 2);
  assert.ok(paused.evidenceIds.includes(failed));
  store.forget(failed);
  for (const change of [{ rule: 'unknown' }, { rule: 'conflict' }, { quality: 'coverage-lost' },
    { boundary: 'violated' }, { counter: ['changed-goal'] }, { authorized: 'no' }]) {
    const blocker = add(change);
    assert.equal(groups()[0].status, 'paused');
    assert.equal(groups()[0].method, null);
    store.forget(blocker);
    assert.equal(pending()[0].id, id);
  }
  store.record({ ...input, fact: { ...input.fact, counter: ['interruption'] } });
  assert.equal(groups()[0].status, 'paused');
  assert.deepEqual(groups()[0].counter, ['interruption']);
  store.forget(second.id);
  assert.equal(groups()[0].grade, 'C');
  store.forget(first);
  assert.deepEqual(groups(), []);
});

test('C6 lower risk proposals flag experience risk and use maximum risk', t => {
  const { add, pending } = scenario(t);
  add({ subject: 'context' });
  add({ subject: 'context' });
  assert.equal(pending()[0].risk, 'R0');
  add({ subject: 'context', effect: 'experience' });
  assert.equal(pending()[0].experienceRisk, true);
  add({ subject: 'context', effect: 'external' });
  assert.deepEqual(pending(), []);
});

test('D2 suppression outlives evidence, is minimal and separately removable', t => {
  const { add, store, groups, pending, root, home, projectId } = scenario(t);
  const ids = [add(), add()];
  const { id } = pending()[0];
  assert.equal(store.reject(id), true);
  assert.equal(groups()[0].status, 'rejected');
  assert.equal(groups()[0].method, null);
  for (const key of ids) store.forget(key);
  const next = learningStore(home, projectId);
  assert.deepEqual(next.review(), { groups: [], decisions: [id], evidence: [] });
  const saved = read(path.join(root, 'decisions', projectId + '.json'));
  assert.deepEqual(JSON.parse(saved).ids, [id]);
  assert.doesNotMatch(saved, /taskId|tests|subject|fact|method/);
  add();
  add();
  assert.deepEqual(pending(), []);
  assert.equal(next.forget(id), true);
  assert.equal(pending()[0].id, id);
});

test('D3 expiration and eviction invalidate pending keys on access', t => {
  const { add, store, groups, pending, root, projectId } = scenario(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const index = path.join(root, 'proposals', projectId + '.json');
  add();
  now++;
  add();
  assert.deepEqual(JSON.parse(read(index)).ids, [pending()[0].id]);
  now += 30 * 86400000 - 1;
  assert.equal(groups()[0].grade, 'C');
  assert.ok(!fs.existsSync(index));
  add();
  for (let i = 0; i < 198; i++) add({ subject: 'rule' });
  assert.equal(pending().length, 1);
  add({ subject: 'rule' });
  assert.deepEqual(pending(), []);
  assert.equal(store.list().length, 200);
});

test('D4/E2 multiple proposals and project clear leave legacy data and rendering identical', t => {
  const { add, home, root, store, sample, pending } = scenario(t);
  const env = { TAILOR_HOME: home, HOME: home, USERPROFILE: home };
  for (const args of [['init'], ['add', 'Synthetic check'], ['candidate', 'Synthetic draft', '--quote', 'Synthetic']]) {
    const r = runCli(args, { cwd: home, env });
    assert.equal(r.exitCode, 0, r.stderr);
  }
  function baseline() {
    const rules = listRules(home);
    const candidates = listCandidates(home);
    assert.equal(rules.length, 1);
    assert.equal(candidates.length, 1);
    const files = ['rules', 'candidates'].flatMap(dir => fs.readdirSync(path.join(home, dir))
      .map(name => read(path.join(home, dir, name))));
    return { files, events: read(path.join(home, 'events.jsonl')),
      block: renderManagedBlock({ rules, legacy: listLegacy(home), env }) };
  }
  const before = baseline();
  for (const subject of ['context', 'tests', 'proof']) {
    add({ subject });
    add({ subject });
  }
  assert.equal(pending().length, 3);
  assert.deepEqual(baseline(), before);
  store.reject(pending()[0].id);
  const projectId = randomUUID();
  const other = learningStore(home, projectId);
  other.enable();
  other.record(sample({ projectId }));
  store.disable();
  assert.equal(store.clear(), true);
  assert.equal(store.enabled(), false);
  assert.equal(other.list().length, 1);
  assert.equal(other.clear(), true);
  assert.equal(fs.existsSync(root), false);
  assert.deepEqual(baseline(), before);
});

test('D5 invalid or interrupted indexes block mutation and clear, stale projection rebuilds', t => {
  const { add, file, store, root, projectId, pending } = scenario(t);
  add();
  add();
  const proposals = path.join(root, 'proposals', projectId + '.json');
  const decisions = path.join(root, 'decisions', projectId + '.json');
  const stale = read(proposals);
  const id = pending()[0].id;
  fs.writeFileSync(proposals + '.pending', '{');
  assert.throws(() => store.reject(id), /interrupted/);
  fs.unlinkSync(proposals + '.pending');
  store.reject(id);
  fs.writeFileSync(proposals, stale);
  assert.deepEqual(pending(), []);
  assert.ok(!fs.existsSync(proposals));
  const before = read(file);
  const damaged = JSON.stringify({ ...JSON.parse(read(decisions)), ids: [] });
  fs.writeFileSync(decisions, damaged);
  assert.throws(() => add(), invalid);
  assert.throws(() => store.clear(), invalid);
  assert.equal(read(file), before);
  assert.equal(read(decisions), damaged);
});

test('A1–A4/D2/D4/E1 CLI JSON, source lookup, redaction and restart', t => {
  const { home, projectId, sample, root } = fixture(t);
  const env = { ...process.env, TAILOR_HOME: home, HOME: home, USERPROFILE: home };
  function cli(args, input, failure = false) {
    const r = spawnSync(process.execPath, [path.resolve('dist/cli.js'), 'learning', ...args,
      '--project', projectId, '--json'], { cwd: home, env, encoding: 'utf8', input: JSON.stringify(input) ?? '' });
    assert.equal(r.status, failure ? 1 : 0, r.stderr);
    assert.doesNotMatch(r.stderr + r.stdout, /synthetic-secret/);
    assert.equal(failure ? r.stdout : r.stderr, '');
    return JSON.parse(failure ? r.stderr : r.stdout);
  }
  assert.equal(cli(['status']).enabled, false);
  assert.equal(cli(['record'], sample()).status, 'disabled');
  assert.ok(!fs.existsSync(root));
  assert.equal(cli(['enable']).enabled, true);
  cli(['record'], sample({ projectId: randomUUID() }), true);
  cli(['record'], sample({ raw: 'synthetic-secret' }), true);
  cli(['--synthetic-secret'], undefined, true);
  cli(['clear', '--home', '   '], undefined, true);
  cli(['clear', 'synthetic-secret'], undefined, true);
  const a = cli(['record'], sample());
  cli(['record'], sample());
  const { groups: [group] } = cli(['list']);
  assert.equal(group.status, 'pending');
  assert.equal(cli(['show', a.id]).id, a.id);
  const detail = cli(['show', group.id]);
  assert.equal(detail.sources.length, 2);
  assert.deepEqual(cli(['show', group.id]), detail);
  const plain = runCli(['--home', home, 'learning', 'list', '--project', projectId], { env, cwd: home });
  assert.match(plain.stdout, /not active/);
  assert.match(plain.stdout, /Verify:/);
  assert.equal(cli(['disable']).enabled, false);
  assert.equal(cli(['record'], sample()).status, 'disabled');
  assert.equal(cli(['reject', group.id]).status, 'rejected');
  assert.deepEqual(cli(['list']).decisions, [group.id]);
  assert.equal(cli(['forget', a.id]).forgotten, true);
  assert.equal(cli(['forget', group.id]).forgotten, true);
  assert.equal(cli(['list']).groups[0].grade, 'C');
  assert.equal(cli(['clear']).cleared, true);
  assert.ok(!fs.existsSync(root));
  const emptyPlain = runCli(['--home', home, 'learning', 'clear', '--project', projectId], { env, cwd: home });
  assert.equal(emptyPlain.exitCode, 0, emptyPlain.stderr);
  assert.equal(emptyPlain.stdout, 'No learning data for this project.\n');
  assert.equal(emptyPlain.stderr, '');
  assert.equal(cli(['enable']).enabled, true);
  const clearedPlain = runCli(['--home', home, 'learning', 'clear', '--project', projectId], { env, cwd: home });
  assert.equal(clearedPlain.exitCode, 0, clearedPlain.stderr);
  assert.equal(clearedPlain.stdout, 'Cleared learning data for this project.\n');
  assert.equal(clearedPlain.stderr, '');
  assert.ok(!fs.existsSync(root));
});
