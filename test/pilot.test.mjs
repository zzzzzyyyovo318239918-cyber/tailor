import test from 'node:test';
import assert from 'node:assert/strict';
import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runCli } from '../dist/cli.js';
import { summarizePilot, validatePilotInput } from '../dist/pilot.js';

function makeTempPair(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-pilot-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tailorHome = path.join(root, 'tailor-home');
  const pilotHome = path.join(root, 'pilot-home');
  const env = { ...process.env, TAILOR_HOME: tailorHome, TAILOR_PILOT_HOME: pilotHome };
  return { root, tailorHome, pilotHome, env };
}

function makeFact(event = 1, extra = {}) {
  return {
    event,
    signal: 'manual-step',
    subject: 'delivery',
    state: 'omitted',
    scope: 'task',
    effect: 'experience',
    context: 'yes',
    capable: 'yes',
    authorized: 'yes',
    rule: 'none',
    counter: [],
    ...extra,
  };
}

function makeInput(extra = {}) {
  return {
    taskId: randomUUID(),
    host: 'dsh',
    category: 'development',
    hadExplicitCorrection: false,
    disruption: 'none',
    facts: [makeFact(1)],
    reviews: [{ event: 1, verdict: 'accurate', gapKind: 'rule' }],
    misses: [],
    ...extra,
  };
}

function cli(args, { env, cwd, stdin = '' }) {
  return runCli(args, {
    env,
    cwd,
    readStdin: () => stdin,
  });
}

function cliSpawn(args, { env, cwd, stdin = '' }) {
  return spawnSync(process.execPath, [path.resolve('dist/cli.js'), ...args], {
    env,
    cwd,
    input: stdin,
    encoding: 'utf8',
  });
}

function snapshotHashes(dir) {
  const out = {};
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      const rel = path.relative(dir, full).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        out[rel] = hash;
      }
    }
  }
  walk(dir);
  return out;
}

test('uninitialized pilot status/list/summary do not write files and report N/A rates', t => {
  const { root, pilotHome, env } = makeTempPair(t);

  const st = cli(['pilot', 'status', '--json'], { env, cwd: root });
  assert.equal(st.exitCode, 0);
  const stData = JSON.parse(st.stdout);
  assert.equal(stData.initialized, false);
  assert.equal(stData.taskCount, 0);

  const list = cli(['pilot', 'list', '--json'], { env, cwd: root });
  assert.equal(list.exitCode, 0);
  assert.deepEqual(JSON.parse(list.stdout).observations, []);

  const sumJson = cli(['pilot', 'summary', '--json'], { env, cwd: root });
  assert.equal(sumJson.exitCode, 0);
  const sum = JSON.parse(sumJson.stdout);
  assert.equal(sum.findings.accuracyRate, null);
  assert.equal(sum.findings.falsePositiveRate, null);
  assert.equal(sum.misses.missRate, null);
  assert.equal(sum.readiness, 'insufficient-samples');

  const sumText = cli(['pilot', 'summary'], { env, cwd: root });
  assert.equal(sumText.exitCode, 0);
  assert.match(sumText.stdout, /Accuracy rate: N\/A/);
  assert.match(sumText.stdout, /Formal rules touched: 0/);

  assert.equal(fs.existsSync(pilotHome), false);
});

test('isolation guardrails block Tailor home overlap, formal markers, and --home flag', t => {
  const { root, tailorHome, pilotHome, env } = makeTempPair(t);
  fs.mkdirSync(tailorHome, { recursive: true });
  fs.writeFileSync(path.join(tailorHome, 'config.json'), '{}');

  const nested = path.join(tailorHome, 'pilot');
  for (const bad of [tailorHome, nested, root]) {
    const res = cli(['pilot', 'status', '--pilot-home', bad, '--json'], { env, cwd: root });
    assert.equal(res.exitCode, 1);
    assert.match(res.stderr, /must stay isolated/);
  }

  for (const marker of ['config.json', 'events.jsonl', 'rules', 'candidates', 'legacy']) {
    const markedDir = path.join(root, `marked-${marker}`);
    fs.mkdirSync(markedDir, { recursive: true });
    if (marker.includes('.')) {
      fs.writeFileSync(path.join(markedDir, marker), '{}');
    } else {
      fs.mkdirSync(path.join(markedDir, marker));
    }
    const res = cli(['pilot', 'status', '--pilot-home', markedDir], { env, cwd: root });
    assert.equal(res.exitCode, 1);
    assert.match(res.stderr, /must stay isolated/);
  }

  // Reject both leading and trailing --home
  const lead = cli(['--home', tailorHome, 'pilot', 'status'], { env, cwd: root });
  assert.equal(lead.exitCode, 1);
  assert.match(lead.stderr, /--pilot-home/);

  const trail = cli(['pilot', 'status', '--home', tailorHome], { env, cwd: root });
  assert.equal(trail.exitCode, 1);
  assert.match(trail.stderr, /--pilot-home/);

  const eq = cli(['pilot', 'status', `--home=${tailorHome}`], { env, cwd: root });
  assert.equal(eq.exitCode, 1);
  assert.match(eq.stderr, /--pilot-home/);

  assert.equal(fs.existsSync(pilotHome), false);
});

test('privacy and closed-vocabulary validation rejects raw text without echoing probes', t => {
  const { root, pilotHome, env } = makeTempPair(t);
  const probe = 'SECRET_PROBE_123';

  const badInputs = [
    makeInput({ quote: probe }),
    makeInput({ note: probe }),
    makeInput({ text: probe }),
    makeInput({ path: `/tmp/${probe}` }),
    makeInput({ host: probe }),
    makeInput({ category: probe }),
    makeInput({ disruption: probe }),
    makeInput({ taskId: probe }),
    makeInput({ facts: [makeFact(1, { raw: probe })] }),
    makeInput({ facts: [makeFact(1, { subject: probe })] }),
    // Verdict / gapKind / falsePositiveKind consistency
    makeInput({ reviews: [{ event: 1, verdict: 'accurate', gapKind: 'none' }] }),
    makeInput({ reviews: [{ event: 1, verdict: 'accurate', gapKind: 'rule', falsePositiveKind: 'other' }] }),
    makeInput({ reviews: [{ event: 1, verdict: 'inaccurate', gapKind: 'rule' }] }),
    makeInput({ reviews: [{ event: 1, verdict: 'inaccurate', gapKind: 'none', falsePositiveKind: probe }] }),
    makeInput({ reviews: [{ event: 1, verdict: 'observe', gapKind: 'rule' }] }),
    // Invalid or duplicate event references
    makeInput({ reviews: [{ event: 2, verdict: 'accurate', gapKind: 'rule' }] }),
    makeInput({
      facts: [makeFact(1), makeFact(2)],
      reviews: [
        { event: 1, verdict: 'accurate', gapKind: 'rule' },
        { event: 1, verdict: 'inaccurate', gapKind: 'none' },
      ],
    }),
    // Invalid misses
    makeInput({ misses: [{ reason: 'vocab-gap', gapKind: 'none' }] }),
    makeInput({ misses: [{ reason: probe, gapKind: 'rule' }] }),
    makeInput({ misses: [{ reason: 'vocab-gap', gapKind: 'rule', detail: probe }] }),
  ];

  for (const payload of badInputs) {
    const res = cli(['pilot', 'record', '--json'], { env, cwd: root, stdin: JSON.stringify(payload) });
    assert.equal(res.exitCode, 1);
    assert.equal(res.stderr.includes(probe), false);
    assert.equal(res.stdout, '');
  }

  // Invalid JSON with probe
  const badJson = cli(['pilot', 'record', '--json'], { env, cwd: root, stdin: `{${probe}}` });
  assert.equal(badJson.exitCode, 1);
  assert.equal(badJson.stderr.includes(probe), false);

  // Over 64 KiB payload
  const huge = 'x'.repeat(64 * 1024 + 10);
  const tooLarge = cli(['pilot', 'record'], { env, cwd: root, stdin: huge });
  assert.equal(tooLarge.exitCode, 1);
  assert.equal(tooLarge.stderr.includes('xxxx'), false);

  // Duplicate taskId returns duplicate status without inflating count
  const fixedId = randomUUID();
  const first = cli(['pilot', 'record', '--json'], {
    env,
    cwd: root,
    stdin: JSON.stringify(makeInput({ taskId: fixedId })),
  });
  assert.equal(first.exitCode, 0);
  assert.equal(JSON.parse(first.stdout).status, 'stored');

  const dup = cli(['pilot', 'record', '--json'], {
    env,
    cwd: root,
    stdin: JSON.stringify(makeInput({ taskId: fixedId })),
  });
  assert.equal(dup.exitCode, 0);
  assert.equal(JSON.parse(dup.stdout).status, 'duplicate');
  assert.equal(cli(['pilot', 'list', '--json'], { env, cwd: root }).exitCode, 0);
  assert.equal(JSON.parse(cli(['pilot', 'list', '--json'], { env, cwd: root }).stdout).observations.length, 1);
  assert.equal(fs.existsSync(path.join(pilotHome, 'observations.json')), true);
});

test('summary computes exact rates, unreviewed/observe counts, ZHE-12 gap matrix, and readiness', () => {
  const greenObs = [
    // Task 1: 2 accurate (rule, profile:communication)
    validatePilotInput(
      makeInput({
        category: 'development',
        hadExplicitCorrection: true,
        facts: [makeFact(1), makeFact(2, { subject: 'conclusion' })],
        reviews: [
          { event: 1, verdict: 'accurate', gapKind: 'rule' },
          { event: 2, verdict: 'accurate', gapKind: 'profile:communication' },
        ],
      }),
      1000,
    ),
    // Task 2: 2 scene-only (profile:workflow, execution-gap)
    validatePilotInput(
      makeInput({
        category: 'review',
        facts: [makeFact(1), makeFact(2, { subject: 'tests', effect: 'internal' })],
        reviews: [
          { event: 1, verdict: 'scene-only', gapKind: 'profile:workflow' },
          { event: 2, verdict: 'scene-only', gapKind: 'execution-gap' },
        ],
      }),
      2000,
    ),
    // Task 3: 1 inaccurate (normal-collaboration), 1 observe, 1 unreviewed
    validatePilotInput(
      makeInput({
        category: 'research',
        facts: [makeFact(1), makeFact(2), makeFact(3)],
        reviews: [
          { event: 1, verdict: 'inaccurate', gapKind: 'none', falsePositiveKind: 'normal-collaboration' },
          { event: 2, verdict: 'observe', gapKind: 'none' },
        ],
      }),
      3000,
    ),
    // Task 4: zero findings clean task
    validatePilotInput(
      makeInput({
        category: 'delivery',
        facts: [],
        reviews: [],
        misses: [],
      }),
      4000,
    ),
    // Task 5: 3 accurate (rule, profile:communication, one-off) + 1 miss (vocab-gap, profile:decision)
    validatePilotInput(
      makeInput({
        category: 'development',
        facts: [makeFact(1), makeFact(2), makeFact(3)],
        reviews: [
          { event: 1, verdict: 'accurate', gapKind: 'rule' },
          { event: 2, verdict: 'accurate', gapKind: 'profile:communication' },
          { event: 3, verdict: 'accurate', gapKind: 'one-off' },
        ],
        misses: [{ reason: 'vocab-gap', gapKind: 'profile:decision' }],
      }),
      5000,
    ),
  ];

  // accurate=5, sceneOnly=2, inaccurate=1 -> evaluated=8, observe=1, unreviewed=1, total=10
  // misses=1 -> missDenom=5+2+1=8 -> missRate=1/8=0.125
  const s = summarizePilot(greenObs);
  assert.equal(s.tasks.total, 5);
  assert.equal(s.tasks.withExplicitCorrection, 1);
  assert.equal(s.tasks.selfReviewOnly, 4);
  assert.equal(s.tasks.withFindings, 4);
  assert.equal(s.tasks.withZeroFindings, 1);
  assert.equal(s.tasks.withMisses, 1);

  assert.equal(s.findings.total, 10);
  assert.equal(s.findings.evaluated, 8);
  assert.equal(s.findings.accurate, 5);
  assert.equal(s.findings.sceneOnly, 2);
  assert.equal(s.findings.inaccurate, 1);
  assert.equal(s.findings.observe, 1);
  assert.equal(s.findings.unreviewed, 1);
  assert.equal(s.findings.accuracyRate, 5 / 8);
  assert.equal(s.findings.partialAcceptanceRate, 2 / 8);
  assert.equal(s.findings.effectiveAcceptanceRate, 7 / 8);
  assert.equal(s.findings.falsePositiveRate, 1 / 8);
  assert.equal(s.findings.falsePositiveByKind['normal-collaboration'], 1);

  assert.equal(s.misses.total, 1);
  assert.equal(s.misses.tasksWithMisses, 1);
  assert.equal(s.misses.missRate, 1 / 8);
  assert.equal(s.misses.byReason['vocab-gap'], 1);

  assert.equal(s.gaps.total, 8);
  assert.equal(s.gaps.byKind.rule, 2);
  assert.equal(s.gaps.byKind.executionGap, 1);
  assert.equal(s.gaps.byKind.oneOff, 1);
  assert.equal(s.gaps.byKind.profileTotal, 4);
  assert.equal(s.gaps.profileDimensions.communication, 2);
  assert.equal(s.gaps.profileDimensions.workflow, 1);
  assert.equal(s.gaps.profileDimensions.decision, 1);
  assert.equal(s.gaps.profileDimensions.risk, 0);
  assert.equal(s.readiness, 'green');
  assert.deepEqual(s.stopLossAlerts, []);

  // Yellow readiness: accuracy 0.5, effective 0.75, fp 0.25
  const yellowObs = [];
  for (let i = 0; i < 4; i++) {
    yellowObs.push(
      validatePilotInput(
        makeInput({
          facts: [makeFact(1), makeFact(2)],
          reviews: [
            { event: 1, verdict: 'accurate', gapKind: 'rule' },
            { event: 2, verdict: 'scene-only', gapKind: 'rule' },
          ],
        }),
        i + 1,
      ),
    );
  }
  yellowObs.push(
    validatePilotInput(
      makeInput({
        facts: [makeFact(1), makeFact(2)],
        reviews: [
          { event: 1, verdict: 'inaccurate', gapKind: 'none', falsePositiveKind: 'speculation' },
          { event: 2, verdict: 'inaccurate', gapKind: 'none', falsePositiveKind: 'speculation' },
        ],
      }),
      5,
    ),
  );
  // Wait: acc=4/10=0.4, eff=8/10=0.8, fp=2/10=0.2 -> yellow
  assert.equal(summarizePilot(yellowObs).readiness, 'yellow');

  // Red readiness + consecutive-high-fp + high-disruption + sample-cap-reached
  const redObs = [];
  for (let i = 0; i < 10; i++) {
    redObs.push(
      validatePilotInput(
        makeInput({
          disruption: i === 0 ? 'high' : 'low',
          facts: [makeFact(1)],
          reviews: [{ event: 1, verdict: 'inaccurate', gapKind: 'none', falsePositiveKind: 'required-review' }],
        }),
        i + 1,
      ),
    );
  }
  const redSummary = summarizePilot(redObs);
  assert.equal(redSummary.readiness, 'red');
  assert.ok(redSummary.stopLossAlerts.includes('consecutive-high-fp'));
  assert.ok(redSummary.stopLossAlerts.includes('high-disruption'));
  assert.ok(redSummary.stopLossAlerts.includes('sample-cap-reached'));
});

test('stale lock, pending file, corrupted snapshot, and symlinked file fail safely', t => {
  const { root, pilotHome, env } = makeTempPair(t);

  // Store valid entry first
  const ok = cli(['pilot', 'record', '--json'], { env, cwd: root, stdin: JSON.stringify(makeInput()) });
  assert.equal(ok.exitCode, 0);
  const obsFile = path.join(pilotHome, 'observations.json');
  const originalContent = fs.readFileSync(obsFile, 'utf8');

  // Stale lock blocks record
  const lockDir = path.join(pilotHome, '.lock');
  fs.mkdirSync(lockDir);
  const lockedRes = cli(['pilot', 'record', '--json'], { env, cwd: root, stdin: JSON.stringify(makeInput()) });
  assert.equal(lockedRes.exitCode, 1);
  assert.match(lockedRes.stderr, /busy or interrupted/);
  fs.rmdirSync(lockDir);

  // Stale pending file blocks read and write
  const pendingFile = obsFile + '.pending';
  fs.writeFileSync(pendingFile, '{}');
  assert.equal(cli(['pilot', 'summary'], { env, cwd: root }).exitCode, 1);
  assert.equal(cli(['pilot', 'record'], { env, cwd: root, stdin: JSON.stringify(makeInput()) }).exitCode, 1);
  fs.unlinkSync(pendingFile);

  // Corrupted snapshot is rejected and never wiped
  fs.writeFileSync(obsFile, '{"broken":true}');
  const corrupt = cli(['pilot', 'summary'], { env, cwd: root });
  assert.equal(corrupt.exitCode, 1);
  assert.equal(fs.readFileSync(obsFile, 'utf8'), '{"broken":true}');

  // Restore valid file and verify symlink rejection
  fs.writeFileSync(obsFile, originalContent);
  const realTarget = path.join(root, 'outside.json');
  fs.writeFileSync(realTarget, originalContent);
  fs.unlinkSync(obsFile);
  let symlinkCreated = false;
  try {
    fs.symlinkSync(realTarget, obsFile);
    symlinkCreated = true;
  } catch {
    // Windows without symlink privilege may skip symlink creation
  }
  if (symlinkCreated) {
    const symRes = cli(['pilot', 'summary'], { env, cwd: root });
    assert.equal(symRes.exitCode, 1);
  }
});

test('full spawned CLI workflow leaves formal Tailor home byte-identical and clears cleanly', t => {
  const { root, tailorHome, pilotHome, env } = makeTempPair(t);

  // Set up synthetic formal Tailor home
  assert.equal(cliSpawn(['init'], { env, cwd: root }).status, 0);
  assert.equal(
    cliSpawn(['add', 'Lead with the conclusion', '--category', 'communication', '--source-agent', 'manual'], {
      env,
      cwd: root,
    }).status,
    0,
  );
  assert.equal(
    cliSpawn(['candidate', 'Check tests first', '--category', 'workflow', '--quote', 'synthetic quote', '--agent', 'dsh'], {
      env,
      cwd: root,
    }).status,
    0,
  );
  const before = snapshotHashes(tailorHome);
  assert.ok(Object.keys(before).length >= 3);

  // Run full pilot lifecycle via spawned CLI
  assert.equal(cliSpawn(['pilot', 'status'], { env, cwd: root }).status, 0);

  const rec1 = cliSpawn(['pilot', 'record', '--json'], {
    env,
    cwd: root,
    stdin: JSON.stringify(makeInput()),
  });
  assert.equal(rec1.status, 0);
  assert.equal(JSON.parse(rec1.stdout).status, 'stored');

  const rec2 = cliSpawn(['pilot', 'record', '--json'], {
    env,
    cwd: root,
    stdin: JSON.stringify(
      makeInput({
        facts: [],
        reviews: [],
        misses: [{ reason: 'vocab-gap', gapKind: 'profile:efficiency' }],
      }),
    ),
  });
  assert.equal(rec2.status, 0);

  const list = cliSpawn(['pilot', 'list', '--json'], { env, cwd: root });
  assert.equal(list.status, 0);
  assert.equal(JSON.parse(list.stdout).observations.length, 2);

  const sum = cliSpawn(['pilot', 'summary', '--json'], { env, cwd: root });
  assert.equal(sum.status, 0);
  const sumData = JSON.parse(sum.stdout);
  assert.equal(sumData.tasks.total, 2);
  assert.equal(sumData.misses.total, 1);
  assert.equal(sumData.gaps.profileDimensions.efficiency, 1);

  const cleared = cliSpawn(['pilot', 'clear', '--json'], { env, cwd: root });
  assert.equal(cleared.status, 0);
  assert.equal(JSON.parse(cleared.stdout).cleared, true);
  assert.equal(fs.existsSync(pilotHome), false);

  const after = snapshotHashes(tailorHome);
  assert.deepEqual(after, before);
});
