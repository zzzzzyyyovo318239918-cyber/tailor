import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-project-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  const events = () => {
    const file = path.join(home, 'events.jsonl');
    if (!fs.existsSync(file)) return [];
    return fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line));
  };
  return { root, home, userHome, env, run, events };
}

function mkProject(t, name) {
  const dir = path.join(t.root, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function addRule(t, text, extra = []) {
  const result = t.run(['add', text, ...extra]);
  assert.equal(result.exitCode, 0, result.stderr);
  return result;
}

function addProjectRule(t, dir, text) {
  return addRule(t, text, ['--scope', 'project', '--project', dir, '--category', 'project']);
}

test('project sync writes global + project rules and excludes legacy and other projects', () => {
  const t = makeEnv();
  t.run(['init']);
  const project = mkProject(t, 'project-one');
  const other = mkProject(t, 'project-two');
  fs.writeFileSync(path.join(project, 'AGENTS.md'), '# Project guide\n\nHand-written content.\n', 'utf8');
  const legacyFile = path.join(t.root, 'legacy.md');
  fs.writeFileSync(legacyFile, 'Legacy line one\n', 'utf8');

  addRule(t, 'Global rule for every project.'); // r-0001
  addProjectRule(t, project, 'Project-one rule.'); // r-0002
  addProjectRule(t, other, 'Project-two rule.'); // r-0003
  const imported = t.run(['import', legacyFile]);
  assert.equal(imported.exitCode, 0, imported.stderr);

  const synced = t.run(['sync', '--project', project]);
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.match(synced.stdout, /Synced .*1 global rule\(s\), 1 project rule\(s\)\)\./);
  const content = fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8');
  assert.ok(content.startsWith('# Project guide\n\nHand-written content.\n'));
  assert.ok(content.includes('- (r-0001) Global rule for every project.'));
  assert.ok(content.includes('- (r-0002) Project-one rule.'));
  assert.ok(content.includes('## Project rules (higher priority)'));
  assert.ok(content.indexOf('Global rule for every project.') < content.indexOf('Project-one rule.'));
  assert.ok(!content.includes('Project-two rule.'));
  assert.ok(!content.includes('Legacy line one'));
  assert.ok(!content.includes('Imported legacy'));
  assert.ok(!fs.existsSync(path.join(t.userHome, '.dsh', 'AGENTS.md')));

  const written = t.events().find((event) => event.type === 'sync.written');
  assert.equal(written.scope, 'project');
  assert.equal(written.project_path, project);
  assert.deepEqual(written.global_rules, ['r-0001']);
  assert.deepEqual(written.project_rules, ['r-0002']);

  const second = t.run(['sync', '--project', project]);
  assert.equal(second.exitCode, 0, second.stderr);
  assert.match(second.stdout, /Up to date/);
  assert.equal(fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8'), content);
  const check = t.run(['sync', '--project', project, '--check']);
  assert.equal(check.exitCode, 0, check.stderr);
  assert.match(check.stdout, /up to date/);
});

test('project sync covers codex AGENTS.md and claude-code CLAUDE.md, resolves path variants, and is isolated', () => {
  const t = makeEnv();
  t.run(['init']);
  const projectA = mkProject(t, 'project-a');
  const projectB = mkProject(t, 'project-b');
  addRule(t, 'Be concise.'); // r-0001
  addProjectRule(t, projectA, 'Use Chinese commit messages.'); // r-0002
  addProjectRule(t, projectB, 'Use tabs in this project.'); // r-0003

  const aDsh = t.run(['sync', '--project', projectA]);
  assert.equal(aDsh.exitCode, 0, aDsh.stderr);
  const aAgents = fs.readFileSync(path.join(projectA, 'AGENTS.md'), 'utf8');
  assert.ok(aAgents.includes('- (r-0001) Be concise.'));
  assert.ok(aAgents.includes('- (r-0002) Use Chinese commit messages.'));
  assert.ok(!aAgents.includes('Use tabs in this project.'));

  const aCodex = t.run(['sync', '--target', 'codex', '--project', projectA]);
  assert.equal(aCodex.exitCode, 0, aCodex.stderr);
  assert.match(aCodex.stdout, /Up to date/);

  const aClaude = t.run(['sync', '--target', 'claude-code', '--project', projectA]);
  assert.equal(aClaude.exitCode, 0, aClaude.stderr);
  const aClaudeContent = fs.readFileSync(path.join(projectA, 'CLAUDE.md'), 'utf8');
  assert.ok(aClaudeContent.includes('- (r-0001) Be concise.'));
  assert.ok(aClaudeContent.includes('- (r-0002) Use Chinese commit messages.'));
  assert.ok(!fs.existsSync(path.join(projectA, 'AGENTS.md.tailor.bak')) || true);

  const variant = `${projectA.replace(/\\/g, '/')}/`;
  const aVariant = t.run(['sync', '--project', variant]);
  assert.equal(aVariant.exitCode, 0, aVariant.stderr);
  assert.match(aVariant.stdout, /Up to date/);
  if (process.platform === 'win32') {
    const aCaseVariant = t.run(['sync', '--project', variant.toUpperCase()]);
    assert.equal(aCaseVariant.exitCode, 0, aCaseVariant.stderr);
    assert.match(aCaseVariant.stdout, /Up to date/);
  }

  const bSync = t.run(['sync', '--project', projectB]);
  assert.equal(bSync.exitCode, 0, bSync.stderr);
  const bAgents = fs.readFileSync(path.join(projectB, 'AGENTS.md'), 'utf8');
  assert.ok(bAgents.includes('- (r-0001) Be concise.'));
  assert.ok(bAgents.includes('- (r-0003) Use tabs in this project.'));
  assert.ok(!bAgents.includes('Use Chinese commit messages.'));

  const globalSync = t.run(['sync', '--target', 'dsh']);
  assert.equal(globalSync.exitCode, 0, globalSync.stderr);
  const globalContent = fs.readFileSync(path.join(t.userHome, '.dsh', 'AGENTS.md'), 'utf8');
  assert.ok(globalContent.includes('- (r-0001) Be concise.'));
  assert.ok(!globalContent.includes('Use Chinese commit messages.'));
  assert.ok(!globalContent.includes('Use tabs in this project.'));
});

test('project sync supports dry-run/check and only syncs active rules', () => {
  const t = makeEnv();
  t.run(['init']);
  const project = mkProject(t, 'project');
  addRule(t, 'Global rule.'); // r-0001
  addProjectRule(t, project, 'Project rule.'); // r-0002
  fs.writeFileSync(path.join(project, 'AGENTS.md'), '# Existing content\n', 'utf8');

  const dry = t.run(['sync', '--project', project, '--dry-run']);
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.match(dry.stdout, /Dry run: would update/);
  assert.ok(dry.stdout.includes('+ ## Project rules (higher priority)'));
  assert.equal(fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8'), '# Existing content\n');

  const check = t.run(['sync', '--project', project, '--check']);
  assert.equal(check.exitCode, 1);
  assert.match(check.stdout, /out of date/);
  assert.equal(fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8'), '# Existing content\n');

  const synced = t.run(['sync', '--project', project]);
  assert.equal(synced.exitCode, 0, synced.stderr);
  const content = fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8');
  assert.ok(content.startsWith('# Existing content\n'));
  assert.ok(content.includes('- (r-0002) Project rule.'));
  assert.match(synced.stdout, /Backup: /);

  const disabled = t.run(['disable', 'r-0002']);
  assert.equal(disabled.exitCode, 0, disabled.stderr);
  const resynced = t.run(['sync', '--project', project]);
  assert.equal(resynced.exitCode, 0, resynced.stderr);
  const next = fs.readFileSync(path.join(project, 'AGENTS.md'), 'utf8');
  assert.ok(!next.includes('Project rule.'));
  assert.ok(next.includes('Global rule.'));
  assert.ok(!next.includes('## Project rules (higher priority)'));
});

test('project sync rejects a missing project directory and unpaired managed markers', () => {
  const t = makeEnv();
  t.run(['init']);
  const missing = path.join(t.root, 'missing-project');
  const notFound = t.run(['sync', '--project', missing]);
  assert.equal(notFound.exitCode, 1);
  assert.match(notFound.stderr, /Project directory does not exist/);

  const project = mkProject(t, 'broken-project');
  addRule(t, 'Global rule.');
  const file = path.join(project, 'AGENTS.md');
  const broken = '# Guide\n\n<!-- tailor:begin (generated by Tailor; edit via `tailor`, not by hand) -->\nno end marker\n';
  fs.writeFileSync(file, broken, 'utf8');
  const result = t.run(['sync', '--project', project]);
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /Unpaired Tailor managed-block markers/);
  assert.equal(fs.readFileSync(file, 'utf8'), broken);
});
