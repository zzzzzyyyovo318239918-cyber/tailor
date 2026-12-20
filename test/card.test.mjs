import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-card-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

test('card exports active rules without provenance quotes and excludes candidates/disabled/other projects', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const projA = path.join(t.root, 'proj-a');
  const projB = path.join(t.root, 'proj-b');
  fs.mkdirSync(projA, { recursive: true });
  fs.mkdirSync(projB, { recursive: true });

  assert.equal(
    t.run([
      'add',
      'Lead with the conclusion.',
      '--category',
      'communication',
      '--source-agent',
      'dsh',
      '--source-quote',
      'SECRET_ORIGINAL_QUOTE_NEVER_IN_CARD',
    ]).exitCode,
    0,
  );
  assert.equal(t.run(['add', 'Disabled rule.', '--category', 'workflow']).exitCode, 0);
  assert.equal(t.run(['disable', 'r-0002']).exitCode, 0);
  assert.equal(t.run(['candidate', 'Pending draft rule.', '--quote', 'not active']).exitCode, 0);
  assert.equal(
    t.run(['add', 'Project A rule.', '--scope', 'project', '--project', projA, '--category', 'project']).exitCode,
    0,
  );
  assert.equal(
    t.run(['add', 'Project B rule.', '--scope', 'project', '--project', projB, '--category', 'project']).exitCode,
    0,
  );

  const globalCard = t.run(['card']);
  assert.equal(globalCard.exitCode, 0, globalCard.stderr);
  assert.match(globalCard.stdout, /# My AI Working Rules/);
  assert.ok(globalCard.stdout.includes('Lead with the conclusion.'));
  assert.ok(!globalCard.stdout.includes('SECRET_ORIGINAL_QUOTE_NEVER_IN_CARD'));
  assert.ok(!globalCard.stdout.includes('r-0001'));
  assert.ok(!globalCard.stdout.includes('Disabled rule.'));
  assert.ok(!globalCard.stdout.includes('Pending draft rule.'));
  assert.ok(!globalCard.stdout.includes('Project A rule.'));
  assert.ok(!globalCard.stdout.includes('Project B rule.'));

  const projCard = t.run(['card', '--project', projA]);
  assert.equal(projCard.exitCode, 0, projCard.stderr);
  assert.ok(projCard.stdout.includes('Lead with the conclusion.'));
  assert.ok(projCard.stdout.includes('Project A rule.'));
  assert.ok(projCard.stdout.includes('higher priority'));
  assert.ok(!projCard.stdout.includes('Project B rule.'));
  assert.ok(!projCard.stdout.includes('Disabled rule.'));
  assert.ok(!projCard.stdout.includes('Pending draft rule.'));
  assert.ok(!projCard.stdout.includes('SECRET_ORIGINAL_QUOTE_NEVER_IN_CARD'));

  const outFile = path.join(t.root, 'out', 'card.md');
  const saved = t.run(['card', '--project', projA, '--out', outFile]);
  assert.equal(saved.exitCode, 0, saved.stderr);
  assert.equal(fs.readFileSync(outFile, 'utf8'), projCard.stdout);
});

test('card handles empty store and rejects missing project dir', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);

  const empty = t.run(['card']);
  assert.equal(empty.exitCode, 0, empty.stderr);
  assert.match(empty.stdout, /No active rules yet\./);

  const missing = t.run(['card', '--project', path.join(t.root, 'nope')]);
  assert.equal(missing.exitCode, 1);
  assert.match(missing.stderr, /Project directory does not exist/);
});
