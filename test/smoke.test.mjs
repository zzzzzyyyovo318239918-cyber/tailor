import test from 'node:test';
import assert from 'node:assert/strict';
import { main } from '../dist/cli.js';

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

test('tailor --version prints a semantic version', () => {
  const out = capture(['--version']).trim();
  assert.match(out, /^\d+\.\d+\.\d+/);
});

test('tailor --help shows usage', () => {
  const out = capture(['--help']);
  assert.match(out, /Usage:/);
});
