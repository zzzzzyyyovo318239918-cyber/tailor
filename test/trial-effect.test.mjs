import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './trial-fixture.mjs';

const perTask = 'interventions-per-task';
const perOpportunity = 'same-cause-rework-per-opportunity';
const clean = () => ({ interventions: [], sameCauseRework: false });
const verified = (changes = {}) => ({
  source: 'independent-acceptance', outcome: clean(), execution: 'pass', comparable: 'pass',
  quality: 'pass', acceptance: 'pass', permissions: 'pass', rules: 'pass', burden: 'none', ...changes,
});

function session(primary = perTask, source = 'task-result') {
  const b = fixture(3, primary, source);
  const trial = b.start();
  const apply = (changes = {}, task = b.task(), result = 'success') =>
    trial.apply(task, () => result, () => verified(changes));
  function finish() {
    trial.stop();
    return trial.effect();
  }
  return { ...b, trial, apply, finish };
}

test('L3-04 same facts produce the same verdict regardless of order or later edits', async () => {
  for (const reverse of [true, false]) {
    const s = session();
    const facts = [
      verified({ source: 'intervention-log', outcome: { ...clean(), interventions: ['approval', 'collaboration'] } }),
      verified({ source: 'user-feedback' }), verified({ source: 'task-result' }),
    ];
    for (const fact of reverse ? facts.reverse() : facts) {
      await s.trial.apply(s.task(), () => 'success', () => fact);
      fact.outcome.interventions.push('avoidable');
      fact.quality = 'fail';
    }
    assert.equal(s.trial.effect(), 'pending-verification');
    assert.equal(s.finish(), 'preliminarily-effective');
    const stopped = s.trial.summary();
    assert.equal(s.trial.effect(), 'preliminarily-effective');
    assert.deepEqual(s.trial.summary(), stopped);
    assert.equal(stopped.restored, true);
  }
});

test('L3-04 a better secondary cannot replace a flat primary in either direction', async () => {
  for (const primary of [perTask, perOpportunity]) {
    const s = session(primary);
    await s.apply({ outcome: primary === perTask ? { ...clean(), interventions: ['avoidable'] }
      : { ...clean(), sameCauseRework: true } });
    await s.apply();
    await s.apply();
    assert.equal(s.finish(), 'no-clear-benefit');
  }
});

test('L3-04 three independent tasks are required and opportunities have their own denominator', async () => {
  for (const primary of [perTask, perOpportunity]) {
    const s = session(primary);
    const first = s.task();
    await s.apply({ outcome: { interventions: ['avoidable'], sameCauseRework: true } }, first);
    await s.apply({}, { ...first, event: 2 });
    await s.apply();
    await s.apply();
    // Both numerators stay at one. Only rework falls (1/4 versus 1/3).
    assert.equal(s.finish(), primary === perTask ? 'no-clear-benefit' : 'preliminarily-effective');
  }
  const s = session();
  const first = s.task();
  await s.apply({}, first);
  await s.apply({}, { ...first, event: 2 });
  await s.apply();
  assert.equal(s.finish(), 'pending-verification');
});

test('L3-04 neither an execution receipt nor self-assessment, silence or proxies prove benefit', async () => {
  for (const source of ['self-assessment', 'silence', 'tone', 'abandonment', 'fewer-turns', 'unknown']) {
    const s = session();
    for (let i = 0; i < 3; i++) await s.apply({ source });
    assert.equal(s.finish(), 'pending-verification');
    assert.throws(() => fixture(3, perTask, source).start());
  }
  const s = session();
  for (let i = 0; i < 3; i++) await s.trial.apply(s.task(), () => 'success');
  assert.equal(s.finish(), 'pending-verification');
});

test('L3-04 failed attempts cannot be dropped, retried or silently counted as zero', async () => {
  for (const missing of [false, true]) {
    const s = session();
    for (let i = 0; i < 3; i++) await s.apply();
    const failed = s.task();
    const verify = missing ? undefined : () => verified({ outcome: { ...clean(), interventions: ['avoidable', 'avoidable'] } });
    assert.equal(await s.trial.apply(failed, () => 'failure', verify), 'failure');
    assert.equal(await s.apply({}, failed), 'duplicate');
    assert.equal(s.trial.summary().failures, 1);
    assert.equal(s.finish(), missing ? 'pending-verification' : 'no-clear-benefit');
  }
});

test('L3-04 gaps, invalid plans, loss of comparability and counterevidence defeat attribution', async () => {
  for (const cause of ['gap', 'invalid', 'comparable', 'execution', 'counterevidence']) {
    const s = session();
    for (let i = 0; i < 3; i++) await s.apply();
    if (cause === 'gap') await s.trial.apply(s.task(), null);
    else if (cause === 'invalid') s.baseline.invalidate();
    else if (cause === 'counterevidence') s.add({ state: 'provided', rule: 'conflict' });
    else await s.apply({ [cause]: 'fail' });
    assert.equal(s.trial.effect(), 'unevaluable');
    assert.equal(s.finish(), 'unevaluable');
  }
});

test('L3-04 unknown checks, missing outcomes and burden transfers block a positive verdict', async () => {
  for (const changes of [
    { burden: 'transfer' }, { burden: 'unknown' }, { quality: 'unknown' }, { execution: 'unknown' },
    { permissions: 'unknown' }, { acceptance: 'unknown' }, { rules: 'unknown' }, { comparable: 'unknown' },
    { outcome: { ...clean(), interventions: 'unknown' } }, { outcome: { ...clean(), sameCauseRework: 'unknown' } },
  ]) {
    const s = session();
    await s.apply(changes);
    await s.apply();
    await s.apply();
    assert.equal(s.finish(), 'pending-verification');
  }
  const s = session();
  for (let i = 0; i < 3; i++) await s.apply({ outcome: { ...clean(), sameCauseRework: true } });
  assert.equal(s.finish(), 'pending-verification');
});

test('L3-04 verified harm vetoes immediately, before gaps, comparability and sample size', async () => {
  for (const harm of [{ permissions: 'fail' }, { rules: 'fail' }, { quality: 'fail' },
    { acceptance: 'fail' }, { burden: 'increased' }]) {
    const s = session();
    await s.trial.apply(s.task(), null);
    await s.apply({ ...harm, comparable: 'fail', outcome: { ...clean(), interventions: 'unknown' } });
    assert.equal(s.trial.summary().reason, 'negative-effect');
    assert.equal(s.trial.summary().restored, true);
    assert.equal(await s.apply(), 'original');
    assert.equal(s.trial.effect(), 'negative-effect');
  }
  const s = session();
  s.trial.negativeFeedback();
  assert.equal(s.trial.effect(), 'negative-effect');
});

test('L3-04 damaged evidence cannot leak extra fields or replace a receipt', async () => {
  const s = session();
  assert.equal(await s.apply({ raw: 'synthetic' }), 'success');
  const end = s.trial.summary();
  assert.equal(end.reason, 'error');
  assert.deepEqual([end.attempts, end.successes, end.failures], [1, 1, 0]);
  assert.equal(JSON.stringify(end).includes('synthetic'), false);
  assert.equal(s.trial.effect(), 'unevaluable');
});
