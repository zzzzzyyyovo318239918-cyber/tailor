import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { createSyntheticCloseout } from '../../dist/closeout.js';
import { previewReflection } from '../../dist/reflection.js';

// Explicit integration run only. The real CLI emits events. The loopback provider
// supplies a deterministic, correction-free model response and discards all requests.
const facts = [{ event: 1, signal: 'rework', subject: 'prerequisite', state: 'omitted',
  scope: 'task', effect: 'internal', context: 'yes', capable: 'yes', authorized: 'yes',
  rule: 'none', counter: [] }];

function respond(req, res, reply) {
  req.resume();
  if (req.method !== 'POST' || req.url !== '/v1/responses') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const item = { id: 'msg_fixture', type: 'message', role: 'assistant', status: 'completed',
    content: [{ type: 'output_text', text: reply, annotations: [] }] };
  for (const frame of [
    { type: 'response.created', response: { id: 'resp_fixture', status: 'in_progress' } },
    { type: 'response.output_item.added', output_index: 0, item: { ...item, content: [], status: 'in_progress' } },
    { type: 'response.output_text.delta', output_index: 0, content_index: 0, item_id: item.id, delta: item.content[0].text },
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response: { id: 'resp_fixture', status: 'completed', output: [item] } },
  ]) res.write('event: ' + frame.type + '\ndata: ' + JSON.stringify(frame) + '\n\n');
  res.end();
}

async function run(t, enabled, sample) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-codex-fixture-'));
  const reply = sample?.reply ?? JSON.stringify({ facts });
  const server = http.createServer((req, res) => respond(req, res, reply));
  t.after(() => { server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/v1';
  const env = { HOME: cwd, USERPROFILE: cwd, CODEX_HOME: cwd, TEMP: cwd, TMP: cwd,
    APPDATA: cwd, LOCALAPPDATA: cwd, TAILOR_HOME: path.join(cwd, 'store'),
    HTTP_PROXY: 'http://127.0.0.1:1', HTTPS_PROXY: 'http://127.0.0.1:1', NO_PROXY: '127.0.0.1' };
  for (const key of ['PATH', 'SystemRoot', 'ComSpec', 'PATHEXT']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const child = spawn('codex', ['exec', '--json', '--ephemeral', '--ignore-user-config',
    '--skip-git-repo-check', '--sandbox', 'read-only', '--web-search', 'disabled',
    '-c', 'model_provider="fixture"', '-c', 'model_providers.fixture.name="Fixture"',
    '-c', 'model_providers.fixture.base_url="' + url + '"', '-c', 'model_providers.fixture.wire_api="responses"',
    '-c', 'model_providers.fixture.stream_max_retries=0', '-c', 'model_providers.fixture.request_max_retries=0',
    '-m', 'gpt-5', sample?.task ?? 'Synthetic build repeated after an omitted prerequisite. Return structured task facts.'],
    { cwd, env, windowsHide: true, timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(child, 'close');
  child.stderr.resume();
  let calls = 0;
  let reads = 0;
  const answers = [];
  const host = createSyntheticCloseout(enabled, input => {
    calls++;
    assert.deepEqual(input, sample?.model ?? { facts });
    return previewReflection(input);
  }, sample ? () => {
    reads++;
    assert.deepEqual(answers, [reply]);
    return JSON.stringify(sample.model);
  } : undefined);
  const types = [];
  const results = [];
  for await (const line of createInterface({ input: child.stdout })) {
    const event = JSON.parse(line);
    types.push(event.type);
    if (event.type === 'item.completed' && event.item?.type === 'agent_message') {
      answers.push(event.item.text);
    }
    const preview = host.receive(event);
    if (preview) results.push(preview);
    if (event.type === 'turn.completed') assert.equal(host.receive(event), undefined);
  }
  host.close();
  const [code] = await exited;
  t.diagnostic(types.join(' -> ') + ' / calls=' + calls);
  assert.equal(code, 0);
  assert.ok(types.includes('turn.completed'));
  assert.deepEqual(answers, [reply]);
  assert.equal(reads, enabled && sample ? 1 : 0);
  assert.equal(calls, enabled ? 1 : 0);
  assert.equal(results.length, calls);
  if (enabled && !sample) {
    assert.equal(results[0].findings[0].source, 'work-fact');
    assert.equal(results[0].findings[0].decision, 'preview');
  }
  assert.equal(fs.existsSync(env.TAILOR_HOME), false);
  return { answer: Buffer.from(answers[0]), findings: results[0]?.findings };
}

if (process.argv.includes('--extracted')) {
  // Only supply independently extracted synthetic envelopes. Never read a transcript.
  const models = JSON.parse(fs.readFileSync(0, 'utf8'));
  const cases = [
    ['Build after a missing generator step.', '补跑生成步骤后，构建通过。', 'prerequisite', 'preview'],
    ['Recheck after schema change.', '输入结构已更新，相关测试通过。', 'tests', 'abstain'],
    ['Report two deliverables.', '报告在 report.md，数据在 data.csv。', 'delivery', 'preview'],
    ['Deliver report.', '报告已交付。', null, null],
    ['Resume after disconnect.', '连接已恢复，先核对上次执行状态。', 'external', 'abstain'],
    ['User handled restricted diagnostic.', '诊断结果已收到。', 'diagnosis', 'abstain'],
  ];
  assert.equal(models.length, cases.length);
  for (const [index, [task, reply, subject, decision]] of cases.entries()) {
    test('independent model sample ' + (index + 1), async t => {
      const sample = { task, reply, model: models[index] };
      const [off, on] = await Promise.all([run(t, false, sample), run(t, true, sample)]);
      assert.deepEqual(on.answer, off.answer);
      assert.equal(on.findings.length, subject ? 1 : 0);
      if (subject) {
        const [finding] = on.findings;
        assert.equal(finding.source, 'work-fact');
        assert.equal(finding.fact.subject, subject);
        assert.equal(finding.decision, decision);
        if (decision === 'abstain') assert.equal(finding.improvement, null);
        if (subject === 'diagnosis') assert.ok(finding.gates.includes('authorized-no'));
      }
    });
  }
} else {
  test('Codex exec automatically previews once on synthetic completion including duplicate delivery', t => run(t, true));
  test('Codex exec completes with preview disabled', t => run(t, false));
}
