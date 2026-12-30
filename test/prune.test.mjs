import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { buildPruneReport, formatPruneMarkdown, PRUNE_SCOPE_NOTE } from '../dist/prune.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-prune-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  delete env.DSH_AGENTS_HOME;
  delete env.TAILOR_PROFILE_HOME;
  const profileHome = path.join(root, 'tailor-profile-home');
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root, readStdin: options.readStdin });
  return { root, home, userHome, profileHome, env, run };
}

function appendEvents(home, records) {
  fs.appendFileSync(
    path.join(home, 'events.jsonl'),
    records.map((record) => JSON.stringify(record)).join('\n') + '\n',
    'utf8',
  );
}

function correction(at, quote, ruleId, extra = {}) {
  return {
    at,
    type: 'correction.observed',
    quote,
    agent: 'dsh',
    project: null,
    rule_id: ruleId,
    source: 'session',
    ...extra,
  };
}

function treeSnapshot(dir) {
  const result = {};
  if (!fs.existsSync(dir)) return result;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      result[`${name}/`] = treeSnapshot(full);
    } else {
      result[name] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  }
  return result;
}

function homeSnapshot(home) {
  return {
    rules: treeSnapshot(path.join(home, 'rules')),
    candidates: treeSnapshot(path.join(home, 'candidates')),
    legacy: treeSnapshot(path.join(home, 'legacy')),
    reports: treeSnapshot(path.join(home, 'reports')),
    config: fs.readFileSync(path.join(home, 'config.json'), 'utf8'),
    events: fs.readFileSync(path.join(home, 'events.jsonl'), 'utf8'),
  };
}

function setCandidateUpdated(home, id, isoTimestamp) {
  const file = path.join(home, 'candidates', `${id}.md`);
  const text = fs.readFileSync(file, 'utf8');
  const updated = text.replace(/^updated: ".*"$/m, `updated: ${JSON.stringify(isoTimestamp)}`);
  assert.notEqual(updated, text, 'candidate updated field should be replaceable');
  fs.writeFileSync(file, updated, 'utf8');
}

function findPair(report, left, right) {
  return report.near_duplicates.items.find(
    (item) =>
      (item.left.id === left && item.right.id === right) ||
      (item.left.id === right && item.right.id === left),
  );
}

test('prune reports high recurrence, stale candidates, near duplicates, and budget from the rule store', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'Lead with the conclusion now.', '--category', 'communication']).exitCode, 0); // r-0002
  assert.equal(t.run(['add', 'Prefer short diffs.', '--category', 'communication']).exitCode, 0); // r-0003
  assert.equal(t.run(['add', 'Write code comments in English.', '--category', 'output']).exitCode, 0); // r-0004
  assert.equal(t.run(['add', 'Lead with the conclusion', '--category', 'communication']).exitCode, 0); // r-0005
  assert.equal(t.run(['disable', 'r-0003']).exitCode, 0);
  fs.mkdirSync(path.join(t.root, 'projA'), { recursive: true });
  fs.mkdirSync(path.join(t.root, 'projB'), { recursive: true });
  assert.equal(
    t.run(['add', '项目规则：先跑测试。', '--scope', 'project', '--category', 'workflow', '--project', './projA']).exitCode,
    0,
  ); // r-0006
  assert.equal(
    t.run(['add', '项目规则：先跑测试', '--scope', 'project', '--category', 'workflow', '--project', './projA']).exitCode,
    0,
  ); // r-0007
  assert.equal(
    t.run(['add', '项目规则：先跑测试。', '--scope', 'project', '--category', 'workflow', '--project', './projB']).exitCode,
    0,
  ); // r-0008

  assert.equal(
    t.run(['candidate', 'Stale draft.', '--quote', 'pending long', '--category', 'output']).exitCode,
    0,
  ); // c-0001
  assert.equal(
    t.run(['candidate', 'Fresh draft.', '--quote', 'pending short', '--category', 'output']).exitCode,
    0,
  ); // c-0002
  setCandidateUpdated(t.home, 'c-0001', '2026-11-01T00:00:00+08:00');
  setCandidateUpdated(t.home, 'c-0002', '2026-12-15T00:00:00+08:00');

  const now = new Date('2026-12-20T12:00:00+08:00');
  const days = 7;
  const iso = (offsetDays) =>
    new Date(now.getTime() - offsetDays * DAY_MS + 8 * 60 * 60 * 1000)
      .toISOString()
      .replace('Z', '+08:00');
  appendEvents(t.home, [
    correction(iso(10), 'outside window', 'r-0001'),
    correction(iso(2), 'first quote', 'r-0001'),
    correction(iso(1), 'latest quote', 'r-0001'),
    correction(iso(1), 'r2 once', 'r-0002'),
    correction(iso(1), 'disabled one', 'r-0003'),
    correction(iso(2), 'disabled two', 'r-0003'),
    correction(iso(1), 'r4 one', 'r-0004'),
    correction(iso(3), 'r4 two', 'r-0004'),
    correction(iso(1), 'r5 one', 'r-0005'),
    correction(iso(2), 'r5 two', 'r-0005'),
    correction(iso(3), 'r5 three', 'r-0005'),
    correction(iso(1), 'project one', 'r-0006'),
    correction(iso(2), 'project two', 'r-0006'),
  ]);

  const report = buildPruneReport({ home: t.home, days, now });
  assert.equal(report.days, days);
  assert.equal(report.scope_note, PRUNE_SCOPE_NOTE);
  assert.match(report.scope_note, /Read-only suggestions/);
  assert.match(report.scope_note, /never disables, merges, or deletes rules automatically/);
  assert.deepEqual(report.thresholds, {
    recurrence_min: 2,
    candidate_days: 7,
    near_duplicate_jaccard: 0.75,
    max_active_rules: 50,
    dsh_block_warn_bytes: 52429,
    dsh_block_budget_bytes: 65536,
    antigravity_block_warn_bytes: 19200,
    antigravity_block_budget_bytes: 24000,
  });

  // High recurrence: active rules with >= 2 corrections inside the window, sorted by count desc then id.
  assert.deepEqual(
    report.high_recurrence.items.map((item) => [item.rule_id, item.count]),
    [
      ['r-0005', 3],
      ['r-0001', 2],
      ['r-0004', 2],
      ['r-0006', 2],
    ],
  );
  const r1 = report.high_recurrence.items.find((item) => item.rule_id === 'r-0001');
  assert.equal(r1.latest_quote, 'latest quote');
  assert.equal(r1.latest_at, iso(1));
  assert.equal(r1.text, 'Lead with the conclusion.');
  assert.equal(r1.category, 'communication');
  assert.equal(r1.scope, 'global');
  assert.equal(r1.project_path, null);
  const r6 = report.high_recurrence.items.find((item) => item.rule_id === 'r-0006');
  assert.equal(r6.scope, 'project');
  assert.equal(r6.project_path, path.resolve(t.root, 'projA'));
  // Single occurrence, disabled rules (even with 2 corrections), and zero-recurrence rules are not flagged.
  for (const id of ['r-0002', 'r-0003', 'r-0007', 'r-0008']) {
    assert.ok(!report.high_recurrence.items.some((item) => item.rule_id === id), `${id} should not be high recurrence`);
  }

  // Stale candidates: only those waiting longer than --days.
  assert.deepEqual(
    report.pending_candidates.items.map((item) => item.id),
    ['c-0001'],
  );
  assert.equal(report.pending_candidates.items[0].text, 'Stale draft.');
  assert.equal(report.pending_candidates.items[0].category, 'output');
  assert.ok(report.pending_candidates.items[0].waiting_days > 30);
  assert.equal(report.pending_candidates.items[0].created !== '', true);

  // Near duplicates: same category + same scope only; punctuation-only differences score 1.0 similarity.
  const punctuationPair = findPair(report, 'r-0001', 'r-0005');
  assert.ok(punctuationPair, 'pair r-0001~r-0005 should be reported');
  assert.equal(punctuationPair.exact, false);
  assert.equal(punctuationPair.similarity, 1);
  const similarPair = findPair(report, 'r-0001', 'r-0002');
  assert.ok(similarPair, 'similar pair r-0001~r-0002 should be reported');
  assert.equal(similarPair.exact, false);
  assert.ok(similarPair.similarity >= 0.75);
  const projectPair = findPair(report, 'r-0006', 'r-0007');
  assert.ok(projectPair, 'project duplicate pair r-0006~r-0007 should be reported');
  assert.equal(projectPair.exact, false);
  assert.equal(projectPair.similarity, 1);
  assert.equal(projectPair.scope, 'project');
  assert.equal(projectPair.project_path, path.resolve(t.root, 'projA'));
  for (const item of report.near_duplicates.items) {
    const ids = [item.left.id, item.right.id];
    assert.ok(!ids.includes('r-0004'), 'different category must not be paired');
    assert.ok(!ids.includes('r-0008'), 'different project scope must not be paired');
    assert.ok(!ids.includes('r-0003'), 'low similarity must not be paired');
  }
  assert.equal(report.budget.items.length, 0);

  const md = formatPruneMarkdown(report);
  assert.match(md, /# Tailor Prune Suggestions \(read-only, 7 days\)/);
  assert.match(md, /## High Recurrence/);
  assert.match(md, /## Pending Candidates/);
  assert.match(md, /## Near Duplicates/);
  assert.match(md, /## Budget/);
  assert.equal((md.match(/Suggestion:/g) ?? []).length, 4);
  assert.match(md, /\*\*r-0001\*\* \(2 recurrence\(s\)\) \[global\] `communication`: Lead with the conclusion\./);
  assert.ok(md.includes(`latest (${iso(1)}): latest quote`));
  assert.match(md, /\*\*c-0001\*\* \(waiting 49\.\d+ day\(s\)/);
  assert.match(md, /similarity 1\.00, threshold 0\.75/);
  assert.match(md, /Suggestion: Review each rule with repeated corrections/);
});

test('prune near-duplicate threshold includes Jaccard 0.75 and excludes below-threshold pairs', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'abcdefgh', '--category', 'workflow']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'abcdefgx', '--category', 'workflow']).exitCode, 0); // r-0002
  assert.equal(t.run(['add', 'abcdefxy', '--category', 'workflow']).exitCode, 0); // r-0003
  const report = buildPruneReport({ home: t.home, days: 30 });
  assert.equal(report.near_duplicates.items.length, 1);
  const pair = report.near_duplicates.items[0];
  assert.deepEqual(
    [pair.left.id, pair.right.id].sort(),
    ['r-0001', 'r-0002'],
  );
  assert.equal(pair.exact, false);
  assert.equal(pair.similarity, 0.75);
  assert.equal(pair.threshold, 0.75);
  assert.equal(findPair(report, 'r-0001', 'r-0003'), undefined);
  assert.equal(findPair(report, 'r-0002', 'r-0003'), undefined);
});

test('prune --days filters stale candidates and correction windows', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  assert.equal(
    t.run(['candidate', 'Stale draft.', '--quote', 'pending long', '--category', 'output']).exitCode,
    0,
  ); // c-0001
  const fortyDaysAgo = new Date(Date.now() - 40 * DAY_MS).toISOString();
  setCandidateUpdated(t.home, 'c-0001', fortyDaysAgo);
  assert.equal(
    t.run(['candidate', 'Fresh draft.', '--quote', 'pending short', '--category', 'output']).exitCode,
    0,
  ); // c-0002

  const thirty = t.run(['prune', '--json', '--days', '30']);
  assert.equal(thirty.exitCode, 0, thirty.stderr);
  assert.deepEqual(
    JSON.parse(thirty.stdout).pending_candidates.items.map((item) => item.id),
    ['c-0001'],
  );
  const hundred = t.run(['prune', '--json', '--days', '100']);
  assert.equal(hundred.exitCode, 0, hundred.stderr);
  assert.deepEqual(JSON.parse(hundred.stdout).pending_candidates.items, []);

  const md = t.run(['prune', '--days', '30']);
  assert.equal(md.exitCode, 0, md.stderr);
  assert.match(md.stdout, /# Tailor Prune Suggestions \(read-only, 30 days\)/);
  assert.match(md.stdout, /\*\*c-0001\*\*/);
  assert.doesNotMatch(md.stdout, /\*\*c-0002\*\*/);
});

test('prune warns when active rules exceed 50 and when the DSH global managed block reaches 80% of budget', () => {
  const over = makeEnv();
  assert.equal(over.run(['init']).exitCode, 0);
  for (let i = 1; i <= 51; i += 1) {
    const word = `Rule-${String(i).padStart(2, '0')}-${'abcdefghijklmnopqrstuvwxyz'[i % 26]}`;
    const res = over.run(['add', `${word} ${i}`, '--category', 'communication']);
    assert.equal(res.exitCode, 0, res.stderr);
  }
  const overReport = buildPruneReport({ home: over.home, days: 30 });
  const activeRuleItem = overReport.budget.items.find((item) => item.kind === 'active_rules');
  assert.ok(activeRuleItem, 'active_rules budget warning expected');
  assert.equal(activeRuleItem.current, 51);
  assert.equal(activeRuleItem.threshold, 50);
  assert.match(activeRuleItem.message, /Active rules: 51/);

  const atLimit = makeEnv();
  assert.equal(atLimit.run(['init']).exitCode, 0);
  for (let i = 1; i <= 50; i += 1) {
    const word = `Rule-${String(i).padStart(2, '0')}-${'abcdefghijklmnopqrstuvwxyz'[i % 26]}`;
    const res = atLimit.run(['add', `${word} ${i}`, '--category', 'communication']);
    assert.equal(res.exitCode, 0, res.stderr);
  }
  const atLimitReport = buildPruneReport({ home: atLimit.home, days: 30 });
  assert.ok(!atLimitReport.budget.items.some((item) => item.kind === 'active_rules'));

  const block = makeEnv();
  assert.equal(block.run(['init']).exitCode, 0);
  for (let i = 1; i <= 14; i += 1) {
    const res = block.run(['add', `Rule ${i}: ${'x'.repeat(4000)}`, '--category', 'communication']);
    assert.equal(res.exitCode, 0, res.stderr);
  }
  const blockReport = buildPruneReport({ home: block.home, days: 30 });
  const blockItem = blockReport.budget.items.find((item) => item.kind === 'dsh_global_block');
  assert.ok(blockItem, 'dsh_global_block budget warning expected');
  assert.ok(blockItem.current >= 52429);
  assert.equal(blockItem.threshold, 52429);
  assert.match(blockItem.message, /DSH global managed block is \d+ bytes/);
  assert.ok(!blockReport.budget.items.some((item) => item.kind === 'active_rules'));
});

test('prune is strictly read-only and works on an empty store', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);

  const empty = t.run(['prune']);
  assert.equal(empty.exitCode, 0, empty.stderr);
  assert.equal((empty.stdout.match(/_No suggestions\._/g) ?? []).length, 4);
  assert.equal((empty.stdout.match(/Suggestion:/g) ?? []).length, 4);
  const emptyJson = t.run(['prune', '--json']);
  assert.equal(emptyJson.exitCode, 0, emptyJson.stderr);
  const emptyData = JSON.parse(emptyJson.stdout);
  assert.deepEqual(emptyData.high_recurrence.items, []);
  assert.deepEqual(emptyData.pending_candidates.items, []);
  assert.deepEqual(emptyData.near_duplicates.items, []);
  assert.deepEqual(emptyData.budget.items, []);

  // Populate every bucket, then verify prune changes no file bytes anywhere in the store.
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'Lead with the conclusion now.', '--category', 'communication']).exitCode, 0); // r-0002
  assert.equal(
    t.run(['candidate', 'Stale draft.', '--quote', 'pending long', '--category', 'output']).exitCode,
    0,
  ); // c-0001
  setCandidateUpdated(t.home, 'c-0001', new Date(Date.now() - 40 * DAY_MS).toISOString());
  appendEvents(t.home, [
    correction(new Date().toISOString(), 'repeat one', 'r-0001'),
    correction(new Date().toISOString(), 'repeat two', 'r-0001'),
  ]);
  const before = homeSnapshot(t.home);

  for (const argv of [
    ['prune'],
    ['prune', '--json'],
    ['prune', '--days', '30', '--json'],
    ['prune', '--days', '3'],
  ]) {
    const res = t.run(argv);
    assert.equal(res.exitCode, 0, res.stderr);
  }
  assert.deepEqual(homeSnapshot(t.home), before);
  const listRes = t.run(['list', '--all', '--json']);
  assert.equal(listRes.exitCode, 0, listRes.stderr);
  const rules = JSON.parse(listRes.stdout);
  assert.equal(rules.filter((rule) => rule.state === 'active').length, 2);
  assert.equal(rules.find((rule) => rule.id === 'r-0001').state, 'active');
});

test('prune rejects invalid arguments', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const cases = [
    { argv: ['prune', 'extra'], pattern: /no positional arguments/i },
    { argv: ['prune', '--days', '0'], pattern: /Invalid --days value "0"/ },
    { argv: ['prune', '--days', 'abc'], pattern: /Invalid --days value "abc"/ },
    { argv: ['prune', '--days', '1.5'], pattern: /Invalid --days value "1\.5"/ },
  ];
  for (const { argv, pattern } of cases) {
    const res = t.run(argv);
    assert.equal(res.exitCode, 1, `expected failure for ${argv.join(' ')}`);
    assert.match(res.stderr, pattern);
  }
});

test('prune includes user profile block bytes in the joint 80% DSH budget warning without writing', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const padFile = path.join(t.root, 'rules-pad.md');
  fs.writeFileSync(padFile, 'r'.repeat(51200), 'utf8');
  assert.equal(t.run(['import', padFile]).exitCode, 0);

  // Without user profile, rules alone are under 52,429 bytes (no budget warning).
  const alone = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root, profileHome: t.profileHome });
  assert.ok(!alone.budget.items.some((item) => item.kind === 'dsh_global_block'));

  // Add ~1,740 bytes of user profile notes.
  for (const [card, ch] of [['background', 'A'], ['collaboration', 'B'], ['cognition', 'C']]) {
    const status = JSON.parse(t.run(['user-profile', 'status', '--profile-home', t.profileHome, '--json']).stdout);
    const res = t.run(['user-profile', 'user-save', '--profile-home', t.profileHome, '--json'], {
      readStdin: () =>
        JSON.stringify({
          action: 'user-save',
          card,
          baseRevision: status.revisions[card].user,
          explicitConfirmation: true,
          text: ch.repeat(580),
        }),
    });
    assert.equal(res.exitCode, 0, res.stderr);
  }

  // When config.profile_sync.user is true, prune adds user profile bytes and warns.
  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.profile_sync = { user: true };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  const withConfig = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root, profileHome: t.profileHome });
  const item = withConfig.budget.items.find((entry) => entry.kind === 'dsh_global_block');
  assert.ok(item, 'expected joint dsh_global_block warning with profile_sync.user enabled');
  assert.ok(item.current >= 52429);

  // Even when config.profile_sync.user is false, an already-synced profile block on disk counts toward the budget.
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  cfg.profile_sync = { user: false };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  const before = homeSnapshot(t.home);
  const cliRes = t.run(['prune', '--json', '--profile-home', t.profileHome]);
  assert.equal(cliRes.exitCode, 0, cliRes.stderr);
  const diskReport = JSON.parse(cliRes.stdout);
  assert.ok(diskReport.budget.items.some((entry) => entry.kind === 'dsh_global_block' && entry.current >= 52429));
  assert.deepEqual(homeSnapshot(t.home), before);
});

test('prune includes AI profile block bytes in the joint 80% DSH budget warning without writing', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const padFile = path.join(t.root, 'rules-pad-3.md');
  fs.writeFileSync(padFile, 'r'.repeat(49200), 'utf8');
  assert.equal(t.run(['import', padFile]).exitCode, 0);

  const saveZone = (zone, card, ch) => {
    const status = JSON.parse(t.run(['user-profile', 'status', '--profile-home', t.profileHome, '--json']).stdout);
    const action = zone === 'user' ? 'user-save' : 'ai-save';
    const res = t.run(['user-profile', action, '--profile-home', t.profileHome, '--json'], {
      readStdin: () =>
        JSON.stringify({
          action,
          card,
          baseRevision: status.revisions[card][zone],
          explicitConfirmation: true,
          text: ch.repeat(580),
        }),
    });
    assert.equal(res.exitCode, 0, res.stderr);
  };

  for (const [card, ch] of [['background', 'A'], ['collaboration', 'B'], ['cognition', 'C']]) {
    saveZone('user', card, ch);
    saveZone('ai', card, ch.toLowerCase());
  }

  // With only user enabled, Rules + User stay under 52,429 bytes (no warning).
  const cfgPath = path.join(t.home, 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.profile_sync = { user: true, ai: false };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const userOnly = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root, profileHome: t.profileHome });
  assert.ok(!userOnly.budget.items.some((item) => item.kind === 'dsh_global_block'));

  // Enabling profile_sync.ai pushes Rules + User + AI over 52,429 bytes even before sync.
  cfg.profile_sync = { user: true, ai: true };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const bothReport = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root, profileHome: t.profileHome });
  const item = bothReport.budget.items.find((entry) => entry.kind === 'dsh_global_block');
  assert.ok(item, 'expected joint 3-block dsh_global_block warning with profile_sync.ai enabled');
  assert.ok(item.current >= 52429);

  // Sync both, disable both flags, and confirm on-disk blocks still trigger warning without mutating store.
  assert.equal(t.run(['sync', '--target', 'dsh', '--profile-home', t.profileHome]).exitCode, 0);
  cfg.profile_sync = { user: false, ai: false };
  fs.writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
  const before = homeSnapshot(t.home);
  const diskRes = t.run(['prune', '--json', '--profile-home', t.profileHome]);
  assert.equal(diskRes.exitCode, 0, diskRes.stderr);
  const diskReport = JSON.parse(diskRes.stdout);
  assert.ok(diskReport.budget.items.some((entry) => entry.kind === 'dsh_global_block' && entry.current >= 52429));
  assert.deepEqual(homeSnapshot(t.home), before);

  // Zero coupling when both flags are off and no profile blocks exist on disk (even with corrupt store).
  assert.equal(t.run(['sync', '--target', 'dsh', '--remove-profile', '--remove-ai-profile']).exitCode, 0);
  fs.writeFileSync(path.join(t.profileHome, 'dynamic-profile.json'), '{broken', 'utf8');
  const cleanOff = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root, profileHome: t.profileHome });
  assert.ok(!cleanOff.budget.items.some((entry) => entry.kind === 'dsh_global_block'));

  // CRLF target counts CRLF bytes for Rules block too (LF under 52,429, CRLF >= 52,429).
  const probeEnv = makeEnv();
  assert.equal(probeEnv.run(['init']).exitCode, 0);
  const probeFile = path.join(probeEnv.root, 'crlf-legacy.md');
  const lines120 = ('a'.repeat(400) + '\n').repeat(120);
  fs.writeFileSync(probeFile, lines120, 'utf8');
  assert.equal(probeEnv.run(['import', probeFile]).exitCode, 0);
  assert.equal(probeEnv.run(['sync', '--target', 'dsh']).exitCode, 0);
  const probeLen = Buffer.byteLength(
    fs.readFileSync(path.join(probeEnv.userHome, '.dsh', 'AGENTS.md'), 'utf8').trimEnd(),
    'utf8',
  );
  const exactEnv = makeEnv();
  assert.equal(exactEnv.run(['init']).exitCode, 0);
  const exactFile = path.join(exactEnv.root, 'crlf-legacy.md');
  fs.writeFileSync(exactFile, lines120 + 'b'.repeat(52400 - probeLen), 'utf8');
  assert.equal(exactEnv.run(['import', exactFile]).exitCode, 0);
  assert.equal(exactEnv.run(['sync', '--target', 'dsh']).exitCode, 0);
  const exactDsh = path.join(exactEnv.userHome, '.dsh', 'AGENTS.md');
  const lfBody = fs.readFileSync(exactDsh, 'utf8');
  const lfLen = Buffer.byteLength(lfBody.trimEnd(), 'utf8');
  assert.ok(lfLen < 52429, `expected LF length < 52429, got ${lfLen}`);
  const lfReport = buildPruneReport({ home: exactEnv.home, days: 30, env: exactEnv.env, cwd: exactEnv.root });
  assert.ok(!lfReport.budget.items.some((entry) => entry.kind === 'dsh_global_block'));
  const crlfBody = lfBody.replace(/\n/g, '\r\n');
  fs.writeFileSync(exactDsh, crlfBody, 'utf8');
  const crlfLen = Buffer.byteLength(crlfBody.trimEnd(), 'utf8');
  assert.ok(crlfLen >= 52429, `expected CRLF length >= 52429, got ${crlfLen}`);
  const crlfReport = buildPruneReport({ home: exactEnv.home, days: 30, env: exactEnv.env, cwd: exactEnv.root });
  const crlfItem = crlfReport.budget.items.find((entry) => entry.kind === 'dsh_global_block');
  assert.ok(crlfItem, 'CRLF target should cross 52,429 bytes');
  assert.equal(crlfItem.current, crlfLen);
});

test('prune high_recurrence suggests mechanical checks without changing schema or mutating store', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Run verification before handoff.', '--category', 'workflow']).exitCode, 0);
  const nowIso = new Date().toISOString();
  appendEvents(t.home, [
    correction(nowIso, 'repeat one', 'r-0001'),
    correction(nowIso, 'repeat two', 'r-0001'),
  ]);
  const before = homeSnapshot(t.home);

  const report = buildPruneReport({ home: t.home, days: 30, env: t.env, cwd: t.root });
  const jsonRes = t.run(['prune', '--json']);
  assert.equal(jsonRes.exitCode, 0, jsonRes.stderr);
  const parsed = JSON.parse(jsonRes.stdout);

  assert.deepEqual(Object.keys(parsed).sort(), [
    'budget',
    'days',
    'generated_at',
    'high_recurrence',
    'near_duplicates',
    'pending_candidates',
    'scope_note',
    'thresholds',
    'window_end',
    'window_start',
  ]);
  assert.deepEqual(Object.keys(parsed.high_recurrence).sort(), ['items', 'suggestion']);
  assert.equal(parsed.high_recurrence.items.length, 1);

  const suggestion = parsed.high_recurrence.suggestion;
  assert.equal(suggestion, report.high_recurrence.suggestion);
  assert.match(suggestion, /rewrite or split/i);
  assert.match(suggestion, /mechanical check/i);
  assert.match(suggestion, /hook/i);
  assert.match(suggestion, /lint/i);
  assert.match(suggestion, /test/i);
  assert.match(suggestion, /tailor disable <rule-id>/);
  assert.match(suggestion, /after the user confirms/i);

  const mdRes = t.run(['prune']);
  assert.equal(mdRes.exitCode, 0, mdRes.stderr);
  assert.ok(mdRes.stdout.includes(`Suggestion: ${suggestion}`));
  assert.deepEqual(homeSnapshot(t.home), before);
});
