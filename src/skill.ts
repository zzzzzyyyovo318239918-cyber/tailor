import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homeDir } from './store.js';

export const SKILL_NAME = 'tailor';
export const SKILL_FILES = ['SKILL.md', 'PROFILE.md'] as const;

export interface InstallSkillOptions {
  env: NodeJS.ProcessEnv;
  cwd: string;
  force?: boolean;
  /** Test override; defaults to the bundled skills/tailor directory. */
  sourceDir?: string;
}

export interface InstallSkillResult {
  target: string;
  source: string;
  replaced: boolean;
  files: string[];
}

export function bundledSkillDir(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills', SKILL_NAME);
}

export function resolveAgentsHome(env: NodeJS.ProcessEnv, cwd: string): string {
  const override = env.DSH_AGENTS_HOME?.trim();
  if (override) return path.resolve(cwd, override);
  return path.join(homeDir(env), '.agents');
}

export function installSkill(options: InstallSkillOptions): InstallSkillResult {
  const sourceDir = options.sourceDir
    ? path.resolve(options.cwd, options.sourceDir)
    : bundledSkillDir();
  if (!fs.existsSync(path.join(sourceDir, 'SKILL.md'))) {
    throw new Error(
      `Bundled Tailor skill was not found at ${sourceDir}. Build or reinstall the package, then retry.`,
    );
  }
  const filesToInstall = SKILL_FILES.filter((file) => fs.existsSync(path.join(sourceDir, file)));
  if (!filesToInstall.includes('SKILL.md')) {
    throw new Error(
      `Bundled Tailor skill was not found at ${sourceDir}. Build or reinstall the package, then retry.`,
    );
  }
  const target = path.join(resolveAgentsHome(options.env, options.cwd), 'skills', SKILL_NAME);
  const existed = fs.lstatSync(target, { throwIfNoEntry: false }) !== undefined;
  if (existed && options.force !== true) {
    throw new Error(
      `Tailor skill is already installed at ${target}. Use "tailor install-skill --force" to replace it.`,
    );
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (existed) fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  for (const file of filesToInstall) {
    fs.copyFileSync(path.join(sourceDir, file), path.join(target, file));
  }
  if (!fs.existsSync(path.join(target, 'SKILL.md'))) {
    throw new Error(`Failed to install the Tailor skill at ${target}: SKILL.md is missing after copying.`);
  }
  return { target, source: sourceDir, replaced: existed, files: [...filesToInstall] };
}
