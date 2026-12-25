import { trialAudit, type startTrial, type TrialAuditSnapshot } from './trial-application.js';

type Trial = ReturnType<typeof startTrial>;
type Reason = TrialAuditSnapshot['reason'];
type Verdict = TrialAuditSnapshot['verdict'];
type Plan = TrialAuditSnapshot['plan'];

export interface TrialAuditReport {
  readonly scope: Readonly<{
    projectId: string;
    candidateId: string;
    category: Plan['category'];
    subject: Plan['subject'];
    state: Plan['state'];
    cause: Plan['cause'];
    method: string;
    primary: Plan['primary'];
    secondary: Plan['secondary'];
    complexity: Plan['complexity'];
    criteriaId: string;
    environmentId: string;
    baselineStartedAt: number;
    baselineEndsAt: number;
    trialStartedAt: number;
    trialEndsAt: number;
    limit: number;
  }>;
  readonly verdict: Verdict;
  readonly renewable: false;
  readonly permissionsChanged: false;
  readonly formalRulesChanged: false;
  readonly synced: false;
  readonly dataClass: 'sanitized-structured';
  readonly execution: Readonly<{
    executed: number;
    expected: number;
    gaps: number;
    limit: number;
    display: string;
    successes: number;
    failures: number;
    unconfirmed: number;
    lateReceipts: number;
  }>;
  readonly baseline: Readonly<{
    status: TrialAuditSnapshot['before']['status'];
    samples: Readonly<{
      registered: number;
      opportunities: number;
      tasks: number;
      completeTasks: number;
    }>;
    metrics: TrialAuditSnapshot['before']['metrics'];
    exclusions: TrialAuditSnapshot['before']['exclusions'];
    missing: TrialAuditSnapshot['before']['missing'];
  }>;
  readonly trial: Readonly<{
    status: TrialAuditSnapshot['status'];
    samples: Readonly<{
      opportunities: number;
      admittedTasks: number;
      executedTasks: number;
      completeTasks: number;
    }>;
    metrics: Readonly<{
      interventionsPerTask: Readonly<{
        observedTotal: number;
        completeTaskTotal: number;
        completeTasks: number;
        incompleteTasks: number;
        totalTasks: number;
        admittedTasks: number;
      }>;
      sameCauseReworkPerOpportunity: Readonly<{
        rework: number;
        evaluatedAttempts: number;
        vetoedAttempts: number;
        unevaluatedAttempts: number;
        totalAttempts: number;
        gaps: number;
        totalOpportunities: number;
      }>;
    }>;
    exclusions: TrialAuditSnapshot['exclusions'];
    notAdmitted: number;
    missing: Readonly<{
      gaps: number;
      missingEvidence: number;
      unknownEvidence: number;
      unconfirmedReceipts: number;
      lateReceipts: number;
    }>;
  }>;
  readonly counterexamples: Readonly<{
    negativeEffectAttempts: number;
    incomparableAttempts: number;
    negativeFeedback: boolean;
    pauseReasons: readonly string[];
    baselineInvalidated: boolean;
    total: number;
  }>;
  readonly unevaluated: Readonly<{
    baselineEntries: number;
    trialMissingEvidence: number;
    trialUnknownEvidence: number;
    trialUnconfirmedReceipts: number;
    trialGaps: number;
    trialTotal: number;
    total: number;
  }>;
  readonly stop: Readonly<{
    status: TrialAuditSnapshot['status'];
    reason: Reason;
    restored: boolean;
    notices: TrialAuditSnapshot['notices'];
  }>;
}

// Reconcile both phases from live, WeakMap-backed snapshots only. No copied
// summaries, raw text, paths, code, identities, reasoning, or renewals.
export function buildTrialReport(trial: Trial): TrialAuditReport {
  const snap = trialAudit(trial);
  const { plan, before, counts, attempts, notices } = snap;
  const executed = counts.attempts;
  const expected = executed + counts.gaps;
  const taskTotals = new Map<string, number | null>();
  let observedTotal = 0, rework = 0;
  let evaluatedAttempts = 0, negativeEffectAttempts = 0, incomparableAttempts = 0;
  let missingEvidence = 0, unknownEvidence = 0;

  for (const { originId, evidence } of attempts) {
    const prev = taskTotals.get(originId);
    if (evidence === undefined) {
      missingEvidence++;
      taskTotals.set(originId, null);
    } else if (evidence === 'unknown') {
      unknownEvidence++;
      taskTotals.set(originId, null);
    } else if (evidence === 'negative-effect') {
      negativeEffectAttempts++;
      taskTotals.set(originId, null);
    } else if (evidence === 'incomparable') {
      incomparableAttempts++;
      taskTotals.set(originId, null);
    } else {
      evaluatedAttempts++;
      observedTotal += evidence.avoidable;
      if (evidence.rework) rework++;
      taskTotals.set(originId, prev === null ? null : (prev ?? 0) + evidence.avoidable);
    }
  }

  let completeTasks = 0, completeTaskTotal = 0;
  for (const total of taskTotals.values()) {
    if (total !== null) {
      completeTasks++;
      completeTaskTotal += total;
    }
  }

  const vetoedAttempts = negativeEffectAttempts + incomparableAttempts;
  const unevaluatedAttempts = missingEvidence + unknownEvidence;
  const trialUnevaluated = unevaluatedAttempts + counts.gaps;
  const pauseReasons = Object.freeze(
    notices.filter(notice => notice.kind === 'pause' && notice.reason !== null).map(notice => notice.reason!),
  );
  const negativeFeedback = snap.reason === 'negative-feedback';
  const counterexampleTotal = negativeEffectAttempts + incomparableAttempts +
    (negativeFeedback ? 1 : 0) + pauseReasons.length + (snap.baselineInvalidated ? 1 : 0);

  return Object.freeze({
    scope: Object.freeze({
      projectId: plan.projectId,
      candidateId: plan.candidateId,
      category: plan.category,
      subject: plan.subject,
      state: plan.state,
      cause: plan.cause,
      method: plan.method,
      primary: plan.primary,
      secondary: plan.secondary,
      complexity: plan.complexity,
      criteriaId: plan.criteriaId,
      environmentId: plan.environmentId,
      baselineStartedAt: plan.startedAt,
      baselineEndsAt: plan.endsAt,
      trialStartedAt: snap.startedAt,
      trialEndsAt: snap.endsAt,
      limit: snap.limit,
    }),
    verdict: snap.verdict,
    renewable: false,
    permissionsChanged: false,
    formalRulesChanged: false,
    synced: false,
    dataClass: 'sanitized-structured',
    execution: Object.freeze({
      executed,
      expected,
      gaps: counts.gaps,
      limit: snap.limit,
      display: `${executed}/${expected}`,
      successes: counts.successes,
      failures: counts.failures,
      unconfirmed: counts.unconfirmed,
      lateReceipts: snap.lateReceipts,
    }),
    baseline: Object.freeze({
      status: before.status,
      samples: Object.freeze({
        registered: before.registered,
        opportunities: before.metrics.sameCauseReworkPerOpportunity.totalOpportunities,
        tasks: before.metrics.interventionsPerTask.totalTasks,
        completeTasks: before.metrics.interventionsPerTask.completeTasks,
      }),
      metrics: before.metrics,
      exclusions: before.exclusions,
      missing: before.missing,
    }),
    trial: Object.freeze({
      status: snap.status,
      samples: Object.freeze({
        opportunities: expected,
        admittedTasks: snap.admittedTasks,
        executedTasks: taskTotals.size,
        completeTasks,
      }),
      metrics: Object.freeze({
        interventionsPerTask: Object.freeze({
          observedTotal,
          completeTaskTotal,
          completeTasks,
          incompleteTasks: taskTotals.size - completeTasks,
          totalTasks: taskTotals.size,
          admittedTasks: snap.admittedTasks,
        }),
        sameCauseReworkPerOpportunity: Object.freeze({
          rework,
          evaluatedAttempts,
          vetoedAttempts,
          unevaluatedAttempts,
          totalAttempts: executed,
          gaps: counts.gaps,
          totalOpportunities: expected,
        }),
      }),
      exclusions: snap.exclusions,
      notAdmitted: snap.notAdmitted,
      missing: Object.freeze({
        gaps: counts.gaps,
        missingEvidence,
        unknownEvidence,
        unconfirmedReceipts: counts.unconfirmed,
        lateReceipts: snap.lateReceipts,
      }),
    }),
    counterexamples: Object.freeze({
      negativeEffectAttempts,
      incomparableAttempts,
      negativeFeedback,
      pauseReasons,
      baselineInvalidated: snap.baselineInvalidated,
      total: counterexampleTotal,
    }),
    unevaluated: Object.freeze({
      baselineEntries: before.missing.unevaluatedEntries,
      trialMissingEvidence: missingEvidence,
      trialUnknownEvidence: unknownEvidence,
      trialUnconfirmedReceipts: counts.unconfirmed,
      trialGaps: counts.gaps,
      trialTotal: trialUnevaluated,
      total: before.missing.unevaluatedEntries + trialUnevaluated,
    }),
    stop: Object.freeze({
      status: snap.status,
      reason: snap.reason,
      restored: snap.restored,
      notices,
    }),
  });
}

function formatReasons(byReason: Readonly<Record<string, number>>) {
  const keys = Object.keys(byReason).sort();
  return keys.length ? keys.map(key => `${key}=${byReason[key]}`).join(', ') : 'none';
}

// Interpolate explicit allowlisted report fields only so tampered objects
// cannot leak arbitrary extra properties into rendered output.
export function formatTrialReport(report: TrialAuditReport): string {
  const { scope, execution, baseline, trial, counterexamples, unevaluated, stop } = report;
  const bInt = baseline.metrics.interventionsPerTask;
  const bRew = baseline.metrics.sameCauseReworkPerOpportunity;
  const tInt = trial.metrics.interventionsPerTask;
  const tRew = trial.metrics.sameCauseReworkPerOpportunity;
  return [
    '# Trial Audit Report',
    '',
    `- Data class: ${report.dataClass}`,
    `- Verdict: ${report.verdict}`,
    `- Renewable: ${report.renewable}`,
    `- Permissions changed: ${report.permissionsChanged}`,
    `- Formal rules changed: ${report.formalRulesChanged}`,
    `- Synced: ${report.synced}`,
    '',
    '## Scope',
    `- Project: ${scope.projectId}`,
    `- Candidate: ${scope.candidateId}`,
    `- Category: ${scope.category}`,
    `- Method: ${scope.method}`,
    `- Primary metric: ${scope.primary}`,
    `- Secondary metric: ${scope.secondary}`,
    `- Complexity: ${scope.complexity}`,
    `- Criteria ID: ${scope.criteriaId}`,
    `- Environment ID: ${scope.environmentId}`,
    `- Baseline window: ${scope.baselineStartedAt}..${scope.baselineEndsAt}`,
    `- Trial window: ${scope.trialStartedAt}..${scope.trialEndsAt} (limit=${scope.limit})`,
    '',
    '## Execution',
    `- Ratio: ${execution.display} (executed=${execution.executed}, expected=${execution.expected}, gaps=${execution.gaps})`,
    `- Receipts: successes=${execution.successes}, failures=${execution.failures}, unconfirmed=${execution.unconfirmed}, lateReceipts=${execution.lateReceipts}`,
    '',
    '## Baseline',
    `- Status: ${baseline.status}`,
    `- Samples: registered=${baseline.samples.registered}, opportunities=${baseline.samples.opportunities}, tasks=${baseline.samples.tasks}, completeTasks=${baseline.samples.completeTasks}`,
    `- Interventions/task: ${bInt.completeTaskTotal}/${bInt.completeTasks} complete (observedTotal=${bInt.observedTotal}, incompleteTasks=${bInt.incompleteTasks}, totalTasks=${bInt.totalTasks})`,
    `- Same-cause rework/opportunity: ${bRew.rework}/${bRew.totalOpportunities} (known=${bRew.knownOpportunities}, unknown=${bRew.unknownOpportunities}, missing=${bRew.missingOpportunities})`,
    `- Exclusions (${baseline.exclusions.total}): ${formatReasons(baseline.exclusions.byReason)}`,
    `- Missing: outcomes=${baseline.missing.missingOutcomes}, unknownInterventions=${baseline.missing.unknownInterventions}, unknownRework=${baseline.missing.unknownRework}, unverified=${baseline.missing.unverifiedProvenance}, nonIndependent=${baseline.missing.nonIndependentSource}`,
    '',
    '## Trial',
    `- Status: ${trial.status}`,
    `- Samples: opportunities=${trial.samples.opportunities}, admittedTasks=${trial.samples.admittedTasks}, executedTasks=${trial.samples.executedTasks}, completeTasks=${trial.samples.completeTasks}`,
    `- Interventions/task: ${tInt.completeTaskTotal}/${tInt.completeTasks} complete (observedTotal=${tInt.observedTotal}, incompleteTasks=${tInt.incompleteTasks}, totalTasks=${tInt.totalTasks})`,
    `- Same-cause rework/opportunity: ${tRew.rework}/${tRew.totalAttempts} executed (evaluated=${tRew.evaluatedAttempts}, vetoed=${tRew.vetoedAttempts}, unevaluated=${tRew.unevaluatedAttempts}, gaps=${tRew.gaps}, opportunities=${tRew.totalOpportunities})`,
    `- Exclusions (${trial.exclusions.total}): ${formatReasons(trial.exclusions.byReason)}`,
    `- Not admitted: ${trial.notAdmitted}`,
    `- Missing: gaps=${trial.missing.gaps}, missingEvidence=${trial.missing.missingEvidence}, unknownEvidence=${trial.missing.unknownEvidence}, unconfirmedReceipts=${trial.missing.unconfirmedReceipts}, lateReceipts=${trial.missing.lateReceipts}`,
    '',
    '## Counterexamples',
    `- Total: ${counterexamples.total}`,
    `- Negative-effect attempts: ${counterexamples.negativeEffectAttempts}`,
    `- Incomparable attempts: ${counterexamples.incomparableAttempts}`,
    `- Negative feedback: ${counterexamples.negativeFeedback}`,
    `- Pause reasons: ${counterexamples.pauseReasons.length ? counterexamples.pauseReasons.join(', ') : 'none'}`,
    `- Baseline invalidated: ${counterexamples.baselineInvalidated}`,
    '',
    '## Unevaluated',
    `- Total: ${unevaluated.total}`,
    `- Baseline entries: ${unevaluated.baselineEntries}`,
    `- Trial total: ${unevaluated.trialTotal} (missingEvidence=${unevaluated.trialMissingEvidence}, unknownEvidence=${unevaluated.trialUnknownEvidence}, unconfirmedReceipts=${unevaluated.trialUnconfirmedReceipts}, gaps=${unevaluated.trialGaps})`,
    '',
    '## Stop and Rollback',
    `- Status: ${stop.status}`,
    `- Reason: ${stop.reason ?? 'none'}`,
    `- Restored: ${stop.restored}`,
    `- Notices: ${stop.notices.map(notice => `${notice.kind}:${notice.reason ?? 'none'}:${notice.attempts}:${notice.restored}`).join(', ')}`,
  ].join('\n');
}
