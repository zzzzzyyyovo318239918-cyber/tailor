import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { AGY_BLOCK_BUDGET_BYTES, BLOCK_BUDGET_BYTES, targetBudgetBytes } from '../dist/sync.js';

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-tri-host-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  const profileHome = path.join(root, 'profile-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = {
    ...process.env,
    TAILOR_HOME: home,
    USERPROFILE: userHome,
    HOME: userHome,
    TAILOR_PROFILE_HOME: profileHome,
  };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.AGY_CONFIG_DIR;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root, readStdin: options.readStdin });
  return { root, home, userHome, profileHome, env, run };
}

function saveProfile(t, zone, card, text) {
  const statusRes = t.run(['user-profile', 'status', '--profile-home', t.profileHome, '--json']);
  assert.equal(statusRes.exitCode, 0, statusRes.stderr);
  const status = JSON.parse(statusRes.stdout);
  const action = zone === 'user' ? 'user-save' : 'ai-save';
  const res = t.run(['user-profile', action, '--profile-home', t.profileHome, '--json'], {
    readStdin: () =>
      JSON.stringify({
        action,
        card,
        baseRevision: status.revisions[card][zone],
        explicitConfirmation: true,
        text,
      }),
  });
  assert.equal(res.exitCode, 0, res.stderr);
}

test('SourceAgent supports manual, dsh, codex, antigravity, and claude-code across add, candidate, correction, and doctor', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  for (const agent of ['dsh', 'codex', 'antigravity', 'claude-code']) {
    const missingQuote = t.run(['add', `Rule without quote for ${agent}`, '--source-agent', agent]);
    assert.equal(missingQuote.exitCode, 1, `non-manual agent ${agent} must require --source-quote`);
    assert.match(missingQuote.stderr, /--source-quote/);

    const added = t.run([
      'add',
      `Rule from ${agent}.`,
      '--category',
      'workflow',
      '--source-agent',
      agent,
      '--source-quote',
      `User quote in ${agent}`,
    ]);
    assert.equal(added.exitCode, 0, added.stderr);

    const cand = t.run([
      'candidate',
      `Candidate from ${agent}.`,
      '--category',
      'output',
      '--agent',
      agent,
      '--quote',
      `Candidate quote in ${agent}`,
    ]);
    assert.equal(cand.exitCode, 0, cand.stderr);
  }

  const list = JSON.parse(t.run(['list', '--json']).stdout);
  assert.deepEqual(
    list.map((r) => [r.source.agent, r.source.kind]),
    [
      ['dsh', 'correction'],
      ['codex', 'correction'],
      ['antigravity', 'correction'],
      ['claude-code', 'correction'],
    ],
  );

  for (const agent of ['manual', 'dsh', 'codex', 'antigravity', 'claude-code']) {
    const corr = t.run(['correction', `Observed in ${agent}`, '--rule', 'r-0001', '--agent', agent, '--json']);
    assert.equal(corr.exitCode, 0, corr.stderr);
    assert.equal(JSON.parse(corr.stdout).agent, agent);
  }

  const badAgent = t.run(['add', 'Bad agent.', '--source-agent', 'unknown-host', '--source-quote', 'hi']);
  assert.equal(badAgent.exitCode, 1);

  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);
  const doctor = JSON.parse(t.run(['doctor', '--json']).stdout);
  assert.equal(doctor.ok, true, JSON.stringify(doctor.findings));
});

test('antigravity target syncs GEMINI.md with rules, user/AI profile blocks, env/config overrides, legacy skip, and unpaired marker guard', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);

  const agyFile = path.join(t.userHome, '.gemini', 'config', 'GEMINI.md');
  fs.mkdirSync(path.dirname(agyFile), { recursive: true });
  const handwritten = '# Existing Antigravity Instructions\n\nKeep byte-for-byte.\n';
  fs.writeFileSync(agyFile, handwritten, 'utf8');

  assert.equal(t.run(['import', agyFile]).exitCode, 0); // l-0001 (should be skipped on antigravity)
  assert.equal(t.run(['add', 'Lead with conclusion.', '--category', 'communication']).exitCode, 0);
  saveProfile(t, 'user', 'background', 'Uses Windows and TypeScript.');
  saveProfile(t, 'ai', 'collaboration', 'Prefers small verifiable steps.');

  const dry = t.run([
    'sync',
    '--target',
    'antigravity',
    '--with-profile',
    '--with-ai-profile',
    '--profile-home',
    t.profileHome,
    '--dry-run',
  ]);
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.match(dry.stdout, /Target: antigravity -> /);
  assert.match(dry.stdout, /Skipped legacy source-equals-target: l-0001/);
  assert.equal(fs.readFileSync(agyFile, 'utf8'), handwritten);

  const synced = t.run([
    'sync',
    '--target',
    'antigravity',
    '--with-profile',
    '--with-ai-profile',
    '--profile-home',
    t.profileHome,
  ]);
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.equal(fs.readFileSync(`${agyFile}.tailor.bak`, 'utf8'), handwritten);
  const content = fs.readFileSync(agyFile, 'utf8');
  assert.ok(content.startsWith(handwritten));
  assert.ok(content.includes('- (r-0001) Lead with conclusion.'));
  assert.ok(content.includes('<!-- tailor-profile:begin'));
  assert.ok(content.includes('Uses Windows and TypeScript.'));
  assert.ok(content.includes('<!-- tailor-profile-ai:begin'));
  assert.ok(content.includes('Prefers small verifiable steps.'));
  assert.ok(!content.includes('## Imported legacy: l-0001'));

  // Idempotent + --check passes
  const check = t.run([
    'sync',
    '--target',
    'antigravity',
    '--with-profile',
    '--with-ai-profile',
    '--profile-home',
    t.profileHome,
    '--check',
  ]);
  assert.equal(check.exitCode, 0, check.stdout + check.stderr);

  // Remove both profile blocks cleanly
  const removed = t.run(['sync', '--target', 'antigravity', '--remove-profile', '--remove-ai-profile']);
  assert.equal(removed.exitCode, 0, removed.stderr);
  const afterRemove = fs.readFileSync(agyFile, 'utf8');
  assert.ok(afterRemove.includes('- (r-0001) Lead with conclusion.'));
  assert.ok(!afterRemove.includes('tailor-profile:begin'));
  assert.ok(!afterRemove.includes('tailor-profile-ai:begin'));

  // AGY_CONFIG_DIR env override
  const customAgyDir = path.join(t.root, 'custom-agy');
  const envSync = t.run(['sync', '--target', 'antigravity'], { env: { ...t.env, AGY_CONFIG_DIR: customAgyDir } });
  assert.equal(envSync.exitCode, 0, envSync.stderr);
  assert.ok(fs.existsSync(path.join(customAgyDir, 'GEMINI.md')));

  // config.json global_path override
  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const overridePath = path.join(t.root, 'override-agy', 'CUSTOM_GEMINI.md');
  cfg.targets.antigravity = { global_path: overridePath };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  assert.equal(t.run(['sync', '--target', 'antigravity']).exitCode, 0);
  assert.ok(fs.existsSync(overridePath));

  // Unpaired markers refused without modifying file
  const broken = '# Broken\n<!-- tailor:end -->\n';
  fs.writeFileSync(overridePath, broken, 'utf8');
  const refused = t.run(['sync', '--target', 'antigravity']);
  assert.equal(refused.exitCode, 1);
  assert.match(refused.stderr, /Unpaired Tailor managed-block markers/);
  assert.equal(fs.readFileSync(overridePath, 'utf8'), broken);

  // Project sync uses <project>/AGENTS.md
  const projDir = path.join(t.root, 'my-proj');
  fs.mkdirSync(projDir, { recursive: true });
  const projSync = t.run(['sync', '--target', 'antigravity', '--project', projDir]);
  assert.equal(projSync.exitCode, 0, projSync.stderr);
  assert.ok(fs.existsSync(path.join(projDir, 'AGENTS.md')));
});

test('Antigravity enforces 24,000-byte budget in doctor (>=75% warn, >100% error) and prune (>=80% warn)', () => {
  assert.equal(AGY_BLOCK_BUDGET_BYTES, 24000);
  assert.equal(targetBudgetBytes('antigravity'), 24000);
  assert.equal(targetBudgetBytes('dsh'), BLOCK_BUDGET_BYTES);
  assert.equal(targetBudgetBytes('codex'), BLOCK_BUDGET_BYTES);

  // Case 1: ~20,000 bytes -> warns on antigravity (>=18,000 in doctor, >=19,200 in prune), clean on dsh
  const warnEnv = makeFixture();
  assert.equal(warnEnv.run(['init']).exitCode, 0);
  const warnLegacy = path.join(warnEnv.root, 'warn-legacy.md');
  fs.writeFileSync(warnLegacy, 'w'.repeat(19800), 'utf8');
  assert.equal(warnEnv.run(['import', warnLegacy]).exitCode, 0);
  assert.equal(warnEnv.run(['sync', '--target', 'dsh']).exitCode, 0);
  assert.equal(warnEnv.run(['sync', '--target', 'antigravity']).exitCode, 0);

  const docAgyWarn = JSON.parse(warnEnv.run(['doctor', '--target', 'antigravity', '--json']).stdout);
  assert.equal(docAgyWarn.ok, true);
  assert.equal(docAgyWarn.targets[0].budget_bytes, 24000);
  assert.ok(docAgyWarn.findings.some((f) => f.severity === 'warning' && f.code === 'block_size_warning'));

  const docDshClean = JSON.parse(warnEnv.run(['doctor', '--target', 'dsh', '--json']).stdout);
  assert.equal(docDshClean.ok, true);
  assert.equal(docDshClean.counts.warnings, 0);

  const pruneWarn = JSON.parse(warnEnv.run(['prune', '--json']).stdout);
  const agyBudgetItem = pruneWarn.budget.items.find((i) => i.kind === 'antigravity_global_block');
  assert.ok(agyBudgetItem, 'prune must warn on antigravity_global_block >= 80% of 24000');
  assert.equal(agyBudgetItem.threshold, 19200);
  assert.ok(!pruneWarn.budget.items.some((i) => i.kind === 'dsh_global_block'));

  // Case 2: ~25,000 bytes -> error on antigravity (>24,000), still clean on dsh
  const errEnv = makeFixture();
  assert.equal(errEnv.run(['init']).exitCode, 0);
  const errLegacy = path.join(errEnv.root, 'err-legacy.md');
  fs.writeFileSync(errLegacy, 'e'.repeat(24500), 'utf8');
  assert.equal(errEnv.run(['import', errLegacy]).exitCode, 0);
  assert.equal(errEnv.run(['sync', '--target', 'antigravity']).exitCode, 0);
  const docAgyErrRes = errEnv.run(['doctor', '--target', 'antigravity', '--json']);
  assert.equal(docAgyErrRes.exitCode, 1);
  const docAgyErr = JSON.parse(docAgyErrRes.stdout);
  assert.equal(docAgyErr.ok, false);
  assert.ok(docAgyErr.findings.some((f) => f.severity === 'error' && f.code === 'block_size_exceeded'));
});

test('sync --all syncs primary hosts idempotently, respects config.sync_targets, and supports --set-profile-sync', () => {
  const t = makeFixture();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Verify before reporting done.', '--category', 'workflow']).exitCode, 0);
  saveProfile(t, 'user', 'cognition', 'Prefers concise summaries.');
  saveProfile(t, 'ai', 'background', 'Works in Windows PowerShell.');

  // Mutual exclusion between --all and --target
  const conflict = t.run(['sync', '--all', '--target', 'dsh']);
  assert.equal(conflict.exitCode, 1);
  assert.match(conflict.stderr, /--all.*--target|mutually exclusive/i);

  // Persist profile sync setting
  const badSetting = t.run(['sync', '--set-profile-sync', 'invalid']);
  assert.equal(badSetting.exitCode, 1);

  const setBoth = t.run(['sync', '--set-profile-sync', 'user,ai']);
  assert.equal(setBoth.exitCode, 0, setBoth.stderr);
  const cfg = JSON.parse(fs.readFileSync(path.join(t.home, 'config.json'), 'utf8'));
  assert.deepEqual(cfg.profile_sync, { user: true, ai: true });

  // --all dry-run writes nothing
  const dryAll = t.run(['sync', '--all', '--profile-home', t.profileHome, '--dry-run']);
  assert.equal(dryAll.exitCode, 0, dryAll.stderr);
  assert.equal(fs.existsSync(path.join(t.userHome, '.dsh', 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(t.userHome, '.codex', 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(t.userHome, '.gemini', 'config', 'GEMINI.md')), false);

  // --all writes dsh, codex, antigravity with all 3 blocks (Rules + User + AI)
  const syncAll = t.run(['sync', '--all', '--profile-home', t.profileHome]);
  assert.equal(syncAll.exitCode, 0, syncAll.stderr);
  const files = [
    path.join(t.userHome, '.dsh', 'AGENTS.md'),
    path.join(t.userHome, '.codex', 'AGENTS.md'),
    path.join(t.userHome, '.gemini', 'config', 'GEMINI.md'),
  ];
  for (const file of files) {
    assert.ok(fs.existsSync(file), `expected ${file} to be created`);
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(content.includes('- (r-0001) Verify before reporting done.'));
    assert.ok(content.includes('Prefers concise summaries.'));
    assert.ok(content.includes('Works in Windows PowerShell.'));
  }

  // --all --check passes when up to date
  assert.equal(t.run(['sync', '--all', '--profile-home', t.profileHome, '--check']).exitCode, 0);

  // --all is idempotent
  const secondAll = t.run(['sync', '--all', '--profile-home', t.profileHome]);
  assert.equal(secondAll.exitCode, 0, secondAll.stderr);
  assert.match(secondAll.stdout, /Up to date/i);

  // --set-profile-sync none turns both off
  const setNone = t.run(['sync', '--set-profile-sync', 'none']);
  assert.equal(setNone.exitCode, 0, setNone.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(t.home, 'config.json'), 'utf8')).profile_sync, {
    user: false,
    ai: false,
  });

  // Custom sync_targets in config.json
  const customCfg = JSON.parse(fs.readFileSync(path.join(t.home, 'config.json'), 'utf8'));
  customCfg.sync_targets = ['dsh', 'claude-code'];
  fs.writeFileSync(path.join(t.home, 'config.json'), `${JSON.stringify(customCfg, null, 2)}\n`, 'utf8');
  const customAll = t.run(['sync', '--all']);
  assert.equal(customAll.exitCode, 0, customAll.stderr);
  assert.ok(fs.existsSync(path.join(t.userHome, '.claude', 'CLAUDE.md')));

  // Project sync with --all writes project AGENTS.md and CLAUDE.md (since claude-code is in sync_targets)
  const projDir = path.join(t.root, 'proj-all');
  fs.mkdirSync(projDir, { recursive: true });
  const projAll = t.run(['sync', '--all', '--project', projDir]);
  assert.equal(projAll.exitCode, 0, projAll.stderr);
  assert.ok(fs.existsSync(path.join(projDir, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(projDir, 'CLAUDE.md')));

  // Reserved managed-block marker inside a rule is rejected before writing any host file
  assert.equal(
    t.run(['add', 'Line one\n<!-- tailor:end -->\nLine two', '--category', 'output']).exitCode,
    0,
  );
  const badMarkerSync = t.run(['sync', '--target', 'dsh']);
  assert.equal(badMarkerSync.exitCode, 1);
  assert.match(badMarkerSync.stderr, /reserved Tailor managed-block marker/);
});
