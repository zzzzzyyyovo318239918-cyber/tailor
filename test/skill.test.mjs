import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-skill-test-'));
  const tailorHome = path.join(root, 'tailor-home');
  const userHome = path.join(root, 'user-home');
  const agentsHome = path.join(root, 'agents-home');
  const dshHome = path.join(root, 'dsh-home');
  fs.mkdirSync(userHome, { recursive: true });
  const env = {
    ...process.env,
    TAILOR_HOME: tailorHome,
    USERPROFILE: userHome,
    HOME: userHome,
    DSH_AGENTS_HOME: agentsHome,
    DSH_HOME: dshHome,
  };
  delete env.CODEX_HOME;
  delete env.CLAUDE_CONFIG_DIR;
  const run = (argv, options = {}) =>
    runCli(argv, { env: options.env ?? env, cwd: options.cwd ?? root, readStdin: options.readStdin });
  return { root, tailorHome, userHome, agentsHome, dshHome, env, run };
}

test('install-skill copies the bundled skill to $DSH_AGENTS_HOME/skills/tailor', () => {
  const t = makeEnv();
  const result = t.run(['install-skill']);
  assert.equal(result.exitCode, 0, result.stderr);
  assert.match(result.stdout, /Installed Tailor skill/);
  const skillFile = path.join(t.agentsHome, 'skills', 'tailor', 'SKILL.md');
  assert.ok(fs.existsSync(skillFile));
  const text = fs.readFileSync(skillFile, 'utf8');
  assert.match(text, /^---\nname: tailor\n/);
  assert.match(text, /记下来/);
  // v0.2 growth loop flow is bundled and installed with the skill.
  assert.match(text, /tailor correction "<exact quote>" --rule <rule-id> --agent dsh/);
  assert.match(text, /tailor correction "<exact quote>" --agent dsh/);
  assert.match(text, /Record each correction once/);
  assert.match(text, /tailor report --days 7/);
  assert.match(text, /tailor prune/);
  assert.match(text, /weekly review/i);
  assert.match(text, /even without a correction/);
  const protocol = fs.readFileSync(path.join(path.dirname(skillFile), 'REFLECT.md'), 'utf8');
  assert.match(protocol, /tailor reflect/);
  const sample = JSON.parse(protocol.match(/```json\n([\s\S]+?)```/)[1]);
  const preview = t.run(['reflect'], { readStdin: () => JSON.stringify(sample) });
  assert.equal(preview.exitCode, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).findings[0].decision, 'preview');
  assert.match(text, /PROFILE\.md/);
  const profileProtocol = fs.readFileSync(path.join(path.dirname(skillFile), 'PROFILE.md'), 'utf8');
  assert.match(profileProtocol, /tailor user-profile ai-update/);
  const profileSample = JSON.parse(profileProtocol.match(/```json\r?\n([\s\S]+?)```/)[1]);
  const profileUpdate = t.run(
    ['user-profile', 'ai-update', '--profile-home', path.join(t.root, 'profile-home'), '--json'],
    { readStdin: () => JSON.stringify(profileSample) },
  );
  assert.equal(profileUpdate.exitCode, 0, profileUpdate.stderr);
  const profileOut = JSON.parse(profileUpdate.stdout);
  assert.equal(profileOut.card, 'background');
  assert.equal(profileOut.zone, 'ai');
  assert.equal(profileOut.revision, 1);
  assert.equal(fs.existsSync(t.tailorHome), false);
  // v0.1 hard rules and confirmation gate are unchanged.
  assert.match(text, /Never call `tailor add` before the user explicitly chooses a confirm option/);
  assert.match(text, /Never resolve a conflict on your own/);
});

test('install-skill refuses to overwrite without --force, and --force replaces and records an event', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);
  const first = t.run(['install-skill']);
  assert.equal(first.exitCode, 0, first.stderr);

  const skillFile = path.join(t.agentsHome, 'skills', 'tailor', 'SKILL.md');
  fs.appendFileSync(skillFile, '\nLOCAL EDIT\n', 'utf8');

  const second = t.run(['install-skill']);
  assert.equal(second.exitCode, 1);
  assert.match(second.stderr, /already installed/);
  assert.match(fs.readFileSync(skillFile, 'utf8'), /LOCAL EDIT/);

  const forced = t.run(['install-skill', '--force']);
  assert.equal(forced.exitCode, 0, forced.stderr);
  assert.match(forced.stdout, /Replaced Tailor skill/);
  assert.doesNotMatch(fs.readFileSync(skillFile, 'utf8'), /LOCAL EDIT/);

  const events = fs
    .readFileSync(path.join(t.tailorHome, 'events.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const installed = events.filter((event) => event.type === 'skill.installed');
  assert.equal(installed.length, 2);
  assert.equal(installed[0].replaced, false);
  assert.equal(installed[1].replaced, true);
  assert.equal(installed[1].target, path.join(t.agentsHome, 'skills', 'tailor'));
});

test('install-skill defaults to ~/.agents/skills/tailor and works before tailor init', () => {
  const t = makeEnv();
  const env = { ...t.env };
  delete env.DSH_AGENTS_HOME;
  const result = t.run(['install-skill'], { env });
  assert.equal(result.exitCode, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(t.userHome, '.agents', 'skills', 'tailor', 'SKILL.md')));
  assert.ok(!fs.existsSync(path.join(t.tailorHome, 'events.jsonl')));
});

test('skill protocol CLI path: candidate -> confirm -> sync writes only the confirmed rule', () => {
  const t = makeEnv();
  assert.equal(t.run(['init']).exitCode, 0);

  const candidate = t.run([
    'candidate',
    'List risks before giving suggestions.',
    '--category',
    'workflow',
    '--quote',
    '先列风险，再给建议',
    '--agent',
    'dsh',
  ]);
  assert.equal(candidate.exitCode, 0, candidate.stderr);
  assert.match(candidate.stdout, /Candidate c-0001/);

  const pending = t.run(['candidates', '--json']);
  assert.equal(pending.exitCode, 0, pending.stderr);
  const parsed = JSON.parse(pending.stdout);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, 'c-0001');
  assert.equal(parsed[0].text, 'List risks before giving suggestions.');
  assert.equal(parsed[0].source.quote, '先列风险，再给建议');
  assert.equal(parsed[0].source.agent, 'dsh');

  assert.deepEqual(JSON.parse(t.run(['list', '--json']).stdout), []);
  const confirmed = t.run(['confirm', 'c-0001']);
  assert.equal(confirmed.exitCode, 0, confirmed.stderr);
  assert.match(confirmed.stdout, /c-0001/);
  assert.match(confirmed.stdout, /r-0001/);
  assert.match(t.run(['show', 'r-0001', '--json']).stdout, /先列风险，再给建议/);

  const synced = t.run(['sync', '--target', 'dsh']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  const target = path.join(t.dshHome, 'AGENTS.md');
  const text = fs.readFileSync(target, 'utf8');
  assert.match(text, /- \(r-0001\) List risks before giving suggestions\./);
  assert.equal(t.run(['sync', '--target', 'dsh', '--check']).exitCode, 0);
});
