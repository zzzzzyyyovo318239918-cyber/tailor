import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { previewReflection } from './reflection.js';
import { homeDir, resolveTailorHome } from './store.js';

export const PILOT_HOSTS = ['dsh', 'antigravity', 'codex'] as const;
export const PILOT_CATEGORIES = ['development', 'review', 'research', 'delivery', 'other'] as const;
export const PILOT_VERDICTS = ['accurate', 'scene-only', 'inaccurate', 'observe'] as const;
export const PILOT_FP_KINDS = [
  'normal-collaboration',
  'required-review',
  'over-generalized',
  'speculation',
  'other',
] as const;
export const PILOT_PROFILE_DIMENSIONS = [
  'communication',
  'decision',
  'workflow',
  'risk',
  'expertise',
  'efficiency',
  'pain-history',
] as const;
export const PILOT_GAP_KINDS = [
  'rule',
  'profile:communication',
  'profile:decision',
  'profile:workflow',
  'profile:risk',
  'profile:expertise',
  'profile:efficiency',
  'profile:pain-history',
  'execution-gap',
  'vocab-gap',
  'one-off',
  'none',
] as const;
export const PILOT_MISS_REASONS = ['extract-missed', 'vocab-gap', 'over-filtered', 'unknown'] as const;
export const PILOT_DISRUPTIONS = ['none', 'low', 'medium', 'high'] as const;

export const PILOT_CAPACITY = 100;
export const PILOT_MAX_MISSES = 16;
export const PILOT_MAX_INPUT_BYTES = 64 * 1024;
const PILOT_MAX_FILE_BYTES = 1024 * 1024;

export type PilotHost = (typeof PILOT_HOSTS)[number];
export type PilotCategory = (typeof PILOT_CATEGORIES)[number];
export type PilotVerdict = (typeof PILOT_VERDICTS)[number];
export type PilotFpKind = (typeof PILOT_FP_KINDS)[number];
export type PilotProfileDimension = (typeof PILOT_PROFILE_DIMENSIONS)[number];
export type PilotGapKind = (typeof PILOT_GAP_KINDS)[number];
export type PilotMissReason = (typeof PILOT_MISS_REASONS)[number];
export type PilotDisruption = (typeof PILOT_DISRUPTIONS)[number];

const FORMAL_MARKERS = ['config.json', 'events.jsonl', 'rules', 'candidates', 'legacy'] as const;

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const ERR_ISOLATION = 'Pilot data path must stay isolated from Tailor home.';
const ERR_INVALID = 'Invalid pilot observation input.';
const ERR_BUSY = 'Pilot store busy or interrupted.';
const ERR_CAPACITY = 'Pilot observation capacity reached.';
const ERR_STORE = 'Pilot data invalid or unavailable.';

class PilotBusyError extends Error {
  constructor() {
    super(ERR_BUSY);
  }
}

class PilotIsolationError extends Error {
  constructor() {
    super(ERR_ISOLATION);
  }
}

class PilotCapacityError extends Error {
  constructor() {
    super(ERR_CAPACITY);
  }
}

class PilotInvalidError extends Error {
  constructor() {
    super(ERR_INVALID);
  }
}

type ReflectionFinding = ReturnType<typeof previewReflection>['findings'][number];

export interface PilotFinding {
  event: number;
  fact: ReflectionFinding['fact'];
  source: ReflectionFinding['source'];
  cost: ReflectionFinding['cost'];
  evidence: ReflectionFinding['evidence'];
  possibleCause: ReflectionFinding['possibleCause'];
  avoidable: ReflectionFinding['avoidable'];
  risk: ReflectionFinding['risk'];
  decision: ReflectionFinding['decision'];
}

export interface PilotReview {
  event: number;
  verdict: PilotVerdict;
  gapKind: PilotGapKind;
  falsePositiveKind: PilotFpKind | null;
}

export interface PilotMiss {
  reason: PilotMissReason;
  gapKind: Exclude<PilotGapKind, 'none'>;
}

export interface PilotObservation {
  taskId: string;
  recordedAt: number;
  host: PilotHost;
  category: PilotCategory;
  hadExplicitCorrection: boolean;
  disruption: PilotDisruption;
  findings: PilotFinding[];
  reviews: PilotReview[];
  misses: PilotMiss[];
}

export type PilotReadiness = 'insufficient-samples' | 'green' | 'yellow' | 'red';
export type PilotStopLossAlert = 'consecutive-high-fp' | 'high-disruption' | 'sample-cap-reached';

export interface PilotSummary {
  tasks: {
    total: number;
    byHost: Record<PilotHost, number>;
    byCategory: Record<PilotCategory, number>;
    withExplicitCorrection: number;
    selfReviewOnly: number;
    withFindings: number;
    withZeroFindings: number;
    withMisses: number;
    byDisruption: Record<PilotDisruption, number>;
  };
  findings: {
    total: number;
    evaluated: number;
    accurate: number;
    sceneOnly: number;
    inaccurate: number;
    observe: number;
    unreviewed: number;
    accuracyRate: number | null;
    partialAcceptanceRate: number | null;
    effectiveAcceptanceRate: number | null;
    falsePositiveRate: number | null;
    falsePositiveByKind: Record<PilotFpKind, number>;
  };
  misses: {
    total: number;
    tasksWithMisses: number;
    missRate: number | null;
    byReason: Record<PilotMissReason, number>;
  };
  gaps: {
    total: number;
    byKind: {
      rule: number;
      executionGap: number;
      vocabGap: number;
      oneOff: number;
      profileTotal: number;
    };
    profileDimensions: Record<PilotProfileDimension, number>;
  };
  stopLossAlerts: PilotStopLossAlert[];
  readiness: PilotReadiness;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function requireAllowedKeys(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): Record<string, unknown> {
  if (!isPlainObject(value)) throw new PilotInvalidError();
  const keys = Reflect.ownKeys(value);
  const allowed = new Set([...required, ...optional]);
  if (keys.some(k => typeof k !== 'string' || !allowed.has(k))) {
    throw new PilotInvalidError();
  }
  for (const req of required) {
    if (!Object.hasOwn(value, req)) throw new PilotInvalidError();
  }
  return value;
}

function choice<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new PilotInvalidError();
  }
  return value as T;
}

function requireUuidV4(value: unknown): string {
  if (typeof value !== 'string' || !UUID_V4_RE.test(value)) {
    throw new PilotInvalidError();
  }
  return value;
}

function normalizeForCompare(target: string): string {
  const resolved = path.resolve(target);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function canonicalIfExists(target: string): string {
  const resolved = path.resolve(target);
  try {
    return fs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function isSameOrInside(candidate: string, base: string): boolean {
  const a = normalizeForCompare(candidate);
  const b = normalizeForCompare(base);
  if (a === b) return true;
  const rel = path.relative(b, a);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function resolvePilotHome(
  pilotHomeArg: string | undefined,
  env: NodeJS.ProcessEnv,
  cwd: string,
): string {
  if (pilotHomeArg !== undefined) {
    if (pilotHomeArg.trim() === '') throw new PilotIsolationError();
    return path.resolve(cwd, pilotHomeArg);
  }
  if (env.TAILOR_PILOT_HOME && env.TAILOR_PILOT_HOME.trim() !== '') {
    return path.resolve(cwd, env.TAILOR_PILOT_HOME);
  }
  return path.join(homeDir(env), '.tailor-pilot');
}

export function assertIsolatedPilotHome(
  pilotHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
): void {
  if (!pilotHome || !path.isAbsolute(pilotHome)) {
    throw new PilotIsolationError();
  }
  const stat = fs.lstatSync(pilotHome, { throwIfNoEntry: false });
  if (stat) {
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new PilotIsolationError();
    }
    for (const marker of FORMAL_MARKERS) {
      if (fs.lstatSync(path.join(pilotHome, marker), { throwIfNoEntry: false })) {
        throw new PilotIsolationError();
      }
    }
  }

  const pilotCandidates = [path.resolve(pilotHome), canonicalIfExists(pilotHome)];
  const tailorHomes = [
    resolveTailorHome(undefined, env, cwd),
    path.join(homeDir(env), '.tailor'),
  ].flatMap(dir => [path.resolve(dir), canonicalIfExists(dir)]);

  for (const p of pilotCandidates) {
    for (const t of tailorHomes) {
      if (isSameOrInside(p, t) || isSameOrInside(t, p)) {
        throw new PilotIsolationError();
      }
    }
  }
}

function normalizeFindings(facts: unknown): PilotFinding[] {
  if (!Array.isArray(facts)) throw new PilotInvalidError();
  for (const item of facts) {
    if (!isPlainObject(item)) throw new PilotInvalidError();
    if (Object.hasOwn(item, 'counter')) {
      const counters = item.counter;
      if (
        !Array.isArray(counters) ||
        Object.keys(counters).length !== counters.length ||
        counters.some(entry => typeof entry !== 'string')
      ) {
        throw new PilotInvalidError();
      }
    }
  }
  let preview: ReturnType<typeof previewReflection>;
  try {
    preview = previewReflection({ facts: structuredClone(facts) });
  } catch {
    throw new PilotInvalidError();
  }
  return preview.findings.map(finding => ({
    event: finding.fact.event,
    fact: finding.fact,
    source: finding.source,
    cost: finding.cost,
    evidence: finding.evidence,
    possibleCause: finding.possibleCause,
    avoidable: finding.avoidable,
    risk: finding.risk,
    decision: finding.decision,
  }));
}

function normalizeReviews(reviews: unknown, validEvents: Set<number>): PilotReview[] {
  if (!Array.isArray(reviews) || reviews.length > validEvents.size) {
    throw new PilotInvalidError();
  }
  const seen = new Set<number>();
  return reviews.map(item => {
    const obj = requireAllowedKeys(item, ['event', 'verdict', 'gapKind'], ['falsePositiveKind']);
    const event = obj.event;
    if (
      typeof event !== 'number' ||
      !Number.isSafeInteger(event) ||
      event < 1 ||
      !validEvents.has(event) ||
      seen.has(event)
    ) {
      throw new PilotInvalidError();
    }
    seen.add(event);
    const verdict = choice(obj.verdict, PILOT_VERDICTS);
    const gapKind = choice(obj.gapKind, PILOT_GAP_KINDS);
    const rawFp = Object.hasOwn(obj, 'falsePositiveKind') ? obj.falsePositiveKind : null;
    if (verdict === 'accurate' || verdict === 'scene-only') {
      if (gapKind === 'none' || rawFp !== null) throw new PilotInvalidError();
      return { event, verdict, gapKind, falsePositiveKind: null };
    }
    if (verdict === 'inaccurate') {
      if (gapKind !== 'none') throw new PilotInvalidError();
      const fpKind = rawFp === null ? null : choice(rawFp, PILOT_FP_KINDS);
      return { event, verdict, gapKind, falsePositiveKind: fpKind };
    }
    // observe
    if (gapKind !== 'none' || rawFp !== null) throw new PilotInvalidError();
    return { event, verdict, gapKind, falsePositiveKind: null };
  });
}

function normalizeMisses(misses: unknown): PilotMiss[] {
  if (!Array.isArray(misses) || misses.length > PILOT_MAX_MISSES) {
    throw new PilotInvalidError();
  }
  return misses.map(item => {
    const obj = requireAllowedKeys(item, ['reason', 'gapKind']);
    const reason = choice(obj.reason, PILOT_MISS_REASONS);
    const gapKind = choice(obj.gapKind, PILOT_GAP_KINDS);
    if (gapKind === 'none') throw new PilotInvalidError();
    return { reason, gapKind };
  });
}

export function validatePilotInput(input: unknown, recordedAt = Date.now()): PilotObservation {
  const obj = requireAllowedKeys(
    input,
    ['host', 'category', 'hadExplicitCorrection', 'facts', 'reviews', 'misses'],
    ['taskId', 'disruption'],
  );
  if (!Number.isSafeInteger(recordedAt) || recordedAt < 0) {
    throw new PilotInvalidError();
  }
  const taskId = Object.hasOwn(obj, 'taskId') ? requireUuidV4(obj.taskId) : randomUUID();
  const host = choice(obj.host, PILOT_HOSTS);
  const category = choice(obj.category, PILOT_CATEGORIES);
  if (typeof obj.hadExplicitCorrection !== 'boolean') throw new PilotInvalidError();
  const disruption = Object.hasOwn(obj, 'disruption')
    ? choice(obj.disruption, PILOT_DISRUPTIONS)
    : 'none';
  const findings = normalizeFindings(obj.facts);
  const validEvents = new Set(findings.map(f => f.event));
  const reviews = normalizeReviews(obj.reviews, validEvents);
  const misses = normalizeMisses(obj.misses);
  return {
    taskId,
    recordedAt,
    host,
    category,
    hadExplicitCorrection: obj.hadExplicitCorrection,
    disruption,
    findings,
    reviews,
    misses,
  };
}

function validateSnapshot(input: unknown): PilotObservation[] {
  const obj = requireAllowedKeys(input, ['version', 'observations']);
  if (obj.version !== 1 || !Array.isArray(obj.observations) || obj.observations.length > PILOT_CAPACITY) {
    throw new PilotInvalidError();
  }
  const seenIds = new Set<string>();
  return obj.observations.map(item => {
    const row = requireAllowedKeys(item, [
      'taskId',
      'recordedAt',
      'host',
      'category',
      'hadExplicitCorrection',
      'disruption',
      'findings',
      'reviews',
      'misses',
    ]);
    const taskId = requireUuidV4(row.taskId);
    if (seenIds.has(taskId)) throw new PilotInvalidError();
    seenIds.add(taskId);
    const recordedAt = row.recordedAt;
    if (typeof recordedAt !== 'number' || !Number.isSafeInteger(recordedAt) || recordedAt < 0) {
      throw new PilotInvalidError();
    }
    if (!Array.isArray(row.findings)) throw new PilotInvalidError();
    const rawFacts = row.findings.map(f => {
      if (!isPlainObject(f) || !Object.hasOwn(f, 'fact')) throw new PilotInvalidError();
      return f.fact;
    });
    const rebuilt = validatePilotInput(
      {
        taskId,
        host: row.host,
        category: row.category,
        hadExplicitCorrection: row.hadExplicitCorrection,
        disruption: row.disruption,
        facts: rawFacts,
        reviews: row.reviews,
        misses: row.misses,
      },
      recordedAt,
    );
    if (!isDeepStrictEqual(rebuilt, item)) {
      throw new PilotInvalidError();
    }
    return rebuilt;
  });
}

function zeroRecord<T extends string>(keys: readonly T[]): Record<T, number> {
  const out = {} as Record<T, number>;
  for (const k of keys) out[k] = 0;
  return out;
}

function recordGap(
  gapKind: Exclude<PilotGapKind, 'none'>,
  byKind: PilotSummary['gaps']['byKind'],
  profileDimensions: PilotSummary['gaps']['profileDimensions'],
): void {
  if (gapKind === 'rule') {
    byKind.rule += 1;
  } else if (gapKind === 'execution-gap') {
    byKind.executionGap += 1;
  } else if (gapKind === 'vocab-gap') {
    byKind.vocabGap += 1;
  } else if (gapKind === 'one-off') {
    byKind.oneOff += 1;
  } else if (gapKind.startsWith('profile:')) {
    const dim = gapKind.slice('profile:'.length) as PilotProfileDimension;
    byKind.profileTotal += 1;
    profileDimensions[dim] += 1;
  }
}

export function summarizePilot(observations: readonly PilotObservation[]): PilotSummary {
  const byHost = zeroRecord(PILOT_HOSTS);
  const byCategory = zeroRecord(PILOT_CATEGORIES);
  const byDisruption = zeroRecord(PILOT_DISRUPTIONS);
  const falsePositiveByKind = zeroRecord(PILOT_FP_KINDS);
  const byReason = zeroRecord(PILOT_MISS_REASONS);
  const profileDimensions = zeroRecord(PILOT_PROFILE_DIMENSIONS);
  const byKind = { rule: 0, executionGap: 0, vocabGap: 0, oneOff: 0, profileTotal: 0 };

  let withExplicitCorrection = 0;
  let selfReviewOnly = 0;
  let withFindings = 0;
  let withZeroFindings = 0;
  let withMisses = 0;

  let totalFindings = 0;
  let accurate = 0;
  let sceneOnly = 0;
  let inaccurate = 0;
  let observe = 0;
  let totalMisses = 0;
  let highDisruptionSeen = false;

  const evaluatedTaskFpRates: number[] = [];

  for (const obs of observations) {
    byHost[obs.host] += 1;
    byCategory[obs.category] += 1;
    byDisruption[obs.disruption] += 1;
    if (obs.disruption === 'high') highDisruptionSeen = true;
    if (obs.hadExplicitCorrection) withExplicitCorrection += 1;
    else selfReviewOnly += 1;
    if (obs.findings.length > 0) withFindings += 1;
    else withZeroFindings += 1;
    if (obs.misses.length > 0) withMisses += 1;

    totalFindings += obs.findings.length;
    let taskEvaluated = 0;
    let taskInaccurate = 0;

    for (const review of obs.reviews) {
      if (review.verdict === 'accurate') {
        accurate += 1;
        taskEvaluated += 1;
        recordGap(review.gapKind as Exclude<PilotGapKind, 'none'>, byKind, profileDimensions);
      } else if (review.verdict === 'scene-only') {
        sceneOnly += 1;
        taskEvaluated += 1;
        recordGap(review.gapKind as Exclude<PilotGapKind, 'none'>, byKind, profileDimensions);
      } else if (review.verdict === 'inaccurate') {
        inaccurate += 1;
        taskEvaluated += 1;
        taskInaccurate += 1;
        if (review.falsePositiveKind) {
          falsePositiveByKind[review.falsePositiveKind] += 1;
        }
      } else {
        observe += 1;
      }
    }

    if (taskEvaluated > 0) {
      evaluatedTaskFpRates.push(taskInaccurate / taskEvaluated);
    }

    for (const miss of obs.misses) {
      totalMisses += 1;
      byReason[miss.reason] += 1;
      recordGap(miss.gapKind, byKind, profileDimensions);
    }
  }

  const evaluated = accurate + sceneOnly + inaccurate;
  const unreviewed = totalFindings - evaluated - observe;
  const accuracyRate = evaluated > 0 ? accurate / evaluated : null;
  const partialAcceptanceRate = evaluated > 0 ? sceneOnly / evaluated : null;
  const effectiveAcceptanceRate = evaluated > 0 ? (accurate + sceneOnly) / evaluated : null;
  const falsePositiveRate = evaluated > 0 ? inaccurate / evaluated : null;
  const missDenominator = accurate + sceneOnly + totalMisses;
  const missRate = missDenominator > 0 ? totalMisses / missDenominator : null;
  const gapsTotal = accurate + sceneOnly + totalMisses;

  const stopLossAlerts: PilotStopLossAlert[] = [];
  if (
    evaluatedTaskFpRates.length >= 3 &&
    evaluatedTaskFpRates.slice(-3).every(rate => rate > 0.5)
  ) {
    stopLossAlerts.push('consecutive-high-fp');
  }
  if (highDisruptionSeen) stopLossAlerts.push('high-disruption');
  if (observations.length >= 10) stopLossAlerts.push('sample-cap-reached');

  let readiness: PilotReadiness;
  if (observations.length < 5 || evaluated < 8) {
    readiness = 'insufficient-samples';
  } else if ((falsePositiveRate ?? 0) > 0.4) {
    readiness = 'red';
  } else if (
    (accuracyRate ?? 0) >= 0.6 &&
    (effectiveAcceptanceRate ?? 0) >= 0.75 &&
    (falsePositiveRate ?? 0) <= 0.25
  ) {
    readiness = 'green';
  } else {
    readiness = 'yellow';
  }

  return {
    tasks: {
      total: observations.length,
      byHost,
      byCategory,
      withExplicitCorrection,
      selfReviewOnly,
      withFindings,
      withZeroFindings,
      withMisses,
      byDisruption,
    },
    findings: {
      total: totalFindings,
      evaluated,
      accurate,
      sceneOnly,
      inaccurate,
      observe,
      unreviewed,
      accuracyRate,
      partialAcceptanceRate,
      effectiveAcceptanceRate,
      falsePositiveRate,
      falsePositiveByKind,
    },
    misses: {
      total: totalMisses,
      tasksWithMisses: withMisses,
      missRate,
      byReason,
    },
    gaps: {
      total: gapsTotal,
      byKind,
      profileDimensions,
    },
    stopLossAlerts,
    readiness,
  };
}

function fmtRate(rate: number | null): string {
  return rate === null ? 'N/A' : `${(rate * 100).toFixed(1)}%`;
}

export function formatPilotSummary(summary: PilotSummary): string {
  const hostCounts = PILOT_HOSTS.map(h => `${h}=${summary.tasks.byHost[h]}`).join(', ');
  const catCounts = PILOT_CATEGORIES.map(c => `${c}=${summary.tasks.byCategory[c]}`).join(', ');
  const fpCounts = PILOT_FP_KINDS.map(k => `${k}=${summary.findings.falsePositiveByKind[k]}`).join(', ');
  const missReasons = PILOT_MISS_REASONS.map(r => `${r}=${summary.misses.byReason[r]}`).join(', ');
  const profileDims = PILOT_PROFILE_DIMENSIONS.map(d => `${d}=${summary.gaps.profileDimensions[d]}`).join(', ');
  const alerts = summary.stopLossAlerts.length ? summary.stopLossAlerts.join(', ') : 'none';

  return [
    'ZHE-11 Read-Only Pilot Summary',
    'Formal rules touched: 0 (read-only pilot)',
    `Readiness: ${summary.readiness}`,
    `Stop-loss alerts: ${alerts}`,
    '',
    `Tasks: ${summary.tasks.total} (explicit-correction=${summary.tasks.withExplicitCorrection}, self-review-only=${summary.tasks.selfReviewOnly}, with-findings=${summary.tasks.withFindings}, zero-findings=${summary.tasks.withZeroFindings}, with-misses=${summary.tasks.withMisses})`,
    `  By host: ${hostCounts}`,
    `  By category: ${catCounts}`,
    '',
    `Findings: total=${summary.findings.total}, evaluated=${summary.findings.evaluated}, observe=${summary.findings.observe}, unreviewed=${summary.findings.unreviewed}`,
    `  Verdicts: accurate=${summary.findings.accurate}, scene-only=${summary.findings.sceneOnly}, inaccurate=${summary.findings.inaccurate}`,
    `  Accuracy rate: ${fmtRate(summary.findings.accuracyRate)}`,
    `  Partial acceptance rate (scene-only): ${fmtRate(summary.findings.partialAcceptanceRate)}`,
    `  Effective acceptance rate (accurate+scene-only): ${fmtRate(summary.findings.effectiveAcceptanceRate)}`,
    `  False positive rate: ${fmtRate(summary.findings.falsePositiveRate)}`,
    `  False positive breakdown: ${fpCounts}`,
    '',
    `Misses: total=${summary.misses.total}, tasks-with-misses=${summary.misses.tasksWithMisses}, miss-rate=${fmtRate(summary.misses.missRate)}`,
    `  By reason: ${missReasons}`,
    '',
    `Gap matrix (real pain points=${summary.gaps.total}):`,
    `  rule=${summary.gaps.byKind.rule}, execution-gap=${summary.gaps.byKind.executionGap}, vocab-gap=${summary.gaps.byKind.vocabGap}, one-off=${summary.gaps.byKind.oneOff}, profile-total=${summary.gaps.byKind.profileTotal}`,
    `  ZHE-12 dimensions: ${profileDims}`,
  ].join('\n');
}

function readSnapshotFile(file: string): PilotObservation[] {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return [];
  if (stat.isSymbolicLink() || !stat.isFile() || stat.nlink !== 1 || stat.size > PILOT_MAX_FILE_BYTES) {
    throw new Error(ERR_STORE);
  }
  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  return validateSnapshot(parsed);
}

function writeSnapshotAtomic(file: string, observations: readonly PilotObservation[]): void {
  const pending = file + '.pending';
  const content = JSON.stringify({ version: 1, observations });
  if (Buffer.byteLength(content) > PILOT_MAX_FILE_BYTES) {
    throw new Error(ERR_STORE);
  }
  const fd = fs.openSync(pending, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(pending, file);
}

function withLock<T>(root: string, action: () => T): T {
  const lock = path.join(root, '.lock');
  try {
    fs.mkdirSync(lock, { mode: 0o700 });
  } catch {
    throw new PilotBusyError();
  }
  try {
    return action();
  } finally {
    fs.rmdirSync(lock);
  }
}

function rethrowSafe(error: unknown): never {
  if (error instanceof PilotIsolationError) throw error;
  if (error instanceof PilotBusyError) throw error;
  if (error instanceof PilotCapacityError) throw error;
  if (error instanceof PilotInvalidError) throw error;
  throw new Error(ERR_STORE);
}

export function pilotStore(pilotHome: string, env: NodeJS.ProcessEnv, cwd: string) {
  const file = path.join(pilotHome, 'observations.json');
  const pending = file + '.pending';

  function checkHome(): void {
    assertIsolatedPilotHome(pilotHome, env, cwd);
  }

  function readOnly(): PilotObservation[] {
    try {
      checkHome();
      const stat = fs.lstatSync(pilotHome, { throwIfNoEntry: false });
      if (!stat) return [];
      if (fs.lstatSync(pending, { throwIfNoEntry: false })) throw new PilotBusyError();
      return readSnapshotFile(file);
    } catch (error) {
      rethrowSafe(error);
    }
  }

  return {
    status() {
      try {
        checkHome();
        const stat = fs.lstatSync(pilotHome, { throwIfNoEntry: false });
        if (!stat) {
          return { pilotHome, initialized: false, taskCount: 0, capacity: PILOT_CAPACITY };
        }
        if (fs.lstatSync(pending, { throwIfNoEntry: false })) throw new PilotBusyError();
        const obs = readSnapshotFile(file);
        return {
          pilotHome,
          initialized: obs.length > 0 || fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined,
          taskCount: obs.length,
          capacity: PILOT_CAPACITY,
        };
      } catch (error) {
        rethrowSafe(error);
      }
    },

    record(input: unknown) {
      try {
        checkHome();
        const entry = validatePilotInput(input);
        fs.mkdirSync(pilotHome, { recursive: true, mode: 0o700 });
        checkHome();
        return withLock(pilotHome, () => {
          if (fs.lstatSync(pending, { throwIfNoEntry: false })) throw new PilotBusyError();
          const obs = readSnapshotFile(file);
          if (obs.some(item => item.taskId === entry.taskId)) {
            return {
              status: 'duplicate' as const,
              taskId: entry.taskId,
              index: obs.findIndex(item => item.taskId === entry.taskId) + 1,
              findingCount: entry.findings.length,
              reviewedCount: entry.reviews.length,
              missCount: entry.misses.length,
            };
          }
          if (obs.length >= PILOT_CAPACITY) {
            throw new PilotCapacityError();
          }
          obs.push(entry);
          writeSnapshotAtomic(file, obs);
          return {
            status: 'stored' as const,
            taskId: entry.taskId,
            index: obs.length,
            findingCount: entry.findings.length,
            reviewedCount: entry.reviews.length,
            missCount: entry.misses.length,
          };
        });
      } catch (error) {
        rethrowSafe(error);
      }
    },

    list() {
      return readOnly();
    },

    summary() {
      return summarizePilot(readOnly());
    },

    clear() {
      try {
        checkHome();
        const stat = fs.lstatSync(pilotHome, { throwIfNoEntry: false });
        if (!stat) return false;
        let removed = false;
        withLock(pilotHome, () => {
          if (fs.lstatSync(pending, { throwIfNoEntry: false })) throw new PilotBusyError();
          const fileStat = fs.lstatSync(file, { throwIfNoEntry: false });
          if (fileStat) {
            readSnapshotFile(file);
            fs.unlinkSync(file);
            removed = true;
          }
        });
        if (fs.readdirSync(pilotHome).length === 0) {
          fs.rmdirSync(pilotHome);
        }
        return removed;
      } catch (error) {
        rethrowSafe(error);
      }
    },
  };
}
