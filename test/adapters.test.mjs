import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-adapters-test-'));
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

test('codex global fixture: default path, dry-run diff, legacy skip, backup, idempotency, check', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  const codexFile = path.join(t.userHome, '.codex', 'AGENTS.md');
  fs.mkdirSync(path.dirname(codexFile), { recursive: true });
  const handwritten = '# Existing Codex Instructions\n\n- Keep my personal Codex note.\n';
  fs.writeFileSync(codexFile, handwritten, 'utf8');

  assert.equal(t.run(['import', codexFile]).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0);
  assert.equal(t.run(['candidate', 'Do not sync me.', '--quote', 'draft rule']).exitCode, 0);

  const dry = t.run(['sync', '--target', 'codex', '--dry-run']);
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.match(dry.stdout, /Dry run: would update/);
  assert.match(dry.stdout, /Target: codex -> /);
  assert.match(dry.stdout, /Skipped legacy source-equals-target: l-0001/);
  assert.ok(dry.stdout.includes('--- '));
  assert.ok(dry.stdout.includes('+++ '));
  assert.ok(dry.stdout.includes('+ <!-- tailor:begin'));
  assert.ok(dry.stdout.includes('+ - (r-0001) Lead with the conclusion.'));
  assert.ok(!dry.stdout.includes('Do not sync me.'));
  assert.ok(!dry.stdout.includes('## Imported legacy: l-0001'));
  assert.equal(fs.readFileSync(codexFile, 'utf8'), handwritten);
  assert.ok(!fs.existsSync(`${codexFile}.tailor.bak`));

  const checkBefore = t.run(['sync', '--target', 'codex', '--check']);
  assert.equal(checkBefore.exitCode, 1);
  assert.match(checkBefore.stdout, /out of date/);
  assert.equal(fs.readFileSync(codexFile, 'utf8'), handwritten);

  const synced = t.run(['sync', '--target', 'codex']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.match(synced.stdout, /Synced .*1 rule\(s\), 0 legacy pack\(s\)\)\./);
  assert.match(synced.stdout, /Backup: /);
  assert.equal(fs.readFileSync(`${codexFile}.tailor.bak`, 'utf8'), handwritten);

  const after = fs.readFileSync(codexFile, 'utf8');
  assert.ok(after.startsWith(handwritten));
  assert.ok(after.includes('- (r-0001) Lead with the conclusion.'));
  assert.ok(!after.includes('## Imported legacy: l-0001'));
  assert.ok(!after.includes('Do not sync me.'));

  const second = t.run(['sync', '--target', 'codex']);
  assert.equal(second.exitCode, 0, second.stderr);
  assert.match(second.stdout, /Up to date/);
  assert.equal(fs.readFileSync(codexFile, 'utf8'), after);

  const checkAfter = t.run(['sync', '--target', 'codex', '--check']);
  assert.equal(checkAfter.exitCode, 0, checkAfter.stderr);
  assert.match(checkAfter.stdout, /up to date/);
});

test('claude-code global fixture: default path, includes codex legacy, skips own legacy, env override', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  const codexFile = path.join(t.userHome, '.codex', 'AGENTS.md');
  fs.mkdirSync(path.dirname(codexFile), { recursive: true });
  fs.writeFileSync(codexFile, '# Codex Legacy\n\n- Always check git status.\n', 'utf8');
  assert.equal(t.run(['import', codexFile]).exitCode, 0);
  assert.equal(t.run(['add', 'Prefer concise answers.', '--category', 'output']).exitCode, 0);

  const claudeFile = path.join(t.userHome, '.claude', 'CLAUDE.md');
  fs.mkdirSync(path.dirname(claudeFile), { recursive: true });
  const handwritten = '# Existing Claude Code Notes\n\nKeep byte-for-byte.\n';
  fs.writeFileSync(claudeFile, handwritten, 'utf8');

  const dry = t.run(['sync', '--target', 'claude-code', '--dry-run']);
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.match(dry.stdout, /Dry run: would update/);
  assert.match(dry.stdout, /Target: claude-code -> /);
  assert.ok(dry.stdout.includes('+ ## Imported legacy: l-0001'));
  assert.ok(dry.stdout.includes('+ - Always check git status.'));
  assert.ok(dry.stdout.includes('+ - (r-0001) Prefer concise answers.'));
  assert.ok(!dry.stdout.includes('Skipped legacy'));
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), handwritten);

  const synced = t.run(['sync', '--target', 'claude-code']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.match(synced.stdout, /Synced .*1 rule\(s\), 1 legacy pack\(s\)\)\./);
  assert.equal(fs.readFileSync(`${claudeFile}.tailor.bak`, 'utf8'), handwritten);
  const content = fs.readFileSync(claudeFile, 'utf8');
  assert.ok(content.startsWith(handwritten));
  assert.ok(content.includes('## Imported legacy: l-0001'));
  assert.ok(content.includes('- Always check git status.'));
  assert.ok(content.includes('- (r-0001) Prefer concise answers.'));

  const idempotent = t.run(['sync', '--target', 'claude-code']);
  assert.equal(idempotent.exitCode, 0, idempotent.stderr);
  assert.match(idempotent.stdout, /Up to date/);
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), content);

  const checkClean = t.run(['sync', '--target', 'claude-code', '--check']);
  assert.equal(checkClean.exitCode, 0, checkClean.stderr);

  const customClaudeDir = path.join(t.root, 'custom-claude');
  const customClaudeFile = path.join(customClaudeDir, 'CLAUDE.md');
  fs.mkdirSync(customClaudeDir, { recursive: true });
  fs.writeFileSync(customClaudeFile, '# Custom Claude\n', 'utf8');
  assert.equal(t.run(['import', customClaudeFile]).exitCode, 0); // l-0002
  const customEnv = { ...t.env, CLAUDE_CONFIG_DIR: customClaudeDir };
  const customSync = t.run(['sync', '--target', 'claude-code'], { env: customEnv });
  assert.equal(customSync.exitCode, 0, customSync.stderr);
  assert.match(customSync.stdout, /Skipped legacy source-equals-target: l-0002/);
  const customContent = fs.readFileSync(customClaudeFile, 'utf8');
  assert.ok(customContent.startsWith('# Custom Claude\n'));
  assert.ok(customContent.includes('## Imported legacy: l-0001'));
  assert.ok(!customContent.includes('## Imported legacy: l-0002'));
});

test('CODEX_HOME env override and config global_path override resolve cleanly', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Run tests after edits.']).exitCode, 0);

  const customCodexDir = path.join(t.root, 'custom-codex');
  const customEnv = { ...t.env, CODEX_HOME: customCodexDir };
  const dry = t.run(['sync', '--target', 'codex', '--dry-run'], { env: customEnv });
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.ok(dry.stdout.includes(path.join(customCodexDir, 'AGENTS.md')));
  assert.ok(!fs.existsSync(path.join(customCodexDir, 'AGENTS.md')));

  const synced = t.run(['sync', '--target', 'codex'], { env: customEnv });
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.ok(fs.existsSync(path.join(customCodexDir, 'AGENTS.md')));
  assert.ok(!fs.existsSync(path.join(t.userHome, '.codex', 'AGENTS.md')));

  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const overridePath = path.join(t.root, 'override-claude', 'CUSTOM_CLAUDE.md');
  cfg.targets['claude-code'] = { global_path: overridePath };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  const overrideSync = t.run(['sync', '--target', 'claude-code']);
  assert.equal(overrideSync.exitCode, 0, overrideSync.stderr);
  assert.ok(fs.existsSync(overridePath));
  assert.ok(fs.readFileSync(overridePath, 'utf8').includes('Run tests after edits.'));
});

test('codex and claude-code project fixtures preserve handwritten content and isolate legacy/projects', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  const project = path.join(t.root, 'app-repo');
  const other = path.join(t.root, 'other-repo');
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(other, { recursive: true });

  const legacyFile = path.join(t.root, 'old-global.md');
  fs.writeFileSync(legacyFile, '# Old Global\n- Legacy only.\n', 'utf8');
  assert.equal(t.run(['import', legacyFile]).exitCode, 0);

  assert.equal(t.run(['add', 'Global rule.', '--category', 'workflow']).exitCode, 0);
  assert.equal(
    t.run(['add', 'Repo rule.', '--scope', 'project', '--project', project, '--category', 'project']).exitCode,
    0,
  );
  assert.equal(
    t.run(['add', 'Other repo rule.', '--scope', 'project', '--project', other, '--category', 'project']).exitCode,
    0,
  );

  const agentsFile = path.join(project, 'AGENTS.md');
  const claudeFile = path.join(project, 'CLAUDE.md');
  const agentsNote = '# Codex Project Header\n\nKeep untouched.\n';
  const claudeNote = '# Claude Project Header\n\nKeep untouched too.\n';
  fs.writeFileSync(agentsFile, agentsNote, 'utf8');
  fs.writeFileSync(claudeFile, claudeNote, 'utf8');

  for (const [target, file, header] of [
    ['codex', agentsFile, agentsNote],
    ['claude-code', claudeFile, claudeNote],
  ]) {
    const dry = t.run(['sync', '--target', target, '--project', project, '--dry-run']);
    assert.equal(dry.exitCode, 0, dry.stderr);
    assert.ok(dry.stdout.includes('+ ## Project rules (higher priority)'));
    assert.equal(fs.readFileSync(file, 'utf8'), header);

    const checkFail = t.run(['sync', '--target', target, '--project', project, '--check']);
    assert.equal(checkFail.exitCode, 1);

    const synced = t.run(['sync', '--target', target, '--project', project]);
    assert.equal(synced.exitCode, 0, synced.stderr);
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.startsWith(header));
    assert.ok(content.includes('- (r-0001) Global rule.'));
    assert.ok(content.includes('- (r-0002) Repo rule.'));
    assert.ok(content.includes('## Project rules (higher priority)'));
    assert.ok(!content.includes('Other repo rule.'));
    assert.ok(!content.includes('Legacy only.'));
    assert.equal(fs.readFileSync(`${file}.tailor.bak`, 'utf8'), header);

    const checkOk = t.run(['sync', '--target', target, '--project', project, '--check']);
    assert.equal(checkOk.exitCode, 0, checkOk.stderr);

    const second = t.run(['sync', '--target', target, '--project', project]);
    assert.equal(second.exitCode, 0, second.stderr);
    assert.match(second.stdout, /Up to date/);
  }
});

test('codex and claude-code refuse unpaired markers without modifying files', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Safe rule.']).exitCode, 0);

  const codexFile = path.join(t.userHome, '.codex', 'AGENTS.md');
  const claudeFile = path.join(t.userHome, '.claude', 'CLAUDE.md');
  const broken = '# Header\n<!-- tailor:end -->\n';
  for (const [target, file] of [
    ['codex', codexFile],
    ['claude-code', claudeFile],
  ]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, broken, 'utf8');
    const result = t.run(['sync', '--target', target]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /Unpaired Tailor managed-block markers/);
    assert.equal(fs.readFileSync(file, 'utf8'), broken);
    assert.ok(!fs.existsSync(`${file}.tailor.bak`));
  }
});
