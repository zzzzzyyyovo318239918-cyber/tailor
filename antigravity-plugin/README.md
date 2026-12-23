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
   `node dist/cli.js` for `tailor`. The installer needs `agy` on PATH or an
   absolute `TAILOR_AGY_BIN`. It checks the registered copy before and after
   installation and leaves disabled or different copies alone.
4. Select **Tailor** in the sidebar. If needed, restart the app and check **Plugins →
   Installed → Tailor** for the dashboard MCP server. The installed copy is
   independent of the checkout. Rebuilding the checkout does not upgrade it.

The server runs with Node.js 20+ over stdio. Text-only clients such as the CLI
and IDE get no dashboard tools or resources. For a browser view, use the local
URL printed by `tailor ui --port 0`.
