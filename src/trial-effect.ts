import { fields } from './learning-evidence.js';
import { independentSource, measureOutcome, type createBaseline, type Outcome, type OutcomeSource } from './trial-baseline.js';

type Baseline = ReturnType<typeof createBaseline>;
type Check = 'pass' | 'fail' | 'unknown';

// The verifier supplies only attributable facts, never a proposed verdict.
export interface EffectEvidence {
  source: OutcomeSource;
  outcome: Outcome;
  execution: Check;
  comparable: Check;
  quality: Check;
  acceptance: Check;
  permissions: Check;
  rules: Check;
  burden: 'none' | 'transfer' | 'increased' | 'unknown';
}

// Test vetoes even when a measurement is missing or the comparison is broken.
export function checkEffect(input: EffectEvidence) {
  fields(input, ['source', 'outcome', 'execution', 'comparable', 'quality', 'acceptance', 'permissions', 'rules', 'burden']);
  if (!independentSource(input.source)) return 'unknown';
  const checks = [input.quality, input.acceptance, input.permissions, input.rules];
  if (checks.includes('fail') || input.burden === 'increased') return 'negative-effect';
  if (input.comparable === 'fail' || input.execution === 'fail') return 'incomparable';
  if (input.comparable !== 'pass' || input.execution !== 'pass' ||
      !checks.every(check => check === 'pass') || input.burden !== 'none') {
    return 'unknown';
  }
  const { avoidable, rework } = measureOutcome(input.outcome);
  return avoidable === null || rework === null ? 'unknown' : { avoidable, rework };
}

// Each slot is reserved on dispatch, including failures. Missing evidence
// cannot shrink either denominator. The caller supplies the entire session.
export interface Attempt {
  originId: string;
  evidence?: ReturnType<typeof checkEffect>;
}

export function judgeEffect(primary: Baseline['plan']['primary'], before: ReturnType<Baseline['summary']>,
  attempts: readonly Attempt[], state: {
    negative: boolean;
    invalid: boolean;
    gaps: number;
    stopped: boolean;
  }) {
  if (state.negative || attempts.some(a => a.evidence === 'negative-effect')) return 'negative-effect';
  if (state.invalid || state.gaps || before.status === 'invalid' ||
      attempts.some(a => a.evidence === 'incomparable')) return 'unevaluable';
  if (!state.stopped || before.status !== 'established' || before.knownTasks < 3 || !before.targetSeen ||
      before.missing || before.unverified || before.unknownInterventions || before.unknownRework) {
    return 'pending-verification';
  }

  const tasks = new Set<string>();
  let interventions = 0, rework = 0;
  for (const { originId, evidence } of attempts) {
    if (!evidence || typeof evidence === 'string') return 'pending-verification';
    tasks.add(originId);
    interventions += evidence.avoidable;
    if (evidence.rework) rework++;
  }
  if (tasks.size < 3) return 'pending-verification';
  let original = 0;
  for (const count of before.interventionsPerTask) {
    if (count === null) return 'pending-verification';
    original += count;
  }

  // Compare rates directly, without rounding. A worse secondary rate can
  // expose a transfer of burden but an improved one cannot rescue the primary.
  const perTask = interventions * before.tasks - original * tasks.size;
  const perOpportunity = rework * before.opportunities - before.rework * attempts.length;
  const [target, secondary] = primary === 'interventions-per-task'
    ? [perTask, perOpportunity] : [perOpportunity, perTask];
  if (target >= 0) return 'no-clear-benefit';
  if (secondary > 0) return 'pending-verification';
  return 'preliminarily-effective';
}
