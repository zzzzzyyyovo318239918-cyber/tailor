import fs from 'node:fs';
import path from 'node:path';
import {
  allocateId,
  appendEvent,
  candidatesDir,
  disableRule,
  findDoc,
  findDuplicateRule,
  loadConfig,
  nowIso,
  removeCandidate,
  rulesDir,
  ruleText,
  scopeKey,
  writeRule,
  type StoredCandidate,
  type StoredRule,
} from './store.js';
import type { RuleMeta } from './types.js';

export type PanelCandidateAction = 'confirm' | 'reject';
export type PanelConflictDecision = 'supersede' | 'keep-both';

export interface PanelCandidateResult {
  action: PanelCandidateAction;
  candidateId: string;
  ruleId?: string;
}

const ALLOWED_KEYS = new Set(['action', 'id', 'updated', 'explicitConfirmation', 'decision', 'targets']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Controlled panel gateway for explicit candidate confirmation or rejection.
 * Enforces explicitConfirmation, optimistic concurrency (updated), per-candidate file lock,
 * and mandatory explicit conflict resolution whenever conflicts exist.
 */
export function setPanelCandidate(home: string, input: unknown): PanelCandidateResult {
  if (!isPlainObject(input)) {
    throw new Error('Invalid candidate request.');
  }
  for (const key of Object.keys(input)) {
    if (!ALLOWED_KEYS.has(key)) {
      throw new Error('Invalid candidate request.');
    }
  }
  const { action, id, updated, explicitConfirmation, decision, targets } = input;
  if (
    (action !== 'confirm' && action !== 'reject') ||
    typeof id !== 'string' ||
    !/^c-\d{4,}$/.test(id) ||
    typeof updated !== 'string' ||
    updated.trim() === '' ||
    explicitConfirmation !== true
  ) {
    throw new Error('Invalid candidate request.');
  }
  if (action === 'reject' && (decision !== undefined || targets !== undefined)) {
    throw new Error('Invalid candidate request.');
  }
  if (decision !== undefined && decision !== 'supersede' && decision !== 'keep-both') {
    throw new Error('Invalid conflict decision. Expected "supersede" or "keep-both".');
  }
  let targetIds: string[] = [];
  if (targets !== undefined) {
    if (
      !Array.isArray(targets) ||
      targets.some((item) => typeof item !== 'string' || !/^r-\d{4,}$/.test(item))
    ) {
      throw new Error('Invalid conflict targets.');
    }
    targetIds = [...new Set(targets)];
  }
  if (decision !== undefined && targetIds.length === 0) {
    throw new Error('Conflict decision requires target rule IDs.');
  }
  if (decision === undefined && targets !== undefined) {
    throw new Error('Conflict targets require an explicit decision ("supersede" or "keep-both").');
  }

  loadConfig(home);
  fs.mkdirSync(candidatesDir(home), { recursive: true });
  fs.mkdirSync(rulesDir(home), { recursive: true });
  const storeLock = path.join(home, '.panel-rules.lock');
  const candLock = path.join(candidatesDir(home), `${id}.panel-lock`);
  const acquiredLocks: string[] = [];
  const acquireLock = (lockPath: string): void => {
    try {
      fs.mkdirSync(lockPath);
      acquiredLocks.push(lockPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EEXIST') {
        throw new Error('Candidate store is busy. Refresh and try again.');
      }
      throw error;
    }
  };
  try {
    acquireLock(storeLock);
    acquireLock(candLock);
    const doc = findDoc(home, id);
    if (!doc || !id.startsWith('c-')) {
      throw new Error('Candidate not found.');
    }
    const candidate = doc as StoredCandidate;
    if (candidate.meta.updated !== updated) {
      throw new Error('Candidate changed. Refresh and try again.');
    }
    const text = ruleText(candidate);

    if (action === 'reject') {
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
      return { action: 'reject', candidateId: id };
    }

    const conflicts = [...new Set(candidate.meta.conflicts)];
    if (conflicts.length === 0) {
      if (decision !== undefined || targetIds.length > 0) {
        throw new Error(`Candidate ${id} has no conflicts; decision is not needed.`);
      }
    } else {
      if (decision === undefined) {
        throw new Error(
          `Candidate ${id} has unresolved conflicts (${conflicts.join(', ')}). Explicit decision ("supersede" or "keep-both") is required.`,
        );
      }
      for (const targetId of targetIds) {
        if (!conflicts.includes(targetId)) {
          throw new Error(`Target ${targetId} is not in candidate conflicts (${conflicts.join(', ')}).`);
        }
      }
      const missing = conflicts.filter((conflictId) => !targetIds.includes(conflictId));
      if (missing.length > 0) {
        throw new Error(`Conflict targets must match all candidate conflicts (${conflicts.join(', ')}).`);
      }
    }

    if (decision === 'supersede') {
      for (const conflictId of [...conflicts].sort()) {
        acquireLock(path.join(rulesDir(home), `${conflictId}.panel-lock`));
      }
    }

    const candScopeKey = scopeKey(candidate.meta.scope, candidate.meta.project_path);
    const conflictRules: StoredRule[] = [];
    for (const conflictId of conflicts) {
      const existing = findDoc(home, conflictId);
      if (!existing || !conflictId.startsWith('r-')) {
        throw new Error(`Conflict target not found: ${conflictId}`);
      }
      const rule = existing as StoredRule;
      if (scopeKey(rule.meta.scope, rule.meta.project_path) !== candScopeKey) {
        throw new Error(`Conflict target ${conflictId} is in a different scope.`);
      }
      if (rule.meta.state !== 'active') {
        throw new Error(`Conflict target ${conflictId} is not active.`);
      }
      conflictRules.push(rule);
    }

    const duplicate = findDuplicateRule(home, candidate.meta.scope, candidate.meta.project_path, text);
    if (duplicate) {
      throw new Error(`Cannot confirm ${id}: rule ${duplicate.meta.id} already has the same text in this scope.`);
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

    if (decision === 'supersede') {
      for (const oldRule of conflictRules) {
        disableRule(home, oldRule, ruleDoc.meta.id);
        appendEvent(home, {
          type: 'rule.superseded',
          id: oldRule.meta.id,
          superseded_by: ruleDoc.meta.id,
          new_rule_id: ruleDoc.meta.id,
          scope: oldRule.meta.scope,
          project_path: oldRule.meta.project_path,
          category: oldRule.meta.category,
          text: ruleText(oldRule),
          candidate_id: id,
        });
        appendEvent(home, {
          type: 'conflict.decided',
          decision: 'supersede',
          conflict_id: oldRule.meta.id,
          new_rule_id: ruleDoc.meta.id,
          scope: oldRule.meta.scope,
          project_path: oldRule.meta.project_path,
          category: oldRule.meta.category,
          candidate_id: id,
        });
      }
    } else if (decision === 'keep-both') {
      for (const oldRule of conflictRules) {
        appendEvent(home, {
          type: 'conflict.decided',
          decision: 'keep-both',
          conflict_id: oldRule.meta.id,
          new_rule_id: ruleDoc.meta.id,
          scope: oldRule.meta.scope,
          project_path: oldRule.meta.project_path,
          category: oldRule.meta.category,
          candidate_id: id,
        });
      }
    }

    return { action: 'confirm', candidateId: id, ruleId: ruleDoc.meta.id };
  } finally {
    for (let i = acquiredLocks.length - 1; i >= 0; i -= 1) {
      try {
        fs.rmdirSync(acquiredLocks[i]);
      } catch {
        // Ignore cleanup failure for already-removed locks.
      }
    }
  }
}
