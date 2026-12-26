import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { main } from '../dist/cli.js';
import { VERSION } from '../dist/index.js';
import * as types from '../dist/types.js';

function capture(argv) {
  const lines = [];
  const original = console.log;
  console.log = (...args) => {
    lines.push(args.join(' '));
  };
  try {
    main(argv);
  } finally {
    console.log = original;
  }
  return lines.join('\n');
}

test('tailor --version prints a semantic version matching index.ts and package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const out = capture(['--version']).trim();
  assert.match(out, /^\d+\.\d+\.\d+/);
  assert.equal(out, VERSION);
  assert.equal(out, pkg.version);
  assert.equal('VERSION' in types, false);
});

test('tailor --help shows usage', () => {
  const out = capture(['--help']);
  assert.match(out, /Usage:/);
});
