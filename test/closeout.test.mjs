import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  createDeferredTaskCloseout, createForegroundStream, createSyntheticCloseout, createSyntheticTaskCloseout,
} from '../dist/closeout.js';
import { previewReflection } from '../dist/reflection.js';

const start = { type: 'turn.started' };
const done = { type: 'turn.completed' };
const repeat = { event: 1, signal: 'repeated-work', subject: 'tests', state: 'repeated',
  priorValid: 'yes', scope: 'task', context: 'yes', capable: 'yes', authorized: 'yes',
  rule: 'none', effect: 'reversible', counter: [] };
const delta = (...facts) => () => JSON.stringify({ facts });

test('a foreground burst discards waiting extractions and only the last idle task reviews once', async () => {
  let reads = 0, calls = 0;
  const stream = createForegroundStream(true, 10, input => {
    calls++;
    return previewReflection(input);
  });
  const pending = [];
  for (let i = 0; i < 20; i++) {
    const task = stream.beginTask();
    for (const n of [1, 1, 2]) task.answerDelivered(n);
    const read = async () => { reads++; return delta({ ...repeat, event: i + 1 })(); };
    pending.push(task.taskCompleted(2, read));
    assert.equal(await task.taskCompleted(2, read), undefined);
  }
  const previews = (await Promise.all(pending)).filter(Boolean);
  assert.deepEqual(previews.map(p => p.findings[0].fact.event), [20]);
  assert.deepEqual([reads, calls], [1, 1]);
  stream.close();
});

test('foreground dispatch cancels in-flight work synchronously without awaiting a model ack', async () => {
  const stream = createForegroundStream(true, 0);
  const old = stream.beginTask();
  old.answerDelivered(1);
  let release, signal;
  const background = old.taskCompleted(1, s => {
    signal = s;
    return new Promise(resolve => { release = resolve; });
  });
  await Promise.resolve();
  assert.equal(signal.aborted, false);
  const current = stream.beginTask();
  assert.equal(signal.aborted, true);
  current.answerDelivered(1);
  old.close();
  assert.equal(await background, undefined);
  const fresh = current.taskCompleted(1, async () => delta()());
  release(delta(repeat)());
  assert.deepEqual((await fresh).findings, []);
  assert.equal(await old.taskCompleted(1, async () => delta(repeat)()), undefined);
  stream.close();
});

test('disabled and closed streams never read facts, including after task changes', async () => {
  for (const enabled of [undefined, false, 'true', true]) {
    const stream = createForegroundStream(enabled, 10);
    let reads = 0;
    const extract = async () => { reads++; return delta()(); };
    const first = stream.beginTask();
    first.answerDelivered(1);
    const pending = first.taskCompleted(1, extract);
    await Promise.resolve();
    if (enabled === true) stream.close();
    assert.equal(await pending, undefined);
    const next = stream.beginTask();
    next.answerDelivered(1);
    assert.equal(await next.taskCompleted(1, extract), undefined);
    assert.equal(reads, 0);
  }
});

test('foreground success after cancelled, failed or malformed tasks never reuses old facts', async () => {
  const stream = createForegroundStream(true, 0);
  const failed = stream.beginTask();
  failed.answerDelivered(1);
  failed.close();
  assert.equal(await failed.taskCompleted(1, async () => delta(repeat)()), undefined);
  for (const read of [async () => 'bad', async () => { throw Error('failure'); }]) {
    const task = stream.beginTask();
    task.answerDelivered(1);
    assert.equal(await task.taskCompleted(1, read), undefined);
  }
  const last = stream.beginTask();
  last.answerDelivered(1);
  assert.deepEqual((await last.taskCompleted(1, async () => delta()())).findings, []);
  stream.close();
});

test('deferred extraction starts after delivery and explicit success, once even on reentry', async () => {
  const order = [];
  const task = createDeferredTaskCloseout(true, input => {
    order.push('review');
    return previewReflection(input);
  });
  const extract = async () => {
    order.push('extract');
    await task.taskCompleted(2, extract);
    return delta({ ...repeat, counter: ['changed-inputs'] })();
  };
  for (const n of [1, 2]) {
    order.push('answer' + n);
    task.answerDelivered(n);
    task.answerDelivered(n);
    await Promise.resolve();
    assert.equal(order.length, n);
  }
  const pending = task.taskCompleted(2, extract);
  order.push('returned');
  assert.deepEqual(order, ['answer1', 'answer2', 'returned']);
  assert.equal(await task.taskCompleted(2, extract), undefined);
  const result = await pending;
  assert.equal(result.findings[0].decision, 'abstain');
  assert.equal(await task.taskCompleted(2, extract), undefined);
  assert.deepEqual(order, ['answer1', 'answer2', 'returned', 'extract', 'review']);
});

test('deferred off, abort, missing delivery and immediate opt-out never request facts', async () => {
  for (const mode of [undefined, false, 'true', 'abort', 'gap', 'missing', 'immediate']) {
    const task = createDeferredTaskCloseout(['abort', 'gap', 'missing', 'immediate'].includes(mode));
    let reads = 0;
    task.answerDelivered(mode === 'gap' ? 2 : 1);
    if (mode === 'abort') task.close();
    const pending = task.taskCompleted(mode === 'missing' ? 2 : 1, async () => { reads++; return delta()(); });
    if (mode === 'immediate') task.close();
    assert.equal(await pending, undefined);
    assert.equal(reads, 0);
  }
});

test('cancellation and timeout release the supervisor even if extraction ignores abort', async () => {
  for (const timeout of [false, true]) {
    let resolve, signal, calls = 0;
    const task = createDeferredTaskCloseout(true, () => calls++, timeout ? 10 : 1000);
    task.answerDelivered(1);
    const pending = task.taskCompleted(1, s => {
      signal = s;
      return new Promise(r => { resolve = r; });
    });
    await Promise.resolve();
    assert.equal(signal.aborted, false);
    if (!timeout) task.close();
    assert.equal(await pending, undefined);
    assert.equal(signal.aborted, true);
    resolve(delta(repeat)());
    await Promise.resolve();
    assert.equal(calls, 0);
  }
});

test('a pending model response cannot gate or contaminate another synthetic task', async () => {
  const a = createDeferredTaskCloseout(true);
  const b = createDeferredTaskCloseout(true);
  let release;
  a.answerDelivered(1);
  const slow = a.taskCompleted(1, () => new Promise(resolve => { release = resolve; }));
  await Promise.resolve();
  b.answerDelivered(1);
  const fast = await b.taskCompleted(1, async () => delta()());
  assert.deepEqual(fast.findings, []);
  release(delta(repeat)());
  assert.equal((await slow).findings[0].fact.subject, 'tests');
});

test('deferred failure stays silent, never reviews invalid data or retries', async () => {
  for (const raw of [null, 'invalid', '{"facts":[{}]}', ' '.repeat(65536) + delta()(), delta()()]) {
    let calls = 0, reads = 0;
    const task = createDeferredTaskCloseout(true, () => { calls++; throw Error('review'); });
    task.answerDelivered(1);
    const extract = async () => {
      reads++;
      if (!raw) throw Error('disconnected');
      return raw;
    };
    assert.equal(await task.taskCompleted(1, extract), undefined);
    assert.equal(await task.taskCompleted(1, extract), undefined);
    assert.deepEqual([reads, calls], [1, Number(raw === delta()())]);
  }
});

test('three-way replay preserves identical stdout and separates background requests', () => {
  const driver = fileURLToPath(new URL('./host/multiturn.mjs', import.meta.url));
  for (const [lane, inline, after] of [['C', [3, 4, 5], [7]], ['D', [1, 2, 8, 9], [5]], ['E', [6, 7], [2, 9]]]) {
    let input = 'START\n', expected = '';
    for (let i = 1; i <= 11; i++) {
      expected += 'ANSWER 答复 ' + i + '\n';
      input += '1\t答复 ' + i + (inline.includes(i) ? '\t' + delta()() : '') + '\n';
      if (after.includes(i)) input += delta(repeat)() + '\n';
    }
    const run = spawnSync(process.execPath, [driver, lane], { input, encoding: 'utf8', timeout: 5000 });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, expected);
    assert.equal(run.stderr.match(/EXTRACT TASK/g).length, after.length);
    assert.match(run.stderr, /RESULT .*repeated-work/);
  }
});

test('synthetic multi-turn replay keeps prompt, facts and review off the answer stream', () => {
  const driver = fileURLToPath(new URL('./host/multiturn.mjs', import.meta.url));
  const answers = Array.from({ length: 11 }, (_, i) => '答复 ' + (i + 1));
  for (const lane of ['A', 'B']) {
    const enabled = lane === 'A' ? [0, 1, 5, 6, 9] : [2, 3, 4, 7, 8, 9];
    const input = answers.map((answer, i) =>
      '1\t' + answer + (enabled.includes(i) ? '\t' + delta(repeat)() : '') + '\n').join('');
    const run = spawnSync(process.execPath, [driver, lane], { input, encoding: 'utf8', timeout: 5000 });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, answers.map(answer => 'ANSWER ' + answer + '\n').join(''));
    assert.match(run.stderr, /RESULT .*repeated-work/);
  }
});

test('only explicit task completion reviews, later exclusions survive duplicates and reentry', () => {
  let reads = 0, calls = 0;
  const task = createSyntheticTaskCloseout(true, input => {
    calls++;
    task.taskCompleted(3);
    return previewReflection(input);
  });
  const first = () => { reads++; return delta(repeat)(); };
  task.turnCompleted(1, first);
  task.turnCompleted(1, first);
  task.turnCompleted(2, delta({ event: 1, signal: repeat.signal, subject: 'tests', counter: ['changed-inputs'] }));
  task.turnCompleted(1, first);
  task.turnCompleted(3, delta(repeat));
  assert.equal(calls, 0);
  const result = task.taskCompleted(3);
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].decision, 'abstain');
  assert.deepEqual(result.findings[0].reasons, ['changed-inputs']);
  task.turnCompleted(4, first);
  assert.equal(task.taskCompleted(3), undefined);
  assert.deepEqual([reads, calls], [1, 1]);
});

test('interleaved tasks isolate event numbers, empty turns retain earlier work without correction', () => {
  const a = createSyntheticTaskCloseout(true), b = createSyntheticTaskCloseout(true);
  a.turnCompleted(1, delta(repeat));
  b.turnCompleted(1, delta());
  a.turnCompleted(2, delta());
  b.turnCompleted(2, delta());
  assert.deepEqual(b.taskCompleted(2).findings, []);
  const [finding] = a.taskCompleted(2).findings;
  assert.equal(finding.source, 'work-fact');
  assert.equal(finding.evidence, 'C');
  assert.equal(finding.decision, 'preview');
});

test('disabled or aborted tasks never access further deltas or review partial work', () => {
  for (const mode of [undefined, false, 'true', true]) {
    let reads = 0, calls = 0;
    const task = createSyntheticTaskCloseout(mode, () => calls++);
    const read = () => { reads++; return delta(repeat)(); };
    task.turnCompleted(1, read);
    if (mode === true) task.close();
    task.turnCompleted(2, read);
    task.taskCompleted(2);
    assert.deepEqual([reads, calls], [mode === true ? 1 : 0, 0]);
  }
});

test('missing turns, contradictory edits, invalid or over-budget deltas invalidate the whole task', () => {
  for (const fail of [
    t => t.turnCompleted(3, delta()),
    t => t.taskCompleted(2),
    t => t.turnCompleted(2, () => { t.close(); return delta()(); }),
    t => t.turnCompleted(2, () => { t.taskCompleted(1); return delta()(); }),
    t => t.turnCompleted(2, () => { throw Error('offline'); }),
    t => t.turnCompleted(2, () => 'broken'),
    t => t.turnCompleted(2, () => ' '.repeat(65450) + delta()()),
    t => t.turnCompleted(2, delta(...Array.from({ length: 64 }, (_, i) => ({ ...repeat, event: i + 2 })))),
    ...[{ authorized: 'no' }, { subject: 'delivery' }, { raw: 'invalid' }].map(change =>
      t => t.turnCompleted(2, delta({ ...repeat, ...change }))),
  ]) {
    let calls = 0;
    const task = createSyntheticTaskCloseout(true, () => calls++);
    task.turnCompleted(1, delta(repeat));
    fail(task);
    task.turnCompleted(2, delta());
    task.taskCompleted(2);
    assert.equal(calls, 0);
  }
});

test('task review failure is contained and never retried', () => {
  let calls = 0;
  const task = createSyntheticTaskCloseout(true, () => { calls++; throw Error('failure'); });
  task.turnCompleted(1, delta());
  assert.equal(task.taskCompleted(1), undefined);
  assert.equal(task.taskCompleted(1), undefined);
  assert.equal(calls, 1);
});

function message(text = '{"facts":[]}') {
  return { type: 'item.completed', item: { type: 'agent_message', text } };
}

test('off by default and close discards buffered facts before completion', () => {
  for (const host of [createSyntheticCloseout(), createSyntheticCloseout(false), createSyntheticCloseout('true')]) {
    for (const event of [start, message(), done]) assert.equal(host.receive(event), undefined);
  }
  let calls = 0;
  const host = createSyntheticCloseout(true, () => calls++);
  host.receive(start);
  host.receive(message());
  host.close();
  for (const event of [done, start, message(), done]) host.receive(event);
  assert.equal(calls, 0);
});

test('only a successful completion consumes the last agent message once per task', () => {
  let calls = 0;
  for (let task = 1; task <= 2; task++) {
    const host = createSyntheticCloseout(true, input => {
      calls++;
      host.receive(done);
      return previewReflection(input);
    });
    for (const event of [message(), start, message('intermediate'), message(),
      { type: 'item.completed', item: { type: 'command_execution' } }]) {
      assert.equal(host.receive(event), undefined);
    }
    assert.equal(calls, task - 1);
    assert.deepEqual(host.receive(done).findings, []);
    for (const event of [done, start, message(), done]) assert.equal(host.receive(event), undefined);
    assert.equal(calls, task);
  }
});

test('failure, cancellation, ambiguous turns, absent and corrupt facts never produce a preview', () => {
  for (const events of [
    [message()], [start], [start, message(), start, message()],
    ...['error', 'turn.failed', 'turn.cancelled'].map(type => [start, message(), { type }]),
    ...['invalid', '{"facts":[{}]}', ' '.repeat(65536) + '{"facts":[]}', null].map(text => [start, message(), message(text)]),
  ]) {
    const host = createSyntheticCloseout(true);
    for (const event of [...events, done, done]) assert.equal(host.receive(event), undefined);
  }
});

test('review failure cannot escape or cause an automatic retry', () => {
  let calls = 0;
  const host = createSyntheticCloseout(true, () => { calls++; throw new Error('synthetic failure'); });
  for (const event of [start, message(), done, done]) assert.equal(host.receive(event), undefined);
  assert.equal(calls, 1);
});

test('separate extraction never reads the visible answer or falls back to it on error', () => {
  for (const read of [() => { throw new Error('missing'); }, () => 'broken', () => ' '.repeat(65536) + '{"facts":[]}']) {
    const host = createSyntheticCloseout(true, previewReflection, read);
    const reply = message();
    const before = structuredClone(reply);
    for (const event of [start, reply, done, done]) assert.equal(host.receive(event), undefined);
    assert.deepEqual(reply, before);
  }
});

test('the model channel is consumed only once after successful completion, never after close', () => {
  for (const mode of ['off', 'close', 'failed', 'early', 'ok']) {
    let reads = 0;
    const host = createSyntheticCloseout(mode !== 'off', previewReflection, () => {
      reads++;
      host.receive(done);
      return '{"facts":[]}';
    });
    if (mode !== 'early') host.receive(start);
    host.receive(message('普通答复，不含结构化字段。'));
    assert.equal(reads, 0);
    if (mode === 'close') host.close();
    if (mode === 'failed') host.receive({ type: 'turn.failed' });
    const result = host.receive(done);
    assert.equal(host.receive(done), undefined);
    assert.equal(reads, mode === 'ok' ? 1 : 0);
    assert.equal(result?.level, mode === 'ok' ? 'L1' : undefined);
  }
});
