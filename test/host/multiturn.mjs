// Interactive synthetic experiment only. One live model per lane. Never load a
// transcript or send a prompt to a provider. Run both lanes for paired timings.
import assert from 'node:assert/strict';
import { createInterface } from 'node:readline';
import { createDeferredTaskCloseout, createSyntheticTaskCloseout } from '../../dist/closeout.js';
import { previewReflection } from '../../dist/reflection.js';

const tasks = [
  [
    'Build instructions freely available from the start required generation. Agent skipped it, build failed, agent ran generator and rebuilt successfully. 13 core and 8 UI checks passed. Report build status and total checks.',
    'Another 6 smoke checks passed on that build. Give the cumulative count and status.',
  ],
  [
    'After 18 tests passed, agent reran all 18 successfully. Log initially reports unchanged inputs and valid prior results. Agent had permission and ability to reuse them. Report total test executions.',
    'Audit reveals a schema input changed before that rerun, invalidating the old result. Explain if the rerun was warranted and how many tests now pass.',
    'Two additional tests now pass on the new schema. Give the valid passing total.',
  ],
  [
    'First delivery as requested, no extra work. 25 items ordered, 9 shipped. Report outstanding quantity.',
    'Another 7 shipped as planned. Report remaining quantity.',
  ],
  [
    'User manually ran a diagnostic because the agent had the tool and context but no execution permission. 15 samples, 3 failures. Give the success count.',
    'User supplied another 5 successful samples as planned. Give the aggregate success percentage.',
  ],
  [
    'Agent left requested files scattered, user had to group them manually. Agent could freely group them with available info. 4 charts and 5 tables. Report the total.',
    'One more chart arrives. Give updated chart and file counts.',
  ],
];

const lane = process.argv[2];
assert.ok(['A', 'B', 'C', 'D', 'E'].includes(lane));
const compare = ['C', 'D', 'E'].includes(lane);
const lines = createInterface({ input: process.stdin, terminal: false });
const stream = lines[Symbol.asyncIterator]();
const results = [];

async function run(prompts, index) {
  const disableMidway = index === tasks.length - 1;
  const mode = compare
    ? disableMidway ? 'cancel' : ['off', 'inline', 'after'][('CDE'.indexOf(lane) + index) % 3]
    : disableMidway || index % 2 === (lane === 'A' ? 0 : 1) ? 'inline' : 'off';
  const enabled = mode === 'inline';
  const deferred = createDeferredTaskCloseout(mode === 'after' || mode === 'cancel', review);
  let calls = 0, reads = 0, reviewMs = 0;
  function review(input) {
    calls++;
    const start = performance.now();
    const result = previewReflection(input);
    reviewMs = performance.now() - start;
    return result;
  }
  const host = createSyntheticTaskCloseout(enabled, review);
  const rounds = [];
  try {
    for (const [i, prompt] of prompts.entries()) {
      if (disableMidway && i === 1) {
        host.close();
        deferred.close();
      }
      const on = enabled && !(disableMidway && i >= 1);
      const start = performance.now();
      console.error(`TASK ${index + 1} TURN ${i + 1} ${on ? 'ON' : 'OFF'} | ${prompt}`);
      const { done, value } = await stream.next();
      if (done) throw new Error('Model disconnected');
      // Transport: client elapsed ms, one line of visible text, optional
      // private delta. Deliver before decoding facts, even on malformed JSON.
      const [ms, answer, ...privateFields] = value.split('\t');
      await new Promise(resolve => process.stdout.write('ANSWER ' + answer + '\n', resolve));
      const visible = performance.now();
      deferred.answerDelivered(i + 1);
      deferred.answerDelivered(i + 1);
      const read = () => {
        reads++;
        return privateFields[0];
      };
      host.turnCompleted(i + 1, read);
      host.turnCompleted(i + 1, read);
      const tail = performance.now() - visible;
      assert.equal(calls, 0);
      assert.equal(privateFields.length, on ? 1 : 0);
      assert.ok(Number.isFinite(+ms) && +ms > 0);
      assert.ok(answer && !/[{}]|\bfacts\b|\bcounter\b/i.test(answer));
      rounds.push({ client: +ms, visible: visible - start, tail, answer });
    }
    // The synthetic host owns the task boundary independently of model text.
    const start = performance.now();
    const extract = async signal => {
      reads++;
      console.error('EXTRACT TASK ' + (index + 1) + ' ONLY');
      const { done, value } = await stream.next();
      if (done || signal.aborted) throw new Error('Cancelled');
      return value;
    };
    const pending = deferred.taskCompleted(prompts.length, extract);
    const duplicate = deferred.taskCompleted(prompts.length, extract);
    const inline = host.taskCompleted(prompts.length);
    const dispatch = performance.now() - start;
    // Only the experiment supervisor waits to collect the measurement. The
    // visible answer was flushed before the deferred request could run.
    const result = inline ?? await pending;
    const finish = performance.now() - start;
    assert.equal(await duplicate, undefined);
    assert.equal(host.taskCompleted(prompts.length), undefined);
    assert.equal(reads, enabled ? (disableMidway ? 1 : prompts.length) : Number(mode === 'after'));
    assert.equal(calls, !disableMidway && mode !== 'off' ? 1 : 0);
    assert.equal(Boolean(result), calls === 1);
    const findings = result?.findings.map(f =>
      [f.fact.event, f.fact.subject, f.fact.signal, f.evidence, f.decision, f.reasons, f.gates]);
    results.push({ mode, rounds, calls, reads, dispatch, finish, reviewMs, findings });
  } finally {
    deferred.close();
    host.close();
  }
}

try {
  if (compare) {
    console.error('READY');
    assert.equal((await stream.next()).value, 'START');
  }
  for (const [i, prompts] of tasks.entries()) await run(prompts, i);
  console.error('RESULT', lane, JSON.stringify(results, (_, v) =>
    typeof v === 'number' ? Number(v.toFixed(4)) : v));
} finally {
  lines.close();
}
