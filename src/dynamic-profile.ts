import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { homeDir, resolveTailorHome } from './store.js';

export const DYNAMIC_PROFILE_CARDS = ['background', 'collaboration', 'cognition', 'boundaries'] as const;
export const DYNAMIC_PROFILE_ZONES = ['user', 'ai'] as const;
export const DYNAMIC_PROFILE_ACTORS = ['user', 'ai'] as const;
export const DYNAMIC_PROFILE_STATES = ['active', 'history'] as const;
export const DYNAMIC_PROFILE_MAX_ZONE_BYTES = 600;
export const DYNAMIC_PROFILE_MAX_USER_POOL_BYTES = 1800;
export const DYNAMIC_PROFILE_MAX_AI_POOL_BYTES = 1800;
export const DYNAMIC_PROFILE_MAX_TOTAL_ACTIVE_BYTES = 3600;
export const DYNAMIC_PROFILE_MAX_BASIS_BYTES = 360;
export const DYNAMIC_PROFILE_MAX_INPUT_BYTES = 8192;
export const DYNAMIC_PROFILE_NUDGE_THRESHOLD = 3;
const MAX_FILE_BYTES = 1024 * 1024;
export const DYNAMIC_PROFILE_PANEL_ACTIONS = [
  'user-save',
  'user-clear',
  'ai-save',
  'ai-clear',
] as const;
export const DYNAMIC_PROFILE_ACTIONS = [
  'user-save',
  'user-clear',
  'ai-update',
  'ai-save',
  'ai-clear',
  'ack-nudge',
] as const;
const PROFILE_STORE_FILE = 'dynamic-profile.json';

type Card = typeof DYNAMIC_PROFILE_CARDS[number];
type Zone = typeof DYNAMIC_PROFILE_ZONES[number];
type Actor = typeof DYNAMIC_PROFILE_ACTORS[number];
type State = typeof DYNAMIC_PROFILE_STATES[number];
type UserArchiveReason = 'user-updated' | 'user-cleared';
type AiArchiveReason = 'ai-updated' | 'user-edited' | 'user-cleared';
type ArchiveReason = UserArchiveReason | AiArchiveReason;

export interface CardRevisions {
  user: number;
  ai: number;
}

export interface DynamicProfileNudge {
  updatesSinceAck: number;
  lastNotifiedAt?: string;
}

export interface DynamicProfileBudget {
  zoneMaxBytes: number;
  userPoolBytes: number;
  userPoolMaxBytes: number;
  aiPoolBytes: number;
  aiPoolMaxBytes: number;
  totalActiveBytes: number;
  totalActiveMaxBytes: number;
  basisMaxBytes: number;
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
  zone: Zone;
  actor: Actor;
  state: State;
  text: string;
  baseRevision: number;
  createdAt: string;
  originId?: string;
  basis?: string;
  derivedFrom?: string;
  archivedAt?: string;
  archiveReason?: ArchiveReason;
}

interface Disk {
  version: 3;
  revisions: Record<Card, CardRevisions>;
  nudge?: DynamicProfileNudge;
  entries: DynamicProfileEntry[];
}

function emptyRevisions(): Record<Card, CardRevisions> {
  return {
    background: { user: 0, ai: 0 },
    collaboration: { user: 0, ai: 0 },
    cognition: { user: 0, ai: 0 },
    boundaries: { user: 0, ai: 0 },
  };
}

function emptyProfile(): Disk {
  return { version: 3, revisions: emptyRevisions(), entries: [] };
}

function computePoolBytes(
  entries: readonly DynamicProfileEntry[],
  excludeCard?: Card,
  excludeZone?: Zone,
): { userPoolBytes: number; aiPoolBytes: number } {
  let userPoolBytes = 0;
  let aiPoolBytes = 0;
  for (const entry of entries) {
    if (entry.state !== 'active') continue;
    if (excludeCard && excludeZone && entry.card === excludeCard && entry.zone === excludeZone) continue;
    const bytes = Buffer.byteLength(entry.text, 'utf8');
    if (entry.zone === 'user') userPoolBytes += bytes;
    else aiPoolBytes += bytes;
  }
  return { userPoolBytes, aiPoolBytes };
}

function buildBudget(entries: readonly DynamicProfileEntry[]): DynamicProfileBudget {
  const { userPoolBytes, aiPoolBytes } = computePoolBytes(entries);
  return {
    zoneMaxBytes: DYNAMIC_PROFILE_MAX_ZONE_BYTES,
    userPoolBytes,
    userPoolMaxBytes: DYNAMIC_PROFILE_MAX_USER_POOL_BYTES,
    aiPoolBytes,
    aiPoolMaxBytes: DYNAMIC_PROFILE_MAX_AI_POOL_BYTES,
    totalActiveBytes: userPoolBytes + aiPoolBytes,
    totalActiveMaxBytes: DYNAMIC_PROFILE_MAX_TOTAL_ACTIVE_BYTES,
    basisMaxBytes: DYNAMIC_PROFILE_MAX_BASIS_BYTES,
  };
}

type Status = 'uninitialized' | 'ready' | 'legacy' | 'unavailable';
const NOTES: Record<Status, string> = {
  uninitialized: 'No profile yet. Reading does not create a file.',
  ready: 'Isolated v3 dual-zone profile. No rule or sync permissions.',
  legacy: 'Legacy profile (v1/v2) is read-only. Archive it manually with user approval before using v3.',
  unavailable: 'Dynamic profile data invalid or unavailable.',
};

function project(status: Status, disk = emptyProfile(), legacyVersion?: 1 | 2) {
  const totals = { total: disk.entries.length, active: 0, activeUser: 0, activeAi: 0, history: 0 };
  for (const entry of disk.entries) {
    if (entry.state === 'active') {
      totals.active++;
      if (entry.zone === 'user') totals.activeUser++;
      else totals.activeAi++;
    } else {
      totals.history++;
    }
  }
  const updatesSinceAck = disk.nudge?.updatesSinceAck ?? 0;
  const nudge = {
    updatesSinceAck,
    threshold: DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    shouldNudge: updatesSinceAck >= DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    ...(disk.nudge?.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
  };
  return {
    ...disk,
    version: status === 'legacy' ? (legacyVersion ?? 1) : disk.version,
    status,
    note: NOTES[status],
    totals,
    budget: buildBudget(disk.entries),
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
const ERR_BYTE_LIMIT = 'Dynamic profile byte limit exceeded.';
const ERR_POOL_LIMIT = 'Dynamic profile pool byte budget exceeded.';
const ERR_SELF_VALIDATION = 'Self-validation evidence rejected.';
const ERR_AI_VOICE = 'AI auto-profile entries must be objective statements, not directives, AI constraints, or personality labels.';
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

// Conservative local checks. Callers must still supply a redacted, objective statement.
const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w-]{8,}|AKIA[A-Z0-9]{16}|\bBearer\s+\S+|(?:password|passwd|secret|token|api[_ -]?key|密码|密钥|口令|令牌)["']?\s*[:=：]\s*\S|(?:原话|原文|逐字引用|verbatim|raw quote)\s*[:：]|(?:https?|ssh):\/\/[^/\s:@]+:[^/\s@]+@/iu;
const SELF_EVIDENCE = /profile-induced|self-rating|\bsilence\b|(?:my|ai|model) (?:own )?(?:output|self-assessment)|user (?:did not object|was silent|remained silent)|(?:用户|对方)(?:保持)?(?:沉默|没(?:有)?反对|未反对|未回应)|(?:AI|模型)\s*(?:自评|(?:自身|自己的)?输出)|画像诱导/iu;

// Strengthened 3-category guardrail applied ONLY to ai-update.
const EXPLICIT_DIRECTIVE_VOICE = /(?:必须|务必|严禁|禁止|不得(?!而知|不)|切勿|请勿|一律|永远不要|每次都要|(?:不要|别)(?:擅自|直接|自行|自动|跳过|修改|覆盖|删除|提交|推送|回复|忽略|编造|执行|输出|使用|猜测|假设))|\b(?:always|(?<!(?:\b(?:has|have|had)|['’](?:s|ve|d))\s+)never|must(?:\s+not)?|do\s+not|don't|forbid(?:den)?|prohibit(?:ed)?)\s+(?:run|ask|use|reply|respond|answer|write|edit|modify|delete|push|commit|skip|confirm|check|start|include|omit|avoid|show|explain|output|sync|format|keep|follow|provide|tell|report|send|create|change|touch|overwrite|give|make|summarize|list|deploy|execute|alter|update|remove|add|put|place|open|close|read|print)\b/iu;
const IMPLICIT_AI_DIRECTIVE_VOICE = /(?:^|[\s，。；、,.;!！?？：:])(?:请先|请(?:在|把|将|用|给|帮|保持|确保|注意|遵循|优先|避免|列出|总结|回复|回答|检查|确认|说明|提供)|(?:回复|回答|输出|总结|解释|修改|编辑|改动|提交|部署|执行)(?:前|时)(?:先|要|需|应|应该|应当|需要|记得|确保|保持)|应当|应该|需要(?:先|在|把|主动|每次|统一|保持|确保|列出|总结|检查|确认|回复|回答|输出))|(?:AI|人工智能|助手|模型|智能体|agent)\s*(?:要|应该|应当|应(?![用对急变答邀聘试])|需|需要|必须|务必|不要|不得|禁止|先|主动|始终|永远|每次)|\b(?:ai|assistant|model|agent)\s+(?:must|should|shall|will|needs?\s+to|has\s+to|ought\s+to|cannot|can't|won't|is\s+required\s+to)\b|\b(?:should|need\s+to|needs\s+to|ought\s+to|please|make\s+sure\s+to|remember\s+to|be\s+sure\s+to)\s+(?:always\s+|never\s+|first\s+)?(?:run|ask|use|reply|respond|answer|write|edit|modify|delete|push|commit|skip|confirm|check|start|include|omit|avoid|show|explain|output|sync|format|keep|follow|provide|tell|report|send|create|change|touch|overwrite|give|make|summarize|list|deploy|execute|review|verify|lead|prioritize)\b/iu;
const PERSONALITY_LABEL = /(?:完美主义|控制欲|强迫症|玻璃心|讨好型|回避型|焦虑型|抑郁型|躁狂型|自恋型|反社会|急躁型|谨慎型|风险厌恶型|内向型|外向型|高敏感(?:人格|性格)|九型人格|性格(?:急躁|敏感|内向|外向|固执|挑剔|多疑|完美|强势|软弱|温和|偏执)|人格(?:特质|特征|类型|缺陷|障碍)|心理(?:特征|特质|画像|问题|倾向|障碍)|情绪化|偏执狂|\bMBTI\b|\bEnneagram\b|\b(?:perfectionist|perfectionism|control\s+freak|introvert(?:ed)?|extrovert(?:ed)?|neurotic(?:ism)?|narcissist(?:ic)?|obsessive(?:-compulsive)?|personality\s+(?:type|trait|disorder))\b|\b(?:INTJ|ENTJ|INFJ|ENFJ|INTP|ENTP|INFP|ENFP|ISTJ|ISFJ|ESTJ|ESFJ|ISTP|ISFP|ESTP|ESFP)\b)/iu;

function cleanText(value: unknown, maxBytes = DYNAMIC_PROFILE_MAX_ZONE_BYTES): string {
  check(typeof value === 'string');
  const text = value.replace(/\r\n?/g, '\n').trim();
  const bytes = Buffer.byteLength(text, 'utf8');
  check(bytes >= 1);
  check(bytes <= maxBytes, ERR_BYTE_LIMIT);
  check(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u.test(text));
  check(!SECRET.test(text.normalize('NFKC')));
  return text;
}

function objectiveAiText(value: unknown): string {
  const text = cleanText(value, DYNAMIC_PROFILE_MAX_ZONE_BYTES);
  const normalized = text.normalize('NFKC');
  check(
    !EXPLICIT_DIRECTIVE_VOICE.test(normalized) &&
    !IMPLICIT_AI_DIRECTIVE_VOICE.test(normalized) &&
    !PERSONALITY_LABEL.test(normalized),
    ERR_AI_VOICE,
  );
  return text;
}

function objectiveBasis(value: unknown): string {
  const basis = cleanText(value, DYNAMIC_PROFILE_MAX_BASIS_BYTES);
  check(!SELF_EVIDENCE.test(basis.normalize('NFKC')), ERR_SELF_VALIDATION);
  return basis;
}

function revision(value: unknown): number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
  return value;
}

type ParsedAction =
  | { action: 'ack-nudge' }
  | { action: 'ai-update'; card: Card; baseRevision: number; text: string; basis: string; originId: string }
  | { action: 'user-save'; card: Card; baseRevision: number; text: string; restoreId?: string }
  | { action: 'ai-save'; card: Card; baseRevision: number; text: string; restoreId?: string }
  | { action: 'user-clear'; card: Card; baseRevision: number; id: string }
  | { action: 'ai-clear'; card: Card; baseRevision: number; id: string };

function parseAction(input: unknown): ParsedAction {
  check(isPlainObject(input));
  const action = choice(input.action, DYNAMIC_PROFILE_ACTIONS);
  if (action === 'ack-nudge') {
    requireAllowedKeys(input, ['action']);
    return { action: 'ack-nudge' as const };
  }
  const card = choice(input.card, DYNAMIC_PROFILE_CARDS);
  const baseRevision = revision(input.baseRevision);
  if (action === 'ai-update') {
    requireAllowedKeys(input, ['action', 'card', 'baseRevision', 'originId', 'basis', 'text']);
    return {
      action,
      card,
      baseRevision,
      text: objectiveAiText(input.text),
      basis: objectiveBasis(input.basis),
      originId: requireUuidV4(input.originId),
    };
  }
  const common = ['action', 'card', 'baseRevision', 'explicitConfirmation'];
  check(input.explicitConfirmation === true);
  if (action === 'user-save' || action === 'ai-save') {
    requireAllowedKeys(input, [...common, 'text'], ['restoreId']);
    return {
      action,
      card,
      baseRevision,
      text: cleanText(input.text, DYNAMIC_PROFILE_MAX_ZONE_BYTES),
      restoreId: Object.hasOwn(input, 'restoreId') ? requireUuidV4(input.restoreId) : undefined,
    };
  }
  requireAllowedKeys(input, [...common, 'id']);
  return {
    action,
    card,
    baseRevision,
    id: requireUuidV4(input.id),
  };
}

function validDate(value: unknown): boolean {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

function validateStoredEntry(raw: unknown): DynamicProfileEntry {
  check(isPlainObject(raw));
  const zone = choice(raw.zone, DYNAMIC_PROFILE_ZONES);
  const actor = choice(raw.actor, DYNAMIC_PROFILE_ACTORS);
  const state = choice(raw.state, DYNAMIC_PROFILE_STATES);
  if (zone === 'user') check(actor === 'user');
  const isAiActor = actor === 'ai';
  const isHistory = state === 'history';
  const fields = ['id', 'card', 'zone', 'actor', 'state', 'text', 'baseRevision', 'createdAt'];
  if (isAiActor) fields.push('originId', 'basis');
  if (isHistory) fields.push('archivedAt', 'archiveReason');
  requireAllowedKeys(raw, fields, isAiActor ? [] : ['derivedFrom']);
  requireUuidV4(raw.id);
  choice(raw.card, DYNAMIC_PROFILE_CARDS);
  revision(raw.baseRevision);
  check(validDate(raw.createdAt) && cleanText(raw.text, DYNAMIC_PROFILE_MAX_ZONE_BYTES) === raw.text);
  if (isAiActor) {
    requireUuidV4(raw.originId);
    check(objectiveBasis(raw.basis) === raw.basis);
  } else if (Object.hasOwn(raw, 'derivedFrom')) {
    requireUuidV4(raw.derivedFrom);
  }
  if (isHistory) {
    check(validDate(raw.archivedAt));
    choice(
      raw.archiveReason,
      zone === 'user' ? ['user-updated', 'user-cleared'] : ['ai-updated', 'user-edited', 'user-cleared'],
    );
  }
  return raw as unknown as DynamicProfileEntry;
}

// Validate append order, zone/actor invariants, references, and pool byte budgets before exposing any entry.
function validateDisk(value: unknown): Disk {
  const obj = requireAllowedKeys(value, ['version', 'revisions', 'entries'], ['nudge']);
  check(obj.version === 3 && Array.isArray(obj.entries));
  const revObj = requireAllowedKeys(obj.revisions, DYNAMIC_PROFILE_CARDS);
  const expectedRevs = emptyRevisions();
  for (const card of DYNAMIC_PROFILE_CARDS) {
    const cardRev = requireAllowedKeys(revObj[card], DYNAMIC_PROFILE_ZONES);
    expectedRevs[card].user = revision(cardRev.user);
    expectedRevs[card].ai = revision(cardRev.ai);
  }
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
  const lastBySlot = new Map<string, DynamicProfileEntry>();
  for (const raw of obj.entries) {
    const e = validateStoredEntry(raw);
    const slot = e.card + ':' + e.zone;
    check(!seen.has(e.id));
    if (e.actor === 'ai') {
      const originKey = e.card + ':' + e.originId;
      check(!origins.has(originKey));
      origins.add(originKey);
    }
    const prev = lastBySlot.get(slot);
    check(!prev || prev.state === 'history');
    check(e.baseRevision === disk.revisions[e.card][e.zone]);
    if (prev && prev.state === 'history') {
      if (e.zone === 'user') {
        check(prev.archiveReason === 'user-updated' || prev.archiveReason === 'user-cleared');
      } else {
        const expectedReason: AiArchiveReason = e.actor === 'ai' ? 'ai-updated' : 'user-edited';
        check(prev.archiveReason === expectedReason || prev.archiveReason === 'user-cleared');
      }
    }
    if (e.derivedFrom) {
      const source = seen.get(e.derivedFrom);
      check(source && source.card === e.card && source.zone === e.zone && source.state === 'history');
    }
    disk.revisions[e.card][e.zone] += e.state === 'history' && e.archiveReason === 'user-cleared' ? 2 : 1;
    lastBySlot.set(slot, e);
    seen.set(e.id, e);
    disk.entries.push(e);
  }
  for (const card of DYNAMIC_PROFILE_CARDS) {
    for (const zone of DYNAMIC_PROFILE_ZONES) {
      check(disk.revisions[card][zone] === expectedRevs[card][zone]);
      const last = lastBySlot.get(card + ':' + zone);
      if (last && last.state === 'history') check(last.archiveReason === 'user-cleared');
    }
  }
  const { userPoolBytes, aiPoolBytes } = computePoolBytes(disk.entries);
  check(
    userPoolBytes <= DYNAMIC_PROFILE_MAX_USER_POOL_BYTES &&
    aiPoolBytes <= DYNAMIC_PROFILE_MAX_AI_POOL_BYTES &&
    userPoolBytes + aiPoolBytes <= DYNAMIC_PROFILE_MAX_TOTAL_ACTIVE_BYTES,
    ERR_POOL_LIMIT,
  );
  return disk;
}

function normalizeForCompare(target: string): string {
  const resolved = path.resolve(target);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function canonicalIfExists(target: string): string {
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

type ApplyBudgetSummary = {
  userPoolBytes: number;
  userPoolMaxBytes: number;
  aiPoolBytes: number;
  aiPoolMaxBytes: number;
  totalActiveBytes: number;
  totalActiveMaxBytes: number;
};

type ApplyResult =
  | {
    id: string;
    card: Card;
    zone: Zone;
    revision: number;
    budget: ApplyBudgetSummary;
    updatesSinceAck?: number;
    shouldNudge?: boolean;
  }
  | {
    action: 'ack-nudge';
    updatesSinceAck: 0;
    lastNotifiedAt?: string;
  };

function budgetSummary(entries: readonly DynamicProfileEntry[]): ApplyBudgetSummary {
  const b = buildBudget(entries);
  return {
    userPoolBytes: b.userPoolBytes,
    userPoolMaxBytes: b.userPoolMaxBytes,
    aiPoolBytes: b.aiPoolBytes,
    aiPoolMaxBytes: b.aiPoolMaxBytes,
    totalActiveBytes: b.totalActiveBytes,
    totalActiveMaxBytes: b.totalActiveMaxBytes,
  };
}

function resetNudgeCount(disk: Disk): void {
  if (!disk.nudge) return;
  disk.nudge = {
    updatesSinceAck: 0,
    ...(disk.nudge.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
  };
}

function assertPoolBudget(disk: Disk, card: Card, zone: Zone, text: string): void {
  const { userPoolBytes, aiPoolBytes } = computePoolBytes(disk.entries, card, zone);
  const nextBytes = Buffer.byteLength(text, 'utf8');
  const nextUser = zone === 'user' ? userPoolBytes + nextBytes : userPoolBytes;
  const nextAi = zone === 'ai' ? aiPoolBytes + nextBytes : aiPoolBytes;
  check(
    nextUser <= DYNAMIC_PROFILE_MAX_USER_POOL_BYTES &&
    nextAi <= DYNAMIC_PROFILE_MAX_AI_POOL_BYTES &&
    nextUser + nextAi <= DYNAMIC_PROFILE_MAX_TOTAL_ACTIVE_BYTES,
    ERR_POOL_LIMIT,
  );
}

function transition(
  disk: Disk,
  change: Exclude<ParsedAction, { action: 'ack-nudge' }>,
  now: string,
): ApplyResult {
  const { card, baseRevision } = change;
  const zone: Zone = change.action === 'user-save' || change.action === 'user-clear' ? 'user' : 'ai';
  check(baseRevision === disk.revisions[card][zone], PROFILE_CONFLICT);
  const slotEntries = disk.entries.filter(e => e.card === card && e.zone === zone);
  const current = slotEntries.find(e => e.state === 'active');
  const archive = (entry: DynamicProfileEntry, reason: ArchiveReason) => {
    entry.state = 'history';
    entry.archivedAt = now;
    entry.archiveReason = reason;
  };

  if (change.action === 'user-clear' || change.action === 'ai-clear') {
    check(current && current.id === change.id, PROFILE_CONFLICT);
    archive(current, 'user-cleared');
    disk.revisions[card][zone]++;
    resetNudgeCount(disk);
    return {
      id: current.id,
      card,
      zone,
      revision: disk.revisions[card][zone],
      budget: budgetSummary(disk.entries),
    };
  }

  if (change.action === 'ai-update') {
    check(
      !disk.entries.some(e => e.card === card && e.actor === 'ai' && e.originId === change.originId),
      'Duplicate profile observation.',
    );
    assertPoolBudget(disk, card, 'ai', change.text);
    if (current) archive(current, 'ai-updated');
    const id = randomUUID();
    disk.entries.push({
      id,
      card,
      zone: 'ai',
      actor: 'ai',
      state: 'active',
      text: change.text,
      baseRevision,
      createdAt: now,
      originId: change.originId,
      basis: change.basis,
    });
    disk.revisions[card].ai++;
    const updatesSinceAck = (disk.nudge?.updatesSinceAck ?? 0) + 1;
    disk.nudge = {
      updatesSinceAck,
      ...(disk.nudge?.lastNotifiedAt ? { lastNotifiedAt: disk.nudge.lastNotifiedAt } : {}),
    };
    return {
      id,
      card,
      zone: 'ai',
      revision: disk.revisions[card].ai,
      budget: budgetSummary(disk.entries),
      updatesSinceAck,
      shouldNudge: updatesSinceAck >= DYNAMIC_PROFILE_NUDGE_THRESHOLD,
    };
  }

  // user-save or ai-save
  if (change.restoreId) {
    check(
      slotEntries.some(e => e.id === change.restoreId && e.state === 'history'),
      PROFILE_CONFLICT,
    );
  }
  assertPoolBudget(disk, card, zone, change.text);
  if (current) archive(current, zone === 'user' ? 'user-updated' : 'user-edited');
  const id = randomUUID();
  disk.entries.push({
    id,
    card,
    zone,
    actor: 'user',
    state: 'active',
    text: change.text,
    baseRevision,
    createdAt: now,
    ...(change.restoreId ? { derivedFrom: change.restoreId } : {}),
  });
  disk.revisions[card][zone]++;
  resetNudgeCount(disk);
  return {
    id,
    card,
    zone,
    revision: disk.revisions[card][zone],
    budget: budgetSummary(disk.entries),
  };
}

type LegacyMarker = { legacy: 1 | 2 };

function isLegacy(value: Disk | LegacyMarker | null): value is LegacyMarker {
  return !!value && 'legacy' in value;
}

function readDiskState(file: string): Disk | LegacyMarker | null {
  if (fs.lstatSync(file + '.pending', { throwIfNoEntry: false })) throw new ProfileBusyError();
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  check(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.size <= MAX_FILE_BYTES, ERR_STORE);
  try {
    const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
    if (isPlainObject(raw) && (raw.version === 1 || raw.version === 2)) {
      return { legacy: raw.version };
    }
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
    if (isLegacy(disk)) return project('legacy', emptyProfile(), disk.legacy);
    return disk ? project('ready', disk) : project('uninitialized');
  }

  function apply(input: unknown, now = Date.now()): ApplyResult {
    const change = parseAction(input);
    check(Buffer.byteLength(JSON.stringify(input)) <= DYNAMIC_PROFILE_MAX_INPUT_BYTES);
    verify();
    const existing = readDiskState(file);
    check(!isLegacy(existing), NOTES.legacy);
    if (change.action === 'ack-nudge') {
      if (!existing) return { action: 'ack-nudge', updatesSinceAck: 0 };
      const nowIso = new Date(now).toISOString();
      return withLock(profileHome, () => {
        verify();
        const disk = readDiskState(file);
        check(!isLegacy(disk), NOTES.legacy);
        if (!disk) return { action: 'ack-nudge', updatesSinceAck: 0 };
        disk.nudge = { updatesSinceAck: 0, lastNotifiedAt: nowIso };
        writeDiskState(file, disk);
        return { action: 'ack-nudge', updatesSinceAck: 0, lastNotifiedAt: nowIso };
      });
    }
    if (!existing) {
      const canInit =
        change.baseRevision === 0 &&
        (change.action === 'ai-update' ||
          ((change.action === 'user-save' || change.action === 'ai-save') && !change.restoreId));
      check(canInit, PROFILE_CONFLICT);
    }
    fs.mkdirSync(profileHome, { recursive: true, mode: 0o700 });
    verify();
    return withLock(profileHome, () => {
      verify();
      const disk = readDiskState(file);
      check(!isLegacy(disk), NOTES.legacy);
      const next = disk ?? emptyProfile();
      const result = transition(next, change, new Date(now).toISOString());
      writeDiskState(file, next);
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
