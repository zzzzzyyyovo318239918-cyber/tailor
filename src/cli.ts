#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VERSION } from './index.js';
import {
  CATEGORIES,
  SCOPES,
  TARGET_NAMES,
  type CandidateMeta,
  type Category,
  type LegacyMeta,
  type RuleMeta,
  type Scope,
  type SourceAgent,
  type TargetName,
} from './types.js';
import {
  appendEvent,
  allocateId,
  configPath,
  createCandidateDraft,
  createRuleDraft,
  disableRule,
  enableRule,
  findDoc,
  findDuplicateCandidate,
  findDuplicateRule,
  importLegacy,
  initStore,
  listCandidates,
  listRules,
  loadConfig,
  nowIso,
  removeCandidate,
  recordCorrection,
  resolveTailorHome,
  ruleText,
  scopeKey,
  writeCandidate,
  writeRule,
  type CorrectionSource,
  type StoredCandidate,
  type StoredLegacy,
  type StoredRule,
} from './store.js';
import { installSkill } from './skill.js';
import { formatMatches, matchUi, parseHosts, type Match } from './install-ui.js';
import { createInterface } from 'node:readline/promises';
import { formatSyncOutput, syncTarget, type SyncResult } from './sync.js';
import { formatDoctorReport, runDoctor } from './doctor.js';
import { buildReport, formatReportMarkdown, writeReportFile } from './report.js';
import { buildProfile, formatProfileMarkdown } from './profile.js';
import { renderRuleCard } from './card.js';
import { buildPruneReport, formatPruneMarkdown } from './prune.js';
import { formatSchedule, previewSchedule } from './schedule.js';
import { previewReflection } from './reflection.js';
import { learningCommand } from './learning-cli.js';
import { resolvePilotHome } from './pilot.js';
import { pilotCommand } from './pilot-cli.js';
import { DYNAMIC_PROFILE_MAX_INPUT_BYTES, resolveDynamicProfileHome } from './dynamic-profile.js';
import { dynamicProfileCommand } from './dynamic-profile-cli.js';
import { buildUiState, startUiServer, type UiLaunchOptions } from './ui.js';
import { startMcpStdio, type McpLaunchOptions } from './mcp.js';

export interface CliEnvironment {
  env: NodeJS.ProcessEnv;
  cwd: string;
  readStdin?: () => string;
}

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  /** Present only for commands that launch a long-running server (`ui`, `mcp`). */
  ui?: UiLaunchOptions;
  mcp?: McpLaunchOptions;
  installUi?: { matches: Match[]; profile: 'desktop' | 'web' };
}

export interface MainIO extends Partial<CliEnvironment> {
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
}

const HELP_TEXT = `tailor ${VERSION} — make every AI suit you

Usage:
  tailor init [--git]
  tailor install-skill [--force]
  tailor install-ui [--dry-run | --apply dsh,claude-code,codex,antigravity] [--dsh-profile desktop|web] [--json]
  tailor import <file> [--scope global|project] [--project <dir>]
  tailor add "<rule>" [--category <cat>] [--scope global|project] [--project <dir>]
             [--source-agent manual|dsh] [--source-quote "<text>"]
             [--conflicts-with <ids>] [--supersede <ids>] [--keep-both]
  tailor candidate "<rule>" [--category <cat>] [--scope global|project] [--project <dir>]
             --quote "<text>" [--agent manual|dsh] [--conflicts-with <ids>]
  tailor candidates [--json]
  tailor confirm <candidate-id> [--supersede <ids>] [--keep-both]
  tailor reject <candidate-id>
  tailor list [--all] [--json] [--scope global|project] [--category <cat>]
  tailor show <id> [--json]
  tailor disable <rule-id>
  tailor enable <rule-id>
  tailor sync [--target dsh|codex|claude-code] [--project <dir>] [--dry-run] [--check]
              [--with-profile | --no-profile | --remove-profile]
              [--with-ai-profile | --no-ai-profile | --remove-ai-profile] [--profile-home <dir>]
  tailor doctor [--target dsh|codex|claude-code] [--project <dir>] [--profile-home <dir>] [--json]
  tailor report [--days <n>] [--out <file>] [--json]
  tailor profile [--out <file>] [--json]
  tailor card [--project <dir>] [--out <file>]
  tailor correction "<quote>" [--rule <rule-id>] [--agent manual|dsh]
                    [--source session|retro] [--project <dir>] [--json]
  tailor prune [--days <n>] [--profile-home <dir>] [--json]
  tailor reflect
  tailor pilot status|record|list|summary|clear [--pilot-home <dir>] [--json]
  tailor user-profile status|snapshot [--profile-home <dir>] [--json]
  tailor user-profile list [--card <card>] [--zone <user|ai>] [--state <active|history>] [--profile-home <dir>] [--json]
  tailor user-profile ai-update|user-save|user-clear|ai-save|ai-clear|ack-nudge [--profile-home <dir>] [--json]
  tailor learning status|enable|disable|record|list|clear --project <uuid> [--json]
  tailor learning show|reject|forget <id> --project <uuid> [--json]
  tailor schedule "<task>" [--project <dir> | --thread <uuid>] [--effort <level>]
                  [--child "<subtask>" [--child-effort <level>]] [--json]
  tailor ui [--port <n>] [--json]
  tailor mcp

Global options:
  --home <dir>   Tailor data directory (default: ~/.tailor or $TAILOR_HOME)
  --help, -h     Show this help
  --version, -v  Show the version

Data (default ~/.tailor):
  config.json, rules/, candidates/, legacy/, reports/, events.jsonl

Targets for sync:
  dsh         global: $DSH_HOME/AGENTS.md; project: <project>/AGENTS.md
  codex       global: $CODEX_HOME/AGENTS.md; project: <project>/AGENTS.md
  claude-code global: ~/.claude/CLAUDE.md (or $CLAUDE_CONFIG_DIR/CLAUDE.md);
              project: <project>/CLAUDE.md

Sync writes only the <!-- tailor:begin ... --> managed block and never edits content
outside it. Optional global-only user profile sync (off by default, enabled via
--with-profile or config.json profile_sync.user) writes a separate
<!-- tailor-profile:begin ... --> block for active zone "user" notes only; --no-profile
skips it and --remove-profile removes it idempotently. Optional global-only AI auto-profile
sync (off by default, enabled via --with-ai-profile or config.json profile_sync.ai) writes
a separate low-priority <!-- tailor-profile-ai:begin ... --> soft-context block for active
zone "ai" text only; --no-ai-profile skips it and --remove-ai-profile removes it idempotently.
Both profile blocks are decoupled and may be combined freely. Candidates are never synced; only
confirmed rules are written. Global sync
also includes imported legacy packs; project sync writes global rules plus that
project's rules, with project rules taking priority. install-skill copies the bundled
DSH skill to $DSH_AGENTS_HOME/skills/tailor (default ~/.agents/skills/tailor). Conflicts
are resolved only with --supersede <ids> (disable old rules and record superseded_by) or
--keep-both (record the decision and keep both active). Cross-scope differences are
priority (project > global), not conflicts.

install-ui detects native panels and asks before installing each one in a terminal.
--dry-run, --json or redirected input previews only unless --apply names specific hosts.
Antigravity App 2.34+ uses agy for installation. The Web fallback is "tailor ui --port 0".

correction records a correction.observed event (optionally tied to an active rule); it only
appends to events.jsonl and never edits rule files. The quote can be positional or --quote.
prune is read-only: it lists suggestions for high recurrence, stale candidates,
near-duplicate rules, and rule-set budget warnings, and never disables, merges, or deletes
rules.
learning is off by default. Pipe one structured observation to record. Proposals
are inactive. Forget an evidence or rejection ID. Clear removes this project's L2 data.
user-profile reads one JSON action from stdin for changes (8 KiB maximum).
Only ai-update may be written by AI; ack-nudge resets the host nudge counter.
User actions (user-save, user-clear, ai-save, ai-clear) require explicit user confirmation.
Legacy v1 and v2 stores are protected read-only. There is no automatic migration or clear-all command.
reflect previews L1 self-review. Pipe one JSON object with a facts array to stdin.
It emits JSON only, reads no history or store, and never writes or authorizes actions.
pilot stores isolated read-only observation verdicts in ~/.tailor-pilot (override with
--pilot-home or TAILOR_PILOT_HOME). It never reads or writes ~/.tailor or rules.
schedule previews a new thread or a text-only queue message. Levels are auto (default),
low, medium, high and xhigh. Existing thread effort stays unchanged. Nothing is sent.
ui starts a local read-only web panel bound to 127.0.0.1 (default port 7575). It shows
rules, growth, prune suggestions, doctor results, and the profile without modifying any
data. Use --port 0 to pick a free port. --json prints the same read-only state projection
that the panel serves from /api/state as a single JSON document and exits without starting
a server; it cannot be combined with --port.
mcp starts a stdio Model Context Protocol (MCP) server for the Codex plugin / MCP Apps
host. It exposes tailor.open, tailor.refresh and an app-only tailor.setRule switch.
Switches update local rules and events. Run sync separately to update targets.
stdout is reserved for JSON-RPC frames.
`;

interface Spec {
  values: string[];
  booleans: string[];
  strictValues?: boolean;
}

interface ParsedArgs {
  positionals: string[];
  values: Record<string, string>;
  booleans: Record<string, boolean>;
}

class CliUsageError extends Error {}

function parseArgs(argv: string[], spec: Spec): ParsedArgs {
  const positionals: string[] = [];
  const values: Record<string, string> = {};
  const booleans: Record<string, boolean> = {};
  const valueSet = new Set(spec.values);
  const booleanSet = new Set(spec.booleans);
  let afterDoubleDash = false;
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (afterDoubleDash) {
      positionals.push(token);
      continue;
    }
    if (token === '--') {
      afterDoubleDash = true;
      continue;
    }
    if (token.startsWith('--')) {
      const equals = token.indexOf('=');
      const name = equals >= 0 ? token.slice(2, equals) : token.slice(2);
      const inline = equals >= 0 ? token.slice(equals + 1) : null;
      if (booleanSet.has(name)) {
        if (inline !== null) throw new CliUsageError(`Option "--${name}" does not take a value.`);
        booleans[name] = true;
        continue;
      }
      if (valueSet.has(name)) {
        if (spec.strictValues && Object.hasOwn(values, name)) {
          throw new CliUsageError(`Duplicate option "--${name}".`);
        }
        let value: string;
        if (inline !== null) {
          value = inline;
        } else {
          if (index + 1 >= argv.length || (spec.strictValues && argv[index + 1].startsWith('--'))) {
            throw new CliUsageError(`Option "--${name}" requires a value.`);
          }
          index += 1;
          value = argv[index];
        }
        values[name] = value;
        continue;
      }
      throw new CliUsageError(`Unknown option "--${name}".`);
    }
    positionals.push(token);
  }
  return { positionals, values, booleans };
}

function parseCategory(value: string | undefined, fallback: Category): Category {
  const category = (value ?? fallback) as Category;
  if (!CATEGORIES.includes(category)) {
    throw new CliUsageError(`Invalid category "${value}". Expected one of: ${CATEGORIES.join(', ')}`);
  }
  return category;
}

function parseScope(value: string | undefined): { scope: Scope; projectArg: string | null } {
  const scope = (value ?? 'global') as Scope;
  if (!SCOPES.includes(scope)) {
    throw new CliUsageError(`Invalid scope "${value}". Expected one of: ${SCOPES.join(', ')}`);
  }
  return { scope, projectArg: null };
}

function requireHome(homeArg: string | undefined, env: NodeJS.ProcessEnv, cwd: string): string {
  return resolveTailorHome(homeArg, env, cwd);
}

function jsonLine(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function parseIdList(value: string | undefined): string[] {
  const ids = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
  return [...new Set(ids)];
}

function conflictRulesFor(
  home: string,
  scope: Scope,
  projectPath: string | null,
  ids: string[],
): StoredRule[] {
  const rules: StoredRule[] = [];
  const key = scopeKey(scope, projectPath);
  for (const conflictId of ids) {
    const existing = findDoc(home, conflictId);
    if (!existing) throw new CliUsageError(`Conflict target not found: ${conflictId}`);
    if (!conflictId.startsWith('r-')) {
      throw new CliUsageError(`Conflict target ${conflictId} is not a rule; only rules can be conflict targets.`);
    }
    const rule = existing as StoredRule;
    if (scopeKey(rule.meta.scope, rule.meta.project_path) !== key) {
      throw new CliUsageError(
        `Conflict target ${conflictId} is in a different scope; cross-scope differences are priority, not conflicts.`,
      );
    }
    if (rule.meta.state !== 'active') {
      throw new CliUsageError(`Conflict target ${conflictId} is not active.`);
    }
    rules.push(rule);
  }
  return rules;
}

function recordConflictDecisions(
  home: string,
  newRuleId: string,
  supersededRules: StoredRule[],
  keptRules: StoredRule[],
  candidateId?: string,
): string[] {
  const lines: string[] = [];
  const common = candidateId ? { candidate_id: candidateId } : {};
  for (const oldRule of supersededRules) {
    disableRule(home, oldRule, newRuleId);
    appendEvent(home, {
      type: 'rule.superseded',
      id: oldRule.meta.id,
      superseded_by: newRuleId,
      new_rule_id: newRuleId,
      scope: oldRule.meta.scope,
      project_path: oldRule.meta.project_path,
      category: oldRule.meta.category,
      text: ruleText(oldRule),
      ...common,
    });
    appendEvent(home, {
      type: 'conflict.decided',
      decision: 'supersede',
      conflict_id: oldRule.meta.id,
      new_rule_id: newRuleId,
      scope: oldRule.meta.scope,
      project_path: oldRule.meta.project_path,
      category: oldRule.meta.category,
      ...common,
    });
    lines.push(`Superseded ${oldRule.meta.id} with ${newRuleId} (old rule disabled, superseded_by=${newRuleId}).`);
  }
  for (const oldRule of keptRules) {
    appendEvent(home, {
      type: 'conflict.decided',
      decision: 'keep-both',
      conflict_id: oldRule.meta.id,
      new_rule_id: newRuleId,
      scope: oldRule.meta.scope,
      project_path: oldRule.meta.project_path,
      category: oldRule.meta.category,
      ...common,
    });
    lines.push(`Kept both ${oldRule.meta.id} and ${newRuleId}.`);
  }
  return lines;
}

function ruleView(doc: StoredRule): Record<string, unknown> {
  return {
    id: doc.meta.id,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    state: doc.meta.state,
    text: ruleText(doc),
    source: doc.meta.source,
    created: doc.meta.created,
    updated: doc.meta.updated,
    confirmed_at: doc.meta.confirmed_at ?? null,
    superseded_by: doc.meta.superseded_by ?? null,
  };
}

function candidateView(doc: StoredCandidate): Record<string, unknown> {
  return {
    id: doc.meta.id,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    state: doc.meta.state,
    text: ruleText(doc),
    source: doc.meta.source,
    conflicts: doc.meta.conflicts,
    created: doc.meta.created,
    updated: doc.meta.updated,
  };
}

function legacyView(doc: StoredLegacy): Record<string, unknown> {
  return {
    id: doc.meta.id,
    kind: doc.meta.kind,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    source_path: doc.meta.source_path,
    sha256: doc.meta.sha256,
    imported_at: doc.meta.imported_at,
    text: doc.body,
  };
}

function formatRuleLine(doc: StoredRule): string {
  const scope = doc.meta.scope === 'project' ? `project:${doc.meta.project_path}` : 'global';
  return `${doc.meta.id}  [${scope}]  ${doc.meta.category}  ${doc.meta.state}  ${ruleText(doc)}`;
}

function formatCandidateLine(doc: StoredCandidate): string {
  const scope = doc.meta.scope === 'project' ? `project:${doc.meta.project_path}` : 'global';
  const conflicts = doc.meta.conflicts.length > 0 ? `  conflicts=${doc.meta.conflicts.join(',')}` : '';
  return `${doc.meta.id}  [${scope}]  ${doc.meta.category}${conflicts}  ${ruleText(doc)}`;
}

function cmdInit(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  const result = initStore(home, args.booleans.git === true);
  const lines: string[] = [];
  lines.push(result.created ? `Initialized Tailor home at ${home}.` : `Tailor home already initialized at ${home}.`);
  lines.push(`Config: ${path.join(home, 'config.json')}`);
  lines.push(`Rules: ${path.join(home, 'rules')}`);
  lines.push(`Candidates: ${path.join(home, 'candidates')}`);
  lines.push(`Legacy packs: ${path.join(home, 'legacy')}`);
  lines.push('Next: tailor import <file> or tailor add "<rule>"; then tailor sync --target dsh.');
  lines.push('Native panels: tailor install-ui detects hosts and asks before installation.');
  return { exitCode: 0, stdout: `${lines.join('\n')}\n`, stderr: '' };
}

function cmdAdd(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const text = args.positionals.join(' ').trim();
  if (text === '') {
    throw new CliUsageError('Missing rule text. Usage: tailor add "<rule>" [options]');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const category = parseCategory(args.values.category, 'workflow');
  const scopeParse = parseScope(args.values.scope);
  const scope = scopeParse.scope;
  const projectArg = args.values.project ?? null;
  if (scope === 'global' && projectArg) {
    throw new CliUsageError('--project is only valid with --scope project.');
  }
  if (scope === 'project' && !projectArg) {
    throw new CliUsageError('--scope project requires --project <dir>.');
  }
  const projectPath = scope === 'project' ? path.resolve(ctx.cwd, projectArg as string) : null;
  const agentValue = args.values['source-agent'] ?? 'manual';
  if (agentValue !== 'manual' && agentValue !== 'dsh') {
    throw new CliUsageError(`Invalid source agent "${agentValue}". Expected "manual" or "dsh".`);
  }
  const sourceAgent = agentValue as SourceAgent;
  const quote = args.values['source-quote'] ?? null;
  if (sourceAgent === 'dsh' && (!quote || quote.trim() === '')) {
    throw new CliUsageError('--source-agent dsh requires --source-quote "<text>".');
  }
  const supersedeIds = parseIdList(args.values.supersede);
  const conflictIds = [...new Set([...parseIdList(args.values['conflicts-with']), ...supersedeIds])];
  const keepBoth = args.booleans['keep-both'] === true;
  if (keepBoth && conflictIds.length === 0) {
    throw new CliUsageError('--keep-both requires conflict ids via --conflicts-with <ids> or --supersede <ids>.');
  }
  const conflictRules = conflictRulesFor(home, scope, projectPath, conflictIds);
  const supersededSet = new Set(supersedeIds);
  const keptRules = conflictRules.filter((rule) => !supersededSet.has(rule.meta.id));
  if (keptRules.length > 0 && !keepBoth) {
    throw new CliUsageError(
      `Rule has unresolved conflicts (${keptRules.map((rule) => rule.meta.id).join(', ')}). Choose --supersede <ids> or --keep-both.`,
    );
  }
  const duplicate = findDuplicateRule(home, scope, projectPath, text);
  if (duplicate) {
    throw new CliUsageError(`Rule already exists: ${duplicate.meta.id} (${duplicate.meta.state}) has the same text in this scope.`);
  }
  const draft = createRuleDraft(home, {
    text,
    scope,
    projectArg,
    category,
    sourceAgent,
    sourceQuote: quote,
    cwd: ctx.cwd,
  });
  const doc = writeRule(home, draft.meta, draft.text);
  appendEvent(home, {
    type: 'rule.added',
    id: doc.meta.id,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    source: doc.meta.source,
    text: ruleText(doc),
  });
  const conflictLines = recordConflictDecisions(
    home,
    doc.meta.id,
    conflictRules.filter((rule) => supersededSet.has(rule.meta.id)),
    keptRules,
  );
  return {
    exitCode: 0,
    stdout:
      `Added ${doc.meta.id} [${doc.meta.scope}] ${doc.meta.category}: ${ruleText(doc)}\n` +
      (conflictLines.length > 0 ? `${conflictLines.join('\n')}\n` : ''),
    stderr: '',
  };
}

function cmdCandidate(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const text = args.positionals.join(' ').trim();
  if (text === '') {
    throw new CliUsageError('Missing candidate text. Usage: tailor candidate "<rule>" --quote "<text>"');
  }
  const quote = args.values.quote;
  if (!quote || quote.trim() === '') {
    throw new CliUsageError('--quote "<text>" is required for candidates.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const category = parseCategory(args.values.category, 'workflow');
  const scopeParse = parseScope(args.values.scope);
  const scope = scopeParse.scope;
  const projectArg = args.values.project ?? null;
  if (scope === 'global' && projectArg) {
    throw new CliUsageError('--project is only valid with --scope project.');
  }
  if (scope === 'project' && !projectArg) {
    throw new CliUsageError('--scope project requires --project <dir>.');
  }
  const projectPath = scope === 'project' ? path.resolve(ctx.cwd, projectArg as string) : null;
  const agentValue = args.values.agent ?? 'dsh';
  if (agentValue !== 'manual' && agentValue !== 'dsh') {
    throw new CliUsageError(`Invalid agent "${agentValue}". Expected "manual" or "dsh".`);
  }
  const sourceAgent = agentValue as SourceAgent;
  const conflicts = parseIdList(args.values['conflicts-with']);
  conflictRulesFor(home, scope, projectPath, conflicts);
  const duplicateCandidate = findDuplicateCandidate(home, scope, projectPath, text);
  if (duplicateCandidate) {
    throw new CliUsageError(`Candidate already exists with the same text in this scope: ${duplicateCandidate.meta.id}.`);
  }
  const duplicateRule = findDuplicateRule(home, scope, projectPath, text);
  if (duplicateRule) {
    throw new CliUsageError(`An active rule with the same text already exists: ${duplicateRule.meta.id}.`);
  }
  const draft = createCandidateDraft(home, {
    text,
    scope,
    projectArg,
    category,
    sourceAgent,
    quote,
    conflicts,
    cwd: ctx.cwd,
  });
  const doc = writeCandidate(home, draft.meta, draft.text);
  appendEvent(home, {
    type: 'candidate.created',
    id: doc.meta.id,
    scope: doc.meta.scope,
    project_path: doc.meta.project_path,
    category: doc.meta.category,
    source: doc.meta.source,
    text: ruleText(doc),
    conflicts: doc.meta.conflicts,
  });
  return {
    exitCode: 0,
    stdout: `Candidate ${doc.meta.id} [${doc.meta.scope}] ${doc.meta.category}: ${ruleText(doc)}\nPending confirmation. Run "tailor confirm ${doc.meta.id}" or "tailor reject ${doc.meta.id}".\n`,
    stderr: '',
  };
}

function cmdCandidates(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const docs = listCandidates(home);
  if (args.booleans.json === true) {
    return { exitCode: 0, stdout: jsonLine(docs.map(candidateView)), stderr: '' };
  }
  if (docs.length === 0) return { exitCode: 0, stdout: 'No pending candidates.\n', stderr: '' };
  return { exitCode: 0, stdout: `${docs.map(formatCandidateLine).join('\n')}\n`, stderr: '' };
}

function cmdConfirm(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const id = args.positionals[0];
  if (!id) throw new CliUsageError('Missing candidate id. Usage: tailor confirm <candidate-id>');
  if (args.positionals.length > 1) throw new CliUsageError('confirm takes exactly one candidate id.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const doc = findDoc(home, id);
  if (!doc) throw new CliUsageError(`No rule, candidate, or legacy pack with id "${id}".`);
  if (!id.startsWith('c-')) {
    throw new CliUsageError(`"${id}" is not a candidate. Only candidates can be confirmed.`);
  }
  const candidate = doc as StoredCandidate;
  const conflicts = [...new Set(candidate.meta.conflicts)];
  const supersedeIds = parseIdList(args.values.supersede);
  const keepBoth = args.booleans['keep-both'] === true;
  for (const supersedeId of supersedeIds) {
    if (!conflicts.includes(supersedeId)) {
      throw new CliUsageError(
        `--supersede target ${supersedeId} is not in candidate conflicts (${conflicts.length > 0 ? conflicts.join(', ') : 'none'}).`,
      );
    }
  }
  if (conflicts.length === 0 && keepBoth) {
    throw new CliUsageError(`Candidate ${id} has no conflicts; --keep-both is not needed.`);
  }
  const conflictRules = conflictRulesFor(home, candidate.meta.scope, candidate.meta.project_path, conflicts);
  const supersededSet = new Set(supersedeIds);
  const supersededRules = conflictRules.filter((rule) => supersededSet.has(rule.meta.id));
  const keptRules = conflictRules.filter((rule) => !supersededSet.has(rule.meta.id));
  if (keptRules.length > 0 && !keepBoth) {
    throw new CliUsageError(
      `Candidate ${id} has unresolved conflicts (${keptRules.map((rule) => rule.meta.id).join(', ')}). Choose --supersede <ids> or --keep-both.`,
    );
  }
  const duplicate = findDuplicateRule(home, candidate.meta.scope, candidate.meta.project_path, ruleText(candidate));
  if (duplicate) {
    throw new CliUsageError(`Cannot confirm ${id}: rule ${duplicate.meta.id} already has the same text in this scope.`);
  }
  const now = nowIso();
  const ruleId = allocateId(home, 'rule');
  const ruleMeta: RuleMeta = {
    id: ruleId,
    scope: candidate.meta.scope,
    project_path: candidate.meta.project_path,
    category: candidate.meta.category,
    state: 'active',
    created: now,
    updated: now,
    tags: [...candidate.meta.tags],
    source: candidate.meta.source,
    confirmed_at: now,
    superseded_by: null,
  };
  const text = ruleText(candidate);
  const ruleDoc = writeRule(home, ruleMeta, text);
  removeCandidate(home, id);
  appendEvent(home, {
    type: 'rule.confirmed',
    rule_id: ruleDoc.meta.id,
    candidate_id: id,
    scope: ruleDoc.meta.scope,
    project_path: ruleDoc.meta.project_path,
    category: ruleDoc.meta.category,
    source: ruleDoc.meta.source,
    text,
  });
  const conflictLines = recordConflictDecisions(
    home,
    ruleDoc.meta.id,
    supersededRules,
    keptRules,
    id,
  );
  return {
    exitCode: 0,
    stdout:
      `Confirmed ${id} as ${ruleDoc.meta.id} [${ruleDoc.meta.scope}] ${ruleDoc.meta.category}: ${text}\n` +
      (conflictLines.length > 0 ? `${conflictLines.join('\n')}\n` : '') +
      'Run "tailor sync --target dsh" to apply active rules.\n',
    stderr: '',
  };
}

function cmdReject(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const id = args.positionals[0];
  if (!id) throw new CliUsageError('Missing candidate id. Usage: tailor reject <candidate-id>');
  if (args.positionals.length > 1) throw new CliUsageError('reject takes exactly one candidate id.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const doc = findDoc(home, id);
  if (!doc) throw new CliUsageError(`No rule, candidate, or legacy pack with id "${id}".`);
  if (!id.startsWith('c-')) {
    throw new CliUsageError(`"${id}" is not a candidate. Only candidates can be rejected.`);
  }
  const candidate = doc as StoredCandidate;
  const text = ruleText(candidate);
  removeCandidate(home, id);
  appendEvent(home, {
    type: 'candidate.rejected',
    id,
    scope: candidate.meta.scope,
    project_path: candidate.meta.project_path,
    category: candidate.meta.category,
    source: candidate.meta.source,
    text,
  });
  return { exitCode: 0, stdout: `Rejected ${id}.\n`, stderr: '' };
}

function cmdList(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const scopeFilter = args.values.scope;
  if (scopeFilter !== undefined && scopeFilter !== 'global' && scopeFilter !== 'project') {
    throw new CliUsageError(`Invalid scope "${scopeFilter}". Expected one of: ${SCOPES.join(', ')}`);
  }
  const categoryFilter = args.values.category;
  if (categoryFilter !== undefined && !CATEGORIES.includes(categoryFilter as Category)) {
    throw new CliUsageError(`Invalid category "${categoryFilter}". Expected one of: ${CATEGORIES.join(', ')}`);
  }
  const includeAll = args.booleans.all === true;
  const docs = listRules(home).filter((doc) => {
    if (!includeAll && doc.meta.state !== 'active') return false;
    if (scopeFilter && doc.meta.scope !== scopeFilter) return false;
    if (categoryFilter && doc.meta.category !== categoryFilter) return false;
    return true;
  });
  if (args.booleans.json === true) {
    return { exitCode: 0, stdout: jsonLine(docs.map(ruleView)), stderr: '' };
  }
  if (docs.length === 0) return { exitCode: 0, stdout: 'No rules.\n', stderr: '' };
  return { exitCode: 0, stdout: `${docs.map(formatRuleLine).join('\n')}\n`, stderr: '' };
}

function cmdShow(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const id = args.positionals[0];
  if (!id) throw new CliUsageError('Missing id. Usage: tailor show <id>');
  if (args.positionals.length > 1) throw new CliUsageError('show takes exactly one id.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const doc = findDoc(home, id);
  if (!doc) throw new CliUsageError(`No rule, candidate, or legacy pack with id "${id}".`);
  const kind = id.startsWith('r-') ? 'rule' : id.startsWith('c-') ? 'candidate' : 'legacy';
  if (args.booleans.json === true) {
    const payload =
      kind === 'rule'
        ? { kind, ...ruleView(doc as StoredRule) }
        : kind === 'candidate'
          ? { kind, ...candidateView(doc as StoredCandidate) }
          : { kind, ...legacyView(doc as StoredLegacy) };
    return { exitCode: 0, stdout: jsonLine(payload), stderr: '' };
  }
  if (kind === 'rule') {
    const rule = doc as StoredRule;
    const lines = [
      `id: ${rule.meta.id}`,
      `kind: rule`,
      `state: ${rule.meta.state}`,
      `scope: ${rule.meta.scope}${rule.meta.project_path ? ` (${rule.meta.project_path})` : ''}`,
      `category: ${rule.meta.category}`,
      `text: ${ruleText(rule)}`,
      `source.kind: ${rule.meta.source.kind}`,
      `source.agent: ${rule.meta.source.agent}`,
      `source.quote: ${rule.meta.source.quote ?? '(none)'}`,
      `source.project: ${rule.meta.source.project ?? '(none)'}`,
      `source.at: ${rule.meta.source.at}`,
      `created: ${rule.meta.created}`,
      `updated: ${rule.meta.updated}`,
      `confirmed_at: ${rule.meta.confirmed_at ?? '(none)'}`,
      `superseded_by: ${rule.meta.superseded_by ?? '(none)'}`,
    ];
    return { exitCode: 0, stdout: `${lines.join('\n')}\n`, stderr: '' };
  }
  if (kind === 'candidate') {
    const candidate = doc as StoredCandidate;
    const lines = [
      `id: ${candidate.meta.id}`,
      `kind: candidate`,
      `state: ${candidate.meta.state}`,
      `scope: ${candidate.meta.scope}${candidate.meta.project_path ? ` (${candidate.meta.project_path})` : ''}`,
      `category: ${candidate.meta.category}`,
      `text: ${ruleText(candidate)}`,
      `source.kind: ${candidate.meta.source.kind}`,
      `source.agent: ${candidate.meta.source.agent}`,
      `source.quote: ${candidate.meta.source.quote ?? '(none)'}`,
      `source.project: ${candidate.meta.source.project ?? '(none)'}`,
      `source.at: ${candidate.meta.source.at}`,
      `conflicts: ${candidate.meta.conflicts.length > 0 ? candidate.meta.conflicts.join(', ') : '(none)'}`,
      `created: ${candidate.meta.created}`,
      `updated: ${candidate.meta.updated}`,
    ];
    return { exitCode: 0, stdout: `${lines.join('\n')}\n`, stderr: '' };
  }
  const legacy = doc as StoredLegacy;
  const lines = [
    `id: ${legacy.meta.id}`,
    `kind: legacy`,
    `scope: ${legacy.meta.scope}${legacy.meta.project_path ? ` (${legacy.meta.project_path})` : ''}`,
    `source_path: ${legacy.meta.source_path}`,
    `sha256: ${legacy.meta.sha256}`,
    `imported_at: ${legacy.meta.imported_at}`,
    '--- content ---',
    legacy.body,
  ];
  return { exitCode: 0, stdout: `${lines.join('\n')}`, stderr: '' };
}

function cmdDisable(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const id = args.positionals[0];
  if (!id) throw new CliUsageError('Missing rule id. Usage: tailor disable <rule-id>');
  if (args.positionals.length > 1) throw new CliUsageError('disable takes exactly one rule id.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const doc = findDoc(home, id);
  if (!doc) throw new CliUsageError(`No rule, candidate, or legacy pack with id "${id}".`);
  if (!id.startsWith('r-')) throw new CliUsageError(`"${id}" is not a rule.`);
  const rule = doc as StoredRule;
  if (rule.meta.state === 'disabled') {
    return { exitCode: 0, stdout: `${id} is already disabled.\n`, stderr: '' };
  }
  disableRule(home, rule);
  appendEvent(home, { type: 'rule.disabled', id, text: ruleText(rule) });
  return { exitCode: 0, stdout: `Disabled ${id}.\n`, stderr: '' };
}

function cmdEnable(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const id = args.positionals[0];
  if (!id) throw new CliUsageError('Missing rule id. Usage: tailor enable <rule-id>');
  if (args.positionals.length > 1) throw new CliUsageError('enable takes exactly one rule id.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const doc = findDoc(home, id);
  if (!doc) throw new CliUsageError(`No rule, candidate, or legacy pack with id "${id}".`);
  if (!id.startsWith('r-')) throw new CliUsageError(`"${id}" is not a rule.`);
  const rule = doc as StoredRule;
  if (rule.meta.state === 'active') {
    return { exitCode: 0, stdout: `${id} is already active.\n`, stderr: '' };
  }
  enableRule(home, rule);
  appendEvent(home, { type: 'rule.enabled', id, text: ruleText(rule) });
  return { exitCode: 0, stdout: `Enabled ${id}.\n`, stderr: '' };
}

function cmdImport(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const fileArg = args.positionals[0];
  if (!fileArg) throw new CliUsageError('Missing file to import. Usage: tailor import <file> [--scope ...]');
  if (args.positionals.length > 1) throw new CliUsageError('import takes exactly one file path.');
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  loadConfig(home);
  const scopeParse = parseScope(args.values.scope);
  const scope = scopeParse.scope;
  const projectArg = args.values.project ?? null;
  if (scope === 'global' && projectArg) {
    throw new CliUsageError('--project is only valid with --scope project.');
  }
  if (scope === 'project' && !projectArg) {
    throw new CliUsageError('--scope project requires --project <dir>.');
  }
  const projectPath = scope === 'project' ? path.resolve(ctx.cwd, projectArg as string) : null;
  const result = importLegacy(home, path.resolve(ctx.cwd, fileArg), scope, projectPath);
  if (result.created) {
    appendEvent(home, {
      type: 'legacy.imported',
      id: result.doc.meta.id,
      source_path: result.doc.meta.source_path,
      sha256: result.doc.meta.sha256,
      scope: result.doc.meta.scope,
      project_path: result.doc.meta.project_path,
    });
    return {
      exitCode: 0,
      stdout: `Imported ${result.doc.meta.id} from ${result.doc.meta.source_path} (${result.doc.meta.sha256.slice(0, 12)}...)\n`,
      stderr: '',
    };
  }
  return {
    exitCode: 0,
    stdout: `Already imported as ${result.doc.meta.id} (no-op).\n`,
    stderr: '',
  };
}

function cmdSync(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  const config = loadConfig(home);
  let target: TargetName;
  if (args.values.target) {
    if (!TARGET_NAMES.includes(args.values.target as TargetName)) {
      throw new CliUsageError(`Invalid target "${args.values.target}". Expected one of: ${TARGET_NAMES.join(', ')}`);
    }
    target = args.values.target as TargetName;
  } else {
    target = config.default_target;
  }
  const result: SyncResult = syncTarget({
    home,
    env: ctx.env,
    cwd: ctx.cwd,
    target,
    project: args.values.project ?? null,
    dryRun: args.booleans['dry-run'] === true,
    check: args.booleans.check === true,
    withProfile: args.booleans['with-profile'] === true,
    noProfile: args.booleans['no-profile'] === true,
    removeProfile: args.booleans['remove-profile'] === true,
    withAiProfile: args.booleans['with-ai-profile'] === true,
    noAiProfile: args.booleans['no-ai-profile'] === true,
    removeAiProfile: args.booleans['remove-ai-profile'] === true,
    profileHome: args.values['profile-home'] ?? null,
  });
  return { exitCode: result.exitCode, stdout: formatSyncOutput(result), stderr: '' };
}

function cmdDoctor(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('doctor takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  let target: TargetName | null = null;
  if (args.values.target) {
    if (!TARGET_NAMES.includes(args.values.target as TargetName)) {
      throw new CliUsageError(`Invalid target "${args.values.target}". Expected one of: ${TARGET_NAMES.join(', ')}`);
    }
    target = args.values.target as TargetName;
  }
  const report = runDoctor({
    home,
    env: ctx.env,
    cwd: ctx.cwd,
    target,
    project: args.values.project ?? null,
    profileHome: args.values['profile-home'] ?? null,
  });
  const exitCode = report.ok ? 0 : 1;
  if (args.booleans.json === true) {
    return { exitCode, stdout: `${JSON.stringify(report, null, 2)}\n`, stderr: '' };
  }
  return { exitCode, stdout: formatDoctorReport(report), stderr: '' };
}

function cmdReport(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('report takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  let days = 7;
  if (args.values.days !== undefined) {
    const raw = args.values.days.trim();
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      throw new CliUsageError(`Invalid --days value "${args.values.days}". Expected a positive integer.`);
    }
    days = Number(raw);
  }
  const report = buildReport({ home, days, env: ctx.env, cwd: ctx.cwd });
  const asJson = args.booleans.json === true;
  const output = asJson ? `${JSON.stringify(report, null, 2)}\n` : formatReportMarkdown(report);
  const outArg = args.values.out;
  if (outArg !== undefined && outArg.trim() !== '') {
    const written = writeReportFile(path.resolve(ctx.cwd, outArg), output);
    appendEvent(home, {
      type: 'report.generated',
      days,
      format: asJson ? 'json' : 'markdown',
      out: written,
    });
    return {
      exitCode: 0,
      stdout: `Wrote ${asJson ? 'JSON' : 'Markdown'} report (${days} day(s)) to ${written}\n`,
      stderr: '',
    };
  }
  return { exitCode: 0, stdout: output, stderr: '' };
}

function cmdCorrection(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 1) {
    throw new CliUsageError('correction takes at most one positional argument: "<quote>".');
  }
  if (args.positionals.length === 1 && args.values.quote !== undefined) {
    throw new CliUsageError('Provide the quote either as a positional argument or with --quote, not both.');
  }
  const quote = (args.positionals[0] ?? args.values.quote ?? '').trim();
  if (quote === '') {
    throw new CliUsageError('Missing correction quote: pass "<quote>" or --quote "<quote>".');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  const event = recordCorrection(home, {
    quote,
    ruleId: args.values.rule ?? null,
    agent: args.values.agent as SourceAgent | undefined,
    project: args.values.project ?? null,
    source: args.values.source as CorrectionSource | undefined,
    cwd: ctx.cwd,
  });
  if (args.booleans.json === true) {
    return { exitCode: 0, stdout: `${JSON.stringify(event, null, 2)}\n`, stderr: '' };
  }
  return {
    exitCode: 0,
    stdout: `Recorded correction (rule: ${event.rule_id ?? 'none'}, agent: ${event.agent}, source: ${event.source}).\n`,
    stderr: '',
  };
}

function cmdPrune(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('prune takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  let days: number | undefined;
  if (args.values.days !== undefined) {
    const raw = args.values.days.trim();
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      throw new CliUsageError(`Invalid --days value "${args.values.days}". Expected a positive integer.`);
    }
    days = Number(raw);
  }
  const report = buildPruneReport({
    home,
    days,
    env: ctx.env,
    cwd: ctx.cwd,
    profileHome: args.values['profile-home'] ?? null,
  });
  const output =
    args.booleans.json === true ? `${JSON.stringify(report, null, 2)}\n` : formatPruneMarkdown(report);
  return { exitCode: 0, stdout: output, stderr: '' };
}

function cmdProfile(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('profile takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  const profile = buildProfile(home);
  const asJson = args.booleans.json === true;
  const output = asJson ? `${JSON.stringify(profile, null, 2)}\n` : formatProfileMarkdown(profile);
  const outArg = args.values.out;
  if (outArg !== undefined && outArg.trim() !== '') {
    const written = writeReportFile(path.resolve(ctx.cwd, outArg), output);
    return {
      exitCode: 0,
      stdout: `Wrote ${asJson ? 'JSON' : 'Markdown'} profile to ${written}\n`,
      stderr: '',
    };
  }
  return { exitCode: 0, stdout: output, stderr: '' };
}

function cmdCard(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('card takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  const output = renderRuleCard({
    home,
    cwd: ctx.cwd,
    project: args.values.project ?? null,
  });
  const outArg = args.values.out;
  if (outArg !== undefined && outArg.trim() !== '') {
    const written = writeReportFile(path.resolve(ctx.cwd, outArg), output);
    return {
      exitCode: 0,
      stdout: `Wrote rule card to ${written}\n`,
      stderr: '',
    };
  }
  return { exitCode: 0, stdout: output, stderr: '' };
}

function cmdInstallSkill(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('install-skill takes no positional arguments.');
  }
  const result = installSkill({
    env: ctx.env,
    cwd: ctx.cwd,
    force: args.booleans.force === true,
  });
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  if (fs.existsSync(configPath(home))) {
    appendEvent(home, {
      type: 'skill.installed',
      skill: 'tailor',
      target: result.target,
      source: result.source,
      replaced: result.replaced,
    });
  }
  const verb = result.replaced ? 'Replaced' : 'Installed';
  return {
    exitCode: 0,
    stdout:
      `${verb} Tailor skill at ${result.target}.\n` +
      'Start a new DSH session and say "记下来：..." or "复盘".\n',
    stderr: '',
  };
}

const MAX_REFLECTION_BYTES = 64 * 1024;

function readCommandInput(profile = false): string {
  if (process.stdin.isTTY) throw new CliUsageError('Pipe current-task JSON to reflect.');
  const buffer = Buffer.alloc((profile ? DYNAMIC_PROFILE_MAX_INPUT_BYTES : MAX_REFLECTION_BYTES) + 1);
  let length = 0;
  while (length < buffer.length) {
    const count = fs.readSync(0, buffer, length, buffer.length - length, null);
    if (!count) break;
    length += count;
  }
  if (profile) {
    if (length > DYNAMIC_PROFILE_MAX_INPUT_BYTES) throw new CliUsageError('Profile input too large.');
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length));
  }
  return buffer.toString('utf8', 0, length);
}

function cmdReflect(rest: string[], ctx: CliEnvironment): CliResult {
  if (rest.length) throw new CliUsageError('reflect takes only JSON on stdin.');
  const raw = ctx.readStdin?.() ?? '';
  if (Buffer.byteLength(raw) > MAX_REFLECTION_BYTES) throw new CliUsageError('Reflection input exceeds 64 KiB.');
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    throw new CliUsageError('Expected one JSON object on stdin for reflect.');
  }
  return { exitCode: 0, stdout: JSON.stringify(previewReflection(input)) + '\n', stderr: '' };
}

function cmdSchedule(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length !== 1) throw new CliUsageError('schedule expects one quoted task.');
  const { project, thread, effort, child } = args.values;
  const plan = previewSchedule({
    cwd: ctx.cwd, task: args.positionals[0], project, thread, effort, child,
    childEffort: args.values['child-effort'],
  });
  const stdout = args.booleans.json ? JSON.stringify(plan, null, 2) + '\n' : formatSchedule(plan);
  return { exitCode: 0, stdout, stderr: '' };
}

function cmdUi(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('ui takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  if (!fs.existsSync(configPath(home))) {
    throw new Error(`Tailor home is not initialized at ${home}. Run "tailor init" first.`);
  }
  if (args.booleans.json) {
    if (args.values.port !== undefined) {
      throw new CliUsageError('--json cannot be combined with --port.');
    }
    const state = buildUiState({ home, env: ctx.env, cwd: ctx.cwd });
    return { exitCode: 0, stdout: JSON.stringify(state) + '\n', stderr: '' };
  }
  let port = 7575;
  if (args.values.port !== undefined) {
    const raw = args.values.port.trim();
    if (!/^\d+$/.test(raw)) {
      throw new CliUsageError(`Invalid --port value "${args.values.port}". Expected an integer between 0 and 65535.`);
    }
    port = Number(raw);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      throw new CliUsageError(`Invalid --port value "${args.values.port}". Expected an integer between 0 and 65535.`);
    }
  }
  return {
    exitCode: 0,
    stdout: '',
    stderr: '',
    ui: { home, env: ctx.env, cwd: ctx.cwd, port },
  };
}

function cmdMcp(args: ParsedArgs, ctx: CliEnvironment): CliResult {
  if (args.positionals.length > 0) {
    throw new CliUsageError('mcp takes no positional arguments.');
  }
  const home = requireHome(args.values.home, ctx.env, ctx.cwd);
  if (!fs.existsSync(configPath(home))) {
    throw new Error(`Tailor home is not initialized at ${home}. Run "tailor init" first.`);
  }
  return {
    exitCode: 0,
    stdout: '',
    stderr: '',
    mcp: { home, env: ctx.env, cwd: ctx.cwd },
  };
}

function cmdInstallUi(parsed: ParsedArgs, ctx: CliEnvironment): CliResult {
  const apply = parsed.values.apply;
  const profile = parsed.values['dsh-profile'] ?? 'desktop';
  if (parsed.positionals.length || (apply !== undefined && parsed.booleans['dry-run'])) {
    throw new CliUsageError('Use install-ui without positionals. --dry-run and --apply are mutually exclusive.');
  }
  if (profile !== 'desktop' && profile !== 'web') throw new CliUsageError('Expected --dsh-profile desktop or web.');
  const ids = apply === undefined ? undefined : parseHosts(apply);
  const matches = matchUi(ctx, ids, profile);
  const failed = ids && matches.some(m => m.status !== 'installed' && m.status !== 'existing');
  const preview = !ids && !parsed.booleans.json;
  const result: CliResult = {
    exitCode: failed ? 1 : 0,
    stdout: parsed.booleans.json ? jsonLine(matches) :
      (preview ? 'Panel discovery only. No plugins changed.\n' : '') + formatMatches(matches),
    stderr: '',
  };
  if (preview && !parsed.booleans['dry-run']) result.installUi = { matches, profile };
  return result;
}

async function promptInstall(plan: NonNullable<CliResult['installUi']>, ctx: CliEnvironment) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const match of plan.matches) {
      if (match.status !== 'ready') continue;
      const answer = await rl.question('Install ' + match.panel + ' through its plugin manager? [y/N] ');
      if (!/^(y|yes)$/i.test(answer.trim())) continue;
      const [result] = matchUi(ctx, [match.host], plan.profile);
      console.log(formatMatches([result]).trimEnd());
      if (result.status !== 'installed' && result.status !== 'existing') process.exitCode = 1;
    }
  } finally {
    rl.close();
  }
}

export function runCli(argv: string[], environment: CliEnvironment): CliResult {
  try {
    let args = [...argv];
    let leadingHome: string | undefined;
    while (args.length >= 2 && args[0] === '--home') {
      leadingHome = args[1];
      args = args.slice(2);
    }
    if (args.length === 0) {
      return { exitCode: 0, stdout: HELP_TEXT, stderr: '' };
    }
    if (args[0] === '--help' || args[0] === '-h') {
      return { exitCode: 0, stdout: HELP_TEXT, stderr: '' };
    }
    if (args[0] === '--version' || args[0] === '-v') {
      return { exitCode: 0, stdout: `${VERSION}\n`, stderr: '' };
    }
    const command = args[0];
    const rest = args.slice(1);
    const common = { values: ['home'], booleans: [] as string[] };
    const specFor = (extraValues: string[], extraBooleans: string[]): Spec => ({
      values: [...common.values, ...extraValues],
      booleans: [...common.booleans, ...extraBooleans],
    });
    const ctx: CliEnvironment = {
      env: environment.env,
      cwd: environment.cwd,
    };
    let parsed: ParsedArgs;
    let result: CliResult;
    switch (command) {
      case 'init':
        parsed = parseArgs(rest, specFor([], ['git']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdInit(parsed, ctx);
        break;
      case 'install-ui':
        parsed = parseArgs(rest, { ...specFor(['apply', 'dsh-profile'], ['dry-run', 'json']), strictValues: true });
        result = cmdInstallUi(parsed, ctx);
        break;
      case 'install-skill':
        parsed = parseArgs(rest, specFor([], ['force']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdInstallSkill(parsed, ctx);
        break;
      case 'add':
        parsed = parseArgs(
          rest,
          specFor(
            ['category', 'scope', 'project', 'source-agent', 'source-quote', 'conflicts-with', 'supersede'],
            ['keep-both'],
          ),
        );
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdAdd(parsed, ctx);
        break;
      case 'candidate':
        parsed = parseArgs(
          rest,
          specFor(['category', 'scope', 'project', 'agent', 'quote', 'conflicts-with'], []),
        );
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdCandidate(parsed, ctx);
        break;
      case 'candidates':
        parsed = parseArgs(rest, specFor([], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdCandidates(parsed, ctx);
        break;
      case 'confirm':
        parsed = parseArgs(rest, specFor(['supersede'], ['keep-both']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdConfirm(parsed, ctx);
        break;
      case 'reject':
        parsed = parseArgs(rest, specFor([], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdReject(parsed, ctx);
        break;
      case 'list':
        parsed = parseArgs(rest, specFor(['scope', 'category'], ['all', 'json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdList(parsed, ctx);
        break;
      case 'show':
        parsed = parseArgs(rest, specFor([], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdShow(parsed, ctx);
        break;
      case 'disable':
        parsed = parseArgs(rest, specFor([], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdDisable(parsed, ctx);
        break;
      case 'enable':
        parsed = parseArgs(rest, specFor([], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdEnable(parsed, ctx);
        break;
      case 'import':
        parsed = parseArgs(rest, specFor(['scope', 'project'], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdImport(parsed, ctx);
        break;
      case 'sync':
        parsed = parseArgs(
          rest,
          specFor(
            ['target', 'project', 'profile-home'],
            [
              'dry-run',
              'check',
              'with-profile',
              'no-profile',
              'remove-profile',
              'with-ai-profile',
              'no-ai-profile',
              'remove-ai-profile',
            ],
          ),
        );
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdSync(parsed, ctx);
        break;
      case 'doctor':
        parsed = parseArgs(rest, specFor(['target', 'project', 'profile-home'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdDoctor(parsed, ctx);
        break;
      case 'report':
        parsed = parseArgs(rest, specFor(['days', 'out'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdReport(parsed, ctx);
        break;
      case 'profile':
        parsed = parseArgs(rest, specFor(['out'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdProfile(parsed, ctx);
        break;
      case 'card':
        parsed = parseArgs(rest, specFor(['project', 'out'], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdCard(parsed, ctx);
        break;
      case 'correction':
        parsed = parseArgs(rest, specFor(['rule', 'quote', 'agent', 'source', 'project'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdCorrection(parsed, ctx);
        break;
      case 'prune':
        parsed = parseArgs(rest, specFor(['days', 'profile-home'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdPrune(parsed, ctx);
        break;
      case 'learning':
        try {
          parsed = parseArgs(rest, { ...specFor(['project'], ['json']), strictValues: true });
          const home = parsed.values.home ?? leadingHome;
          if (home?.trim() === '' || (leadingHome !== undefined && parsed.values.home !== undefined) ||
              argv.length - args.length > 2) throw new Error();
          return learningCommand(requireHome(home, ctx.env, ctx.cwd), parsed.values.project,
            parsed.positionals, !!parsed.booleans.json, environment.readStdin);
        } catch (error) {
          const message = error instanceof Error && error.message === 'Learning store busy or interrupted.'
            ? error.message : 'Invalid learning request, unavailable data or unknown ID.';
          return { exitCode: 1, stdout: '', stderr: rest.includes('--json')
            ? JSON.stringify({ error: message }) + '\n' : message + '\n' };
        }
      case 'reflect':
        result = cmdReflect(rest, environment);
        break;
      case 'pilot': {
        const wantsJson = rest.includes('--json');
        if (leadingHome !== undefined || rest.includes('--home') || rest.some(arg => arg.startsWith('--home='))) {
          const message = 'pilot uses --pilot-home or TAILOR_PILOT_HOME to stay isolated from ~/.tailor.';
          return {
            exitCode: 1,
            stdout: '',
            stderr: (wantsJson ? JSON.stringify({ error: message }) : message) + '\n',
          };
        }
        try {
          parsed = parseArgs(rest, { values: ['pilot-home'], booleans: ['json'], strictValues: true });
          const pilotHome = resolvePilotHome(parsed.values['pilot-home'], ctx.env, ctx.cwd);
          return pilotCommand(pilotHome, ctx.env, ctx.cwd, parsed.positionals, !!parsed.booleans.json, environment.readStdin);
        } catch (error) {
          const message =
            error instanceof Error && error.message === 'Pilot data path must stay isolated from Tailor home.'
              ? error.message
              : 'Invalid pilot request or unavailable pilot data.';
          return {
            exitCode: 1,
            stdout: '',
            stderr: (wantsJson ? JSON.stringify({ error: message }) : message) + '\n',
          };
        }
      }
      case 'user-profile': {
        const wantsJson = rest.includes('--json');
        if (leadingHome !== undefined || rest.includes('--home') || rest.some(arg => arg.startsWith('--home='))) {
          const message = 'user-profile uses --profile-home or TAILOR_PROFILE_HOME to stay isolated from ~/.tailor.';
          return {
            exitCode: 1,
            stdout: '',
            stderr: (wantsJson ? JSON.stringify({ error: message }) : message) + '\n',
          };
        }
        try {
          parsed = parseArgs(rest, {
            values: ['profile-home', 'state', 'card', 'zone'],
            booleans: ['json'],
            strictValues: true,
          });
          const profileHome = resolveDynamicProfileHome(parsed.values['profile-home'], ctx.env, ctx.cwd);
          return dynamicProfileCommand(profileHome, ctx.env, ctx.cwd, parsed.positionals, {
            json: !!parsed.booleans.json,
            state: parsed.values.state,
            card: parsed.values.card,
            zone: parsed.values.zone,
            readStdin: environment.readStdin,
          });
        } catch (error) {
          const message =
            error instanceof Error &&
            error.message === 'Dynamic profile path must stay isolated from Tailor and pilot homes.'
              ? error.message
              : 'Invalid dynamic profile request or unavailable data.';
          return {
            exitCode: 1,
            stdout: '',
            stderr: (wantsJson ? JSON.stringify({ error: message }) : message) + '\n',
          };
        }
      }
      case 'schedule':
        parsed = parseArgs(rest, {
          ...specFor(['project', 'thread', 'effort', 'child', 'child-effort'], ['json']),
          strictValues: true,
        });
        result = cmdSchedule(parsed, ctx);
        break;
      case 'ui':
        parsed = parseArgs(rest, specFor(['port'], ['json']));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdUi(parsed, ctx);
        break;
      case 'mcp':
        parsed = parseArgs(rest, specFor([], []));
        if (leadingHome && !parsed.values.home) parsed.values.home = leadingHome;
        result = cmdMcp(parsed, ctx);
        break;
      default:
        throw new CliUsageError(`Unknown command "${command}". Run "tailor --help" for usage.`);
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 1, stdout: '', stderr: `tailor: error: ${message}\n` };
  }
}

export function main(argv: string[], io: MainIO = {}): number {
  const result = runCli(argv, {
    env: io.env ?? process.env,
    cwd: io.cwd ?? process.cwd(),
    readStdin: io.readStdin ?? (() => readCommandInput(argv[0] === 'user-profile')),
  });
  if (result.stdout !== '') {
    const write = io.stdout ?? ((line: string) => console.log(line.replace(/\n$/, '')));
    write(result.stdout);
  }
  if (result.stderr !== '') {
    const write = io.stderr ?? ((line: string) => console.error(line.replace(/\n$/, '')));
    write(result.stderr);
  }
  if (result.installUi && result.installUi.matches.some(m => m.status === 'ready')) {
    if (process.stdin.isTTY && process.stdout.isTTY && !io.stdout) {
      void promptInstall(result.installUi, { env: io.env ?? process.env, cwd: io.cwd ?? process.cwd() })
        .catch(error => { console.error('tailor: ' + error.message); process.exitCode = 1; });
    } else {
      (io.stdout ?? console.log)('To install, use --apply with a comma-separated list of approved hosts.');
    }
  }
  if (result.ui) {
    const writeOut = io.stdout ?? ((line: string) => console.log(line.replace(/\n$/, '')));
    const writeErr = io.stderr ?? ((line: string) => console.error(line.replace(/\n$/, '')));
    void startUiServer(result.ui).then(
      (handle) => {
        writeOut(
          `Tailor UI is running at ${handle.url}\nData home: ${handle.home}\nRead-only panel; press Ctrl+C to stop.\n`,
        );
      },
      (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        writeErr(`tailor: error: ${message}\n`);
        process.exitCode = 1;
      },
    );
  }
  if (result.mcp) {
    const writeErr = io.stderr ?? ((line: string) => console.error(line.replace(/\n$/, '')));
    void startMcpStdio(result.mcp).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      writeErr(`tailor: error: ${message}\n`);
      process.exitCode = 1;
    });
  }
  return result.exitCode;
}

const entry = process.argv[1];
if (entry) {
  // A global `npm link` (or .bin shim) invokes this file through a symlink/junction.
  // Node resolves import.meta.url to the real path, while argv[1] keeps the shim path,
  // so compare real paths instead of raw URLs.
  let isEntry = false;
  try {
    isEntry = fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    isEntry = import.meta.url === pathToFileURL(entry).href;
  }
  if (isEntry) process.exitCode = main(process.argv.slice(2));
}
