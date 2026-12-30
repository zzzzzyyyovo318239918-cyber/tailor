import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseDocument, serializeDocument, type Frontmatter } from './frontmatter.js';
import {
  CATEGORIES,
  RULE_SOURCE_KINDS,
  SCOPES,
  SOURCE_AGENTS,
  TARGET_NAMES,
  type CandidateMeta,
  type Category,
  type LegacyMeta,
  type RuleMeta,
  type RuleSource,
  type RuleSourceKind,
  type Scope,
  type SourceAgent,
  type StoreKind,
  type TargetName,
} from './types.js';

export interface TargetConfig {
  global_path?: string | null;
}

export interface ProfileSyncConfig {
  user?: boolean;
  ai?: boolean;
}

export interface Config {
  version: number;
  default_target: TargetName;
  sync_targets?: TargetName[];
  targets: Partial<Record<TargetName, TargetConfig>>;
  counters: { rule: number; candidate: number; legacy: number };
  profile_sync?: ProfileSyncConfig;
}

export interface StoredDoc<M> {
  meta: M;
  body: string;
  path: string;
}

export type StoredRule = StoredDoc<RuleMeta>;
export type StoredCandidate = StoredDoc<CandidateMeta>;
export type StoredLegacy = StoredDoc<LegacyMeta>;

export function nowIso(date: Date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const absolute = Math.abs(offset);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
  );
}

export function homeDir(env: NodeJS.ProcessEnv): string {
  if (process.platform === 'win32') {
    return env.USERPROFILE || env.HOME || os.homedir();
  }
  return env.HOME || env.USERPROFILE || os.homedir();
}

export function resolveTailorHome(
  homeArg: string | null | undefined,
  env: NodeJS.ProcessEnv,
  cwd: string,
): string {
  if (homeArg && homeArg.trim() !== '') {
    return path.resolve(cwd, homeArg);
  }
  if (env.TAILOR_HOME && env.TAILOR_HOME.trim() !== '') {
    return path.resolve(cwd, env.TAILOR_HOME);
  }
  return path.join(homeDir(env), '.tailor');
}

export function configPath(home: string): string {
  return path.join(home, 'config.json');
}

export function rulesDir(home: string): string {
  return path.join(home, 'rules');
}

export function candidatesDir(home: string): string {
  return path.join(home, 'candidates');
}

export function legacyDir(home: string): string {
  return path.join(home, 'legacy');
}

export function reportsDir(home: string): string {
  return path.join(home, 'reports');
}

export function eventsPath(home: string): string {
  return path.join(home, 'events.jsonl');
}

function defaultConfig(): Config {
  return {
    version: 1,
    default_target: 'dsh',
    targets: {},
    counters: { rule: 0, candidate: 0, legacy: 0 },
  };
}

function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
}

function normalizeConfig(raw: unknown): Config {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('config.json must contain a JSON object');
  }
  const record = raw as Record<string, unknown>;
  const rawTargets =
    typeof record.targets === 'object' && record.targets !== null && !Array.isArray(record.targets)
      ? (record.targets as Record<string, unknown>)
      : {};
  const targets: Partial<Record<TargetName, TargetConfig>> = {};
  for (const name of TARGET_NAMES) {
    const candidate = rawTargets[name];
    if (typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate)) {
      const globalPath = (candidate as Record<string, unknown>).global_path;
      if (typeof globalPath === 'string' || globalPath === null) {
        targets[name] = { global_path: globalPath };
      }
    }
  }
  const rawCounters =
    typeof record.counters === 'object' && record.counters !== null && !Array.isArray(record.counters)
      ? (record.counters as Record<string, unknown>)
      : {};
  let profileSync: ProfileSyncConfig | undefined;
  if (Object.hasOwn(record, 'profile_sync') && record.profile_sync !== undefined) {
    const rawPs = record.profile_sync;
    if (typeof rawPs !== 'object' || rawPs === null || Array.isArray(rawPs)) {
      throw new Error('config.json "profile_sync" must be an object');
    }
    const psRecord = rawPs as Record<string, unknown>;
    const normalized: ProfileSyncConfig = {};
    for (const key of ['user', 'ai'] as const) {
      if (Object.hasOwn(psRecord, key) && psRecord[key] !== undefined) {
        if (typeof psRecord[key] !== 'boolean') {
          throw new Error(`config.json "profile_sync.${key}" must be a boolean`);
        }
        normalized[key] = psRecord[key] as boolean;
      }
    }
    profileSync = normalized;
  }
  let syncTargets: TargetName[] | undefined;
  if (Object.hasOwn(record, 'sync_targets') && record.sync_targets !== undefined) {
    const rawSyncTargets = record.sync_targets;
    if (!Array.isArray(rawSyncTargets) || rawSyncTargets.length === 0) {
      throw new Error('config.json "sync_targets" must be a non-empty array of valid target names');
    }
    const deduped: TargetName[] = [];
    for (const item of rawSyncTargets) {
      if (typeof item !== 'string' || !TARGET_NAMES.includes(item as TargetName)) {
        throw new Error(`config.json "sync_targets" contains invalid target "${String(item)}"`);
      }
      if (!deduped.includes(item as TargetName)) deduped.push(item as TargetName);
    }
    syncTargets = deduped;
  }
  const config: Config = {
    version: 1,
    default_target: TARGET_NAMES.includes(record.default_target as TargetName)
      ? (record.default_target as TargetName)
      : 'dsh',
    targets,
    counters: {
      rule: nonNegativeInt(rawCounters.rule),
      candidate: nonNegativeInt(rawCounters.candidate),
      legacy: nonNegativeInt(rawCounters.legacy),
    },
  };
  if (syncTargets !== undefined) {
    config.sync_targets = syncTargets;
  }
  if (profileSync !== undefined) {
    config.profile_sync = profileSync;
  }
  return config;
}

export function loadConfig(home: string): Config {
  const file = configPath(home);
  if (!fs.existsSync(file)) {
    throw new Error(`Tailor home is not initialized at ${home}. Run "tailor init" first.`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`);
  }
  return normalizeConfig(raw);
}

function writeAtomic(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  try {
    fs.writeFileSync(temporary, content, 'utf8');
    fs.renameSync(temporary, file);
  } catch (error) {
    try {
      fs.rmSync(temporary, { force: true });
    } catch {
      // Ignore cleanup failure; surface the original write error.
    }
    throw error;
  }
}

function writeConfig(home: string, config: Config): void {
  writeAtomic(configPath(home), `${JSON.stringify(config, null, 2)}\n`);
}

export function updateProfileSyncConfig(home: string, setting: { user: boolean; ai: boolean }): Config {
  const config = loadConfig(home);
  config.profile_sync = { user: setting.user, ai: setting.ai };
  writeConfig(home, config);
  return config;
}

export interface InitResult {
  created: boolean;
  home: string;
  config: Config;
}

export function initStore(home: string, withGit = false): InitResult {
  fs.mkdirSync(home, { recursive: true });
  for (const dir of [rulesDir(home), candidatesDir(home), legacyDir(home), reportsDir(home)]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const existed = fs.existsSync(configPath(home));
  let config: Config;
  if (existed) {
    config = loadConfig(home);
  } else {
    config = defaultConfig();
    writeConfig(home, config);
  }
  if (withGit) {
    const gitDir = path.join(home, '.git');
    if (!fs.existsSync(gitDir)) {
      try {
        execFileSync('git', ['init', '--quiet'], { cwd: home, stdio: 'ignore' });
      } catch (error) {
        throw new Error(`git init failed in ${home}: ${(error as Error).message}`);
      }
    }
  }
  if (!existed) {
    appendEvent(home, { type: 'init', version: config.version });
  }
  return { created: !existed, home, config };
}

export function appendEvent(home: string, event: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...event };
  delete rest.at;
  const record = { at: nowIso(), ...rest };
  fs.mkdirSync(home, { recursive: true });
  fs.appendFileSync(eventsPath(home), `${JSON.stringify(record)}\n`, 'utf8');
  return record;
}

export interface ReadEventsResult {
  events: Array<Record<string, unknown>>;
  invalid: number;
}

export function readEvents(home: string): ReadEventsResult {
  const file = eventsPath(home);
  if (!fs.existsSync(file)) return { events: [], invalid: 0 };
  const events: Array<Record<string, unknown>> = [];
  let invalid = 0;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    try {
      const parsed = JSON.parse(line);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        events.push(parsed as Record<string, unknown>);
      } else {
        invalid += 1;
      }
    } catch {
      invalid += 1;
    }
  }
  return { events, invalid };
}

export const CORRECTION_SOURCES = ['session', 'retro', 'self-review'] as const;
export type CorrectionSource = (typeof CORRECTION_SOURCES)[number];

const SECRET_PATTERNS = [
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|xox[baprs]-[A-Za-z0-9_-]{8,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,})\b/,
  /\bBearer\s+\S+/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /(?:password|passwd|secret|token|api[_ -]?key|access[_-]?token|密码|密钥|口令|令牌)["']?\s*[:=：]\s*\S+/i,
  /\b(?:https?|ssh):\/\/[^/\s:@]+:[^/\s@]+@[^\s/]+/i,
];

const RAW_QUOTE_LABEL_PATTERNS = [
  /(?:用户)?(?:原话|原文)\s*[:：]/,
  /逐字引用\s*[:：]/,
  /\b(?:verbatim|exact\s+quote|raw\s+quote)\s*[:：]/i,
];

export function assertSafeSelfReviewSummary(text: string): void {
  const normalized = text.normalize('NFKC');
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(normalized)) {
      throw new Error('Self-review summary must not contain secrets, tokens, or credentials.');
    }
  }
  for (const pattern of RAW_QUOTE_LABEL_PATTERNS) {
    if (pattern.test(normalized)) {
      throw new Error('Self-review summary must be a desensitized rework summary, not a labeled verbatim user quote.');
    }
  }
}

export interface CorrectionEvent {
  at: string;
  type: 'correction.observed';
  quote: string;
  agent: SourceAgent;
  project: string | null;
  rule_id: string | null;
  source: CorrectionSource;
}

export interface RecordCorrectionInput {
  quote: string;
  ruleId?: string | null;
  agent?: SourceAgent;
  project?: string | null;
  source?: CorrectionSource;
  cwd: string;
}

export function recordCorrection(home: string, input: RecordCorrectionInput): CorrectionEvent {
  loadConfig(home);
  const quote = input.quote.trim();
  if (quote === '') {
    throw new Error('correction quote must not be empty');
  }
  const agent = input.agent ?? 'manual';
  if (!SOURCE_AGENTS.includes(agent)) {
    throw new Error(`--agent must be one of: ${SOURCE_AGENTS.join(', ')}`);
  }
  const source = input.source ?? 'session';
  if (!CORRECTION_SOURCES.includes(source)) {
    throw new Error(`--source must be one of: ${CORRECTION_SOURCES.join(', ')}`);
  }
  let ruleId: string | null = null;
  const rawRuleId = input.ruleId && input.ruleId.trim() !== '' ? input.ruleId.trim() : null;
  if (source === 'self-review') {
    if (rawRuleId === null) {
      throw new Error('--source self-review requires --rule <rule-id> referencing an existing active rule.');
    }
    assertSafeSelfReviewSummary(quote);
  }
  if (rawRuleId !== null) {
    if (!/^r-\d{4,}$/.test(rawRuleId)) {
      throw new Error(`--rule must reference an active rule id (r-NNNN); got "${rawRuleId}"`);
    }
    const doc = findDoc(home, rawRuleId);
    if (!doc) {
      throw new Error(`Rule not found: ${rawRuleId}`);
    }
    const rule = doc as StoredRule;
    if (rule.meta.state !== 'active') {
      throw new Error(
        `Rule ${rawRuleId} is not active (state=${String(rule.meta.state)}); only active rules can be recorded as recurrences.`,
      );
    }
    ruleId = rawRuleId;
  }
  const project = input.project && input.project.trim() !== '' ? path.resolve(input.cwd, input.project) : null;
  const written = appendEvent(home, {
    type: 'correction.observed',
    quote,
    agent,
    project,
    rule_id: ruleId,
    source,
  });
  return {
    at: String(written.at),
    type: 'correction.observed',
    quote,
    agent,
    project,
    rule_id: ruleId,
    source,
  };
}

function makeProjectPath(scope: Scope, projectArg: string | null | undefined, cwd: string): string | null {
  if (scope === 'global') {
    if (projectArg && projectArg.trim() !== '') {
      throw new Error('--project is only valid with --scope project');
    }
    return null;
  }
  if (!projectArg || projectArg.trim() === '') {
    throw new Error('--scope project requires --project <dir>');
  }
  return path.resolve(cwd, projectArg);
}

export function normalizeProjectPath(projectPath: string): string {
  return path.resolve(projectPath);
}

function comparisonPath(file: string): string {
  const resolved = path.resolve(file);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function samePath(left: string, right: string): boolean {
  return comparisonPath(left) === comparisonPath(right);
}

export function scopeKey(scope: Scope, projectPath: string | null): string {
  if (scope === 'global') return 'global';
  if (!projectPath) throw new Error('project scope requires project_path');
  return `project:${comparisonPath(normalizeProjectPath(projectPath))}`;
}

function normalizeRuleText(text: string): string {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (normalized === '') {
    throw new Error('rule text must not be empty');
  }
  return normalized;
}

function duplicateText(text: string): string {
  return normalizeRuleText(text).toLowerCase().replace(/\s+/g, ' ');
}

export function ruleText(doc: { body: string }): string {
  return doc.body.endsWith('\n') ? doc.body.slice(0, -1) : doc.body;
}

function detectKind(id: string): StoreKind | null {
  if (/^r-\d{4,}$/.test(id)) return 'rule';
  if (/^c-\d{4,}$/.test(id)) return 'candidate';
  if (/^l-\d{4,}$/.test(id)) return 'legacy';
  return null;
}

function docPath(home: string, kind: StoreKind, id: string): string {
  const dir = kind === 'rule' ? rulesDir(home) : kind === 'candidate' ? candidatesDir(home) : legacyDir(home);
  return path.join(dir, `${id}.md`);
}

function prefixFor(kind: StoreKind): string {
  return kind === 'rule' ? 'r' : kind === 'candidate' ? 'c' : 'l';
}

function validateTimestamp(meta: Frontmatter, key: string, file: string): string {
  const value = meta[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${file}: frontmatter "${key}" must be a non-empty string`);
  }
  return value;
}

function validateSource(raw: unknown, file: string): RuleSource {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${file}: frontmatter "source" must be an object`);
  }
  const record = raw as Record<string, unknown>;
  const kind = record.kind;
  if (typeof kind !== 'string' || !RULE_SOURCE_KINDS.includes(kind as RuleSourceKind)) {
    throw new Error(`${file}: source.kind must be one of: ${RULE_SOURCE_KINDS.join(', ')}`);
  }
  const agent = record.agent;
  if (typeof agent !== 'string' || !SOURCE_AGENTS.includes(agent as SourceAgent)) {
    throw new Error(`${file}: source.agent must be one of: ${SOURCE_AGENTS.join(', ')}`);
  }
  for (const key of ['quote', 'session', 'project'] as const) {
    if (!(key in record) || (record[key] !== null && typeof record[key] !== 'string')) {
      throw new Error(`${file}: source.${key} must be a string or null`);
    }
  }
  const at = validateTimestamp(record as Frontmatter, 'at', file);
  return {
    kind: kind as RuleSourceKind,
    agent: agent as SourceAgent,
    quote: record.quote as string | null,
    session: record.session as string | null,
    project: record.project as string | null,
    at,
  };
}

function validateCommonMeta(meta: Frontmatter, file: string, id: string): {
  scope: Scope;
  project_path: string | null;
  category: Category;
  created: string;
  updated: string;
  tags: string[];
} {
  if (meta.id !== id) {
    throw new Error(`${file}: frontmatter id "${String(meta.id)}" does not match filename id "${id}"`);
  }
  const scope = meta.scope;
  if (scope !== 'global' && scope !== 'project') {
    throw new Error(`${file}: scope must be "global" or "project"`);
  }
  const projectPath = meta.project_path;
  if (scope === 'global') {
    if (projectPath !== null) {
      throw new Error(`${file}: global rules must have project_path: null`);
    }
  } else if (typeof projectPath !== 'string' || projectPath.trim() === '') {
    throw new Error(`${file}: project rules require a non-empty project_path`);
  }
  const category = meta.category;
  if (typeof category !== 'string' || !CATEGORIES.includes(category as Category)) {
    throw new Error(`${file}: invalid category "${String(category)}"`);
  }
  const created = validateTimestamp(meta, 'created', file);
  const updated = validateTimestamp(meta, 'updated', file);
  const tags = meta.tags;
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error(`${file}: frontmatter "tags" must be an array of strings`);
  }
  return {
    scope: scope as Scope,
    project_path: (projectPath as string | null) ?? null,
    category: category as Category,
    created,
    updated,
    tags: tags as string[],
  };
}

function validateRule(meta: Frontmatter, file: string, id: string): RuleMeta {
  const common = validateCommonMeta(meta, file, id);
  if (meta.state !== 'active' && meta.state !== 'disabled') {
    throw new Error(`${file}: rule state must be "active" or "disabled"`);
  }
  const source = validateSource(meta.source, file);
  if (meta.confirmed_at !== undefined && typeof meta.confirmed_at !== 'string') {
    throw new Error(`${file}: confirmed_at must be a string when present`);
  }
  if (
    meta.superseded_by !== undefined &&
    meta.superseded_by !== null &&
    typeof meta.superseded_by !== 'string'
  ) {
    throw new Error(`${file}: superseded_by must be a string or null when present`);
  }
  return {
    id,
    ...common,
    state: meta.state,
    source,
    confirmed_at: meta.confirmed_at as string | undefined,
    superseded_by: (meta.superseded_by as string | null | undefined) ?? null,
  };
}

function validateCandidate(meta: Frontmatter, file: string, id: string): CandidateMeta {
  const common = validateCommonMeta(meta, file, id);
  if (meta.state !== 'candidate') {
    throw new Error(`${file}: candidate state must be "candidate"`);
  }
  const source = validateSource(meta.source, file);
  if (!Array.isArray(meta.conflicts) || meta.conflicts.some((item) => typeof item !== 'string')) {
    throw new Error(`${file}: frontmatter "conflicts" must be an array of rule ids`);
  }
  return {
    id,
    ...common,
    state: 'candidate',
    source,
    conflicts: meta.conflicts as string[],
  };
}

function validateLegacy(meta: Frontmatter, file: string, id: string): LegacyMeta {
  if (meta.kind !== 'legacy') {
    throw new Error(`${file}: legacy kind must be "legacy"`);
  }
  if (typeof meta.source_path !== 'string' || meta.source_path.trim() === '') {
    throw new Error(`${file}: legacy source_path must be a non-empty string`);
  }
  if (typeof meta.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(meta.sha256)) {
    throw new Error(`${file}: legacy sha256 must be a 64-character lowercase hex digest`);
  }
  const scope = meta.scope;
  if (scope !== 'global' && scope !== 'project') {
    throw new Error(`${file}: scope must be "global" or "project"`);
  }
  const projectPath = meta.project_path;
  if (scope === 'global') {
    if (projectPath !== null) {
      throw new Error(`${file}: global legacy packs must have project_path: null`);
    }
  } else if (typeof projectPath !== 'string' || projectPath.trim() === '') {
    throw new Error(`${file}: project legacy packs require a non-empty project_path`);
  }
  return {
    id,
    kind: 'legacy',
    source_path: meta.source_path,
    sha256: meta.sha256,
    scope: scope as Scope,
    project_path: (projectPath as string | null) ?? null,
    imported_at: validateTimestamp(meta, 'imported_at', file),
  };
}

function readDocFile<M>(
  filePath: string,
  validate: (meta: Frontmatter, file: string, id: string) => M,
): StoredDoc<M> {
  let parsed;
  try {
    parsed = parseDocument(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`${filePath}: ${(error as Error).message}`);
  }
  const base = path.basename(filePath, '.md');
  const meta = validate(parsed.meta, filePath, base);
  return { meta, body: parsed.body, path: filePath };
}

export function listRules(home: string): StoredRule[] {
  const dir = rulesDir(home);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /^r-\d{4,}\.md$/.test(name))
    .sort()
    .map((name) => readDocFile(path.join(dir, name), validateRule));
}

export function listCandidates(home: string): StoredCandidate[] {
  const dir = candidatesDir(home);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /^c-\d{4,}\.md$/.test(name))
    .sort()
    .map((name) => readDocFile(path.join(dir, name), validateCandidate));
}

export function listLegacy(home: string): StoredLegacy[] {
  const dir = legacyDir(home);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /^l-\d{4,}\.md$/.test(name))
    .sort()
    .map((name) => readDocFile(path.join(dir, name), validateLegacy));
}

export function findDoc(home: string, id: string): StoredRule | StoredCandidate | StoredLegacy | null {
  const kind = detectKind(id);
  if (!kind) return null;
  const file = docPath(home, kind, id);
  if (!fs.existsSync(file)) return null;
  if (kind === 'rule') return readDocFile(file, validateRule);
  if (kind === 'candidate') return readDocFile(file, validateCandidate);
  return readDocFile(file, validateLegacy);
}

export function allocateId(home: string, kind: StoreKind): string {
  const config = loadConfig(home);
  const prefix = prefixFor(kind);
  let next = config.counters[kind] + 1;
  let id = `${prefix}-${String(next).padStart(4, '0')}`;
  while (fs.existsSync(docPath(home, kind, id))) {
    next += 1;
    id = `${prefix}-${String(next).padStart(4, '0')}`;
  }
  config.counters[kind] = next;
  writeConfig(home, config);
  return id;
}

function writeDocAtomic(file: string, content: string): void {
  writeAtomic(file, content);
}

export function writeRule(home: string, meta: RuleMeta, text: string): StoredRule {
  const normalized = normalizeRuleText(text);
  const file = docPath(home, 'rule', meta.id);
  writeDocAtomic(file, serializeDocument(meta as unknown as Frontmatter, `${normalized}\n`));
  return { meta, body: `${normalized}\n`, path: file };
}

export function writeCandidate(home: string, meta: CandidateMeta, text: string): StoredCandidate {
  const normalized = normalizeRuleText(text);
  const file = docPath(home, 'candidate', meta.id);
  writeDocAtomic(file, serializeDocument(meta as unknown as Frontmatter, `${normalized}\n`));
  return { meta, body: `${normalized}\n`, path: file };
}

export function writeLegacy(home: string, meta: LegacyMeta, body: string): StoredLegacy {
  const file = docPath(home, 'legacy', meta.id);
  writeDocAtomic(file, serializeDocument(meta as unknown as Frontmatter, body));
  return { meta, body, path: file };
}

export function createRuleDraft(
  home: string,
  input: {
    text: string;
    scope: Scope;
    projectArg?: string | null;
    category: Category;
    sourceAgent: SourceAgent;
    sourceQuote?: string | null;
    cwd: string;
  },
): { meta: RuleMeta; text: string } {
  const text = normalizeRuleText(input.text);
  const projectPath = makeProjectPath(input.scope, input.projectArg, input.cwd);
  if (input.sourceAgent !== 'manual' && (!input.sourceQuote || input.sourceQuote.trim() === '')) {
    throw new Error(`--source-agent ${input.sourceAgent} requires --source-quote "<text>"`);
  }
  const now = nowIso();
  const id = allocateId(home, 'rule');
  const meta: RuleMeta = {
    id,
    scope: input.scope,
    project_path: projectPath,
    category: input.category,
    state: 'active',
    created: now,
    updated: now,
    tags: [],
    source: {
      kind: input.sourceAgent === 'manual' ? 'manual' : 'correction',
      agent: input.sourceAgent,
      quote: input.sourceQuote && input.sourceQuote.trim() !== '' ? input.sourceQuote : null,
      session: null,
      project: projectPath,
      at: now,
    },
    superseded_by: null,
  };
  return { meta, text };
}

export function createCandidateDraft(
  home: string,
  input: {
    text: string;
    scope: Scope;
    projectArg?: string | null;
    category: Category;
    sourceAgent: SourceAgent;
    sourceKind?: 'correction' | 'self-review';
    quote: string;
    conflicts: string[];
    cwd: string;
  },
): { meta: CandidateMeta; text: string } {
  const text = normalizeRuleText(input.text);
  const projectPath = makeProjectPath(input.scope, input.projectArg, input.cwd);
  if (input.quote.trim() === '') {
    throw new Error('--quote "<text>" (or --basis "<summary>" for self-review) is required for candidates');
  }
  const kind: RuleSourceKind =
    input.sourceKind ?? (input.sourceAgent === 'manual' ? 'manual' : 'correction');
  if (kind === 'self-review') {
    assertSafeSelfReviewSummary(text);
    assertSafeSelfReviewSummary(input.quote);
  }
  const now = nowIso();
  const id = allocateId(home, 'candidate');
  const meta: CandidateMeta = {
    id,
    scope: input.scope,
    project_path: projectPath,
    category: input.category,
    state: 'candidate',
    created: now,
    updated: now,
    tags: [],
    source: {
      kind,
      agent: input.sourceAgent,
      quote: input.quote,
      session: null,
      project: projectPath,
      at: now,
    },
    conflicts: [...input.conflicts],
  };
  return { meta, text };
}

export function findDuplicateRule(
  home: string,
  scope: Scope,
  projectPath: string | null,
  text: string,
): StoredRule | null {
  const target = duplicateText(text);
  const key = scopeKey(scope, projectPath);
  for (const doc of listRules(home)) {
    if (scopeKey(doc.meta.scope, doc.meta.project_path) !== key) continue;
    if (duplicateText(ruleText(doc)) === target) return doc;
  }
  return null;
}

export function findDuplicateCandidate(
  home: string,
  scope: Scope,
  projectPath: string | null,
  text: string,
): StoredCandidate | null {
  const target = duplicateText(text);
  const key = scopeKey(scope, projectPath);
  for (const doc of listCandidates(home)) {
    if (scopeKey(doc.meta.scope, doc.meta.project_path) !== key) continue;
    if (duplicateText(ruleText(doc)) === target) return doc;
  }
  return null;
}

export function normalizeScopeProject(
  scope: Scope,
  projectArg: string | null | undefined,
  cwd: string,
): { scope: Scope; projectPath: string | null } {
  return { scope, projectPath: makeProjectPath(scope, projectArg, cwd) };
}

export function removeCandidate(home: string, id: string): void {
  const file = docPath(home, 'candidate', id);
  if (fs.existsSync(file)) fs.rmSync(file, { force: true });
}

// Panels can switch a rule twice in the same second. Keep revisions distinct.
function nextRuleRevision(previous: string): string {
  const last = Date.parse(previous);
  return new Date(Number.isFinite(last) ? Math.max(Date.now(), last + 1) : Date.now()).toISOString();
}

export function disableRule(home: string, doc: StoredRule, supersededBy?: string | null): StoredRule {
  const meta: RuleMeta = {
    ...doc.meta,
    state: 'disabled',
    updated: nextRuleRevision(doc.meta.updated),
    superseded_by: supersededBy ?? doc.meta.superseded_by ?? null,
  };
  return writeRule(home, meta, ruleText(doc));
}

export function enableRule(home: string, doc: StoredRule): StoredRule {
  const meta: RuleMeta = {
    ...doc.meta,
    state: 'active',
    updated: nextRuleRevision(doc.meta.updated),
    superseded_by: null,
  };
  return writeRule(home, meta, ruleText(doc));
}

export function hashContent(content: Buffer | string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function importLegacy(
  home: string,
  sourcePath: string,
  scope: Scope,
  projectPath: string | null,
): { doc: StoredLegacy; created: boolean } {
  const absolute = path.resolve(sourcePath);
  if (!fs.existsSync(absolute)) {
    throw new Error(`Legacy source file not found: ${absolute}`);
  }
  const bytes = fs.readFileSync(absolute);
  const sha256 = hashContent(bytes);
  const body = bytes.toString('utf8');
  const existing = listLegacy(home).find(
    (doc) =>
      doc.meta.sha256 === sha256 &&
      scopeKey(doc.meta.scope, doc.meta.project_path) === scopeKey(scope, projectPath),
  );
  if (existing) {
    return { doc: existing, created: false };
  }
  const now = nowIso();
  const id = allocateId(home, 'legacy');
  const meta: LegacyMeta = {
    id,
    kind: 'legacy',
    source_path: absolute,
    sha256,
    scope,
    project_path: projectPath,
    imported_at: now,
  };
  return { doc: writeLegacy(home, meta, body), created: true };
}

export function readConfigForDoctor(home: string): Config {
  return loadConfig(home);
}
