import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { previewReflection } from './reflection.js';

export const retention = 30 * 24 * 60 * 60 * 1000;
export const capacity = 200;
const categories = ['development', 'review', 'research', 'delivery', 'other'] as const;

export function requireValid(value: unknown): asserts value {
  if (!value) throw new Error('Invalid learning data.');
}

export function localId(value: unknown): string {
  requireValid(typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value));
  return value;
}

export function fields(value: unknown, names: string[]) {
  requireValid(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype &&
    Reflect.ownKeys(value).length === names.length && names.every(key => Object.hasOwn(value, key)));
  return value as Record<string, unknown>;
}

// The caller supplies opaque local IDs. Copies retain the original task ID and event
// number. Without a reliable original (including a confirmed local root), pass null.
function observation(input: unknown, projectId: string) {
  const o = fields(input, ['projectId', 'taskId', 'originId', 'category', 'fact']);
  requireValid(o.projectId === projectId);
  const taskId = localId(o.taskId);
  const originId = o.originId === null ? null : localId(o.originId);
  const category = categories.find(c => c === o.category);
  requireValid(category);
  const inputFact = structuredClone(o.fact);
  const counters = (inputFact as { counter?: unknown }).counter;
  if (Array.isArray(counters)) {
    requireValid(Object.keys(counters).length === counters.length &&
      Array.from(counters).every(value => typeof value === 'string'));
  }
  const [finding] = previewReflection({ facts: [inputFact] }).findings;
  const { fact, cost, possibleCause, avoidable, risk } = finding;
  requireValid(fact.signal !== 'correction' && (fact.scope === 'task' || fact.scope === 'project'));
  requireValid(new Set(fact.counter).size === fact.counter.length);
  // Preserve negative facts, never preview prose, validation instructions or raw input.
  return { projectId, taskId, originId, category, fact, cost, possibleCause, avoidable, risk };
}

export type Evidence = ReturnType<typeof observation> & {
  id: string;
  recordedAt: number;
  expiresAt: number;
};

export function independentTasks(rows: readonly Evidence[]): number {
  const projects = new Set(rows.map(row => row.projectId));
  requireValid(projects.size <= 1);
  return new Set(rows.flatMap(row => row.originId === null ? [] : [row.originId])).size;
}

function sameTask(a: Evidence, b: Evidence) {
  return a.taskId === b.taskId || (a.originId !== null && a.originId === b.originId);
}

function checkIdentity(rows: Evidence[], next: Evidence) {
  for (const row of rows) {
    if (row.taskId === next.taskId || row.taskId === next.originId || row.originId === next.taskId) {
      requireValid(row.originId === next.originId);
    }
    if (sameTask(row, next)) requireValid(row.category === next.category);
  }
}

// Rebuild derived fields on read. A damaged snapshot must never become an empty store.
export function snapshot(input: unknown, projectId: string): Evidence[] {
  const data = fields(input, ['version', 'projectId', 'rows']);
  requireValid(data.version === 1 && data.projectId === projectId && Array.isArray(data.rows));
  requireValid(data.rows.length <= capacity);
  const rows: Evidence[] = [];
  for (const item of data.rows) {
    const { id, recordedAt, expiresAt, taskId, originId, category, fact } = item;
    requireValid(Number.isSafeInteger(recordedAt) && recordedAt >= 0 &&
      Number.isSafeInteger(expiresAt) && expiresAt === recordedAt + retention);
    const row = { ...observation({ projectId, taskId, originId, category, fact }, projectId),
      id: localId(id), recordedAt, expiresAt };
    requireValid(isDeepStrictEqual(row, item));
    checkIdentity(rows, row);
    requireValid(!rows.some(r => r.id === id || (sameTask(r, row) && r.fact.event === fact.event)));
    rows.push(row);
  }
  return rows;
}

export function record(rows: Evidence[], projectId: string, input: unknown, now: number) {
  const row = { ...observation(input, projectId), id: randomUUID(),
    recordedAt: now, expiresAt: now + retention };
  checkIdentity(rows, row);
  const prior = rows.find(r => sameTask(r, row) && r.fact.event === row.fact.event);
  if (prior) {
    // A later round may add counterevidence, never erase it or refresh retention.
    const counter = [...new Set([...prior.fact.counter, ...row.fact.counter])];
    requireValid(isDeepStrictEqual({ ...prior.fact, counter }, { ...row.fact, counter }));
    if (counter.length === prior.fact.counter.length) return { status: 'duplicate', id: prior.id } as const;
    const { taskId, originId, category } = prior;
    Object.assign(prior, observation({ projectId, taskId, originId, category,
      fact: { ...prior.fact, counter } }, projectId));
    return { status: 'updated', id: prior.id } as const;
  }
  rows.push(row);
  if (rows.length > capacity) rows.shift();
  return { status: 'stored', id: row.id } as const;
}
