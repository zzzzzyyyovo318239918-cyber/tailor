import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { buildReport, formatReportMarkdown } from '../dist/report.js';

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-self-review-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.AGY_CONFIG_DIR;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

test('candidate --source-kind self-review creates pending candidate with desensitized rework basis and preserves source.kind on confirm', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  const created = t.run([
    'candidate',
    'Verify build output before declaring completion.',
    '--category',
    'workflow',
    '--source-kind',
    'self-review',
    '--agent',
    'antigravity',
    '--basis',
    'Reworked twice after skipping build check on a refactor.',
  ]);
  assert.equal(created.exitCode, 0, created.stderr);
  assert.match(created.stdout, /Candidate c-0001/);

  const shownCand = JSON.parse(t.run(['show', 'c-0001', '--json']).stdout);
  assert.equal(shownCand.source.kind, 'self-review');
  assert.equal(shownCand.source.agent, 'antigravity');
  assert.equal(shownCand.source.quote, 'Reworked twice after skipping build check on a refactor.');

  // Cannot bypass confirmation via `tailor add --source-kind self-review`
  const addSelfReview = t.run([
    'add',
    'Bypass rule.',
    '--source-kind',
    'self-review',
    '--source-agent',
    'antigravity',
    '--source-quote',
    'Rework summary.',
  ]);
  assert.equal(addSelfReview.exitCode, 1);

  // Confirm promotes to active rule while preserving self-review provenance and passing doctor
  assert.equal(t.run(['confirm', 'c-0001']).exitCode, 0);
  const shownRule = JSON.parse(t.run(['show', 'r-0001', '--json']).stdout);
  assert.equal(shownRule.state, 'active');
  assert.equal(shownRule.source.kind, 'self-review');
  assert.equal(shownRule.source.agent, 'antigravity');

  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);
  const doc = JSON.parse(t.run(['doctor', '--json']).stdout);
  assert.equal(doc.ok, true, JSON.stringify(doc.findings));
});

test('self-review candidate and correction reject secrets, credentials, and raw verbatim quote labels', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Run tests before handoff.', '--category', 'workflow']).exitCode, 0); // r-0001

  const forbiddenSamples = [
    'Failed with token ghp_1234567890abcdefghij1234567890abcd in header',
    'Leaked key sk-1234567890abcdefghij123456',
    'Used Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
    '原话：以后别再漏跑测试',
    'Verbatim: never skip tests again',
    'Connected via https://admin:s3cret@example.com/repo',
    '密码：my-secret-pass',
    '{"api_key": "secret123"}',
  ];

  for (const sample of forbiddenSamples) {
    const cand = t.run([
      'candidate',
      'Check tests first.',
      '--source-kind',
      'self-review',
      '--agent',
      'codex',
      '--quote',
      sample,
    ]);
    assert.equal(cand.exitCode, 1, `self-review candidate must reject quote: ${sample}`);

    const candInBody = t.run([
      'candidate',
      `Never leak ${sample}`,
      '--source-kind',
      'self-review',
      '--agent',
      'codex',
      '--basis',
      'Observed repeated secret exposure risk.',
    ]);
    assert.equal(candInBody.exitCode, 1, `self-review candidate must reject rule body: ${sample}`);

    const corr = t.run([
      'correction',
      sample,
      '--rule',
      'r-0001',
      '--agent',
      'codex',
      '--source',
      'self-review',
    ]);
    assert.equal(corr.exitCode, 1, `self-review correction must reject: ${sample}`);
  }

  // self-review correction requires --rule <id> (must target an existing active rule)
  const unlinkedGap = t.run([
    'correction',
    'Skipped prerequisite check during refactor.',
    '--agent',
    'dsh',
    '--source',
    'self-review',
  ]);
  assert.equal(unlinkedGap.exitCode, 1);
  assert.match(unlinkedGap.stderr, /--rule/i);
});

test('report Growth distinguishes user explicit corrections from AI self-review execution gaps', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Run tests before handoff.', '--category', 'workflow']).exitCode, 0); // r-0001

  // 1 explicit user new correction + 1 explicit user recurrence + 2 AI self-review execution gaps
  assert.equal(t.run(['correction', 'Use concise bullet points', '--agent', 'dsh']).exitCode, 0);
  assert.equal(t.run(['correction', 'You skipped tests again', '--rule', 'r-0001', '--agent', 'dsh']).exitCode, 0);
  assert.equal(
    t.run([
      'correction',
      'Skipped test run before editing summary in task A.',
      '--rule',
      'r-0001',
      '--agent',
      'antigravity',
      '--source',
      'self-review',
    ]).exitCode,
    0,
  );
  assert.equal(
    t.run([
      'correction',
      'Omitted verification step before task handoff in task B.',
      '--rule',
      'r-0001',
      '--agent',
      'codex',
      '--source',
      'self-review',
    ]).exitCode,
    0,
  );

  const report = buildReport({ home: t.home, days: 7, env: t.env, cwd: t.root });
  assert.equal(report.growth.corrections_total, 4);
  assert.equal(report.growth.recurrences, 3);
  assert.deepEqual(report.growth.by_source, {
    user_corrections: 2,
    user_recurrences: 1,
    self_review_gaps: 2,
  });
  assert.equal(report.growth.prune.high_recurrence, 1);

  const md = formatReportMarkdown(report);
  assert.match(md, /2 user correction\(s\) \(1 recurring\)/);
  assert.match(md, /2 AI self-review execution gap\(s\)/);
});
