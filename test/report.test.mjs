import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { buildReport, formatReportMarkdown } from '../dist/report.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-report-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  delete env.DSH_HOME;
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

test('report works on an empty initialized store and disclaims compliance metrics', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);

  const mdRes = t.run(['report']);
  assert.equal(mdRes.exitCode, 0, mdRes.stderr);
  assert.match(mdRes.stdout, /# Tailor Rule Activity Report \(7 days\)/);
  assert.match(mdRes.stdout, /does not measure AI compliance or violation rates/);
  assert.match(mdRes.stdout, /_No pending candidates\._/);
  assert.match(mdRes.stdout, /_No legacy packs imported\._/);
  assert.match(mdRes.stdout, /_No sync writes recorded yet\._/);

  const jsonRes = t.run(['report', '--days', '7', '--json']);
  assert.equal(jsonRes.exitCode, 0, jsonRes.stderr);
  const data = JSON.parse(jsonRes.stdout);
  assert.equal(data.days, 7);
  assert.equal(data.totals.rules_total, 0);
  assert.equal(data.totals.candidates_pending, 0);
  assert.equal(data.activity.rules_added, 0);
  assert.match(data.scope_note, /does not measure AI compliance or violation rates/);
});

test('report counts activity strictly inside the 7-day window and tracks last sync target writes', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'Old rule.', '--category', 'workflow']).exitCode, 0); // r-0002
  assert.equal(t.run(['candidate', 'Prefer short diffs.', '--quote', 'keep diffs small', '--category', 'output']).exitCode, 0); // c-0001
  assert.equal(t.run(['confirm', 'c-0001']).exitCode, 0); // r-0003
  assert.equal(t.run(['candidate', 'Pending draft.', '--quote', 'draft only', '--category', 'tooling', '--conflicts-with', 'r-0001']).exitCode, 0); // c-0002
  assert.equal(t.run(['disable', 'r-0002']).exitCode, 0);

  const legacyFile = path.join(t.root, 'legacy.md');
  fs.writeFileSync(legacyFile, '# Legacy\n- Check status.\n', 'utf8');
  assert.equal(t.run(['import', legacyFile]).exitCode, 0);
  assert.equal(t.run(['sync', '--target', 'dsh']).exitCode, 0);

  const now = new Date('2026-12-20T12:00:00+08:00');
  const eventsFile = path.join(t.home, 'events.jsonl');
  const seeded = [
    { at: '2026-12-01T10:00:00+08:00', type: 'rule.added', id: 'r-0000' }, // outside 7d window
    {
      at: '2026-12-02T10:00:00+08:00',
      type: 'sync.written',
      target: 'codex',
      scope: 'global',
      project_path: null,
      path: path.join(t.userHome, '.codex', 'AGENTS.md'),
      rules: ['r-0001'],
      legacy: [],
    }, // outside 7d window but visible as last written
    { at: '2026-12-18T10:00:00+08:00', type: 'rule.added', id: 'r-0001' },
    { at: '2026-12-18T11:00:00+08:00', type: 'candidate.created', id: 'c-0001' },
    { at: '2026-12-18T12:00:00+08:00', type: 'rule.confirmed', id: 'r-0003' },
    { at: '2026-12-19T09:00:00+08:00', type: 'candidate.rejected', id: 'c-0009' },
    { at: '2026-12-19T10:00:00+08:00', type: 'rule.disabled', id: 'r-0002' },
    { at: '2026-12-19T11:00:00+08:00', type: 'rule.superseded', id: 'r-0002', superseded_by: 'r-0003' },
    { at: '2026-12-19T11:00:00+08:00', type: 'conflict.decided', decision: 'supersede' },
    { at: '2026-12-19T12:00:00+08:00', type: 'legacy.imported', id: 'l-0001' },
    {
      at: '2026-12-19T13:00:00+08:00',
      type: 'sync.written',
      target: 'dsh',
      scope: 'global',
      project_path: null,
      path: path.join(t.userHome, '.dsh', 'AGENTS.md'),
      rules: ['r-0001', 'r-0003'],
      legacy: ['l-0001'],
    },
  ];
  fs.writeFileSync(eventsFile, `${seeded.map((e) => JSON.stringify(e)).join('\n')}\n`, 'utf8');

  const data = buildReport({ home: t.home, days: 7, now });
  assert.equal(data.activity.rules_added, 1);
  assert.equal(data.activity.rules_confirmed, 1);
  assert.equal(data.activity.rules_disabled, 1);
  assert.equal(data.activity.rules_superseded, 1);
  assert.equal(data.activity.candidates_created, 1);
  assert.equal(data.activity.candidates_rejected, 1);
  assert.equal(data.activity.conflicts_decided, 1);
  assert.equal(data.activity.legacy_imported, 1);
  assert.equal(data.activity.syncs_written, 1);
  assert.equal(data.totals.events_in_window, 9);
  assert.equal(data.totals.events_total, 11);
  assert.equal(data.totals.rules_active, 2);
  assert.equal(data.totals.rules_disabled, 1);
  assert.equal(data.totals.candidates_pending, 1);
  assert.equal(data.totals.legacy_packs, 1);
  assert.equal(data.categories.communication.active, 1);
  assert.equal(data.categories.workflow.disabled, 1);
  assert.equal(data.categories.output.active, 1);

  const codexSync = data.sync_targets.find((item) => item.target === 'codex');
  assert.ok(codexSync);
  assert.equal(codexSync.writes_in_window, 0);
  assert.equal(codexSync.last_written_at, '2026-12-02T10:00:00+08:00');
  const dshSync = data.sync_targets.find((item) => item.target === 'dsh');
  assert.ok(dshSync);
  assert.equal(dshSync.writes_in_window, 1);
  assert.equal(dshSync.last_rules_count, 2);
  assert.equal(dshSync.last_legacy_count, 1);

  const md = formatReportMarkdown(data);
  assert.ok(md.includes('## Activity in Window'));
  assert.ok(md.includes('## Categories'));
  assert.ok(md.includes('## Pending Candidates'));
  assert.ok(md.includes('c-0002'));
  assert.ok(md.includes('## Legacy Packs'));
  assert.ok(md.includes('## Sync Targets'));
});

test('report --out writes file and records event; invalid --days fails cleanly', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Run tests before committing.']).exitCode, 0);

  const outFile = path.join(t.root, 'out', 'weekly.md');
  const written = t.run(['report', '--days', '14', '--out', outFile]);
  assert.equal(written.exitCode, 0, written.stderr);
  assert.ok(fs.existsSync(outFile));
  assert.match(fs.readFileSync(outFile, 'utf8'), /Tailor Rule Activity Report \(14 days\)/);

  const events = fs
    .readFileSync(path.join(t.home, 'events.jsonl'), 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l));
  assert.ok(events.some((e) => e.type === 'report.generated' && e.days === 14));

  for (const bad of ['0', '-5', 'abc', '1.5']) {
    const res = t.run(['report', '--days', bad]);
    assert.equal(res.exitCode, 1);
    assert.match(res.stderr, /Invalid --days/);
  }
});
