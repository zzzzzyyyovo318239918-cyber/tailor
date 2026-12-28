import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { serializeDocument } from '../dist/frontmatter.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-doctor-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  delete env.TAILOR_PROFILE_HOME;
  const profileHome = path.join(root, 'tailor-profile-home');
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root, readStdin: options.readStdin });
  return { root, home, userHome, profileHome, env, run };
}

test('doctor passes with exit 0 on clean synced data and does not modify files', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);

  const dshFile = path.join(t.userHome, '.dsh', 'AGENTS.md');
  const beforeTarget = fs.readFileSync(dshFile, 'utf8');
  const beforeEvents = fs.readFileSync(path.join(t.home, 'events.jsonl'), 'utf8');

  const res = t.run(['doctor']);
  assert.equal(res.exitCode, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /Doctor passed: no errors or warnings\./);
  assert.equal(fs.readFileSync(dshFile, 'utf8'), beforeTarget);
  assert.equal(fs.readFileSync(path.join(t.home, 'events.jsonl'), 'utf8'), beforeEvents);

  const jsonRes = t.run(['doctor', '--json']);
  assert.equal(jsonRes.exitCode, 0);
  const report = JSON.parse(jsonRes.stdout);
  assert.equal(report.ok, true);
  assert.equal(report.counts.rules, 1);
  assert.equal(report.counts.errors, 0);
  assert.equal(report.counts.warnings, 0);
  assert.equal(report.targets[0].status, 'ok');
});

test('doctor reports uninitialized home with exit 1', () => {
  const t = makeEnv();
  const res = t.run(['doctor', '--json']);
  assert.equal(res.exitCode, 1);
  const report = JSON.parse(res.stdout);
  assert.equal(report.ok, false);
  assert.ok(report.findings.some((f) => f.code === 'not_initialized'));
});

test('doctor reports corrupt files, duplicate IDs, missing fields, invalid enums, and corrupt events', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'First valid rule.']).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);

  // Corrupt JSON frontmatter
  fs.writeFileSync(path.join(t.home, 'rules', 'r-0002.md'), '---\nid: not-json\n---\nBroken\n', 'utf8');

  // Duplicate ID (meta.id collides with r-0001) + invalid enum + missing field
  const badMeta = {
    id: 'r-0001',
    scope: 'everywhere',
    project_path: null,
    category: 'nonsense',
    state: 'unknown',
    created: '2026-12-20T00:00:00+08:00',
    updated: '',
    tags: 'not-array',
    source: { kind: 'manual', agent: 'manual', quote: null, session: null, project: null, at: '2026-12-20T00:00:00+08:00' },
  };
  fs.writeFileSync(path.join(t.home, 'rules', 'r-0003.md'), serializeDocument(badMeta, 'Bad rule.\n'), 'utf8');

  // Corrupt legacy sha256
  const badLegacy = {
    id: 'l-0001',
    kind: 'legacy',
    source_path: '/tmp/old.md',
    sha256: 'not-a-sha',
    scope: 'global',
    project_path: null,
    imported_at: '2026-12-20T00:00:00+08:00',
  };
  fs.writeFileSync(path.join(t.home, 'legacy', 'l-0001.md'), serializeDocument(badLegacy, 'Legacy\n'), 'utf8');

  // Corrupt event line
  fs.appendFileSync(path.join(t.home, 'events.jsonl'), '{not valid json\n{"missing":"type"}\n', 'utf8');

  const res = t.run(['doctor', '--json']);
  assert.equal(res.exitCode, 1);
  const report = JSON.parse(res.stdout);
  const codes = new Set(report.findings.map((f) => f.code));
  assert.ok(codes.has('corrupt_file'));
  assert.ok(codes.has('duplicate_id'));
  assert.ok(codes.has('invalid_enum'));
  assert.ok(codes.has('missing_field'));
  assert.ok(codes.has('invalid_schema'));
  assert.ok(codes.has('corrupt_event'));
  assert.equal(report.ok, false);
});

test('doctor reports duplicate text, unresolved conflicts, dangling refs, and long rules', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Keep replies concise.']).exitCode, 0);

  // Duplicate normalized text rule in same scope
  const dupMeta = {
    id: 'r-0002',
    scope: 'global',
    project_path: null,
    category: 'workflow',
    state: 'active',
    created: '2026-12-20T00:00:00+08:00',
    updated: '2026-12-20T00:00:00+08:00',
    tags: [],
    source: { kind: 'manual', agent: 'manual', quote: null, session: null, project: null, at: '2026-12-20T00:00:00+08:00' },
    superseded_by: 'r-9999',
  };
  fs.writeFileSync(path.join(t.home, 'rules', 'r-0002.md'), serializeDocument(dupMeta, '  keep   replies concise. \n'), 'utf8');

  // Long rule (> 300 chars)
  const longText = 'x'.repeat(305);
  assert.equal(t.run(['add', longText]).exitCode, 0);

  // Candidate with unresolved valid conflict (via CLI) and dangling conflict (on disk)
  assert.equal(
    t.run(['candidate', 'Be very verbose.', '--quote', 'write essays', '--conflicts-with', 'r-0001']).exitCode,
    0,
  );
  const danglingCand = {
    id: 'c-0002',
    scope: 'global',
    project_path: null,
    category: 'workflow',
    state: 'candidate',
    created: '2026-12-20T00:00:00+08:00',
    updated: '2026-12-20T00:00:00+08:00',
    tags: [],
    source: { kind: 'manual', agent: 'manual', quote: 'dangling test', session: null, project: null, at: '2026-12-20T00:00:00+08:00' },
    conflicts: ['r-8888'],
  };
  fs.writeFileSync(path.join(t.home, 'candidates', 'c-0002.md'), serializeDocument(danglingCand, 'Dangling ref.\n'), 'utf8');
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);

  const res = t.run(['doctor', '--json']);
  assert.equal(res.exitCode, 1); // dangling_ref is an error
  const report = JSON.parse(res.stdout);
  const codes = new Set(report.findings.map((f) => f.code));
  assert.ok(codes.has('duplicate_text'));
  assert.ok(codes.has('rule_too_long'));
  assert.ok(codes.has('unresolved_conflict'));
  assert.ok(codes.has('dangling_ref'));
});

test('doctor reports target missing, drift, unpaired markers, and 64KB block budget exceeded', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Simple rule.']).exitCode, 0);

  // Target missing is warning (exit 0)
  const missingRes = t.run(['doctor', '--json']);
  assert.equal(missingRes.exitCode, 0);
  const missingReport = JSON.parse(missingRes.stdout);
  assert.ok(missingReport.findings.some((f) => f.code === 'target_missing'));

  // Target drift is warning (exit 0)
  const dshFile = path.join(t.userHome, '.dsh', 'AGENTS.md');
  fs.mkdirSync(path.dirname(dshFile), { recursive: true });
  fs.writeFileSync(dshFile, '# Handwritten only\n', 'utf8');
  const driftRes = t.run(['doctor', '--json']);
  assert.equal(driftRes.exitCode, 0);
  const driftReport = JSON.parse(driftRes.stdout);
  assert.ok(driftReport.findings.some((f) => f.code === 'target_drift'));

  // Unpaired markers is error (exit 1)
  fs.writeFileSync(dshFile, '<!-- tailor:begin -->\nbroken\n', 'utf8');
  const unpairedRes = t.run(['doctor', '--json']);
  assert.equal(unpairedRes.exitCode, 1);
  const unpairedReport = JSON.parse(unpairedRes.stdout);
  assert.ok(unpairedReport.findings.some((f) => f.code === 'unpaired_markers'));
  assert.equal(unpairedReport.targets[0].status, 'unpaired');

  // Legacy >= 48KB warns (exit 0), exceeding 64KB budget -> block_size_exceeded error (exit 1)
  const warnFile = path.join(t.root, 'warn.md');
  fs.writeFileSync(warnFile, 'w'.repeat(50 * 1024), 'utf8');
  assert.equal(t.run(['import', warnFile]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'codex']).exitCode, 0);
  const warnRes = t.run(['doctor', '--target', 'codex', '--json']);
  assert.equal(warnRes.exitCode, 0);
  const warnReport = JSON.parse(warnRes.stdout);
  assert.ok(warnReport.findings.some((f) => f.code === 'block_size_warning'));

  const hugeFile = path.join(t.root, 'huge.md');
  fs.writeFileSync(hugeFile, 'a'.repeat(20 * 1024), 'utf8');
  assert.equal(t.run(['import', hugeFile]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'codex']).exitCode, 0);
  const hugeRes = t.run(['doctor', '--target', 'codex', '--json']);
  assert.equal(hugeRes.exitCode, 1);
  const hugeReport = JSON.parse(hugeRes.stdout);
  assert.ok(hugeReport.findings.some((f) => f.code === 'block_size_exceeded'));
});

test('doctor checks joint 64KB budget, profile drift, unpaired profile markers, and zero coupling when off', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Joint budget rule.']).exitCode, 0);

  const saveUserCard = (card, text) => {
    const statusRes = t.run(['user-profile', 'status', '--profile-home', t.profileHome, '--json']);
    assert.equal(statusRes.exitCode, 0, statusRes.stderr);
    const status = JSON.parse(statusRes.stdout);
    const res = t.run(['user-profile', 'user-save', '--profile-home', t.profileHome, '--json'], {
      readStdin: () =>
        JSON.stringify({
          action: 'user-save',
          card,
          baseRevision: status.revisions[card].user,
          explicitConfirmation: true,
          text,
        }),
    });
    assert.equal(res.exitCode, 0, res.stderr);
  };

  // Zero coupling when profile_sync.user is off and target has no profile block.
  fs.mkdirSync(t.profileHome, { recursive: true });
  fs.writeFileSync(path.join(t.profileHome, 'dynamic-profile.json'), '{broken', 'utf8');
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);
  const offReport = JSON.parse(t.run(['doctor', '--profile-home', t.profileHome, '--json']).stdout);
  assert.equal(offReport.ok, true);
  assert.ok(!offReport.findings.some((f) => f.code.startsWith('profile_')));

  // Unpaired user profile marker is error (exit 1).
  const dshFile = path.join(t.userHome, '.dsh', 'AGENTS.md');
  const cleanDsh = fs.readFileSync(dshFile, 'utf8');
  fs.writeFileSync(dshFile, `${cleanDsh}\n<!-- tailor-profile:begin -->\norphan\n`, 'utf8');
  const unpairedRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(unpairedRes.exitCode, 1);
  const unpairedReport = JSON.parse(unpairedRes.stdout);
  assert.ok(unpairedReport.findings.some((f) => f.code === 'unpaired_markers'));
  assert.equal(unpairedReport.targets[0].profile_status, 'unpaired');

  // Enable config.profile_sync.user: true with corrupt store -> profile_sync_error (exit 1).
  fs.writeFileSync(dshFile, cleanDsh, 'utf8');
  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.profile_sync = { user: true };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const errRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(errRes.exitCode, 1);
  const errReport = JSON.parse(errRes.stdout);
  assert.ok(errReport.findings.some((f) => f.code === 'profile_sync_error'));

  // Valid v3 profile -> missing block reports profile_drift (warning).
  fs.rmSync(path.join(t.profileHome, 'dynamic-profile.json'));
  saveUserCard('background', 'A'.repeat(580));
  saveUserCard('collaboration', 'B'.repeat(580));
  saveUserCard('cognition', 'C'.repeat(580));
  const driftRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(driftRes.exitCode, 0);
  const driftReport = JSON.parse(driftRes.stdout);
  assert.ok(driftReport.findings.some((f) => f.code === 'profile_drift'));
  assert.equal(driftReport.targets[0].profile_status, 'drift');
  assert.ok(driftReport.targets[0].profile_block_bytes > 1700);
  assert.equal(
    driftReport.targets[0].block_bytes,
    driftReport.targets[0].rules_block_bytes + driftReport.targets[0].profile_block_bytes,
  );

  // Sync brings profile_status to ok.
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const okReport = JSON.parse(t.run(['doctor', '--profile-home', t.profileHome, '--json']).stdout);
  assert.equal(okReport.ok, true);
  assert.equal(okReport.targets[0].profile_status, 'ok');

  // Joint 75% warning: Rules alone < 49,152 bytes, Rules + User profile >= 49,152 bytes.
  const padFile = path.join(t.root, 'pad75.md');
  fs.writeFileSync(padFile, 'p'.repeat(47800), 'utf8');
  assert.equal(t.run(['import', padFile]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const warn75Res = t.run(['doctor', '--target', 'dsh', '--profile-home', t.profileHome, '--json']);
  assert.equal(warn75Res.exitCode, 0);
  const warn75Report = JSON.parse(warn75Res.stdout);
  assert.ok(warn75Report.targets[0].rules_block_bytes < 49152);
  assert.ok(warn75Report.targets[0].block_bytes >= 49152);
  assert.ok(warn75Report.findings.some((f) => f.code === 'block_size_warning'));

  // Joint 100% error: Rules alone < 65,536 bytes, Rules + User profile > 65,536 bytes.
  const padFile2 = path.join(t.root, 'pad100.md');
  fs.writeFileSync(padFile2, 'q'.repeat(16200), 'utf8');
  assert.equal(t.run(['import', padFile2]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const err100Res = t.run(['doctor', '--target', 'dsh', '--profile-home', t.profileHome, '--json']);
  assert.equal(err100Res.exitCode, 1);
  const err100Report = JSON.parse(err100Res.stdout);
  assert.ok(err100Report.targets[0].rules_block_bytes < 65536);
  assert.ok(err100Report.targets[0].block_bytes > 65536);
  assert.ok(err100Report.findings.some((f) => f.code === 'block_size_exceeded'));
});

test('doctor checks AI profile drift, unpaired markers, project warnings, zero coupling when off, and 3-block joint 64KB budget', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Three-block budget rule.']).exitCode, 0);

  const saveZone = (zone, card, text) => {
    const status = JSON.parse(t.run(['user-profile', 'status', '--profile-home', t.profileHome, '--json']).stdout);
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
  };

  // Zero coupling when both profile_sync flags are off and target has no profile blocks.
  fs.mkdirSync(t.profileHome, { recursive: true });
  fs.writeFileSync(path.join(t.profileHome, 'dynamic-profile.json'), '{broken', 'utf8');
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);
  const offReport = JSON.parse(t.run(['doctor', '--profile-home', t.profileHome, '--json']).stdout);
  assert.equal(offReport.ok, true);
  assert.equal(offReport.targets[0].ai_profile_status, 'off');
  assert.ok(!offReport.findings.some((f) => f.code.includes('profile')));

  // Unpaired AI marker is error (exit 1) and sets ai_profile_status='unpaired'.
  const dshFile = path.join(t.userHome, '.dsh', 'AGENTS.md');
  const cleanDsh = fs.readFileSync(dshFile, 'utf8');
  fs.writeFileSync(dshFile, `${cleanDsh}\n<!-- tailor-profile-ai:begin -->\norphan\n`, 'utf8');
  const unpairedRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(unpairedRes.exitCode, 1);
  const unpairedReport = JSON.parse(unpairedRes.stdout);
  assert.ok(unpairedReport.findings.some((f) => f.code === 'unpaired_markers'));
  assert.equal(unpairedReport.targets[0].profile_status, 'off');
  assert.equal(unpairedReport.targets[0].ai_profile_status, 'unpaired');

  // Project target containing an AI block warns ai_profile_in_project without reading profile store.
  const projDir = path.join(t.root, 'proj-doc');
  fs.mkdirSync(projDir, { recursive: true });
  const projFile = path.join(projDir, 'AGENTS.md');
  fs.writeFileSync(
    projFile,
    '<!-- tailor-profile-ai:begin -->\n## Tailor — AI auto-profile (soft context)\n<!-- tailor-profile-ai:end -->\n',
    'utf8',
  );
  const projReport = JSON.parse(
    t.run(['doctor', '--target', 'dsh', '--project', projDir, '--profile-home', t.profileHome, '--json']).stdout,
  );
  assert.ok(projReport.findings.some((f) => f.code === 'ai_profile_in_project'));
  assert.equal(projReport.targets[0].ai_profile_status, 'drift');
  assert.ok(projReport.targets[0].ai_profile_block_bytes > 0);

  // config.profile_sync.ai: true alone with corrupt store -> ai_profile_sync_error (exit 1), user stays 'off'.
  fs.writeFileSync(dshFile, cleanDsh, 'utf8');
  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.profile_sync = { ai: true };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const errRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(errRes.exitCode, 1);
  const errReport = JSON.parse(errRes.stdout);
  assert.ok(errReport.findings.some((f) => f.code === 'ai_profile_sync_error'));
  assert.equal(errReport.targets[0].profile_status, 'off');
  assert.equal(errReport.targets[0].ai_profile_status, 'error');

  // Legacy v2 store with config.profile_sync.ai: true also reports ai_profile_sync_error without mutating.
  const legacyRaw = JSON.stringify({ version: 2, entries: [] });
  fs.writeFileSync(path.join(t.profileHome, 'dynamic-profile.json'), legacyRaw, 'utf8');
  const legacyRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(legacyRes.exitCode, 1);
  const legacyReport = JSON.parse(legacyRes.stdout);
  assert.ok(legacyReport.findings.some((f) => f.code === 'ai_profile_sync_error'));
  assert.equal(legacyReport.targets[0].ai_profile_status, 'error');
  assert.equal(fs.readFileSync(path.join(t.profileHome, 'dynamic-profile.json'), 'utf8'), legacyRaw);

  // Valid AI profile without synced block -> ai_profile_drift warning, user stays 'off'.
  fs.rmSync(path.join(t.profileHome, 'dynamic-profile.json'));
  saveZone('ai', 'background', 'X'.repeat(580));
  saveZone('ai', 'collaboration', 'Y'.repeat(580));
  saveZone('ai', 'cognition', 'Z'.repeat(580));
  const driftRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(driftRes.exitCode, 0);
  const driftReport = JSON.parse(driftRes.stdout);
  assert.ok(driftReport.findings.some((f) => f.code === 'ai_profile_drift'));
  assert.equal(driftReport.targets[0].profile_status, 'off');
  assert.equal(driftReport.targets[0].ai_profile_status, 'drift');

  // Sync AI block -> ai_profile_status: 'ok' and text output mentions ai_profile=ok.
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const okText = t.run(['doctor', '--profile-home', t.profileHome]).stdout;
  assert.match(okText, /ai_profile=ok/);

  // Turn config.profile_sync.ai off while block stays on disk, then change AI card -> doctor still flags drift.
  cfg.profile_sync = { ai: false };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  saveZone('ai', 'cognition', 'Updated AI card text.');
  const staleRes = t.run(['doctor', '--profile-home', t.profileHome, '--json']);
  assert.equal(staleRes.exitCode, 0);
  const staleReport = JSON.parse(staleRes.stdout);
  assert.ok(staleReport.findings.some((f) => f.code === 'ai_profile_drift'));
  assert.equal(staleReport.targets[0].ai_profile_status, 'drift');

  // Joint 3-block 75% warning and >100% error (Rules + User alone below threshold, + AI crosses it).
  saveZone('ai', 'cognition', 'Z'.repeat(580));
  saveZone('user', 'background', 'A'.repeat(580));
  saveZone('user', 'collaboration', 'B'.repeat(580));
  saveZone('user', 'cognition', 'C'.repeat(580));
  cfg.profile_sync = { user: true, ai: true };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  const pad75 = path.join(t.root, 'pad3-75.md');
  fs.writeFileSync(pad75, 'p'.repeat(46000), 'utf8');
  assert.equal(t.run(['import', pad75]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const warnReport = JSON.parse(t.run(['doctor', '--target', 'dsh', '--profile-home', t.profileHome, '--json']).stdout);
  const wt = warnReport.targets[0];
  assert.equal(wt.block_bytes, wt.rules_block_bytes + wt.profile_block_bytes);
  assert.equal(wt.profile_block_bytes, wt.user_profile_block_bytes + wt.ai_profile_block_bytes);
  assert.ok(wt.rules_block_bytes + wt.user_profile_block_bytes < 49152);
  assert.ok(wt.block_bytes >= 49152);
  assert.ok(warnReport.findings.some((f) => f.code === 'block_size_warning'));

  const pad100 = path.join(t.root, 'pad3-100.md');
  fs.writeFileSync(pad100, 'q'.repeat(16200), 'utf8');
  assert.equal(t.run(['import', pad100]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  const err100Res = t.run(['doctor', '--target', 'dsh', '--profile-home', t.profileHome, '--json']);
  assert.equal(err100Res.exitCode, 1);
  const err100Report = JSON.parse(err100Res.stdout);
  const et = err100Report.targets[0];
  assert.ok(et.rules_block_bytes + et.user_profile_block_bytes < 65536);
  assert.ok(et.block_bytes > 65536);
  assert.ok(err100Report.findings.some((f) => f.code === 'block_size_exceeded'));
});
