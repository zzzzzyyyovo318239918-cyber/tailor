# Tailor for Claude Code

A read-only Tailor dashboard rendered as a native Claude Code pane. A **`7: 打开 Tailor 面板`** button above the prompt (or `/tailor` in the command list) opens the pane; `tailor ui --json` supplies the state.

## Use

- **`7: 打开 Tailor 面板`** above the prompt — press `7` in an empty prompt, or click the button (Desktop, VS Code chat panel, fullscreen terminal). It hides while a host survey occupies the band. `/tailor` in the command list also opens the pane.
- `/tailor` — open or focus the **Tailor** pane (tabs: 总览 / 规则 / 成长 / 健康 / 说明书; `1`–`5` switch tabs, **刷新数据** reloads, **Esc** returns to the prompt).
- In the Claude Desktop app and VS Code chat panel the pane is a **graphical dashboard**: inline SVG KPI cards, a recurrence donut, stacked category bars, an activity chart, a top-recurring-rules ranking, health tiles, injection-budget progress bars and the manual source breakdown, next to host `Button` tab pills; the terminal keeps the text layout (`Box` / `Text` rows) because it has no `Svg` element. Each graphic has an `alt` summary; no external assets are loaded.
- Requires the `tailor` CLI on `PATH` and Claude Code with mods (terminal v2.1.287+, Desktop Code tab v2.1.286+, VS Code extension chat v2.1.299+).

## Install

Install from the local marketplace shipped in this repository (see [`../../README.md`](../../README.md)):

1. Add the local marketplace once: `claude plugin marketplace add "<repo>\claude-plugin"` (or `/plugin marketplace add <repo>\claude-plugin` in a session).
2. Install the plugin:

   ```
   /plugin install tailor@tailor-local
   ```

   or from a shell: `claude plugin install tailor@tailor-local`.

To try it for one session without installing:

```powershell
claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"
```

Do not hand-edit Claude Code settings or the plugin cache; use Claude Code's plugin manager.

## Test

Offline tests use the host's mods test kit (`claude-code/testing`) with a stubbed shell and a fake `tailor` process; no account or network is needed:

```powershell
claude plugin validate .
claude plugin test
```

## Boundary

Read-only: the pane reads `tailor ui --json` output and never writes rules, candidates, events, sync targets, or Tailor home data. It makes no network requests of its own.

## Files

- `.claude-plugin/plugin.json` — manifest.
- `.claude-plugin/icon.png` — icon.
- `hooks/hooks.json` — registers the hooks module.
- `hooks/register.js` — registers `/tailor`, draws the entry button above the prompt, opens the pane, renders the five tabs and their controls.
- `hooks/graphics.js` — pure inline-SVG builders for the Desktop / VS Code graphics (no I/O, no Node APIs).
- `tests/tailor.test.ts` — `claude plugin test` suite.
- `tests/fixtures/state.ts` — sanitized state fixture.
