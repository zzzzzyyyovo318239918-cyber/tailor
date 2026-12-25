import { baselineAudit, maxWindow, opportunityStream, trialSource, type BaselineAudit, type createBaseline, type Opportunity } from './trial-baseline.js';
import { checkTrialEligibility, type TrialGrant, type TrialRequest } from './trial-eligibility.js';
import { checkEffect, judgeEffect, type Attempt, type EffectEvidence } from './trial-effect.js';

type Baseline = ReturnType<typeof createBaseline>;
type Review = Parameters<typeof checkTrialEligibility>[1];
type Denial = Extract<ReturnType<typeof checkTrialEligibility>, { eligible: false }>['reason'];
type Reason = Denial | 'user-stop' | 'negative-feedback' | 'expired' | 'limit' | 'invalid-plan' | 'error'
  | 'negative-effect' | 'incomparable';
type Result = 'success' | 'failure';
type Run = (method: string) => Result | Promise<Result>;
interface Controls {
  request: TrialRequest;
  review: Review;
  grant?: TrialGrant;
}

const limit = 5;
const consumed = new WeakSet<Baseline>();
const occupied = new Set<string>();

type Notice = Readonly<{
  kind: 'start' | 'pause' | 'end';
  projectId: string;
  candidateId: string;
  category: Baseline['plan']['category'];
  method: string;
  startedAt: number;
  endsAt: number;
  limit: number;
  exit: 'stop';
  reason: Reason | null;
  attempts: number;
  successes: number;
  failures: number;
  unconfirmed: number;
  gaps: number;
  restored: boolean;
  effect: 'unevaluated';
}>;

export interface TrialAuditSnapshot {
  plan: Baseline['plan'];
  before: BaselineAudit;
  baselineInvalidated: boolean;
  status: 'active' | 'paused' | 'stopped';
  reason: Reason | null;
  startedAt: number;
  endsAt: number;
  limit: number;
  counts: { attempts: number; successes: number; failures: number; unconfirmed: number; gaps: number };
  admittedTasks: number;
  restored: boolean;
  notices: readonly Notice[];
  attempts: readonly Readonly<{ originId: string; evidence: Attempt['evidence'] }>[];
  exclusions: { total: number; byReason: Readonly<Record<string, number>> };
  notAdmitted: number;
  lateReceipts: number;
  verdict: ReturnType<typeof judgeEffect>;
}

const audits = new WeakMap<object, () => TrialAuditSnapshot>();

export function trialAudit(trial: ReturnType<typeof startTrial>) {
  const read = audits.get(trial);
  if (!read) throw new Error('Invalid trial audit source.');
  return read();
}

function denial(plan: Baseline['plan'], { request, review, grant }: Controls, now: number) {
  if (request.phase !== 'trial' || request.projectId !== plan.projectId || request.category !== plan.category ||
      request.candidateId !== plan.candidateId || request.method !== plan.method) return 'scope-mismatch';
  const check = checkTrialEligibility(request, review, grant, now);
  return check.eligible ? null : check.reason;
}

// One in-memory session per problem. The caller supplies current controls,
// never a cached eligibility decision. No background work or installed method.
export function startTrial(baseline: Baseline, read: () => Controls) {
  const source = trialSource(baseline);
  const { plan } = baseline;
  const { projectId, candidateId, category, method } = plan;
  const key = projectId + '/' + candidateId;
  const initial = read();
  const startedAt = source.time();
  const refused = denial(plan, initial, startedAt);
  if (refused || source.invalidated() || consumed.has(baseline) || occupied.has(key)) {
    throw new Error('Trial unavailable.');
  }
  let endsAt = Math.min(startedAt + maxWindow, initial.grant!.expiresAt);
  const stream = opportunityStream(plan, startedAt);
  const tasks = new Set<string>();
  const attempts: Attempt[] = [];
  const exclusions = new Map<string, number>();
  const before = baseline.summary();
  const beforeAudit = baselineAudit(baseline);
  let failures = 0, successes = 0, gaps = 0, notAdmitted = 0, lateReceipts = 0;
  let status: 'active' | 'paused' | 'stopped' = 'active';
  let reason: Reason | null = null;

  function exclude(why: string) {
    exclusions.set(why, (exclusions.get(why) ?? 0) + 1);
  }

  function counts() {
    return { attempts: attempts.length, successes, failures, unconfirmed: attempts.length - successes - failures, gaps };
  }

  function notice(kind: 'start' | 'pause' | 'end') {
    return Object.freeze({
      kind, projectId, candidateId, category, method, startedAt, endsAt, limit, exit: 'stop',
      reason, ...counts(), restored: status !== 'active', effect: 'unevaluated',
    });
  }
  const notices = [notice('start')];
  consumed.add(baseline);
  occupied.add(key);

  function end(why: Reason) {
    if (status === 'stopped') return;
    status = 'stopped';
    reason = why;
    occupied.delete(key);
    notices.push(notice('end'));
  }

  function refresh() {
    if (status === 'stopped') return;
    try {
      const controls = read();
      const now = source.time();
      if (source.invalidated()) return end('invalid-plan');
      if (now >= endsAt) return end('expired');
      const why = denial(plan, controls, now);
      if (why === 'conflict' || why === 'counterevidence' || why === 'weak-evidence' ||
          why === 'candidate-unavailable' || why === 'unknown-origin') {
        if (status === 'active') {
          status = 'paused';
          reason = why;
          notices.push(notice('pause'));
        }
        return;
      }
      if (why) return end(why);
      // An extension or replacement grant cannot restart the clock.
      endsAt = Math.min(endsAt, controls.grant!.expiresAt);
      if (status === 'active') return { now, review: controls.review };
    } catch {
      end('error');
    }
  }

  function summary() {
    refresh();
    return {
      status, reason, startedAt, endsAt, ...counts(),
      tasks: tasks.size, restored: status !== 'active', notices: notices.slice(),
    } as const;
  }

  function verdict() {
    return judgeEffect(plan.primary, before, attempts, {
      negative: reason === 'negative-feedback',
      invalid: source.invalidated() || notices.some(n => n.kind === 'pause') ||
        (reason !== null && !['user-stop', 'expired', 'limit', 'negative-feedback', 'negative-effect'].includes(reason)),
      stopped: status === 'stopped',
      gaps,
    });
  }

  function effect() {
    refresh();
    return verdict();
  }

  function audit(): TrialAuditSnapshot {
    refresh();
    const byReason: Record<string, number> = {};
    let excludedTotal = 0;
    for (const key of [...exclusions.keys()].sort()) {
      const count = exclusions.get(key)!;
      byReason[key] = count;
      excludedTotal += count;
    }
    const baselineInvalidated = source.invalidated() || beforeAudit.status === 'invalid';
    return Object.freeze({
      plan,
      before: baselineInvalidated && beforeAudit.status !== 'invalid'
        ? Object.freeze({ ...beforeAudit, status: 'invalid' as const }) : beforeAudit,
      baselineInvalidated,
      status,
      reason,
      startedAt,
      endsAt,
      limit,
      counts: Object.freeze(counts()),
      admittedTasks: tasks.size,
      restored: status !== 'active',
      notices: Object.freeze(notices.slice()),
      attempts: Object.freeze(attempts.map(attempt => Object.freeze({
        originId: attempt.originId,
        evidence: typeof attempt.evidence === 'object' ? Object.freeze({ ...attempt.evidence }) : attempt.evidence,
      }))),
      exclusions: Object.freeze({ total: excludedTotal, byReason: Object.freeze(byReason) }),
      notAdmitted,
      lateReceipts,
      verdict: verdict(),
    });
  }

  // A null runner records a matched but unexecuted opportunity. Charge on
  // dispatch, before yielding to the runner. Never retry a failed dispatch.
  async function apply(input: Opportunity, run: Run | null, verify?: () => EffectEvidence) {
    if (attempts.length >= limit) {
      notAdmitted++;
      return 'original';
    }
    const current = refresh();
    if (!current) {
      notAdmitted++;
      return 'original';
    }
    let attempt: Attempt | undefined;
    let receipt: Result | undefined;
    try {
      // A delayed notification must not take down a newer, valid session.
      if (Number.isSafeInteger(input.startedAt) && input.startedAt < stream.lastStart) {
        exclude('late');
        return 'late';
      }
      const { task, originId, reason: match } = stream.reserve(input, current.now);
      if (match !== 'matched') {
        exclude(match);
        return match;
      }
      if (!originId) {
        exclude('unknown-origin');
        return 'unknown-origin';
      }
      const prior = source.excluded(task) ?? source.excluded(originId);
      if (prior) {
        exclude(prior);
        return prior;
      }
      if (current.review.evidence.some(row => [row.id, row.taskId, row.originId].some(
        id => id === task || id === originId))) {
        exclude('learning-source');
        return 'learning-source';
      }
      if (status !== 'active' || attempts.length >= limit) {
        notAdmitted++;
        return 'original';
      }
      tasks.add(originId);
      if (run === null) {
        gaps++;
        return 'gap';
      }
      if (typeof run !== 'function') throw new Error('Invalid trial runner.');
      attempt = { originId };
      attempts.push(attempt);
      const pending = run(method);
      // The fifth dispatch closes admission even if its receipt never arrives.
      if (attempts.length === limit && typeof pending !== 'string') end('limit');
      const result = typeof pending === 'string' ? pending : await pending;
      if (!refresh()) {
        lateReceipts++;
        return 'late';
      }
      if (result === 'failure') failures++;
      else if (result === 'success') successes++;
      else throw new Error('Invalid trial result.');
      receipt = result;
      // A runner's receipt proves neither benefit nor harm. Check both success
      // and failure against a separate, synchronous source before the next use.
      if (verify) {
        const evidence = checkEffect(verify());
        if (!refresh()) return result;
        attempt.evidence = evidence;
        if (evidence === 'negative-effect' || evidence === 'incomparable') end(evidence);
      }
      return result;
    } catch {
      if (status !== 'active' || (attempt && !refresh())) {
        if (attempt) lateReceipts++;
        return 'late';
      }
      if (attempt && !receipt) failures++;
      end('error');
      return receipt ?? (attempt ? 'failure' : 'original');
    } finally {
      if (attempts.length >= limit) end('limit');
    }
  }

  const trial = Object.freeze({
    apply, summary, effect, stop: () => end('user-stop'), negativeFeedback: () => end('negative-feedback'),
  });
  audits.set(trial, audit);
  return trial;
}
