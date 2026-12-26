import { isDeepStrictEqual } from 'node:util';
import { analyze } from './learning-analysis.js';
import { fields, localId, snapshot, type Evidence } from './learning-evidence.js';
import type { learningStore } from './learning-store.js';

type Review = ReturnType<ReturnType<typeof learningStore>['review']>;
type Phase = 'observe' | 'trial';

interface Scope {
  phase: Phase;
  projectId: string;
  category: Evidence['category'];
  method: string;
}

export interface TrialGrant extends Scope {
  startsAt: number;
  expiresAt: number;
  // Null covers the method only. An item grant never transfers to another problem.
  candidateId: string | null;
}

export interface TrialRequest extends Scope {
  enabled: boolean;
  candidateId: string;
  risk: Evidence['risk'];
  conflictFree: boolean;
  permissionsVerified: boolean;
}

const deny = <T extends string>(reason: T) => ({ eligible: false, reason } as const);
const validTime = (time: number) => Number.isSafeInteger(time) && time >= 0;
const validId = (id: string) => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id);

// Pure precondition only. Supply a fresh L2 review and the current explicit
// grant for the requested phase. Eligibility never starts observation or use.
export function checkTrialEligibility(request: TrialRequest, review: Review, grant?: TrialGrant,
  now = Date.now()) {
  try {
    if (request.enabled !== true) return deny('disabled');
    if (!grant) return deny('unauthorized');
    const { phase, candidateId, category, method, risk } = request;
    const projectId = localId(request.projectId);
    if (!validId(candidateId) || !validTime(now) || (phase !== 'observe' && phase !== 'trial') ||
        !['R0', 'R1', 'R2', 'R3', 'R4'].includes(risk)) return deny('invalid-input');
    fields(grant, ['phase', 'projectId', 'category', 'method', 'startsAt', 'expiresAt', 'candidateId']);
    if (grant.phase !== phase) return deny('unauthorized');
    if (grant.projectId !== projectId || grant.category !== category || grant.method !== method ||
        (grant.candidateId !== null && grant.candidateId !== candidateId)) return deny('scope-mismatch');
    if (!validTime(grant.startsAt) || !validTime(grant.expiresAt) ||
        now < grant.startsAt || now >= grant.expiresAt) return deny('outside-grant-window');
    if (request.permissionsVerified !== true) return deny('permissions-unverified');
    if (request.conflictFree !== true) return deny('conflict');

    // Never trust a cached grade or count after withdrawal, rejection or expiry.
    const { groups, evidence, decisions } = review;
    if (!Array.isArray(decisions) || !Array.from(decisions).every(validId)) return deny('invalid-input');
    if (decisions.includes(candidateId)) return deny('rejected');
    if (evidence.some(row => row.projectId !== projectId)) return deny('scope-mismatch');
    const rows = snapshot({ version: 1, projectId, rows: evidence }, projectId);
    if (rows.some(row => row.recordedAt > now)) return deny('invalid-input');
    const current = rows.filter(row => row.expiresAt > now);
    const candidate = analyze(current, new Set(decisions)).find(group => group.id === candidateId);
    if (!candidate) return deny('candidate-unavailable');
    const highest = candidate.risk > risk ? candidate.risk : risk;
    if (highest === 'R3' || highest === 'R4') return deny('high-risk');
    if (candidate.counter.length || candidate.executionGap) return deny('counterevidence');
    if (current.some(row => candidate.evidenceIds.includes(row.id) && row.originId === null)) {
      return deny('unknown-origin');
    }
    if (candidate.independentTasks < 2) return deny('weak-evidence');
    const matches = groups.filter(group => group.id === candidateId);
    if (candidate.status !== 'pending' || candidate.grade !== 'B' || !candidate.method ||
        matches.length !== 1 || !isDeepStrictEqual(matches[0], candidate)) return deny('candidate-unavailable');
    if (candidate.category !== category || candidate.method !== method) return deny('scope-mismatch');
    if (phase === 'trial' && highest === 'R2' && grant.candidateId !== candidateId) {
      return deny('item-consent-required');
    }
    return { eligible: true, phase, risk: highest } as const;
  } catch {
    return deny('invalid-input');
  }
}
