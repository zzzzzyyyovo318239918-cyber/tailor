import fs from 'node:fs';
import path from 'node:path';
import { parseDocument, type Frontmatter } from './frontmatter.js';
import {
  candidatesDir,
  configPath,
  eventsPath,
  legacyDir,
  loadConfig,
  normalizeProjectPath,
  ruleText,
  rulesDir,
  samePath,
  scopeKey,
  type Config,
  type StoredCandidate,
  type StoredLegacy,
  type StoredRule,
} from './store.js';
import {
  BLOCK_BUDGET_BYTES,
  ManagedBlockError,
  renderManagedBlock,
  resolveProjectTargetPath,
  resolveTargetPath,
  targetBudgetBytes,
} from './sync.js';
import {
  hasProfileMarkers,
  inspectManagedBlocks,
  loadProfileZonesForSync,
  renderProfileBlock,
  type LoadedProfileZones,
  type ProfileZone,
} from './profile-sync.js';
import {
  CATEGORIES,
  RULE_SOURCE_KINDS,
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
  type TargetName,
} from './types.js';

export const MAX_RULE_LENGTH = 300;
export const BLOCK_WARNING_BYTES = Math.floor(BLOCK_BUDGET_BYTES * 0.75);

export type FindingSeverity = 'error' | 'warning';

export interface DoctorFinding {
  severity: FindingSeverity;
  code: string;
  message: string;
  path?: string;
  id?: string;
}

export interface DoctorTargetReport {
  target: TargetName;
  path: string;
  scope: 'global' | 'project';
  project_path: string | null;
  status: 'ok' | 'missing' | 'drift' | 'unpaired' | 'error';
  block_bytes: number;
  rules_block_bytes: number;
  profile_block_bytes: number;
  user_profile_block_bytes: number;
  ai_profile_block_bytes: number;
  profile_status: 'off' | 'ok' | 'drift' | 'unpaired' | 'error';
  ai_profile_status: 'off' | 'ok' | 'drift' | 'unpaired' | 'error';
  budget_bytes: number;
}

export interface DoctorReport {
  ok: boolean;
  home: string;
  counts: {
    rules: number;
    active_rules: number;
    disabled_rules: number;
    candidates: number;
    legacy: number;
    events: number;
    errors: number;
    warnings: number;
  };
  targets: DoctorTargetReport[];
  findings: DoctorFinding[];
}

export interface DoctorOptions {
  home: string;
  env: NodeJS.ProcessEnv;
  cwd: string;
  target?: TargetName | null;
  project?: string | null;
  profileHome?: string | null;
}

function addFinding(
  findings: DoctorFinding[],
  severity: FindingSeverity,
  code: string,
  message: string,
  extra: { path?: string; id?: string } = {},
): void {
  const entry: DoctorFinding = { severity, code, message };
  if (extra.path !== undefined) entry.path = extra.path;
  if (extra.id !== undefined) entry.id = extra.id;
  findings.push(entry);
}

function duplicateKey(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim().toLowerCase().replace(/\s+/g, ' ');
}

function validateCommon(
  meta: Frontmatter,
  file: string,
  expectedId: string,
  findings: DoctorFinding[],
): {
  valid: boolean;
  scope?: Scope;
  project_path?: string | null;
  category?: Category;
  created?: string;
  updated?: string;
  tags?: string[];
} {
  let valid = true;
  if (meta.id !== expectedId) {
    addFinding(findings, 'error', 'invalid_schema', `Frontmatter id "${String(meta.id)}" does not match filename id "${expectedId}".`, {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  const scope = meta.scope;
  if (scope !== 'global' && scope !== 'project') {
    addFinding(findings, 'error', 'invalid_enum', `Invalid scope "${String(scope)}"; expected "global" or "project".`, {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  const projectPath = meta.project_path;
  if (scope === 'global' && projectPath !== null) {
    addFinding(findings, 'error', 'invalid_schema', 'Global entry must have project_path: null.', {
      path: file,
      id: expectedId,
    });
    valid = false;
  } else if (scope === 'project' && (typeof projectPath !== 'string' || projectPath.trim() === '')) {
    addFinding(findings, 'error', 'missing_field', 'Project entry requires a non-empty project_path.', {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  const category = meta.category;
  if (typeof category !== 'string' || !CATEGORIES.includes(category as Category)) {
    addFinding(findings, 'error', 'invalid_enum', `Invalid category "${String(category)}".`, {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  for (const key of ['created', 'updated'] as const) {
    if (typeof meta[key] !== 'string' || (meta[key] as string).trim() === '') {
      addFinding(findings, 'error', 'missing_field', `Frontmatter "${key}" must be a non-empty string.`, {
        path: file,
        id: expectedId,
      });
      valid = false;
    }
  }
  if (!Array.isArray(meta.tags) || meta.tags.some((item) => typeof item !== 'string')) {
    addFinding(findings, 'error', 'invalid_schema', 'Frontmatter "tags" must be an array of strings.', {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  if (!valid) return { valid: false };
  return {
    valid: true,
    scope: scope as Scope,
    project_path: (projectPath as string | null) ?? null,
    category: category as Category,
    created: meta.created as string,
    updated: meta.updated as string,
    tags: meta.tags as string[],
  };
}

function validateSourceField(
  raw: unknown,
  file: string,
  expectedId: string,
  findings: DoctorFinding[],
): RuleSource | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    addFinding(findings, 'error', 'missing_field', 'Frontmatter "source" must be an object.', {
      path: file,
      id: expectedId,
    });
    return null;
  }
  const record = raw as Record<string, unknown>;
  let valid = true;
  if (typeof record.kind !== 'string' || !RULE_SOURCE_KINDS.includes(record.kind as RuleSourceKind)) {
    addFinding(findings, 'error', 'invalid_enum', `Invalid source.kind "${String(record.kind)}".`, {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  if (typeof record.agent !== 'string' || !SOURCE_AGENTS.includes(record.agent as SourceAgent)) {
    addFinding(findings, 'error', 'invalid_enum', `Invalid source.agent "${String(record.agent)}".`, {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  for (const key of ['quote', 'session', 'project'] as const) {
    if (!(key in record) || (record[key] !== null && typeof record[key] !== 'string')) {
      addFinding(findings, 'error', 'invalid_schema', `source.${key} must be a string or null.`, {
        path: file,
        id: expectedId,
      });
      valid = false;
    }
  }
  if (typeof record.at !== 'string' || record.at.trim() === '') {
    addFinding(findings, 'error', 'missing_field', 'source.at must be a non-empty string.', {
      path: file,
      id: expectedId,
    });
    valid = false;
  }
  if (!valid) return null;
  return {
    kind: record.kind as RuleSourceKind,
    agent: record.agent as SourceAgent,
    quote: record.quote as string | null,
    session: record.session as string | null,
    project: record.project as string | null,
    at: record.at as string,
  };
}

function scanDocDir(
  dir: string,
  pattern: RegExp,
  kindLabel: 'rule' | 'candidate' | 'legacy',
  findings: DoctorFinding[],
): Array<{ file: string; baseId: string; meta: Frontmatter; body: string }> {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir).sort();
  const parsed: Array<{ file: string; baseId: string; meta: Frontmatter; body: string }> = [];
  for (const name of entries) {
    const file = path.join(dir, name);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(file);
    } catch (error) {
      addFinding(findings, 'error', 'corrupt_file', `Cannot stat ${kindLabel} file: ${(error as Error).message}`, { path: file });
      continue;
    }
    if (!stat.isFile()) continue;
    if (!pattern.test(name)) {
      if (name.endsWith('.md')) {
        addFinding(findings, 'warning', 'unexpected_file', `Unexpected ${kindLabel} filename "${name}".`, { path: file });
      }
      continue;
    }
    const baseId = path.basename(name, '.md');
    try {
      const doc = parseDocument(fs.readFileSync(file, 'utf8'));
      parsed.push({ file, baseId, meta: doc.meta, body: doc.body });
    } catch (error) {
      addFinding(findings, 'error', 'corrupt_file', `Failed to parse ${kindLabel} file: ${(error as Error).message}`, {
        path: file,
        id: baseId,
      });
    }
  }
  return parsed;
}

function checkByteBudget(
  file: string,
  target: TargetName,
  bytes: number,
  findings: DoctorFinding[],
): void {
  const budgetBytes = targetBudgetBytes(target);
  const warningBytes = Math.floor(budgetBytes * 0.75);
  const label = target === 'antigravity' ? '24 KB' : '64 KB';
  if (bytes > budgetBytes) {
    addFinding(
      findings,
      'error',
      'block_size_exceeded',
      `Managed block for ${target} is ${bytes} bytes, exceeding the ${label} (${budgetBytes} bytes) budget.`,
      { path: file },
    );
  } else if (bytes >= warningBytes) {
    addFinding(
      findings,
      'warning',
      'block_size_warning',
      `Managed block for ${target} is ${bytes} bytes (>= 75% of the ${label} / ${budgetBytes} bytes budget).`,
      { path: file },
    );
  }
}

export function runDoctor(options: DoctorOptions): DoctorReport {
  const findings: DoctorFinding[] = [];
  const targets: DoctorTargetReport[] = [];

  let config: Config | null = null;
  const cfgFile = configPath(options.home);
  if (!fs.existsSync(cfgFile)) {
    addFinding(findings, 'error', 'not_initialized', `Tailor home is not initialized at ${options.home}. Run "tailor init" first.`, {
      path: cfgFile,
    });
  } else {
    try {
      config = loadConfig(options.home);
    } catch (error) {
      addFinding(findings, 'error', 'corrupt_config', `Cannot load config.json: ${(error as Error).message}`, {
        path: cfgFile,
      });
    }
  }

  const rawRules = scanDocDir(rulesDir(options.home), /^r-\d{4,}\.md$/, 'rule', findings);
  const rawCandidates = scanDocDir(candidatesDir(options.home), /^c-\d{4,}\.md$/, 'candidate', findings);
  const rawLegacy = scanDocDir(legacyDir(options.home), /^l-\d{4,}\.md$/, 'legacy', findings);

  const seenIds = new Map<string, string>();
  const recordId = (rawId: unknown, fallbackId: string, file: string): void => {
    const id = typeof rawId === 'string' && rawId.trim() !== '' ? rawId : fallbackId;
    const prev = seenIds.get(id);
    if (prev !== undefined) {
      addFinding(findings, 'error', 'duplicate_id', `Duplicate ID "${id}" also found in ${prev}.`, {
        path: file,
        id,
      });
    } else {
      seenIds.set(id, file);
    }
  };

  const validRules: StoredRule[] = [];
  for (const item of rawRules) {
    recordId(item.meta.id, item.baseId, item.file);
    const common = validateCommon(item.meta, item.file, item.baseId, findings);
    let stateValid = true;
    if (item.meta.state !== 'active' && item.meta.state !== 'disabled') {
      addFinding(findings, 'error', 'invalid_enum', `Invalid rule state "${String(item.meta.state)}".`, {
        path: item.file,
        id: item.baseId,
      });
      stateValid = false;
    }
    const source = validateSourceField(item.meta.source, item.file, item.baseId, findings);
    let extraValid = true;
    if (item.meta.confirmed_at !== undefined && typeof item.meta.confirmed_at !== 'string') {
      addFinding(findings, 'error', 'invalid_schema', 'confirmed_at must be a string when present.', {
        path: item.file,
        id: item.baseId,
      });
      extraValid = false;
    }
    if (
      item.meta.superseded_by !== undefined &&
      item.meta.superseded_by !== null &&
      typeof item.meta.superseded_by !== 'string'
    ) {
      addFinding(findings, 'error', 'invalid_schema', 'superseded_by must be a string or null when present.', {
        path: item.file,
        id: item.baseId,
      });
      extraValid = false;
    }
    const text = ruleText({ body: item.body });
    if (text.trim() === '') {
      addFinding(findings, 'error', 'missing_field', 'Rule body must not be empty.', {
        path: item.file,
        id: item.baseId,
      });
      extraValid = false;
    } else if (text.length > MAX_RULE_LENGTH) {
      addFinding(
        findings,
        'warning',
        'rule_too_long',
        `Rule ${item.baseId} is ${text.length} characters (recommended <= ${MAX_RULE_LENGTH}).`,
        { path: item.file, id: item.baseId },
      );
    }
    if (common.valid && stateValid && source !== null && extraValid) {
      const meta: RuleMeta = {
        id: item.baseId,
        scope: common.scope!,
        project_path: common.project_path!,
        category: common.category!,
        state: item.meta.state as 'active' | 'disabled',
        created: common.created!,
        updated: common.updated!,
        tags: common.tags!,
        source,
        confirmed_at: item.meta.confirmed_at as string | undefined,
        superseded_by: (item.meta.superseded_by as string | null | undefined) ?? null,
      };
      validRules.push({ meta, body: item.body, path: item.file });
    }
  }

  const validCandidates: StoredCandidate[] = [];
  for (const item of rawCandidates) {
    recordId(item.meta.id, item.baseId, item.file);
    const common = validateCommon(item.meta, item.file, item.baseId, findings);
    let stateValid = true;
    if (item.meta.state !== 'candidate') {
      addFinding(findings, 'error', 'invalid_enum', `Invalid candidate state "${String(item.meta.state)}".`, {
        path: item.file,
        id: item.baseId,
      });
      stateValid = false;
    }
    const source = validateSourceField(item.meta.source, item.file, item.baseId, findings);
    let conflictsValid = true;
    if (!Array.isArray(item.meta.conflicts) || item.meta.conflicts.some((entry) => typeof entry !== 'string')) {
      addFinding(findings, 'error', 'invalid_schema', 'Frontmatter "conflicts" must be an array of rule ids.', {
        path: item.file,
        id: item.baseId,
      });
      conflictsValid = false;
    }
    const text = ruleText({ body: item.body });
    if (text.trim() === '') {
      addFinding(findings, 'error', 'missing_field', 'Candidate body must not be empty.', {
        path: item.file,
        id: item.baseId,
      });
      conflictsValid = false;
    } else if (text.length > MAX_RULE_LENGTH) {
      addFinding(
        findings,
        'warning',
        'rule_too_long',
        `Candidate ${item.baseId} is ${text.length} characters (recommended <= ${MAX_RULE_LENGTH}).`,
        { path: item.file, id: item.baseId },
      );
    }
    if (common.valid && stateValid && source !== null && conflictsValid) {
      const meta: CandidateMeta = {
        id: item.baseId,
        scope: common.scope!,
        project_path: common.project_path!,
        category: common.category!,
        state: 'candidate',
        created: common.created!,
        updated: common.updated!,
        tags: common.tags!,
        source,
        conflicts: item.meta.conflicts as string[],
      };
      validCandidates.push({ meta, body: item.body, path: item.file });
    }
  }

  const validLegacy: StoredLegacy[] = [];
  for (const item of rawLegacy) {
    recordId(item.meta.id, item.baseId, item.file);
    let valid = true;
    if (item.meta.id !== item.baseId) {
      addFinding(findings, 'error', 'invalid_schema', `Frontmatter id "${String(item.meta.id)}" does not match filename id "${item.baseId}".`, {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    if (item.meta.kind !== 'legacy') {
      addFinding(findings, 'error', 'invalid_enum', `Invalid legacy kind "${String(item.meta.kind)}".`, {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    if (typeof item.meta.source_path !== 'string' || item.meta.source_path.trim() === '') {
      addFinding(findings, 'error', 'missing_field', 'Legacy source_path must be a non-empty string.', {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    if (typeof item.meta.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.meta.sha256)) {
      addFinding(findings, 'error', 'invalid_schema', 'Legacy sha256 must be a 64-character lowercase hex digest.', {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    const scope = item.meta.scope;
    if (scope !== 'global' && scope !== 'project') {
      addFinding(findings, 'error', 'invalid_enum', `Invalid scope "${String(scope)}".`, {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    const projectPath = item.meta.project_path;
    if (scope === 'global' && projectPath !== null) {
      addFinding(findings, 'error', 'invalid_schema', 'Global legacy pack must have project_path: null.', {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    } else if (scope === 'project' && (typeof projectPath !== 'string' || projectPath.trim() === '')) {
      addFinding(findings, 'error', 'missing_field', 'Project legacy pack requires a non-empty project_path.', {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    if (typeof item.meta.imported_at !== 'string' || item.meta.imported_at.trim() === '') {
      addFinding(findings, 'error', 'missing_field', 'Legacy imported_at must be a non-empty string.', {
        path: item.file,
        id: item.baseId,
      });
      valid = false;
    }
    if (valid) {
      const meta: LegacyMeta = {
        id: item.baseId,
        kind: 'legacy',
        source_path: item.meta.source_path as string,
        sha256: item.meta.sha256 as string,
        scope: scope as Scope,
        project_path: (projectPath as string | null) ?? null,
        imported_at: item.meta.imported_at as string,
      };
      validLegacy.push({ meta, body: item.body, path: item.file });
    }
  }

  // Duplicate normalized rule text within the same scope.
  const seenText = new Map<string, StoredRule>();
  for (const rule of validRules) {
    const key = `${scopeKey(rule.meta.scope, rule.meta.project_path)}::${duplicateKey(ruleText(rule))}`;
    const existing = seenText.get(key);
    if (existing) {
      addFinding(
        findings,
        'warning',
        'duplicate_text',
        `Rule ${rule.meta.id} duplicates text of ${existing.meta.id} in the same scope (${rule.meta.scope}).`,
        { path: rule.path, id: rule.meta.id },
      );
    } else {
      seenText.set(key, rule);
    }
  }

  // Dangling references and unresolved candidate conflicts.
  const rulesById = new Map<string, StoredRule>();
  for (const rule of validRules) rulesById.set(rule.meta.id, rule);

  for (const rule of validRules) {
    if (rule.meta.superseded_by && !rulesById.has(rule.meta.superseded_by)) {
      addFinding(
        findings,
        'error',
        'dangling_ref',
        `Rule ${rule.meta.id} references missing superseded_by rule "${rule.meta.superseded_by}".`,
        { path: rule.path, id: rule.meta.id },
      );
    }
  }

  for (const candidate of validCandidates) {
    if (candidate.meta.conflicts.length > 0) {
      addFinding(
        findings,
        'warning',
        'unresolved_conflict',
        `Candidate ${candidate.meta.id} has unresolved conflicts: ${candidate.meta.conflicts.join(', ')}.`,
        { path: candidate.path, id: candidate.meta.id },
      );
      const candScope = scopeKey(candidate.meta.scope, candidate.meta.project_path);
      for (const refId of candidate.meta.conflicts) {
        const refRule = rulesById.get(refId);
        if (!refRule) {
          addFinding(
            findings,
            'error',
            'dangling_ref',
            `Candidate ${candidate.meta.id} references missing conflict rule "${refId}".`,
            { path: candidate.path, id: candidate.meta.id },
          );
        } else if (refRule.meta.state !== 'active') {
          addFinding(
            findings,
            'warning',
            'invalid_conflict_ref',
            `Candidate ${candidate.meta.id} references non-active rule "${refId}".`,
            { path: candidate.path, id: candidate.meta.id },
          );
        } else if (scopeKey(refRule.meta.scope, refRule.meta.project_path) !== candScope) {
          addFinding(
            findings,
            'warning',
            'invalid_conflict_ref',
            `Candidate ${candidate.meta.id} references cross-scope rule "${refId}".`,
            { path: candidate.path, id: candidate.meta.id },
          );
        }
      }
    }
  }

  // Events JSONL validation.
  let eventCount = 0;
  const evFile = eventsPath(options.home);
  if (fs.existsSync(evFile)) {
    const lines = fs.readFileSync(evFile, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim() === '') continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch (error) {
        addFinding(
          findings,
          'error',
          'corrupt_event',
          `Invalid JSON in events.jsonl at line ${i + 1}: ${(error as Error).message}`,
          { path: evFile },
        );
        continue;
      }
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        addFinding(findings, 'error', 'corrupt_event', `events.jsonl line ${i + 1} must be a JSON object.`, {
          path: evFile,
        });
        continue;
      }
      const record = parsed as Record<string, unknown>;
      if (typeof record.type !== 'string' || record.type.trim() === '' || typeof record.at !== 'string' || record.at.trim() === '') {
        addFinding(
          findings,
          'error',
          'corrupt_event',
          `events.jsonl line ${i + 1} is missing required "type" or "at" string.`,
          { path: evFile },
        );
        continue;
      }
      eventCount += 1;
    }
  }

  // Target sync & block-budget checks (strictly read-only).
  if (config !== null) {
    const checkList: Array<{ target: TargetName; file: string; scope: 'global' | 'project'; projectPath: string | null }> = [];
    const projectArg = options.project ?? null;
    if (projectArg && projectArg.trim() !== '') {
      const projectPath = normalizeProjectPath(path.resolve(options.cwd, projectArg));
      if (!fs.existsSync(projectPath) || !fs.statSync(projectPath).isDirectory()) {
        addFinding(findings, 'error', 'target_missing', `Project directory does not exist: ${projectPath}`, {
          path: projectPath,
        });
      } else {
        const chosen: TargetName[] = options.target ? [options.target] : [config.default_target];
        for (const t of chosen) {
          checkList.push({
            target: t,
            file: resolveProjectTargetPath(projectPath, t),
            scope: 'project',
            projectPath,
          });
        }
      }
    } else if (options.target) {
      checkList.push({
        target: options.target,
        file: resolveTargetPath(options.home, options.target, options.env, options.cwd, config),
        scope: 'global',
        projectPath: null,
      });
    } else {
      for (const t of TARGET_NAMES) {
        const file = resolveTargetPath(options.home, t, options.env, options.cwd, config);
        if (t === config.default_target || fs.existsSync(file) || config.sync_targets?.includes(t)) {
          checkList.push({ target: t, file, scope: 'global', projectPath: null });
        }
      }
    }

    const activeGlobal = validRules.filter((doc) => doc.meta.scope === 'global' && doc.meta.state === 'active');
    const globalLegacy = validLegacy.filter((pack) => pack.meta.scope === 'global');
    const configProfileUser = config.profile_sync?.user === true;
    const configProfileAi = config.profile_sync?.ai === true;
    let cachedProfile: LoadedProfileZones | null = null;
    const getLoadedProfile = (): LoadedProfileZones => {
      if (cachedProfile === null) {
        cachedProfile = loadProfileZonesForSync({
          profileHome: options.profileHome ?? null,
          env: options.env,
          cwd: options.cwd,
          formalHome: options.home,
        });
      }
      return cachedProfile;
    };

    for (const entry of checkList) {
      const projectRules =
        entry.scope === 'project' && entry.projectPath
          ? validRules.filter(
              (doc) =>
                doc.meta.scope === 'project' &&
                doc.meta.state === 'active' &&
                scopeKey(doc.meta.scope, doc.meta.project_path) === scopeKey('project', entry.projectPath),
            )
          : undefined;
      const legacy = entry.scope === 'project' ? [] : globalLegacy.filter((pack) => !samePath(pack.meta.source_path, entry.file));
      const existing = fs.existsSync(entry.file);
      const raw = existing ? fs.readFileSync(entry.file, 'utf8') : '';
      const newline = existing && raw.includes('\r\n') ? '\r\n' : '\n';
      const expectedBlock = renderManagedBlock({
        rules: activeGlobal,
        projectRules,
        legacy,
        env: options.env,
        newline,
      });
      const rulesBlockBytes = Buffer.byteLength(expectedBlock, 'utf8');

      const evaluateGlobalZone = (
        zone: ProfileZone,
        enabled: boolean,
        existingBlock: string | null,
      ): { bytes: number; status: DoctorTargetReport['profile_status'] } => {
        if (!enabled && existingBlock === null) {
          return { bytes: 0, status: 'off' };
        }
        const isAi = zone === 'ai';
        const errorCode = isAi ? 'ai_profile_sync_error' : 'profile_sync_error';
        const driftCode = isAi ? 'ai_profile_drift' : 'profile_drift';
        const label = isAi ? 'AI profile' : 'User profile';
        const removeFlag = isAi ? '--remove-ai-profile' : '--remove-profile';
        const existingBytes = existingBlock ? Buffer.byteLength(existingBlock, 'utf8') : 0;
        const loaded = getLoadedProfile();
        if (loaded.status === 'legacy') {
          addFinding(
            findings,
            'error',
            errorCode,
            `${label} sync error for ${entry.target}: ${loaded.error} (legacy v${loaded.legacyVersion} store).`,
            { path: entry.file },
          );
          return { bytes: existingBytes, status: 'error' };
        }
        if (loaded.status === 'unavailable') {
          addFinding(
            findings,
            'error',
            errorCode,
            `${label} sync error for ${entry.target}: ${loaded.error}`,
            { path: entry.file },
          );
          return { bytes: existingBytes, status: 'error' };
        }
        if (loaded.status === 'uninitialized') {
          if (existingBlock !== null) {
            addFinding(
              findings,
              'warning',
              driftCode,
              `Target file contains a ${label.toLowerCase()} block, but the profile store is uninitialized. Run "tailor sync ${removeFlag}" to clean it up: ${entry.file}`,
              { path: entry.file },
            );
            return { bytes: existingBytes, status: 'drift' };
          }
          return { bytes: 0, status: 'ok' };
        }
        const cards = isAi ? loaded.aiCards : loaded.userCards;
        let expectedZoneBlock: string | null;
        try {
          expectedZoneBlock = renderProfileBlock(zone, cards, newline);
        } catch (error) {
          addFinding(
            findings,
            'error',
            errorCode,
            `${label} sync error for ${entry.target}: ${(error as Error).message}`,
            { path: entry.file },
          );
          return { bytes: existingBytes, status: 'error' };
        }
        if (expectedZoneBlock === null) {
          if (existingBlock !== null) {
            addFinding(
              findings,
              'warning',
              driftCode,
              `Target file contains a stale ${label.toLowerCase()} block, but active ${isAi ? 'AI auto-profile' : 'user notes'} are empty: ${entry.file}`,
              { path: entry.file },
            );
            return { bytes: existingBytes, status: 'drift' };
          }
          return { bytes: 0, status: 'ok' };
        }
        const expectedBytes = Buffer.byteLength(expectedZoneBlock, 'utf8');
        if (existingBlock === null) {
          if (existing) {
            addFinding(
              findings,
              'warning',
              driftCode,
              `Target file has no Tailor ${label.toLowerCase()} block yet: ${entry.file}`,
              { path: entry.file },
            );
          }
          return { bytes: expectedBytes, status: 'drift' };
        }
        if (existingBlock !== expectedZoneBlock) {
          addFinding(
            findings,
            'warning',
            driftCode,
            `Target file ${label.toLowerCase()} block is out of date: ${entry.file}`,
            { path: entry.file },
          );
          return { bytes: expectedBytes, status: 'drift' };
        }
        return { bytes: expectedBytes, status: 'ok' };
      };

      if (!existing) {
        const userEval =
          entry.scope === 'global' && configProfileUser
            ? evaluateGlobalZone('user', true, null)
            : { bytes: 0, status: 'off' as const };
        const aiEval =
          entry.scope === 'global' && configProfileAi
            ? evaluateGlobalZone('ai', true, null)
            : { bytes: 0, status: 'off' as const };
        const profileBlockBytes = userEval.bytes + aiEval.bytes;
        const totalBytes = rulesBlockBytes + profileBlockBytes;
        checkByteBudget(entry.file, entry.target, totalBytes, findings);
        targets.push({
          target: entry.target,
          path: entry.file,
          scope: entry.scope,
          project_path: entry.projectPath,
          status: 'missing',
          block_bytes: totalBytes,
          rules_block_bytes: rulesBlockBytes,
          profile_block_bytes: profileBlockBytes,
          user_profile_block_bytes: userEval.bytes,
          ai_profile_block_bytes: aiEval.bytes,
          profile_status: userEval.status,
          ai_profile_status: aiEval.status,
          budget_bytes: targetBudgetBytes(entry.target),
        });
        addFinding(findings, 'warning', 'target_missing', `Target file does not exist yet: ${entry.file}`, {
          path: entry.file,
        });
        continue;
      }

      try {
        const blocks = inspectManagedBlocks(raw, entry.file);
        const marker = blocks.rules;
        const existingUserBlock = blocks.userProfile?.block ?? null;
        const existingAiBlock = blocks.aiProfile?.block ?? null;
        let userBytes = 0;
        let aiBytes = 0;
        let profileStatus: DoctorTargetReport['profile_status'] = 'off';
        let aiProfileStatus: DoctorTargetReport['ai_profile_status'] = 'off';

        if (entry.scope === 'project') {
          if (existingUserBlock !== null) {
            userBytes = Buffer.byteLength(existingUserBlock, 'utf8');
            profileStatus = 'drift';
            addFinding(
              findings,
              'warning',
              'profile_in_project',
              `Project target file contains a global-only Tailor user profile block: ${entry.file}`,
              { path: entry.file },
            );
          }
          if (existingAiBlock !== null) {
            aiBytes = Buffer.byteLength(existingAiBlock, 'utf8');
            aiProfileStatus = 'drift';
            addFinding(
              findings,
              'warning',
              'ai_profile_in_project',
              `Project target file contains a global-only Tailor AI profile block: ${entry.file}`,
              { path: entry.file },
            );
          }
        } else {
          const userEval = evaluateGlobalZone('user', configProfileUser, existingUserBlock);
          const aiEval = evaluateGlobalZone('ai', configProfileAi, existingAiBlock);
          userBytes = userEval.bytes;
          aiBytes = aiEval.bytes;
          profileStatus = userEval.status;
          aiProfileStatus = aiEval.status;
        }

        const profileBlockBytes = userBytes + aiBytes;
        const totalBytes = rulesBlockBytes + profileBlockBytes;
        checkByteBudget(entry.file, entry.target, totalBytes, findings);

        const targetStatus: DoctorTargetReport['status'] =
          marker === null ? 'drift' : marker.block !== expectedBlock ? 'drift' : 'ok';
        targets.push({
          target: entry.target,
          path: entry.file,
          scope: entry.scope,
          project_path: entry.projectPath,
          status: targetStatus,
          block_bytes: totalBytes,
          rules_block_bytes: rulesBlockBytes,
          profile_block_bytes: profileBlockBytes,
          user_profile_block_bytes: userBytes,
          ai_profile_block_bytes: aiBytes,
          profile_status: profileStatus,
          ai_profile_status: aiProfileStatus,
          budget_bytes: targetBudgetBytes(entry.target),
        });
        if (marker === null) {
          addFinding(findings, 'warning', 'target_drift', `Target file has no Tailor managed block yet: ${entry.file}`, {
            path: entry.file,
          });
        } else if (marker.block !== expectedBlock) {
          addFinding(findings, 'warning', 'target_drift', `Target file managed block is out of date: ${entry.file}`, {
            path: entry.file,
          });
        }
      } catch (error) {
        const status = error instanceof ManagedBlockError ? 'unpaired' : 'error';
        const hasUserMarker = hasProfileMarkers(raw, 'user');
        const hasAiMarker = hasProfileMarkers(raw, 'ai');
        const userStatus: DoctorTargetReport['profile_status'] =
          (entry.scope === 'global' && configProfileUser) || hasUserMarker ? status : 'off';
        const aiStatus: DoctorTargetReport['ai_profile_status'] =
          (entry.scope === 'global' && configProfileAi) || hasAiMarker ? status : 'off';
        checkByteBudget(entry.file, entry.target, rulesBlockBytes, findings);
        targets.push({
          target: entry.target,
          path: entry.file,
          scope: entry.scope,
          project_path: entry.projectPath,
          status,
          block_bytes: rulesBlockBytes,
          rules_block_bytes: rulesBlockBytes,
          profile_block_bytes: 0,
          user_profile_block_bytes: 0,
          ai_profile_block_bytes: 0,
          profile_status: userStatus,
          ai_profile_status: aiStatus,
          budget_bytes: targetBudgetBytes(entry.target),
        });
        addFinding(findings, 'error', status === 'unpaired' ? 'unpaired_markers' : 'target_error', (error as Error).message, {
          path: entry.file,
        });
      }
    }
  }

  const errors = findings.filter((item) => item.severity === 'error').length;
  const warnings = findings.filter((item) => item.severity === 'warning').length;
  const activeRules = validRules.filter((doc) => doc.meta.state === 'active').length;
  const disabledRules = validRules.length - activeRules;

  return {
    ok: errors === 0,
    home: options.home,
    counts: {
      rules: validRules.length,
      active_rules: activeRules,
      disabled_rules: disabledRules,
      candidates: validCandidates.length,
      legacy: validLegacy.length,
      events: eventCount,
      errors,
      warnings,
    },
    targets,
    findings,
  };
}

export function formatDoctorReport(report: DoctorReport): string {
  const lines: string[] = [];
  lines.push(`Tailor doctor: ${report.home}`);
  lines.push(
    `Store: ${report.counts.rules} rule(s) (${report.counts.active_rules} active, ${report.counts.disabled_rules} disabled), ` +
      `${report.counts.candidates} candidate(s), ${report.counts.legacy} legacy pack(s), ${report.counts.events} event(s).`,
  );
  if (report.targets.length > 0) {
    lines.push('Targets:');
    for (const target of report.targets) {
      const label = target.scope === 'project' && target.project_path ? `${target.target} (${target.project_path})` : target.target;
      const profileParts: string[] = [];
      if (target.profile_status !== 'off') profileParts.push(`profile=${target.profile_status}`);
      if (target.ai_profile_status !== 'off') profileParts.push(`ai_profile=${target.ai_profile_status}`);
      const profileSuffix = profileParts.length > 0 ? `, ${profileParts.join(', ')}` : '';
      lines.push(
        `  - ${label}: ${target.status}${profileSuffix} (${target.block_bytes}/${target.budget_bytes} bytes) -> ${target.path}`,
      );
    }
  }
  if (report.findings.length > 0) {
    lines.push('Findings:');
    for (const item of report.findings) {
      const tag = item.severity === 'error' ? '[ERROR]' : '[WARN]';
      const where = item.path ? ` (${item.path})` : '';
      lines.push(`  ${tag} ${item.code}: ${item.message}${where}`);
    }
  }
  if (report.ok && report.counts.warnings === 0) {
    lines.push('Doctor passed: no errors or warnings.');
  } else if (report.ok) {
    lines.push(`Doctor passed with ${report.counts.warnings} warning(s).`);
  } else {
    lines.push(`Doctor found ${report.counts.errors} error(s) and ${report.counts.warnings} warning(s).`);
  }
  return `${lines.join('\n')}\n`;
}
