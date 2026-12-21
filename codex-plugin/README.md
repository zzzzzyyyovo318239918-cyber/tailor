# Tailor for Codex

This folder is a local Codex plugin marketplace that installs the **Tailor** read-only dashboard into the OpenAI Codex desktop app.

## What it does

- Registers the `tailor` MCP server (`tailor mcp`) with Codex.
- Adds a plugin-settings entry (`Open Tailor`, under **插件管理 → Tailor → 打开设置**) backed by an MCP Apps `settings` entrypoint (`tailor.open`) and the dashboard UI resource. The settings surface has no chat composer.
- Renders the same read-only dashboard as `tailor ui`: confirmed personal rules, growth metrics, prune suggestions, health checks, and the personal AI manual.
- Never writes to `~/.tailor`, `AGENTS.md`, or any sync target.

## Prerequisites

- Tailor CLI installed and on `PATH` (`tailor --version` works). In a checkout, run `npm.cmd run build` and `npm.cmd link` once.
- OpenAI Codex desktop app with plugin / MCP Apps support (tested with Codex `26.1215.5372.0`).

## Install

From the Tailor repository root:

```powershell
npm.cmd run build
codex plugin marketplace add "<repo>\codex-plugin"
codex plugin add tailor@tailor-local --json
```

Then open the Codex desktop app in **Codex** mode. Go to **插件 / Plugins → 管理 / Manage → Tailor → 打开设置 / Open settings** to open the read-only dashboard in the settings surface. Tailor intentionally does not register a `global` entrypoint: Codex renders global entrypoints in its main surface with a chat composer overlaid at the bottom, which cannot be hidden by a plugin.

If the entry does not appear, restart the Codex desktop app once and check `codex plugin list` / `codex mcp list` for the Tailor plugin and server. If `codex` is not on `PATH`, use the `codex.exe` bundled with the desktop app (under its `app\resources\` folder) for the two commands above.

Do not hand-edit `~/.codex/config.toml` or the plugin cache; install, enable, and remove the plugin through the Codex plugin manager.

## Files

- `.agents/plugins/marketplace.json` — local marketplace definition (`tailor-local`).
- `plugins/tailor/.codex-plugin/plugin.json` — plugin manifest and display metadata.
- `plugins/tailor/.mcp.json` — starts `tailor mcp` over stdio.
- `plugins/tailor/assets/tailor.svg` — sidebar/logo icon.

## Manual protocol check

```powershell
@'
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
'@ | tailor mcp
```

The first line of stdout is a JSON-RPC response listing `tailor.open` and `tailor.refresh`. `tailor mcp` writes diagnostics only to stderr.

## Notes

- Read-only by design: the MCP server exposes only `tailor.open` / `tailor.refresh` and one inline HTML resource; there are no write tools, no external assets, and no direct network requests from the page.
- Codex caches MCP App HTML by resource URI. `MCP_UI_RESOURCE_URI` embeds a fingerprint of the Tailor version, page, and bridge, so rebuilding Tailor automatically invalidates the old cached page.
- The dashboard data comes from `tailor` on `PATH` resolving the same `~/.tailor` home as the CLI (`TAILOR_HOME` overrides it).
