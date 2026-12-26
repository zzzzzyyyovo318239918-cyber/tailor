import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { buildReport, formatReportMarkdown, GROWTH_SCOPE_NOTE } from '../dist/report.js';
import { buildPruneReport } from '../dist/prune.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-growth-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  delete env.DSH_AGENTS_HOME;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

function seedEvents(home, records, extraRawLines = []) {
  const lines = records.map((record) => JSON.stringify(record));
  const text = [...lines, ...extraRawLines].join('\n') + '\n';
  fs.writeFileSync(path.join(home, 'events.jsonl'), text, 'utf8');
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

test('growth counts window corrections, recurrences, previous window, and top recurring rule states', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'Use full paths.', '--category', 'output']).exitCode, 0); // r-0002
  assert.equal(t.run(['disable', 'r-0002']).exitCode, 0);

  seedEvents(t.home, [
    correction('2026-12-06T11:59:59+08:00', 'too old', 'r-0001'),
    correction('2026-12-06T12:00:00+08:00', 'previous start', 'r-0009'),
    correction('2026-12-13T11:59:59+08:00', 'old', 'r-0001'),
    correction('2026-12-13T12:00:00+08:00', 'window start', 'r-0001'),
    correction('2026-12-17T00:00:00+08:00', 'ghost', 'r-0099'),
    correction('2026-12-18T00:00:00+08:00', 'disabled one', 'r-0002'),
    correction('2026-12-19T00:00:00+08:00', 'again', 'r-0001'),
    correction('2026-12-20T12:00:00+08:00', 'unlinked', null),
    correction('2026-12-20T12:00:01+08:00', 'future', 'r-0001'),
  ], ['not json', '[]', 'null', '{"type":"correction.observed"}']);

  const now = new Date('2026-12-20T12:00:00+08:00');
  const report = buildReport({ home: t.home, days: 7, now });
  const growth = report.growth;
  assert.equal(growth.scope_note, GROWTH_SCOPE_NOTE);
  assert.match(growth.scope_note, /session logs are not scanned/);
  assert.match(growth.scope_note, /does not measure every correction or AI compliance/);
  assert.equal(growth.corrections_total, 5);
  assert.equal(growth.recurrences, 4);
  assert.equal(growth.recurrence_rate, 4 / 5);
  assert.deepEqual(growth.previous_window, {
    corrections_total: 2,
    recurrences: 2,
    recurrence_rate: 1,
  });
  assert.deepEqual(
    growth.top_recurring.map((item) => ({
      rule_id: item.rule_id,
      count: item.count,
      state: item.state,
      category: item.category,
      scope: item.scope,
      text: item.text,
    })),
    [
      {
        rule_id: 'r-0001',
        count: 2,
        state: 'active',
        category: 'communication',
        scope: 'global',
        text: 'Lead with the conclusion.',
      },
      {
        rule_id: 'r-0002',
        count: 1,
        state: 'disabled',
        category: 'output',
        scope: 'global',
        text: 'Use full paths.',
      },
      {
        rule_id: 'r-0099',
        count: 1,
        state: 'missing',
        category: null,
        scope: null,
        text: '(rule file not found)',
      },
    ],
  );
  // Unreadable lines are reported by totals.invalid_events and never counted as corrections.
  assert.equal(report.totals.invalid_events, 3);

  const md = formatReportMarkdown(report);
  assert.match(md, /## Growth/);
  assert.match(md, /Corrections recorded in window: 5/);
  assert.match(md, /Recurrences \(correction matched an active rule id\): 4/);
  assert.match(md, /Recurrence rate: 4\/5 = 80\.0%/);
  assert.match(md, /Previous window: 2\/2 = 100\.0%/);
  assert.match(md, /- \*\*r-0001\*\* x2 \(active\) \[global\] `communication`: Lead with the conclusion\./);
  assert.match(md, /- \*\*r-0002\*\* x1 \(disabled\) \[global\] `output`: Use full paths\./);
  assert.match(md, /- \*\*r-0099\*\* x1 \(missing\): \(rule file not found\)/);
  assert.match(md, /### Prune Summary/);
  assert.match(md, /High recurrence rules: 1/); // only r-0001 is active with 2 corrections
});

test('growth window boundaries follow --days for corrections and the previous baseline window', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  seedEvents(t.home, [
    correction('2026-12-17T00:00:00+08:00', 'previous window only', 'r-0099'),
    correction('2026-12-18T00:00:00+08:00', 'inside', 'r-0001'),
    correction('2026-12-19T00:00:00+08:00', 'inside too', 'r-0001'),
    correction('2026-12-20T12:00:00+08:00', 'edge', null),
    correction('2026-12-13T12:00:00+08:00', 'outside 3d', 'r-0001'),
  ]);

  const now = new Date('2026-12-20T12:00:00+08:00');
  const report = buildReport({ home: t.home, days: 3, now });
  assert.equal(report.days, 3);
  assert.equal(report.growth.corrections_total, 3);
  assert.equal(report.growth.recurrences, 2);
  assert.equal(report.growth.recurrence_rate, 2 / 3);
  assert.deepEqual(report.growth.previous_window, {
    corrections_total: 1,
    recurrences: 1,
    recurrence_rate: 1,
  });
  assert.deepEqual(
    report.growth.top_recurring.map((item) => [item.rule_id, item.count]),
    [['r-0001', 2]],
  );
});

test('growth reports no data and no baseline when the window has no corrections', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const now = new Date('2026-12-20T12:00:00+08:00');
  const report = buildReport({ home: t.home, days: 7, now });

  assert.equal(report.growth.corrections_total, 0);
  assert.equal(report.growth.recurrences, 0);
  assert.equal(report.growth.recurrence_rate, null);
  assert.deepEqual(report.growth.previous_window, {
    corrections_total: 0,
    recurrences: 0,
    recurrence_rate: null,
  });
  assert.deepEqual(report.growth.top_recurring, []);
  assert.deepEqual(report.growth.prune, {
    high_recurrence: 0,
    pending_candidates: 0,
    near_duplicates: 0,
    budget: 0,
  });

  const md = formatReportMarkdown(report);
  assert.match(md, /Recurrence rate: no data/);
  assert.match(md, /Previous window: no baseline/);
  assert.match(md, /_No recurring rules in window\._/);
  assert.match(md, /Run `tailor prune` for details; it is read-only\./);
});

test('report --json and markdown expose the growth block; malformed events do not distort counts', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  seedEvents(
    t.home,
    [
      correction(new Date().toISOString(), 'live correction', 'r-0001'),
      correction(new Date().toISOString(), 'unlinked correction', null),
    ],
    ['broken line', '["not","an","object"]'],
  );
  const json = t.run(['report', '--days', '7', '--json']);
  assert.equal(json.exitCode, 0, json.stderr);
  const data = JSON.parse(json.stdout);
  assert.equal(typeof data.growth, 'object');
  assert.equal(data.growth.corrections_total, 2);
  assert.equal(data.growth.recurrences, 1);
  assert.equal(data.growth.recurrence_rate, 1 / 2);
  assert.equal(data.growth.top_recurring.length, 1);
  assert.equal(data.growth.top_recurring[0].rule_id, 'r-0001');
  assert.equal(data.growth.top_recurring[0].state, 'active');
  assert.equal(data.totals.invalid_events, 2);
  assert.equal(data.growth.previous_window.corrections_total, 0);
  assert.ok(!Number.isNaN(Date.parse(data.window_start)));

  const md = t.run(['report', '--days', '7']);
  assert.equal(md.exitCode, 0, md.stderr);
  assert.match(md.stdout, /## Growth/);
  assert.match(md.stdout, /Corrections recorded in window: 2/);
  assert.match(md.stdout, /Recurrence rate: 1\/2 = 50\.0%/);
  assert.match(md.stdout, /Previous window: no baseline/);
  assert.match(md.stdout, /skipped 2 unreadable event line\(s\)/);
});

test('report.growth.prune aligns with buildPruneReport 30-day default window and forwards env/cwd', () => {
  const t = makeEnv();
  const customDshHome = path.join(t.root, 'custom-dsh');
  const otherDshHome = path.join(t.root, 'other-dsh');
  fs.mkdirSync(customDshHome, { recursive: true });
  fs.mkdirSync(otherDshHome, { recursive: true });
  const env = { ...t.env, DSH_HOME: customDshHome };
  const otherEnv = { ...t.env, DSH_HOME: otherDshHome };

  assert.equal(t.run(['init'], { env }).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication'], { env }).exitCode, 0); // r-0001
  assert.equal(t.run(['candidate', 'Mid-age draft.', '--quote', 'fifteen days', '--category', 'output'], { env }).exitCode, 0); // c-0001
  assert.equal(t.run(['candidate', 'Stale draft.', '--quote', 'thirty-five days', '--category', 'output'], { env }).exitCode, 0); // c-0002

  const setCandidateUpdated = (id, iso) => {
    const file = path.join(t.home, 'candidates', `${id}.md`);
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, text.replace(/^updated: ".*"$/m, `updated: ${JSON.stringify(iso)}`), 'utf8');
  };
  const now = new Date('2026-12-20T12:00:00+08:00');
  const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
  setCandidateUpdated('c-0001', daysAgo(15));
  setCandidateUpdated('c-0002', daysAgo(35));

  seedEvents(t.home, [
    correction(daysAgo(15), 'repeat one', 'r-0001'),
    correction(daysAgo(15), 'repeat two', 'r-0001'),
  ]);

  const legacyPath = path.join(customDshHome, 'AGENTS.md');
  fs.writeFileSync(legacyPath, '# Legacy\n' + 'x'.repeat(54000) + '\n', 'utf8');
  assert.equal(t.run(['import', legacyPath], { env }).exitCode, 0);

  const report = buildReport({ home: t.home, days: 7, now, env, cwd: t.root });
  const prune = buildPruneReport({ home: t.home, now, env, cwd: t.root });
  assert.equal(report.growth.corrections_total, 0);
  assert.deepEqual(report.growth.prune, {
    high_recurrence: prune.high_recurrence.items.length,
    pending_candidates: prune.pending_candidates.items.length,
    near_duplicates: prune.near_duplicates.items.length,
    budget: prune.budget.items.length,
  });
  assert.deepEqual(report.growth.prune, {
    high_recurrence: 1,
    pending_candidates: 1,
    near_duplicates: 0,
    budget: 0,
  });

  const explicit = buildReport({ home: t.home, days: 7, pruneDays: 7, now, env, cwd: t.root });
  assert.deepEqual(explicit.growth.prune, {
    high_recurrence: 0,
    pending_candidates: 2,
    near_duplicates: 0,
    budget: 0,
  });

  const shiftedEnv = buildReport({ home: t.home, days: 7, now, env: otherEnv, cwd: t.root });
  assert.equal(shiftedEnv.growth.prune.budget, 1);
});
