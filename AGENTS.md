# Tailor — instructions for AI coding agents

Read [docs/PLAN.md](docs/PLAN.md) (product, data model, acceptance) and [docs/ISSUES.md](docs/ISSUES.md) (the work queue) before changing code. Work an issue at a time and keep its acceptance criteria visible while implementing.

## Product in one sentence

Tailor turns a user's corrections into **confirmed, auditable, portable personal rules**, written as standard `AGENTS.md` / `CLAUDE.md` blocks, so every AI agent they use fits them better.

## v0.1 scope guardrails

- Build the **rule loop only**: rule store → candidate/confirmation → provenance → conflict resolution → sync → report.
- **Do not add** long-term memory/fact cards, skill/workflow generation, rule packs/community marketplace, write-capable UI, web-chat/browser integration, automatic session scanning, cloud sync, team features, or paid model API calls. The approved **read-only local web panel** (`tailor ui`), the **read-only DSH native panel** (`dsh-plugin/`, `docs/PLAN.md` §12.4, v0.3), the **read-only Codex native panel** (`codex-plugin/` + `tailor mcp`, `docs/PLAN.md` §12.5, v0.3 / T-26), and the **read-only Claude Code native panel** (`claude-plugin/` + `tailor ui --json`, `docs/PLAN.md` §12.7, v0.3 / T-29) are in scope; any UI write action, new dependency, or new integration still needs a scope decision first.
- **No silent writes.** Candidates are not active rules. Only explicit user confirmation may create an active rule; the DSH skill must not call `tailor add` before the user picks a confirm option.
- **Never modify content outside** the `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` managed block of a target file. Never write to a target file without going through `tailor sync`. Preserve user hand-written content byte-for-byte.
- **Never auto-confirm**, never auto-disable an old rule, and never auto-supersede. A conflict is resolved only by explicit user choice (`--supersede` or `--keep-both`).
- Keep **facts and rules separate**: v0.1 stores behavior rules only. Do not turn a fact/memory request into a rule.
- Runtime dependencies stay at **zero** unless an issue explicitly changes that decision.
- **UI (v0.3) is read-only and local.** `tailor ui` binds only `127.0.0.1` (default port `7575`; `--port 0` picks a free port), writes nothing, and serves one inline HTML/CSS/JS page (`src/ui-page.ts`) plus `GET /api/state` from the CLI process (`src/ui.ts`). `tailor ui --json` prints the same `UiState` once to stdout and exits 0 without starting a server (cannot be combined with `--port`). Do not add write endpoints, auth-free remote binding, external assets/CDNs, or a frontend build without a scope decision. Render dynamic text with DOM `textContent`, never `innerHTML`. Tests live in `test/ui.test.mjs`.
- **DSH native panel (v0.3) allows T-34 rule toggles and isolated ZHE-12 v3 profile actions only.** `dsh-plugin/` registers a sidebar entry and `main` panel that render the same state projection through the plugin's same-origin route `GET /tailor-dsh/api/state`; rule switches use `POST /tailor-dsh/api/rule` (T-34) and isolated profile actions use `POST /tailor-dsh/api/profile` (`docs/UI_REQUIREMENTS.md` v1.7, four dual-zone optional plain-text cards allowing `user-save` / `user-clear` / `ai-save` / `ai-clear` only, writes only to `~/.tailor-profile/`). Keep no external assets, no frontend build, and never hand-edit the DSH profile (install through the DSH plugin manager). Tests live in `test/dsh-plugin.test.mjs`.
- **Codex native panel (v0.3) allows T-34 rule toggles and isolated ZHE-12 v3 profile actions only.** `tailor mcp` (stdio JSON-RPC, `src/mcp.ts`) exposes `tailor.open` / `tailor.refresh`, app-only `tailor.setRule` (T-34), and app-only `tailor.setProfile` (ZHE-12 v3, `docs/UI_REQUIREMENTS.md` v1.7, user 4 actions only, isolated `~/.tailor-profile/` only), plus one HTML resource built from `src/ui-page.ts`; the page talks to the host only through MCP Apps postMessage and never fetches the network directly. `codex-plugin/` is a local marketplace that registers `tailor.cmd mcp`; keep no external assets, no frontend build, and never hand-edit Codex config (install through the Codex plugin manager). Codex caches MCP App HTML by resource URI, so `MCP_UI_RESOURCE_URI` embeds a fingerprint of `VERSION` + `UI_PAGE` + bridge (do not hard-code a static URI). Open the panel through the plugin **settings entrypoint** (`{type:'settings'}`; Codex 插件管理 → Tailor → 打开设置); do **not** register a `global` entrypoint for Tailor — Codex renders global entrypoints in its main surface with an unavoidable chat composer overlaid at the bottom (observed with Codex `26.1215.5372.0`). Keep the embedded bottom safe-area styling (`.embedded .app`, `--host-safe-bottom`) as a defensive fallback for iframe hosts. Tests live in `test/mcp.test.mjs`.
- **Claude Code native panel (v0.3, mods) is read-only.** `claude-plugin/` is a local Claude Code marketplace whose plugin registers `/tailor` and a visible **`7: 打开 Tailor 面板`** entry button in the row above the prompt through a hook module (`claude-plugin/plugins/tailor/hooks/register.js`, host mods API: `ui.render{component:"AbovePrompt"}` + `ui.render{component:"Pane"}`). The mod runs `tailor ui --json` once (no shell; Windows falls back to `cmd.exe /d /s /c tailor.cmd ui --json`) and renders the same `UiState` in a host `Pane` using `$.ui.resolve` components; in the Claude Desktop app and VS Code chat panel (where the host provides `Svg` and `e.surface !== 'terminal'`) it renders a graphical dashboard from pure inline-SVG builders in `claude-plugin/plugins/tailor/hooks/graphics.js` (no external assets, each graphic carries an `alt` summary), while the terminal keeps the text layout. Keep it read-only, no write tools, no network calls, no polling, no external assets, no frontend build, and never hand-edit `~/.claude` or Claude Code config (install through `claude plugin marketplace add` / `claude plugin install`, or `claude --plugin-dir` for a single session). `tailor ui --json` must stay identical to `GET /api/state`. Tests live in `test/ui.test.mjs` (Tailor side) and `claude-plugin/plugins/tailor/tests/tailor.test.ts` (host `claude plugin test` with `claude-code/testing`).
- **UI requirements baseline (`docs/UI_REQUIREMENTS.md`, PLAN §12.8, v1.7).** All UI work, review and acceptance follow the [UI requirements baseline](docs/UI_REQUIREMENTS.md) (v1.5/v1.6 closed; v1.7 implemented and three-host real-accepted on 2026-12-26): native visible entry per supported host; no manual `tailor ui` for panel users; clean embedding (no host chat composer or bottom overlay; adding bottom padding alone is not a fix); full page scrolling to the footer; the same five-tab IA from one `UiState`; graphical dashboards on rich surfaces with a text fallback in terminals; zero external assets, zero new runtime dependencies, no frontend build, and no hand-edited host profiles. Only T-34 explicit rule enable/disable toggles (v1.3) and ZHE-12 v3 isolated dual-zone profile actions (v1.7, `user-save` / `user-clear` / `ai-save` / `ai-clear`) are in scope on DSH / Codex / Antigravity; Web (`tailor ui`) and Claude Code remain strictly read-only. Further write-capable UI, a desktop shell, new dependencies/integrations, new hosts, and unified install / automatic host matching (UI-R-11, accepted but not yet scoped) each need a separate scope decision. Change a requirement only by updating `docs/UI_REQUIREMENTS.md` and `docs/PLAN.md` §12.8 first, with user confirmation. Acceptance requires the user's real path (real host entry → real data → key actions → scroll to bottom/screenshot); offline tests and mocks are regression evidence only. Never report an unimplemented or unverified requirement as delivered.
- **ZHE-12 v3 / UI v1.7 (delivered and three-host real-accepted, 2026-12-26).** Follow [the profile contract](docs/DYNAMIC_PROFILE.md). Rules specify required or prohibited behavior. Profiles describe work context and grant no authority. Four optional plain-text cards split into decoupled `zone: "user"` (My notes, AI never overwrites) and `zone: "ai"` (AI auto-profile, one objective statement updated via `ai-update` without approval, editable/clearable/restorable anytime with full `history`), with `version: 3` independent `revisions[card].user / .ai`. `v1/v2` stores remain strictly read-only `legacy` (no auto-migration or truncation). Enforce UTF-8 byte limits and independent pools (1–600 B per zone, ≤1,800 B user pool + ≤1,800 B AI pool, 3,600 B total cap, 1–360 B `basis`, 8 KiB per request, 1 MiB file cap), strengthened 3-category guardrail on `ai-update` only (never blocking `user-save` / `ai-save`), 3-update end-of-reply non-blocking nudge (`ack-nudge`), `textContent`/form `value` only (never `innerHTML`), no secret/sensitive quote storage, no session scanning, no bulk clear, no external model API, and no sync. A separate managed sync block (Stage 2) requires a new scope decision (defaulting to `zone: "user"` only).

## Stack and commands

- Node.js >= 20, TypeScript ESM (`"type": "module"`, `NodeNext`), `tsc` build to `dist/`.
- CLI entry: `src/cli.ts` with shebang; bin name `tailor`, built path `dist/cli.js`.
- MCP entry: `tailor mcp` (`src/mcp.ts`, stdio JSON-RPC 2.0); Codex plugin files live in `codex-plugin/`; Claude Code plugin files live in `claude-plugin/` (marketplace root, plugin at `claude-plugin/plugins/tailor/`).
- Tests: `node --test test/*.test.mjs` against the built `dist/` output. Tests must use temporary `TAILOR_HOME` and temporary target directories; never read or write the real `~/.tailor`, `~/.dsh`, `~/.codex`, or `~/.claude`.
- Run `npm run build` and `npm test` before claiming an issue done. Add `npm run typecheck` where relevant.
- Windows and POSIX paths both matter: use `node:path`, normalize project paths, and test quoting/escaping in JSON frontmatter.

## Data and CLI conventions (v0.1)

- `TAILOR_HOME` / `--home` overrides `~/.tailor`. Rules `rules/r-NNNN.md`, candidates `candidates/c-NNNN.md`, legacy packs `legacy/l-NNNN.md`, events `events.jsonl`.
- Frontmatter is `---` delimited with **JSON literals for values** (no YAML parser dependency). Keep rule files one rule per file.
- `add` is the confirmed write (manual user input or a skill call after explicit confirmation); `candidate` writes pending only; `confirm` promotes; `reject` discards; `sync` includes only `state=active` rules.
- Sync is idempotent, uses `--dry-run` / `--check`, backs up an existing target once before first modification, and refuses unpaired managed-block markers.
- CLI messages and report headings are English; rule text preserves the user's language; the DSH skill replies in the user's language.
- Do not commit generated `dist/`, `node_modules/`, personal rule or profile data, or suggestion evidence.

## Working style

- One issue, one branch/PR-sized change; state the plan before editing if the issue has design choices.
- Write tests for the behavior you add, including failure paths (bad input, duplicate rule, unresolved conflict, unpaired markers, missing target dirs).
- Update `docs/PLAN.md` when a decision changes the contract; update `docs/ISSUES.md` when an acceptance is met. Record manual/DSH acceptance evidence in `docs/ACCEPTANCE.md`.
- Prefer small, reviewable modules: storage/parser, validation, target adapters, CLI commands, report. Avoid a single giant `cli.ts`.
- Do not claim a test or verification you did not run. Note unverified items explicitly (for example, real Codex / Claude Code sessions when those CLIs are not installed).

## Checkpoint & backup protocol (multi-model work)

This repository may be edited by several AI models (DSH, Codex, Gemini, etc.). Keep every change recoverable.

- Before editing, run `git status --short`. If there are uncommitted changes you did not make, stop and report them; never overwrite, revert, or clean another model's work.
- After each coherent change (and before ending your turn), run:

  ```powershell
  node scripts/checkpoint.mjs "<short summary of the change>"
  ```

  (`npm run checkpoint -- "<summary>"` is an alias; on PowerShell use `npm.cmd` if `.ps1` execution is blocked.)
  It stages all changes, makes a local commit, creates an annotated tag `backup/<YYYYMMDD-HHMMSS>`, and writes a full git bundle to `.backups/` (git-ignored; override the folder with `TAILOR_BACKUP_DIR`).
- Do not push, force-push, rewrite history, delete tags or bundles, or discard work with `git reset --hard` / `git clean` / `git checkout` without explicit user approval. Push only after approval.
- To restore one file: `git checkout <backup-tag> -- <path>`. To inspect or restore a whole state, create a new branch from the tag: `git switch -c restore/<tag> backup/<tag>`. Prefer a new branch over rewriting `main`.
- If two models work at the same time, use separate branches or worktrees (`agent/<model>/<task>`) and merge through review. A shared working tree must be clean between handoffs.
- **Public-repo privacy:** this repository is public. Never commit personal Tailor rule text (including any `<!-- tailor:begin -->` managed block), real `~/.tailor` data, or personal absolute paths. Do not run `tailor sync` against tracked files in this checkout (for example `AGENTS.md`); if a local sync added a managed block here, remove it before committing. Use synthetic examples in docs and tests.
