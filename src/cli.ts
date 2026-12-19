#!/usr/bin/env node
/**
 * Tailor CLI — skeleton.
 * The real implementation starts with T-01..T-03 in docs/ISSUES.md.
 */
import { pathToFileURL } from 'node:url';
import { VERSION } from './index.js';

function printHelp(): void {
  console.log(`tailor ${VERSION} — make every AI suit you

Usage:
  tailor --help
  tailor --version

This is a planning skeleton. See docs/PLAN.md and docs/ISSUES.md.`);
}

export function main(argv: string[]): void {
  if (argv.includes('--version') || argv.includes('-v')) {
    console.log(VERSION);
  } else {
    printHelp();
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main(process.argv.slice(2));
}
