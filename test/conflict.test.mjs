import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-conflict-test-'));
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

test('add conflict markers require an explicit resolution and keep-both records the decision', () => {
  const t = makeEnv();
  t.run(['init']);
  const first = t.run(['add', 'Use Chinese in replies.', '--category', 'communication']);
  assert.equal(first.exitCode, 0, first.stderr);

  const unresolved = t.run([
    'add',
    'Use English in replies.',
    '--category',
    'communication',
    '--conflicts-with',
    'r-0001',
  ]);
  assert.equal(unresolved.exitCode, 1);
  assert.match(unresolved.stderr, /unresolved conflicts \(r-0001\)/);
  assert.equal(JSON.parse(t.run(['list', '--json']).stdout).length, 1);

  const keepBoth = t.run([
    'add',
    'Use English in replies.',
    '--category',
    'communication',
    '--conflicts-with',
    'r-0001',
    '--keep-both',
  ]);
  assert.equal(keepBoth.exitCode, 0, keepBoth.stderr);
  assert.match(keepBoth.stdout, /Added r-0002/);
  assert.match(keepBoth.stdout, /Kept both r-0001 and r-0002/);
  const active = JSON.parse(t.run(['list', '--json']).stdout);
  assert.equal(active.length, 2);
  assert.deepEqual(active.map((rule) => rule.id), ['r-0001', 'r-0002']);
  const decisions = t.events().filter((event) => event.type === 'conflict.decided');
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0].decision, 'keep-both');
  assert.equal(decisions[0].conflict_id, 'r-0001');
  assert.equal(decisions[0].new_rule_id, 'r-0002');
  assert.equal(t.events().filter((event) => event.type === 'rule.superseded').length, 0);
});

test('add --supersede disables the old rule, records superseded_by, and sync omits it', () => {
  const t = makeEnv();
  t.run(['init']);
  t.run(['add', 'Use Chinese in replies.', '--category', 'communication']);
  const superseded = t.run([
    'add',
    'Use English in replies.',
    '--category',
    'communication',
    '--supersede',
    'r-0001',
  ]);
  assert.equal(superseded.exitCode, 0, superseded.stderr);
  assert.match(superseded.stdout, /Added r-0002/);
  assert.match(superseded.stdout, /Superseded r-0001 with r-0002/);

  const active = JSON.parse(t.run(['list', '--json']).stdout);
  assert.deepEqual(active.map((rule) => rule.id), ['r-0002']);
  const all = JSON.parse(t.run(['list', '--all', '--json']).stdout);
  const oldRule = all.find((rule) => rule.id === 'r-0001');
  assert.equal(oldRule.state, 'disabled');
  assert.equal(oldRule.superseded_by, 'r-0002');

  const show = t.run(['show', 'r-0001']);
  assert.match(show.stdout, /state: disabled/);
  assert.match(show.stdout, /superseded_by: r-0002/);

  const supersededEvents = t.events().filter((event) => event.type === 'rule.superseded');
  assert.equal(supersededEvents.length, 1);
  assert.equal(supersededEvents[0].id, 'r-0001');
  assert.equal(supersededEvents[0].superseded_by, 'r-0002');
  assert.equal(supersededEvents[0].new_rule_id, 'r-0002');
  const decisions = t.events().filter((event) => event.type === 'conflict.decided');
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0].decision, 'supersede');
  assert.equal(decisions[0].conflict_id, 'r-0001');

  const synced = t.run(['sync', '--target', 'dsh']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  const target = path.join(t.userHome, '.dsh', 'AGENTS.md');
  const content = fs.readFileSync(target, 'utf8');
  assert.ok(content.includes('- (r-0002) Use English in replies.'));
  assert.ok(!content.includes('Use Chinese in replies.'));
});

test('confirm resolves candidate conflicts with --supersede and keeps the audit trail', () => {
  const t = makeEnv();
  t.run(['init']);
  t.run(['add', 'Use Chinese in replies.', '--category', 'communication']);
  const candidate = t.run([
    'candidate',
    'Use English in replies.',
    '--category',
    'communication',
    '--quote',
    '回复用英文',
    '--conflicts-with',
    'r-0001',
  ]);
  assert.equal(candidate.exitCode, 0, candidate.stderr);

  const unresolved = t.run(['confirm', 'c-0001']);
  assert.equal(unresolved.exitCode, 1);
  assert.match(unresolved.stderr, /unresolved conflicts \(r-0001\)/);

  const notAConflict = t.run(['confirm', 'c-0001', '--supersede', 'r-0002']);
  assert.equal(notAConflict.exitCode, 1);
  assert.match(notAConflict.stderr, /not in candidate conflicts/);

  const confirmed = t.run(['confirm', 'c-0001', '--supersede', 'r-0001']);
  assert.equal(confirmed.exitCode, 0, confirmed.stderr);
  assert.match(confirmed.stdout, /Confirmed c-0001 as r-0002/);
  assert.match(confirmed.stdout, /Superseded r-0001 with r-0002/);
  assert.equal(JSON.parse(t.run(['candidates', '--json']).stdout).length, 0);

  const all = JSON.parse(t.run(['list', '--all', '--json']).stdout);
  const oldRule = all.find((rule) => rule.id === 'r-0001');
  const newRule = all.find((rule) => rule.id === 'r-0002');
  assert.equal(oldRule.state, 'disabled');
  assert.equal(oldRule.superseded_by, 'r-0002');
  assert.equal(newRule.state, 'active');

  const types = t.events().map((event) => event.type);
  assert.ok(types.includes('rule.superseded'));
  const decision = t.events().find((event) => event.type === 'conflict.decided');
  assert.equal(decision.decision, 'supersede');
  assert.equal(decision.conflict_id, 'r-0001');
  assert.equal(decision.new_rule_id, 'r-0002');
  assert.equal(decision.candidate_id, 'c-0001');
});

test('confirm --keep-both keeps both active; mixed supersede plus keep-both resolves each listed conflict', () => {
  const t = makeEnv();
  t.run(['init']);
  t.run(['add', 'Rule one.', '--category', 'workflow']);
  t.run(['add', 'Rule two.', '--category', 'workflow']);

  const candidate = t.run([
    'candidate',
    'Rule three.',
    '--category',
    'workflow',
    '--quote',
    'rule three quote',
    '--conflicts-with',
    'r-0001,r-0002',
  ]);
  assert.equal(candidate.exitCode, 0, candidate.stderr);
  const keepBoth = t.run(['confirm', 'c-0001', '--keep-both']);
  assert.equal(keepBoth.exitCode, 0, keepBoth.stderr);
  assert.match(keepBoth.stdout, /Kept both r-0001 and r-0003/);
  assert.match(keepBoth.stdout, /Kept both r-0002 and r-0003/);
  const activeAfterKeep = JSON.parse(t.run(['list', '--json']).stdout);
  assert.deepEqual(activeAfterKeep.map((rule) => rule.id), ['r-0001', 'r-0002', 'r-0003']);
  const keepDecisions = t.events().filter((event) => event.type === 'conflict.decided');
  assert.equal(keepDecisions.length, 2);
  assert.ok(keepDecisions.every((event) => event.decision === 'keep-both'));
  assert.equal(t.events().filter((event) => event.type === 'rule.superseded').length, 0);

  const mixedCandidate = t.run([
    'candidate',
    'Rule four.',
    '--category',
    'workflow',
    '--quote',
    'rule four quote',
    '--conflicts-with',
    'r-0001,r-0002',
  ]);
  assert.equal(mixedCandidate.exitCode, 0, mixedCandidate.stderr);
  const mixed = t.run(['confirm', 'c-0002', '--supersede', 'r-0001', '--keep-both']);
  assert.equal(mixed.exitCode, 0, mixed.stderr);
  assert.match(mixed.stdout, /Superseded r-0001 with r-0004/);
  assert.match(mixed.stdout, /Kept both r-0002 and r-0004/);
  const all = JSON.parse(t.run(['list', '--all', '--json']).stdout);
  const supersededRule = all.find((rule) => rule.id === 'r-0001');
  assert.equal(supersededRule.state, 'disabled');
  assert.equal(supersededRule.superseded_by, 'r-0004');
  const activeAfterMixed = JSON.parse(t.run(['list', '--json']).stdout);
  assert.deepEqual(
    activeAfterMixed.map((rule) => rule.id),
    ['r-0002', 'r-0003', 'r-0004'],
  );
});

test('conflict targets must be active rules in the same scope; --keep-both requires declared conflicts', () => {
  const t = makeEnv();
  t.run(['init']);
  const project = path.join(t.root, 'project');
  fs.mkdirSync(project, { recursive: true });
  t.run(['add', 'Global rule.', '--category', 'workflow']);
  const projectRule = t.run([
    'add',
    'Project rule.',
    '--category',
    'workflow',
    '--scope',
    'project',
    '--project',
    project,
  ]);
  assert.equal(projectRule.exitCode, 0, projectRule.stderr);

  const crossScopeAdd = t.run([
    'add',
    'Another project rule.',
    '--category',
    'workflow',
    '--scope',
    'project',
    '--project',
    project,
    '--conflicts-with',
    'r-0001',
  ]);
  assert.equal(crossScopeAdd.exitCode, 1);
  assert.match(crossScopeAdd.stderr, /different scope/);

  const crossScopeCandidate = t.run([
    'candidate',
    'Another project rule.',
    '--category',
    'workflow',
    '--scope',
    'project',
    '--project',
    project,
    '--quote',
    'project quote',
    '--conflicts-with',
    'r-0001',
  ]);
  assert.equal(crossScopeCandidate.exitCode, 1);
  assert.match(crossScopeCandidate.stderr, /different scope/);

  const missing = t.run(['add', 'Unknown conflict.', '--conflicts-with', 'r-9999']);
  assert.equal(missing.exitCode, 1);
  assert.match(missing.stderr, /Conflict target not found: r-9999/);

  const keepWithoutIds = t.run(['add', 'Keep both with nobody.', '--keep-both']);
  assert.equal(keepWithoutIds.exitCode, 1);
  assert.match(keepWithoutIds.stderr, /--keep-both requires conflict ids/);

  t.run(['candidate', 'No conflict candidate.', '--quote', 'no conflict quote']);
  const keepWithoutConflicts = t.run(['confirm', 'c-0001', '--keep-both']);
  assert.equal(keepWithoutConflicts.exitCode, 1);
  assert.match(keepWithoutConflicts.stderr, /has no conflicts; --keep-both is not needed/);

  const disabled = t.run(['disable', 'r-0001']);
  assert.equal(disabled.exitCode, 0, disabled.stderr);
  const inactiveTarget = t.run(['add', 'Conflict with disabled.', '--conflicts-with', 'r-0001']);
  assert.equal(inactiveTarget.exitCode, 1);
  assert.match(inactiveTarget.stderr, /Conflict target r-0001 is not active/);
});
