import { maxWindow, opportunityStream, trialSource, type createBaseline, type Opportunity } from './trial-baseline.js';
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
  const before = baseline.summary();
  let failures = 0, successes = 0, gaps = 0;
  let status: 'active' | 'paused' | 'stopped' = 'active';
  let reason: Reason | null = null;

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

  function effect() {
    refresh();
    return judgeEffect(plan.primary, before, attempts, {
      negative: reason === 'negative-feedback',
      invalid: source.invalidated() || notices.some(n => n.kind === 'pause') ||
        (reason !== null && !['user-stop', 'expired', 'limit', 'negative-feedback', 'negative-effect'].includes(reason)),
      stopped: status === 'stopped',
      gaps,
    });
  }

  // A null runner records a matched but unexecuted opportunity. Charge on
  // dispatch, before yielding to the runner. Never retry a failed dispatch.
  async function apply(input: Opportunity, run: Run | null, verify?: () => EffectEvidence) {
    if (attempts.length >= limit) return 'original';
    const current = refresh();
    if (!current) return 'original';
    let attempt: Attempt | undefined;
    let receipt: Result | undefined;
    try {
      // A delayed notification must not take down a newer, valid session.
      if (Number.isSafeInteger(input.startedAt) && input.startedAt < stream.lastStart) return 'late';
      const { task, originId, reason: match } = stream.reserve(input, current.now);
      if (match !== 'matched') return match;
      if (!originId) return 'unknown-origin';
      const prior = source.excluded(task) ?? source.excluded(originId);
      if (prior) return prior;
      if (current.review.evidence.some(row => [row.id, row.taskId, row.originId].some(
        id => id === task || id === originId))) return 'learning-source';
      if (status !== 'active' || attempts.length >= limit) return 'original';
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
      if (!refresh()) return 'late';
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
      if (status !== 'active' || (attempt && !refresh())) return 'late';
      if (attempt && !receipt) failures++;
      end('error');
      return receipt ?? (attempt ? 'failure' : 'original');
    } finally {
      if (attempts.length >= limit) end('limit');
    }
  }

  return Object.freeze({
    apply, summary, effect, stop: () => end('user-stop'), negativeFeedback: () => end('negative-feedback'),
  });
}
