import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../dist/cli.js';
import { parseDocument, serializeDocument } from '../dist/frontmatter.js';

function makeEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-test-'));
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

test('init creates storage, is idempotent, and does not touch targets', () => {
  const t = makeEnv();
  const first = t.run(['init']);
  assert.equal(first.exitCode, 0, first.stderr);
  assert.match(first.stdout, /Initialized Tailor home/);
  for (const dir of ['rules', 'candidates', 'legacy', 'reports']) {
    assert.ok(fs.statSync(path.join(t.home, dir)).isDirectory());
  }
  assert.ok(fs.existsSync(path.join(t.home, 'config.json')));
  assert.ok(!fs.existsSync(path.join(t.userHome, '.dsh', 'AGENTS.md')));

  const second = t.run(['init']);
  assert.equal(second.exitCode, 0);
  assert.match(second.stdout, /already initialized/);
  assert.equal(t.events().filter((event) => event.type === 'init').length, 1);
});

test('add, list, show, disable, enable: explicit rules with provenance and duplicate rejection', () => {
  const t = makeEnv();
  t.run(['init']);

  const added = t.run([
    'add',
    'Answer with the conclusion first, then details.',
    '--category',
    'communication',
    '--source-quote',
    'please answer briefly first',
  ]);
  assert.equal(added.exitCode, 0, added.stderr);
  assert.match(added.stdout, /Added r-0001/);

  const listed = t.run(['list', '--json']);
  assert.equal(listed.exitCode, 0, listed.stderr);
  const rules = JSON.parse(listed.stdout);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].id, 'r-0001');
  assert.equal(rules[0].state, 'active');
  assert.equal(rules[0].category, 'communication');
  assert.equal(rules[0].source.kind, 'manual');
  assert.equal(rules[0].source.quote, 'please answer briefly first');

  const duplicate = t.run(['add', 'Answer with the conclusion first, then details.']);
  assert.equal(duplicate.exitCode, 1);
  assert.match(duplicate.stderr, /already exists/);

  const missingQuote = t.run(['add', 'Never do that.', '--source-agent', 'dsh']);
  assert.equal(missingQuote.exitCode, 1);
  assert.match(missingQuote.stderr, /requires --source-quote/);

  const show = t.run(['show', 'r-0001']);
  assert.equal(show.exitCode, 0, show.stderr);
  assert.match(show.stdout, /source\.quote: please answer briefly first/);

  const disabled = t.run(['disable', 'r-0001']);
  assert.equal(disabled.exitCode, 0, disabled.stderr);
  assert.equal(JSON.parse(t.run(['list', '--json']).stdout).length, 0);
  assert.equal(JSON.parse(t.run(['list', '--all', '--json']).stdout)[0].state, 'disabled');

  const enabled = t.run(['enable', 'r-0001']);
  assert.equal(enabled.exitCode, 0, enabled.stderr);
  assert.equal(JSON.parse(t.run(['list', '--json']).stdout)[0].state, 'active');

  const types = t.events().map((event) => event.type);
  assert.deepEqual(
    types.filter((type) => type.startsWith('rule.')),
    ['rule.added', 'rule.disabled', 'rule.enabled'],
  );
});

test('candidate is physically separate and only confirm promotes it', () => {
  const t = makeEnv();
  t.run(['init']);
  const target = path.join(t.userHome, '.dsh', 'AGENTS.md');
  const candidate = t.run([
    'candidate',
    'Use Chinese in replies.',
    '--category',
    'communication',
    '--quote',
    '回复用中文',
    '--agent',
    'dsh',
  ]);
  assert.equal(candidate.exitCode, 0, candidate.stderr);
  assert.match(candidate.stdout, /Candidate c-0001/);
  assert.ok(fs.existsSync(path.join(t.home, 'candidates', 'c-0001.md')));
  assert.equal(JSON.parse(t.run(['list', '--json']).stdout).length, 0);
  assert.equal(
    JSON.parse(t.run(['candidates', '--json']).stdout)[0].id,
    'c-0001',
  );

  const syncBefore = t.run(['sync', '--target', 'dsh']);
  assert.equal(syncBefore.exitCode, 0, syncBefore.stderr);
  assert.ok(fs.existsSync(target));
  assert.ok(!fs.readFileSync(target, 'utf8').includes('c-0001'));
  assert.ok(!fs.readFileSync(target, 'utf8').includes('Use Chinese in replies.'));

  const confirmed = t.run(['confirm', 'c-0001']);
  assert.equal(confirmed.exitCode, 0, confirmed.stderr);
  assert.match(confirmed.stdout, /Confirmed c-0001 as r-0001/);
  assert.ok(!fs.existsSync(path.join(t.home, 'candidates', 'c-0001.md')));
  assert.ok(fs.existsSync(path.join(t.home, 'rules', 'r-0001.md')));
  const ruleList = JSON.parse(t.run(['list', '--json']).stdout);
  assert.equal(ruleList[0].id, 'r-0001');
  assert.equal(ruleList[0].source.quote, '回复用中文');
  assert.ok(ruleList[0].confirmed_at);
  assert.equal(JSON.parse(t.run(['candidates', '--json']).stdout).length, 0);

  const syncAfter = t.run(['sync', '--target', 'dsh']);
  assert.equal(syncAfter.exitCode, 0, syncAfter.stderr);
  assert.ok(fs.readFileSync(target, 'utf8').includes('- (r-0001) Use Chinese in replies.'));

  const rejectedCandidate = t.run(['candidate', 'Never use emoji.', '--quote', '不要用emoji']);
  assert.equal(rejectedCandidate.exitCode, 0, rejectedCandidate.stderr);
  const rejected = t.run(['reject', 'c-0002']);
  assert.equal(rejected.exitCode, 0, rejected.stderr);
  assert.ok(!fs.existsSync(path.join(t.home, 'candidates', 'c-0002.md')));
  const rejectedEvents = t.events().filter((event) => event.type === 'candidate.rejected');
  assert.equal(rejectedEvents.length, 1);
  assert.equal(rejectedEvents[0].text, 'Never use emoji.');

  const conflictCandidate = t.run([
    'candidate',
    'Use English in replies.',
    '--quote',
    '回复用英文',
    '--conflicts-with',
    'r-0001',
  ]);
  assert.equal(conflictCandidate.exitCode, 0, conflictCandidate.stderr);
  const confirmConflict = t.run(['confirm', 'c-0003']);
  assert.equal(confirmConflict.exitCode, 1);
  assert.match(confirmConflict.stderr, /unresolved conflicts/);
});

test('import stores legacy text and sync merges a managed block without touching handwritten content', () => {
  const t = makeEnv();
  t.run(['init']);
  const codexDir = path.join(t.userHome, '.codex');
  fs.mkdirSync(codexDir, { recursive: true });
  const legacyFile = path.join(codexDir, 'AGENTS.md');
  const legacyText = '# My old rules\n\n- Always verify commands.\n';
  fs.writeFileSync(legacyFile, legacyText, 'utf8');

  const imported = t.run(['import', legacyFile]);
  assert.equal(imported.exitCode, 0, imported.stderr);
  assert.match(imported.stdout, /Imported l-0001/);
  assert.equal(fs.readFileSync(legacyFile, 'utf8'), legacyText);
  const again = t.run(['import', legacyFile]);
  assert.equal(again.exitCode, 0, again.stderr);
  assert.match(again.stdout, /Already imported as l-0001/);
  assert.equal(fs.readdirSync(path.join(t.home, 'legacy')).length, 1);

  const target = path.join(t.userHome, '.dsh', 'AGENTS.md');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const handwritten = '# My own DSH instructions\n\nKeep this line.\n';
  fs.writeFileSync(target, handwritten, 'utf8');

  const dry = t.run(['sync', '--target', 'dsh', '--dry-run']);
  assert.equal(dry.exitCode, 0, dry.stderr);
  assert.match(dry.stdout, /Dry run/);
  assert.ok(dry.stdout.includes('+ ## Imported legacy: l-0001'));
  assert.equal(fs.readFileSync(target, 'utf8'), handwritten);
  assert.ok(!fs.existsSync(`${target}.tailor.bak`));

  const synced = t.run(['sync', '--target', 'dsh']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  const after = fs.readFileSync(target, 'utf8');
  assert.ok(after.startsWith(handwritten));
  assert.ok(after.includes('<!-- tailor:begin'));
  assert.ok(after.includes('## Imported legacy: l-0001'));
  assert.ok(after.includes('- Always verify commands.'));
  assert.ok(after.includes('<!-- tailor:end -->'));
  assert.equal(fs.readFileSync(`${target}.tailor.bak`, 'utf8'), handwritten);

  const second = t.run(['sync', '--target', 'dsh']);
  assert.equal(second.exitCode, 0, second.stderr);
  assert.match(second.stdout, /Up to date/);
  assert.equal(fs.readFileSync(target, 'utf8'), after);

  const drift = after.replace('Always verify commands.', 'Always verify commands, then test.');
  fs.writeFileSync(target, drift, 'utf8');
  const checkBad = t.run(['sync', '--target', 'dsh', '--check']);
  assert.equal(checkBad.exitCode, 1);
  assert.match(checkBad.stdout, /out of date/);

  const repaired = t.run(['sync', '--target', 'dsh']);
  assert.equal(repaired.exitCode, 0, repaired.stderr);
  assert.equal(fs.readFileSync(target, 'utf8'), after);
  const checkGood = t.run(['sync', '--target', 'dsh', '--check']);
  assert.equal(checkGood.exitCode, 0, checkGood.stderr);
  assert.match(checkGood.stdout, /up to date/);
});

test('sync refuses unpaired markers and never rewrites the file', () => {
  const t = makeEnv();
  t.run(['init']);
  t.run(['add', 'Rule one.']);
  const target = path.join(t.userHome, '.dsh', 'AGENTS.md');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const broken = 'before\n<!-- tailor:begin (generated by Tailor; edit via `tailor`, not by hand) -->\nno end marker\n';
  fs.writeFileSync(target, broken, 'utf8');
  const result = t.run(['sync', '--target', 'dsh']);
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /Unpaired Tailor managed-block markers/);
  assert.equal(fs.readFileSync(target, 'utf8'), broken);
  assert.ok(!fs.existsSync(`${target}.tailor.bak`));
});

test('legacy pack is skipped when its source path is the target file', () => {
  const t = makeEnv();
  t.run(['init']);
  const codexDir = path.join(t.userHome, '.codex');
  fs.mkdirSync(codexDir, { recursive: true });
  const file = path.join(codexDir, 'AGENTS.md');
  fs.writeFileSync(file, '- Keep this existing Codex rule.\n', 'utf8');
  t.run(['import', file]);
  t.run(['add', 'Shared rule.']);

  const synced = t.run(['sync', '--target', 'codex']);
  assert.equal(synced.exitCode, 0, synced.stderr);
  assert.match(synced.stdout, /Skipped legacy source-equals-target: l-0001/);
  const content = fs.readFileSync(file, 'utf8');
  assert.ok(content.startsWith('- Keep this existing Codex rule.\n'));
  assert.ok(content.includes('- (r-0001) Shared rule.'));
  assert.ok(!content.includes('## Imported legacy: l-0001'));

  const dsh = t.run(['sync', '--target', 'dsh', '--dry-run']);
  assert.equal(dsh.exitCode, 0, dsh.stderr);
  assert.ok(dsh.stdout.includes('+ ## Imported legacy: l-0001'));
  assert.ok(!dsh.stdout.includes('Skipped legacy'));
});

test('project rules stay out of global sync and global targets resolve from env', () => {
  const t = makeEnv();
  t.run(['init']);
  const projectDir = path.join(t.root, 'my-project');
  fs.mkdirSync(projectDir, { recursive: true });
  const projectRule = t.run([
    'add',
    'Use Chinese commit messages in this project.',
    '--scope',
    'project',
    '--project',
    projectDir,
    '--category',
    'project',
  ]);
  assert.equal(projectRule.exitCode, 0, projectRule.stderr);
  const globalRule = t.run(['add', 'Be concise.']);
  assert.equal(globalRule.exitCode, 0, globalRule.stderr);

  const listed = JSON.parse(t.run(['list', '--json']).stdout);
  const scoped = JSON.parse(t.run(['list', '--scope', 'project', '--json']).stdout);
  assert.equal(listed.length, 2);
  assert.equal(scoped.length, 1);
  assert.equal(scoped[0].project_path, projectDir);

  const customDsh = path.join(t.root, 'custom-dsh');
  const customEnv = { ...t.env, DSH_HOME: customDsh };
  const synced = t.run(['sync', '--target', 'dsh'], { env: customEnv });
  assert.equal(synced.exitCode, 0, synced.stderr);
  const content = fs.readFileSync(path.join(customDsh, 'AGENTS.md'), 'utf8');
  assert.ok(content.includes('- (r-0002) Be concise.'));
  assert.ok(!content.includes('Use Chinese commit messages in this project.'));

  const globalBeforeProjectSync = fs.readFileSync(path.join(customDsh, 'AGENTS.md'), 'utf8');
  const projectSync = t.run(['sync', '--project', projectDir]);
  assert.equal(projectSync.exitCode, 0, projectSync.stderr);
  const projectContent = fs.readFileSync(path.join(projectDir, 'AGENTS.md'), 'utf8');
  assert.ok(projectContent.includes('- (r-0002) Be concise.'));
  assert.ok(projectContent.includes('- (r-0001) Use Chinese commit messages in this project.'));
  assert.ok(projectContent.includes('## Project rules (higher priority)'));
  assert.ok(projectContent.indexOf('- (r-0002) Be concise.') < projectContent.indexOf('- (r-0001) Use Chinese commit messages in this project.'));
  assert.equal(fs.readFileSync(path.join(customDsh, 'AGENTS.md'), 'utf8'), globalBeforeProjectSync);
});

test('frontmatter parser keeps bodies and reports malformed input', () => {
  const doc = parseDocument('---\nid: "r-0001"\ntags: ["a", "b"]\n---\nBody line\n');
  assert.equal(doc.meta.id, 'r-0001');
  assert.deepEqual(doc.meta.tags, ['a', 'b']);
  assert.equal(doc.body, 'Body line\n');
  const roundtrip = serializeDocument(doc.meta, doc.body);
  assert.equal(parseDocument(roundtrip).body, doc.body);
  assert.throws(() => parseDocument('no frontmatter'), /missing opening frontmatter/);
  assert.throws(() => parseDocument('---\nid: not json\n---\nbody'), /invalid JSON for frontmatter key "id"/);
  assert.throws(
    () => parseDocument('---\nid: "r-1"\nbody without closing'),
    /missing closing frontmatter delimiter|invalid frontmatter line/,
  );
});

test('a corrupt rule file fails loudly instead of being treated as empty', () => {
  const t = makeEnv();
  t.run(['init']);
  fs.writeFileSync(path.join(t.home, 'rules', 'r-0001.md'), '---\nid: "r-0001"\n---\nbody\n', 'utf8');
  const result = t.run(['list']);
  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /scope must be|missing frontmatter|invalid|frontmatter/);
  assert.ok(!fs.existsSync(path.join(t.home, 'rules', 'r-0002.md')));
});
