export const VERSION = '0.2.0';

export const CATEGORIES = [
  'communication',
  'workflow',
  'tooling',
  'output',
  'boundary',
  'project',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SCOPES = ['global', 'project'] as const;
export type Scope = (typeof SCOPES)[number];

export const TARGET_NAMES = ['dsh', 'codex', 'claude-code'] as const;
export type TargetName = (typeof TARGET_NAMES)[number];

export type SourceAgent = 'manual' | 'dsh';

export interface RuleSource {
  kind: 'correction' | 'manual';
  agent: SourceAgent;
  quote: string | null;
  session: string | null;
  project: string | null;
  at: string;
}

export interface RuleMeta {
  id: string;
  scope: Scope;
  project_path: string | null;
  category: Category;
  state: 'active' | 'disabled';
  created: string;
  updated: string;
  tags: string[];
  source: RuleSource;
  confirmed_at?: string;
  superseded_by?: string | null;
}

export interface CandidateMeta {
  id: string;
  scope: Scope;
  project_path: string | null;
  category: Category;
  state: 'candidate';
  created: string;
  updated: string;
  tags: string[];
  source: RuleSource;
  conflicts: string[];
}

export interface LegacyMeta {
  id: string;
  kind: 'legacy';
  source_path: string;
  sha256: string;
  scope: Scope;
  project_path: string | null;
  imported_at: string;
}

export type StoreKind = 'rule' | 'candidate' | 'legacy';

export type AnyMeta = RuleMeta | CandidateMeta | LegacyMeta;
