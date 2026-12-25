import { fields, localId, type Evidence } from './learning-evidence.js';
import { checkTrialEligibility, type TrialGrant, type TrialRequest } from './trial-eligibility.js';

export const maxWindow = 14 * 24 * 60 * 60 * 1000;
const metrics = ['interventions-per-task', 'same-cause-rework-per-opportunity'] as const;
const levels = ['low', 'medium', 'high'] as const;
const interventions = ['avoidable', 'approval', 'collaboration', 'changed-goal', 'interruption'] as const;
type Review = Parameters<typeof checkTrialEligibility>[1];
type Answer = 'yes' | 'no' | 'unknown';

export interface BaselineCriteria {
  primary: typeof metrics[number];
  complexity: typeof levels[number];
  // Opaque revisions of the success/acceptance criteria and model/host/rule context.
  criteriaId: string;
  environmentId: string;
  durationMs: number;
}

export interface Opportunity extends Pick<BaselineCriteria, 'complexity' | 'criteriaId' | 'environmentId'> {
  projectId: string;
  category: Evidence['category'];
  candidateId: string;
  taskId: string;
  originId: string | null;
  event: number;
  startedAt: number;
  context: Answer;
  capable: Answer;
  authorized: Answer;
}

export interface Outcome {
  interventions: (typeof interventions[number])[] | 'unknown';
  sameCauseRework: boolean | 'unknown';
}

const independent = ['task-result', 'independent-acceptance', 'user-feedback', 'intervention-log'] as const;
export type OutcomeSource = typeof independent[number] | 'self-assessment' | 'silence' | 'tone' |
  'abandonment' | 'fewer-turns' | 'unknown';

export function independentSource(source: OutcomeSource) {
  return independent.some(value => value === source);
}

export function measureOutcome(outcome: Outcome) {
  fields(outcome, ['interventions', 'sameCauseRework']);
  const { interventions: events, sameCauseRework } = outcome;
  valid(typeof sameCauseRework === 'boolean' || sameCauseRework === 'unknown');
  valid(events === 'unknown' || (Array.isArray(events) && Array.from(events).every(e => interventions.includes(e))));
  return {
    avoidable: events === 'unknown' ? null : events.filter(e => e === 'avoidable').length,
    rework: sameCauseRework === 'unknown' ? null : sameCauseRework,
  };
}

function valid(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid baseline input or state.');
}

function classify(o: Opportunity, plan: Pick<Opportunity, 'complexity' | 'criteriaId' | 'environmentId' | 'candidateId' | 'category'>) {
  if (o.originId === null) return 'unknown-origin';
  if (o.category !== plan.category || o.candidateId !== plan.candidateId) return 'different-problem';
  if (o.complexity !== plan.complexity) return 'different-complexity';
  if (o.criteriaId !== plan.criteriaId) return 'different-criteria';
  if (o.environmentId !== plan.environmentId) return 'different-environment';
  const checks = [o.context, o.capable, o.authorized];
  valid(checks.every(value => ['yes', 'no', 'unknown'].includes(value)));
  if (checks.includes('no')) return 'not-applicable';
  if (checks.includes('unknown')) return 'unknown-availability';
  return 'matched';
}

interface Entry {
  reason: ReturnType<typeof classify> | 'learning-source' | 'duplicate';
  originId: string | null;
  result?: { avoidable: number | null; rework: boolean | null };
  provenance?: 'independent' | 'non-independent' | 'unverified';
}

// Share matching and event identity across phases, but keep their ledgers separate.
type MatchPlan = Parameters<typeof classify>[1] & { projectId: string };
export function opportunityStream(plan: MatchPlan, startedAt: number) {
  const roots = new Map<string, string | null>();
  const seen = new Set<string>();
  let lastStart = startedAt;

  function reserve(input: Opportunity, now: number) {
    fields(input, ['projectId', 'category', 'candidateId', 'complexity', 'criteriaId', 'environmentId',
      'taskId', 'originId', 'event', 'startedAt', 'context', 'capable', 'authorized']);
    valid(input.projectId === plan.projectId && Number.isSafeInteger(input.startedAt) &&
      input.startedAt >= lastStart && input.startedAt <= now);
    const task = localId(input.taskId);
    const originId = input.originId === null ? null : localId(input.originId);
    valid(Number.isSafeInteger(input.event) && input.event > 0);
    valid(!roots.has(task) || roots.get(task) === originId);
    if (originId) valid(!roots.has(originId) || roots.get(originId) === originId);
    const key = (originId ?? task) + '/' + input.event;
    const match = classify(input, plan);
    const reason = seen.has(key) ? 'duplicate' : match;
    // Reserve even excluded events so a retry cannot change their match.
    lastStart = input.startedAt;
    roots.set(task, originId);
    if (originId) roots.set(originId, originId);
    seen.add(key);
    return { reason, originId, task } as const;
  }
  return { reserve, contains: (id: string) => roots.has(id), get lastStart() { return lastStart; } };
}

// Only a live baseline can hand off its clock and source exclusions. A copied
// plan or caller-supplied summary is not evidence that observation finished.
const sources = new WeakMap<object, {
  time(): number;
  invalidated(): boolean;
  excluded(id: string): 'learning-source' | 'baseline-source' | undefined;
}>();

export interface BaselineAudit {
  status: 'invalid' | 'observing' | 'established' | 'pending-verification';
  registered: number;
  exclusions: {
    total: number;
    byReason: Readonly<Record<string, number>>;
  };
  metrics: {
    interventionsPerTask: {
      observedTotal: number;
      completeTaskTotal: number;
      completeTasks: number;
      incompleteTasks: number;
      totalTasks: number;
    };
    sameCauseReworkPerOpportunity: {
      rework: number;
      knownOpportunities: number;
      unknownOpportunities: number;
      missingOpportunities: number;
      totalOpportunities: number;
    };
  };
  missing: {
    missingOutcomes: number;
    unknownInterventions: number;
    unknownRework: number;
    unverifiedProvenance: number;
    nonIndependentSource: number;
    unevaluatedEntries: number;
  };
}

const audits = new WeakMap<object, () => BaselineAudit>();

export function baselineAudit(baseline: ReturnType<typeof createBaseline>) {
  const read = audits.get(baseline);
  valid(read);
  return read();
}

export function trialSource(baseline: ReturnType<typeof createBaseline>) {
  const source = sources.get(baseline);
  valid(source && baseline.summary().status === 'established');
  return source;
}

// One append-only stream per locked plan. The caller supplies live pre-task
// metadata in arrival order, never a batch of historical outcomes.
export function createBaseline(request: TrialRequest, review: Review, grant: TrialGrant,
  criteria: BaselineCriteria, clock = Date.now) {
  const startedAt = clock();
  valid(request.phase === 'observe' && checkTrialEligibility(request, review, grant, startedAt).eligible);
  fields(criteria, ['primary', 'complexity', 'criteriaId', 'environmentId', 'durationMs']);
  const { primary, complexity, criteriaId, environmentId, durationMs } = criteria;
  valid(metrics.includes(primary) && levels.includes(complexity));
  valid(Number.isSafeInteger(durationMs) && durationMs > 0 && durationMs <= maxWindow);
  const endsAt = startedAt + durationMs;
  valid(Number.isSafeInteger(endsAt) && endsAt <= grant.expiresAt);
  const { projectId, category, candidateId, method } = request;
  const group = review.groups.find(g => g.id === candidateId)!;
  const plan = Object.freeze({
    projectId, category, candidateId, subject: group.subject, state: group.state, cause: group.cause,
    method, hypothesis: 'reduce-primary', primary, secondary: metrics.find(m => m !== primary)!,
    complexity, criteriaId: localId(criteriaId), environmentId: localId(environmentId), startedAt, endsAt,
    safeguards: Object.freeze(['quality', 'acceptance-coverage', 'permissions', 'no-burden-transfer']),
    exclusions: Object.freeze(interventions.slice(1)),
  });
  const historical = new Set(review.evidence.flatMap(row => [row.taskId, row.originId, row.id]));
  const stream = opportunityStream(plan, startedAt);
  const entries: Entry[] = [];
  let last = startedAt;
  let invalidated = false;

  function time() {
    const now = clock();
    valid(Number.isSafeInteger(now) && now >= last);
    last = now;
    return now;
  }

  function register(input: Opportunity) {
    const now = time();
    valid(!invalidated && now < endsAt);
    const { task, originId, reason: match } = stream.reserve(input, now);
    const reason = historical.has(task) || (originId && historical.has(originId)) ? 'learning-source' : match;
    const sequence = entries.push({ reason, originId });
    return { sequence, reason };
  }

  // Legacy observations can establish a baseline, but cannot prove a benefit
  // without independent provenance recorded before the observation window closes.
  let unverified = 0;
  let nonIndependent = 0;
  function complete(sequence: number, outcome: Outcome, source?: OutcomeSource) {
    valid(!invalidated && time() < endsAt && Number.isSafeInteger(sequence));
    const entry = entries[sequence - 1];
    valid(entry?.reason === 'matched' && !entry.result);
    const result = measureOutcome(outcome);
    if (source !== undefined && !independentSource(source)) {
      entry.result = { avoidable: null, rework: null };
      entry.provenance = 'non-independent';
      nonIndependent++;
    } else {
      entry.result = result;
      if (source === undefined) {
        entry.provenance = 'unverified';
        unverified++;
      } else {
        entry.provenance = 'independent';
      }
    }
  }

  function audit(): BaselineAudit {
    const matched = entries.filter(e => e.reason === 'matched');
    const excluded = new Map<string, number>();
    for (const entry of entries) {
      if (entry.reason !== 'matched') excluded.set(entry.reason, (excluded.get(entry.reason) ?? 0) + 1);
    }
    const byReason: Record<string, number> = {};
    for (const key of [...excluded.keys()].sort()) byReason[key] = excluded.get(key)!;
    const tasks = new Map<string, number | null>();
    let observedTotal = 0, rework = 0, knownRework = 0;
    let missing = 0, unknownRework = 0, unknownInterventions = 0, unevaluatedEntries = 0;
    const incomplete = new Set<string>();
    for (const { originId, result, provenance } of matched) {
      const id = originId!;
      const count = tasks.get(id);
      if (!result) {
        missing++;
        unevaluatedEntries++;
      } else {
        if (result.avoidable === null) unknownInterventions++;
        else observedTotal += result.avoidable;
        if (result.rework === null) unknownRework++;
        else {
          knownRework++;
          if (result.rework) rework++;
        }
        if (result.avoidable === null || result.rework === null || provenance !== 'independent') {
          unevaluatedEntries++;
        }
      }
      tasks.set(id, count === null || result?.avoidable == null ? null : (count ?? 0) + result.avoidable);
      if (primary === metrics[0] ? result?.avoidable == null : result?.rework == null) incomplete.add(id);
    }
    let completeTasks = 0, completeTaskTotal = 0;
    for (const count of tasks.values()) {
      if (count !== null) {
        completeTasks++;
        completeTaskTotal += count;
      }
    }
    const knownTasks = tasks.size - incomplete.size;
    const targetSeen = primary === metrics[0] ? matched.some(e => (e.result?.avoidable ?? 0) > 0) : rework > 0;
    const status = invalidated ? 'invalid' : last < endsAt ? 'observing'
      : knownTasks >= 3 && targetSeen ? 'established' : 'pending-verification';
    return Object.freeze({
      status,
      registered: entries.length,
      exclusions: Object.freeze({
        total: entries.length - matched.length,
        byReason: Object.freeze(byReason),
      }),
      metrics: Object.freeze({
        interventionsPerTask: Object.freeze({
          observedTotal,
          completeTaskTotal,
          completeTasks,
          incompleteTasks: tasks.size - completeTasks,
          totalTasks: tasks.size,
        }),
        sameCauseReworkPerOpportunity: Object.freeze({
          rework,
          knownOpportunities: knownRework,
          unknownOpportunities: unknownRework,
          missingOpportunities: missing,
          totalOpportunities: matched.length,
        }),
      }),
      missing: Object.freeze({
        missingOutcomes: missing,
        unknownInterventions,
        unknownRework,
        unverifiedProvenance: unverified,
        nonIndependentSource: nonIndependent,
        unevaluatedEntries,
      }),
    });
  }

  function summary() {
    const closed = time() >= endsAt;
    const matched = entries.filter(e => e.reason === 'matched');
    const tasks = new Map<string, number | null>();
    let rework = 0, missing = 0, unknownRework = 0, unknownInterventions = 0;
    const incomplete = new Set<string>();
    for (const { originId, result } of matched) {
      const id = originId!;
      const count = tasks.get(id);
      if (!result) missing++;
      else {
        if (result.rework === null) unknownRework++;
        if (result.avoidable === null) unknownInterventions++;
        if (result.rework) rework++;
      }
      tasks.set(id, count === null || result?.avoidable == null ? null : (count ?? 0) + result.avoidable);
      if (primary === metrics[0] ? result?.avoidable == null : result?.rework == null) incomplete.add(id);
    }
    const knownTasks = tasks.size - incomplete.size;
    const targetSeen = primary === metrics[0] ? matched.some(e => (e.result?.avoidable ?? 0) > 0) : rework > 0;
    const status = invalidated ? 'invalid' : !closed ? 'observing'
      : knownTasks >= 3 && targetSeen ? 'established' : 'pending-verification';
    return {
      status, knownTasks, targetSeen, unverified, tasks: tasks.size, opportunities: matched.length,
      interventionsPerTask: [...tasks.values()], rework, missing, unknownRework, unknownInterventions,
      reasons: entries.map(entry => entry.reason),
    } as const;
  }

  const baseline = Object.freeze({ plan, register, complete, summary, invalidate() { invalidated = true; } });
  audits.set(baseline, audit);
  sources.set(baseline, Object.freeze({
    time,
    invalidated: () => invalidated,
    excluded: (id: string) => historical.has(id) ? 'learning-source' as const
      : stream.contains(id) ? 'baseline-source' as const : undefined,
  }));
  return baseline;
}
