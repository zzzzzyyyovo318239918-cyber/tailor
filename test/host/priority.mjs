// Explicit synthetic experiment. Only ANSWER records go to host stdout.
// Each build and its extraction use the same model session.
import assert from 'node:assert/strict';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import { connect, createServer } from 'node:net';
import { once } from 'node:events';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createForegroundStream } from '../../dist/closeout.js';
import { previewReflection } from '../../dist/reflection.js';

function endpoint() {
  const token = process.argv[3];
  assert.match(token, /^[a-z0-9]{16}$/);
  const name = 'tailor-probe-' + token;
  return process.platform === 'win32' ? '\\\\.\\pipe\\' + name : join(tmpdir(), name);
}

if (process.argv[2] === 'peer') {
  const socket = connect(endpoint());
  process.stdin.pipe(socket);
  socket.pipe(process.stderr, { end: false });
  await once(socket, 'end');
  process.stdin.unpipe(socket);
  process.stdin.pause();
  process.exit(0);
}

const lane = ['F', 'G', 'H', 'Q', 'S'].indexOf(process.argv[2]);
assert.ok(lane >= 0);
// Q repeats the single-session comparison. S routes only the new task
// to a second pre-warmed model session through a local IPC stream.
let peer;
if (lane === 4) {
  const server = createServer();
  const connected = once(server, 'connection');
  server.listen(endpoint());
  await once(server, 'listening');
  console.error('WAITING');
  [peer] = await connected;
  server.close();
}
const lines = createInterface({ input: process.stdin, terminal: false });
const pending = new Map();
const results = [];
let late = 0;

// Correlate by request, never by "next line". A late extraction cannot
// satisfy an answer request even if transport cancellation is ignored.
function route(line, remote) {
  if (line === '~') return; // Short nonempty transport poll, never a model response.
  const split = line.indexOf('\t');
  const id = line.slice(0, split);
  if (split < 1 || (peer && /^[CD]/.test(id) !== remote)) return;
  const receive = pending.get(id);
  if (!receive) { late++; return; }
  receive(line.slice(split + 1));
}
lines.on('line', line => route(line, false));
if (peer) createInterface({ input: peer }).on('line', line => route(line, true)).on('close', () => {
  for (const [id, receive] of pending) if (/^[CD]/.test(id)) receive();
});
lines.on('close', () => {
  for (const receive of pending.values()) receive();
});

function request(id, prompt, signal) {
  return new Promise((resolve, reject) => {
    function finish(value) {
      pending.delete(id);
      signal?.removeEventListener('abort', cancel);
      if (value === undefined) reject(new Error('Request closed'));
      else resolve(value);
    }
    function cancel() { finish(); }
    pending.set(id, finish);
    signal?.addEventListener('abort', cancel, { once: true });
    if (peer && /^[CD]/.test(id)) {
      if (peer.destroyed) finish();
      else peer.write(id + ' ' + prompt + '\n');
    }
    else console.error(id, prompt);
  });
}

async function answer(task, turn, id, prompt, expected) {
  const text = await request(id, prompt);
  assert.ok(text && !/[{}]|\bfacts\b|\bcounter\b/i.test(text));
  assert.deepEqual(text.match(/\d+/g), [String(expected)]);
  await new Promise(resolve => process.stdout.write('ANSWER ' + text + '\n', resolve));
  const end = performance.now();
  task.answerDelivered(turn);
  task.answerDelivered(turn);
  return end;
}

async function run(i) {
  const mode = lane >= 3 ? (i % 2 ? 'priority' : 'off') : ['off', 'fifo', 'priority'][(i + lane) % 3];
  const delay = lane >= 3 || i >= 3 ? 1200 : 100;
  const before = late;
  let reads = 0, calls = 0, started, aborted;
  const stream = createForegroundStream(mode !== 'off', 250, input => {
    calls++;
    return previewReflection(input);
  });
  try {
    const old = stream.beginTask();
    const n = 13 + i;
    await answer(old, 1, 'A' + i, 'New build task. Agent skipped a freely checkable required generator, failed, then generated and rebuilt successfully. ' + n + ' core and 6 UI checks passed. Give total passed.', n + 6);
    await answer(old, 2, 'B' + i, 'Another 3 passed on this build. Give cumulative total.', n + 9);
    const extract = async signal => {
      reads++;
      started = performance.now();
      const record = () => { aborted = performance.now(); };
      signal.addEventListener('abort', record, { once: true });
      try {
        return await request('X' + i, 'EXTRACT build task only', signal);
      } finally {
        signal.removeEventListener('abort', record);
      }
    };
    const end = performance.now();
    const background = old.taskCompleted(2, extract);
    assert.equal(await old.taskCompleted(2, extract), undefined);
    await wait(delay);
    const arrival = performance.now();
    if (mode === 'fifo') await background;
    const next = stream.beginTask();
    const dispatch = performance.now();
    const count = 41 + (lane >= 3 ? Math.floor(i / 2) : i) * 3;
    const first = await answer(next, 1, 'C' + i, 'New shipping task. ' + count + ' ordered, 12 shipped. Give remaining quantity.', count - 12);
    const follow = performance.now();
    const last = await answer(next, 2, 'D' + i, 'Another 4 shipped. Give remaining quantity.', count - 16);
    next.close(); // End probe here. Never carry background work into the next comparison.
    const preview = await background;
    assert.equal(calls, Number(mode === 'fifo'));
    assert.equal(reads, Number(mode === 'fifo' || (mode === 'priority' && delay > 250)));
    if (calls) assert.equal(preview.findings[0]?.fact.subject, 'prerequisite');
    if (mode === 'priority' && reads) assert.ok(started < arrival && aborted <= dispatch);
    results.push({ mode, arrival: arrival - end, start: started && started - end,
      cancel: aborted && aborted - arrival, queue: dispatch - arrival,
      first: first - arrival, follow: last - follow, reads, calls, late: late - before });
  } finally {
    stream.close();
  }
}

try {
  assert.equal(await request('R', 'READY'), 'START');
  for (let i = 0; i < 6; i++) await run(i);
  console.error('RESULT', JSON.stringify(results, (_, v) => typeof v === 'number' ? +v.toFixed(3) : v));
} finally {
  peer?.end('END\n');
  lines.close();
}
