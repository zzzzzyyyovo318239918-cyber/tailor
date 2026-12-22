# Tailor for Claude Code

This folder is a local Claude Code plugin marketplace that installs the **Tailor** read-only dashboard into Claude Code as a native pane built with [mods](https://code.claude.com/docs/en/plugins/mods/overview).

## What it does

- Adds a **`7: 打开 Tailor 面板`** entry button in the row above the prompt, plus a `/tailor` command, that open a **Tailor** pane (tabs: 总览 / 规则 / 成长 / 健康 / 说明书).
- Reads the same state projection as `tailor ui`, `tailor ui --json`, the DSH panel, and the Codex panel: `tailor ui --json` is run once when the pane opens and again on **刷新数据**.
- Draws the pane with the host's own Pane elements (`Box` / `Text` / `Button`), so it follows the Claude Code terminal theme and works in the terminal, the Desktop app's Code tab, and the VS Code extension chat panel.
- Never writes to `~/.tailor`, `AGENTS.md`, or any sync target, and makes no network requests of its own.

## Prerequisites

- Tailor CLI installed and on `PATH` (`tailor --version` works). In a checkout, run `npm.cmd run build` and `npm.cmd link` once.
- Claude Code with mods:
  - terminal `claude`: v2.1.287 or later;
  - Claude Desktop's Code tab: v2.1.286 or later (bundled Claude Code);
  - VS Code extension chat panel: v2.1.299 or later (v2.1.304 or later when the session doesn't fetch feature flags, for example on Amazon Bedrock).
- A Claude account or another provider Claude Code can use (for example an API key, Bedrock, Vertex, or Foundry). The pane itself doesn't call a model.
- Mods not disabled: `disableAllHooks` and an organization's `allowManagedModsOnly` stop hook modules.

Mods share the plugin with MCP servers and skills, so one installed Tailor plugin covers the CLI, Desktop Code tab, and VS Code extension. They do **not** draw in `claude -p`, the Agent SDK, Desktop WSL or SSH sessions, or most cloud sessions; hooks may still run there.

## Install

From the Tailor repository root, in a terminal:

```powershell
claude plugin marketplace add "<repo>\claude-plugin"
claude plugin install tailor@tailor-local
```

Then start a Claude Code session (or run `/reload-plugins` if a session was already open). The row above the prompt shows **`7: 打开 Tailor 面板`**: press `7` in an empty prompt, or click the button (Desktop app, VS Code chat panel, fullscreen terminal). You can also type `/tailor` in the command list.

For a one-session trial without installing:

```powershell
claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"
```

Inside a session you can also add the marketplace and install from the `/plugin` menu, or run `/plugin marketplace add <repo>\claude-plugin` followed by `/plugin install tailor@tailor-local`.

If `claude` is not on `PATH`, use the bundled `claude.exe` (for example under `%LOCALAPPDATA%\Programs\Claude Code\` or the Desktop app's resources) for the shell commands above. Do not hand-edit `~/.claude/settings.json` or the plugin cache; install, enable, and remove through the plugin manager.

## Using the pane

- **Entry point.** Claude Code's mods API has no sidebar item or settings entrypoint to register, so unlike the DSH sidebar entry and the Codex settings entry, the visible entry is a row above the prompt (`ui.render` with `component: 'AbovePrompt'`, a `Button` with `hotkey: '7'` and `plain: true`). It shows while the prompt is empty, hides while a host survey occupies the band, and disappears if the user collapses the band. `/tailor` in the command list always opens the pane.
- `/tailor` opens (or focuses) the **Tailor** pane, focused. Keys `1`–`5` switch tabs; **Tab** moves focus between buttons; **Enter** activates the focused button; **Esc** returns focus to the prompt.
- **刷新数据** re-runs `tailor ui --json` and redraws with the latest snapshot. The footer states that the pane is read-only.
- If `tailor` can't be started or returns an error, the pane shows the reason with a **重试** button. On Windows, when a bare `tailor` spawn fails, the mod retries through `cmd.exe /d /s /c tailor.cmd ui --json` (npm installs create `tailor.cmd`).
- The pane doesn't poll and doesn't auto-refresh; data is read when `/tailor` runs and when **刷新数据** is pressed. The state comes from the same `buildUiState` as `tailor ui` and the other panels.

## Files

- `.claude-plugin/marketplace.json` — local marketplace definition (`tailor-local`).
- `plugins/tailor/.claude-plugin/plugin.json` — plugin manifest and display metadata.
- `plugins/tailor/.claude-plugin/icon.png` — 512×512 icon.
- `plugins/tailor/hooks/hooks.json` — registers the hooks module (`./register.js`).
- `plugins/tailor/hooks/register.js` — the mods module: registers `/tailor`, draws the entry button above the prompt, runs `tailor ui --json`, renders the Pane.
- `plugins/tailor/tests/tailor.test.ts` — offline `claude plugin test` suite (fake process stub, sanitized fixture).
- `plugins/tailor/tests/fixtures/state.ts` — sanitized Tailor state used by the tests.
- `plugins/tailor/README.md` — plugin-level README.

## Verify locally

```powershell
claude plugin validate claude-plugin/plugins/tailor
Push-Location claude-plugin/plugins/tailor
claude plugin test
Pop-Location
```

`plugin test` runs the hooks module against a stubbed shell and a fake `tailor` process; it needs no Claude account, no running session, and no network. `plugin validate` is static and also needs no account.

## Verification status

- Verified on 2026-12-22 with Claude Code CLI `2.1.355` (installed into a temporary directory, not on `PATH`): `claude plugin validate` passes (hooks now report `ui.render{component=AbovePrompt}` in addition to `session.start`, `command.run{command=tailor}`, `ui.render{component=Pane}`); `claude plugin test` runs 11 tests, all pass. Beyond the original 9 (command registration and `tailor ui --json` invocation, pane open, five tabs, rules search/filters, error + retry, invalid JSON, Windows `cmd.exe` fallback, both-spawn failure message), 2 cover the band entry: the `7: 打开 Tailor 面板` button renders (terminal + desktop) with its hint, pressing it runs `tailor ui --json` and opens the pane, and the band yields to a host survey while keeping a later mod's row (pre-2.1.323 band); Tailor's full test suite passes (82/82).
- Not verified: visual rendering inside a real interactive, signed-in Claude Code session. The development machine has no Claude subscription, so the pane is covered by the host's own mods test harness and static validation only.

## Notes

- Read-only by design: the pane only reads the JSON output of `tailor ui --json`; it has no buttons or commands that write rules, candidates, events, or sync targets.
- The same Tailor home as the CLI is read (`~/.tailor`, or `TAILOR_HOME` when set); `tailor` is resolved from `PATH`.
- `tailor ui --json` prints the same `UiState` JSON as `GET /api/state` and exits 0; it does not start a server or write to the home.
