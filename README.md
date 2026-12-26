# Tailor

> **Make every AI suit you.**
> Tailor turns the corrections you already make into confirmed, auditable, portable rules that any AI agent can follow.

**v0.4.0 (release candidate / preparing)** builds on v0.3.0's bilingual rule switches in DSH, Codex and Antigravity App by adding **ZHE-12 v3 dual-zone dynamic profiles** (`My notes` + `AI auto-profile`, stored in isolated `~/.tailor-profile/`, not yet synced) and the frozen **ZHE-11 proactive reflection core and isolated read-only pilot** (L1/L2/L3 frozen, 8/8 Antigravity pilot reached `green`). Choose English or 简体中文 under **Language**. Your rules, source quotes, and profile notes stay in their original language.

![Tailor rules and switches in English](docs/images/rules-en.png)

Read the initial plan in [docs/PLAN.md](docs/PLAN.md) (Chinese), the work queue in [docs/ISSUES.md](docs/ISSUES.md),
acceptance evidence in [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md), and the UI requirements baseline in [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md).
中文说明见 [README.zh-CN.md](README.zh-CN.md)。

## The problem

Your preferences about how an AI should work live everywhere — a global `AGENTS.md` in one tool, a project `CLAUDE.md` in another, a skill here, a memory there. You repeat the same corrections in every project, they drift between sessions, and nothing tells you *why* an assistant follows a rule or whether two rules contradict each other.

Memory features make it worse in a different way: they remember automatically, opaquely, and only inside one product.

## The idea

**A correction is the highest-signal input you give an agent.** Tailor helps you keep it:

1. You correct your agent in a session (or say **"记下来"** / **"复盘"**).
2. The DSH **Tailor skill** proposes a candidate rule and quotes your exact words.
3. **You confirm** — nothing becomes an active rule without your approval.
4. `tailor sync` writes a managed block into the standard `AGENTS.md` / `CLAUDE.md` files your agents already read.
5. `tailor report` gives you a weekly Markdown summary of what you learned.
6. Every explicit correction is recorded locally as an event, so the report's Growth section can show whether rules keep being corrected (recurrence) and `tailor prune` can suggest rules to revisit — it never changes rules on its own.

Every rule keeps its source: the original quote, the agent, the project, the time. Conflicts are surfaced and resolved explicitly. Disabling a rule is one command away.

This is not "the AI learns you." It is a local, inspectable rule layer that makes any AI **fit you** — and travels with you when you switch tools.

## Quick start

### Install v0.4.0 (release candidate)

Install Node.js 20 or later with npm and download [tailor-0.4.0.tgz](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/download/v0.4.0/tailor-0.4.0.tgz) once the `v0.4.0` release is published (or build from source below). If you use DSH Desktop, open it once and quit it fully. In the download directory, run the following commands.

```sh
npm install --global ./tailor-0.4.0.tgz
tailor --version
tailor init
tailor install-ui --dry-run
tailor install-ui
```

Check that the version is `0.4.0`. Approve the hosts you want, then reopen them and follow the table below. To install from a checkout, replace the first command with `npm ci`, `npm run build` and `npm link` in that order. Keep the checkout in place.

**Try a switch.** Open Rules, toggle a rule and refresh to check the saved state. Each change updates the local store and event log. To update host instructions, preview with `tailor sync --target codex --dry-run`, then remove `--dry-run` after reviewing the diff. Use `dsh` for DSH. Antigravity App manages the shared rule store and has no separate sync target.

| Host | Where to open the panel after approval |
|---|---|
| DSH | Launch Desktop once and quit fully before installing. Reopen it and select **Tailor** in the sidebar. For the Web profile pass `--dsh-profile web`. |
| Claude Code | Start a new session and press **7** or enter `/tailor`. Rich surfaces show charts and terminals use text. |
| Codex desktop | Plugins → Manage → Tailor → Open settings. Restart if needed. The current MCP launcher requires Windows and `tailor.cmd`. |
| Antigravity App 2.34+ | Select **Tailor** below Plugins in the left sidebar. Install with `tailor install-ui --apply antigravity` using `agy` or `TAILOR_AGY_BIN`. CLI and IDE have no graphical view. [Plugin instructions](antigravity-plugin/README.md). Tested on Windows App 2.42.0 using local directory installation. |

- `tailor install-ui --dry-run` checks executables and bundled assets only. An interactive terminal asks per host, with Enter to skip. Standalone `--json` and redirected input default to preview.
- For automation, `tailor install-ui --apply dsh,codex,antigravity --json` authorizes just the named hosts. Tailor uses official managers to register local plugins, checks registration and skips existing installs. A failed target returns exit code 1 without blocking the rest. No automatic upgrades, removal or source replacement. Open the actual panel to verify rendering.
- Set `TAILOR_DSH_BIN`, `TAILOR_CLAUDE_BIN` or `TAILOR_CODEX_BIN` to an absolute CLI path if detection fails. The fallback is `tailor ui --port 0`. Rule sync and `install-skill` remain independent.

### Run the CLI from source

```powershell
npm install
npm run build
node dist/cli.js init
node dist/cli.js install-skill
node dist/cli.js import "$env:USERPROFILE\.codex\AGENTS.md"
node dist/cli.js sync --target dsh --dry-run
node dist/cli.js sync --target dsh
node dist/cli.js doctor
node dist/cli.js report --days 7
node dist/cli.js prune
node dist/cli.js ui
```

Try an isolated walkthrough (never touches your real `~/.tailor`, `~/.dsh`, `~/.codex`, or `~/.claude`):

```powershell
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1
```

Sample artifacts: [docs/examples/rule-sample.md](docs/examples/rule-sample.md) and [docs/examples/weekly-report.md](docs/examples/weekly-report.md).

What works today: `init`, `install-skill`, `import`, `add`, `candidate` / `candidates`, `confirm` / `reject`, `list`, `show`, `disable` / `enable`, explicit conflict resolution (`--conflicts-with` with `--supersede` / `--keep-both`), `sync` for `dsh`, `codex`, and `claude-code` global and project targets (with `--dry-run` and `--check`), `doctor` (`--target`, `--project`, `--json`), `report` (`--days`, `--out`, `--json`), `profile` (`--out`, `--json`), `card` (`--project`, `--out`), `correction` (`--rule`, `--agent`, `--project`, `--source`, `--json`), `prune` (`--days`, `--json`), `ui` (`--port`, `--json`), and `mcp` (stdio MCP server for the Codex plugin); the native panels live in `dsh-plugin/`, `codex-plugin/`, `antigravity-plugin/`, and `claude-plugin/`. After installing the skill, start a new DSH session and say **"记下来：…"** (capture), **"复盘"** (retro), or **"周报"** (weekly review).

`tailor card` outputs a copy-pasteable plain-Markdown rule card without source quotes; it is an early preview for V2 web-chat integration, not a web integration itself.

### Local scheduling preview

```sh
node dist/cli.js schedule "Refactor the parser" --effort medium --child "Check for deadlocks" --child-effort high
node dist/cli.js schedule "Translate the title" --project . --json
```

After building, preview a new thread in the current directory or choose an existing one with `--thread <uuid>` instead of `--project`. Local keyword rules explain each recommendation. Both effort options accept `auto` (default), `low`, `medium`, `high` or `xhigh`. Existing threads keep their effort. Only `--child` adds a delegation request to the text. The command displays the full message locally and never sends, saves or starts a task. No `init` required.

### Growth loop (v0.2)

```powershell
tailor correction "You skipped the steps again" --agent dsh                 # new correction event
tailor correction "You skipped the steps again" --rule r-0001 --agent dsh  # recurrence of an active rule
tailor report --days 7                                                     # Growth section + previous window
tailor prune                                                               # read-only review suggestions
```

- `tailor correction "<quote>" [--rule <rule-id>] [--agent manual|dsh] [--project <dir>] [--source session|retro] [--json]` appends one `correction.observed` event to `~/.tailor/events.jsonl`. It never edits rules, candidates, or sync targets. `--rule` must point to an existing **active** rule; a missing or disabled rule, or a candidate id, is rejected.
- `tailor report --days 7` adds a **Growth** section: corrections recorded in the window, recurrences (events linked to an active rule id), recurrence rate, the previous equal-length window, top recurring rules with their current state, and a prune summary. The rate uses only recorded events: missed corrections are absent from the denominator and duplicate recordings inflate it. Session logs are never scanned; this is **not** a compliance rate.
- `tailor prune [--days 30] [--json]` is read-only and exits 0. It reports four buckets: `high_recurrence` (active rules with ≥ 2 recurrences in the window, with the latest quote), `pending_candidates` (candidates untouched for more than `--days`), `near_duplicates` (active rules with the same scope and category: normalized equality or character-bigram Jaccard ≥ 0.75), and `budget` (more than 50 active rules, or the DSH global managed block ≥ 80% of its 64KB budget). It never disables, merges, deletes, or writes events; zero recurrence or a long-quiet rule is not a reason to remove it.
- The DSH skill records explicit corrections first — once per quote, silently, verbatim, never with secrets — then follows the unchanged confirm gate. "复盘" and "周报" show the Growth report and prune suggestions and ask you to choose rewrite/disable/keep for each recurring rule.

### Read-only web panel (v0.3)

```powershell
tailor ui            # http://127.0.0.1:7575
tailor ui --port 0   # pick a free port; prints the URL
```

- `tailor ui [--port <n>]` starts a local **read-only** dashboard (default port `7575`; `--port 0` picks a free port and prints the URL). `tailor ui --json` prints the same `UiState` JSON once and exits without starting a server (it is what the Claude Code pane reads). The CLI process serves one inline HTML/CSS/JS page (`src/ui-page.ts`) and `GET /api/state` from `src/ui.ts`. There are no write endpoints, no auth, no remote binding, no extra dependencies, and no external assets/CDNs; the page never uses `innerHTML`.
- The page has five tabs: Overview, Rules (search + scope/category/state filters), Growth (window, recurrence rate, top recurring rules, prune buckets, scope note), Health (doctor findings/targets, block budget, near duplicates, pending candidates, legacy packs), and Profile (active global rules by category). Everything comes from the same `buildReport` / `buildPruneReport` / `runDoctor` / `buildProfile` functions used by the CLI; state is read once per page load.
- Requests with a foreign `Host` header get 400, non-GET methods get 405 (`Allow: GET`), and responses carry `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a restrictive CSP. Press Ctrl+C to stop.

### DSH native panel (v0.3)

The dashboard is also available inside DeepSeek Harness as a native sidebar entry and panel (package `dsh-tailor-panel` in [`dsh-plugin/`](dsh-plugin/README.md)):

1. Build Tailor first: `npm run build` (the plugin reads `dist/ui.js`).
2. Install the local `dsh-plugin/` folder through DSH's plugin manager, then click **Tailor** in the DSH sidebar.
3. In DSH, Codex and Antigravity, choose **Language** to switch between English and 简体中文. Use the switches in **Rules** to update the local store and event log. Run `tailor sync` separately to update target files. The **Profile** tab also manages isolated ZHE-12 v3 dual-zone plain-text cards (`~/.tailor-profile/`), which are not yet synced.

### Codex native panel (v0.3)

The dashboard is also available inside the OpenAI Codex desktop app through a local plugin (see [`codex-plugin/README.md`](codex-plugin/README.md)):

1. Build Tailor and make sure `tailor` is on `PATH` (for example `npm run build` + `npm link`); the plugin launches `tailor.cmd mcp` (or `tailor mcp`).
2. Install the local marketplace and plugin through Codex:

   ```powershell
   codex plugin marketplace add "<repo>\codex-plugin"
   codex plugin add tailor@tailor-local --json
   ```

   If `codex` is not on `PATH`, use the `codex.exe` bundled with the desktop app (under its `app\resources\` folder).
3. Restart the Codex desktop app once if the plugin is not listed, then open **插件 / Plugins → 管理 / Manage → Tailor → 打开设置 / Open settings**. The panel renders the same Overview / Rules / Growth / Health / Profile tabs in the Codex settings surface without the chat composer (Tailor does not register a `global` entrypoint, because Codex overlays its composer on global entrypoints).
4. The dashboard uses MCP Apps messaging. Only `tailor.setRule` (rule switches in `~/.tailor/`) and `tailor.setProfile` (isolated ZHE-12 v3 dual-zone user profile actions in `~/.tailor-profile/`) change stored state.

### Claude Code native panel (v0.3, frozen read-only)

Active development on the Claude Code / Claude Desktop native panel has stopped; it remains frozen at read-only `0.2.1` and is excluded from ongoing UI acceptance.

The same read-only dashboard is also available inside Claude Code as a native pane through a local plugin (see [`claude-plugin/README.md`](claude-plugin/README.md)):

1. Build Tailor and make sure `tailor` is on `PATH` (`npm run build` + `npm link`); the pane runs `tailor ui --json`.
2. Add the local marketplace and install the plugin:

   ```powershell
   claude plugin marketplace add "<repo>\claude-plugin"
   claude plugin install tailor@tailor-local
   ```

   For a one-session trial without installing: `claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"`.
3. Start a new session (or run `/reload-plugins`). The row above the prompt shows **`7: 打开 Tailor 面板`** — press `7` in an empty prompt (or click it in the Desktop app, the VS Code chat panel, or a fullscreen terminal); `/tailor` in the command list does the same. Keys `1`–`5` switch tabs (总览 / 规则 / 成长 / 健康 / 说明书), **刷新数据** reloads the state, and **Esc** returns focus to the prompt. Claude Code mods cannot add a sidebar item or a settings entrypoint like the DSH and Codex plugins, so the band above the prompt is the visible entry (it hides while a host survey occupies the band; `/tailor` always works).
4. Requires Claude Code with mods: terminal v2.1.287+, Claude Desktop's Code tab v2.1.286+, VS Code extension chat v2.1.299+ (v2.1.304+ when the session doesn't fetch feature flags, for example on Bedrock). Hooks run whichever provider serves the model (API key, Bedrock, Vertex, Foundry, or a Claude subscription), but the pane draws only in those surfaces; `claude -p`, the Agent SDK, and Desktop WSL/SSH sessions run no drawable pane. The pane is read-only, makes no network requests of its own, uses the host's Pane elements, and adds no dependencies or frontend build. In the Desktop app and VS Code chat panel the pane is a graphical dashboard (inline SVG KPI cards, recurrence donut, category/activity charts, top-rules ranking, health tiles, injection-budget bars, source breakdown, each with an `alt` summary); the terminal keeps the text layout.

### Not in v0.4

Dynamic profile sync (`tailor sync` profile blocks — Stage 2 contract finalized in [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现), not yet implemented), ZHE-11 automatic daily-session hooks or real rule trials (still isolated read-only pilot only), other panel writes (confirming candidates, editing/deleting rules, triggering sync), authentication or remote binding, auto-refresh polling, pack/market UI, desktop shells, web-chat/browser integration, skills/workflows generation, rule packs/marketplace, automatic session scanning, cloud sync, team features, and paid model API calls. Still zero runtime dependencies and no model API calls.

### Known limitations

- Rule switches, language selection, and isolated ZHE-12 v3 dual-zone dynamic profiles (`~/.tailor-profile/`) were verified on Windows in DSH, Codex and Antigravity App. Dynamic profiles are **not** synced into `AGENTS.md` / `CLAUDE.md` yet. On Windows, Tailor checks `TAILOR_AGY_BIN`, then `%LOCALAPPDATA%\agy\bin\agy.exe`, then PATH. If agy cannot create `.install-*`, check the selected CLI with `tailor install-ui --dry-run --json` and retry with the installed CLI. [Troubleshooting](antigravity-plugin/README.md#troubleshooting-on-windows)
- ZHE-11 proactive reflection remains frozen at L1/L2/L3 with an 8/8 Antigravity read-only pilot (`green`); protocol calibration is synced to the host skill directory, while the 3–5 round post-calibration retest in a fresh session is still pending. Daily automatic session integration is not authorized.
- The Claude Code / Claude Desktop panel retains its frozen read-only `0.2.1` snapshot. Active development has ended and it is excluded from ongoing UI acceptance. File-level tests cover Codex and Claude Code sync. Each host controls when a session reloads instructions.
- Non-Windows platforms (path case/symlink checks verified on Windows; CI covers Node 20/22/24).
- Growth metrics depend on how completely corrections are recorded: missed corrections never enter the denominator, duplicate recordings inflate it, and a zero or unchanged recurrence rate can reflect under-recording rather than perfect compliance.
- The read-only web panel (`tailor ui`) is verified by automated tests and real-process HTTP checks; no manual browser walkthrough was performed in the headless environment. It remains strictly read-only, has no authentication, and must stay bound to `127.0.0.1`.

### Where the global rules are installed

- Tailor's own data lives in `~/.tailor/` (`rules/`, `candidates/`, `legacy/`, `reports/`, `events.jsonl`, `config.json`). Override it with `TAILOR_HOME` or `--home`.
- `tailor sync --target dsh` writes `$DSH_HOME/AGENTS.md` (default `~/.dsh/AGENTS.md`).
- `--target codex` writes `$CODEX_HOME/AGENTS.md` (default `~/.codex/AGENTS.md`); `--target claude-code` writes `~/.claude/CLAUDE.md` (or `$CLAUDE_CONFIG_DIR/CLAUDE.md`).
- Tailor only edits its `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` managed block. Before the first change to an existing file it copies the file to `<file>.tailor.bak`. It never writes outside the block, never syncs candidates or disabled rules, and skips a legacy pack whose source path is the target file.
- New DSH sessions read `~/.dsh/AGENTS.md`; the current session may pick it up later depending on DSH's reload timing.
- `tailor install-skill` copies the DSH skill to `$DSH_AGENTS_HOME/skills/tailor` (default `~/.agents/skills/tailor`); new DSH sessions discover it there. Use `--force` to replace an older installed copy.

### Project rules

```powershell
tailor add "Use Chinese commit messages." --scope project --project "D:\path\to\repo" --category project
tailor sync --target dsh --project "D:\path\to\repo"
```

- `tailor sync --project <dir>` writes `<dir>/AGENTS.md` for `dsh` / `codex`, or `<dir>/CLAUDE.md` for `claude-code`. The managed block contains the active global rules plus that project's active rules; project rules come last under `## Project rules (higher priority)`.
- `--dry-run` and `--check` work the same as global sync; repeated sync is idempotent, existing content outside the block is preserved, and the global target file is not touched.
- Project rules never appear in the global file. Global legacy packs stay in the global target; project blocks include rules only.
- Project paths are resolved to absolute paths; matching normalizes slashes and, on Windows, letter case.

## Roadmap for rule packs

Planned features include importing and exporting plain-text packs with provenance, reviewing proposed changes before installation and discovering packs through a Git registry. See [T-15 and T-16](docs/ISSUES.md).

## Why not another rule-sync tool?

Tools like [Rulesync](https://rulesync.dyoshikawa.com/guide/configuration.html) and [Ruler](https://www.npmjs.com/package/@intellectronica/ruler) distribute rules you already wrote. Tailor adds the part they skip: **where a rule comes from, whether it is true, who approved it, and what to do when two rules disagree.** Research like [TellOnce](https://arxiv.org/abs/2606.13174) shows corrections can become persistent, scoped behavioral rules; Tailor is the everyday, local, cross-agent product layer for that idea.

## Development

```powershell
npm install
npm run build
npm test
node dist/cli.js --help
```

When several AI models edit this repository, make a checkpoint after every coherent change:

```powershell
node scripts/checkpoint.mjs "short summary of the change"
```

`npm run checkpoint -- "short summary"` is an alias. That creates a local commit, an annotated `backup/<timestamp>` tag, and a full `git bundle` in `.backups/` (git-ignored). It does not push; push after approval. The full protocol is in [AGENTS.md](AGENTS.md).

Node.js >= 20, TypeScript, zero runtime dependencies. See [AGENTS.md](AGENTS.md) for the development guardrails, [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines, [docs/PLAN.md](docs/PLAN.md) for the design, and [docs/ISSUES.md](docs/ISSUES.md) for the issues.

## License

[MIT](LICENSE)
