# Tailor for Antigravity App

Select **Tailor** directly below **Plugins** in the left sidebar of Antigravity App 2.34 or later.
The [MCP Apps full-page view](https://antigravity.google/docs/mcp-apps/) displays
Overview, Rules, Growth, Health and the personal AI manual. Search, filter and
refresh locally. Choose English or 简体中文 under Language. Rule switches update
the local store and event log via the app-only tool. Run `tailor sync` separately.

## Install

1. Use a built Tailor package. In a source checkout run `npm ci` and
   `npm run build` at the repository root. This builds the server modules inside
   the plugin so the [plugin manager](https://antigravity.google/docs/plugins/)
   can copy it to a separate directory.
2. Initialize the store once with `tailor init`. The app reads the default
   user store or the absolute `TAILOR_HOME` inherited by its server process.
3. Preview with `tailor install-ui --dry-run`. To install only this plugin,
   run `tailor install-ui --apply antigravity`. From a checkout, substitute
   `node dist/cli.js` for `tailor`. An absolute `TAILOR_AGY_BIN` takes priority.
   Windows checks `%LOCALAPPDATA%\agy\bin\agy.exe` before PATH.
   The installer checks the registered copy before and after
   installation and leaves disabled or different copies alone.
4. Select **Tailor** in the sidebar. If needed, restart the app and check **Plugins →
   Installed → Tailor** for the dashboard MCP server. The installed copy is
   independent of the checkout. Rebuilding the checkout does not upgrade it.

The server runs with Node.js 20+ over stdio. Text-only clients such as the CLI
and IDE get no dashboard tools or resources. For a browser view, use the local
URL printed by `tailor ui --port 0`.

## Troubleshooting on Windows

If the App is detected but the CLI is missing, install the [Antigravity CLI](https://antigravity.google/cli)
in its standard user location. Check the selected `cli` with
`tailor install-ui --dry-run --json`. If agy reports a busy plugin and
`mkdir ...\.install-...: Access is denied`, check for an override pointing
to a temporary executable. Retry with the installed CLI after checking the
plugin list. Keep any different or disabled copy intact.

If installation still fails, run `tailor ui --port 0` for the local browser view.
For a new installation only, Google's [directory installation](https://antigravity.google/docs/plugins/#manual-plugin-installation)
is a manual alternative. After strict validation, place the built plugin folder
at `~/.gemini/config/plugins/tailor` only if absent. Restart the App and
verify Tailor and its dashboard in Plugins. The installer never copies files
around a failed manager command.
