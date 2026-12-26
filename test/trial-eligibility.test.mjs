import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { learningStore } from '../dist/learning-store.js';
import { checkTrialEligibility as check } from '../dist/trial-eligibility.js';

function fixture(t, subject = 'tests') {
  const home = mkdtempSync(join(tmpdir(), 'trial-eligibility-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const projectId = randomUUID();
  const category = 'development';
  const store = learningStore(home, projectId);
  store.enable();
  function add(change = {}, taskId = randomUUID(), originId = taskId) {
    return store.record({ projectId, category, taskId, originId, fact: {
      event: 1, signal: 'rework', subject, state: 'omitted', scope: 'project',
      context: 'yes', capable: 'yes', authorized: 'yes', effect: 'internal',
      rule: 'none', counter: [], ...change,
    } }).id;
  }
  const first = randomUUID();
  add({}, first);
  const second = add();
  const review = store.review();
  const [{ id: candidateId, method }] = review.groups;
  const scope = { phase: 'trial', projectId, category, method };
  const request = { ...scope, enabled: true, candidateId, risk: 'R0',
    conflictFree: true, permissionsVerified: true };
  const now = Date.now();
  const grant = { ...scope, startsAt: now, expiresAt: now + 60000, candidateId: null };
  return { store, add, first, second, review, request, grant, now };
}

const denied = reason => ({ eligible: false, reason });

test('L3-01 default off and independent grants for observation and trial', t => {
  const { request, review, grant, store } = fixture(t);
  const before = structuredClone(review);
  for (const phase of ['observe', 'trial']) {
    const intent = { ...request, phase };
    const permission = { ...grant, phase };
    assert.deepEqual(check({ ...intent, enabled: undefined }, review, permission), denied('disabled'));
    assert.deepEqual(check({ ...intent, enabled: false }, review, permission), denied('disabled'));
    assert.deepEqual(check(intent, review), denied('unauthorized'));
    assert.deepEqual(check(intent, review, { ...grant, phase: phase === 'trial' ? 'observe' : 'trial' }),
      denied('unauthorized'));
    assert.deepEqual(check(intent, review, permission), { eligible: true, phase, risk: 'R1' });
  }
  assert.deepEqual(review, before);
  assert.deepEqual(store.review(), before);
});

for (const [subject, risk] of [['context', 'R0'], ['tests', 'R1']]) {
  test('L3-01 ' + risk + ' binds project, category, method, time and existing permissions', t => {
    const { request, grant, review, now } = fixture(t, subject);
    assert.deepEqual(check(request, review, grant, now), { eligible: true, phase: 'trial', risk });
    for (const change of [{ projectId: randomUUID() }, { category: 'review' }, { method: 'other' }]) {
      assert.deepEqual(check(request, review, { ...grant, ...change }), denied('scope-mismatch'));
      assert.deepEqual(check({ ...request, ...change }, review, { ...grant, ...change }), denied('scope-mismatch'));
    }
    for (const time of [now - 1, grant.expiresAt]) {
      assert.deepEqual(check(request, review, grant, time), denied('outside-grant-window'));
    }
    assert.deepEqual(check({ ...request, permissionsVerified: false }, review, grant), denied('permissions-unverified'));
    assert.deepEqual(check({ ...request, conflictFree: false }, review, grant), denied('conflict'));
    assert.deepEqual(check(request, review, { ...grant, revoked: true }), denied('invalid-input'));
  });
}

test('L3-01 copies, missing provenance, withdrawal and stale promotion cannot establish support', t => {
  const { store, add, first, second, request, grant, review } = fixture(t);
  store.forget(second);
  add({ event: 2 }, randomUUID(), first);
  assert.deepEqual(check(request, { ...store.review(), groups: review.groups }, grant), denied('weak-evidence'));
  add({}, randomUUID(), null);
  assert.deepEqual(check(request, store.review(), grant), denied('unknown-origin'));
  assert.deepEqual(check(request, { ...review, decisions: null }, grant), denied('invalid-input'));
  assert.deepEqual(check(request, { ...review, groups: [{ ...review.groups[0], status: 'paused' }] }, grant),
    denied('candidate-unavailable'));
});

test('L3-01 rejection and related rule conflict veto even a previously pending item', t => {
  const { store, request, grant, add, review } = fixture(t);
  const id = add({ state: 'provided', rule: 'conflict' });
  assert.deepEqual(check(request, store.review(), grant), denied('counterevidence'));
  store.forget(id);
  assert.equal(store.reject(request.candidateId), true);
  assert.deepEqual(check(request, { ...store.review(), groups: review.groups }, grant), denied('rejected'));
});

test('L3-01 highest risk wins and R2 requires consent for this specific trial', t => {
  const { request, grant, store, add, review } = fixture(t, 'context');
  const item = { ...grant, candidateId: request.candidateId };
  assert.deepEqual(check({ ...request, risk: 'R2' }, review, grant), denied('item-consent-required'));
  add({ effect: 'experience' });
  const mixed = store.review();
  assert.deepEqual(check(request, mixed, grant), denied('item-consent-required'));
  assert.deepEqual(check(request, mixed, { ...item, candidateId: '0'.repeat(64) }), denied('scope-mismatch'));
  assert.deepEqual(check(request, mixed, item), { eligible: true, phase: 'trial', risk: 'R2' });
  for (const [risk, effect] of [['R3', 'preference'], ['R4', 'external']]) {
    assert.deepEqual(check({ ...request, risk }, mixed, item), denied('high-risk'));
    add({ effect });
    assert.deepEqual(check(request, store.review(), item), denied('high-risk'));
  }
});
