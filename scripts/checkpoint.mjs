#!/usr/bin/env node
//
// Local checkpoint + backup for multi-model work.
//
//   npm run checkpoint -- "short summary of the change"
//
// Creates: a commit from the whole working tree, an annotated tag
// `backup/<YYYYMMDD-HHMMSS>`, and a full git bundle in `.backups/`.
// It never pushes. Push only after explicit user approval.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function git(args, { inherit = false } = {}) {
  const result = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: inherit ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw new Error(`git ${args.join(" ")} failed${detail ? `: ${detail}` : ""}`);
  }
  return (result.stdout || "").trim();
}

function tagExists(name) {
  const result = spawnSync("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${name}`], {
    cwd: repoRoot,
  });
  return result.status === 0;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function timestamp(date = new Date()) {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function usage() {
  console.log('Usage: npm run checkpoint -- "<short summary of the change>"');
}

function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    usage();
    return;
  }

  const status = git(["status", "--porcelain"]);
  if (!status) {
    console.log("Nothing to checkpoint: working tree is clean.");
    return;
  }

  const message =
    process.argv.slice(2).filter((arg) => arg !== "--").join(" ").trim() ||
    `checkpoint ${new Date().toISOString()}`;

  git(["add", "-A"]);

  const staged = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: repoRoot });
  if (staged.status === 0) {
    console.log("Nothing to checkpoint: no staged changes (only ignored files changed).");
    return;
  }

  git(["commit", "-m", message]);

  const stamp = timestamp();
  let tag = `backup/${stamp}`;
  let suffix = 2;
  while (tagExists(tag)) tag = `backup/${stamp}-${suffix++}`;
  git(["tag", "-a", tag, "-m", `Tailor backup: ${message}`]);

  const configuredBackupDir = (process.env.TAILOR_BACKUP_DIR || "").trim();
  const backupDir = configuredBackupDir
    ? path.resolve(repoRoot, configuredBackupDir)
    : path.join(repoRoot, ".backups");
  fs.mkdirSync(backupDir, { recursive: true });

  let bundleName = `tailor-${stamp}.bundle`;
  let bundleSuffix = 2;
  while (fs.existsSync(path.join(backupDir, bundleName))) {
    bundleName = `tailor-${stamp}-${bundleSuffix++}.bundle`;
  }
  const bundlePath = path.join(backupDir, bundleName);
  git(["bundle", "create", bundlePath, "--all"]);

  const shortHash = git(["rev-parse", "--short", "HEAD"]);
  const subject = git(["log", "-1", "--pretty=%s"]);
  console.log("Checkpoint created.");
  console.log(`  commit: ${shortHash} ${subject}`);
  console.log(`  tag:    ${tag}`);
  console.log(`  bundle: ${bundlePath}`);
  console.log("  (local only; push separately after approval)");
}

try {
  main();
} catch (error) {
  console.error(
    `checkpoint: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
