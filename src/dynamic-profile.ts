import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { homeDir, resolveTailorHome } from './store.js';

export const DYNAMIC_PROFILE_DIMENSIONS = [
  'communication',
  'workflow',
  'expertise',
] as const;

export const DYNAMIC_PROFILE_STATES = [
  'observing',
  'confirmed',
  'expired',
] as const;

export const DYNAMIC_PROFILE_SCOPES = [
  'global',
  'project',
  'temporary',
] as const;

export const DYNAMIC_PROFILE_SOURCE_KINDS = [
  'work-signal',
  'user-explicit',
] as const;

export const DYNAMIC_PROFILE_EXPIRE_REASONS = [
  'user-retracted',
  'superseded',
  'condition-gone',
  'ttl-expired',
] as const;

export const FORBIDDEN_SELF_VALIDATION_COUNTERS = [
  'profile-induced',
  'self-rating',
  'silence',
] as const;

export const ALLOWED_PROFILE_COUNTERS = [
  'interruption',
  'changed-goal',
  'required-review',
  'collaboration',
  'approval',
  'changed-inputs',
] as const;

export const PROFILE_ENUM_VALUES = {
  communication: {
    'answer-order': ['conclusion-first', 'steps-first', 'context-first'],
    length: ['concise', 'balanced', 'detailed'],
    'question-format': ['options-prompt', 'plain-text', 'batch-questions'],
    terminology: ['zh-with-en-terms', 'zh-only', 'en-only'],
    tone: ['direct', 'neutral', 'guided'],
  },
  workflow: {
    'edit-mode': ['plan-before-edit', 'direct-edit', 'confirm-before-edit'],
    'verify-cadence': ['batch-verify', 'step-verify', 'minimal-verify'],
    'read-scope': ['minimal-read', 'targeted-read', 'broad-read'],
    'phase-grouping': ['checkpoint-per-phase', 'single-commit', 'separate-analysis-action'],
    handoff: ['summary-first', 'diff-first', 'checklist'],
  },
  expertise: {
    frontend: ['high-level', 'balanced', 'deep-dive'],
    backend: ['high-level', 'balanced', 'deep-dive'],
    tooling: ['high-level', 'balanced', 'deep-dive'],
    git: ['high-level', 'balanced', 'deep-dive'],
    architecture: ['high-level', 'balanced', 'deep-dive'],
    testing: ['high-level', 'balanced', 'deep-dive'],
    docs: ['high-level', 'balanced', 'deep-dive'],
    general: ['high-level', 'balanced', 'deep-dive'],
  },
} as const;

export const DYNAMIC_PROFILE_CAPACITY = 200;
export const DYNAMIC_PROFILE_MAX_ORIGINS = 64;
export const DYNAMIC_PROFILE_MAX_INPUT_BYTES = 16 * 1024;
const DYNAMIC_PROFILE_MAX_FILE_BYTES = 1024 * 1024;
const PROFILE_STORE_FILE = 'dynamic-profile.json';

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
const ERR_BUSY = 'Dynamic profile store busy or interrupted.';
const ERR_CAPACITY = 'Dynamic profile capacity reached.';
const ERR_NOT_FOUND = 'Dynamic profile entry not found.';
const ERR_STORE = 'Dynamic profile data invalid or unavailable.';

export type DynamicProfileDimension = (typeof DYNAMIC_PROFILE_DIMENSIONS)[number];
export type DynamicProfileState = (typeof DYNAMIC_PROFILE_STATES)[number];
export type DynamicProfileScope = (typeof DYNAMIC_PROFILE_SCOPES)[number];
export type DynamicProfileSourceKind = (typeof DYNAMIC_PROFILE_SOURCE_KINDS)[number];
export type DynamicProfileExpireReason = (typeof DYNAMIC_PROFILE_EXPIRE_REASONS)[number];

class ProfileIsolationError extends Error {
  constructor() {
    super(ERR_ISOLATION);
  }
}

class ProfileInvalidError extends Error {
  constructor() {
    super(ERR_INVALID);
  }
}

class ProfileSelfValidationError extends Error {
  constructor() {
    super(ERR_SELF_VALIDATION);
  }
}

class ProfileBusyError extends Error {
  constructor() {
    super(ERR_BUSY);
  }
}

class ProfileCapacityError extends Error {
  constructor() {
    super(ERR_CAPACITY);
  }
}

class ProfileNotFoundError extends Error {
  constructor() {
    super(ERR_NOT_FOUND);
  }
}

export interface DynamicProfileEntry {
  id: string;
  dimension: DynamicProfileDimension;
  key: string;
  value: string;
  scope: DynamicProfileScope;
  projectId: string | null;
  state: DynamicProfileState;
  sourceKind: DynamicProfileSourceKind;
  originIds: string[];
  evidenceCount: number;
  createdAt: number;
  updatedAt: number;
  confirmedAt: number | null;
  expiredAt: number | null;
  expiresAt: number | null;
  expireReason: DynamicProfileExpireReason | null;
}

export interface DynamicProfileViewEntry extends DynamicProfileEntry {
  effectiveState: DynamicProfileState;
  conflict: boolean;
  conflictWith: string[];
  usable: boolean;
}

export interface DynamicProfileDimensionCounts {
  confirmed: number;
  observing: number;
  expired: number;
  conflicts: number;
}

export interface BilingualLabel {
  zh: string;
  en: string;
}

export interface DynamicProfileOptionCatalog {
  value: string;
  zh: string;
  en: string;
}

export interface DynamicProfileKeyCatalog {
  key: string;
  zh: string;
  en: string;
  options: readonly DynamicProfileOptionCatalog[];
}

export interface DynamicProfileDimensionCatalog {
  dimension: DynamicProfileDimension;
  zh: string;
  en: string;
  keys: readonly DynamicProfileKeyCatalog[];
}

export interface DynamicProfileCatalog {
  dimensions: readonly DynamicProfileDimensionCatalog[];
  states: Record<DynamicProfileState, BilingualLabel>;
  scopes: Record<DynamicProfileScope, BilingualLabel>;
  sourceKinds: Record<DynamicProfileSourceKind, BilingualLabel>;
  expireReasons: Record<DynamicProfileExpireReason, BilingualLabel>;
}

const EXPERTISE_DEPTH_OPTIONS: readonly DynamicProfileOptionCatalog[] = [
  { value: 'high-level', zh: '只讲要点（精简）', en: 'High-level summary' },
  { value: 'balanced', zh: '适中解释', en: 'Balanced explanation' },
  { value: 'deep-dive', zh: '深入拆解（含细节）', en: 'Deep dive' },
];

/** Authoritative bilingual labels matching PROFILE_ENUM_VALUES 1:1. */
export const DYNAMIC_PROFILE_CATALOG: DynamicProfileCatalog = {
  dimensions: [
    {
      dimension: 'communication',
      zh: '沟通偏好',
      en: 'Communication',
      keys: [
        {
          key: 'answer-order',
          zh: '回答顺序',
          en: 'Answer order',
          options: [
            { value: 'conclusion-first', zh: '先给结论', en: 'Conclusion first' },
            { value: 'steps-first', zh: '先给步骤', en: 'Steps first' },
            { value: 'context-first', zh: '先给背景', en: 'Context first' },
          ],
        },
        {
          key: 'length',
          zh: '回复篇幅',
          en: 'Reply length',
          options: [
            { value: 'concise', zh: '简洁', en: 'Concise' },
            { value: 'balanced', zh: '适中', en: 'Balanced' },
            { value: 'detailed', zh: '详尽', en: 'Detailed' },
          ],
        },
        {
          key: 'question-format',
          zh: '提问方式',
          en: 'Question format',
          options: [
            { value: 'options-prompt', zh: '选项弹窗', en: 'Options prompt' },
            { value: 'plain-text', zh: '纯文本提问', en: 'Plain text' },
            { value: 'batch-questions', zh: '汇总后批量提问', en: 'Batch questions' },
          ],
        },
        {
          key: 'terminology',
          zh: '术语语言',
          en: 'Terminology language',
          options: [
            { value: 'zh-with-en-terms', zh: '中文为主（保留英文术语）', en: 'Chinese with English terms' },
            { value: 'zh-only', zh: '纯中文', en: 'Chinese only' },
            { value: 'en-only', zh: '纯英文', en: 'English only' },
          ],
        },
        {
          key: 'tone',
          zh: '表达风格',
          en: 'Expression style',
          options: [
            { value: 'direct', zh: '直截了当', en: 'Direct' },
            { value: 'neutral', zh: '客观中性', en: 'Neutral' },
            { value: 'guided', zh: '循序引导', en: 'Guided' },
          ],
        },
      ],
    },
    {
      dimension: 'workflow',
      zh: '工作习惯',
      en: 'Workflow',
      keys: [
        {
          key: 'edit-mode',
          zh: '修改前节奏',
          en: 'Pre-edit rhythm',
          options: [
            { value: 'plan-before-edit', zh: '先出方案再改', en: 'Plan before edit' },
            { value: 'direct-edit', zh: '直接修改', en: 'Direct edit' },
            { value: 'confirm-before-edit', zh: '改前逐项确认', en: 'Confirm before edit' },
          ],
        },
        {
          key: 'verify-cadence',
          zh: '验收节奏',
          en: 'Verification cadence',
          options: [
            { value: 'batch-verify', zh: '阶段汇总验收', en: 'Batch verification' },
            { value: 'step-verify', zh: '每步即时验收', en: 'Step-by-step verification' },
            { value: 'minimal-verify', zh: '最小必要验收', en: 'Minimal verification' },
          ],
        },
        {
          key: 'read-scope',
          zh: '上下文阅读范围',
          en: 'Context reading scope',
          options: [
            { value: 'minimal-read', zh: '最小按需读取', en: 'Minimal on-demand' },
            { value: 'targeted-read', zh: '定向读取相关文件', en: 'Targeted files' },
            { value: 'broad-read', zh: '全面通读上下文', en: 'Broad context' },
          ],
        },
        {
          key: 'phase-grouping',
          zh: '阶段与提交划分',
          en: 'Phase & commit grouping',
          options: [
            { value: 'checkpoint-per-phase', zh: '每阶段建 Checkpoint', en: 'Checkpoint per phase' },
            { value: 'single-commit', zh: '完成后单次提交', en: 'Single commit at end' },
            { value: 'separate-analysis-action', zh: '先分析对齐再动手', en: 'Separate analysis & action' },
          ],
        },
        {
          key: 'handoff',
          zh: '汇报与交接方式',
          en: 'Handoff & reporting',
          options: [
            { value: 'summary-first', zh: '先给结论摘要', en: 'Summary first' },
            { value: 'diff-first', zh: '先看改动差异', en: 'Diff first' },
            { value: 'checklist', zh: '按验收清单汇报', en: 'Checklist' },
          ],
        },
      ],
    },
    {
      dimension: 'expertise',
      zh: '解释深度（按领域）',
      en: 'Explanation Depth',
      keys: [
        { key: 'frontend', zh: '前端与界面', en: 'Frontend & UI', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'backend', zh: '后端与服务', en: 'Backend & services', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'tooling', zh: '工具链与脚本', en: 'Tooling & scripts', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'git', zh: 'Git 与版本控制', en: 'Git & version control', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'architecture', zh: '架构与设计', en: 'Architecture & design', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'testing', zh: '测试与验收', en: 'Testing & verification', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'docs', zh: '文档与写作', en: 'Docs & writing', options: EXPERTISE_DEPTH_OPTIONS },
        { key: 'general', zh: '通用领域', en: 'General', options: EXPERTISE_DEPTH_OPTIONS },
      ],
    },
  ],
  states: {
    confirmed: { zh: '已确认', en: 'Confirmed' },
    observing: { zh: '观察中', en: 'Observing' },
    expired: { zh: '已失效', en: 'Expired' },
  },
  scopes: {
    global: { zh: '全局', en: 'Global' },
    project: { zh: '项目', en: 'Project' },
    temporary: { zh: '临时', en: 'Temporary' },
  },
  sourceKinds: {
    'user-explicit': { zh: '用户显式设置', en: 'User explicit' },
    'work-signal': { zh: '工作信号观察', en: 'Work signal' },
  },
  expireReasons: {
    'user-retracted': { zh: '用户撤回', en: 'User retracted' },
    superseded: { zh: '被新偏好取代', en: 'Superseded' },
    'condition-gone': { zh: '适用条件消失', en: 'Condition gone' },
    'ttl-expired': { zh: '临时期限已到', en: 'TTL expired' },
  },
};

export interface DynamicProfileUiSnapshot {
  status: 'uninitialized' | 'ready' | 'unavailable';
  writeEnabled: false;
  grants: [];
  dimensions: readonly DynamicProfileDimension[];
  catalog: DynamicProfileCatalog;
  totals: {
    total: number;
    confirmed: number;
    observing: number;
    expired: number;
    conflicts: number;
    usable: number;
  };
  byDimension: Record<DynamicProfileDimension, DynamicProfileDimensionCounts>;
  entries: DynamicProfileViewEntry[];
  note: string;
}

interface DynamicProfileDiskState {
  version: 1;
  entries: DynamicProfileEntry[];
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

function requireTimestamp(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new ProfileInvalidError();
  }
  return value;
}

function validateDimensionKeyValue(
  dimensionRaw: unknown,
  keyRaw: unknown,
  valueRaw: unknown,
): { dimension: DynamicProfileDimension; key: string; value: string } {
  const dimension = choice(dimensionRaw, DYNAMIC_PROFILE_DIMENSIONS);
  if (typeof keyRaw !== 'string' || typeof valueRaw !== 'string') {
    throw new ProfileInvalidError();
  }
  const keyMap = PROFILE_ENUM_VALUES[dimension] as Record<string, readonly string[]>;
  if (!Object.hasOwn(keyMap, keyRaw)) {
    throw new ProfileInvalidError();
  }
  const allowedValues = keyMap[keyRaw];
  if (!allowedValues.includes(valueRaw)) {
    throw new ProfileInvalidError();
  }
  return { dimension, key: keyRaw, value: valueRaw };
}

function validateScopeAndProject(
  scopeRaw: unknown,
  projectIdRaw: unknown,
  expiresAtRaw: unknown,
  now: number,
  enforceFutureExpiry: boolean,
): { scope: DynamicProfileScope; projectId: string | null; expiresAt: number | null } {
  const scope = choice(scopeRaw, DYNAMIC_PROFILE_SCOPES);
  let projectId: string | null = null;
  if (scope === 'project') {
    projectId = requireUuidV4(projectIdRaw);
  } else if (projectIdRaw !== undefined && projectIdRaw !== null) {
    throw new ProfileInvalidError();
  }

  let expiresAt: number | null = null;
  if (scope === 'temporary') {
    if (expiresAtRaw === undefined || expiresAtRaw === null) {
      throw new ProfileInvalidError();
    }
    expiresAt = requireTimestamp(expiresAtRaw);
    if (enforceFutureExpiry && expiresAt <= now) {
      throw new ProfileInvalidError();
    }
  } else if (expiresAtRaw !== undefined && expiresAtRaw !== null) {
    throw new ProfileInvalidError();
  }

  return { scope, projectId, expiresAt };
}

function validateCountersForObserve(raw: unknown): void {
  if (raw === undefined) return;
  if (!Array.isArray(raw) || Object.keys(raw).length !== raw.length) {
    throw new ProfileInvalidError();
  }
  const forbidden = new Set<string>(FORBIDDEN_SELF_VALIDATION_COUNTERS);
  const allowed = new Set<string>(ALLOWED_PROFILE_COUNTERS);
  for (const item of raw) {
    if (typeof item !== 'string') throw new ProfileInvalidError();
    if (forbidden.has(item)) throw new ProfileSelfValidationError();
    if (!allowed.has(item)) throw new ProfileInvalidError();
  }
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

function slotKey(entry: Pick<DynamicProfileEntry, 'dimension' | 'key' | 'scope' | 'projectId'>): string {
  return `${entry.dimension}|${entry.key}|${entry.scope}|${entry.projectId ?? ''}`;
}

function validateStoredEntry(raw: unknown): DynamicProfileEntry {
  const obj = requireAllowedKeys(raw, [
    'id',
    'dimension',
    'key',
    'value',
    'scope',
    'projectId',
    'state',
    'sourceKind',
    'originIds',
    'evidenceCount',
    'createdAt',
    'updatedAt',
    'confirmedAt',
    'expiredAt',
    'expiresAt',
    'expireReason',
  ]);
  const id = requireUuidV4(obj.id);
  const { dimension, key, value } = validateDimensionKeyValue(obj.dimension, obj.key, obj.value);
  const createdAt = requireTimestamp(obj.createdAt);
  const updatedAt = requireTimestamp(obj.updatedAt);
  const { scope, projectId, expiresAt } = validateScopeAndProject(
    obj.scope,
    obj.projectId,
    obj.expiresAt,
    createdAt,
    false,
  );
  const state = choice(obj.state, DYNAMIC_PROFILE_STATES);
  const sourceKind = choice(obj.sourceKind, DYNAMIC_PROFILE_SOURCE_KINDS);
  if (state === 'confirmed' && sourceKind !== 'user-explicit') {
    throw new Error(ERR_STORE);
  }
  const confirmedAt = obj.confirmedAt === null ? null : requireTimestamp(obj.confirmedAt);
  const expiredAt = obj.expiredAt === null ? null : requireTimestamp(obj.expiredAt);
  const expireReason =
    obj.expireReason === null ? null : choice(obj.expireReason, DYNAMIC_PROFILE_EXPIRE_REASONS);
  if (state === 'confirmed' && confirmedAt === null) {
    throw new Error(ERR_STORE);
  }
  if (state === 'expired' && (expiredAt === null || expireReason === null)) {
    throw new Error(ERR_STORE);
  }
  if (!Array.isArray(obj.originIds) || obj.originIds.length > DYNAMIC_PROFILE_MAX_ORIGINS) {
    throw new Error(ERR_STORE);
  }
  const originIds = obj.originIds.map(requireUuidV4);
  if (new Set(originIds).size !== originIds.length) {
    throw new Error(ERR_STORE);
  }
  if (
    typeof obj.evidenceCount !== 'number' ||
    !Number.isSafeInteger(obj.evidenceCount) ||
    obj.evidenceCount < originIds.length
  ) {
    throw new Error(ERR_STORE);
  }
  return {
    id,
    dimension,
    key,
    value,
    scope,
    projectId,
    state,
    sourceKind,
    originIds,
    evidenceCount: obj.evidenceCount,
    createdAt,
    updatedAt,
    confirmedAt,
    expiredAt,
    expiresAt,
    expireReason,
  };
}

function readDiskState(file: string): DynamicProfileDiskState | null {
  const pending = `${file}.pending`;
  if (fs.lstatSync(pending, { throwIfNoEntry: false })) {
    throw new ProfileBusyError();
  }
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1 || stat.size > DYNAMIC_PROFILE_MAX_FILE_BYTES) {
    throw new Error(ERR_STORE);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new Error(ERR_STORE);
  }
  const obj = requireAllowedKeys(parsed, ['version', 'entries']);
  if (obj.version !== 1 || !Array.isArray(obj.entries) || obj.entries.length > DYNAMIC_PROFILE_CAPACITY) {
    throw new Error(ERR_STORE);
  }
  const entries = obj.entries.map(validateStoredEntry);
  if (new Set(entries.map(e => e.id)).size !== entries.length) {
    throw new Error(ERR_STORE);
  }
  return { version: 1, entries };
}

function writeDiskState(file: string, state: DynamicProfileDiskState): void {
  const pending = `${file}.pending`;
  const content = JSON.stringify(state);
  if (Buffer.byteLength(content) > DYNAMIC_PROFILE_MAX_FILE_BYTES) {
    throw new ProfileCapacityError();
  }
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

export function projectDynamicProfileEntries(
  entries: readonly DynamicProfileEntry[],
  now = Date.now(),
): DynamicProfileViewEntry[] {
  const base = entries.map(entry => {
    const expiredByTtl =
      entry.state !== 'expired' &&
      entry.scope === 'temporary' &&
      entry.expiresAt !== null &&
      entry.expiresAt <= now;
    const effectiveState: DynamicProfileState = expiredByTtl ? 'expired' : entry.state;
    const expireReason = expiredByTtl ? 'ttl-expired' : entry.expireReason;
    return {
      ...entry,
      originIds: [...entry.originIds],
      effectiveState,
      expireReason,
    };
  });

  // Conflicts exist when two non-expired entries share the same slot with different values.
  const activeBySlot = new Map<string, typeof base>();
  for (const item of base) {
    if (item.effectiveState === 'expired') continue;
    const k = slotKey(item);
    const list = activeBySlot.get(k) ?? [];
    list.push(item);
    activeBySlot.set(k, list);
  }

  return base.map(item => {
    const conflictWith: string[] = [];
    if (item.effectiveState !== 'expired') {
      const peers = activeBySlot.get(slotKey(item)) ?? [];
      for (const peer of peers) {
        if (peer.id !== item.id && peer.value !== item.value) {
          conflictWith.push(peer.id);
        }
      }
    }
    const conflict = conflictWith.length > 0;
    // Only explicitly confirmed, non-expired, non-conflicting entries may be referenced.
    const usable = item.effectiveState === 'confirmed' && !conflict;
    return {
      ...item,
      conflict,
      conflictWith,
      usable,
    };
  });
}

function emptyDimensionCounts(): Record<DynamicProfileDimension, DynamicProfileDimensionCounts> {
  return {
    communication: { confirmed: 0, observing: 0, expired: 0, conflicts: 0 },
    workflow: { confirmed: 0, observing: 0, expired: 0, conflicts: 0 },
    expertise: { confirmed: 0, observing: 0, expired: 0, conflicts: 0 },
  };
}

export function buildEmptyUiSnapshot(
  status: 'uninitialized' | 'unavailable',
  note: string,
): DynamicProfileUiSnapshot {
  return {
    status,
    writeEnabled: false,
    grants: [],
    dimensions: DYNAMIC_PROFILE_DIMENSIONS,
    catalog: DYNAMIC_PROFILE_CATALOG,
    totals: {
      total: 0,
      confirmed: 0,
      observing: 0,
      expired: 0,
      conflicts: 0,
      usable: 0,
    },
    byDimension: emptyDimensionCounts(),
    entries: [],
    note,
  };
}

export function summarizeDynamicProfileUi(
  entries: readonly DynamicProfileEntry[],
  now = Date.now(),
): DynamicProfileUiSnapshot {
  const projected = projectDynamicProfileEntries(entries, now);
  const byDimension = emptyDimensionCounts();
  let confirmed = 0;
  let observing = 0;
  let expired = 0;
  let conflicts = 0;
  let usable = 0;

  for (const entry of projected) {
    const bucket = byDimension[entry.dimension];
    if (entry.effectiveState === 'confirmed') {
      confirmed += 1;
      bucket.confirmed += 1;
    } else if (entry.effectiveState === 'observing') {
      observing += 1;
      bucket.observing += 1;
    } else {
      expired += 1;
      bucket.expired += 1;
    }
    if (entry.conflict) {
      conflicts += 1;
      bucket.conflicts += 1;
    }
    if (entry.usable) usable += 1;
  }

  return {
    status: 'ready',
    writeEnabled: false,
    grants: [],
    dimensions: DYNAMIC_PROFILE_DIMENSIONS,
    catalog: DYNAMIC_PROFILE_CATALOG,
    totals: {
      total: projected.length,
      confirmed,
      observing,
      expired,
      conflicts,
      usable,
    },
    byDimension,
    entries: projected,
    note: 'Read-only slot for isolated ~/.tailor-profile/ (ZHE-12 3D closed enums, zero free text, no self-validation).',
  };
}

export function dynamicProfileStore(
  profileHome: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
) {
  assertIsolatedDynamicProfileHome(profileHome, env, cwd);
  const dataFile = path.join(profileHome, PROFILE_STORE_FILE);

  function readEntries(): DynamicProfileEntry[] {
    assertIsolatedDynamicProfileHome(profileHome, env, cwd);
    const stat = fs.lstatSync(profileHome, { throwIfNoEntry: false });
    if (!stat) return [];
    const disk = readDiskState(dataFile);
    return disk ? disk.entries : [];
  }

  function mutate<T>(fn: (entries: DynamicProfileEntry[]) => T): T {
    assertIsolatedDynamicProfileHome(profileHome, env, cwd);
    fs.mkdirSync(profileHome, { recursive: true, mode: 0o700 });
    return withLock(profileHome, () => {
      const disk = readDiskState(dataFile) ?? { version: 1 as const, entries: [] };
      const result = fn(disk.entries);
      writeDiskState(dataFile, disk);
      return result;
    });
  }

  return {
    status(now = Date.now()) {
      assertIsolatedDynamicProfileHome(profileHome, env, cwd);
      const exists = fs.lstatSync(dataFile, { throwIfNoEntry: false }) !== undefined;
      const entries = exists ? readEntries() : [];
      const snapshot = exists
        ? summarizeDynamicProfileUi(entries, now)
        : buildEmptyUiSnapshot(
            'uninitialized',
            'Isolated ~/.tailor-profile/ not initialized yet. No files written.',
          );
      return {
        profileHome,
        initialized: exists,
        capacity: DYNAMIC_PROFILE_CAPACITY,
        dimensions: DYNAMIC_PROFILE_DIMENSIONS,
        totals: snapshot.totals,
        formalRulesTouched: 0 as const,
      };
    },

    observe(input: unknown, now = Date.now()) {
      const obj = requireAllowedKeys(
        input,
        ['dimension', 'key', 'value', 'scope', 'originId'],
        ['projectId', 'expiresAt', 'counter'],
      );
      validateCountersForObserve(obj.counter);
      const { dimension, key, value } = validateDimensionKeyValue(obj.dimension, obj.key, obj.value);
      const { scope, projectId, expiresAt } = validateScopeAndProject(
        obj.scope,
        obj.projectId,
        obj.expiresAt,
        now,
        true,
      );
      const originId = requireUuidV4(obj.originId);

      return mutate(entries => {
        // Hard invariant: observing NEVER auto-upgrades to confirmed, regardless of count.
        const existing = entries.find(
          e =>
            e.state !== 'expired' &&
            e.dimension === dimension &&
            e.key === key &&
            e.value === value &&
            e.scope === scope &&
            e.projectId === projectId,
        );
        if (existing) {
          if (existing.originIds.includes(originId)) {
            return {
              status: 'duplicate' as const,
              id: existing.id,
              state: existing.state,
              evidenceCount: existing.evidenceCount,
            };
          }
          if (existing.originIds.length < DYNAMIC_PROFILE_MAX_ORIGINS) {
            existing.originIds.push(originId);
          }
          existing.evidenceCount += 1;
          existing.updatedAt = now;
          return {
            status: 'observed' as const,
            id: existing.id,
            state: existing.state,
            evidenceCount: existing.evidenceCount,
          };
        }

        if (entries.length >= DYNAMIC_PROFILE_CAPACITY) {
          throw new ProfileCapacityError();
        }
        const entry: DynamicProfileEntry = {
          id: randomUUID(),
          dimension,
          key,
          value,
          scope,
          projectId,
          state: 'observing',
          sourceKind: 'work-signal',
          originIds: [originId],
          evidenceCount: 1,
          createdAt: now,
          updatedAt: now,
          confirmedAt: null,
          expiredAt: null,
          expiresAt,
          expireReason: null,
        };
        entries.push(entry);
        return {
          status: 'created' as const,
          id: entry.id,
          state: entry.state,
          evidenceCount: entry.evidenceCount,
        };
      });
    },

    confirm(input: unknown, now = Date.now()) {
      const obj = requireAllowedKeys(
        input,
        ['explicitConfirmation'],
        ['id', 'dimension', 'key', 'value', 'scope', 'projectId', 'expiresAt', 'originId'],
      );
      if (obj.explicitConfirmation !== true) {
        throw new ProfileInvalidError();
      }
      const originId = obj.originId !== undefined ? requireUuidV4(obj.originId) : null;

      return mutate(entries => {
        if (obj.id !== undefined) {
          const id = requireUuidV4(obj.id);
          const target = entries.find(e => e.id === id);
          if (!target) throw new ProfileNotFoundError();
          if (obj.scope !== undefined || obj.projectId !== undefined || obj.expiresAt !== undefined) {
            const scoped = validateScopeAndProject(
              obj.scope ?? target.scope,
              obj.projectId ?? target.projectId,
              obj.expiresAt ?? target.expiresAt,
              now,
              true,
            );
            target.scope = scoped.scope;
            target.projectId = scoped.projectId;
            target.expiresAt = scoped.expiresAt;
          }
          // Explicit user confirmation promotes observing OR re-confirms expired.
          target.state = 'confirmed';
          target.sourceKind = 'user-explicit';
          target.confirmedAt = now;
          target.expiredAt = null;
          target.expireReason = null;
          target.updatedAt = now;
          if (originId && !target.originIds.includes(originId)) {
            if (target.originIds.length < DYNAMIC_PROFILE_MAX_ORIGINS) {
              target.originIds.push(originId);
            }
            target.evidenceCount += 1;
          }
          return {
            status: 'confirmed' as const,
            id: target.id,
            state: target.state,
          };
        }

        const { dimension, key, value } = validateDimensionKeyValue(obj.dimension, obj.key, obj.value);
        const { scope, projectId, expiresAt } = validateScopeAndProject(
          obj.scope,
          obj.projectId,
          obj.expiresAt,
          now,
          true,
        );
        if (entries.length >= DYNAMIC_PROFILE_CAPACITY) {
          throw new ProfileCapacityError();
        }
        const entry: DynamicProfileEntry = {
          id: randomUUID(),
          dimension,
          key,
          value,
          scope,
          projectId,
          state: 'confirmed',
          sourceKind: 'user-explicit',
          originIds: originId ? [originId] : [],
          evidenceCount: originId ? 1 : 0,
          createdAt: now,
          updatedAt: now,
          confirmedAt: now,
          expiredAt: null,
          expiresAt,
          expireReason: null,
        };
        entries.push(entry);
        return {
          status: 'confirmed' as const,
          id: entry.id,
          state: entry.state,
        };
      });
    },

    setGlobalPreference(input: unknown, now = Date.now()) {
      const obj = requireAllowedKeys(input, [
        'dimension',
        'key',
        'value',
        'explicitConfirmation',
      ]);
      if (obj.explicitConfirmation !== true) {
        throw new ProfileInvalidError();
      }
      const { dimension, key, value } = validateDimensionKeyValue(obj.dimension, obj.key, obj.value);

      return mutate(entries => {
        const slotEntries = entries.filter(
          e =>
            e.state !== 'expired' &&
            e.dimension === dimension &&
            e.key === key &&
            e.scope === 'global' &&
            e.projectId === null,
        );
        const matchingConfirmed = slotEntries.find(e => e.state === 'confirmed' && e.value === value);
        const others = slotEntries.filter(e => e.value !== value);
        if (matchingConfirmed && others.length === 0) {
          return {
            status: 'unchanged' as const,
            id: matchingConfirmed.id,
            state: 'confirmed' as const,
            superseded: [] as string[],
          };
        }

        const superseded: string[] = [];
        for (const other of others) {
          other.state = 'expired';
          other.expiredAt = now;
          other.expireReason = 'superseded';
          other.updatedAt = now;
          superseded.push(other.id);
        }

        const existingMatch = matchingConfirmed ?? slotEntries.find(e => e.value === value);
        if (existingMatch) {
          existingMatch.state = 'confirmed';
          existingMatch.sourceKind = 'user-explicit';
          existingMatch.confirmedAt = existingMatch.confirmedAt ?? now;
          existingMatch.expiredAt = null;
          existingMatch.expireReason = null;
          existingMatch.updatedAt = now;
          return {
            status: 'confirmed' as const,
            id: existingMatch.id,
            state: 'confirmed' as const,
            superseded,
          };
        }

        if (entries.length >= DYNAMIC_PROFILE_CAPACITY) {
          throw new ProfileCapacityError();
        }
        const entry: DynamicProfileEntry = {
          id: randomUUID(),
          dimension,
          key,
          value,
          scope: 'global',
          projectId: null,
          state: 'confirmed',
          sourceKind: 'user-explicit',
          originIds: [],
          evidenceCount: 0,
          createdAt: now,
          updatedAt: now,
          confirmedAt: now,
          expiredAt: null,
          expiresAt: null,
          expireReason: null,
        };
        entries.push(entry);
        return {
          status: 'confirmed' as const,
          id: entry.id,
          state: 'confirmed' as const,
          superseded,
        };
      });
    },

    expire(idRaw: unknown, reasonRaw: unknown, now = Date.now()) {
      const id = requireUuidV4(idRaw);
      const reason = choice(reasonRaw, DYNAMIC_PROFILE_EXPIRE_REASONS);
      return mutate(entries => {
        const target = entries.find(e => e.id === id);
        if (!target) throw new ProfileNotFoundError();
        target.state = 'expired';
        target.expiredAt = now;
        target.expireReason = reason;
        target.updatedAt = now;
        return {
          status: 'expired' as const,
          id: target.id,
          state: target.state,
          reason,
        };
      });
    },

    list(
      filters: { state?: DynamicProfileState; dimension?: DynamicProfileDimension } = {},
      now = Date.now(),
    ): DynamicProfileViewEntry[] {
      const projected = projectDynamicProfileEntries(readEntries(), now);
      return projected.filter(entry => {
        if (filters.state && entry.effectiveState !== filters.state) return false;
        if (filters.dimension && entry.dimension !== filters.dimension) return false;
        return true;
      });
    },

    snapshot(now = Date.now()): DynamicProfileUiSnapshot {
      assertIsolatedDynamicProfileHome(profileHome, env, cwd);
      const exists = fs.lstatSync(dataFile, { throwIfNoEntry: false }) !== undefined;
      if (!exists) {
        return buildEmptyUiSnapshot(
          'uninitialized',
          'Isolated ~/.tailor-profile/ not initialized yet. UI panel remains read-only.',
        );
      }
      return summarizeDynamicProfileUi(readEntries(), now);
    },

    clear(): boolean {
      assertIsolatedDynamicProfileHome(profileHome, env, cwd);
      const dirStat = fs.lstatSync(profileHome, { throwIfNoEntry: false });
      if (!dirStat) return false;
      const removed = withLock(profileHome, () => {
        const fileStat = fs.lstatSync(dataFile, { throwIfNoEntry: false });
        if (!fileStat) return false;
        fs.unlinkSync(dataFile);
        return true;
      });
      if (removed) {
        try {
          if (fs.readdirSync(profileHome).length === 0) {
            fs.rmdirSync(profileHome);
          }
        } catch {
          // Leave directory intact if anything else appeared concurrently.
        }
      }
      return removed;
    },
  };
}

/**
 * Strictly read-only, fail-closed UI projection for the reserved ZHE-12 dynamic profile slot.
 * Never creates directories or files, and never throws into existing Tailor UI views.
 */
export function buildDynamicProfileUiSnapshot(
  env: NodeJS.ProcessEnv,
  cwd: string,
  now = Date.now(),
): DynamicProfileUiSnapshot {
  try {
    const profileHome = resolveDynamicProfileHome(undefined, env, cwd);
    return dynamicProfileStore(profileHome, env, cwd).snapshot(now);
  } catch {
    return buildEmptyUiSnapshot(
      'unavailable',
      'Dynamic profile data unavailable or failed isolation check. Formal rules unaffected.',
    );
  }
}

export function formatDynamicProfileSnapshot(snapshot: DynamicProfileUiSnapshot): string {
  const lines = [
    `Dynamic Profile (ZHE-12, read-only): status=${snapshot.status}`,
    `Total: ${snapshot.totals.total} (confirmed=${snapshot.totals.confirmed}, observing=${snapshot.totals.observing}, expired=${snapshot.totals.expired}, conflicts=${snapshot.totals.conflicts}, usable=${snapshot.totals.usable})`,
  ];
  for (const dim of DYNAMIC_PROFILE_DIMENSIONS) {
    const c = snapshot.byDimension[dim];
    lines.push(`- ${dim}: confirmed=${c.confirmed}, observing=${c.observing}, expired=${c.expired}, conflicts=${c.conflicts}`);
  }
  lines.push(`Grants: 0 | Write UI: disabled`);
  return lines.join('\n');
}
