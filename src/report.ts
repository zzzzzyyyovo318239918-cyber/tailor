import fs from 'node:fs';
import path from 'node:path';
import {
  listCandidates,
  listLegacy,
  listRules,
  loadConfig,
  nowIso,
  readEvents,
  ruleText,
} from './store.js';
import { CATEGORIES, type Category, type Scope, type TargetName } from './types.js';
import { buildPruneReport } from './prune.js';

export interface SyncTargetSummary {
  target: TargetName;
  path: string;
  scope: Scope;
  project_path: string | null;
  last_written_at: string;
  last_rules_count: number;
  last_legacy_count: number;
  writes_in_window: number;
}

export interface CategorySummary {
  active: number;
  disabled: number;
  total: number;
}

export const GROWTH_SCOPE_NOTE =
  'Based on in-session correction events recorded via the skill or CLI; session logs are not scanned, and this does not measure every correction or AI compliance.';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface GrowthTopRecurring {
  rule_id: string;
  count: number;
  state: 'active' | 'disabled' | 'missing';
  category: Category | null;
  scope: Scope | null;
  project_path: string | null;
  text: string;
}

export interface GrowthData {
  scope_note: string;
  corrections_total: number;
  recurrences: number;
  recurrence_rate: number | null;
  by_source: {
    user_corrections: number;
    user_recurrences: number;
    self_review_gaps: number;
  };
  previous_window: {
    corrections_total: number;
    recurrences: number;
    recurrence_rate: number | null;
  };
  top_recurring: GrowthTopRecurring[];
  prune: {
    high_recurrence: number;
    pending_candidates: number;
    near_duplicates: number;
    budget: number;
  };
}

export interface ReportData {
  generated_at: string;
  days: number;
  window_start: string;
  window_end: string;
  scope_note: string;
  growth: GrowthData;
  activity: {
    rules_added: number;
    rules_confirmed: number;
    rules_disabled: number;
    rules_enabled: number;
    rules_superseded: number;
    candidates_created: number;
    candidates_rejected: number;
    conflicts_decided: number;
    legacy_imported: number;
    syncs_written: number;
  };
  totals: {
    rules_total: number;
    rules_active: number;
    rules_disabled: number;
    candidates_pending: number;
    legacy_packs: number;
    events_in_window: number;
    events_total: number;
    invalid_events: number;
  };
  scopes: {
    global_active: number;
    project_active: number;
  };
  categories: Record<Category, CategorySummary>;
  pending_candidates: Array<{
    id: string;
    category: Category;
    scope: Scope;
    project_path: string | null;
    conflicts: string[];
    text: string;
  }>;
  legacy_packs: Array<{
    id: string;
    scope: Scope;
    project_path: string | null;
    source_path: string;
    sha256_prefix: string;
    imported_at: string;
  }>;
  sync_targets: SyncTargetSummary[];
}

export interface BuildReportOptions {
  home: string;
  days?: number;
  pruneDays?: number;
  now?: Date;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
}

export function buildReport(options: BuildReportOptions): ReportData {
  loadConfig(options.home);
  const days = options.days ?? 7;
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error('--days must be a positive integer.');
  }
  const now = options.now ?? new Date();
  const windowEndMs = now.getTime();
  const windowStartMs = windowEndMs - days * 24 * 60 * 60 * 1000;

  const rules = listRules(options.home);
  const candidates = listCandidates(options.home);
  const legacy = listLegacy(options.home);
  const { events, invalid } = readEvents(options.home);
  const previousStartMs = windowStartMs - days * DAY_MS;

  const activity = {
    rules_added: 0,
    rules_confirmed: 0,
    rules_disabled: 0,
    rules_enabled: 0,
    rules_superseded: 0,
    candidates_created: 0,
    candidates_rejected: 0,
    conflicts_decided: 0,
    legacy_imported: 0,
    syncs_written: 0,
  };

  let eventsInWindow = 0;
  const syncMap = new Map<string, SyncTargetSummary>();
  let correctionsTotal = 0;
  let recurrences = 0;
  let userCorrections = 0;
  let userRecurrences = 0;
  let selfReviewGaps = 0;
  let previousCorrections = 0;
  let previousRecurrences = 0;
  const recurrenceByRule = new Map<string, number>();

  for (const event of events) {
    const type = typeof event.type === 'string' ? event.type : '';
    const at = typeof event.at === 'string' ? event.at : '';
    const atMs = Date.parse(at);
    const inWindow = Number.isFinite(atMs) && atMs >= windowStartMs && atMs <= windowEndMs;
    const inPreviousWindow = Number.isFinite(atMs) && atMs >= previousStartMs && atMs < windowStartMs;

    if (type === 'correction.observed') {
      const ruleId = typeof event.rule_id === 'string' && event.rule_id.trim() !== '' ? event.rule_id : null;
      const isSelfReview = event.source === 'self-review';
      if (inWindow) {
        correctionsTotal += 1;
        if (isSelfReview) {
          selfReviewGaps += 1;
        } else {
          userCorrections += 1;
          if (ruleId !== null) userRecurrences += 1;
        }
        if (ruleId !== null) {
          recurrences += 1;
          recurrenceByRule.set(ruleId, (recurrenceByRule.get(ruleId) ?? 0) + 1);
        }
      } else if (inPreviousWindow) {
        previousCorrections += 1;
        if (ruleId !== null) previousRecurrences += 1;
      }
    }

    if (inWindow) {
      eventsInWindow += 1;
      switch (type) {
        case 'rule.added':
          activity.rules_added += 1;
          break;
        case 'rule.confirmed':
          activity.rules_confirmed += 1;
          break;
        case 'rule.disabled':
          activity.rules_disabled += 1;
          break;
        case 'rule.enabled':
          activity.rules_enabled += 1;
          break;
        case 'rule.superseded':
          activity.rules_superseded += 1;
          break;
        case 'candidate.created':
          activity.candidates_created += 1;
          break;
        case 'candidate.rejected':
          activity.candidates_rejected += 1;
          break;
        case 'conflict.decided':
          activity.conflicts_decided += 1;
          break;
        case 'legacy.imported':
          activity.legacy_imported += 1;
          break;
        case 'sync.written':
          activity.syncs_written += 1;
          break;
        default:
          break;
      }
    }

    if (type === 'sync.written' && typeof event.target === 'string' && typeof event.path === 'string' && at !== '') {
      const target = event.target as TargetName;
      const scope: Scope = event.scope === 'project' ? 'project' : 'global';
      const projectPath = typeof event.project_path === 'string' ? event.project_path : null;
      const key = `${target}::${scope}::${event.path}`;
      const rulesCount = Array.isArray(event.rules) ? event.rules.length : 0;
      const legacyCount = Array.isArray(event.legacy) ? event.legacy.length : 0;
      const existing = syncMap.get(key);
      if (!existing) {
        syncMap.set(key, {
          target,
          path: event.path,
          scope,
          project_path: projectPath,
          last_written_at: at,
          last_rules_count: rulesCount,
          last_legacy_count: legacyCount,
          writes_in_window: inWindow ? 1 : 0,
        });
      } else {
        if (inWindow) existing.writes_in_window += 1;
        const prevMs = Date.parse(existing.last_written_at);
        if (!Number.isFinite(prevMs) || (Number.isFinite(atMs) && atMs >= prevMs)) {
          existing.last_written_at = at;
          existing.last_rules_count = rulesCount;
          existing.last_legacy_count = legacyCount;
        }
      }
    }
  }

  const categories = {} as Record<Category, CategorySummary>;
  for (const cat of CATEGORIES) {
    categories[cat] = { active: 0, disabled: 0, total: 0 };
  }
  let activeCount = 0;
  let disabledCount = 0;
  let globalActive = 0;
  let projectActive = 0;
  for (const doc of rules) {
    const bucket = categories[doc.meta.category];
    bucket.total += 1;
    if (doc.meta.state === 'active') {
      activeCount += 1;
      bucket.active += 1;
      if (doc.meta.scope === 'global') globalActive += 1;
      else projectActive += 1;
    } else {
      disabledCount += 1;
      bucket.disabled += 1;
    }
  }

  const syncTargets = Array.from(syncMap.values()).sort((a, b) => a.target.localeCompare(b.target) || a.path.localeCompare(b.path));
  const ruleById = new Map(rules.map((doc) => [doc.meta.id, doc]));
  const topRecurring: GrowthTopRecurring[] = Array.from(recurrenceByRule.entries())
    .map(([ruleId, count]): GrowthTopRecurring => {
      const doc = ruleById.get(ruleId);
      const state: GrowthTopRecurring['state'] = doc ? doc.meta.state : 'missing';
      return {
        rule_id: ruleId,
        count,
        state,
        category: doc ? doc.meta.category : null,
        scope: doc ? doc.meta.scope : null,
        project_path: doc ? doc.meta.project_path : null,
        text: doc ? ruleText(doc) : '(rule file not found)',
      };
    })
    .sort((left, right) => right.count - left.count || left.rule_id.localeCompare(right.rule_id))
    .slice(0, 10);
  const pruneReport = buildPruneReport({
    home: options.home,
    days: options.pruneDays,
    now,
    env: options.env,
    cwd: options.cwd,
  });
  const recurrenceRate = correctionsTotal === 0 ? null : recurrences / correctionsTotal;
  const previousRate = previousCorrections === 0 ? null : previousRecurrences / previousCorrections;
  const growth: GrowthData = {
    scope_note: GROWTH_SCOPE_NOTE,
    corrections_total: correctionsTotal,
    recurrences,
    recurrence_rate: recurrenceRate,
    by_source: {
      user_corrections: userCorrections,
      user_recurrences: userRecurrences,
      self_review_gaps: selfReviewGaps,
    },
    previous_window: {
      corrections_total: previousCorrections,
      recurrences: previousRecurrences,
      recurrence_rate: previousRate,
    },
    top_recurring: topRecurring,
    prune: {
      high_recurrence: pruneReport.high_recurrence.items.length,
      pending_candidates: pruneReport.pending_candidates.items.length,
      near_duplicates: pruneReport.near_duplicates.items.length,
      budget: pruneReport.budget.items.length,
    },
  };

  return {
    generated_at: nowIso(now),
    days,
    window_start: nowIso(new Date(windowStartMs)),
    window_end: nowIso(new Date(windowEndMs)),
    scope_note: 'This report summarizes rule-store activity only. It does not measure AI compliance or violation rates.',
    growth,
    activity,
    totals: {
      rules_total: rules.length,
      rules_active: activeCount,
      rules_disabled: disabledCount,
      candidates_pending: candidates.length,
      legacy_packs: legacy.length,
      events_in_window: eventsInWindow,
      events_total: events.length,
      invalid_events: invalid,
    },
    scopes: {
      global_active: globalActive,
      project_active: projectActive,
    },
    categories,
    pending_candidates: candidates.map((doc) => ({
      id: doc.meta.id,
      category: doc.meta.category,
      scope: doc.meta.scope,
      project_path: doc.meta.project_path,
      conflicts: [...doc.meta.conflicts],
      text: ruleText(doc),
    })),
    legacy_packs: legacy.map((pack) => ({
      id: pack.meta.id,
      scope: pack.meta.scope,
      project_path: pack.meta.project_path,
      source_path: pack.meta.source_path,
      sha256_prefix: pack.meta.sha256.slice(0, 12),
      imported_at: pack.meta.imported_at,
    })),
    sync_targets: syncTargets,
  };
}

export function formatReportMarkdown(report: ReportData): string {
  const lines: string[] = [];
  lines.push(`# Tailor Rule Activity Report (${report.days} day${report.days === 1 ? '' : 's'})`);
  lines.push('');
  lines.push(`> ${report.scope_note}`);
  lines.push('');
  lines.push(`- Window: \`${report.window_start}\` → \`${report.window_end}\``);
  lines.push(`- Generated: \`${report.generated_at}\``);
  lines.push(`- Store total: ${report.totals.rules_total} rule(s) (${report.totals.rules_active} active: ${report.scopes.global_active} global, ${report.scopes.project_active} project; ${report.totals.rules_disabled} disabled), ${report.totals.candidates_pending} pending candidate(s), ${report.totals.legacy_packs} legacy pack(s)`);
  lines.push('');

  lines.push('## Activity in Window');
  lines.push('');
  lines.push('| Metric | Count |');
  lines.push('| --- | ---: |');
  lines.push(`| Rules added (direct) | ${report.activity.rules_added} |`);
  lines.push(`| Rules confirmed (from candidates) | ${report.activity.rules_confirmed} |`);
  lines.push(`| Rules disabled | ${report.activity.rules_disabled} |`);
  lines.push(`| Rules enabled | ${report.activity.rules_enabled} |`);
  lines.push(`| Rules superseded | ${report.activity.rules_superseded} |`);
  lines.push(`| Candidates created | ${report.activity.candidates_created} |`);
  lines.push(`| Candidates rejected | ${report.activity.candidates_rejected} |`);
  lines.push(`| Conflicts decided | ${report.activity.conflicts_decided} |`);
  lines.push(`| Legacy packs imported | ${report.activity.legacy_imported} |`);
  lines.push(`| Sync writes | ${report.activity.syncs_written} |`);
  lines.push(`| Events in window / total | ${report.totals.events_in_window} / ${report.totals.events_total} |`);
  if (report.totals.invalid_events > 0) {
    lines.push('');
    lines.push(`Warning: skipped ${report.totals.invalid_events} unreadable event line(s) in \`events.jsonl\`.`);
  }
  lines.push('');
  lines.push('## Growth');
  lines.push('');
  lines.push(`> ${report.growth.scope_note}`);
  lines.push('');
  lines.push(`- Corrections recorded in window: ${report.growth.corrections_total}`);
  lines.push(
    `- Breakdown: ${report.growth.by_source.user_corrections} user correction(s) (${report.growth.by_source.user_recurrences} recurring) · ${report.growth.by_source.self_review_gaps} AI self-review execution gap(s)`,
  );
  lines.push(`- Recurrences (correction matched an active rule id): ${report.growth.recurrences}`);
  lines.push(
    `- Recurrence rate: ${
      report.growth.corrections_total === 0
        ? 'no data'
        : `${report.growth.recurrences}/${report.growth.corrections_total} = ${((report.growth.recurrence_rate ?? 0) * 100).toFixed(1)}%`
    }`,
  );
  const previous = report.growth.previous_window;
  lines.push(
    `- Previous window: ${
      previous.corrections_total === 0
        ? 'no baseline'
        : `${previous.recurrences}/${previous.corrections_total} = ${((previous.recurrence_rate ?? 0) * 100).toFixed(1)}%`
    }`,
  );
  lines.push('');
  lines.push('### Top Recurring Rules');
  lines.push('');
  if (report.growth.top_recurring.length === 0) {
    lines.push('_No recurring rules in window._');
  } else {
    for (const item of report.growth.top_recurring) {
      const scopeText = item.scope
        ? ` [${item.scope === 'project' && item.project_path ? `project:${item.project_path}` : 'global'}]`
        : '';
      const categoryText = item.category ? ` \`${item.category}\`` : '';
      lines.push(`- **${item.rule_id}** x${item.count} (${item.state})${scopeText}${categoryText}: ${item.text}`);
    }
  }
  lines.push('');
  lines.push('### Prune Summary');
  lines.push('');
  lines.push(`- High recurrence rules: ${report.growth.prune.high_recurrence}`);
  lines.push(`- Stale pending candidates: ${report.growth.prune.pending_candidates}`);
  lines.push(`- Near-duplicate pairs: ${report.growth.prune.near_duplicates}`);
  lines.push(`- Budget warnings: ${report.growth.prune.budget}`);
  lines.push('');
  lines.push('_Run `tailor prune` for details; it is read-only._');
  lines.push('');

  lines.push('## Categories');
  lines.push('');
  lines.push('| Category | Active | Disabled | Total |');
  lines.push('| --- | ---: | ---: | ---: |');
  for (const cat of CATEGORIES) {
    const c = report.categories[cat];
    lines.push(`| ${cat} | ${c.active} | ${c.disabled} | ${c.total} |`);
  }
  lines.push('');

  lines.push('## Pending Candidates');
  lines.push('');
  if (report.pending_candidates.length === 0) {
    lines.push('_No pending candidates._');
  } else {
    for (const cand of report.pending_candidates) {
      const conflictNote = cand.conflicts.length > 0 ? ` (conflicts: ${cand.conflicts.join(', ')})` : '';
      const scopeLabel = cand.scope === 'project' && cand.project_path ? `project:${cand.project_path}` : 'global';
      lines.push(`- **${cand.id}** [${scopeLabel}] \`${cand.category}\`${conflictNote}: ${cand.text}`);
    }
  }
  lines.push('');

  lines.push('## Legacy Packs');
  lines.push('');
  if (report.legacy_packs.length === 0) {
    lines.push('_No legacy packs imported._');
  } else {
    for (const pack of report.legacy_packs) {
      lines.push(`- **${pack.id}** [${pack.scope}] \`${pack.source_path}\` (sha256: \`${pack.sha256_prefix}...\`, imported \`${pack.imported_at}\`)`);
    }
  }
  lines.push('');

  lines.push('## Sync Targets');
  lines.push('');
  if (report.sync_targets.length === 0) {
    lines.push('_No sync writes recorded yet._');
  } else {
    lines.push('| Target | Scope | Path | Last Written | Rules | Legacy | Writes in Window |');
    lines.push('| --- | --- | --- | --- | ---: | ---: | ---: |');
    for (const t of report.sync_targets) {
      lines.push(
        `| ${t.target} | ${t.scope} | \`${t.path}\` | \`${t.last_written_at}\` | ${t.last_rules_count} | ${t.last_legacy_count} | ${t.writes_in_window} |`,
      );
    }
  }
  lines.push('');

  return `${lines.join('\n')}`;
}

export function writeReportFile(outPath: string, content: string): string {
  const resolved = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, content, 'utf8');
  return resolved;
}
