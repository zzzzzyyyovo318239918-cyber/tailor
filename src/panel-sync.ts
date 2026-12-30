import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './store.js';
import { resolveTargetPath, syncAllTargets } from './sync.js';
import type { TargetName } from './types.js';

export interface PanelSyncTargetSummary {
  target: TargetName;
  path: string;
  status: 'written' | 'unchanged' | 'failed';
  rules: number;
  legacy: number;
  error?: string;
}

export interface PanelSyncResult {
  ok: boolean;
  targets: PanelSyncTargetSummary[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Controlled panel gateway for explicit global host managed-block sync.
 * Never accepts arbitrary paths or project overrides; reuses syncAllTargets
 * (default: dsh, codex, antigravity, or config.sync_targets) and honors config.profile_sync.
 */
export function runPanelSync(
  home: string,
  env: NodeJS.ProcessEnv,
  cwd: string,
  input: unknown,
): PanelSyncResult {
  if (!isPlainObject(input)) {
    throw new Error('Invalid sync request.');
  }
  const keys = Object.keys(input);
  if (keys.length !== 1 || keys[0] !== 'explicitConfirmation' || input.explicitConfirmation !== true) {
    throw new Error('Invalid sync request.');
  }
  const config = loadConfig(home);
  const lock = path.join(home, '.panel-sync.lock');
  try {
    fs.mkdirSync(lock);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EEXIST') {
      throw new Error('Sync is already in progress. Try again shortly.');
    }
    throw error;
  }
  try {
    const summary = syncAllTargets({ home, env, cwd });
    const targets: PanelSyncTargetSummary[] = summary.entries.map((entry) => {
      if (entry.result) {
        return {
          target: entry.target,
          path: entry.result.path,
          status: entry.result.written ? 'written' : 'unchanged',
          rules: entry.result.ruleIds.length,
          legacy: entry.result.legacyIds.length,
        };
      }
      return {
        target: entry.target,
        path: resolveTargetPath(home, entry.target, env, cwd, config),
        status: 'failed',
        rules: 0,
        legacy: 0,
        error: entry.error ?? 'Sync failed.',
      };
    });
    return {
      ok: summary.exitCode === 0,
      targets,
    };
  } finally {
    fs.rmdirSync(lock);
  }
}
