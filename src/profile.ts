import { listRules, loadConfig, nowIso, ruleText } from './store.js';
import { CATEGORIES, type Category } from './types.js';

export interface ProfileRuleEntry {
  id: string;
  category: Category;
  text: string;
  source_kind: 'correction' | 'manual';
  source_agent: 'manual' | 'dsh';
  has_quote: boolean;
}

export interface ProfileData {
  generated_at: string;
  scope_note: string;
  totals: {
    active_global_rules: number;
    sources_total: number;
    corrections: number;
    manual: number;
    with_quote: number;
  };
  categories: Record<Category, ProfileRuleEntry[]>;
}

export function buildProfile(home: string, now: Date = new Date()): ProfileData {
  loadConfig(home);
  const rules = listRules(home)
    .filter((doc) => doc.meta.scope === 'global' && doc.meta.state === 'active')
    .slice()
    .sort((a, b) => a.meta.id.localeCompare(b.meta.id));

  const categories = {} as Record<Category, ProfileRuleEntry[]>;
  for (const cat of CATEGORIES) categories[cat] = [];

  let corrections = 0;
  let manual = 0;
  let withQuote = 0;

  for (const doc of rules) {
    if (doc.meta.source.kind === 'correction') corrections += 1;
    else manual += 1;
    const hasQuote = typeof doc.meta.source.quote === 'string' && doc.meta.source.quote.trim() !== '';
    if (hasQuote) withQuote += 1;
    categories[doc.meta.category].push({
      id: doc.meta.id,
      category: doc.meta.category,
      text: ruleText(doc),
      source_kind: doc.meta.source.kind,
      source_agent: doc.meta.source.agent,
      has_quote: hasQuote,
    });
  }

  return {
    generated_at: nowIso(now),
    scope_note: 'Generated from active global behavior rules only. This is not a complete memory or fact profile.',
    totals: {
      active_global_rules: rules.length,
      sources_total: rules.length,
      corrections,
      manual,
      with_quote: withQuote,
    },
    categories,
  };
}

export function formatProfileMarkdown(profile: ProfileData): string {
  const lines: string[] = [];
  lines.push('# Personal AI Manual (Tailor Profile)');
  lines.push('');
  lines.push(`> ${profile.scope_note}`);
  lines.push('');
  lines.push(`- Generated: \`${profile.generated_at}\``);
  lines.push(
    `- Active global rules: ${profile.totals.active_global_rules} ` +
      `(sources: ${profile.totals.sources_total} — ${profile.totals.corrections} correction, ${profile.totals.manual} manual, ${profile.totals.with_quote} quoted)`,
  );
  lines.push('');

  if (profile.totals.active_global_rules === 0) {
    lines.push('_No active global rules yet._');
    lines.push('');
    return lines.join('\n');
  }

  for (const cat of CATEGORIES) {
    const entries = profile.categories[cat];
    if (entries.length === 0) continue;
    lines.push(`## ${cat} (${entries.length})`);
    lines.push('');
    for (const entry of entries) {
      const srcTag = entry.has_quote ? `${entry.source_kind}/${entry.source_agent}, quoted` : `${entry.source_kind}/${entry.source_agent}`;
      lines.push(`- **${entry.id}**: ${entry.text} _(${srcTag})_`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
