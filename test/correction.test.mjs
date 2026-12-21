import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-correction-test-'));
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

function treeSnapshot(dir) {
  const result = {};
  if (!fs.existsSync(dir)) return result;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      result[`${name}/`] = treeSnapshot(full);
    } else {
      result[name] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  }
  return result;
}

function eventsFile(home) {
  return path.join(home, 'events.jsonl');
}

function readEvents(home) {
  const raw = fs.readFileSync(eventsFile(home), 'utf8');
  return raw
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line));
}

test('correction records a correction.observed event with the full contract and never changes rule files', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001
  const rulesBefore = treeSnapshot(path.join(t.home, 'rules'));
  const candidatesBefore = treeSnapshot(path.join(t.home, 'candidates'));

  const res = t.run([
    'correction',
    'You skipped the steps again',
    '--rule',
    'r-0001',
    '--agent',
    'dsh',
    '--source',
    'retro',
    '--project',
    './proj',
    '--json',
  ]);
  assert.equal(res.exitCode, 0, res.stderr);
  const event = JSON.parse(res.stdout);
  assert.equal(event.type, 'correction.observed');
  assert.equal(event.quote, 'You skipped the steps again');
  assert.equal(event.agent, 'dsh');
  assert.equal(event.source, 'retro');
  assert.equal(event.rule_id, 'r-0001');
  assert.equal(event.project, path.resolve(t.root, 'proj'));
  assert.ok(!Number.isNaN(Date.parse(event.at)));
  assert.deepEqual(Object.keys(event).sort(), ['agent', 'at', 'project', 'quote', 'rule_id', 'source', 'type']);

  const stored = readEvents(t.home);
  assert.equal(stored.length, 3); // init + rule.added + correction
  assert.deepEqual(stored[stored.length - 1], event);
  assert.deepEqual(treeSnapshot(path.join(t.home, 'rules')), rulesBefore);
  assert.deepEqual(treeSnapshot(path.join(t.home, 'candidates')), candidatesBefore);
});

test('correction accepts --quote, an omitted --rule, and defaults to manual/session; project paths normalize', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Lead with the conclusion.', '--category', 'communication']).exitCode, 0); // r-0001

  const first = t.run(['correction', '--quote', 'No rule link yet', '--json']);
  assert.equal(first.exitCode, 0, first.stderr);
  const unlinked = JSON.parse(first.stdout);
  assert.equal(unlinked.rule_id, null);
  assert.equal(unlinked.agent, 'manual');
  assert.equal(unlinked.source, 'session');
  assert.equal(unlinked.project, null);

  const relative = t.run(['correction', 'Relative project', '--rule', 'r-0001', '--project', './sub', '--json']);
  assert.equal(relative.exitCode, 0, relative.stderr);
  assert.equal(JSON.parse(relative.stdout).project, path.resolve(t.root, 'sub'));

  const normalized = t.run([
    'correction',
    'Normalized project',
    '--rule=r-0001',
    '--project',
    path.join(t.root, 'other', '..', 'sub'),
    '--json',
  ]);
  assert.equal(normalized.exitCode, 0, normalized.stderr);
  assert.equal(JSON.parse(normalized.stdout).project, path.resolve(t.root, 'sub'));
});

test('correction rejects invalid input clearly and writes nothing on failure', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Active rule.', '--category', 'workflow']).exitCode, 0); // r-0001
  assert.equal(t.run(['add', 'Rule to disable.', '--category', 'workflow']).exitCode, 0); // r-0002
  assert.equal(t.run(['disable', 'r-0002']).exitCode, 0);
  assert.equal(
    t.run(['candidate', 'Draft rule.', '--quote', 'keep this pending', '--category', 'output']).exitCode,
    0,
  ); // c-0001
  const eventsBefore = fs.readFileSync(eventsFile(t.home), 'utf8');
  const rulesBefore = treeSnapshot(path.join(t.home, 'rules'));

  const cases = [
    { argv: ['correction', '--rule', 'r-0001'], pattern: /quote/i },
    { argv: ['correction', '   ', '--rule', 'r-0001'], pattern: /quote/i },
    { argv: ['correction', '--quote', '', '--rule', 'r-0001'], pattern: /quote/i },
    { argv: ['correction', 'a', '--quote', 'b', '--rule', 'r-0001'], pattern: /not both/i },
    { argv: ['correction', 'a', 'b', '--rule', 'r-0001'], pattern: /at most one/i },
    { argv: ['correction', 'quote', '--rule', 'r-0099'], pattern: /Rule not found: r-0099/ },
    { argv: ['correction', 'quote', '--rule', 'r-0002'], pattern: /not active/i },
    { argv: ['correction', 'quote', '--rule', 'c-0001'], pattern: /active rule id|r-NNNN/i },
    { argv: ['correction', 'quote', '--rule', 'r-0001', '--agent', 'robot'], pattern: /manual.*dsh|agent/i },
    { argv: ['correction', 'quote', '--rule', 'r-0001', '--source', 'magic'], pattern: /source/i },
  ];
  for (const { argv, pattern } of cases) {
    const res = t.run(argv);
    assert.equal(res.exitCode, 1, `expected failure for ${argv.join(' ')}`);
    assert.equal(res.stdout, '', `no stdout on failure for ${argv.join(' ')}`);
    assert.match(res.stderr, pattern, `stderr for ${argv.join(' ')}: ${res.stderr}`);
  }
  assert.equal(fs.readFileSync(eventsFile(t.home), 'utf8'), eventsBefore);
  assert.deepEqual(treeSnapshot(path.join(t.home, 'rules')), rulesBefore);
});

test('correction does not create rule or candidate documents', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  assert.equal(t.run(['add', 'Only rule.', '--category', 'tooling']).exitCode, 0); // r-0001
  assert.equal(t.run(['correction', 'Dropped the tool flag', '--rule', 'r-0001']).exitCode, 0);

  const rules = fs.readdirSync(path.join(t.home, 'rules')).filter((name) => name.endsWith('.md'));
  const candidates = fs.readdirSync(path.join(t.home, 'candidates')).filter((name) => name.endsWith('.md'));
  assert.deepEqual(rules, ['r-0001.md']);
  assert.deepEqual(candidates, []);
  const stored = readEvents(t.home);
  assert.equal(stored.filter((event) => event.type === 'correction.observed').length, 1);
});
