import fs from 'node:fs';
import path from 'node:path';
import {
  listRules,
  loadConfig,
  normalizeProjectPath,
  ruleText,
  scopeKey,
  type StoredRule,
} from './store.js';
import { CATEGORIES, type Category } from './types.js';

export interface CardOptions {
  home: string;
  cwd: string;
  project?: string | null;
}

function sortRules(rules: StoredRule[]): StoredRule[] {
  return rules
    .slice()
    .sort((left, right) => {
      const leftIndex = CATEGORIES.indexOf(left.meta.category);
      const rightIndex = CATEGORIES.indexOf(right.meta.category);
      if (leftIndex !== rightIndex) return leftIndex - rightIndex;
      return left.meta.id.localeCompare(right.meta.id);
    });
}

function appendGrouped(lines: string[], rules: StoredRule[]): void {
  const grouped = new Map<Category, StoredRule[]>();
  for (const cat of CATEGORIES) grouped.set(cat, []);
  for (const doc of sortRules(rules)) grouped.get(doc.meta.category)!.push(doc);
  for (const cat of CATEGORIES) {
    const docs = grouped.get(cat)!;
    if (docs.length === 0) continue;
    lines.push(`## ${cat}`);
    for (const doc of docs) {
      const normalized = ruleText(doc).replace(/\r\n?/g, '\n').replace(/\n/g, '\n  ');
      lines.push(`- ${normalized}`);
    }
    lines.push('');
  }
}

export function renderRuleCard(options: CardOptions): string {
  loadConfig(options.home);
  const projectArg = options.project ?? null;
  const projectMode = projectArg !== null && projectArg.trim() !== '';
  let projectPath: string | null = null;
  if (projectMode) {
    projectPath = normalizeProjectPath(path.resolve(options.cwd, projectArg));
    if (!fs.existsSync(projectPath) || !fs.statSync(projectPath).isDirectory()) {
      throw new Error(`Project directory does not exist: ${projectPath}`);
    }
  }

  const rules = listRules(options.home);
  const globalRules = rules.filter((doc) => doc.meta.scope === 'global' && doc.meta.state === 'active');
  const projectRules =
    projectMode && projectPath
      ? rules.filter(
          (doc) =>
            doc.meta.scope === 'project' &&
            doc.meta.state === 'active' &&
            scopeKey(doc.meta.scope, doc.meta.project_path) === scopeKey('project', projectPath),
        )
      : [];

  const lines: string[] = [];
  lines.push('# My AI Working Rules');
  lines.push('');

  if (globalRules.length === 0 && projectRules.length === 0) {
    lines.push('No active rules yet.');
    return `${lines.join('\n')}\n`;
  }

  lines.push('Please follow these personal working rules during this conversation.');
  if (projectMode && globalRules.length > 0 && projectRules.length > 0) {
    lines.push('If a project rule conflicts with a global rule, follow the project rule.');
  }
  lines.push('');

  appendGrouped(lines, globalRules);

  if (projectMode && projectRules.length > 0) {
    lines.push(`## Project-specific rules (higher priority)`);
    lines.push('');
    for (const doc of sortRules(projectRules)) {
      const normalized = ruleText(doc).replace(/\r\n?/g, '\n').replace(/\n/g, '\n  ');
      lines.push(`- ${normalized}`);
    }
    lines.push('');
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return `${lines.join('\n')}\n`;
}
