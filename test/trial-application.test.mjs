import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { analyze } from '../dist/learning-analysis.js';
import { record } from '../dist/learning-evidence.js';
import { createBaseline } from '../dist/trial-baseline.js';
import { startTrial } from '../dist/trial-application.js';

const day = 86400000;
const success = () => 'success';

function fixture(count = 3) {
  let now = 2000000000000;
  const projectId = randomUUID();
  const category = 'development';
  const evidence = [];
  function add(change = {}) {
    const taskId = randomUUID();
    record(evidence, projectId, { projectId, category, taskId, originId: taskId, fact: {
      event: 1, signal: 'rework', subject: 'tests', state: 'omitted', scope: 'project',
      context: 'yes', capable: 'yes', authorized: 'yes', effect: 'internal', rule: 'none', counter: [],
      ...change,
    } }, now);
  }
  add();
  add();
  const review = () => ({ evidence, groups: analyze(evidence, new Set()), decisions: [] });
  const [{ id: candidateId, method }] = review().groups;
  const scope = { projectId, category, method, phase: 'observe' };
  const request = { ...scope, candidateId, enabled: true, risk: 'R1', conflictFree: true, permissionsVerified: true };
  const observation = { ...scope, startsAt: now, expiresAt: now + 14 * day, candidateId: null };
  const match = { complexity: 'medium', criteriaId: randomUUID(), environmentId: randomUUID() };
  function task(changes = {}) {
    const taskId = randomUUID();
    return { ...match, projectId, category, candidateId, taskId, originId: taskId, event: 1,
      startedAt: now, context: 'yes', capable: 'yes', authorized: 'yes', ...changes };
  }
  const first = task();
  function observe() {
    const baseline = createBaseline(request, review(), observation,
      { ...match, durationMs: 14 * day, primary: 'interventions-per-task' }, () => now);
    for (let i = 0; i < count; i++) {
      const { sequence } = baseline.register(i ? task() : first);
      baseline.complete(sequence, { interventions: i ? [] : ['avoidable'], sameCauseRework: !i });
    }
    return baseline;
  }
  const baseline = observe();
  const controls = {
    request: { ...request, phase: 'trial' },
    grant: { ...observation, phase: 'trial', startsAt: observation.expiresAt, expiresAt: now + 31 * day },
  };
  const read = () => ({ ...controls, review: review() });
  const advance = (ms = 14 * day) => { now += ms; };
  function start() {
    advance();
    return startTrial(baseline, read);
  }
  return { baseline, first, evidence, observe, observation, controls, add, task, read, start, advance };
}

test('L3-03 requires a live established baseline, separate consent and exclusive use', () => {
  const b = fixture();
  const other = b.observe();
  assert.throws(() => startTrial(b.baseline, b.read));
  assert.throws(() => fixture(2).start());
  b.advance();
  assert.throws(() => startTrial({ ...b.baseline }, b.read));
  for (const grant of [undefined, b.observation, { ...b.controls.grant, method: 'other' }]) {
    assert.throws(() => startTrial(b.baseline, () => ({ ...b.read(), grant })));
  }
  const trial = startTrial(b.baseline, b.read);
  assert.throws(() => startTrial(other, b.read));
  trial.stop();
  assert.throws(() => startTrial(b.baseline, b.read));
});

test('L3-03 independent half-open windows, start and end notices, no renewal', async () => {
  const b = fixture();
  b.advance(15 * day);
  const trial = startTrial(b.baseline, b.read);
  const { startedAt, endsAt, notices } = trial.summary();
  assert.equal(startedAt, b.baseline.plan.endsAt + day);
  assert.equal(endsAt, startedAt + 14 * day);
  assert.equal(notices.length, 1);
  const [start] = notices;
  assert.equal(start.kind, 'start');
  for (const key of ['projectId', 'category', 'candidateId', 'method']) {
    assert.equal(start[key], b.baseline.plan[key]);
  }
  assert.equal(start.endsAt, endsAt);
  assert.equal(start.exit, 'stop');
  assert.equal(start.limit, 5);
  b.advance(14 * day - 1);
  assert.equal(await trial.apply(b.task(), success), 'success');
  assert.equal(trial.summary().notices.length, 1);
  b.advance(1);
  assert.equal(await trial.apply(b.task(), success), 'original');
  const end = trial.summary().notices.at(-1);
  assert.equal(end.kind, 'end');
  assert.equal(end.reason, 'expired');
  assert.equal(end.attempts, 1);
  assert.equal(end.effect, 'unevaluated');
  assert.equal(end.restored, true);
  const short = fixture();
  short.controls.grant.expiresAt = short.observation.expiresAt + 1;
  const limited = short.start();
  short.controls.grant.expiresAt += day;
  short.advance(1);
  assert.equal(limited.summary().reason, 'expired');
});

test('L3-03 failures consume quota, gaps do not, fifth dispatch restores original', async () => {
  const b = fixture();
  const trial = b.start();
  const calls = [];
  const run = method => {
    calls.push(method);
    return calls.length % 2 ? 'failure' : 'success';
  };
  assert.equal(await trial.apply(b.task(), null), 'gap');
  for (let i = 0; i < 5; i++) {
    assert.equal(await trial.apply(b.task(), run), i % 2 ? 'success' : 'failure');
  }
  assert.equal(await trial.apply(b.task(), run), 'original');
  assert.deepEqual(calls, Array(5).fill(b.baseline.plan.method));
  const s = trial.summary();
  assert.equal(s.status, 'stopped');
  assert.equal(s.reason, 'limit');
  assert.equal(s.restored, true);
  assert.deepEqual([s.attempts, s.failures, s.successes, s.gaps], [5, 3, 2, 1]);
  assert.deepEqual(s.notices.map(n => n.kind), ['start', 'end']);
});

test('L3-03 isolate history, original events, retries and mismatches before dispatch', async () => {
  const b = fixture();
  const trial = b.start();
  const original = b.task();
  const before = structuredClone(b.read());
  assert.equal(await trial.apply(b.task({ originId: b.first.originId }), success), 'baseline-source');
  assert.equal(await trial.apply(b.task({ originId: b.evidence[0].taskId }), success), 'learning-source');
  const excluded = b.task({ authorized: 'no' });
  assert.equal(await trial.apply(excluded, success), 'not-applicable');
  assert.equal(await trial.apply({ ...excluded, authorized: 'yes' }, success), 'duplicate');
  assert.equal(await trial.apply(b.task({ environmentId: randomUUID() }), success), 'different-environment');
  assert.equal(await trial.apply(original, success), 'success');
  assert.equal(await trial.apply(original, success), 'duplicate');
  assert.equal(await trial.apply(b.task({ originId: original.taskId }), success), 'duplicate');
  b.advance(1);
  assert.equal(await trial.apply(b.task({ originId: original.taskId, event: 2 }), success), 'success');
  assert.equal(await trial.apply(original, success), 'late');
  assert.equal(trial.summary().status, 'active');
  assert.equal(trial.summary().attempts, 2);
  assert.equal(trial.summary().tasks, 1);
  trial.stop();
  assert.deepEqual(b.read(), before);
  assert.equal(b.baseline.summary().opportunities, 3);
});

test('L3-03 stop, negative feedback, revocation, disable and changed permissions are final', async () => {
  for (const [reason, change] of [
    ['user-stop', (_, trial) => trial.stop()],
    ['negative-feedback', (_, trial) => trial.negativeFeedback()],
    ['unauthorized', b => { b.controls.grant = undefined; }],
    ['disabled', b => { b.controls.request.enabled = false; }],
    ['permissions-unverified', b => { b.controls.request.permissionsVerified = false; }],
    ['item-consent-required', b => { b.controls.request.risk = 'R2'; }],
    ['scope-mismatch', b => { b.controls.request.method = 'other'; }],
    ['invalid-plan', b => b.baseline.invalidate()],
  ]) {
    const b = fixture();
    const before = structuredClone(b.controls);
    const trial = b.start();
    change(b, trial);
    assert.equal(await trial.apply(b.task(), success), 'original');
    Object.assign(b.controls, before);
    trial.stop();
    assert.equal(await trial.apply(b.task(), success), 'original');
    const s = trial.summary();
    assert.equal(s.status, 'stopped');
    assert.equal(s.reason, reason);
    assert.equal(s.attempts, 0);
    assert.equal(s.restored, true);
    assert.equal(s.notices.length, 2);
  }
});

test('L3-03 live counterevidence, conflict or withdrawn support pause without auto-resume', async () => {
  for (const reason of ['counterevidence', 'conflict', 'weak-evidence']) {
    const b = fixture();
    const trial = b.start();
    const rows = b.evidence.slice();
    if (reason === 'counterevidence') b.add({ state: 'provided', rule: 'conflict' });
    if (reason === 'conflict') b.controls.request.conflictFree = false;
    if (reason === 'weak-evidence') b.evidence.pop();
    assert.equal(await trial.apply(b.task(), success), 'original');
    b.controls.request.conflictFree = true;
    b.evidence.splice(0, b.evidence.length, ...rows);
    assert.equal(await trial.apply(b.task(), success), 'original');
    const s = trial.summary();
    assert.equal(s.status, 'paused');
    assert.equal(s.reason, reason);
    assert.equal(s.restored, true);
    assert.equal(s.attempts, 0);
    assert.deepEqual(s.notices.map(n => n.kind), ['start', 'pause']);
    trial.stop();
    assert.equal(trial.summary().status, 'stopped');
  }
});

test('L3-03 exceptions, clock rollback and damaged snapshots fail closed with a single notice', async () => {
  for (const problem of ['exception', 'clock', 'state', 'unavailable']) {
    const b = fixture();
    b.advance();
    let unavailable = false;
    const trial = startTrial(b.baseline, () => {
      if (unavailable) throw new Error('synthetic');
      return b.read();
    });
    if (problem === 'clock') b.advance(-1);
    if (problem === 'state') b.evidence[0].expiresAt++;
    if (problem === 'unavailable') unavailable = true;
    const result = await trial.apply(b.task(), () => { throw new Error('synthetic'); });
    assert.equal(result, problem === 'exception' ? 'failure' : 'original');
    const s = trial.summary();
    assert.equal(s.attempts, problem === 'exception' ? 1 : 0);
    assert.equal(s.failures, s.attempts);
    assert.equal(s.restored, true);
    assert.equal(s.reason, problem === 'state' ? 'invalid-input' : 'error');
    assert.deepEqual(s.notices.map(n => n.kind), ['start', 'end']);
    assert.equal(s.notices[1].reason, s.reason);
    assert.equal(await trial.apply(b.task(), success), 'original');
  }
});

test('L3-03 duplicate dispatch and late receipts cannot cross stop or the fifth start', async () => {
  for (const prior of [0, 4]) {
    const b = fixture();
    const trial = b.start();
    for (let i = 0; i < prior; i++) await trial.apply(b.task(), success);
    const task = b.task();
    let finish;
    const pending = trial.apply(task, () => new Promise(resolve => { finish = resolve; }));
    assert.equal(await trial.apply(task, success), prior ? 'original' : 'duplicate');
    if (!prior) trial.stop();
    const before = trial.summary();
    assert.equal(before.reason, prior ? 'limit' : 'user-stop');
    assert.equal(before.attempts, prior + 1);
    assert.equal(before.unconfirmed, 1);
    assert.equal(before.notices.at(-1).unconfirmed, 1);
    assert.equal(await trial.apply(b.task(), success), 'original');
    finish('success');
    assert.equal(await pending, 'late');
    assert.deepEqual(trial.summary(), before);
  }
});
