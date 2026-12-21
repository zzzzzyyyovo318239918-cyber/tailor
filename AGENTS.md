# Tailor — instructions for AI coding agents

Read [docs/PLAN.md](docs/PLAN.md) (product, data model, acceptance) and [docs/ISSUES.md](docs/ISSUES.md) (the work queue) before changing code. Work an issue at a time and keep its acceptance criteria visible while implementing.

## Product in one sentence

Tailor turns a user's corrections into **confirmed, auditable, portable personal rules**, written as standard `AGENTS.md` / `CLAUDE.md` blocks, so every AI agent they use fits them better.

## v0.1 scope guardrails

- Build the **rule loop only**: rule store → candidate/confirmation → provenance → conflict resolution → sync → report.
- **Do not add** long-term memory/fact cards, skill/workflow generation, rule packs/community marketplace, write-capable UI, web-chat/browser integration, automatic session scanning, cloud sync, team features, or paid model API calls. The approved **read-only local web panel** (`tailor ui`), the **read-only DSH native panel** (`dsh-plugin/`, `docs/PLAN.md` §12.4, v0.3), and the **read-only Codex native panel** (`codex-plugin/` + `tailor mcp`, `docs/PLAN.md` §12.5, v0.3 / T-26) are in scope; any UI write action, new dependency, or new integration still needs a scope decision first.
- **No silent writes.** Candidates are not active rules. Only explicit user confirmation may create an active rule; the DSH skill must not call `tailor add` before the user picks a confirm option.
- **Never modify content outside** the `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` managed block of a target file. Never write to a target file without going through `tailor sync`. Preserve user hand-written content byte-for-byte.
- **Never auto-confirm**, never auto-disable an old rule, and never auto-supersede. A conflict is resolved only by explicit user choice (`--supersede` or `--keep-both`).
- Keep **facts and rules separate**: v0.1 stores behavior rules only. Do not turn a fact/memory request into a rule.
- Runtime dependencies stay at **zero** unless an issue explicitly changes that decision.
- **UI (v0.3) is read-only and local.** `tailor ui` binds only `127.0.0.1` (default port `7575`; `--port 0` picks a free port), writes nothing, and serves one inline HTML/CSS/JS page (`src/ui-page.ts`) plus `GET /api/state` from the CLI process (`src/ui.ts`). Do not add write endpoints, auth-free remote binding, external assets/CDNs, or a frontend build without a scope decision. Render dynamic text with DOM `textContent`, never `innerHTML`. Tests live in `test/ui.test.mjs`.
- **DSH native panel (v0.3) is read-only.** `dsh-plugin/` registers a sidebar entry and `main` panel that render the same state projection through the plugin's same-origin route `GET /tailor-dsh/api/state`; keep it GET-only, no write endpoints, no external assets, no frontend build, and never hand-edit the DSH profile (install through the DSH plugin manager). Tests live in `test/dsh-plugin.test.mjs`.
- **Codex native panel (v0.3) is read-only.** `tailor mcp` (stdio JSON-RPC, `src/mcp.ts`) exposes only `tailor.open` / `tailor.refresh` and one HTML resource built from `src/ui-page.ts`; the page talks to the host only through MCP Apps postMessage and never fetches the network directly. `codex-plugin/` is a local marketplace that registers `tailor.cmd mcp`; keep it tool-read-only (no write tools), no external assets, no frontend build, and never hand-edit Codex config (install through the Codex plugin manager). Codex caches MCP App HTML by resource URI, so `MCP_UI_RESOURCE_URI` embeds a fingerprint of `VERSION` + `UI_PAGE` + bridge (do not hard-code a static URI). Open the panel through the plugin **settings entrypoint** (`{type:'settings'}`; Codex 插件管理 → Tailor → 打开设置); do **not** register a `global` entrypoint for Tailor — Codex renders global entrypoints in its main surface with an unavoidable chat composer overlaid at the bottom (observed with Codex `26.1215.5372.0`). Keep the embedded bottom safe-area styling (`.embedded .app`, `--host-safe-bottom`) as a defensive fallback for iframe hosts. Tests live in `test/mcp.test.mjs`.

## Stack and commands

- Node.js >= 20, TypeScript ESM (`"type": "module"`, `NodeNext`), `tsc` build to `dist/`.
- CLI entry: `src/cli.ts` with shebang; bin name `tailor`, built path `dist/cli.js`.
- MCP entry: `tailor mcp` (`src/mcp.ts`, stdio JSON-RPC 2.0); Codex plugin files live in `codex-plugin/`.
- Tests: `node --test test/*.test.mjs` against the built `dist/` output. Tests must use temporary `TAILOR_HOME` and temporary target directories; never read or write the real `~/.tailor`, `~/.dsh`, `~/.codex`, or `~/.claude`.
- Run `npm run build` and `npm test` before claiming an issue done. Add `npm run typecheck` where relevant.
- Windows and POSIX paths both matter: use `node:path`, normalize project paths, and test quoting/escaping in JSON frontmatter.

## Data and CLI conventions (v0.1)

- `TAILOR_HOME` / `--home` overrides `~/.tailor`. Rules `rules/r-NNNN.md`, candidates `candidates/c-NNNN.md`, legacy packs `legacy/l-NNNN.md`, events `events.jsonl`.
- Frontmatter is `---` delimited with **JSON literals for values** (no YAML parser dependency). Keep rule files one rule per file.
- `add` is the confirmed write (manual user input or a skill call after explicit confirmation); `candidate` writes pending only; `confirm` promotes; `reject` discards; `sync` includes only `state=active` rules.
- Sync is idempotent, uses `--dry-run` / `--check`, backs up an existing target once before first modification, and refuses unpaired managed-block markers.
- CLI messages and report headings are English; rule text preserves the user's language; the DSH skill replies in the user's language.
- Do not commit generated `dist/`, `node_modules/`, or personal `~/.tailor` data.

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

<!-- tailor:begin (generated by Tailor; edit via `tailor`, not by hand) -->
## Tailor — personal rules

_Global rules below apply here; project rules in the next section take priority._

### communication
- (r-0004) 向你提问时，优先用带选项的小窗口（ask_user_question）呈现。

### workflow
- (r-0001) 回答先给结论，再给步骤
- (r-0003) 每次对话根据任务复杂度自动选择最合适的推理等级，并在适合时使用 Agent Teams 协作。

### boundary
- (r-0002) 涉及系统/环境级改动时，先说明目的、影响范围并取得批准；未经批准不改变环境。

## Project rules (higher priority)
_These project rules apply only to this project and take priority over global rules above._

### project
- (r-0005) Tailor 项目以后如果需要更好的交互，可以加一层 DSH 插件或桌面 UI 作为入口。
<!-- tailor:end -->
