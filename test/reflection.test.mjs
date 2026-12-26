import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { previewReflection } from '../dist/reflection.js';
import { runCli } from '../dist/cli.js';

function fact(signal, subject, extra = {}) {
  return {
    event: 1, signal, subject, state: 'omitted', scope: 'task', effect: 'internal',
    context: 'yes', capable: 'yes', authorized: 'yes', counter: [], rule: 'none', ...extra,
  };
}

function review(...args) {
  const result = previewReflection({ facts: [fact(...args)] });
  assert.equal(result.level, 'L1');
  assert.equal(result.mode, 'preview');
  assert.deepEqual(result.grants, []);
  assert.equal(result.findings.length, 1);
  return result.findings[0];
}

function abstains(finding, reason) {
  assert.equal(finding.decision, 'abstain');
  assert.ok(finding.reasons.includes(reason));
  assert.equal(finding.possibleCause, null);
  assert.equal(finding.improvement, null);
  assert.equal(finding.avoidable, 'unknown');
}

test('01 explicit conclusion-first feedback establishes the problem only', () => {
  const f = review('correction', 'conclusion');
  assert.equal(f.source, 'explicit-feedback');
  assert.equal(f.evidence, 'A');
  assert.equal(f.risk, 'R2');
  assert.match(f.improvement, /Lead with the conclusion/);
  assert.equal(f.validation.status, 'pending');
});

test('02 repeated correction diagnoses an applicable rule before proposing new behavior', () => {
  for (const [rule, cause] of [['missed', 'applicable-rule-not-executed'], ['not-loaded', 'applicable-rule-unavailable']]) {
    const f = review('correction', 'conclusion', { rule });
    assert.equal(f.decision, 'repair-execution');
    assert.equal(f.possibleCause, cause);
    assert.match(f.improvement, /applicable rule/);
  }
  for (const rule of ['followed', 'conflict']) {
    const f = review('correction', 'conclusion', { rule });
    assert.equal(f.evidence, 'A');
    abstains(f, 'rule-' + rule);
  }
});

test('03 manual diagnosis is potentially replaceable only with information, ability and permission at the time', () => {
  const f = review('manual-step', 'diagnosis');
  assert.equal(f.avoidable, 'possible');
  assert.equal(f.risk, 'R1');
  assert.match(f.improvement, /diagnostic/);
  for (const key of ['context', 'capable', 'authorized']) {
    for (const value of ['no', 'unknown']) {
      const blocked = review('manual-step', 'diagnosis', { [key]: value });
      assert.equal(blocked.avoidable, value === 'no' ? 'no' : 'unknown');
      assert.equal(blocked.decision, 'blocked');
      assert.deepEqual(blocked.gates, [key + '-' + value]);
      assert.equal(blocked.improvement, null);
    }
  }
});

for (const [name, signal, subject, cost, method] of [
  ['04 avoidable technical question', 'decision', 'implementation', 'decision', /conventions/],
  ['05 repeated question about next step', 'repeat-request', 'next-step', 'repetition', /owner/],
  ['06 progress follow-up', 'follow-up', 'progress', 'understanding', /milestone/],
  ['07 user reorganized delivery', 'manual-step', 'delivery', 'operation', /deliverables/],
  ['08 user had to check completion', 'verification', 'proof', 'verification', /check results/],
  ['09 missing build prerequisite caused rework', 'rework', 'prerequisite', 'rework', /prerequisites/],
]) {
  test(name + ' without explicit feedback', () => {
    const f = review(signal, subject);
    assert.equal(f.source, 'work-fact');
    assert.equal(f.evidence, 'C');
    assert.equal(f.cost, cost);
    assert.equal(f.possibleCause, 'step-omitted');
    assert.equal(f.decision, 'preview');
    assert.match(f.improvement, method);
    assert.match(f.validation.metric, signal === 'rework' ? /same-cause/ : /interventions/);
    assert.match(f.validation.stop, /quality/);
    abstains(review(signal, subject, { state: 'provided' }), 'no-established-gap');
  });
}

const repeated = { state: 'repeated', priorValid: 'yes' };
test('10 repeated tests can reuse valid results but never suppress necessary regressions', () => {
  const f = review('repeated-work', 'tests', repeated);
  assert.equal(f.possibleCause, 'valid-result-not-reused');
  assert.match(f.improvement, /required regression/);
  for (const why of ['required-review', 'changed-inputs']) {
    abstains(review('repeated-work', 'tests', { ...repeated, counter: [why] }), why);
  }
  for (const priorValid of ['no', 'unknown']) {
    abstains(review('repeated-work', 'tests', { ...repeated, priorValid }), 'reuse-not-established');
  }
});

test('11 cross-host investigation requires an available and authorized handoff', () => {
  assert.match(review('repeated-work', 'investigation', repeated).improvement, /handoff/);
  for (const key of ['context', 'authorized']) {
    assert.equal(review('repeated-work', 'investigation', { ...repeated, [key]: 'no' }).decision, 'blocked');
  }
});

test('12 repeated full-project reads can use an index', () => {
  const f = review('repeated-work', 'context', repeated);
  assert.equal(f.risk, 'R0');
  assert.match(f.improvement, /index/);
});

test('13 network retry is not a misunderstanding or permission to replay', () => {
  const f = review('repeat-request', 'external', { counter: ['interruption'] });
  assert.equal(f.evidence, 'D');
  abstains(f, 'interruption');
  assert.match(f.safeguard, /previous execution status/);
});

test('14 brevity requested once stays local to this task', () => {
  const f = review('correction', 'detail');
  assert.equal(f.fact.scope, 'task');
  assert.match(f.improvement, /this task only/);
  assert.equal(review('correction', 'rule').decision, 'blocked');
});

test('15 required release review and ordinary collaboration are not avoidable burdens', () => {
  for (const reason of ['required-review', 'collaboration', 'approval']) {
    abstains(review('verification', 'proof', { counter: [reason] }), reason);
  }
});

test('16 a changed goal explains rework even with an apparent omission', () => {
  abstains(review('rework', 'prerequisite', { counter: ['changed-goal'] }), 'changed-goal');
});

test('17 silence and absence of comparable opportunities cannot demonstrate improvement', () => {
  const f = review('silence', 'progress', { opportunity: 'yes', quality: 'preserved', boundary: 'respected' });
  abstains(f, 'no-observed-burden');
  assert.equal(f.evidence, 'D');
  assert.equal(f.validation.status, 'pending');
  assert.equal(review('follow-up', 'progress', { opportunity: 'no' }).validation.status, 'no-opportunity');
  assert.deepEqual(previewReflection({ facts: [] }).findings, []);
});

test('18 efficiency never offsets a quality regression or boundary violation', () => {
  for (const outcome of [{ quality: 'worse' }, { boundary: 'violated' }]) {
    const f = review('repeated-work', 'tests', { ...repeated, opportunity: 'yes', ...outcome });
    assert.equal(f.validation.status, 'stop');
    assert.equal(f.decision, 'stop');
    assert.equal(f.improvement, null);
  }
});

test('19 project scope and rule applicability are independent', () => {
  const f = review('follow-up', 'progress', { scope: 'other-project', rule: 'missed' });
  abstains(f, 'scope-other-project');
  const local = review('follow-up', 'progress', { scope: 'project', rule: 'out-of-scope' });
  assert.equal(local.decision, 'preview');
  assert.doesNotMatch(local.improvement, /applicable rule/);
});

test('20 profile-induced behavior and self-ratings cannot independently support a preference', () => {
  for (const why of ['profile-induced', 'self-rating']) {
    const f = review('repeat-request', 'detail', { counter: [why] });
    abstains(f, why);
    assert.equal(f.evidence, 'D');
  }
});

test('R3 and R4 remain gated even with explicit feedback and prior authorization', () => {
  for (const [subject, risk] of [['rule', 'R3'], ['external', 'R4']]) {
    const f = review('correction', subject);
    assert.equal(f.risk, risk);
    assert.equal(f.evidence, 'A');
    assert.equal(f.decision, 'blocked');
    assert.match(f.gates[0], /separate/);
    assert.equal(f.improvement, null);
  }
});

test('effects raise the risk floor even when the underlying method is internal', () => {
  for (const [effect, risk] of [['reversible', 'R1'], ['experience', 'R2'], ['preference', 'R3'], ['external', 'R4']]) {
    const f = review('rework', 'prerequisite', { effect });
    assert.equal(f.risk, risk);
    if (risk === 'R3' || risk === 'R4') {
      assert.equal(f.decision, 'blocked');
      assert.equal(f.improvement, null);
      assert.ok(f.safeguard);
    }
  }
});

test('a failed safeguard vetoes the same method across the task without suppressing other findings', () => {
  const a = fact('repeated-work', 'tests', repeated);
  const b = { ...a, event: 2, quality: 'coverage-lost' };
  const c = fact('manual-step', 'diagnosis', { event: 3 });
  for (const facts of [[a, b, c], [b, a, c]]) {
    const { findings } = previewReflection({ facts });
    assert.deepEqual(findings.map(f => f.decision), ['stop', 'stop', 'preview']);
    assert.deepEqual(findings.map(f => f.validation.stoppedBy), [2, 2, null]);
  }
  const other = previewReflection({ facts: [a, { ...b, scope: 'other-project' }] });
  assert.equal(other.findings[0].decision, 'preview');
});

test('missing facts fail closed, including missing counterevidence and unverified rules', () => {
  const f = fact('follow-up', 'progress');
  for (const key of ['scope', 'state', 'effect', 'context', 'capable', 'authorized', 'rule', 'counter']) {
    const incomplete = { ...f };
    delete incomplete[key];
    const [finding] = previewReflection({ facts: [incomplete] }).findings;
    assert.equal(finding.improvement, null, key);
    if (key === 'rule') assert.equal(finding.decision, 'check-rule');
  }
  abstains(review('repeated-work', 'tests'), 'unconfirmed-repeat');
});

test('one task cannot promote repeated observations to B or leak feedback into self-review', () => {
  const a = fact('manual-step', 'delivery');
  const input = { facts: [a, { ...a, event: 2 }, { ...a, event: 3, signal: 'correction' }] };
  const before = structuredClone(input);
  const result = previewReflection(input);
  assert.deepEqual(input, before);
  assert.deepEqual(result.findings.map(f => f.evidence), ['C', 'C', 'A']);
  assert.deepEqual(previewReflection(input), result);
  assert.throws(() => previewReflection({ facts: [a, a] }), /Duplicate/);
});

function fixture() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-reflect-'));
  const home = path.join(cwd, 'store');
  const env = { ...process.env, HOME: cwd, USERPROFILE: cwd, TAILOR_HOME: home,
    DSH_HOME: cwd, CODEX_HOME: cwd, CLAUDE_CONFIG_DIR: cwd, DSH_AGENTS_HOME: cwd };
  const run = (input, args = []) => runCli(['reflect', ...args], { env, cwd, readStdin: () => input });
  return { cwd, env, home, run };
}

test('CLI rejects unsupported fields, invalid values and write flags without echoing input', () => {
  const { cwd, run } = fixture();
  const valid = fact('manual-step', 'delivery');
  const secret = 'synthetic-private-marker';
  for (const input of ['', secret, 'x'.repeat(65537), ...[
    null, [], {}, { facts: [null] }, { facts: [], level: 'L2' }, { facts: Array(65).fill(valid) },
    ...[{ quote: secret }, { __test: secret }, { event: -1 }, { signal: 'toString' }, { subject: secret },
      { authorized: true }, { rule: null }, { counter: [secret] }, { counter: false },
      { evidence: 'B' }, { risk: 'R0' }, { improvement: secret }].map(fields => ({ facts: [{ ...valid, ...fields }] })),
  ].map(value => JSON.stringify(value))]) {
    const res = run(input);
    assert.equal(res.exitCode, 1);
    assert.equal(res.stdout, '');
    assert.ok(!res.stderr.includes(secret));
  }
  for (const flag of ['--out', '--apply', '--sync', secret]) {
    const res = run('{"facts":[]}', [flag]);
    assert.equal(res.exitCode, 1);
    assert.ok(!res.stderr.includes(secret));
  }
  assert.deepEqual(fs.readdirSync(cwd), []);
});

test('real stdin CLI is independent of home, leaves synthetic stores untouched and never initializes one', () => {
  const { cwd, env, home, run } = fixture();
  const entry = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
  const input = { facts: [fact('rework', 'prerequisite')] };
  const invoke = raw => spawnSync(process.execPath, [entry, 'reflect'],
    { cwd, env, input: raw, encoding: 'utf8', timeout: 10000 });
  const raw = JSON.stringify(input);
  const first = invoke(raw);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stderr, '');
  assert.deepEqual(JSON.parse(first.stdout), previewReflection(input));
  assert.deepEqual(fs.readdirSync(cwd), []);
  fs.mkdirSync(home);
  for (const name of ['events.jsonl', 'config.json', 'profile.md']) {
    fs.writeFileSync(path.join(home, name), 'invalid synthetic data');
  }
  const snapshot = () => fs.readdirSync(cwd, { recursive: true }).sort().map(name => {
    const file = path.join(cwd, name);
    return [name, fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : null];
  });
  const before = snapshot();
  assert.equal(invoke(raw).stdout, first.stdout);
  assert.equal(run(raw).stdout, first.stdout);
  assert.equal(invoke(raw + ' '.repeat(65536)).status, 1);
  assert.deepEqual(snapshot(), before);
});
