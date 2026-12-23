import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runCli } from '../dist/cli.js';
import { setPanelRule } from '../dist/panel-rule.js';
import { findDoc, readEvents } from '../dist/store.js';

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tailor-panel-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const env = { HOME: home, USERPROFILE: home, TAILOR_HOME: home };
  const run = (...args) => {
    const result = runCli(args, { cwd: home, env });
    assert.equal(result.exitCode, 0, result.stderr);
  };
  run('init');
  run('add', 'Keep the original wording.', '--source-quote', 'Preserve this quote.');
  return { home, run };
}

test('panel switches old and newly added rules, rejects stale edits and records each change once', t => {
  const { home, run } = fixture(t);
  const id = 'r-0001';
  const original = findDoc(home, id);
  const request = { id, enabled: false, updated: original.meta.updated };
  setPanelRule(home, request);
  setPanelRule(home, request);
  const disabled = findDoc(home, id);
  assert.equal(disabled.meta.state, 'disabled');
  assert.deepEqual(disabled.meta.source, original.meta.source);
  assert.equal(disabled.body, original.body);
  setPanelRule(home, { id, updated: disabled.meta.updated, enabled: true });
  assert.throws(() => setPanelRule(home, request), /changed/);
  assert.equal(findDoc(home, id).meta.state, 'active');
  run('add', 'Test the new rule.');
  const next = findDoc(home, 'r-0002');
  setPanelRule(home, { id: next.meta.id, updated: next.meta.updated, enabled: false });
  assert.equal(findDoc(home, 'r-0002').meta.state, 'disabled');
  const changes = readEvents(home).events.filter(e => ['rule.enabled', 'rule.disabled'].includes(e.type));
  assert.deepEqual(changes.map(e => e.id), [id, id, 'r-0002']);
});

test('panel rejects non-rules and malformed requests, and recovers from event failure', t => {
  const { home } = fixture(t);
  const original = findDoc(home, 'r-0001');
  const request = { id: original.meta.id, updated: original.meta.updated, enabled: false };
  for (const change of [{ id: 'c-0001' }, { id: '../r-0001' }, { enabled: 'yes' }, { sync: true }, { id: 'r-9999' }]) {
    assert.throws(() => setPanelRule(home, { ...request, ...change }));
  }
  const log = path.join(home, 'events.jsonl');
  fs.renameSync(log, log + '.saved');
  fs.mkdirSync(log);
  assert.throws(() => setPanelRule(home, request));
  assert.deepEqual(findDoc(home, request.id), original);
  fs.rmdirSync(log);
  fs.renameSync(log + '.saved', log);
  setPanelRule(home, request);
  assert.equal(findDoc(home, request.id).meta.state, 'disabled');
});
