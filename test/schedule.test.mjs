import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { previewSchedule } from '../dist/schedule.js';
import { createDispatcher } from '../dist/dispatch.js';

const thread = '11111111-1111-4111-8111-111111111111';
const task = 'Review "input" & keep $HOME\n--flag 中文';

function fixture() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-schedule-'));
  const env = { HOME: cwd, USERPROFILE: cwd, TAILOR_HOME: path.join(cwd, 'store') };
  const run = (...args) => runCli(['schedule', ...args], { cwd, env });
  return { cwd, run, input: { task, cwd } };
}

function mock(overrides = {}) {
  const calls = [];
  const defaults = {
    startThread: { status: 'created', threadId: thread },
    startTurn: { status: 'started', turnId: 'first' },
    queue: { status: 'queued' },
  };
  const client = {};
  for (const method of Object.keys(defaults)) {
    client[method] = async (args) => {
      calls.push([method, args]);
      return overrides[method] ? overrides[method](args) : defaults[method];
    };
  }
  return { ...createDispatcher(client), calls };
}

test('four explainable levels across languages, repeated signals do not accumulate', () => {
  const { cwd } = fixture();
  for (const [task, level] of [
    ['修正一个错别字', 'low'], ['Fix a typo', 'low'],
    ['为翻译工具实现测试', 'medium'], ['Add an export button', 'medium'],
    ['分析死锁根因并检查并发', 'high'], ['Refactor the parser', 'high'],
    ['跨模块重构并改名', 'xhigh'], ['Plan a production migration', 'xhigh'],
  ]) {
    const plan = previewSchedule({ task, cwd });
    assert.equal(plan.main.recommended, level, task);
    assert.equal(plan.mainEffort, level);
    assert.equal(plan.main.source, 'auto');
    assert.ok(plan.main.reasons.length);
    assert.equal(plan.child, null);
    assert.equal(plan.message, task);
  }
});

test('CLI preview works without init, resolves cwd and preserves separate manual preferences', () => {
  const { cwd, run } = fixture();
  const dir = 'project with spaces';
  fs.mkdirSync(path.join(cwd, dir));
  const result = run('跨模块重构', '--project', './' + dir, '--effort=medium',
    '--child', '检查拼写', '--child-effort', 'high', '--json');
  assert.equal(result.exitCode, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.mode, 'preview');
  assert.deepEqual(plan.target, { kind: 'new', cwd: path.join(cwd, dir) });
  assert.equal(plan.main.recommended, 'xhigh');
  assert.equal(plan.main.source, 'manual');
  assert.equal(plan.mainEffort, 'medium');
  assert.equal(plan.child.recommended, 'low');
  assert.equal(plan.child.selected, 'high');
  assert.equal(plan.child.source, 'manual');
  assert.match(plan.message, /fork_turns=none, reasoning_effort=high/);
  assert.match(plan.message, /检查拼写$/);
  assert.deepEqual(fs.readdirSync(cwd, { recursive: true }), [dir]);
});

test('existing thread preview explains text-only delivery and does not touch the store', () => {
  const { cwd, run } = fixture();
  const args = [task, '--thread', thread, '--effort', 'xhigh'];
  const text = run(...args);
  assert.equal(text.exitCode, 0);
  assert.match(text.stdout, /Preview only.*Nothing sent/);
  assert.match(text.stdout, /xhigh \(manual\)/);
  assert.match(text.stdout, /Main effort unchanged/);
  const plan = JSON.parse(run(...args, '--json').stdout);
  assert.deepEqual(plan.target, { kind: 'queue', threadId: thread });
  assert.equal(plan.mainEffort, 'unchanged');
  assert.equal(plan.message, task);
  assert.deepEqual(fs.readdirSync(cwd), []);
});

test('bad targets, efforts, empty tasks, ambiguous flags and send flags fail closed', () => {
  const { cwd, run } = fixture();
  fs.writeFileSync(path.join(cwd, 'file'), '');
  for (const args of [
    [], [' '], [task, 'extra'], [task, '--effort', 'max'], [task, '--child-effort', 'high'],
    [task, '--child', ' '], [task, '--child', 'audit', '--child-effort=invalid'],
    [task, '--child', '--json'], [task, '--thread', thread, '--project', '.'],
    [task, '--thread', thread, '--thread', thread], [task, '--project='],
    [task, '--project', 'missing'], [task, '--project', 'file'], [task, '--send'],
    [task, '--thread='], [task, '--thread', thread + '\n'], [task, '--thread', 'latest'],
    [task, '--thread', '00000000-0000-0000-0000-000000000000'],
  ]) {
    const result = run(...args);
    assert.equal(result.exitCode, 1, JSON.stringify(args));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /error/);
  }
  assert.deepEqual(fs.readdirSync(cwd), ['file']);
});

test('one new thread and one first turn, even for concurrent submissions and late repeats', async () => {
  const { input, cwd } = fixture();
  const { submit, calls } = mock();
  const request = { ...input, effort: 'low' };
  const first = submit('create', request);
  assert.equal(submit('create', { ...request }), first);
  assert.throws(() => submit('create', { ...request, task: 'different' }), /different plan/);
  const receipt = await first;
  assert.deepEqual(receipt, {
    operationId: 'create', threadId: thread, stage: 'turn', turnId: 'first', status: 'started',
  });
  assert.equal(await submit('create', request), receipt);
  assert.deepEqual(calls, [
    ['startThread', { cwd }],
    ['startTurn', { threadId: thread, effort: 'low', input: [{ type: 'text', text: task }] }],
  ]);
});

test('queue only receives text, explicit child request is advisory, correlated observations advance state', async () => {
  const { input } = fixture();
  const request = { ...input, thread, effort: 'medium', child: 'Check for deadlocks' };
  const { submit, observe, calls } = mock();
  const plan = previewSchedule(request);
  assert.equal(plan.child.selected, 'high');
  const queued = await submit('resume', request);
  assert.equal(queued.status, 'queued');
  assert.equal(await submit('resume', request), queued);
  assert.deepEqual(calls, [['queue', { threadId: thread, message: plan.message }]]);
  const event = { operationId: 'resume', threadId: thread, turnId: 'second', status: 'started' };
  assert.throws(() => observe({ ...event, operationId: 'other' }), /Unknown/);
  assert.equal(await observe({ ...event, threadId: 'other' }), queued);
  assert.equal(await observe({ ...event, turnId: '' }), queued);
  assert.equal((await observe(event)).status, 'started');
  assert.equal((await observe({ ...event, turnId: 'other', status: 'failed' })).status, 'started');
  const completed = await observe({ ...event, status: 'completed' });
  assert.equal(completed.status, 'completed');
  assert.equal(await observe(event), completed);
  assert.equal(await submit('resume', request), completed);
  assert.equal(calls.length, 1);
});

test('invalid targets never invoke the client, rejected starts never fall back', async () => {
  const { input } = fixture();
  const { submit, calls } = mock({ startThread: () => ({ status: 'failed' }) });
  assert.throws(() => submit('', input), /operation ID/);
  assert.throws(() => submit('id', { ...input, thread: 'latest' }), /UUID/);
  assert.throws(() => submit('id', { ...input, project: 'missing' }), /directory/);
  assert.equal(calls.length, 0);
  const failed = await submit('id', input);
  assert.equal(failed.status, 'failed');
  assert.equal(await submit('id', input), failed);
  assert.equal(calls.length, 1);
});

test('malformed acknowledgements and transport exceptions are unknown, no implicit retries', async () => {
  const { input } = fixture();
  const timeout = () => { throw new Error('timeout'); };
  for (const [method, reply, expected] of [
    ['startThread', () => ({ status: 'created', threadId: 'bad' }), 'unknown'],
    ['startThread', timeout, 'unknown'],
    ['startTurn', () => ({ status: 'started' }), 'unknown'],
    ['startTurn', timeout, 'unknown'],
    ['startTurn', () => ({ status: 'failed' }), 'failed'],
    ['queue', () => ({ status: 'completed' }), 'unknown'],
    ['queue', timeout, 'unknown'],
    ['queue', () => ({ status: 'failed' }), 'failed'],
  ]) {
    const { submit, calls } = mock({ [method]: reply });
    const request = method === 'queue' ? { ...input, thread } : input;
    const receipt = await submit('once', request);
    assert.equal(receipt.status, expected);
    assert.equal(receipt.threadId, method === 'startThread' ? undefined : thread);
    assert.equal(await submit('once', request), receipt);
    assert.deepEqual(calls.map(([name]) => name), method === 'startTurn' ? ['startThread', method] : [method]);
  }
});

test('a late correlated failure resolves uncertainty and stays terminal', async () => {
  const { input } = fixture();
  const { submit, observe, calls } = mock({ queue: () => null });
  const request = { ...input, thread };
  assert.equal((await submit('late', request)).status, 'unknown');
  const event = { operationId: 'late', threadId: thread, turnId: 'turn', status: 'failed' };
  assert.equal((await observe(event)).status, 'failed');
  assert.equal((await observe({ ...event, status: 'completed' })).status, 'failed');
  assert.equal((await submit('late', request)).status, 'failed');
  assert.equal(calls.length, 1);
});
