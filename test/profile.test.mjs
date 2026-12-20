import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-profile-test-'));
  const home = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = { ...process.env, TAILOR_HOME: home, USERPROFILE: userHome, HOME: userHome };
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root });
  return { root, home, userHome, env, run };
}

test('profile groups active global rules by category with source counts and excludes candidates/disabled/project rules', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const project = path.join(t.root, 'proj');
  fs.mkdirSync(project, { recursive: true });

  assert.equal(
    t.run([
      'add',
      'Lead with the conclusion.',
      '--category',
      'communication',
      '--source-agent',
      'dsh',
      '--source-quote',
      'answer first',
    ]).exitCode,
    0,
  );
  assert.equal(t.run(['add', 'Run tests before commit.', '--category', 'workflow']).exitCode, 0);
  assert.equal(t.run(['add', 'Disabled rule.', '--category', 'output']).exitCode, 0);
  assert.equal(t.run(['disable', 'r-0003']).exitCode, 0);
  assert.equal(t.run(['candidate', 'Draft rule.', '--quote', 'not confirmed']).exitCode, 0);
  assert.equal(
    t.run(['add', 'Project only rule.', '--scope', 'project', '--project', project, '--category', 'project']).exitCode,
    0,
  );

  const md = t.run(['profile']);
  assert.equal(md.exitCode, 0, md.stderr);
  assert.match(md.stdout, /# Personal AI Manual \(Tailor Profile\)/);
  assert.match(md.stdout, /not a complete memory or fact profile/);
  assert.match(md.stdout, /Active global rules: 2 \(sources: 2 — 1 correction, 1 manual, 1 quoted\)/);
  assert.ok(md.stdout.includes('## communication (1)'));
  assert.ok(md.stdout.includes('Lead with the conclusion.'));
  assert.ok(md.stdout.includes('## workflow (1)'));
  assert.ok(md.stdout.includes('Run tests before commit.'));
  assert.ok(!md.stdout.includes('Disabled rule.'));
  assert.ok(!md.stdout.includes('Draft rule.'));
  assert.ok(!md.stdout.includes('Project only rule.'));

  const outFile = path.join(t.root, 'out', 'profile.md');
  const saved = t.run(['profile', '--out', outFile]);
  assert.equal(saved.exitCode, 0, saved.stderr);
  assert.equal(fs.readFileSync(outFile, 'utf8'), md.stdout);

  const jsonRes = t.run(['profile', '--json']);
  assert.equal(jsonRes.exitCode, 0, jsonRes.stderr);
  const data = JSON.parse(jsonRes.stdout);
  assert.equal(data.totals.active_global_rules, 2);
  assert.equal(data.totals.corrections, 1);
  assert.equal(data.totals.manual, 1);
  assert.equal(data.totals.with_quote, 1);
});

test('profile handles empty initialized store cleanly', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const md = t.run(['profile']);
  assert.equal(md.exitCode, 0, md.stderr);
  assert.match(md.stdout, /_No active global rules yet\._/);
});
