import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { analyze } from '../dist/learning-analysis.js';
import { record } from '../dist/learning-evidence.js';
import { createBaseline } from '../dist/trial-baseline.js';

const day = 86400000;
const success = { interventions: [], sameCauseRework: false };
const failure = { interventions: ['avoidable'], sameCauseRework: true };

function fixture(primary = 'same-cause-rework-per-opportunity') {
  let now = 2000000000000;
  const projectId = randomUUID();
  const category = 'development';
  const evidence = [];
  for (let i = 0; i < 3; i++) {
    const taskId = randomUUID();
    record(evidence, projectId, { projectId, category, taskId, originId: taskId, fact: {
      event: 1, signal: 'rework', subject: 'tests', state: 'omitted', scope: 'project',
      context: 'yes', capable: 'yes', authorized: 'yes', effect: 'internal', rule: 'none', counter: [],
    } }, now - 1);
  }
  const review = { evidence, groups: analyze(evidence, new Set()), decisions: [] };
  const [{ id: candidateId, method }] = review.groups;
  const scope = { phase: 'observe', projectId, category, method };
  const request = { ...scope, enabled: true, candidateId, risk: 'R1',
    conflictFree: true, permissionsVerified: true };
  const grant = { ...scope, startsAt: now, expiresAt: now + 15 * day, candidateId: null };
  const match = { complexity: 'medium', criteriaId: randomUUID(), environmentId: randomUUID() };
  const criteria = { ...match, durationMs: 14 * day, primary };
  const open = (changes = {}, permission = grant) =>
    createBaseline(request, review, permission, { ...criteria, ...changes }, () => now);
  const baseline = open();
  function task(change = {}) {
    const taskId = randomUUID();
    return { ...match, projectId, category, candidateId, taskId, originId: taskId, event: 1,
      startedAt: now, context: 'yes', capable: 'yes', authorized: 'yes', ...change };
  }
  function add(result, input = task()) {
    const { sequence, reason } = baseline.register(input);
    assert.equal(reason, 'matched');
    baseline.complete(sequence, result);
  }
  function close() {
    now = baseline.plan.endsAt;
    return baseline.summary();
  }
  return { ...baseline, evidence, grant, open, task, add, close, advance() { now++; } };
}

test('L3-02 only prospective opportunities under a bounded observation grant', () => {
  const b = fixture();
  assert.throws(() => b.open({}, { ...b.grant, phase: 'trial' }));
  assert.throws(() => b.open({ durationMs: 14 * day + 1 }));
  assert.throws(() => b.open({}, { ...b.grant, expiresAt: b.plan.endsAt - 1 }));
  assert.throws(() => b.register(b.task({ startedAt: b.plan.startedAt - 1 })));
  for (const { originId } of b.evidence) {
    assert.equal(b.register(b.task({ originId })).reason, 'learning-source');
  }
  assert.equal(b.summary().opportunities, 0);
  assert.equal(b.close().status, 'pending-verification');
  assert.throws(() => b.register(b.task()));
});

test('L3-02 lock criteria, match before results, retain exclusions in order', () => {
  const b = fixture();
  const early = b.task();
  b.advance();
  assert.throws(() => b.register(b.task({ ...failure })));
  assert.throws(() => b.register(b.task({ projectId: randomUUID() })));
  for (const change of [{ category: 'review' }, { candidateId: '0'.repeat(64) }, { complexity: 'high' },
    { criteriaId: randomUUID() }, { environmentId: randomUUID() }, { context: 'unknown' },
    { authorized: 'no' }, { capable: 'no' }, { originId: null }]) b.register(b.task(change));
  assert.throws(() => b.register(early));
  assert.throws(() => b.complete(1, failure));
  b.add(failure);
  assert.throws(() => { b.plan.primary = 'interventions-per-task'; });
  assert.throws(() => { b.plan.criteriaId = randomUUID(); });
  assert.throws(() => b.plan.exclusions.pop());
  assert.throws(() => b.complete(10, success));
  assert.deepEqual(b.summary().reasons, ['different-problem', 'different-problem', 'different-complexity',
    'different-criteria', 'different-environment', 'unknown-availability', 'not-applicable',
    'not-applicable', 'unknown-origin', 'matched']);
  b.invalidate();
  assert.throws(() => b.register(b.task()));
  assert.equal(b.close().status, 'invalid');
});

test('L3-02 keep both outcomes and separate task and opportunity denominators', () => {
  const b = fixture();
  const first = b.task();
  const a = b.register(first);
  const copy = b.register(b.task({ originId: first.originId }));
  assert.equal(copy.reason, 'duplicate');
  assert.throws(() => b.complete(copy.sequence, success));
  assert.throws(() => b.register({ ...first, originId: randomUUID() }));
  b.add(success, { ...first, event: 2 });
  b.add(success);
  b.complete(a.sequence, { sameCauseRework: true, interventions: ['approval', 'collaboration',
    'changed-goal', 'interruption', 'avoidable', 'avoidable'] });
  b.add(success);
  assert.equal(b.summary().status, 'observing');
  const s = b.close();
  assert.equal(s.status, 'established');
  assert.equal(s.knownTasks, 3);
  assert.equal(s.opportunities, 4);
  assert.equal(s.rework, 1);
  assert.deepEqual(s.interventionsPerTask, [2, 0, 0]);
});

test('L3-02 unknown and missing outcomes remain visible and cannot fill a short baseline', () => {
  const b = fixture();
  b.add(failure);
  b.add(success);
  b.add({ sameCauseRework: 'unknown', interventions: 'unknown' });
  const late = b.register(b.task());
  const s = b.close();
  assert.equal(s.status, 'pending-verification');
  assert.equal(s.tasks, 4);
  assert.equal(s.knownTasks, 2);
  assert.equal(s.opportunities, 4);
  assert.equal(s.unknownRework, 1);
  assert.equal(s.unknownInterventions, 1);
  assert.equal(s.missing, 1);
  assert.deepEqual(s.interventionsPerTask, [1, 0, null, null]);
  assert.throws(() => b.complete(late.sequence, failure));
});

test('L3-02 three independent tasks without the locked target remain pending', () => {
  const b = fixture('interventions-per-task');
  for (let i = 0; i < 3; i++) b.add({ interventions: ['approval'], sameCauseRework: true });
  assert.equal(b.close().status, 'pending-verification');
  assert.equal(b.summary().targetSeen, false);
});
