<div align="center">

<img src="antigravity-plugin/assets/tailor.svg" width="64" height="64" alt="Tailor logo" />

# Tailor

**Make every AI suit you.**

Confirmed, auditable, portable personal rules — plus isolated dual-zone dynamic profiles — so every AI agent works the way you do.

[![Release](https://img.shields.io/badge/release-v0.4.0-10b981?style=flat-square)](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-0a7c62?style=flat-square)](#data-layout-guardrails--limitations)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [Releases](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0) · [Plan](docs/PLAN.md) · [UI Baseline](docs/UI_REQUIREMENTS.md)

<br />

![Tailor v0.4.0 Overview Dashboard in English](docs/images/overview-en.png)

</div>

---

## Why Tailor?

Preferences about how an AI should work end up scattered across global `AGENTS.md` files, project `CLAUDE.md` files, skills, and opaque product memory. You repeat the same corrections in every session, lose track of *why* a rule exists, and cannot carry your habits across tools.

- **Explicit rules, not silent magic** — Nothing becomes an active rule until you confirm it, and every rule keeps its source quote, agent, project, and timestamp.
- **Portable across agents** — Syncs standard `AGENTS.md` / `CLAUDE.md` managed blocks without touching your hand-written content.
- **Local-first & zero-dependency** — Pure Node.js + TypeScript, zero runtime dependencies, no external model API calls, and no automatic session scanning.

## How it works

```mermaid
flowchart LR
  A["Session correction / retro"] --> B["Candidate rule\n(verbatim quote)"]
  B -->|"Explicit user confirmation"| C["Active rule store\n(~/.tailor/)"]
  C -->|"tailor sync"| D["Managed blocks\nAGENTS.md / CLAUDE.md"]
  A -->|"correction.observed"| E["Growth report & prune\n(read-only)"]
  F["Isolated dual-zone profile\n(~/.tailor-profile/)"] -.->|"Local only (no sync yet)"| G["Native panels\nDSH · Codex · Antigravity"]
  C --> G
```

## Features

### Bilingual rule management & live switches

Manage confirmed rules in **DSH Desktop**, **Codex Desktop**, and **Antigravity App**. Toggle individual rules on or off, search by keyword, scope, category, or status, and switch the UI between **English** and **简体中文** while preserving original rule text and source quotes. Rule switches update `~/.tailor/` and record audit events; run `tailor sync` separately to write target files.

![Tailor v0.4.0 Rules Tab with Switches in English](docs/images/rules-en.png)

### ZHE-12 v3 dual-zone dynamic profiles *(new in v0.4.0)*

The **Manual** tab separates personal rules from work context with four optional plain-text cards (`background`, `collaboration`, `cognition`, `boundaries`). Each card contains two independent zones inside isolated `~/.tailor-profile/`:

- **My notes (`zone: "user"`)** — Authored by you and never overwritten by AI.
- **AI auto-profile (`zone: "ai"`)** — One objective statement updated without approval, protected by three-category guardrails (no behavioral instructions, no implicit AI constraints, no personality labels). Always editable, clearable, and restorable from history.
- **Independent UTF-8 quotas** — `600 B` per zone, `1,800 B` user pool + `1,800 B` AI pool (`3,600 B` total cap).

Dynamic profiles are **local-only** in `v0.4.0` and are not yet synced into `AGENTS.md` / `CLAUDE.md` (the Stage 2 sync-block contract is finalized in [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现)).

![Tailor v0.4.0 Dual-Zone Dynamic Profile in English](docs/images/profile-en.png)

### Growth loop (`correction` / `report` / `prune`)

- `tailor correction` records an explicit `correction.observed` event (linked to an active `--rule` when recurring) without editing rules or scanning logs.
- `tailor report --days 7` adds a **Growth** section comparing recurrence rate against the previous equal-length window and listing top recurring rules. Because it relies strictly on recorded events, it is **not** a compliance rate.
- `tailor prune [--days 30]` is strictly read-only and surfaces four review buckets: `high_recurrence` (≥ 2 in window), `pending_candidates` (> `--days`), `near_duplicates` (normalized match or character-bigram Jaccard ≥ 0.75), and `budget` (> 50 active rules or DSH global block ≥ 80% of 64 KB). It never disables, merges, or deletes rules automatically.

### Also included in v0.4.0

- **ZHE-11 proactive reflection core (frozen + read-only pilot)** — L1/L2/L3 mechanisms are implemented and frozen; the 8/8 Antigravity read-only pilot reached `green`. Disabled by default with no daily automatic session hooks.
- **Local scheduling preview (`tailor schedule`)** — Keyword-based effort recommendations (`auto` / `low` / `medium` / `high` / `xhigh`), optional `--child` delegation text, and new/existing thread validation with zero writes or network calls.
- **Plain-text rule card (`tailor card`)** — Exports active rules without source quotes for quick pasting into web chats (an early preview, not a browser integration).

## Quick start

### Install v0.4.0

Requires **Node.js 20+** and npm. Download [tailor-0.4.0.tgz](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/download/v0.4.0/tailor-0.4.0.tgz). If you use DSH Desktop, open it once and quit it fully before installing.

```sh
npm install --global ./tailor-0.4.0.tgz
tailor --version
tailor init
tailor install-ui --dry-run
tailor install-ui
```

Verify `tailor --version` prints `0.4.0`. Approve the hosts you want in `install-ui`, then reopen them and follow the host table below.

To install from source instead of the tarball:

```sh
npm ci
npm run build
npm link
```

### Run from source or try the isolated demo

```powershell
# Isolated end-to-end walkthrough (never touches real ~/.tailor, ~/.dsh, ~/.codex, or ~/.claude)
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1

# Core CLI workflow
node dist/cli.js init
node dist/cli.js install-skill
node dist/cli.js import "$env:USERPROFILE\.codex\AGENTS.md"
node dist/cli.js sync --target dsh --dry-run
node dist/cli.js sync --target dsh
node dist/cli.js doctor
node dist/cli.js report --days 7
node dist/cli.js ui
```

After `tailor install-skill`, start a new DSH session and say **"记下来：…"** (capture), **"复盘"** (retro), or **"周报"** (weekly review). Sample outputs live in [docs/examples/rule-sample.md](docs/examples/rule-sample.md) and [docs/examples/weekly-report.md](docs/examples/weekly-report.md).

## Supported hosts

| Host | Entry point | Capabilities | Sync target | Status |
| --- | --- | --- | --- | --- |
| **DSH Desktop** | Sidebar → **Tailor** | Rule switches, bilingual UI, isolated v3 profile | `$DSH_HOME/AGENTS.md` | Verified (Windows) |
| **Codex Desktop** | Plugins → Manage → Tailor → **Open settings** | Rule switches, bilingual UI, isolated v3 profile | `$CODEX_HOME/AGENTS.md` | Verified (Windows; installer requires Windows `tailor.cmd`) |
| **Antigravity App 2.34+** | Left sidebar → Plugins → **Tailor** | Rule switches, bilingual UI, isolated v3 profile | Shared store (no separate sync target) | Verified (Windows App 2.42.0) |
| **Local Web (`tailor ui`)** | `http://127.0.0.1:7575` | Read-only 5-tab dashboard | — | Automated + live HTTP checks |
| **Claude Code / Desktop** | `7: 打开 Tailor 面板` or `/tailor` | Read-only pane (SVG on rich surfaces, text in terminal) | `$CLAUDE_CONFIG_DIR/CLAUDE.md` (file-level tests) | Frozen read-only `0.2.1` |

`tailor install-ui --dry-run` checks executables and bundled assets without modifying anything. Use `tailor install-ui --apply dsh,codex,antigravity --json` for non-interactive authorization. If detection fails, set `TAILOR_DSH_BIN`, `TAILOR_CODEX_BIN`, `TAILOR_AGY_BIN`, or `TAILOR_CLAUDE_BIN` to an absolute executable path. The fallback viewer is always `tailor ui --port 0`.

<details>
<summary><b>Host-specific installation & troubleshooting</b></summary>

- **DSH** ([`dsh-plugin/README.md`](dsh-plugin/README.md)): Build first (`npm run build`), install local `dsh-plugin/` through the DSH plugin manager (use `--dsh-profile web` for Web profile). Launch Desktop once and quit it fully before installing.
- **Codex** ([`codex-plugin/README.md`](codex-plugin/README.md)): Ensure `tailor` is on `PATH`, then run `codex plugin marketplace add "<repo>\codex-plugin"` and `codex plugin add tailor@tailor-local --json`. Tailor intentionally registers only a `settings` entrypoint so Codex does not overlay its chat composer over the dashboard.
- **Antigravity** ([`antigravity-plugin/README.md`](antigravity-plugin/README.md)): Install via `tailor install-ui --apply antigravity`. On Windows, detection checks `TAILOR_AGY_BIN`, then `%LOCALAPPDATA%\agy\bin\agy.exe`, then `PATH`. If `agy` fails to create `.install-*`, check the selected binary with `tailor install-ui --dry-run --json` and see [Windows troubleshooting](antigravity-plugin/README.md#troubleshooting-on-windows). CLI and IDE surfaces do not render graphical panels.
- **Claude Code** ([`claude-plugin/README.md`](claude-plugin/README.md)): Frozen at read-only `0.2.1` (active development stopped). Register with `claude plugin marketplace add "<repo>\claude-plugin"` and `claude plugin install tailor@tailor-local`, or try one session via `claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"`.

</details>

## CLI reference

| Group | Commands |
| --- | --- |
| **Rules & confirmation** | `init [--git]` · `add` · `candidate` · `candidates` · `confirm <id>` · `reject <id>` · `list [--all] [--json]` · `show <id>` · `enable <id>` · `disable <id>` (supports `--conflicts-with`, `--supersede`, `--keep-both`) |
| **Sync & health** | `import <file>` · `sync --target dsh\|codex\|claude-code [--project <dir>] [--dry-run] [--check]` · `doctor [--target] [--project] [--json]` |
| **Growth & export** | `correction "<quote>" [--rule <id>] [--agent manual\|dsh] [--project <dir>] [--source session\|retro]` · `report [--days 7] [--out] [--json]` · `prune [--days 30] [--json]` · `profile [--out] [--json]` · `card [--project] [--out]` |
| **UI, profile & setup** | `ui [--port <n>] [--json]` · `mcp` · `user-profile ...` · `install-ui [--dry-run] [--apply <hosts>] [--json]` · `install-skill [--force]` |
| **Previews & pilot** | `schedule "<task>" [--effort <level>] [--child "<task>"] [--child-effort <level>] [--project <dir> \| --thread <uuid>] [--json]` |

Run `tailor --help` for full flags and usage.

## Data layout, guardrails & limitations

### Where data lives

- **Rule store**: `~/.tailor/` (`rules/`, `candidates/`, `legacy/`, `reports/`, `events.jsonl`, `config.json`). Override with `TAILOR_HOME` or `--home`.
- **Dynamic profile store**: `~/.tailor-profile/` (strictly isolated from `~/.tailor/`).
- **Sync targets**: `$DSH_HOME/AGENTS.md` (default `~/.dsh/AGENTS.md`), `$CODEX_HOME/AGENTS.md` (default `~/.codex/AGENTS.md`), and `$CLAUDE_CONFIG_DIR/CLAUDE.md` (default `~/.claude/CLAUDE.md`).
- **Project sync**: `tailor sync --project <dir>` writes `<dir>/AGENTS.md` (`dsh` / `codex`) or `<dir>/CLAUDE.md` (`claude-code`) containing active global rules plus that project's active rules under `## Project rules (higher priority)`. Global legacy packs stay in global files.
- **Skill**: `tailor install-skill` copies the skill into `$DSH_AGENTS_HOME/skills/tailor` (default `~/.agents/skills/tailor`).

### Safety guardrails

- **No silent rule activation** — Candidates stay physically separate until you confirm; conflicts require explicit `--supersede` or `--keep-both`.
- **Managed-block isolation** — `tailor sync` edits only its paired `tailor:begin` / `tailor:end` HTML comment block, refuses unpaired markers, and creates a one-time `<file>.tailor.bak` backup before first modification.
- **Local-only web server** — `tailor ui` binds strictly to `127.0.0.1`, has no write endpoints, rejects foreign `Host` headers (`400`) and non-`GET` methods (`405`), and ships CSP + `no-store` headers with zero external assets or `innerHTML`.
- **Zero runtime dependencies & zero model API calls** — Everything runs locally on Node.js 20+.

### Current scope & known limitations (`v0.4.0`)

- **Not yet in `v0.4.0`**: dynamic profile sync blocks (Stage 2 contract finalized, unimplemented), ZHE-11 daily automatic session hooks or real rule trials, other panel write actions (confirming candidates, editing/deleting rules, triggering sync), authentication/remote binding, auto-refresh polling, rule packs/marketplace UI, desktop shells, cloud sync, and team features.
- **ZHE-11 status**: L1/L2/L3 are frozen with an 8/8 Antigravity read-only pilot (`green`). Post-calibration protocol changes are synced to the host skill directory; the 3–5 round fresh-session retest is still pending.
- **Claude Code / Desktop**: Frozen at read-only `0.2.1` and excluded from ongoing UI acceptance. Codex and Claude Code sync have file-level test coverage; reload timing depends on each host.
- **Growth metrics**: Reflect recorded `correction.observed` events only. Missed corrections stay out of the denominator and duplicates inflate it; zero recurrence does not prove perfect compliance.
- **Platform verification**: Desktop UI checks were performed on Windows; CI verifies Node 20 / 22 / 24 on Linux.

## Why not another rule-sync tool?

Tools like [Rulesync](https://rulesync.dyoshikawa.com/guide/configuration.html) and [Ruler](https://www.npmjs.com/package/@intellectronica/ruler) distribute rules you already wrote. Tailor adds the layer they leave out: **where a rule came from, who confirmed it, how conflicts are resolved, and whether corrections keep recurring.** Research like [TellOnce](https://arxiv.org/abs/2606.13174) shows corrections can become persistent, scoped behavioral rules; Tailor turns that into an everyday, local, cross-agent workflow.

## Docs

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Repository guardrails, architecture rules, and multi-model checkpoint protocol |
| [docs/PLAN.md](docs/PLAN.md) | Product plan, data model, and architecture decisions |
| [docs/ISSUES.md](docs/ISSUES.md) | Active roadmap, completed milestones, and frozen/deferred items |
| [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md) | ZHE-12 v3 dual-zone profile contract and Stage 2 sync-block spec |
| [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md) | Cross-host UI baseline (`v1.7`) |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Automated regression and real-device acceptance records |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution guidelines |

## Development

```powershell
npm install
npm run typecheck
npm run build
npm test
```

When multiple AI models edit this repository, create a recoverable checkpoint after each coherent change:

```powershell
node scripts/checkpoint.mjs "short summary of the change"
```

This creates a local commit, an annotated `backup/<timestamp>` tag, and a full `git bundle` under `.backups/` (git-ignored) without pushing.

## License

[MIT](LICENSE)
