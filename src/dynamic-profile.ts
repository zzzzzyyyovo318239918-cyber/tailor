import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { homeDir, resolveTailorHome } from './store.js';

export const DYNAMIC_PROFILE_CARDS = ['background', 'collaboration', 'cognition', 'boundaries'] as const;
export const DYNAMIC_PROFILE_STATES = ['confirmed', 'observing', 'expired'] as const;
export const DYNAMIC_PROFILE_MAX_INPUT_BYTES = 8192;
export const DYNAMIC_PROFILE_MAX_OBSERVING_PER_CARD = 5;
export const DYNAMIC_PROFILE_NUDGE_THRESHOLD = 3;
const MAX_FILE_BYTES = 1024 * 1024;
export const DYNAMIC_PROFILE_ACTIONS = [
  'save',
  'retract',
  'observe',
  'accept',
  'rewrite-accept',
  'merge-accept',
  'reject',
  'ack-nudge',
] as const;
const PROFILE_STORE_FILE = 'dynamic-profile.json';

type Card = typeof DYNAMIC_PROFILE_CARDS[number];
type State = typeof DYNAMIC_PROFILE_STATES[number];
type Expiration = 'user-retracted' | 'superseded' | 'accepted' | 'rejected' | 'stale' | 'ai-updated';

export interface DynamicProfileNudge {
  updatesSinceAck: number;
  lastNotifiedAt?: string;
}

export const DYNAMIC_PROFILE_CATALOG = {
  cards: [
    {
      card: 'background', zh: '技术与领域背景', en: 'Technical and domain background',
      descriptionZh: '熟悉或不熟悉的领域、工具链和日常环境。',
      descriptionEn: 'Describe familiar and unfamiliar domains, tools and everyday environments.',
    },
    {
      card: 'collaboration', zh: '复杂任务与协作方式', en: 'Collaboration on complex tasks',
      descriptionZh: '如何拆解任务、分配自主空间、选择对齐时机。',
      descriptionEn: 'Describe how you break down work, delegate decisions and check in.',
    },
    {
      card: 'cognition', zh: '沟通与理解特点', en: 'Communication and understanding',
      descriptionZh: '哪些信息视角和密度有助于理解，避免重复刚性规则。',
      descriptionEn: 'Describe which perspectives and level of detail help you understand the work. Leave binding instructions to Rules.',
    },
    {
      card: 'boundaries', zh: '关注重点与敏感点', en: 'Priorities and sensitive areas',
      descriptionZh: '工作中在意的风险面与雷区，只写客观协作特征。',
      descriptionEn: 'Describe work risks and pitfalls that matter to you. Use observable facts and avoid personality labels.',
    },
  ],
} as const;

export interface DynamicProfileEntry {
  id: string;
  card: Card;
  text: string;
  state: State;
  sourceKind: 'user-explicit' | 'ai-suggestion';
  baseRevision: number;
  createdAt: string;
  originId?: string;
  basis?: string;
  derivedFrom?: string;
  derivedFromIds?: string[];
  expiredAt?: string;
  expireReason?: Expiration;
}

interface Disk {
  version: 2;
  revisions: Record<Card, number>;
  nudge?: DynamicProfileNudge;
  entries: DynamicProfileEntry[];
}

function emptyProfile(): Disk {
  return { version: 2, revisions: { background: 0, collaboration: 0, cognition: 0, boundaries: 0 }, entries: [] };
}

type Status = 'uninitialized' | 'ready' | 'legacy' | 'unavailable';
const NOTES: Record<Status, string> = {
  uninitialized: 'No profile yet. Reading does not create a file.',
  ready: 'Isolated profile. No rule or sync permissions.',
  legacy: 'Version 1 profile is read-only. Archive it manually with user approval before using v2.',
  unavailable: 'Dynamic profile data invalid or unavailable.',
};

function project(status: Status, disk = emptyProfile()) {
  const totals = { total: disk.entries.length, confirmed: 0, observing: 0, expired: 0 };
  for (const entry of disk.entries) totals[entry.state]++;
  const updatesSinceAck = disk.nudge?.updatesSinceAck ?? 0;
  const nudge = {
    updatesSinceAck,
    threshold: DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    shouldNudge: updatesSinceAck >= DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    ...(disk.nudge?.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
  };
  return {
    ...disk,
    version: status === 'legacy' ? 1 : disk.version,
    status,
    note: NOTES[status],
    totals,
    nudge,
    catalog: DYNAMIC_PROFILE_CATALOG,
    writeEnabled: false as const,
    grants: [] as never[],
  };
}
export type DynamicProfileUiSnapshot = ReturnType<typeof project>;

const FORMAL_MARKERS = [
  'config.json',
  'events.jsonl',
  'rules',
  'candidates',
  'legacy',
  'observations.json',
] as const;

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const ERR_ISOLATION = 'Dynamic profile path must stay isolated from Tailor and pilot homes.';
const ERR_INVALID = 'Invalid dynamic profile input.';
const ERR_SELF_VALIDATION = 'Self-validation evidence rejected.';
const ERR_OBSERVE_VOICE = 'Profile observations must describe objective work context, not behavior rules or personality labels.';
const ERR_BUSY = 'Dynamic profile store busy or interrupted.';
const ERR_CAPACITY = 'Dynamic profile capacity reached.';
const ERR_STORE = 'Dynamic profile data invalid or unavailable.';
export const PROFILE_CONFLICT = 'Dynamic profile changed. Refresh and review before saving.';

class ProfileError extends Error {}
class ProfileIsolationError extends ProfileError {
  constructor() { super(ERR_ISOLATION); }
}
export class ProfileInvalidError extends ProfileError {
  constructor() { super(ERR_INVALID); }
}
class ProfileBusyError extends ProfileError {
  constructor() { super(ERR_BUSY); }
}

export function profileErrorMessage(error: unknown): string {
  return error instanceof ProfileError ? error.message : ERR_STORE;
}

function check(condition: unknown, message = ERR_INVALID): asserts condition {
  if (!condition) throw new ProfileError(message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function requireAllowedKeys(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): Record<string, unknown> {
  if (!isPlainObject(value)) throw new ProfileInvalidError();
  const keys = Reflect.ownKeys(value);
  const allowed = new Set([...required, ...optional]);
  if (keys.some(k => typeof k !== 'string' || !allowed.has(k))) {
    throw new ProfileInvalidError();
  }
  for (const req of required) {
    if (!Object.hasOwn(value, req)) throw new ProfileInvalidError();
  }
  return value;
}

function choice<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ProfileInvalidError();
  }
  return value as T;
}

function requireUuidV4(value: unknown): string {
  if (typeof value !== 'string' || !UUID_V4_RE.test(value)) {
    throw new ProfileInvalidError();
  }
  return value;
}

// Conservative local checks. Callers must still supply a redacted, objective summary.
const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w-]{8,}|AKIA[A-Z0-9]{16}|\bBearer\s+\S+|(?:password|passwd|secret|token|api[_ -]?key|密码|密钥|口令|令牌)["']?\s*[:=：]\s*\S|(?:原话|原文|逐字引用|verbatim|raw quote)\s*[:：]|(?:https?|ssh):\/\/[^/\s:@]+:[^/\s@]+@/iu;
const SELF_EVIDENCE = /profile-induced|self-rating|\bsilence\b|(?:my|ai|model) (?:own )?(?:output|self-assessment)|user (?:did not object|was silent|remained silent)|(?:用户|对方)(?:保持)?(?:沉默|没(?:有)?反对|未反对|未回应)|(?:AI|模型)\s*(?:自评|(?:自身|自己的)?输出)|画像诱导/iu;
const DIRECTIVE_VOICE = /(?:^|[\s，。；、,.;!！?？])(?:(?:请|以后|今后|每次|始终|永远|一律|回复时|回答时|修改前|部署前|提交前|执行前)?(?:必须|务必|严禁|禁止|不得|切勿)|不要(?:擅自|直接|自行|自动|跳过|修改|覆盖|删除|提交|推送|回复|忽略|编造)|永远不要|每次都要|务必先|必须先)|\b(?:always|never|must(?:\s+not)?|do\s+not|don't|forbid(?:den)?|prohibit(?:ed)?)\s+(?:run|ask|use|reply|respond|answer|write|edit|modify|delete|push|commit|skip|confirm|check|start|include|omit|avoid|show|explain|output|sync|format|keep|follow|provide|tell|report|send|create|change|touch|overwrite|give|make)\b/iu;
const PERSONALITY_LABEL = /(?:完美主义|控制欲|强迫症|玻璃心|急躁型|谨慎型|风险厌恶型|内向型|外向型|高敏感人格|性格(?:急躁|敏感|内向|外向|固执|挑剔|多疑|完美)|人格特质|心理特征|\bMBTI\b|\b(?:INTJ|ENTJ|INFJ|ENFJ|INTP|ENTP|INFP|ENFP|ISTJ|ISFJ|ESTJ|ESFJ|ISTP|ISFP|ESTP|ESFP)\b)/iu;

function cleanText(value: unknown, limit = 400): string {
  check(typeof value === 'string');
  const text = value.replace(/\r\n?/g, '\n').trim();
  check(text.length && [...text].length <= limit);
  check(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u.test(text));
  check(!SECRET.test(text.normalize('NFKC')));
  return text;
}

function objectiveObservationText(value: unknown): string {
  const text = cleanText(value);
  const normalized = text.normalize('NFKC');
  check(!DIRECTIVE_VOICE.test(normalized) && !PERSONALITY_LABEL.test(normalized), ERR_OBSERVE_VOICE);
  return text;
}

function objectiveBasis(value: unknown): string {
  const basis = cleanText(value, 120);
  check(!SELF_EVIDENCE.test(basis), ERR_SELF_VALIDATION);
  return basis;
}

function revision(value: unknown): number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
  return value;
}

function requireUuidV4List(value: unknown): string[] {
  check(Array.isArray(value) && value.length >= 2 && value.length <= 10);
  const ids = value.map(item => requireUuidV4(item));
  check(new Set(ids).size === ids.length);
  return ids;
}

function parseAction(input: unknown) {
  check(isPlainObject(input));
  const action = choice(input.action, DYNAMIC_PROFILE_ACTIONS);
  if (action === 'ack-nudge') {
    requireAllowedKeys(input, ['action']);
    return { action: 'ack-nudge' as const };
  }
  const card = choice(input.card, DYNAMIC_PROFILE_CARDS);
  const baseRevision = revision(input.baseRevision);
  const common = ['action', 'card', 'baseRevision'];
  if (action === 'observe') {
    requireAllowedKeys(input, [...common, 'originId', 'basis', 'text'], ['supersedesId']);
    return {
      action,
      card,
      baseRevision,
      text: objectiveObservationText(input.text),
      basis: objectiveBasis(input.basis),
      originId: requireUuidV4(input.originId),
      supersedesId: Object.hasOwn(input, 'supersedesId') ? requireUuidV4(input.supersedesId) : undefined,
    };
  }
  common.push('explicitConfirmation');
  check(input.explicitConfirmation === true);
  if (action === 'save') {
    requireAllowedKeys(input, [...common, 'text'], ['restoreId']);
    return {
      action,
      card,
      baseRevision,
      text: cleanText(input.text),
      restoreId: Object.hasOwn(input, 'restoreId') ? requireUuidV4(input.restoreId) : undefined,
    };
  }
  if (action === 'merge-accept') {
    requireAllowedKeys(input, [...common, 'ids', 'text']);
    return {
      action,
      card,
      baseRevision,
      ids: requireUuidV4List(input.ids),
      text: cleanText(input.text),
    };
  }
  requireAllowedKeys(input, [...common, 'id', ...(action === 'rewrite-accept' ? ['text'] : [])]);
  return {
    action,
    card,
    baseRevision,
    id: requireUuidV4(input.id),
    text: action === 'rewrite-accept' ? cleanText(input.text) : undefined,
  };
}

function validDate(value: unknown): boolean {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

function validateStoredEntry(raw: unknown): DynamicProfileEntry {
  check(isPlainObject(raw));
  const ai = choice(raw.sourceKind, ['user-explicit', 'ai-suggestion']) === 'ai-suggestion';
  const expired = choice(raw.state, DYNAMIC_PROFILE_STATES) === 'expired';
  const fields = ['id', 'card', 'text', 'sourceKind', 'state', 'createdAt', 'baseRevision'];
  if (ai) fields.push('basis', 'originId');
  if (expired) fields.push('expiredAt', 'expireReason');
  requireAllowedKeys(raw, fields, ai ? [] : ['derivedFrom', 'derivedFromIds']);
  requireUuidV4(raw.id);
  choice(raw.card, DYNAMIC_PROFILE_CARDS);
  revision(raw.baseRevision);
  check(validDate(raw.createdAt) && cleanText(raw.text) === raw.text);
  if (ai) {
    requireUuidV4(raw.originId);
    check(objectiveBasis(raw.basis) === raw.basis);
  } else {
    const hasSingle = Object.hasOwn(raw, 'derivedFrom');
    const hasMulti = Object.hasOwn(raw, 'derivedFromIds');
    check(!(hasSingle && hasMulti));
    if (hasSingle) requireUuidV4(raw.derivedFrom);
    if (hasMulti) requireUuidV4List(raw.derivedFromIds);
  }
  if (expired) {
    check(validDate(raw.expiredAt));
    choice(raw.expireReason, ai ? ['accepted', 'rejected', 'stale', 'ai-updated'] : ['user-retracted', 'superseded']);
  } else {
    check(raw.state === (ai ? 'observing' : 'confirmed'));
  }
  return raw as unknown as DynamicProfileEntry;
}

// Check the append order and all references before exposing any part of a document.
function validateDisk(value: unknown): Disk {
  const obj = requireAllowedKeys(value, ['version', 'revisions', 'entries'], ['nudge']);
  check(obj.version === 2 && Array.isArray(obj.entries));
  const revisions = requireAllowedKeys(obj.revisions, DYNAMIC_PROFILE_CARDS);
  const disk = emptyProfile();
  if (Object.hasOwn(obj, 'nudge')) {
    const nudgeObj = requireAllowedKeys(obj.nudge, ['updatesSinceAck'], ['lastNotifiedAt']);
    const updatesSinceAck = revision(nudgeObj.updatesSinceAck);
    const hasLast = Object.hasOwn(nudgeObj, 'lastNotifiedAt');
    if (hasLast) check(validDate(nudgeObj.lastNotifiedAt));
    disk.nudge = {
      updatesSinceAck,
      ...(hasLast ? { lastNotifiedAt: nudgeObj.lastNotifiedAt as string } : {}),
    };
  }
  const seen = new Map<string, DynamicProfileEntry>();
  const origins = new Set<string>();
  const accepted = new Set<string>();
  const lastUser = new Map<Card, DynamicProfileEntry>();
  const observingCount: Record<Card, number> = { background: 0, collaboration: 0, cognition: 0, boundaries: 0 };
  for (const raw of obj.entries) {
    const e = validateStoredEntry(raw);
    const { card, baseRevision } = e;
    check(!seen.has(e.id) && baseRevision <= revision(revisions[card]));
    if (e.sourceKind === 'ai-suggestion') {
      const key = card + ':' + e.originId;
      check(!origins.has(key));
      origins.add(key);
      if (e.state === 'observing') {
        check(baseRevision === revisions[card]);
        observingCount[card]++;
        check(observingCount[card] <= DYNAMIC_PROFILE_MAX_OBSERVING_PER_CARD);
      }
      if (e.expireReason === 'stale') check(baseRevision < Number(revisions[card]));
      if (e.expireReason === 'ai-updated') check(baseRevision <= Number(revisions[card]));
      if (e.expireReason === 'accepted') accepted.add(e.id);
    } else {
      const prev = lastUser.get(card);
      check(prev?.state !== 'confirmed' && baseRevision === disk.revisions[card]);
      if (e.derivedFrom) {
        const source = seen.get(e.derivedFrom);
        check(source && source.card === card && source.state === 'expired');
        if (source.sourceKind === 'ai-suggestion') {
          check(source.baseRevision === baseRevision && accepted.delete(source.id));
        }
      }
      if (e.derivedFromIds) {
        for (const sourceId of e.derivedFromIds) {
          const source = seen.get(sourceId);
          check(
            source &&
            source.card === card &&
            source.sourceKind === 'ai-suggestion' &&
            source.state === 'expired' &&
            source.baseRevision === baseRevision &&
            accepted.delete(source.id),
          );
        }
      }
      disk.revisions[card] += e.expireReason === 'user-retracted' ? 2 : 1;
      lastUser.set(card, e);
    }
    seen.set(e.id, e);
    disk.entries.push(e);
  }
  check(accepted.size === 0);
  for (const card of DYNAMIC_PROFILE_CARDS) {
    check(disk.revisions[card] === revision(revisions[card]) && lastUser.get(card)?.expireReason !== 'superseded');
  }
  return disk;
}

function normalizeForCompare(target: string): string {
  const resolved = path.resolve(target);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function canonicalIfExists(target: string): string {
  // Resolve the existing ancestor even when the final directory does not exist.
  let parent = path.resolve(target);
  while (!fs.lstatSync(parent, { throwIfNoEntry: false })) {
    const next = path.dirname(parent);
    if (next === parent) throw new ProfileIsolationError();
    parent = next;
  }
  return path.resolve(fs.realpathSync.native(parent), path.relative(parent, target));
}

function isSameOrInside(candidate: string, base: string): boolean {
  const a = normalizeForCompare(candidate);
  const b = normalizeForCompare(base);
  if (a === b) return true;
  const rel = path.relative(b, a);
  return rel !== '' && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

export function resolveDynamicProfileHome(
  profileHomeArg: string | undefined,
  env: NodeJS.ProcessEnv,
  cwd: string,
): string {
  if (profileHomeArg !== undefined) {
    if (profileHomeArg.trim() === '') throw new ProfileIsolationError();
    return path.resolve(cwd, profileHomeArg);
  }
  if (env.TAILOR_PROFILE_HOME && env.TAILOR_PROFILE_HOME.trim() !== '') {
    return path.resolve(cwd, env.TAILOR_PROFILE_HOME);
  }
  return path.join(homeDir(env), '.tailor-profile');
}

export function assertIsolatedDynamicProfileHome(
  profileHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  formalHome?: string,
): void {
  if (!profileHome || !path.isAbsolute(profileHome)) {
    throw new ProfileIsolationError();
  }
  const stat = fs.lstatSync(profileHome, { throwIfNoEntry: false });
  if (stat) {
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new ProfileIsolationError();
    }
    for (const marker of FORMAL_MARKERS) {
      if (fs.lstatSync(path.join(profileHome, marker), { throwIfNoEntry: false })) {
        throw new ProfileIsolationError();
      }
    }
  }

  const profileCandidates = [path.resolve(profileHome), canonicalIfExists(profileHome)];
  const blockedHomes = [
    ...(formalHome ? [path.resolve(cwd, formalHome)] : []),
    resolveTailorHome(undefined, env, cwd),
    path.join(homeDir(env), '.tailor'),
    path.join(homeDir(env), '.tailor-pilot'),
    ...(env.TAILOR_PILOT_HOME && env.TAILOR_PILOT_HOME.trim() !== ''
      ? [path.resolve(cwd, env.TAILOR_PILOT_HOME)]
      : []),
  ].flatMap(dir => [path.resolve(dir), canonicalIfExists(dir)]);

  for (const p of profileCandidates) {
    for (const blocked of blockedHomes) {
      if (isSameOrInside(p, blocked) || isSameOrInside(blocked, p)) {
        throw new ProfileIsolationError();
      }
    }
  }
}

type ApplyResult =
  | {
    id: string;
    card: Card;
    revision: number;
    updatesSinceAck?: number;
    shouldNudge?: boolean;
  }
  | {
    action: 'ack-nudge';
    updatesSinceAck: 0;
    lastNotifiedAt?: string;
  };

function resetNudgeCount(disk: Disk): void {
  if (!disk.nudge) return;
  disk.nudge = {
    updatesSinceAck: 0,
    ...(disk.nudge.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
  };
}

function transition(disk: Disk, change: Exclude<ReturnType<typeof parseAction>, { action: 'ack-nudge' }>, now: string): ApplyResult {
  const { action, card, baseRevision } = change;
  check(baseRevision === disk.revisions[card], PROFILE_CONFLICT);
  const entries = disk.entries.filter(e => e.card === card);
  const current = entries.find(e => e.state === 'confirmed');
  const expire = (entry: DynamicProfileEntry, reason: Expiration) => {
    entry.state = 'expired';
    entry.expiredAt = now;
    entry.expireReason = reason;
  };

  const base = { id: randomUUID(), createdAt: now, card, baseRevision };
  if (action === 'observe') {
    check(!entries.some(e => e.originId === change.originId), 'Duplicate profile observation.');
    const activeObserving = entries.filter(e => e.state === 'observing');
    if (change.supersedesId) {
      const target = activeObserving.find(
        e => e.id === change.supersedesId && e.sourceKind === 'ai-suggestion' && e.baseRevision === baseRevision,
      );
      check(target, PROFILE_CONFLICT);
      expire(target, 'ai-updated');
    } else {
      check(activeObserving.length < DYNAMIC_PROFILE_MAX_OBSERVING_PER_CARD, 'Dynamic profile card observation limit reached.');
    }
    disk.entries.push({
      ...base,
      sourceKind: 'ai-suggestion',
      state: 'observing',
      text: change.text,
      basis: change.basis,
      originId: change.originId,
    });
    const updatesSinceAck = (disk.nudge?.updatesSinceAck ?? 0) + 1;
    disk.nudge = {
      updatesSinceAck,
      ...(disk.nudge?.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
    };
    return {
      id: base.id,
      card,
      revision: disk.revisions[card],
      updatesSinceAck,
      shouldNudge: updatesSinceAck >= DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    };
  }

  let id: string;
  if (action === 'retract') {
    check(current && current.id === change.id, PROFILE_CONFLICT);
    expire(current, 'user-retracted');
    id = current.id;
  } else {
    let text: string;
    let derivedFrom: string | undefined;
    let derivedFromIds: string[] | undefined;
    if (action === 'save') {
      if (change.restoreId) {
        check(entries.some(e => e.id === change.restoreId && e.sourceKind === 'user-explicit' &&
          e.state === 'expired'), PROFILE_CONFLICT);
        derivedFrom = change.restoreId;
      }
      text = change.text;
    } else if (action === 'merge-accept') {
      const selected = change.ids.map(targetId =>
        entries.find(
          e => e.id === targetId && e.state === 'observing' && e.sourceKind === 'ai-suggestion' && e.baseRevision === baseRevision,
        ),
      );
      check(selected.every((item): item is DynamicProfileEntry => !!item), PROFILE_CONFLICT);
      for (const candidate of selected) expire(candidate, 'accepted');
      text = change.text;
      derivedFromIds = change.ids;
    } else {
      const candidate = entries.find(e => e.id === change.id && e.state === 'observing');
      check(candidate && candidate.baseRevision === baseRevision, PROFILE_CONFLICT);
      if (action === 'reject') {
        expire(candidate, 'rejected');
        resetNudgeCount(disk);
        return { id: candidate.id, card, revision: disk.revisions[card] };
      }
      text = change.text ?? candidate.text;
      derivedFrom = candidate.id;
      expire(candidate, 'accepted');
    }
    if (current) expire(current, 'superseded');
    disk.entries.push({
      ...base,
      sourceKind: 'user-explicit',
      state: 'confirmed',
      text,
      ...(derivedFrom ? { derivedFrom } : {}),
      ...(derivedFromIds ? { derivedFromIds } : {}),
    });
    id = base.id;
  }
  disk.revisions[card]++;
  for (const e of entries) if (e.state === 'observing') expire(e, 'stale');
  resetNudgeCount(disk);
  return { id, card, revision: disk.revisions[card] };
}

function readDiskState(file: string): Disk | 'legacy' | null {
  if (fs.lstatSync(file + '.pending', { throwIfNoEntry: false })) throw new ProfileBusyError();
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  check(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.size <= MAX_FILE_BYTES, ERR_STORE);
  try {
    const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
    if (isPlainObject(raw) && raw.version === 1) return 'legacy';
    return validateDisk(raw);
  } catch {
    throw new ProfileError(ERR_STORE);
  }
}

function writeDiskState(file: string, disk: Disk): void {
  const content = JSON.stringify(disk);
  check(Buffer.byteLength(content) <= MAX_FILE_BYTES, ERR_CAPACITY);
  const pending = file + '.pending';
  const fd = fs.openSync(pending, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(pending, file);
}

function withLock<T>(dir: string, action: () => T): T {
  const lock = path.join(dir, '.lock');
  try {
    fs.mkdirSync(lock, { mode: 0o700 });
  } catch {
    throw new ProfileBusyError();
  }
  try {
    return action();
  } finally {
    fs.rmdirSync(lock);
  }
}

export function dynamicProfileStore(profileHome: string, env: NodeJS.ProcessEnv, cwd: string, formalHome?: string) {
  const verify = () => assertIsolatedDynamicProfileHome(profileHome, env, cwd, formalHome);
  verify();
  const file = path.join(profileHome, PROFILE_STORE_FILE);

  function snapshot(): DynamicProfileUiSnapshot {
    verify();
    const disk = readDiskState(file);
    if (disk === 'legacy') return project('legacy');
    return disk ? project('ready', disk) : project('uninitialized');
  }

  function apply(input: unknown, now = Date.now()): ApplyResult {
    const change = parseAction(input);
    check(Buffer.byteLength(JSON.stringify(input)) <= DYNAMIC_PROFILE_MAX_INPUT_BYTES);
    verify();
    // Don't create an empty home on a stale action, or a lock inside a legacy store.
    const existing = readDiskState(file);
    check(existing !== 'legacy', NOTES.legacy);
    if (change.action === 'ack-nudge') {
      if (!existing) return { action: 'ack-nudge', updatesSinceAck: 0 };
      const nowIso = new Date(now).toISOString();
      return withLock(profileHome, () => {
        verify();
        const disk = readDiskState(file);
        check(disk !== 'legacy', NOTES.legacy);
        if (!disk) return { action: 'ack-nudge', updatesSinceAck: 0 };
        disk.nudge = { updatesSinceAck: 0, lastNotifiedAt: nowIso };
        writeDiskState(file, disk);
        return { action: 'ack-nudge', updatesSinceAck: 0, lastNotifiedAt: nowIso };
      });
    }
    if (!existing) {
      check(change.baseRevision === 0 && ((change.action === 'observe' && !change.supersedesId) ||
        (change.action === 'save' && !change.restoreId)), PROFILE_CONFLICT);
    }
    fs.mkdirSync(profileHome, { recursive: true, mode: 0o700 });
    verify();
    return withLock(profileHome, () => {
      verify();
      const disk = readDiskState(file) ?? emptyProfile();
      check(disk !== 'legacy', NOTES.legacy);
      const result = transition(disk, change, new Date(now).toISOString());
      writeDiskState(file, disk);
      return result;
    });
  }
  return { snapshot, apply };
}

export function buildDynamicProfileUiSnapshot(
  env: NodeJS.ProcessEnv, cwd: string, formalHome?: string,
): DynamicProfileUiSnapshot {
  try {
    return dynamicProfileStore(resolveDynamicProfileHome(undefined, env, cwd), env, cwd, formalHome).snapshot();
  } catch {
    return project('unavailable');
  }
}
