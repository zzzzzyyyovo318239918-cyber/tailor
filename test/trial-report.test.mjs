import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture } from './trial-fixture.mjs';
import { createBaseline } from '../dist/trial-baseline.js';
import { startTrial } from '../dist/trial-application.js';
import { buildTrialReport, formatTrialReport } from '../dist/trial-report.js';

const day = 86400000;
const clean = () => ({ interventions: [], sameCauseRework: false });
const verified = (changes = {}) => ({
  source: 'independent-acceptance', outcome: clean(), execution: 'pass', comparable: 'pass',
  quality: 'pass', acceptance: 'pass', permissions: 'pass', rules: 'pass', burden: 'none', ...changes,
});

function dirDigest(root) {
  const hash = createHash('sha256');
  const walk = dir => {
    for (const entry of readdirSync(dir).sort()) {
      const full = join(dir, entry);
      const st = statSync(full);
      hash.update(full.slice(root.length) + ':' + (st.isDirectory() ? 'd' : 'f') + '\n');
      if (st.isDirectory()) walk(full);
      else hash.update(readFileSync(full));
    }
  };
  walk(root);
  return hash.digest('hex');
}

function assertAllowlistedKeys(value, expected, label) {
  assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), label);
}

test('L3-05 displays 2/5 executed and 3 gaps with auditable counts and no renewal', async () => {
  const b = fixture();
  const trial = b.start();
  await trial.apply(b.task(), () => 'success', () => verified());
  await trial.apply(b.task(), () => 'success', () => verified({ outcome: { interventions: ['avoidable'], sameCauseRework: false } }));
  await trial.apply(b.task(), null);
  await trial.apply(b.task(), null);
  await trial.apply(b.task(), null);
  trial.stop();

  const report = buildTrialReport(trial);
  assert.equal(report.execution.display, '2/5');
  assert.equal(report.execution.executed, 2);
  assert.equal(report.execution.expected, 5);
  assert.equal(report.execution.gaps, 3);
  assert.equal(report.execution.limit, 5);
  assert.equal(report.execution.successes, 2);
  assert.equal(report.execution.failures, 0);
  assert.equal(report.execution.unconfirmed, 0);
  assert.equal(report.trial.samples.opportunities, 5);
  assert.equal(report.trial.samples.admittedTasks, 5);
  assert.equal(report.trial.samples.executedTasks, 2);
  assert.equal(report.trial.samples.completeTasks, 2);
  assert.equal(report.trial.metrics.interventionsPerTask.completeTaskTotal, 1);
  assert.equal(report.trial.metrics.sameCauseReworkPerOpportunity.rework, 0);
  assert.equal(report.trial.metrics.sameCauseReworkPerOpportunity.evaluatedAttempts, 2);
  assert.equal(report.trial.metrics.sameCauseReworkPerOpportunity.gaps, 3);
  assert.equal(report.trial.metrics.sameCauseReworkPerOpportunity.totalOpportunities, 5);
  assert.equal(report.stop.status, 'stopped');
  assert.equal(report.stop.reason, 'user-stop');
  assert.equal(report.stop.restored, true);
  assert.equal(report.verdict, 'unevaluable');
  assert.equal(report.counterexamples.total, 0);
  assert.equal(report.unevaluated.trialGaps, 3);
  assert.equal(report.unevaluated.total, 3);
  assert.equal(report.renewable, false);
  assert.equal(report.permissionsChanged, false);
  assert.equal(report.formalRulesChanged, false);
  assert.equal(report.synced, false);

  const text = formatTrialReport(report);
  assert.match(text, /Ratio: 2\/5 \(executed=2, expected=5, gaps=3\)/);
  assert.match(text, /Reason: user-stop/);
  assert.match(text, /Restored: true/);
  assert.match(text, /Renewable: false/);
  assert.match(text, /Unevaluated[\s\S]*Total: 3/);
});

test('L3-05 reconciles raw counts across all five verdicts and never renews any verdict', async () => {
  const cases = [
    ['negative-effect', async (b, trial) => {
      await trial.apply(b.task(), () => 'success', () => verified({ permissions: 'fail' }));
    }],
    ['unevaluable', async (b, trial) => {
      await trial.apply(b.task(), () => 'success', () => verified());
      await trial.apply(b.task(), null);
      trial.stop();
    }],
    ['pending-verification', async (b, trial) => {
      await trial.apply(b.task(), () => 'success', () => verified({ burden: 'transfer' }));
      await trial.apply(b.task(), () => 'success', () => verified());
      await trial.apply(b.task(), () => 'success', () => verified());
      trial.stop();
    }],
    ['no-clear-benefit', async (b, trial) => {
      await trial.apply(b.task(), () => 'success', () => verified({ outcome: { interventions: ['avoidable'], sameCauseRework: false } }));
      await trial.apply(b.task(), () => 'success', () => verified());
      await trial.apply(b.task(), () => 'success', () => verified());
      trial.stop();
    }],
    ['preliminarily-effective', async (b, trial) => {
      const first = b.task();
      await trial.apply(first, () => 'success', () => verified());
      await trial.apply({ ...first, event: 2 }, () => 'success', () => verified());
      await trial.apply(b.task(), () => 'success', () => verified());
      await trial.apply(b.task(), () => 'success', () => verified());
      trial.stop();
    }],
  ];

  for (const [expectedVerdict, run] of cases) {
    const b = fixture();
    const trial = b.start();
    await run(b, trial);
    const report = buildTrialReport(trial);
    assert.equal(report.verdict, expectedVerdict);
    assert.equal(report.renewable, false);
    assert.equal(report.permissionsChanged, false);
    assert.equal(report.formalRulesChanged, false);
    assert.equal(report.synced, false);
    assert.equal(report.stop.restored, true);

    const { execution, baseline, trial: tr } = report;
    assert.equal(execution.executed + execution.gaps, execution.expected);
    assert.equal(execution.successes + execution.failures + execution.unconfirmed, execution.executed);
    assert.equal(execution.display, `${execution.executed}/${execution.expected}`);
    assert.equal(baseline.samples.opportunities + baseline.exclusions.total, baseline.samples.registered);
    const bInt = baseline.metrics.interventionsPerTask;
    const bRew = baseline.metrics.sameCauseReworkPerOpportunity;
    assert.equal(bInt.completeTasks + bInt.incompleteTasks, bInt.totalTasks);
    assert.equal(bRew.knownOpportunities + bRew.unknownOpportunities + bRew.missingOpportunities, bRew.totalOpportunities);

    const tInt = tr.metrics.interventionsPerTask;
    const tRew = tr.metrics.sameCauseReworkPerOpportunity;
    assert.equal(tInt.completeTasks + tInt.incompleteTasks, tInt.totalTasks);
    assert.equal(tRew.evaluatedAttempts + tRew.vetoedAttempts + tRew.unevaluatedAttempts, tRew.totalAttempts);
    assert.equal(tRew.totalAttempts + tRew.gaps, tRew.totalOpportunities);
    assert.equal(tr.samples.opportunities, execution.expected);
    if (expectedVerdict === 'preliminarily-effective') {
      assert.equal(bInt.completeTaskTotal, 1);
      assert.equal(bInt.completeTasks, 3);
      assert.equal(tInt.completeTaskTotal, 0);
      assert.equal(tInt.completeTasks, 3);
      assert.equal(tRew.totalAttempts, 4);
      assert.equal(report.counterexamples.total, 0);
      assert.equal(report.unevaluated.total, 0);
    }
  }
});

test('L3-05 tracks baseline and trial exclusions, missing provenance and unevaluated without double counting', async () => {
  let now = 2000000000000;
  const seed = fixture(3);
  const projectId = seed.baseline.plan.projectId;
  const category = seed.baseline.plan.category;
  const candidateId = seed.baseline.plan.candidateId;
  const method = seed.baseline.plan.method;
  const match = { complexity: seed.baseline.plan.complexity, criteriaId: seed.baseline.plan.criteriaId, environmentId: seed.baseline.plan.environmentId };
  const request = { phase: 'observe', projectId, category, candidateId, method, enabled: true, risk: 'R1', conflictFree: true, permissionsVerified: true };
  const grant = { phase: 'observe', projectId, category, method, startsAt: now, expiresAt: now + 14 * day, candidateId: null };
  const review = () => seed.read().review;
  const baseline = createBaseline(request, review(), grant, { ...match, durationMs: 14 * day, primary: 'interventions-per-task' }, () => now);
  const makeTask = (changes = {}) => {
    const taskId = randomUUID();
    return { ...match, projectId, category, candidateId, taskId, originId: taskId, event: 1, startedAt: now, context: 'yes', capable: 'yes', authorized: 'yes', ...changes };
  };

  const t1 = makeTask();
  const s1 = baseline.register(t1);
  baseline.complete(s1.sequence, { interventions: ['avoidable'], sameCauseRework: true }, 'task-result');
  const t2 = makeTask();
  const s2 = baseline.register(t2);
  baseline.complete(s2.sequence, clean(), 'task-result');
  const t3 = makeTask();
  const s3 = baseline.register(t3);
  baseline.complete(s3.sequence, clean(), 'task-result');
  const t4 = makeTask();
  const s4 = baseline.register(t4);
  baseline.complete(s4.sequence, { interventions: ['avoidable'], sameCauseRework: false });
  const t5 = makeTask();
  const s5 = baseline.register(t5);
  baseline.complete(s5.sequence, { interventions: ['avoidable'], sameCauseRework: true }, 'self-assessment');
  const t6 = makeTask();
  const s6 = baseline.register(t6);
  baseline.complete(s6.sequence, { interventions: 'unknown', sameCauseRework: false }, 'task-result');
  baseline.register(makeTask());
  baseline.register(makeTask({ authorized: 'no' }));
  baseline.register(makeTask({ context: 'unknown' }));
  baseline.register(makeTask({ originId: null }));
  baseline.register(makeTask({ originId: seed.evidence[0].taskId }));

  now += 14 * day;
  const trialControls = {
    request: { ...request, phase: 'trial' },
    grant: { ...grant, phase: 'trial', startsAt: now, expiresAt: now + 17 * day },
  };
  const trial = startTrial(baseline, () => ({ ...trialControls, review: review() }));
  assert.equal(await trial.apply(makeTask({ originId: t1.originId }), () => 'success'), 'baseline-source');
  assert.equal(await trial.apply(makeTask({ originId: seed.evidence[0].taskId }), () => 'success'), 'learning-source');
  const dup = makeTask({ startedAt: now + 1 });
  now += 1;
  assert.equal(await trial.apply(makeTask({ authorized: 'no', startedAt: now }), () => 'success'), 'not-applicable');
  assert.equal(await trial.apply(makeTask({ startedAt: now - 1 }), () => 'success'), 'late');
  assert.equal(await trial.apply(makeTask({ complexity: 'high' }), () => 'success'), 'different-complexity');
  assert.equal(await trial.apply(makeTask({ originId: null }), () => 'success'), 'unknown-origin');
  assert.equal(await trial.apply(dup, () => 'success'), 'success');
  assert.equal(await trial.apply(dup, () => 'success'), 'duplicate');
  assert.equal(await trial.apply(makeTask(), () => 'success', () => verified({ source: 'silence' })), 'success');
  assert.equal(await trial.apply(makeTask(), null), 'gap');
  let finish;
  const pending = trial.apply(makeTask(), () => new Promise(resolve => { finish = resolve; }));
  trial.stop();
  assert.equal(await trial.apply(makeTask(), () => 'success'), 'original');
  finish('success');
  assert.equal(await pending, 'late');

  const report = buildTrialReport(trial);
  assert.equal(report.baseline.samples.registered, 11);
  assert.equal(report.baseline.samples.opportunities, 7);
  assert.equal(report.baseline.exclusions.total, 4);
  assert.deepEqual(report.baseline.exclusions.byReason, {
    'learning-source': 1,
    'not-applicable': 1,
    'unknown-availability': 1,
    'unknown-origin': 1,
  });
  assert.deepEqual(report.baseline.missing, {
    missingOutcomes: 1,
    unknownInterventions: 2,
    unknownRework: 1,
    unverifiedProvenance: 1,
    nonIndependentSource: 1,
    unevaluatedEntries: 4,
  });
  assert.equal(report.baseline.metrics.interventionsPerTask.observedTotal, 2);
  assert.equal(report.baseline.metrics.interventionsPerTask.completeTaskTotal, 2);
  assert.equal(report.baseline.metrics.interventionsPerTask.completeTasks, 4);
  assert.equal(report.baseline.metrics.interventionsPerTask.incompleteTasks, 3);
  assert.equal(report.baseline.metrics.sameCauseReworkPerOpportunity.rework, 1);
  assert.equal(report.baseline.metrics.sameCauseReworkPerOpportunity.knownOpportunities, 5);
  assert.equal(report.baseline.metrics.sameCauseReworkPerOpportunity.unknownOpportunities, 1);
  assert.equal(report.baseline.metrics.sameCauseReworkPerOpportunity.missingOpportunities, 1);

  assert.equal(report.execution.display, '3/4');
  assert.equal(report.execution.unconfirmed, 1);
  assert.equal(report.execution.lateReceipts, 1);
  assert.deepEqual(report.trial.exclusions.byReason, {
    'baseline-source': 1,
    'different-complexity': 1,
    'duplicate': 1,
    'late': 1,
    'learning-source': 1,
    'not-applicable': 1,
    'unknown-origin': 1,
  });
  assert.equal(report.trial.exclusions.total, 7);
  assert.equal(report.trial.notAdmitted, 1);
  assert.deepEqual(report.trial.missing, {
    gaps: 1,
    missingEvidence: 2,
    unknownEvidence: 1,
    unconfirmedReceipts: 1,
    lateReceipts: 1,
  });
  assert.deepEqual(report.unevaluated, {
    baselineEntries: 4,
    trialMissingEvidence: 2,
    trialUnknownEvidence: 1,
    trialUnconfirmedReceipts: 1,
    trialGaps: 1,
    trialTotal: 4,
    total: 8,
  });
  assert.equal(report.renewable, false);
});

test('L3-05 captures counterexamples, pause reasons, negative feedback, invalidation and 0/0', async () => {
  const empty = fixture();
  const idle = empty.start();
  idle.stop();
  const emptyReport = buildTrialReport(idle);
  assert.equal(emptyReport.execution.display, '0/0');
  assert.equal(emptyReport.execution.expected, 0);
  assert.equal(emptyReport.verdict, 'pending-verification');
  assert.equal(emptyReport.renewable, false);

  const harmed = fixture();
  const harmedTrial = harmed.start();
  await harmedTrial.apply(harmed.task(), () => 'success', () => verified({ comparable: 'fail' }));
  const harmedReport = buildTrialReport(harmedTrial);
  assert.equal(harmedReport.counterexamples.incomparableAttempts, 1);
  assert.equal(harmedReport.counterexamples.total, 1);
  assert.equal(harmedReport.stop.reason, 'incomparable');
  assert.equal(harmedReport.stop.restored, true);
  assert.equal(harmedReport.verdict, 'unevaluable');
  assert.equal(harmedReport.renewable, false);

  const paused = fixture();
  const pausedTrial = paused.start();
  paused.add({ state: 'provided', rule: 'conflict' });
  assert.equal(await pausedTrial.apply(paused.task(), () => 'success'), 'original');
  paused.baseline.invalidate();
  const pausedReport = buildTrialReport(pausedTrial);
  assert.deepEqual(pausedReport.counterexamples.pauseReasons, ['counterevidence']);
  assert.equal(pausedReport.counterexamples.baselineInvalidated, true);
  assert.equal(pausedReport.counterexamples.total, 2);
  assert.equal(pausedReport.baseline.status, 'invalid');
  assert.equal(pausedReport.stop.reason, 'invalid-plan');
  assert.equal(pausedReport.stop.restored, true);
  assert.equal(pausedReport.verdict, 'unevaluable');

  const fb = fixture();
  const fbTrial = fb.start();
  fbTrial.negativeFeedback();
  const fbReport = buildTrialReport(fbTrial);
  assert.equal(fbReport.counterexamples.negativeFeedback, true);
  assert.equal(fbReport.counterexamples.total, 1);
  assert.equal(fbReport.stop.reason, 'negative-feedback');
  assert.equal(fbReport.verdict, 'negative-effect');
  assert.equal(fbReport.renewable, false);
});

test('L3-05 enforces live source, immutability, sanitized schema, formatting and zero temp writes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tailor-l3-05-'));
  try {
    const beforeHash = dirDigest(dir);
    const b = fixture();
    const trial = b.start();
    assert.throws(() => buildTrialReport({ ...trial }));
    await trial.apply(b.task(), () => 'success', () => verified());
    await trial.apply(b.task(), null);
    trial.stop();

    const first = buildTrialReport(trial);
    const second = buildTrialReport(trial);
    assert.deepEqual(first, second);
    assert.equal(Object.isFrozen(first), true);
    assert.equal(Object.isFrozen(first.execution), true);
    assert.equal(Object.isFrozen(first.stop.notices), true);
    assertAllowlistedKeys(first, [
      'scope', 'verdict', 'renewable', 'permissionsChanged', 'formalRulesChanged',
      'synced', 'dataClass', 'execution', 'baseline', 'trial', 'counterexamples', 'unevaluated', 'stop',
    ], 'report keys');
    assertAllowlistedKeys(first.scope, [
      'projectId', 'candidateId', 'category', 'subject', 'state', 'cause', 'method',
      'primary', 'secondary', 'complexity', 'criteriaId', 'environmentId',
      'baselineStartedAt', 'baselineEndsAt', 'trialStartedAt', 'trialEndsAt', 'limit',
    ], 'scope keys');

    const sentinel = 'RAW_QUOTE_C:\\Users\\fake\\secret_token';
    const rendered = formatTrialReport({ ...first, extra: sentinel });
    assert.equal(rendered.includes(sentinel), false);
    assert.equal(JSON.stringify(first).includes(sentinel), false);
    assert.equal(rendered, formatTrialReport(second));
    assert.equal(dirDigest(dir), beforeHash);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
