import fs from 'node:fs';
import {
  listCandidates,
  listLegacy,
  listRules,
  loadConfig,
  nowIso,
  readEvents,
  ruleText,
  samePath,
  scopeKey,
} from './store.js';
import {
  AGY_BLOCK_BUDGET_BYTES,
  BLOCK_BUDGET_BYTES,
  renderManagedBlock,
  resolveTargetPath,
} from './sync.js';
import {
  inspectManagedBlocks,
  loadProfileZonesForSync,
  renderProfileBlock,
} from './profile-sync.js';
import type { Category, Scope } from './types.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const PRUNE_THRESHOLDS = {
  recurrence_min: 2,
  default_candidate_days: 30,
  near_duplicate_jaccard: 0.75,
  max_active_rules: 50,
  dsh_block_budget_bytes: BLOCK_BUDGET_BYTES,
  dsh_block_warn_bytes: Math.ceil(BLOCK_BUDGET_BYTES * 0.8),
  antigravity_block_budget_bytes: AGY_BLOCK_BUDGET_BYTES,
  antigravity_block_warn_bytes: Math.ceil(AGY_BLOCK_BUDGET_BYTES * 0.8),
} as const;

export const PRUNE_SCOPE_NOTE =
  'Read-only suggestions. Tailor never disables, merges, or deletes rules automatically. Zero recurrence or long-quiet rules are not flagged for removal.';

const SUGGESTIONS = {
  high_recurrence:
    'Review each rule with repeated corrections: rewrite or split it, enforce it via a mechanical check (hook, lint, or test) instead of prose alone, or disable it with `tailor disable <rule-id>` after the user confirms.',
  pending_candidates:
    'Resolve stale candidates with `tailor confirm <candidate-id>` or `tailor reject <candidate-id>`.',
  near_duplicates:
    'Review similar active rules; merge or keep one only after the user confirms. Tailor will not merge or delete automatically.',
  budget:
    'Review the rule set and fold or prune redundant rules; consider moving project-specific rules to project scope.',
} as const;

export interface RecurrenceSuggestion {
  rule_id: string;
  count: number;
  latest_quote: string;
  latest_at: string;
  category: Category;
  scope: Scope;
  project_path: string | null;
  text: string;
}

export interface PendingCandidateSuggestion {
  id: string;
  category: Category;
  scope: Scope;
  project_path: string | null;
  text: string;
  created: string;
  updated: string;
  waiting_days: number;
}

export interface NearDuplicateSuggestion {
  left: { id: string; text: string };
  right: { id: string; text: string };
  similarity: number;
  threshold: number;
  exact: boolean;
  category: Category;
  scope: Scope;
  project_path: string | null;
}

export interface BudgetSuggestion {
  kind: 'active_rules' | 'dsh_global_block' | 'antigravity_global_block';
  current: number;
  threshold: number;
  message: string;
}

export interface PruneBucket<T> {
  items: T[];
  suggestion: string;
}

export interface PruneReport {
  generated_at: string;
  days: number;
  window_start: string;
  window_end: string;
  scope_note: string;
  thresholds: {
    recurrence_min: number;
    candidate_days: number;
    near_duplicate_jaccard: number;
    max_active_rules: number;
    dsh_block_warn_bytes: number;
    dsh_block_budget_bytes: number;
    antigravity_block_warn_bytes: number;
    antigravity_block_budget_bytes: number;
  };
  high_recurrence: PruneBucket<RecurrenceSuggestion>;
  pending_candidates: PruneBucket<PendingCandidateSuggestion>;
  near_duplicates: PruneBucket<NearDuplicateSuggestion>;
  budget: PruneBucket<BudgetSuggestion>;
}

export interface BuildPruneOptions {
  home: string;
  days?: number;
  now?: Date;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  profileHome?: string | null;
}

function normalizeForDuplicate(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim().replace(/\s+/g, ' ').toLowerCase();
}

function coreChars(text: string): string[] {
  return Array.from(text.replace(/[\s\p{P}]/gu, '').toLowerCase());
}

function bigrams(text: string): Set<string> {
  const chars = coreChars(text);
  const result = new Set<string>();
  for (let index = 0; index + 1 < chars.length; index += 1) {
    result.add(`${chars[index]}${chars[index + 1]}`);
  }
  return result;
}

function jaccard(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 && right.size === 0) return 0;
  let intersection = 0;
  for (const item of left) {
    if (right.has(item)) intersection += 1;
  }
  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function scopeLabel(scope: Scope, projectPath: string | null): string {
  return scope === 'project' && projectPath ? `project:${projectPath}` : 'global';
}

export function buildPruneReport(options: BuildPruneOptions): PruneReport {
  const config = loadConfig(options.home);
  const days = options.days ?? PRUNE_THRESHOLDS.default_candidate_days;
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error('--days must be a positive integer.');
  }
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const windowEndMs = now.getTime();
  const windowStartMs = windowEndMs - days * DAY_MS;

  const rules = listRules(options.home);
  const candidates = listCandidates(options.home);
  const activeRules = rules.filter((doc) => doc.meta.state === 'active');
  const { events } = readEvents(options.home);

  // Bucket 1: active rules with repeated corrections in the window.
  const recurrence = new Map<string, { count: number; latest_quote: string; latest_at: string; latestMs: number }>();
  for (const event of events) {
    if (event.type !== 'correction.observed') continue;
    if (typeof event.rule_id !== 'string' || event.rule_id.trim() === '') continue;
    const at = typeof event.at === 'string' ? event.at : '';
    const atMs = Date.parse(at);
    if (!Number.isFinite(atMs) || atMs < windowStartMs || atMs > windowEndMs) continue;
    const quote = typeof event.quote === 'string' ? event.quote : '';
    const existing = recurrence.get(event.rule_id);
    if (!existing) {
      recurrence.set(event.rule_id, { count: 1, latest_quote: quote, latest_at: at, latestMs: atMs });
    } else {
      existing.count += 1;
      if (atMs >= existing.latestMs) {
        existing.latest_quote = quote;
        existing.latest_at = at;
        existing.latestMs = atMs;
      }
    }
  }
  const highRecurrence = activeRules
    .filter((doc) => (recurrence.get(doc.meta.id)?.count ?? 0) >= PRUNE_THRESHOLDS.recurrence_min)
    .map((doc) => {
      const rec = recurrence.get(doc.meta.id)!;
      return {
        rule_id: doc.meta.id,
        count: rec.count,
        latest_quote: rec.latest_quote,
        latest_at: rec.latest_at,
        category: doc.meta.category,
        scope: doc.meta.scope,
        project_path: doc.meta.project_path,
        text: ruleText(doc),
      };
    })
    .sort((left, right) => right.count - left.count || left.rule_id.localeCompare(right.rule_id));

  // Bucket 2: candidates that have waited longer than --days since creation/update.
  const pendingCandidates: PendingCandidateSuggestion[] = [];
  for (const doc of candidates) {
    const updatedMs = Date.parse(doc.meta.updated);
    if (!Number.isFinite(updatedMs)) continue;
    const waitingMs = now.getTime() - updatedMs;
    if (waitingMs > days * DAY_MS) {
      pendingCandidates.push({
        id: doc.meta.id,
        category: doc.meta.category,
        scope: doc.meta.scope,
        project_path: doc.meta.project_path,
        text: ruleText(doc),
        created: doc.meta.created,
        updated: doc.meta.updated,
        waiting_days: Number((waitingMs / DAY_MS).toFixed(2)),
      });
    }
  }
  pendingCandidates.sort((left, right) => right.waiting_days - left.waiting_days || left.id.localeCompare(right.id));

  // Bucket 3: near-duplicate active rules with the same scope and category.
  const nearDuplicates: NearDuplicateSuggestion[] = [];
  for (let i = 0; i < activeRules.length; i += 1) {
    for (let j = i + 1; j < activeRules.length; j += 1) {
      const left = activeRules[i];
      const right = activeRules[j];
      if (left.meta.category !== right.meta.category) continue;
      if (scopeKey(left.meta.scope, left.meta.project_path) !== scopeKey(right.meta.scope, right.meta.project_path)) {
        continue;
      }
      const leftText = ruleText(left);
      const rightText = ruleText(right);
      const exact = normalizeForDuplicate(leftText) === normalizeForDuplicate(rightText);
      const similarity = exact ? 1 : jaccard(bigrams(leftText), bigrams(rightText));
      if (!exact && similarity < PRUNE_THRESHOLDS.near_duplicate_jaccard) continue;
      nearDuplicates.push({
        left: { id: left.meta.id, text: leftText },
        right: { id: right.meta.id, text: rightText },
        similarity: Number(similarity.toFixed(4)),
        threshold: PRUNE_THRESHOLDS.near_duplicate_jaccard,
        exact,
        category: left.meta.category,
        scope: left.meta.scope,
        project_path: left.meta.project_path,
      });
    }
  }
  nearDuplicates.sort(
    (left, right) =>
      right.similarity - left.similarity ||
      left.left.id.localeCompare(right.left.id) ||
      left.right.id.localeCompare(right.right.id),
  );

  // Bucket 4: budget warnings (active rule count and DSH global managed block size).
  const budget: BudgetSuggestion[] = [];
  if (activeRules.length > PRUNE_THRESHOLDS.max_active_rules) {
    budget.push({
      kind: 'active_rules',
      current: activeRules.length,
      threshold: PRUNE_THRESHOLDS.max_active_rules,
      message: `Active rules: ${activeRules.length} (> ${PRUNE_THRESHOLDS.max_active_rules}). Consider folding or pruning redundant rules.`,
    });
  }
  const globalRules = activeRules.filter((doc) => doc.meta.scope === 'global');
  const allGlobalLegacy = listLegacy(options.home).filter((pack) => pack.meta.scope === 'global');
  const checkUserProfile = config.profile_sync?.user === true;
  const checkAiProfile = config.profile_sync?.ai === true;
  const loadedProfile =
    checkUserProfile || checkAiProfile
      ? loadProfileZonesForSync({
          profileHome: options.profileHome ?? null,
          env,
          cwd,
          formalHome: options.home,
        })
      : null;

  const measureGlobalBlockBytes = (target: 'dsh' | 'antigravity'): { file: string; bytes: number; exists: boolean } => {
    const targetFile = resolveTargetPath(options.home, target, env, cwd, config);
    const targetLegacy = allGlobalLegacy.filter((pack) => !samePath(pack.meta.source_path, targetFile));
    let existingUserBytes = 0;
    let existingAiBytes = 0;
    let newline = '\n';
    const exists = fs.existsSync(targetFile);
    if (exists) {
      try {
        const raw = fs.readFileSync(targetFile, 'utf8');
        newline = raw.includes('\r\n') ? '\r\n' : '\n';
        const blocks = inspectManagedBlocks(raw, targetFile);
        if (blocks.userProfile) existingUserBytes = Buffer.byteLength(blocks.userProfile.block, 'utf8');
        if (blocks.aiProfile) existingAiBytes = Buffer.byteLength(blocks.aiProfile.block, 'utf8');
      } catch {
        // Keep prune strictly read-only and non-throwing on corrupt target markers.
      }
    }
    const blockText = renderManagedBlock({ rules: globalRules, legacy: targetLegacy, env, newline });
    const rulesBytes = Buffer.byteLength(blockText, 'utf8');
    let userProfileBytes = existingUserBytes;
    let aiProfileBytes = existingAiBytes;
    if (loadedProfile && loadedProfile.status === 'ready') {
      if (checkUserProfile) {
        try {
          const rendered = renderProfileBlock('user', loadedProfile.userCards, newline);
          userProfileBytes = rendered !== null ? Buffer.byteLength(rendered, 'utf8') : existingUserBytes;
        } catch {
          userProfileBytes = existingUserBytes;
        }
      }
      if (checkAiProfile) {
        try {
          const rendered = renderProfileBlock('ai', loadedProfile.aiCards, newline);
          aiProfileBytes = rendered !== null ? Buffer.byteLength(rendered, 'utf8') : existingAiBytes;
        } catch {
          aiProfileBytes = existingAiBytes;
        }
      }
    }
    return { file: targetFile, bytes: rulesBytes + userProfileBytes + aiProfileBytes, exists };
  };

  const dshMeasure = measureGlobalBlockBytes('dsh');
  if (dshMeasure.bytes >= PRUNE_THRESHOLDS.dsh_block_warn_bytes) {
    const percent = ((dshMeasure.bytes / PRUNE_THRESHOLDS.dsh_block_budget_bytes) * 100).toFixed(1);
    budget.push({
      kind: 'dsh_global_block',
      current: dshMeasure.bytes,
      threshold: PRUNE_THRESHOLDS.dsh_block_warn_bytes,
      message: `DSH global managed block is ${dshMeasure.bytes} bytes (${percent}% of the ${PRUNE_THRESHOLDS.dsh_block_budget_bytes}-byte budget; warning at ${PRUNE_THRESHOLDS.dsh_block_warn_bytes} bytes).`,
    });
  }

  const agyMeasure = measureGlobalBlockBytes('antigravity');
  if (
    (agyMeasure.exists || config.sync_targets?.includes('antigravity')) &&
    agyMeasure.bytes >= PRUNE_THRESHOLDS.antigravity_block_warn_bytes
  ) {
    const percent = ((agyMeasure.bytes / PRUNE_THRESHOLDS.antigravity_block_budget_bytes) * 100).toFixed(1);
    budget.push({
      kind: 'antigravity_global_block',
      current: agyMeasure.bytes,
      threshold: PRUNE_THRESHOLDS.antigravity_block_warn_bytes,
      message: `Antigravity global managed block is ${agyMeasure.bytes} bytes (${percent}% of the ${PRUNE_THRESHOLDS.antigravity_block_budget_bytes}-byte budget; warning at ${PRUNE_THRESHOLDS.antigravity_block_warn_bytes} bytes).`,
    });
  }

  return {
    generated_at: nowIso(now),
    days,
    window_start: nowIso(new Date(windowStartMs)),
    window_end: nowIso(new Date(windowEndMs)),
    scope_note: PRUNE_SCOPE_NOTE,
    thresholds: {
      recurrence_min: PRUNE_THRESHOLDS.recurrence_min,
      candidate_days: days,
      near_duplicate_jaccard: PRUNE_THRESHOLDS.near_duplicate_jaccard,
      max_active_rules: PRUNE_THRESHOLDS.max_active_rules,
      dsh_block_warn_bytes: PRUNE_THRESHOLDS.dsh_block_warn_bytes,
      dsh_block_budget_bytes: PRUNE_THRESHOLDS.dsh_block_budget_bytes,
      antigravity_block_warn_bytes: PRUNE_THRESHOLDS.antigravity_block_warn_bytes,
      antigravity_block_budget_bytes: PRUNE_THRESHOLDS.antigravity_block_budget_bytes,
    },
    high_recurrence: { items: highRecurrence, suggestion: SUGGESTIONS.high_recurrence },
    pending_candidates: { items: pendingCandidates, suggestion: SUGGESTIONS.pending_candidates },
    near_duplicates: { items: nearDuplicates, suggestion: SUGGESTIONS.near_duplicates },
    budget: { items: budget, suggestion: SUGGESTIONS.budget },
  };
}

function renderBucket<T>(
  lines: string[],
  title: string,
  bucket: PruneBucket<T>,
  renderItem: (item: T) => string[],
): void {
  lines.push(`## ${title}`);
  lines.push('');
  if (bucket.items.length === 0) {
    lines.push('_No suggestions._');
  } else {
    for (const item of bucket.items) {
      lines.push(...renderItem(item));
    }
  }
  lines.push('');
  lines.push(`Suggestion: ${bucket.suggestion}`);
  lines.push('');
}

export function formatPruneMarkdown(report: PruneReport): string {
  const lines: string[] = [];
  lines.push(`# Tailor Prune Suggestions (read-only, ${report.days} day${report.days === 1 ? '' : 's'})`);
  lines.push('');
  lines.push(`> ${report.scope_note}`);
  lines.push('');
  lines.push(`- Window: \`${report.window_start}\` → \`${report.window_end}\``);
  lines.push(`- Generated: \`${report.generated_at}\``);
  lines.push(
    `- Thresholds: recurrence >= ${report.thresholds.recurrence_min}; stale candidates > ${report.thresholds.candidate_days} day(s); near-duplicate Jaccard >= ${report.thresholds.near_duplicate_jaccard}; active rules > ${report.thresholds.max_active_rules}; DSH global block warning >= ${report.thresholds.dsh_block_warn_bytes} bytes (${report.thresholds.dsh_block_budget_bytes}-byte budget); Antigravity global block warning >= ${report.thresholds.antigravity_block_warn_bytes} bytes (${report.thresholds.antigravity_block_budget_bytes}-byte budget)`,
  );
  lines.push('');

  renderBucket(lines, 'High Recurrence', report.high_recurrence, (item) => [
    `- **${item.rule_id}** (${item.count} recurrence(s)) [${scopeLabel(item.scope, item.project_path)}] \`${item.category}\`: ${item.text}`,
    `  - latest (${item.latest_at}): ${item.latest_quote}`,
  ]);

  renderBucket(lines, 'Pending Candidates', report.pending_candidates, (item) => [
    `- **${item.id}** (waiting ${item.waiting_days} day(s), updated \`${item.updated}\`) [${scopeLabel(item.scope, item.project_path)}] \`${item.category}\`: ${item.text}`,
  ]);

  renderBucket(lines, 'Near Duplicates', report.near_duplicates, (item) => [
    `- **${item.left.id}** ~ **${item.right.id}** (similarity ${item.similarity.toFixed(2)}${item.exact ? ', exact' : ''}, threshold ${item.threshold}) [${scopeLabel(item.scope, item.project_path)}] \`${item.category}\``,
    `  - ${item.left.id}: ${item.left.text}`,
    `  - ${item.right.id}: ${item.right.text}`,
  ]);

  renderBucket(lines, 'Budget', report.budget, (item) => [
    `- **${item.kind}**: ${item.message} (current ${item.current}, threshold ${item.threshold})`,
  ]);

  return `${lines.join('\n')}`;
}
