import fs from 'node:fs';
import path from 'node:path';
import {
  appendEvent, disableRule, enableRule, findDoc, loadConfig, rulesDir, ruleText,
  type StoredRule, writeRule,
} from './store.js';

/** A panel can only set the state of the rule revision the user saw. */
export function setPanelRule(home: string, input: unknown): void {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid rule request.');
  }
  const { id, enabled, updated } = input as Record<string, unknown>;
  if (Object.keys(input).length !== 3 || typeof id !== 'string' || !/^r-\d{4,}$/.test(id)
      || typeof enabled !== 'boolean' || typeof updated !== 'string' || !updated) {
    throw new Error('Invalid rule request.');
  }
  loadConfig(home);
  // Serialize writes across the separate DSH and MCP processes.
  const lock = path.join(rulesDir(home), id + '.panel-lock');
  fs.mkdirSync(lock);
  try {
    const rule = findDoc(home, id) as StoredRule | null;
    if (!rule) throw new Error('Rule not found.');
    if ((rule.meta.state === 'active') === enabled) return;
    if (rule.meta.updated !== updated) throw new Error('Rule changed. Refresh and try again.');
    const text = ruleText(rule);
    if (enabled) enableRule(home, rule);
    else disableRule(home, rule);
    try {
      appendEvent(home, { type: enabled ? 'rule.enabled' : 'rule.disabled', id, text });
    } catch (error) {
      writeRule(home, rule.meta, text);
      throw error;
    }
  } finally {
    fs.rmdirSync(lock);
  }
}
