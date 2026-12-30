<div align="center">

<img src="antigravity-plugin/assets/tailor.svg" width="64" height="64" alt="Tailor logo" />

# Tailor

**Make every AI suit you.**

Confirmed, auditable, portable personal rules — plus isolated dual-zone dynamic profiles — synced across DSH, Codex, Antigravity, and Claude Code.

[![Release](https://img.shields.io/badge/release-v0.4.0-10b981?style=flat-square)](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-0a7c62?style=flat-square)](#data-layout-guardrails--limitations)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [Releases](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0) · [Plan](docs/PLAN.md) · [UI Baseline](docs/UI_REQUIREMENTS.md)

<br />

![Tailor Overview Dashboard in English](docs/images/overview-en.png)

</div>

---

## Why Tailor?

Preferences about how an AI should work end up scattered across global `AGENTS.md` / `GEMINI.md` / `CLAUDE.md` files, skills, and opaque product memory. You repeat the same corrections in every session, lose track of *why* a rule exists, and cannot carry your habits across tools.

- **Explicit rules, not silent magic** — Nothing becomes an active rule until you confirm it, and every rule keeps its provenance (`correction`, `manual`, or `self-review`), host agent, project, and timestamp.
- **Tri-host peer sync** — Syncs standard `AGENTS.md` (DSH & Codex), `GEMINI.md` (Antigravity, 24,000-byte budget), and `CLAUDE.md` (Claude Code) managed blocks in one command (`tailor sync --all`) without touching your hand-written content.
- **Local-first & zero-dependency** — Pure Node.js + TypeScript, zero runtime dependencies, no external model API calls, and no automatic session scanning.

## How it works

```mermaid
flowchart LR
  A["Session correction / silent closeout four-way routing"] --> B["Pending candidate\n(correction or self-review)"]
  B -->|"Confirm in CLI or native panel"| C["Active rule store\n(~/.tailor/)"]
  C -->|"tailor sync --all / Panel Sync Hosts"| D["Managed blocks\nDSH · Codex · Antigravity · Claude Code"]
  A -->|"correction.observed\n(user or self-review execution-gap)"| E["Growth report & prune\n(read-only)"]
  F["Isolated dual-zone profile\n(~/.tailor-profile/)"] -->|"Optional --set-profile-sync\n(independent profile blocks)"| D
  C --> G["Native panels (UI v1.9)\nDSH · Codex · Antigravity"]
  F --> G
```

## Features

### Native decision & sync consoles (UI v1.9)

Manage Tailor natively in **DSH Desktop**, **Codex Desktop**, and **Antigravity App**:
- **Live rule switches** — Enable or disable confirmed rules with bilingual UI (**English** / **简体中文**).
- **One-click candidate confirmation & rejection** — Confirm clean candidates, resolve conflicts explicitly (`Supersede` or `Keep Both`), or reject candidates directly in the panel.
- **One-click Sync Hosts** — Top sync-drift banner (`needsSync`) shows drifted targets and syncs all configured global managed blocks with one explicit click.
- **Mechanical guardrail badges** — Rules missed or corrected ≥ 2 times in the window display a prominent reminder to simplify or enforce via script/lint/hook.
- **Local Web fallback (`tailor ui`)** remains **strictly read-only** (`GET`-only, `405` on all non-`GET` methods).

![Tailor Rules Tab with Switches in English](docs/images/rules-en.png)

### ZHE-12 v3 dual-zone dynamic profiles & optional profile sync

The **Manual** tab uses four optional plain-text cards (`background`, `collaboration`, `cognition`, `boundaries`) stored in isolated `~/.tailor-profile/`:

- **My notes (`zone: "user"`)** — Authored by you and never overwritten by AI.
- **AI auto-profile (`zone: "ai"`)** — One objective statement updated without approval, protected by three-category guardrails (no behavioral instructions, no implicit AI constraints, no personality labels). Always editable, clearable, and restorable from history with adjacent-version diffs.
- **Independent UTF-8 quotas** — `600 B` per zone, `1,800 B` user pool + `1,800 B` AI pool (`3,600 B` total cap).
- **Optional independent sync blocks** — Off by default; enable persistently with `tailor sync --set-profile-sync user,ai` (or per-run `--with-profile` / `--with-ai-profile`, and clean up with `--remove-profile` / `--remove-ai-profile`). Writes separate `tailor-profile:begin/end` and `tailor-profile-ai:begin/end` global-only blocks without ever leaking `history` or `basis`.

![Tailor Dual-Zone Dynamic Profile in English](docs/images/profile-en.png)

### Growth loop & silent four-way closeout routing

- **`tailor correction`** records explicit user corrections (`session` / `retro`) or AI-detected `execution-gap` recurrences (`--source self-review --rule <id>` with secret & raw-quote sanitization).
- **`tailor candidate --source-kind self-review`** lets hosts silently pool a new candidate rule after avoidable rework (never auto-`add`ing active rules).
- **`tailor report --days 7`** breaks down user explicit corrections vs AI self-review execution gaps, compares recurrence rates across windows, and lists top recurring rules (not a compliance rate).
- **`tailor prune [--days 30]`** is strictly read-only across four buckets (`high_recurrence`, `pending_candidates`, `near_duplicates`, `budget` covering both DSH 64 KB and Antigravity 24,000-byte limits).
- **`tailor card`** exports active rules without provenance quotes for pasting into web chats.

## Quick start

```sh
npm ci
npm run build
npm link

tailor --version
tailor init
tailor install-skill --force
tailor install-ui --dry-run
tailor install-ui
```

### Run from source or try the isolated demo

```powershell
# Isolated end-to-end walkthrough (never touches real ~/.tailor, ~/.tailor-profile, or host configs)
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1

# Core CLI workflow
node dist/cli.js init
node dist/cli.js install-skill --force
node dist/cli.js sync --set-profile-sync user,ai
node dist/cli.js sync --all --dry-run
node dist/cli.js sync --all
node dist/cli.js doctor
node dist/cli.js report --days 7
node dist/cli.js ui
```

After `tailor install-skill --force`, start a new session in DSH, Codex, or Antigravity and say **"记下来：…"** (capture), **"复盘"** (retro), or **"周报"** (weekly review).

## Supported hosts

| Host | Entry point | Panel capabilities (UI v1.9) | Sync target & budget |
| --- | --- | --- | --- |
| **DSH Desktop** | Sidebar → **Tailor** | Rule switches, candidate confirm/reject, dual-zone profile, one-click Sync Hosts, bilingual UI | `$DSH_HOME/AGENTS.md` (64 KiB) |
| **Codex Desktop** | Plugins → Manage → Tailor → **Open settings** | Rule switches, candidate confirm/reject, dual-zone profile, one-click Sync Hosts, bilingual UI | `$CODEX_HOME/AGENTS.md` (64 KiB) |
| **Antigravity App 2.34+** | Left sidebar → Plugins → **Tailor** | Rule switches, candidate confirm/reject, dual-zone profile, one-click Sync Hosts, bilingual UI | `~/.gemini/config/GEMINI.md` / `$AGY_CONFIG_DIR/GEMINI.md` (24,000 B) |
| **Local Web (`tailor ui`)** | `http://127.0.0.1:7575` | Strictly read-only 5-tab dashboard (`GET`-only, `405` on writes) | — |
| **Claude Code (CLI sync)** | — *(panel plugin retired)* | CLI sync only | `$CLAUDE_CONFIG_DIR/CLAUDE.md` (64 KiB) |

`tailor install-ui --dry-run` checks executables and bundled assets without modifying anything. Use `tailor install-ui --apply dsh,codex,antigravity --json` for non-interactive authorization. If detection fails, set `TAILOR_DSH_BIN`, `TAILOR_CODEX_BIN`, or `TAILOR_AGY_BIN` to an absolute executable path. The fallback viewer is always `tailor ui --port 0`.

## CLI reference

| Group | Commands |
| --- | --- |
| **Rules & candidates** | `init [--git]` · `add` · `candidate [--source-kind correction\|self-review] (--quote \| --basis)` · `candidates` · `confirm <id>` · `reject <id>` · `list [--all] [--json]` · `show <id>` · `enable <id>` · `disable <id>` (`--conflicts-with`, `--supersede`, `--keep-both`) |
| **Tri-host sync & health** | `import <file>` · `sync [--target dsh\|codex\|antigravity\|claude-code \| --all] [--project <dir>] [--dry-run] [--check] [--with-profile\|--no-profile\|--remove-profile] [--with-ai-profile\|--no-ai-profile\|--remove-ai-profile]` · `sync --set-profile-sync user,ai\|user\|ai\|none` · `doctor [--target] [--project] [--json]` |
| **Growth & export** | `correction "<quote>" [--rule <id>] [--agent manual\|dsh\|codex\|antigravity\|claude-code] [--project <dir>] [--source session\|retro\|self-review]` · `report [--days 7] [--out] [--json]` · `prune [--days 30] [--json]` · `card [--project] [--out]` |
| **UI, profile & setup** | `ui [--port <n>] [--json]` · `mcp` · `user-profile status\|snapshot\|list\|ai-update\|user-save\|user-clear\|ai-save\|ai-clear\|ack-nudge` · `install-ui [--dry-run] [--apply <hosts>] [--json]` · `install-skill [--force]` |

Run `tailor --help` for full flags and usage.

## Data layout, guardrails & limitations

### Where data lives

- **Rule store**: `~/.tailor/` (`rules/`, `candidates/`, `legacy/`, `reports/`, `events.jsonl`, `config.json`). Override with `TAILOR_HOME` or `--home`.
- **Dynamic profile store**: `~/.tailor-profile/` (strictly isolated from `~/.tailor/`). Override with `TAILOR_PROFILE_HOME` or `--profile-home`.
- **Global sync targets**: `$DSH_HOME/AGENTS.md`, `$CODEX_HOME/AGENTS.md`, `$AGY_CONFIG_DIR/GEMINI.md` (default `~/.gemini/config/GEMINI.md`), and `$CLAUDE_CONFIG_DIR/CLAUDE.md`.
- **Project sync**: `tailor sync --project <dir>` writes `<dir>/AGENTS.md` (`dsh` / `codex` / `antigravity`) or `<dir>/CLAUDE.md` (`claude-code`) with global active rules plus project active rules under `## Project rules (higher priority)`.
- **Skill**: `tailor install-skill --force` installs `SKILL.md` and `PROFILE.md` to `$DSH_AGENTS_HOME/skills/tailor` (default `~/.agents/skills/tailor`).

### Safety guardrails

- **No silent rule activation** — Candidates stay physically separate until explicitly confirmed; conflicts require explicit `supersede` or `keep-both`.
- **Managed-block isolation** — `tailor sync` edits only paired managed blocks (`tailor`, `tailor-profile`, `tailor-profile-ai`), rejects reserved markers inside rule/profile bodies, refuses unpaired/nested markers, and writes a one-time `<file>.tailor.bak` backup before first modification.
- **Controlled panel gateways** — DSH enforces loopback + `Host` + `Origin` + `X-Tailor-Session` + `X-Tailor-Panel`; MCP enforces per-session random `capability` and app-only visibility; Web `tailor ui` is strictly `127.0.0.1` `GET`-only (`405` on writes) with CSP, `no-store`, and zero `innerHTML`.
- **Zero runtime dependencies & zero model API calls** — Runs locally on Node.js 20+.

## Docs

| Document | Purpose |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Repository guardrails, architecture rules, and multi-model checkpoint protocol |
| [docs/PLAN.md](docs/PLAN.md) | Product plan, data model, and architecture decisions |
| [docs/ISSUES.md](docs/ISSUES.md) | Active roadmap, completed milestones, and frozen/deferred items |
| [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md) | ZHE-12 v3 dual-zone profile contract and Stage 2 sync-block spec |
| [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md) | Cross-host UI baseline (`v1.9`) |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Automated regression, E2E, and real-device acceptance records |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution guidelines |

## Development

```powershell
npm install
npm run typecheck
npm run build
npm test
```

## License

[MIT](LICENSE)
