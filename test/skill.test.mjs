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

test('REFLECT.md and PILOT.md enforce two-step rule check, four-way routing, and DSH retest runbook', () => {
  const t = makeEnv();
  const install = t.run(['install-skill']);
  assert.equal(install.exitCode, 0, install.stderr);
  const skillDir = path.join(t.agentsHome, 'skills', 'tailor');

  const reflectDoc = fs.readFileSync(path.join(skillDir, 'REFLECT.md'), 'utf8');
  // Mandatory two-step rule pre-check (in-memory inventory before constructing facts).
  assert.match(reflectDoc, /Step 1/i);
  assert.match(reflectDoc, /Step 2/i);
  assert.match(reflectDoc, /r-NNNN/);
  assert.match(reflectDoc, /followed/);
  assert.match(reflectDoc, /missed/);
  assert.match(reflectDoc, /conflict/);
  // Anti-misclassification counterexample forbidding collaboration -> rule: "missed".
  assert.match(reflectDoc, /Do not mislabel.*collaboration.*rule:\s*"missed"/i);
  // Four-Way Pain-Point Routing table.
  assert.match(reflectDoc, /Four-Way Pain-Point Routing|痛点四向分流/);
  assert.match(reflectDoc, /Rules/);
  assert.match(reflectDoc, /PROFILE\.md/);
  assert.match(reflectDoc, /Execution-Gap/i);
  assert.match(reflectDoc, /Hook/i);
  assert.match(reflectDoc, /Lint/i);
  assert.match(reflectDoc, /Test/i);

  const jsonBlocks = [...reflectDoc.matchAll(/```json\r?\n([\s\S]+?)```/g)].map((m) => JSON.parse(m[1]));
  assert.ok(jsonBlocks.length >= 2, 'REFLECT.md should contain at least 2 synthetic json examples');

  // Block 0: original synthetic example remains first and returns preview.
  const preview = t.run(['reflect'], { readStdin: () => JSON.stringify(jsonBlocks[0]) });
  assert.equal(preview.exitCode, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).findings[0].decision, 'preview');

  // Block 1: execution-gap example (rule: "missed") returns repair-execution at R0.
  const missed = t.run(['reflect'], { readStdin: () => JSON.stringify(jsonBlocks[1]) });
  assert.equal(missed.exitCode, 0, missed.stderr);
  const missedFinding = JSON.parse(missed.stdout).findings[0];
  assert.equal(missedFinding.decision, 'repair-execution');
  assert.equal(missedFinding.possibleCause, 'applicable-rule-not-executed');
  assert.equal(missedFinding.risk, 'R0');

  // Ordinary collaboration counterexample returns abstain, even if rule were mislabeled "missed".
  for (const ruleVal of ['none', 'missed']) {
    const collab = t.run(['reflect'], {
      readStdin: () =>
        JSON.stringify({
          facts: [
            {
              event: 1,
              signal: 'follow-up',
              subject: 'prerequisite',
              state: 'omitted',
              scope: 'task',
              effect: 'internal',
              context: 'yes',
              capable: 'yes',
              authorized: 'yes',
              rule: ruleVal,
              counter: ['collaboration'],
            },
          ],
        }),
    });
    assert.equal(collab.exitCode, 0, collab.stderr);
    const collabFinding = JSON.parse(collab.stdout).findings[0];
    assert.equal(collabFinding.decision, 'abstain');
    assert.equal(collabFinding.possibleCause, null);
  }

  const pilotDoc = fs.readFileSync(path.join(skillDir, 'PILOT.md'), 'utf8');
  assert.match(pilotDoc, /建议分流去向/);
  assert.match(pilotDoc, /规则/);
  assert.match(pilotDoc, /画像/);
  assert.match(pilotDoc, /漏执行/);
  assert.match(pilotDoc, /机械护栏/);
  assert.match(pilotDoc, /未入库/);
  assert.match(pilotDoc, /"host":\s*"dsh"|host:\s*"dsh"/);
  assert.match(pilotDoc, /ask_user_question/);
  assert.match(pilotDoc, /--pilot-home\s+"\$HOME\\\.tailor-pilot-dsh-r2"/);
  assert.match(pilotDoc, /not expand `~`|literal `~`/i);
});

test('pilot record and summary isolate host dsh observations without touching formal TAILOR_HOME', () => {
  const t = makeEnv();
  const pilotHome = path.join(t.root, 'pilot-dsh-r2');
  const payload = {
    taskId: '00000000-0000-4000-8000-000000000002',
    host: 'dsh',
    category: 'development',
    hadExplicitCorrection: true,
    disruption: 'none',
    facts: [
      {
        event: 1,
        signal: 'rework',
        subject: 'prerequisite',
        state: 'omitted',
        scope: 'task',
        effect: 'internal',
        context: 'yes',
        capable: 'yes',
        authorized: 'yes',
        rule: 'missed',
        counter: [],
      },
    ],
    reviews: [
      {
        event: 1,
        verdict: 'accurate',
        gapKind: 'execution-gap',
      },
    ],
    misses: [],
  };

  const rec = t.run(['pilot', 'record', '--pilot-home', pilotHome, '--json'], {
    readStdin: () => JSON.stringify(payload),
  });
  assert.equal(rec.exitCode, 0, rec.stderr);
  assert.equal(JSON.parse(rec.stdout).status, 'stored');

  const sum = t.run(['pilot', 'summary', '--pilot-home', pilotHome, '--json']);
  assert.equal(sum.exitCode, 0, sum.stderr);
  const summary = JSON.parse(sum.stdout);
  assert.equal(summary.tasks.total, 1);
  assert.equal(summary.tasks.byHost.dsh, 1);
  assert.equal(summary.tasks.byHost.antigravity, 0);
  assert.equal(summary.gaps.byKind.executionGap, 1);
  assert.equal(fs.existsSync(t.tailorHome), false);
});
