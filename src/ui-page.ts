export const UI_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tailor — 只读仪表盘</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#f6f8fa, #090d12);
    --panel: light-dark(#ffffff, #0f151d);
    --panel-2: light-dark(#f1f5f9, #151d27);
    --panel-3: light-dark(#e9eef5, #1c2633);
    --ink: light-dark(#111827, #eef2f6);
    --muted: light-dark(#5b6878, #8696a9);
    --line: light-dark(rgba(15, 23, 42, 0.10), rgba(255, 255, 255, 0.085));
    --line-strong: light-dark(rgba(15, 23, 42, 0.17), rgba(255, 255, 255, 0.15));
    --spec: light-dark(inset 0 1px 0 rgba(255, 255, 255, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.045));
    --accent: light-dark(#0a7c62, #34d399);
    --accent-strong: light-dark(#0d6e58, #10b981);
    --accent-soft: light-dark(rgba(10, 124, 98, 0.10), rgba(16, 185, 129, 0.13));
    --accent-line: light-dark(rgba(10, 124, 98, 0.36), rgba(52, 211, 153, 0.38));
    --ok: light-dark(#0d7a4f, #6ee7b7);
    --ok-soft: light-dark(rgba(13, 122, 79, 0.10), rgba(16, 185, 129, 0.12));
    --ok-line: light-dark(rgba(13, 122, 79, 0.22), rgba(52, 211, 153, 0.24));
    --warn: light-dark(#9a5d00, #fcd34d);
    --warn-soft: light-dark(rgba(217, 119, 6, 0.10), rgba(245, 158, 11, 0.12));
    --warn-line: light-dark(rgba(217, 119, 6, 0.24), rgba(251, 191, 36, 0.24));
    --danger: light-dark(#b42338, #fda4af);
    --danger-soft: light-dark(rgba(225, 29, 72, 0.09), rgba(244, 63, 94, 0.12));
    --danger-line: light-dark(rgba(225, 29, 72, 0.22), rgba(251, 113, 133, 0.24));
    --muted-soft: light-dark(rgba(100, 116, 139, 0.10), rgba(148, 163, 184, 0.10));
    --muted-line: light-dark(rgba(100, 116, 139, 0.18), rgba(148, 163, 184, 0.16));
    --shadow: light-dark(0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(0, 0, 0, 0.28));
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background: var(--bg);
    color: var(--ink);
    font: 15px/1.55 -apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif;
    min-height: 100vh;
  }
  .mono { font-family: ui-monospace, "Cascadia Mono", Consolas, "SFMono-Regular", monospace; font-size: 0.92em; }
  .app { max-width: 1220px; margin: 0 auto; padding: 22px 20px 28px; }
  .embedded .app { padding-bottom: calc(max(120px, var(--host-safe-bottom, 0px)) + env(safe-area-inset-bottom, 0px)); }
  .topbar { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 20px; justify-content: space-between; margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
  .brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .logo {
    width: 38px; height: 38px; border-radius: 10px; overflow: hidden; display: grid; place-items: center; flex: none;
    box-shadow: light-dark(0 2px 8px rgba(9, 59, 49, 0.22), 0 4px 14px rgba(0, 0, 0, 0.38)), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  }
  .logo svg { display: block; width: 100%; height: 100%; }
  .brand-name { font-size: 19px; font-weight: 720; letter-spacing: -0.01em; line-height: 1.2; }
  .brand-sub { color: var(--muted); font-size: 12px; margin-top: 1px; }
  .topbar-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .chip {
    display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px;
    background: var(--panel); border: 1px solid var(--line); box-shadow: var(--spec); color: var(--muted); font-size: 12px;
  }
  .btn {
    border: 1px solid var(--line-strong); background: var(--panel); color: var(--ink); border-radius: 9px;
    padding: 6px 12px; font: inherit; font-size: 13px; cursor: pointer; box-shadow: var(--spec);
  }
  .btn:hover { border-color: var(--accent-line); background: var(--panel-2); }
  .btn:focus-visible, .tab:focus-visible, input:focus-visible, select:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .btn-link { border: none; background: none; color: var(--accent); padding: 0; cursor: pointer; font: inherit; font-size: 13px; }
  .btn-link:hover { text-decoration: underline; }
  .tabs {
    display: flex; gap: 4px; overflow-x: auto; padding: 4px; border: 1px solid var(--line); border-radius: 11px;
    background: var(--panel); margin-bottom: 18px; box-shadow: var(--shadow), var(--spec); width: fit-content; max-width: 100%;
  }
  .tab {
    position: relative; flex: 0 0 auto; border: 1px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 13.5px;
    padding: 6px 15px; border-radius: 8px; cursor: pointer; white-space: nowrap;
  }
  .tab:hover { color: var(--ink); background: var(--panel-2); }
  .tab.active {
    color: var(--ink); background: var(--panel-3); border-color: var(--line-strong); font-weight: 650;
    box-shadow: var(--spec), 0 1px 2px rgba(0, 0, 0, 0.18);
  }
  .tab.active::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: 0; height: 2px; border-radius: 999px; background: var(--accent); }
  .view { min-height: 62vh; }
  .grid { display: grid; gap: 12px; }
  .stats-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); margin-bottom: 14px; }
  .cols-2 { margin-bottom: 14px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .stat {
    background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 12px 13px; box-shadow: var(--shadow), var(--spec);
    min-width: 0;
  }
  .stat-label { color: var(--muted); font-size: 12px; }
  .stat-value { font-size: 24px; font-weight: 740; line-height: 1.25; margin: 2px 0 1px; letter-spacing: -0.2px; }
  .stat-value.ok { color: var(--ok); }
  .stat-value.warn { color: var(--warn); }
  .stat-value.danger { color: var(--danger); }
  .stat-sub { color: var(--muted); font-size: 11.5px; overflow-wrap: anywhere; }
  .card {
    background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px 15px;
    box-shadow: var(--shadow), var(--spec); margin-bottom: 14px; min-width: 0;
  }
  .card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px 12px; margin-bottom: 10px; flex-wrap: wrap; }
  .card-title { font-size: 14.5px; font-weight: 700; margin: 0; }
  .card-note { color: var(--muted); font-size: 12px; }
  .card-note.quote { font-style: italic; }
  h3.subhead { font-size: 13px; font-weight: 700; margin: 14px 0 7px; color: var(--ink); }
  h3.subhead:first-child { margin-top: 0; }
  .pill {
    display: inline-flex; align-items: center; padding: 1.5px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 500;
    background: var(--muted-soft); color: var(--muted); border: 1px solid var(--muted-line); white-space: nowrap; line-height: 1.5;
  }
  .pill-ok { background: var(--ok-soft); color: var(--ok); border-color: var(--ok-line); }
  .pill-warn { background: var(--warn-soft); color: var(--warn); border-color: var(--warn-line); }
  .pill-danger { background: var(--danger-soft); color: var(--danger); border-color: var(--danger-line); }
  .pill-accent { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-line); }
  .pill-muted { background: var(--muted-soft); color: var(--muted); border-color: var(--muted-line); }
  .pill-cat { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-line); }
  .pill-cat-communication { background: light-dark(rgba(2, 132, 199, 0.09), rgba(56, 189, 248, 0.11)); color: light-dark(#0369a1, #7dd3fc); border-color: light-dark(rgba(2, 132, 199, 0.22), rgba(56, 189, 248, 0.24)); }
  .pill-cat-workflow { background: light-dark(rgba(5, 150, 105, 0.09), rgba(16, 185, 129, 0.11)); color: light-dark(#047857, #6ee7b7); border-color: light-dark(rgba(5, 150, 105, 0.22), rgba(16, 185, 129, 0.24)); }
  .pill-cat-output { background: light-dark(rgba(124, 58, 237, 0.09), rgba(167, 139, 250, 0.12)); color: light-dark(#6d28d9, #c4b5fd); border-color: light-dark(rgba(124, 58, 237, 0.22), rgba(167, 139, 250, 0.24)); }
  .pill-cat-boundary { background: light-dark(rgba(217, 119, 6, 0.10), rgba(245, 158, 11, 0.11)); color: light-dark(#b45309, #fcd34d); border-color: light-dark(rgba(217, 119, 6, 0.24), rgba(245, 158, 11, 0.24)); }
  .pill-cat-tooling { background: light-dark(rgba(79, 70, 229, 0.09), rgba(129, 140, 248, 0.12)); color: light-dark(#4338ca, #a5b4fc); border-color: light-dark(rgba(79, 70, 229, 0.22), rgba(129, 140, 248, 0.24)); }
  .pill-cat-project { background: light-dark(rgba(225, 29, 72, 0.08), rgba(251, 113, 133, 0.11)); color: light-dark(#be123c, #fda4af); border-color: light-dark(rgba(225, 29, 72, 0.22), rgba(251, 113, 133, 0.24)); }
  .pill-scope { background: var(--muted-soft); color: var(--muted); border-color: var(--muted-line); }
  .empty { color: var(--muted); font-size: 13px; padding: 10px 2px; }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; color: var(--muted); font-weight: 600; font-size: 11.5px; padding: 6px 8px; border-bottom: 1px solid var(--line); white-space: nowrap; }
  td { padding: 7px 8px; border-bottom: 1px solid var(--line); vertical-align: top; overflow-wrap: anywhere; }
  tr:last-child td { border-bottom: none; }
  .list-count { color: var(--muted); font-size: 12.5px; margin: 0 2px 8px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .toolbar input[type="search"] {
    flex: 1 1 240px; min-width: 160px; border: 1px solid var(--line); background: var(--panel-2); color: var(--ink);
    border-radius: 8px; padding: 6px 10px; font: inherit; font-size: 13px;
  }
  .toolbar select {
    border: 1px solid var(--line); background: var(--panel); color: var(--ink); border-radius: 8px;
    padding: 6px 8px; font: inherit; font-size: 13px; max-width: 180px;
  }
  .rule-list { display: flex; flex-direction: column; gap: 9px; }
  .rule-card { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 13px 15px; box-shadow: var(--shadow), var(--spec); transition: border-color 150ms ease, background-color 150ms ease; }
  .rule-card:hover { border-color: var(--line-strong); }
  .rule-top { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
  .rule-id { font-weight: 650; color: var(--muted); margin-right: 2px; }
  .rule-text { margin: 0 0 8px; font-size: 14.5px; font-weight: 550; line-height: 1.55; overflow-wrap: anywhere; letter-spacing: -0.005em; }
  .rule-quote { margin: 0 0 9px; padding: 6px 10px; border-left: 2.5px solid var(--accent-line); background: light-dark(rgba(15, 23, 42, 0.035), rgba(255, 255, 255, 0.04)); border-radius: 0 7px 7px 0; font-size: 12.5px; line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
  .rule-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--muted); font-size: 11.8px; }
  .rule-meta span { overflow-wrap: anywhere; }
  .kv { display: grid; grid-template-columns: minmax(110px, 38%) 1fr; gap: 4px 10px; font-size: 13px; }
  .kv dt { color: var(--muted); }
  .kv dd { margin: 0; overflow-wrap: anywhere; }
  .finding { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: baseline; padding: 7px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
  .finding:last-child { border-bottom: none; }
  .finding .msg { flex: 1 1 260px; overflow-wrap: anywhere; }
  .finding .where { color: var(--muted); font-size: 11.5px; overflow-wrap: anywhere; }
  .subrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
  .top-recurring { display: flex; flex-direction: column; gap: 8px; }
  .recurring-item, .suggestion-item { border: 1px solid var(--line); border-radius: 10px; padding: 9px 11px; background: var(--panel-2); }
  .recurring-item .text, .suggestion-item .text { font-size: 13.5px; overflow-wrap: anywhere; margin: 3px 0; }
  .recurring-item .row, .suggestion-item .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .dup-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0; }
  .dup-side { border: 1px solid var(--line); border-radius: 8px; padding: 7px 9px; background: var(--panel); font-size: 13px; overflow-wrap: anywhere; }
  .dup-side .who { color: var(--muted); font-size: 11.5px; display: block; margin-bottom: 2px; }
  .dup-head { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  details.legacy { border: 1px solid var(--line); border-radius: 9px; padding: 7px 10px; background: var(--panel-2); margin-top: 7px; }
  details.legacy summary { cursor: pointer; font-size: 13px; overflow-wrap: anywhere; }
  .legacy-text { white-space: pre-wrap; overflow-wrap: anywhere; font: 12.5px/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace; margin-top: 7px; max-height: 240px; overflow: auto; color: var(--muted); }
  .scope-note { color: var(--muted); font-size: 12px; margin: 0 0 10px; line-height: 1.5; }
  .section-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 4px 0 8px; }
  .section-head h2 { font-size: 16px; margin: 0; }
  .footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; color: var(--muted); font-size: 11.5px; margin-top: 22px; padding-top: 12px; border-top: 1px solid var(--line); }
  .footer .mono { overflow-wrap: anywhere; }
  .language { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
  .rule-switch { margin-inline-start: auto; width: 42px; height: 24px; padding: 3px; border-radius: 999px; corner-shape: round; border: 1px solid light-dark(rgba(15, 23, 42, 0.12), rgba(255, 255, 255, 0.08)); background: light-dark(#94a3b8, #2b3646); cursor: pointer; flex: none; }
  .rule-switch::before { content: ""; display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round; background: #ffffff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28); }
  .rule-switch[aria-checked="true"] { background: linear-gradient(180deg, #10b981 0%, #059669 100%); border-color: rgba(52, 211, 153, 0.35); box-shadow: 0 0 12px rgba(16, 185, 129, 0.24); }
  .rule-switch[aria-checked="true"]::before { transform: translateX(18px); }
  .rule-switch:disabled { opacity: .5; cursor: default; }
  .dp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  @container (max-width: 760px) { .dp-grid { grid-template-columns: 1fr; } }
  .dp-card { min-width: 0; background: var(--panel-2); border: 1px solid var(--line); border-radius: 11px; padding: 14px; }
  .dp-card h3 { font-size: 15px; margin: 0 auto 0 0; }
  .dp-card .card-note { margin: 5px 0; line-height: 1.55; }
  .dp-text { white-space: pre-wrap; overflow-wrap: anywhere; margin: 9px 0; font-size: 14px; }
  .dp-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
  .dp-actions .card-note { margin-inline-start: auto; }
  .dp-btn { min-height: 34px; padding: 5px 11px; }
  .dp-btn:disabled { opacity: .55; cursor: default; }
  .dp-primary { border-color: var(--accent-line); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
  .dp-editor { width: 100%; font: inherit; font-size: 14px; padding: 9px; border-radius: 8px; background: var(--panel); color: var(--ink); border: 1px solid var(--line-strong); resize: vertical; }
  .dp-editor:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .dp-zone { border: 1px solid var(--line); border-radius: 9px; padding: 10px 12px; background: var(--panel); margin-top: 10px; }
  .dp-zone-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 6px; }
  .dp-zone-title { font-size: 13px; font-weight: 650; }
  .dp-zone-meta { margin-inline-start: auto; display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .dp-budget { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 10px 0 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel-2); }
  @container (max-width: 640px) { .dp-budget { grid-template-columns: 1fr; } }
  .dp-budget-item { min-width: 0; }
  .dp-budget-row { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; color: var(--muted); }
  .dp-budget-row strong { color: var(--ink); font-weight: 650; }
  .dp-history { margin-top: 12px; font-size: 13px; }
  .dp-history summary { cursor: pointer; color: var(--muted); }
  .dp-history-item { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 8px; }
  .dp-history-item .dp-actions { margin-top: 6px; }
  .dp-count-invalid { color: var(--danger); }
  .dp-feedback { margin: 8px 0 10px; border-radius: 9px; background: var(--warn-soft); color: var(--warn); padding: 7px 10px; font-size: 12.5px; }
  @media (prefers-reduced-motion: no-preference) { .rule-switch { transition: background-color .16s, box-shadow .16s, border-color .16s; } .rule-switch::before { transition: transform .16s cubic-bezier(.22, 1, .36, 1); } }
  #rule-feedback, #snapshot { margin-bottom: 12px; border-radius: 9px; background: var(--warn-soft); color: var(--warn); padding: 8px 12px; font-size: 13px; }
  .error-box { border: 1px solid var(--danger); background: var(--danger-soft); color: var(--danger); border-radius: 11px; padding: 12px 14px; font-size: 13.5px; overflow-wrap: anywhere; }
  .loading { color: var(--muted); font-size: 13.5px; padding: 18px 2px; }
  .spinner { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--line); border-top-color: var(--accent); border-radius: 50%; vertical-align: -1px; margin-right: 6px; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (max-width: 1040px) {
    .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 760px) {
    .app { padding: 14px 12px 22px; }
    .embedded .app { padding-bottom: calc(max(112px, var(--host-safe-bottom, 0px)) + env(safe-area-inset-bottom, 0px)); }
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cols-2, .cols-3 { grid-template-columns: 1fr; }
    .dup-grid { grid-template-columns: 1fr; }
  }
  .app { container-type: inline-size; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .summary { display: grid; grid-template-columns: 1.12fr 1fr 1fr; gap: 12px; margin-bottom: 14px; }
  .metrics { display: grid; grid-template-columns: 1fr 1fr; align-items: center; border: 1px solid var(--line); border-radius: 14px; background: var(--panel); box-shadow: var(--shadow), var(--spec); min-width: 0; }
  .metrics .stat { border: none; background: transparent; box-shadow: none; padding: 12px; }
  .metrics .stat + .stat { border-left: 1px solid var(--line); border-radius: 0; }
  .jump { display: grid; text-align: left; cursor: pointer; border: 0; background: transparent; font: inherit; color: inherit; border-radius: 12px; padding: 14px; height: 100%; align-content: center; }
  .jump:first-child { background: var(--accent-soft); color: var(--accent); }
  .jump:first-child .stat-label { color: inherit; font-weight: 650; }
  .jump:hover { box-shadow: inset 0 0 0 1px var(--accent); }
  .jump:focus-visible, .btn-link:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .metrics .stat-value { font-size: 26px; margin: 3px 0; }
  .metrics .stat-sub, .metrics .stat-label { font-size: 12px; }
  .pulse { grid-template-columns: auto 1fr; gap: 14px; padding: 12px 16px; }
  .rate-ring { display: grid; place-items: center; width: 76px; height: 76px; color: var(--accent); }
  .rate-ring strong { grid-area: 1 / 1; color: var(--ink); font-size: 14px; font-weight: 700; }
  .plot { display: block; width: 100%; min-width: 0; height: 8px; border-radius: 3px; overflow: hidden; }
  .rate-ring .plot { grid-area: 1 / 1; height: 100%; }
  .plot-caption, .plot-key { display: flex; gap: 4px 12px; align-items: center; flex-wrap: wrap; overflow-wrap: anywhere; font-size: 12.5px; }
  .plot-caption strong { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
  .plot-key { color: var(--muted); }
  .swatch { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-inline-end: 5px; background: var(--accent); }
  .swatch.ink { background: var(--ink); }
  .swatch.muted { background: var(--muted); }
  .swatch.warn { background: var(--warn); }
  .swatch.danger { background: var(--danger); }
  .plot-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 16px; }
  .breakdown { display: grid; align-content: start; gap: 7px; min-width: 0; font-size: 13px; }
  .plot-cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr)); gap: 8px; margin-top: 10px; }
  .plot-cat { display: grid; min-width: 0; gap: 7px; border: 1px solid var(--line); border-radius: 8px; padding: 8px; background: none; font: inherit; color: var(--ink); }
  button.plot-cat { cursor: pointer; }
  button.plot-cat:hover, button.plot-cat:focus-visible { border-color: var(--accent); color: var(--accent); }
  .plot-series { display: grid; gap: 8px; margin: 10px 0; }
  .plot-row { display: grid; grid-template-columns: minmax(0, 32%) minmax(20px, 1fr) auto; gap: 10px; align-items: center; font-size: 13px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .target-meter { display: grid; gap: 6px; margin: 12px 0 4px; grid-template-columns: minmax(0, 1fr); }
  .dp-budget-row { flex-wrap: wrap; margin-bottom: 6px; }
  .dp-compare { min-height: 30px; overflow-wrap: anywhere; }
  .sync-banner { margin: 0 0 12px; padding: 10px 14px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--warn) 45%, var(--line)); background: color-mix(in srgb, var(--warn) 10%, var(--panel)); font-size: 13px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .guardrail-badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; background: color-mix(in srgb, var(--warn) 16%, transparent); color: var(--warn); border: 1px solid color-mix(in srgb, var(--warn) 40%, transparent); }
  .cand-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
  .dp-diff-add { background: color-mix(in srgb, var(--ok) 16%, transparent); text-decoration: underline 2px var(--ok); text-underline-offset: 3px; }
  .dp-diff-del { background: color-mix(in srgb, var(--danger) 15%, transparent); text-decoration: line-through 2px var(--danger); }
  .rate-ring.warn { color: var(--warn); }
  .rate-ring.danger { color: var(--danger); }
  .comparison { display: grid; grid-template-columns: auto minmax(20px, 1fr) auto; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
  .comparison + .comparison { color: var(--muted); }
  .cols-2 > .card { margin-bottom: 0; }
  .cols-2 .btn-link { margin-top: 10px; min-height: 32px; font-weight: 600; }
  .cols-2 .kv { margin: 8px 0; grid-template-columns: minmax(80px, 26%) 1fr; row-gap: 9px; }
  .rule-card.is-disabled { background: var(--panel-2); opacity: 0.84; }
  .rule-top .pill { white-space: normal; max-width: 100%; }
  .btn, .tab, .toolbar select, .toolbar input { min-height: 36px; }
  @container (max-width: 940px) {
    .summary { grid-template-columns: 1fr 1fr; }
    .shortcuts { grid-column: 1 / -1; }
    .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @container (max-width: 700px) {
    .cols-2, .dup-grid { grid-template-columns: 1fr; }
    .tab { padding: 6px 8px; flex: 1; }
    .tabs { gap: 2px; }
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (max-width: 550px) {
    .summary { grid-template-columns: 1fr; gap: 8px; }
    .jump, .metrics .stat { padding: 10px 14px; }
    .pulse { gap: 18px; }
    .toolbar input[type="search"] { flex-basis: 100%; }
    .toolbar select, .toolbar .btn { flex: 1 1 40%; min-width: 0; max-width: none; }
    .topbar-meta { gap: 5px; }
    .chip { font-size: 11px; padding: 3px 5px; }
    .tab { padding-inline: 2px; font-size: 13px; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .view > :first-child { animation: tailor-enter 180ms ease-out; }
    .tab, .btn, .jump { transition: background-color 140ms, box-shadow 140ms, color 140ms; }
  }
  @media (prefers-reduced-motion: reduce) {
    .spinner { animation: none; }
  }
  @keyframes tailor-enter { from { opacity: .65; transform: translateY(3px); } }
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div class="brand">
      <div class="logo" aria-hidden="true"><svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><defs><linearGradient id="tailor-mark-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#107a64"/><stop offset="100%" stop-color="#093b31"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#tailor-mark-bg)"/><rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.25" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/><path d="M14 21 L19 16 L45 16 L50 21 L50 26 L36.5 26 L36.5 47 L27.5 47 L27.5 26 L14 26 Z" fill="#f8fafc"/><path d="M19 42 L45 20" fill="none" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="4.5 3.5"/><circle cx="46" cy="19" r="3.4" fill="#6ee7b7" stroke="#093b31" stroke-width="1.5"/></svg></div>
      <div>
        <div class="brand-name">Tailor</div>
        <div class="brand-sub" id="subtitle">个人 AI 规则 · 只读</div>
      </div>
    </div>
    <div class="topbar-meta">
      <span id="meta-version" class="chip"></span>
      <span id="meta-time" class="chip"></span>
      <label class="language">Language
        <select id="language"><option value="zh">简体中文</option><option value="en">English</option></select>
      </label>
      <button id="sync-hosts" class="btn dp-primary" type="button" hidden>一键同步到宿主</button>
      <button id="refresh" class="btn" type="button">刷新数据</button>
    </div>
  </header>
  <div id="snapshot" role="status" hidden></div>
  <div id="sync-banner" class="sync-banner" role="status" hidden></div>
  <div id="rule-feedback" role="status" hidden></div>
  <nav id="tabs" class="tabs" role="tablist" aria-label="视图"></nav>
  <main id="view" class="view" role="tabpanel"></main>
  <footer class="footer">
    <span id="scope">只读面板 · 不会修改规则、候选、事件或同步目标；所有变更须通过 CLI 或 DSH skill 显式确认后执行。</span>
    <span id="meta-home" class="mono"></span>
  </footer>
</div>
<script>
(function () {
  'use strict';
  var state = null;
  var tab = 'overview';
  var filters = { q: '', scope: 'all', category: 'all', state: 'all' };
  var language = document.getElementById('language');
  var writable = typeof window.__tailorSetRule === 'function';
  var profileWritable = typeof window.__tailorSetProfile === 'function';
  var candidateWritable = typeof window.__tailorResolveCandidate === 'function';
  var syncWritable = typeof window.__tailorSyncHosts === 'function';
  var saving = false;
  var profileSaving = false;
  var syncing = false;
  var profileFeedback = '';
  var profileDrafts = Object.create(null);
  var tabsDef, CATS, CAT_LABELS, ACTIVITY;
  var english = false;
  try { english = localStorage.getItem('tailor.language') === 'en'; } catch (_) {}

  function t(zh, en) {
    return english ? en : zh;
  }

  function localize() {
    language.value = english ? 'en' : 'zh';
    document.documentElement.lang = t('zh-CN', 'en');
    document.title = writable ? 'Tailor' : t('Tailor — 只读仪表盘', 'Tailor — Read-only dashboard');
    document.getElementById('subtitle').textContent = writable
      ? t('个人 AI 规则', 'Personal AI rules')
      : t('个人 AI 规则 · 只读', 'Personal AI rules · Read-only');
    document.getElementById('scope').textContent = writable
      ? t('原生控制台 · 仅在显式操作后修改本地数据或同步受管区块。', 'Native console. Writes local data or syncs managed blocks only on explicit action.')
      : t('只读面板 · 通过 CLI 或 DSH skill 修改规则。', 'Read-only dashboard. Use the CLI or DSH skill to change rules.');
    document.getElementById('tabs').setAttribute('aria-label', t('视图', 'Views'));
    var refresh = document.getElementById('refresh');
    refresh.textContent = refresh.disabled && !saving && !profileSaving && !syncing ? t('刷新中…', 'Refreshing…') : t('刷新数据', 'Refresh');
    var syncBtn = document.getElementById('sync-hosts');
    if (syncBtn) {
      syncBtn.hidden = !syncWritable;
      syncBtn.textContent = syncing ? t('同步中…', 'Syncing…') : t('一键同步到宿主', 'Sync Hosts');
    }
    var snapshot = document.getElementById('snapshot');
    if (!snapshot.hidden) snapshot.textContent = t('未能刷新，当前显示上次快照。请点击「刷新数据」重试。', 'Refresh failed. Showing the last snapshot. Select Refresh to try again.');
    tabsDef = [
      ['overview', t('总览', 'Overview')],
      ['rules', t('规则', 'Rules')],
      ['growth', t('成长', 'Growth')],
      ['health', t('健康', 'Health')],
      ['profile', t('说明书', 'Manual')]
    ];
    CATS = ['communication', 'workflow', 'tooling', 'output', 'boundary', 'project'];
    CAT_LABELS = {
      communication: t('沟通', 'Communication'),
      workflow: t('流程', 'Workflow'),
      tooling: t('工具', 'Tooling'),
      output: t('输出', 'Output'),
      boundary: t('边界', 'Boundaries'),
      project: t('项目', 'Project')
    };
    ACTIVITY = [
      ['rules_added', t('新增规则', 'Rules added')],
      ['rules_confirmed', t('确认规则', 'Rules confirmed')],
      ['rules_disabled', t('停用规则', 'Rules disabled')],
      ['rules_enabled', t('启用规则', 'Rules enabled')],
      ['rules_superseded', t('取代旧规则', 'Rules replaced')],
      ['candidates_created', t('新建候选', 'Candidates created')],
      ['candidates_rejected', t('拒绝候选', 'Candidates rejected')],
      ['conflicts_decided', t('冲突裁决', 'Conflicts resolved')],
      ['legacy_imported', t('导入 legacy', 'Legacy imports')],
      ['syncs_written', t('同步写入', 'Sync writes')]
    ];
  }

  language.addEventListener('change', function () {
    english = language.value === 'en';
    try { localStorage.setItem('tailor.language', language.value); } catch (_) {}
    localize();
    document.getElementById('rule-feedback').hidden = true;
    render();
  });
  localize();

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function add(parent) {
    for (var i = 1; i < arguments.length; i += 1) {
      var child = arguments[i];
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) {
        for (var j = 0; j < child.length; j += 1) add(parent, child[j]);
      } else if (typeof child === 'string' || typeof child === 'number') {
        parent.appendChild(document.createTextNode(String(child)));
      } else {
        parent.appendChild(child);
      }
    }
    return parent;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function pill(text, kind) {
    return el('span', 'pill pill-' + (kind || 'muted'), text);
  }

  function catPill(cat, label) {
    var known = CATS.indexOf(cat) >= 0 ? ' pill-cat-' + cat : '';
    return el('span', 'pill pill-cat' + known, label);
  }

  function button(text, onClick, cls) {
    var b = el('button', 'btn' + (cls ? ' ' + cls : ''), text);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function linkButton(text, onClick) {
    var b = el('button', 'btn-link', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function empty(text) {
    return el('div', 'empty', text);
  }

  function fmtTime(iso) {
    if (typeof iso !== 'string' || iso === '') return '—';
    return iso.replace('T', ' ').slice(0, 19);
  }

  function fmtPct(rate) {
    if (rate === null || rate === undefined) return '—';
    return (rate * 100).toFixed(1) + '%';
  }

  function catName(cat) {
    return CAT_LABELS[cat] || cat || '—';
  }

  function categoryLabel(cat) {
    return english ? catName(cat) : catName(cat) + ' · ' + cat;
  }

  function scopeText(scope, projectPath) {
    if (scope === 'project') return t('项目 · ', 'Project · ') + (projectPath || '?');
    return t('全局', 'Global');
  }

  function statePill(s) {
    if (s === 'active') return pill(t('生效', 'Active'), 'ok');
    if (s === 'disabled') return pill(t('已停用', 'Disabled'), 'muted');
    if (s === 'candidate') return pill(t('候选', 'Candidate'), 'warn');
    if (s === 'missing') return pill(t('规则缺失', 'Rule missing'), 'danger');
    return pill(String(s), 'muted');
  }

  function sourceText(src) {
    if (!src) return '';
    var parts = [];
    parts.push(sourceKindLabel(src.kind) + ' / ' + (src.agent || 'manual'));
    if (src.quote) parts.push((src.kind === 'self-review' ? t('返工依据：「', 'Evidence “') : t('原话：「', 'Quote “')) + src.quote + t('」', '”'));
    if (src.at) parts.push(fmtTime(src.at));
    if (src.project) parts.push(t('项目 ', 'Project ') + src.project);
    return parts.join(' · ');
  }

  function sourceMeta(src) {
    if (!src) return '';
    var parts = [];
    parts.push(sourceKindLabel(src.kind) + ' / ' + (src.agent || 'manual'));
    if (src.at) parts.push(fmtTime(src.at));
    if (src.project) parts.push(t('项目 ', 'Project ') + src.project);
    return parts.join(' · ');
  }

  function stat(label, value, sub, tone) {
    var node = el('div', 'stat');
    add(node,
      el('div', 'stat-label', label),
      el('div', 'stat-value' + (tone ? ' ' + tone : ''), value),
      sub ? el('div', 'stat-sub', sub) : null
    );
    return node;
  }

  function sectionCard(title, note) {
    var card = el('section', 'card');
    var head = el('div', 'card-head');
    var titleEl = el('h2', 'card-title', title);
    head.appendChild(titleEl);
    if (note) head.appendChild(el('span', 'card-note', note));
    card.appendChild(head);
    return card;
  }

  function goTab(next) {
    tab = next;
    render();
    document.querySelector('.tab.active').focus({ preventScroll: true });
    if (window.scrollTo) window.scrollTo(0, 0);
  }

  function renderMeta() {
    document.getElementById('meta-version').textContent = state ? 'v' + state.version : '';
    document.getElementById('meta-time').textContent = state ? t('数据生成 ', 'Generated ') + fmtTime(state.generated_at) : '';
    document.getElementById('meta-home').textContent = state ? state.home : '';
  }

  function renderTabs() {
    var nav = document.getElementById('tabs');
    clear(nav);
    for (var i = 0; i < tabsDef.length; i += 1) {
      (function (def) {
        var active = tab === def[0];
        var b = el('button', 'tab' + (active ? ' active' : ''), def[1]);
        b.type = 'button';
        b.id = 'tab-' + def[0];
        b.tabIndex = active ? 0 : -1;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-controls', 'view');
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.addEventListener('keydown', function (event) {
          var index = tabsDef.indexOf(def);
          var last = tabsDef.length - 1;
          if (event.key === 'ArrowRight') index = index === last ? 0 : index + 1;
          else if (event.key === 'ArrowLeft') index = index === 0 ? last : index - 1;
          else if (event.key === 'Home') index = 0;
          else if (event.key === 'End') index = last;
          else return;
          event.preventDefault();
          goTab(tabsDef[index][0]);
        });
        b.addEventListener('click', function () { goTab(def[0]); });
        nav.appendChild(b);
      })(tabsDef[i]);
    }
  }

  function statGrid(items) {
    var grid = el('div', 'grid stats-grid');
    for (var i = 0; i < items.length; i += 1) {
      grid.appendChild(stat(items[i][0], items[i][1], items[i][2], items[i][3]));
    }
    return grid;
  }

  // The small chart vocabulary uses native SVG nodes and plain text, like the DSH React view.
  function h(tag, props, ...children) {
    const svg = ['svg', 'title', 'circle', 'rect'].includes(tag);
    const node = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : el(tag);
    for (const [name, value] of Object.entries(props || {})) {
      if (name === 'key') continue;
      if (name === 'onClick') node.addEventListener('click', value);
      else if (name === 'className' && !svg) node.className = value;
      else {
        const attr = { className: 'class', strokeWidth: 'stroke-width', strokeDasharray: 'stroke-dasharray' };
        node.setAttribute(attr[name] || name, value);
      }
    }
    if (tag === 'title') node.textContent = children[0];
    else add(node, ...children);
    return node;
  }

  // Chart helpers are mirrored in both standalone clients. Values come from UiState.
  function graphic(label, viewBox, ...children) {
    return h('svg', { role: 'img', 'aria-label': label, viewBox, className: 'plot',
      preserveAspectRatio: viewBox === '0 0 76 76' ? 'xMidYMid meet' : 'none' },
      h('title', null, label), ...children);
  }

  function recurrenceRing(rate) {
    const shape = { cx: 38, cy: 38, r: 31, fill: 'none', strokeWidth: 7 };
    return graphic(t('复发率 ', 'Recurrence rate ') + fmtPct(rate), '0 0 76 76',
      h('circle', { ...shape, stroke: 'var(--line)' }),
      h('circle', { ...shape, pathLength: 100, stroke: 'currentColor', transform: 'rotate(-90 38 38)',
        strokeDasharray: Math.min(1, Math.max(0, rate || 0)) * 100 + ' 100' }));
  }

  // Keep labels in HTML so they wrap instead of scaling down with narrow charts.
  function meter(label, segments, limit, ticks = false) {
    let x = 0;
    const bars = segments.map(([value, tone], key) => {
      const width = limit > 0 ? Math.min(1000 - x, Math.max(0, value || 0) / limit * 1000) : 0;
      const bar = h('rect', { key, x, width, height: 10, fill: 'var(--' + tone + ')' });
      x += width;
      return bar;
    });
    return graphic(label, '0 0 1000 10',
      h('rect', { width: 1000, height: 10, fill: 'var(--line)' }), ...bars,
      ticks && h('rect', { x: 798, width: 4, height: 10, fill: 'var(--ink)' }),
      ticks && h('rect', { x: 995, width: 5, height: 10, fill: 'var(--ink)' }));
  }

  function series(rows, limit = Math.max(1, ...rows.map(row => row[1] || 0))) {
    return h('div', { className: 'plot-series' }, rows.map(([label, value, tone, detail], key) =>
      h('div', { key, className: 'plot-row' }, h('span', null, label),
        meter(label + ' · ' + (detail ?? value), [[value, tone || 'accent']], limit),
        h('strong', null, detail ?? value))));
  }

  const tones = ['accent', 'ink', 'warn', 'muted'];
  function breakdown(title, rows, total, name = title) {
    const label = rows.map(([name, value]) => name + ' ' + value).join(' · ');
    return h('div', { className: 'breakdown' },
      title && h('strong', null, title),
      meter((name ? name + ' · ' : '') + label + ' / ' + total,
        rows.map((row, i) => [row[1], row[2] || tones[i]]), total),
      h('div', { className: 'plot-key' }, rows.map(([name, value, tone], key) =>
        h('span', { key }, h('i', { className: 'swatch ' + (tone || tones[key]) }), name + ' ' + value))));
  }

  function ruleSummary(rules, openCategory) {
    const active = rules.filter(rule => rule.state === 'active').length;
    const disabled = rules.filter(rule => rule.state === 'disabled').length;
    return h('div', { className: 'card plot-rules' },
      openCategory ? h('h2', { className: 'card-title' }, t('生效规则分类', 'Active rules by category'))
        : breakdown(t('筛选结果', 'Filtered rules'), [
            [t('生效', 'Active'), active], [t('已停用', 'Disabled'), disabled, 'muted'],
          ], rules.length),
      h('div', { className: 'plot-cats' }, CATS.map(cat => {
        const count = rules.filter(rule => rule.category === cat).length;
        const props = { key: cat, className: 'plot-cat' };
        if (openCategory) {
          props.type = 'button';
          props['data-category'] = cat;
          props.onClick = () => openCategory(cat);
        }
        return h(openCategory ? 'button' : 'div', props,
          h('span', { className: 'plot-caption' }, catName(cat), h('strong', null, count + (openCategory ? ' ↗' : ''))),
          meter(catName(cat) + ' · ' + count + ' / ' + rules.length, [[count, 'accent']], rules.length));
      })));
  }

  function targetBudgets(targets) {
    return h('section', { className: 'card' },
      h('div', { className: 'card-head' },
        h('h2', { className: 'card-title' }, t('同步目标注入预算', 'Sync target budgets')),
        h('span', { className: 'card-note' }, t('参考线 80% / 100%', 'Guides at 80% / 100%'))),
      !targets.length && empty(t('暂无同步目标。', 'No sync targets.')),
      targets.map((target, key) => {
        const { block_bytes: used, budget_bytes: max, status } = target;
        const ratio = max > 0 ? used / max : null;
        const detail = used + ' / ' + max + ' B · ' + fmtPct(ratio);
        const name = target.target + ' · ' + scopeText(target.scope, target.project_path);
        return h('div', { key, className: 'target-meter' },
          h('div', { className: 'plot-caption' }, h('span', null, name), statusPill(status),
            h('strong', null, detail)),
          meter(name + ' · ' + detail, [[used, ratio >= 1 ? 'danger' : ratio >= 0.8 ? 'warn' : 'accent']], max, true));
      }));
  }

  function rateComparison(growth) {
    const past = growth.previous_window.recurrence_rate;
    return series([
      [t('本期', 'Current'), growth.recurrence_rate, 'accent', fmtPct(growth.recurrence_rate)],
      [t('上期', 'Previous'), past, 'muted', fmtPct(past)],
    ], 1);
  }

  function healthSummary(d, p) {
    return h('div', { className: 'card plot-pair' },
      breakdown(d.ok ? t('检查通过', 'Checks passed') : t('需要检查', 'Needs review'), [
        [t('错误', 'Errors'), d.counts.errors, 'danger'],
        [t('警告', 'Warnings'), d.counts.warnings, 'warn'],
      ], d.counts.errors + d.counts.warnings),
      breakdown(t('维护建议', 'Maintenance suggestions'), [
        [t('高复发', 'Recurring'), p.high_recurrence.items.length],
        [t('候选积压', 'Backlog'), p.pending_candidates.items.length],
        [t('近似重复', 'Near duplicates'), p.near_duplicates.items.length],
        [t('预算提醒', 'Budget alerts'), p.budget.items.length],
      ], p.high_recurrence.items.length + p.pending_candidates.items.length + p.near_duplicates.items.length + p.budget.items.length));
  }

  function poolChart(dp, zone, label, max) {
    const rows = dp.catalog.cards.map(card => {
      const entry = dp.entries.find(e => e.card === card.card && e.zone === zone && e.state === 'active');
      return [t(card.zh, card.en), entry ? utf8Bytes(entry.text) : 0];
    });
    return breakdown('', rows, max, label);
  }
  // End chart helpers

  function renderOverview(view) {
    var r = state.report;
    var g = r.growth;
    var d = state.doctor;
    var p = state.prune;

    var rateTone = '';
    if (g.recurrence_rate !== null && g.recurrence_rate >= 0.5) rateTone = 'warn';
    if (g.recurrence_rate !== null && g.recurrence_rate >= 0.75) rateTone = 'danger';

    function shortcut(status, label, value, sub) {
      var control = el('button', 'jump');
      control.type = 'button';
      control.addEventListener('click', function () {
        filters = { q: '', scope: 'all', category: 'all', state: status };
        goTab('rules');
      });
      return add(control, el('span', 'stat-label', label + ' ↗'),
        el('strong', 'stat-value', value), el('span', 'stat-sub', sub));
    }
    var ring = el('div', 'rate-ring ' + rateTone);
    ring.appendChild(recurrenceRing(g.recurrence_rate));
    ring.appendChild(el('strong', '', fmtPct(g.recurrence_rate)));
    var summary = el('div', 'summary');
    add(summary,
      add(el('div', 'metrics shortcuts'),
        shortcut('active', t('生效规则', 'Active rules'), state.counts.active_rules, t('全局 ', 'Global ') + r.scopes.global_active + t(' · 项目 ', ' · Project ') + r.scopes.project_active),
        shortcut('disabled', t('已停用', 'Disabled'), state.counts.disabled_rules, t('不参与同步', 'Excluded from sync'))),
      add(el('div', 'metrics pulse'), ring,
        add(el('div'), el('strong', '', t('近 ', 'Recurrence over ') + r.days + t(' 天复发率', ' days')),
          el('div', 'stat-sub', g.corrections_total ? g.corrections_total + t(' 次纠正 · ', ' corrections · ') + g.recurrences + t(' 次复发', ' recurrences') : t('尚无纠正记录', 'No corrections yet')),
          el('div', 'stat-sub', g.previous_window.corrections_total ? t('上期 ', 'Previous ') + fmtPct(g.previous_window.recurrence_rate) : t('上期无基线', 'No previous baseline')))),
      add(el('div', 'metrics totals'),
        stat(t('待定候选', 'Pending candidates'), state.counts.candidates, t('确认前不同步', 'Sync after confirmation'), state.counts.candidates ? 'warn' : ''),
        stat(t('事件总数', 'Total events'), r.totals.events_total, t('损坏行 ', 'Invalid rows ') + r.totals.invalid_events, r.totals.invalid_events ? 'danger' : '')));
    view.appendChild(summary);
    view.appendChild(ruleSummary(state.rules.filter(rule => rule.state === 'active'), function (category) {
      filters = { q: '', scope: 'all', category, state: 'active' };
      goTab('rules');
    }));

    var cols = el('div', 'grid cols-2');

    var growthCard = sectionCard(t('成长快照', 'Growth snapshot'), t('最近 ', 'Last ') + r.days + t(' 天', ' days'));
    var growthBody = el('div');
    growthBody.appendChild(el('div', 'card-note', fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end)));
    function comparison(label, period) {
      var bar = meter(label + ' · ' + fmtPct(period.recurrence_rate), [[period.recurrence_rate, period === g ? 'accent' : 'muted']], 1);
      var detail = period.corrections_total
        ? period.recurrences + ' / ' + period.corrections_total + ' · ' + fmtPct(period.recurrence_rate)
        : t('无记录', 'No records');
      return add(el('div', 'comparison'), el('span', '', label), bar, el('strong', '', detail));
    }
    add(growthBody, el('h3', 'subhead', t('复发次数 / 纠正次数', 'Recurrences / corrections')), comparison(t('本期', 'Current'), g), comparison(t('上期', 'Previous'), g.previous_window));
    if (g.top_recurring.length > 0) {
      growthBody.appendChild(el('h3', 'subhead', t('复发最多的规则', 'Most recurring rules')));
      var topWrap = el('div', 'top-recurring');
      for (var i = 0; i < Math.min(3, g.top_recurring.length); i += 1) {
        var item = g.top_recurring[i];
        var row = el('div', 'recurring-item');
        var rowHead = el('div', 'row');
        add(rowHead, el('span', 'mono', item.rule_id), statePill(item.state), pill('× ' + item.count, 'accent'));
        add(row, rowHead, el('div', 'text', item.text));
        topWrap.appendChild(row);
      }
      growthBody.appendChild(topWrap);
    } else {
      growthBody.appendChild(empty(t('当前窗口还没有复发记录。', 'No recurrences in this period.')));
    }
    var growthFoot = el('div', 'subrow');
    growthFoot.appendChild(linkButton(t('查看成长与周报 →', 'View growth and weekly report →'), function () { goTab('growth'); }));
    growthBody.appendChild(growthFoot);
    growthCard.appendChild(growthBody);

    var healthCard = sectionCard(t('健康摘要', 'Health summary'), t('检查与建议', 'Checks and suggestions'));
    var healthBody = el('div');
    var okRow = el('div', 'subrow');
    add(okRow,
      pill(d.ok ? t('检查通过', 'Checks passed') : t('需要检查', 'Needs review'), d.ok ? 'ok' : 'danger'),
      pill(t('错误 ', 'Errors ') + d.counts.errors, d.counts.errors > 0 ? 'danger' : 'muted'),
      pill(t('警告 ', 'Warnings ') + d.counts.warnings, d.counts.warnings > 0 ? 'warn' : 'muted')
    );
    healthBody.appendChild(okRow);
    healthBody.appendChild(el('h3', 'subhead', t('规则维护建议', 'Maintenance suggestions')));
    var pruneKv = el('dl', 'kv');
    add(pruneKv,
      el('dt', '', t('高复发规则', 'Frequently recurring rules')), el('dd', '', p.high_recurrence.items.length + t(' 条（窗口内复发 ≥ ', ' (recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次）', ')')),
      el('dt', '', t('候选积压', 'Pending backlog')), el('dd', '', p.pending_candidates.items.length + t(' 条（超过 ', ' (over ') + p.thresholds.candidate_days + t(' 天未处理）', ' days old)')),
      el('dt', '', t('近似重复', 'Near duplicates')), el('dd', '', p.near_duplicates.items.length + t(' 对（Jaccard ≥ ', ' pairs (Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard + t('）', ')')),
      el('dt', '', t('预算提醒', 'Budget alerts')), el('dd', '', p.budget.items.length + t(' 条（active > ', ' (active > ') + p.thresholds.max_active_rules + t(' 或注入块 ≥ ', ' or block ≥ ') + p.thresholds.dsh_block_warn_bytes + t(' bytes）', ' bytes)'))
    );
    healthBody.appendChild(pruneKv);
    var healthFoot = el('div', 'subrow');
    healthFoot.appendChild(linkButton(t('查看健康检查 →', 'View health checks →'), function () { goTab('health'); }));
    healthBody.appendChild(healthFoot);
    healthCard.appendChild(healthBody);

    add(cols, growthCard, healthCard);
    view.appendChild(cols);
    view.appendChild(targetBudgets(d.targets));

    var syncCard = sectionCard(t('同步目标', 'Sync targets'), t('来自最近 sync 事件', 'Latest sync events'));
    if (r.sync_targets.length === 0) {
      syncCard.appendChild(empty(t('还没有 sync 记录。运行 tailor sync --target dsh 后，这里会显示目标文件、规则数与窗口内写入次数。', 'No sync history. Run tailor sync --target dsh to see files, rule counts and writes in this period.')));
    } else {
      var syncWrap = el('div', 'table-wrap');
      var syncTable = el('table');
      var syncHead = el('tr');
      add(syncHead,
        el('th', '', t('目标', 'Target')), el('th', '', t('范围', 'Scope')), el('th', '', t('路径', 'Path')),
        el('th', '', t('最近写入', 'Last write')), el('th', '', t('规则 / legacy', 'Rules / legacy')), el('th', '', t('窗口内写入', 'Writes this period'))
      );
      var thead = el('thead'); thead.appendChild(syncHead); syncTable.appendChild(thead);
      var tbody = el('tbody');
      for (var s = 0; s < r.sync_targets.length; s += 1) {
        var targetEntry = r.sync_targets[s];
        var tr = el('tr');
        add(tr,
          el('td', 'mono', targetEntry.target),
          el('td', '', scopeText(targetEntry.scope, targetEntry.project_path)),
          el('td', 'mono', targetEntry.path),
          el('td', '', fmtTime(targetEntry.last_written_at)),
          el('td', '', targetEntry.last_rules_count + ' / ' + targetEntry.last_legacy_count),
          el('td', '', String(targetEntry.writes_in_window))
        );
        tbody.appendChild(tr);
      }
      syncTable.appendChild(tbody);
      syncWrap.appendChild(syncTable);
      syncCard.appendChild(syncWrap);
    }
    view.appendChild(syncCard);

    var pendingCard = sectionCard(t('待定候选', 'Pending candidates'), state.candidates.length + t(' 条待确认', ' awaiting confirmation'));
    if (state.candidates.length === 0) {
      pendingCard.appendChild(empty(t('没有待定候选。', 'No pending candidates.')));
    } else {
      for (var c = 0; c < state.candidates.length; c += 1) {
        pendingCard.appendChild(candidateCard(state.candidates[c]));
      }
    }
    view.appendChild(pendingCard);
  }

  function sourceKindLabel(kind) {
    if (kind === 'correction') return t('纠正', 'Correction');
    if (kind === 'self-review') return t('AI 自查', 'Self-review');
    return t('手工', 'Manual');
  }

  function highRecurrenceMap() {
    var map = Object.create(null);
    var items = state && state.prune && state.prune.high_recurrence && state.prune.high_recurrence.items;
    if (Array.isArray(items)) {
      for (var i = 0; i < items.length; i += 1) map[items[i].rule_id] = items[i].count;
    }
    return map;
  }

  function guardrailBadge() {
    return el(
      'span',
      'guardrail-badge',
      t('文字提示词多次漏执行，建议精简或下沉为脚本/lint/hook', 'Prose prompt missed repeatedly — simplify or enforce via script/lint/hook')
    );
  }

  function renderSyncBanner() {
    var banner = document.getElementById('sync-banner');
    var syncBtn = document.getElementById('sync-hosts');
    if (syncBtn) {
      syncBtn.hidden = !syncWritable;
      syncBtn.disabled = syncing || saving || profileSaving || document.getElementById('refresh').disabled || !document.getElementById('snapshot').hidden;
      syncBtn.textContent = syncing ? t('同步中…', 'Syncing…') : t('一键同步到宿主', 'Sync Hosts');
    }
    if (!banner || !state || !state.sync) return;
    if (!state.sync.needsSync) {
      banner.hidden = true;
      banner.textContent = '';
      return;
    }
    var drifted = (state.sync.driftedTargets || []).join(', ');
    banner.hidden = false;
    banner.textContent = syncWritable
      ? t('检测到未同步变更（目标：' + drifted + '）。点击右上角「一键同步到宿主」使规则与已开启的画像生效。',
          'Unsynced changes detected (targets: ' + drifted + '). Click Sync Hosts to update managed blocks.')
      : t('检测到未同步变更（目标：' + drifted + '）。运行 tailor sync --all 同步到宿主。',
          'Unsynced changes detected (targets: ' + drifted + '). Run tailor sync --all to update host files.');
  }

  async function triggerSyncHosts() {
    if (!syncWritable || syncing || saving || profileSaving) return;
    var refresh = document.getElementById('refresh');
    if (refresh.disabled || !document.getElementById('snapshot').hidden) return;
    var feedback = document.getElementById('rule-feedback');
    syncing = true;
    refresh.disabled = true;
    feedback.hidden = true;
    renderSyncBanner();
    if (writable) updateSwitches();
    try {
      var response = await window.__tailorSyncHosts();
      if (!response || !response.state) throw new Error('Sync failed');
      state = response.state;
      var targets = (response.result && response.result.targets) || [];
      var summary = targets.map(function (item) {
        var st = item.status === 'written' ? t('已写入', 'written') : item.status === 'unchanged' ? t('已是最新', 'up to date') : t('失败', 'failed');
        return item.target + ': ' + st;
      }).join(' · ');
      feedback.textContent = (response.result && response.result.ok
        ? t('宿主同步完成：', 'Host sync complete: ')
        : t('部分宿主同步失败：', 'Host sync completed with errors: ')) + (summary || t('完成', 'done'));
      render();
    } catch (_) {
      feedback.textContent = t('宿主同步失败，请刷新后核对健康检查页。', 'Host sync failed. Refresh and check the Health tab.');
    } finally {
      feedback.hidden = false;
      syncing = false;
      refresh.disabled = false;
      renderSyncBanner();
      if (writable) updateSwitches();
    }
  }

  async function handleCandidate(c, action, decision, targets) {
    if (!candidateWritable || saving || profileSaving || syncing) return;
    var refresh = document.getElementById('refresh');
    if (refresh.disabled || !document.getElementById('snapshot').hidden) return;
    var feedback = document.getElementById('rule-feedback');
    saving = true;
    refresh.disabled = true;
    feedback.hidden = true;
    renderSyncBanner();
    if (writable) updateSwitches();
    try {
      var payload = { action: action, id: c.id, updated: c.updated, explicitConfirmation: true };
      if (decision) payload.decision = decision;
      if (targets && targets.length) payload.targets = targets;
      var next = await window.__tailorResolveCandidate(payload);
      if (!next) throw new Error('Unconfirmed candidate action');
      state = next;
      feedback.textContent = action === 'confirm'
        ? c.id + t(' 已确认启用。点击「一键同步到宿主」写入宿主文件。', ' confirmed and enabled. Click Sync Hosts to write target files.')
        : c.id + t(' 已驳回。', ' rejected.');
      render();
    } catch (_) {
      feedback.textContent = t('无法完成候选操作，请刷新后核对。', 'Could not resolve candidate. Refresh and try again.');
    } finally {
      feedback.hidden = false;
      saving = false;
      refresh.disabled = false;
      renderSyncBanner();
      if (writable) updateSwitches();
    }
  }

  function candidateCard(c) {
    var box = el('div', 'recurring-item');
    var head = el('div', 'row');
    add(head,
      el('span', 'mono', c.id),
      statePill(c.state),
      catPill(c.category, catName(c.category)),
      pill(scopeText(c.scope, c.project_path), 'scope'),
      c.source && c.source.kind ? pill(sourceKindLabel(c.source.kind), c.source.kind === 'self-review' ? 'warn' : 'muted') : null,
      c.conflicts.length > 0 ? pill(t('冲突 ', 'Conflicts ') + c.conflicts.join(', '), 'danger') : null
    );
    add(box, head, el('div', 'text', c.text));
    var meta = el('div', 'subrow');
    add(meta, el('span', '', t('记录于 ', 'Recorded ') + fmtTime(c.created) + t(' · 更新于 ', ' · Updated ') + fmtTime(c.updated)));
    add(box, meta);
    if (c.source && c.source.quote) {
      var quote = el('div', 'subrow');
      var quoteLabel = c.source.kind === 'self-review' ? t('返工依据：「', 'Evidence “') : t('原话：「', 'Quote “');
      add(quote, el('span', '', quoteLabel + c.source.quote + t('」', '”')));
      add(box, quote);
    }
    if (candidateWritable && document.getElementById('snapshot').hidden) {
      var actRow = el('div', 'cand-actions');
      var busy = saving || profileSaving || syncing || document.getElementById('refresh').disabled;
      if (c.conflicts.length === 0) {
        var confirmBtn = button(t('确认启用', 'Confirm & Enable'), function () {
          handleCandidate(c, 'confirm');
        }, 'dp-btn dp-primary');
        confirmBtn.id = 'cand-confirm-' + c.id;
        confirmBtn.disabled = busy;
        actRow.appendChild(confirmBtn);
      } else {
        var superBtn = button(t('取代旧规则并启用', 'Confirm (Supersede)'), function () {
          handleCandidate(c, 'confirm', 'supersede', c.conflicts);
        }, 'dp-btn dp-primary');
        superBtn.id = 'cand-supersede-' + c.id;
        superBtn.disabled = busy;
        var keepBtn = button(t('两者均保留并启用', 'Confirm (Keep Both)'), function () {
          handleCandidate(c, 'confirm', 'keep-both', c.conflicts);
        }, 'dp-btn');
        keepBtn.id = 'cand-keep-' + c.id;
        keepBtn.disabled = busy;
        add(actRow, superBtn, keepBtn);
      }
      var rejectBtn = button(t('驳回', 'Reject'), function () {
        handleCandidate(c, 'reject');
      }, 'dp-btn');
      rejectBtn.id = 'cand-reject-' + c.id;
      rejectBtn.disabled = busy;
      actRow.appendChild(rejectBtn);
      box.appendChild(actRow);
    }
    return box;
  }

  function renderRules(view) {
    var toolbar = el('div', 'card toolbar');
    var search = el('input');
    search.type = 'search';
    search.value = filters.q;
    search.placeholder = t('搜索规则 / ID / 分类 / 原话…', 'Search rules, IDs, categories or quotes…');
    search.setAttribute('aria-label', t('搜索规则', 'Search rules'));
    search.addEventListener('input', function () { filters.q = search.value; renderRuleList(); });

    var scopeSel = el('select');
    scopeSel.setAttribute('aria-label', t('按范围筛选', 'Filter by scope'));
    add(scopeSel, option(t('全部范围', 'All scopes'), 'all'), option(t('全局', 'Global'), 'global'), option(t('项目', 'Project'), 'project'));
    scopeSel.value = filters.scope;
    scopeSel.addEventListener('change', function () { filters.scope = scopeSel.value; renderRuleList(); });

    var catSel = el('select');
    catSel.setAttribute('aria-label', t('按分类筛选', 'Filter by category'));
    catSel.appendChild(option(t('全部分类', 'All categories'), 'all'));
    for (var i = 0; i < CATS.length; i += 1) catSel.appendChild(option(categoryLabel(CATS[i]), CATS[i]));
    catSel.value = filters.category;
    catSel.addEventListener('change', function () { filters.category = catSel.value; renderRuleList(); });

    var stateSel = el('select');
    stateSel.setAttribute('aria-label', t('按状态筛选', 'Filter by status'));
    add(stateSel, option(t('全部状态', 'All statuses'), 'all'), option(t('生效', 'Active'), 'active'), option(t('已停用', 'Disabled'), 'disabled'));
    stateSel.value = filters.state;
    stateSel.addEventListener('change', function () { filters.state = stateSel.value; renderRuleList(); });

    var reset = button(t('清除筛选', 'Clear filters'), function () {
      filters = { q: '', scope: 'all', category: 'all', state: 'all' };
      search.value = '';
      scopeSel.value = catSel.value = stateSel.value = 'all';
      renderRuleList();
      search.focus();
    });
    add(toolbar, search, scopeSel, catSel, stateSel, reset);
    view.appendChild(toolbar);
    var charts = el('div');
    charts.id = 'rules-charts';
    view.appendChild(charts);

    var count = el('div', 'list-count');
    count.id = 'rules-count';
    count.setAttribute('role', 'status');
    view.appendChild(count);

    var list = el('div', 'rule-list');
    list.id = 'rules-list';
    view.appendChild(list);
    renderRuleList();
    if (state.candidates.length > 0) {
      var pending = sectionCard(t('待定候选', 'Pending candidates'), state.candidates.length + t(' 条待确认', ' awaiting confirmation'));
      for (var ci = 0; ci < state.candidates.length; ci += 1) {
        pending.appendChild(candidateCard(state.candidates[ci]));
      }
      view.appendChild(pending);
    }
  }

  function option(text, value) {
    var o = el('option', '', text);
    o.value = value;
    return o;
  }

  function renderRuleList() {
    var list = document.getElementById('rules-list');
    var count = document.getElementById('rules-count');
    if (!list || !count) return;
    clear(list);
    var q = filters.q.trim().toLowerCase();
    var filtered = state.rules.filter(function (r) {
      if (filters.scope !== 'all' && r.scope !== filters.scope) return false;
      if (filters.category !== 'all' && r.category !== filters.category) return false;
      if (filters.state !== 'all' && r.state !== filters.state) return false;
      if (q) {
        var haystack = [r.id, r.text, r.category, catName(r.category), CAT_LABELS[r.category], r.project_path || '', r.source && r.source.quote ? r.source.quote : ''].join(' ').toLowerCase();
        if (haystack.indexOf(q) < 0) return false;
      }
      return true;
    });
    filtered.sort(function (a, b) {
      var ao = a.state === 'active' ? 0 : 1;
      var bo = b.state === 'active' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return a.id.localeCompare(b.id);
    });
    count.textContent = t('显示 ', 'Showing ') + filtered.length + ' / ' + state.rules.length + t(' 条规则', ' rules');
    var charts = document.getElementById('rules-charts');
    clear(charts);
    charts.appendChild(ruleSummary(filtered));
    if (filtered.length === 0) {
      list.appendChild(empty(state.rules.length ? t('没有匹配的规则。可清除筛选后重试。', 'No matching rules. Try clearing filters.') : t('规则库为空，确认规则后会显示在这里。', 'Confirmed rules will appear here.')));
      return;
    }
    for (var i = 0; i < filtered.length; i += 1) list.appendChild(ruleCard(filtered[i]));
  }

  function updateSwitches() {
    var disabled = document.getElementById('refresh').disabled || !document.getElementById('snapshot').hidden;
    document.querySelectorAll('.rule-switch').forEach(function (control) { control.disabled = disabled; });
  }

  async function changeRule(rule, control) {
    var refresh = document.getElementById('refresh');
    if (saving || refresh.disabled || control.disabled) return;
    var feedback = document.getElementById('rule-feedback');
    var enabled = rule.state !== 'active';
    saving = true;
    refresh.disabled = true;
    feedback.hidden = true;
    updateSwitches();
    try {
      var next = await window.__tailorSetRule({ id: rule.id, enabled: enabled, updated: rule.updated });
      if (!next || !next.rules.some(function (item) {
        return item.id === rule.id && item.state === (enabled ? 'active' : 'disabled');
      })) throw new Error('Unconfirmed rule state');
      state = next;
      render();
      feedback.textContent = rule.id + (enabled ? t(' 已启用', ' enabled') : t(' 已停用', ' disabled'))
        + (syncWritable
          ? t('。点击「一键同步到宿主」写入宿主文件。', '. Click Sync Hosts to update target files.')
          : t('。运行 tailor sync --all 更新同步目标。', '. Run tailor sync --all to update target files.'));
    } catch (_) {
      feedback.textContent = t('无法确认更改，请刷新后核对。', 'Could not confirm the change. Refresh to check the rule.');
    } finally {
      feedback.hidden = false;
      saving = false;
      refresh.disabled = false;
      updateSwitches();
      if (tab === 'rules') {
        var target = document.getElementById(control.id) || document.getElementById('tab-rules');
        target.focus({ preventScroll: true });
      }
    }
  }

  function ruleCard(r) {
    var card = el('article', 'rule-card' + (r.state === 'disabled' ? ' is-disabled' : ''));
    var top = el('div', 'rule-top');
    var highMap = highRecurrenceMap();
    add(top,
      el('span', 'mono rule-id', r.id),
      statePill(r.state),
      catPill(r.category, categoryLabel(r.category)),
      pill(scopeText(r.scope, r.project_path), 'scope'),
      highMap[r.id] >= 2 ? guardrailBadge() : null
    );
    if (writable) {
      var control = button('', function () { changeRule(r, control); });
      control.id = 'switch-' + r.id;
      control.className = 'rule-switch';
      control.setAttribute('role', 'switch');
      control.setAttribute('aria-checked', String(r.state === 'active'));
      control.setAttribute('aria-label', t('启用规则 ', 'Enable rule ') + r.id);
      control.disabled = document.getElementById('refresh').disabled || !document.getElementById('snapshot').hidden;
      top.appendChild(control);
    }
    add(card, top, el('p', 'rule-text', r.text));
    if (r.source && r.source.quote) {
      card.appendChild(el('div', 'rule-quote', t('「', '“') + r.source.quote + t('」', '”')));
    }
    var meta = el('div', 'rule-meta');
    add(meta, el('span', '', r.source && r.source.quote ? sourceMeta(r.source) : sourceText(r.source)));
    if (r.tags && r.tags.length > 0) add(meta, el('span', '', t('标签 ', 'Tags ') + r.tags.join(', ')));
    if (r.superseded_by) add(meta, el('span', '', t('被 ', 'Replaced by ') + r.superseded_by + t(' 取代', '')));
    add(card, meta);
    return card;
  }

  function renderGrowth(view) {
    var r = state.report;
    var g = r.growth;
    var p = state.prune;

    add(view, statGrid([
      [t('窗口内纠正', 'Corrections'), g.corrections_total, t('最近 ', 'Last ') + r.days + t(' 天', ' days')],
      [t('复发', 'Recurrences'), g.recurrences, t('命中 active 规则的纠正', 'Corrections matching active rules')],
      [t('复发率', 'Recurrence rate'), fmtPct(g.recurrence_rate), t('复发的纠正 / 全部纠正', 'Recurring corrections / all corrections')],
      [t('上一窗口复发率', 'Previous recurrence rate'), fmtPct(g.previous_window.recurrence_rate), g.previous_window.corrections_total === 0 ? t('无基线', 'No baseline') : g.previous_window.corrections_total + t(' 次纠正', ' corrections')],
      [t('Top 复发规则', 'Top recurring rules'), g.top_recurring.length, t('最多展示 10 条', 'Up to 10 rules')],
      [t('四桶建议', 'Suggestions'), g.prune.high_recurrence + g.prune.pending_candidates + g.prune.near_duplicates + g.prune.budget, t('高复发 ', 'Recurring ') + g.prune.high_recurrence + t(' · 候选 ', ' · Pending ') + g.prune.pending_candidates + t(' · 重复 ', ' · Duplicates ') + g.prune.near_duplicates + t(' · 预算 ', ' · Budget ') + g.prune.budget]
    ]));

    var noteCard = sectionCard(t('口径说明', 'How this is measured'), null);
    add(view, add(sectionCard(t('复发率对比', 'Recurrence rates')), rateComparison(g)));
    var noteP = el('p', 'scope-note', g.scope_note);
    add(noteCard, noteP);
    var rangeP = el('p', 'scope-note', t('统计窗口：', 'Period ') + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end) + t(' · 事件类型：correction.observed', ' · Event type correction.observed'));
    add(noteCard, rangeP);
    if (g.by_source) {
      add(noteCard, el('p', 'scope-note', t(
        '来源拆解：用户显式纠正 ' + g.by_source.user_corrections + ' 次（复发 ' + g.by_source.user_recurrences + ' 次）· AI 自查漏执行 ' + g.by_source.self_review_gaps + ' 次',
        'Source breakdown: ' + g.by_source.user_corrections + ' user correction(s) (' + g.by_source.user_recurrences + ' recurring) · ' + g.by_source.self_review_gaps + ' AI self-review execution gap(s)'
      )));
    }
    view.appendChild(noteCard);

    var topCard = sectionCard(t('复发最多的规则（Top Recurring Rules）', 'Top recurring rules'), t('规则之后被停用仍会显示并标注状态', 'Includes rules disabled later, with current status'));
    if (g.top_recurring.length) add(topCard, series(g.top_recurring.map(item => [item.rule_id, item.count])));
    if (g.top_recurring.length === 0) {
      topCard.appendChild(empty(t('当前窗口还没有复发记录。', 'No recurrences in this period.')));
    } else {
      for (var i = 0; i < g.top_recurring.length; i += 1) {
        var item = g.top_recurring[i];
        var box = el('div', 'recurring-item');
        var row = el('div', 'row');
        add(row,
          el('span', 'mono', item.rule_id),
          statePill(item.state),
          pill('× ' + item.count, 'accent'),
          item.category ? catPill(item.category, catName(item.category)) : null,
          item.scope ? pill(scopeText(item.scope, item.project_path), 'scope') : null
        );
        add(box, row, el('div', 'text', item.text));
        topCard.appendChild(box);
      }
    }
    view.appendChild(topCard);

    var actCard = sectionCard(t('窗口内活动', 'Activity this period'), t('最近 ', 'Last ') + r.days + t(' 天', ' days'));
    actCard.appendChild(series(ACTIVITY.map(([key, label]) => [label, r.activity[key] || 0])));
    view.appendChild(actCard);

    var highCard = sectionCard(t('高复发规则（只读建议）', 'Frequently recurring rules (read-only)'), t('窗口内复发 ≥ ', 'Recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次', ' times'));
    if (p.high_recurrence.items.length === 0) {
      highCard.appendChild(empty(t('没有达到阈值的高复发规则。', 'No rules reached the recurrence threshold.')));
    } else {
      highCard.appendChild(el('p', 'scope-note', p.high_recurrence.suggestion));
      for (var h = 0; h < p.high_recurrence.items.length; h += 1) {
        var hi = p.high_recurrence.items[h];
        var hbox = el('div', 'suggestion-item');
        var hrow = el('div', 'row');
        add(hrow,
          el('span', 'mono', hi.rule_id),
          pill('× ' + hi.count, 'warn'),
          catPill(hi.category, catName(hi.category)),
          pill(scopeText(hi.scope, hi.project_path), 'scope'),
          guardrailBadge()
        );
        add(hbox, hrow, el('div', 'text', hi.text));
        add(hbox, el('div', 'subrow', t('最近原话：「', 'Latest quote “') + hi.latest_quote + t('」 · ', '” · ') + fmtTime(hi.latest_at)));
        highCard.appendChild(hbox);
      }
    }
    view.appendChild(highCard);

    var staleCard = sectionCard(t('候选积压（只读建议）', 'Pending backlog (read-only)'), t('超过 ', 'Over ') + p.thresholds.candidate_days + t(' 天未处理', ' days old'));
    if (p.pending_candidates.items.length === 0) {
      staleCard.appendChild(empty(t('没有超过 ', 'No candidates older than ') + p.thresholds.candidate_days + t(' 天未处理的候选。', ' days.')));
    } else {
      staleCard.appendChild(el('p', 'scope-note', p.pending_candidates.suggestion));
      for (var s = 0; s < p.pending_candidates.items.length; s += 1) {
        var pc = p.pending_candidates.items[s];
        var pbox = el('div', 'suggestion-item');
        var prow = el('div', 'row');
        add(prow,
          el('span', 'mono', pc.id),
          pill(t('等待 ', 'Waiting ') + pc.waiting_days + t(' 天', ' days'), 'warn'),
          catPill(pc.category, catName(pc.category)),
          pill(scopeText(pc.scope, pc.project_path), 'scope')
        );
        add(pbox, prow, el('div', 'text', pc.text));
        add(pbox, el('div', 'subrow', t('创建于 ', 'Created ') + fmtTime(pc.created) + t(' · 更新于 ', ' · Updated ') + fmtTime(pc.updated)));
        staleCard.appendChild(pbox);
      }
    }
    view.appendChild(staleCard);
  }

  function statusPill(status) {
    if (status === 'ok') return pill(t('正常', 'Healthy'), 'ok');
    if (status === 'missing') return pill(t('缺失', 'Missing'), 'muted');
    if (status === 'drift') return pill(t('漂移', 'Drift'), 'warn');
    if (status === 'unpaired') return pill(t('区块未配对', 'Unpaired block'), 'danger');
    if (status === 'error') return pill(t('错误', 'Error'), 'danger');
    return pill(status, 'danger');
  }

  function renderHealth(view) {
    var d = state.doctor;
    var p = state.prune;

    add(view, statGrid([
      [t('doctor 状态', 'Doctor status'), d.ok ? t('正常', 'Healthy') : t('有问题', 'Issues found'), d.ok ? t('未发现 error 级问题', 'No errors found') : t('存在 error 级问题', 'Errors found'), d.ok ? 'ok' : 'danger'],
      [t('错误', 'Errors'), d.counts.errors, 'doctor findings'],
      [t('警告', 'Warnings'), d.counts.warnings, 'doctor findings'],
      [t('规则 / 候选', 'Rules / candidates'), d.counts.active_rules + ' / ' + d.counts.candidates, d.counts.rules + t(' 条规则（含停用）· ', ' rules including disabled · ') + d.counts.legacy + ' legacy'],
      [t('事件', 'Events'), d.counts.events, t('events.jsonl 可解析行数', 'Valid rows in events.jsonl')],
      [t('四桶建议', 'Suggestions'), p.high_recurrence.items.length + p.pending_candidates.items.length + p.near_duplicates.items.length + p.budget.items.length, t('只读，不自动修改', 'Read-only suggestions')]
    ]));

    add(view, healthSummary(d, p));
    var docCard = sectionCard(t('Doctor 检查结果', 'Doctor findings'), t('只读检查，不修复', 'Diagnostics only'));
    if (d.findings.length === 0) {
      docCard.appendChild(empty(t('没有发现问题。', 'No issues found.')));
    } else {
      for (var i = 0; i < d.findings.length; i += 1) {
        var f = d.findings[i];
        var row = el('div', 'finding');
        add(row,
          pill(f.severity === 'error' ? t('错误', 'Errors') : t('警告', 'Warnings'), f.severity === 'error' ? 'danger' : 'warn'),
          el('span', 'mono', f.code),
          el('span', 'msg', f.message)
        );
        var where = [];
        if (f.path) where.push(f.path);
        if (f.id) where.push(f.id);
        if (where.length > 0) add(row, el('span', 'where', where.join(' · ')));
        docCard.appendChild(row);
      }
    }
    view.appendChild(docCard);
    view.appendChild(targetBudgets(d.targets));

    var targetCard = sectionCard(t('同步目标检查', 'Sync target checks'), d.targets.length + t(' 个目标', ' targets'));
    if (d.targets.length === 0) {
      targetCard.appendChild(empty(t('没有需要检查的同步目标。', 'No sync targets to check.')));
    } else {
      var wrap = el('div', 'table-wrap');
      var table = el('table');
      var headRow = el('tr');
      add(headRow, el('th', '', t('目标', 'Target')), el('th', '', t('范围', 'Scope')), el('th', '', t('路径', 'Path')), el('th', '', t('状态', 'Status')), el('th', '', t('注入块 / 预算', 'Block / budget')));
      var thead = el('thead'); thead.appendChild(headRow); table.appendChild(thead);
      var tbody = el('tbody');
      for (var targetEntry = 0; targetEntry < d.targets.length; targetEntry += 1) {
        var tg = d.targets[targetEntry];
        var tr = el('tr');
        var pct = fmtPct(tg.budget_bytes > 0 ? tg.block_bytes / tg.budget_bytes : null);
        var sizeCell = el('td', '', tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes (' + pct + ')');
        add(tr,
          el('td', 'mono', tg.target),
          el('td', '', scopeText(tg.scope, tg.project_path)),
          el('td', 'mono', tg.path),
          add(el('td'), statusPill(tg.status)),
          sizeCell
        );
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
      targetCard.appendChild(wrap);
    }
    view.appendChild(targetCard);

    var dupCard = sectionCard(t('近似重复规则（只读）', 'Near duplicates (read-only)'), p.near_duplicates.items.length + t(' 对 · Jaccard ≥ ', ' pairs · Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard);
    if (p.near_duplicates.items.length === 0) {
      dupCard.appendChild(empty(t('没有近似重复的 active 规则。', 'No near-duplicate active rules.')));
    } else {
      dupCard.appendChild(el('p', 'scope-note', p.near_duplicates.suggestion));
      for (var n = 0; n < p.near_duplicates.items.length; n += 1) {
        var dup = p.near_duplicates.items[n];
        var dbox = el('div', 'suggestion-item');
        var dhead = el('div', 'dup-head');
        add(dhead,
          pill(t('相似度 ', 'Similarity ') + Math.round(dup.similarity * 100) + '%', 'warn'),
          dup.exact ? pill(t('归一化后相同', 'Identical after normalization'), 'danger') : null,
          catPill(dup.category, catName(dup.category)),
          pill(scopeText(dup.scope, dup.project_path), 'scope')
        );
        var dgrid = el('div', 'dup-grid');
        var left = el('div', 'dup-side');
        add(left, el('span', 'who mono', dup.left.id), dup.left.text);
        var right = el('div', 'dup-side');
        add(right, el('span', 'who mono', dup.right.id), dup.right.text);
        add(dgrid, left, right);
        add(dbox, dhead, dgrid);
        dupCard.appendChild(dbox);
      }
    }
    view.appendChild(dupCard);

    var budgetCard = sectionCard(t('预算提醒（只读）', 'Budget alerts (read-only)'), 'active > ' + p.thresholds.max_active_rules + t(' · DSH ≥ ', ' · DSH ≥ ') + p.thresholds.dsh_block_warn_bytes + ' B · Antigravity ≥ ' + (p.thresholds.antigravity_block_warn_bytes || 19200) + ' B');
    if (p.budget.items.length === 0) {
      budgetCard.appendChild(empty(t('规则数量与注入块大小均在预算内。', 'Rule count and block size are within budget.')));
    } else {
      budgetCard.appendChild(el('p', 'scope-note', p.budget.suggestion));
      for (var b = 0; b < p.budget.items.length; b += 1) {
        var bi = p.budget.items[b];
        var bbox = el('div', 'suggestion-item');
        var brow = el('div', 'row');
        add(brow, pill(bi.kind, 'warn'), el('span', 'mono', bi.current + ' / ' + bi.threshold));
        add(bbox, brow, el('div', 'text', bi.message));
        budgetCard.appendChild(bbox);
      }
    }
    view.appendChild(budgetCard);

    var noteCard = sectionCard(t('只读与阈值说明', 'Thresholds and scope'), null);
    add(noteCard,
      el('p', 'scope-note', p.scope_note),
      el('p', 'scope-note', t('阈值：复发 ≥ ', 'Recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次；候选超过 ', ', candidates older than ') + p.thresholds.candidate_days + t(' 天；近似重复 Jaccard ≥ ', ' days, Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard + t('；active 规则上限 ', ', active rule limit ') + p.thresholds.max_active_rules + t('；DSH 注入块告警 ', ', DSH block warning at ') + p.thresholds.dsh_block_warn_bytes + t(' B（预算 ', ' B (budget ') + p.thresholds.dsh_block_budget_bytes + t(' B）；Antigravity 告警 ', ' B); Antigravity warning at ') + (p.thresholds.antigravity_block_warn_bytes || 19200) + t(' B（预算 ', ' B (budget ') + (p.thresholds.antigravity_block_budget_bytes || 24000) + t(' B）。', ' B).'))
    );
    view.appendChild(noteCard);

    var legacyCard = sectionCard(t('Legacy 规则包', 'Legacy packs'), state.legacy.length + t(' 个', ' packs'));
    if (state.legacy.length === 0) {
      legacyCard.appendChild(empty(t('没有导入 legacy 规则包。', 'No legacy packs imported.')));
    } else {
      for (var l = 0; l < state.legacy.length; l += 1) {
        var lv = state.legacy[l];
        var details = el('details', 'legacy');
        var summary = el('summary', '', lv.id + ' · ' + scopeText(lv.scope, lv.project_path) + ' · ' + lv.source_path);
        add(details, summary);
        var info = el('div', 'subrow');
        add(info, el('span', '', t('导入于 ', 'Imported ') + fmtTime(lv.imported_at) + ' · sha256 ' + lv.sha256.slice(0, 12)));
        add(details, info, el('div', 'legacy-text', lv.text));
        legacyCard.appendChild(details);
      }
    }
    view.appendChild(legacyCard);
  }

  function utf8Bytes(str) {
    var s = String(str || '');
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(s).length;
    var total = 0;
    for (var i = 0; i < s.length; i += 1) {
      var code = s.charCodeAt(i);
      if (code < 0x80) total += 1;
      else if (code < 0x800) total += 2;
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        var next = s.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) { total += 4; i += 1; }
        else total += 3;
      } else total += 3;
    }
    return total;
  }

  function zonePoolBytes(dp, zone, excludeCard) {
    var total = 0;
    var entries = Array.isArray(dp.entries) ? dp.entries : [];
    for (var i = 0; i < entries.length; i += 1) {
      var e = entries[i];
      if (e.state !== 'active' || e.zone !== zone) continue;
      if (excludeCard && e.card === excludeCard) continue;
      total += utf8Bytes(e.text);
    }
    return total;
  }

  // Unsaved edits stay in this panel only, including across refreshes and language changes.
  async function submitProfile(payload) {
    var refresh = document.getElementById('refresh');
    if (profileSaving || !profileWritable || refresh.disabled || !document.getElementById('snapshot').hidden) return;
    var zone = (payload.action === 'user-save' || payload.action === 'user-clear') ? 'user' : 'ai';
    var draftKey = payload.card + ':' + zone;
    profileSaving = true;
    refresh.disabled = true;
    profileFeedback = '';
    render();
    try {
      var next = await window.__tailorSetProfile(payload);
      var dp = next && next.dynamic_profile;
      if (!dp || dp.status !== 'ready') throw new Error();
      var rev = dp.revisions && dp.revisions[payload.card] && dp.revisions[payload.card][zone];
      if (rev !== payload.baseRevision + 1) throw new Error();
      var current = dp.entries.find(function (entry) {
        return entry.card === payload.card && entry.zone === zone && entry.state === 'active';
      });
      if (payload.action === 'user-clear' || payload.action === 'ai-clear') {
        if (current) throw new Error();
      } else if (!current || (payload.text && current.text !== payload.text) ||
                 (payload.restoreId && current.derivedFrom !== payload.restoreId)) throw new Error();
      state = next;
      delete profileDrafts[draftKey];
    } catch (_) {
      profileFeedback = payload.card;
    } finally {
      refresh.disabled = false;
      profileSaving = false;
      render();
      if (writable) updateSwitches();
      if (tab === 'profile') {
        var focusTarget = document.getElementById('dp-card-' + payload.card);
        if (focusTarget) focusTarget.focus({ preventScroll: true });
      }
    }
  }

  // Keep the standalone DSH and inline Web/MCP algorithms in sync (test/ui-diff.test.mjs).
  function diffTokens(text) {
    return text.match(/[A-Za-z0-9_.-]+|\\s+|./gu) || [];
  }

  function profileDiff(before, after) {
    const a = diffTokens(before);
    const b = diffTokens(after);
    let start = 0, endA = a.length, endB = b.length;
    while (start < endA && start < endB && a[start] === b[start]) start++;
    while (start < endA && start < endB && a[endA - 1] === b[endB - 1]) {
      endA--;
      endB--;
    }
    const m = endA - start, n = endB - start;
    if (m * n > 120000) return null;
    const stride = n + 1;
    const lengths = new Uint16Array((m + 1) * stride);
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        const k = i * stride + j;
        lengths[k] = a[start + i] === b[start + j]
          ? 1 + lengths[k + stride + 1]
          : Math.max(lengths[k + stride], lengths[k + 1]);
      }
    }
    const parts = [];
    function emit(kind, text) {
      if (!text) return;
      const last = parts[parts.length - 1];
      if (last && last[0] === kind) last[1] += text;
      else parts.push([kind, text]);
    }
    emit('equal', a.slice(0, start).join(''));
    let i = 0, j = 0;
    while (i < m || j < n) {
      const k = i * stride + j;
      if (i < m && j < n && a[start + i] === b[start + j]) {
        emit('equal', a[start + i++]);
        j++;
      } else if (j === n || (i < m && lengths[k + stride] >= lengths[k + 1])) {
        emit('del', a[start + i++]);
      } else {
        emit('add', b[start + j++]);
      }
    }
    emit('equal', a.slice(endA).join(''));
    return parts;
  }
  // End profile diff

  // The v3 store validates revision order per card and zone, including clears and restores.
  function predecessors(entries) {
    const last = new Map(), previous = new Map();
    for (const entry of entries) {
      const slot = entry.card + ':' + entry.zone;
      previous.set(entry, last.get(slot));
      if (entry.state === 'history') last.set(slot, entry);
    }
    return previous;
  }

  // Bound the initial LCS work and node count even when the store is near 1 MiB.
  const historyPreviewCount = 8;
  function versionText(entry, previous, preview = false) {
    const wrap = el('div');
    const body = el('div', 'dp-text', entry.text);
    const active = entry.state === 'active';
    if (!previous) {
      if (!active) add(wrap, pill(t('首次记录', 'Initial version'), 'muted'));
      return add(wrap, body);
    }
    let parts;
    let compare = preview;
    const toggle = linkButton('', function () { compare = !compare; paint(); });
    toggle.className += ' dp-compare';
    function paint() {
      if (compare && parts === undefined) parts = profileDiff(previous.text, entry.text);
      if (parts === null) {
        toggle.disabled = true;
        toggle.textContent = t('差异过长，仅显示原文', 'Large change · Original text only');
        return;
      }
      toggle.textContent = compare ? t('纯原文', 'Original text')
        : active ? t('查看相对上一版改动', 'Show changes from previous version') : t('对比视图', 'Compare');
      clear(body);
      body.textContent = compare ? '' : entry.text;
      if (compare) {
        for (const [kind, value] of parts) {
          if (kind === 'add') add(body, el('ins', 'dp-diff-add', value));
          else if (kind === 'del') add(body, el('del', 'dp-diff-del', value));
          else add(body, el('span', 'dp-diff-eq', value));
        }
      }
    }
    paint();
    return add(wrap, toggle, body);
  }

  function renderProfileCard(dp, definition, canWrite) {
    var key = definition.card;
    var title = t(definition.zh, definition.en);
    var revs = (dp.revisions && dp.revisions[key]) || { user: 0, ai: 0 };
    var entries = dp.entries.filter(function (item) { return item.card === key; });
    var previous = predecessors(entries);
    var userActive = entries.find(function (item) { return item.zone === 'user' && item.state === 'active'; });
    var aiActive = entries.find(function (item) { return item.zone === 'ai' && item.state === 'active'; });
    var history = entries.filter(function (item) { return item.state === 'history'; }).reverse();
    var zoneMax = (dp.budget && dp.budget.zoneMaxBytes) || 600;
    var poolMax = {
      user: (dp.budget && dp.budget.userPoolMaxBytes) || 1800,
      ai: (dp.budget && dp.budget.aiPoolMaxBytes) || 1800,
    };
    var zoneLabels = {
      user: t('我的说明', 'My notes'),
      ai: t('AI 自动画像', 'AI auto-profile'),
    };
    var reasons = {
      'user-updated': t('已更新', 'Updated'),
      'user-cleared': t('用户已清空', 'Cleared'),
      'ai-updated': t('AI 已更新', 'Updated by AI'),
      'user-edited': t('用户已改写', 'Edited by user'),
    };
    var box = el('article', 'dp-card');
    box.id = 'dp-card-' + key;
    box.tabIndex = -1;
    var head = el('div', 'dp-actions');
    add(head, el('h3', '', title), (userActive || aiActive) ? pill(t('已记录', 'Active'), 'ok') : pill(t('选填', 'Optional')));
    add(box, head, el('p', 'card-note', t(definition.descriptionZh, definition.descriptionEn)));

    function control(label, id, onClick, style) {
      var b = button(label, onClick, 'dp-btn ' + (style || ''));
      b.id = 'dp-' + id;
      b.disabled = profileSaving;
      return b;
    }

    function begin(zone, text, restoreId) {
      var draftKey = key + ':' + zone;
      profileDrafts[draftKey] = {
        text: text,
        revision: revs[zone],
        restoreId: restoreId,
      };
      profileFeedback = '';
      render();
      var editorNode = document.getElementById('dp-input-' + zone + '-' + key);
      if (editorNode) editorNode.focus();
    }

    function send(action, zone, fields) {
      submitProfile(Object.assign({ action: action, card: key, baseRevision: revs[zone], explicitConfirmation: true }, fields));
    }

    if (profileFeedback === key) {
      var error = el('p', 'dp-feedback', t('未能确认更改。请刷新后核对内容，再试一次。', 'Could not confirm the change. Refresh and review before trying again.'));
      error.setAttribute('role', 'alert');
      box.appendChild(error);
    }

    function renderZone(zone, activeEntry) {
      var draftKey = key + ':' + zone;
      var draft = canWrite && profileDrafts[draftKey];
      var zoneBox = el('div', 'dp-zone');
      zoneBox.id = 'dp-zone-' + zone + '-' + key;
      var zHead = el('div', 'dp-zone-head');
      add(zHead, el('span', 'dp-zone-title', zoneLabels[zone]));
      var zMeta = el('span', 'dp-zone-meta');
      if (zone === 'user') {
        zMeta.appendChild(pill(t('AI 永不覆盖', 'Never overwritten by AI'), 'accent'));
      } else if (activeEntry) {
        zMeta.appendChild(activeEntry.actor === 'ai'
          ? pill(t('AI 已更新', 'Updated by AI'), 'warn')
          : pill(t('用户已改写', 'Edited by user'), 'ok'));
      } else {
        zMeta.appendChild(pill(t('免审核更新', 'Auto-updated'), 'muted'));
      }
      if (activeEntry) {
        zMeta.appendChild(pill(utf8Bytes(activeEntry.text) + ' / ' + zoneMax + ' B', 'muted'));
      }
      zHead.appendChild(zMeta);
      zoneBox.appendChild(zHead);

      if (activeEntry) {
        zoneBox.appendChild(versionText(activeEntry, previous.get(activeEntry)));
        if (zone === 'ai' && activeEntry.actor === 'ai' && activeEntry.basis) {
          zoneBox.appendChild(el('div', 'card-note', t('依据 · ', 'Basis · ') + activeEntry.basis));
        }
      } else {
        zoneBox.appendChild(el('div', 'dp-text card-note', t('尚未填写', 'No entry yet')));
      }
      if (zone === 'ai') {
        zoneBox.appendChild(el('p', 'card-note', t(
          '编辑或清空后 AI 仍可免审核更新，旧版保留在历史记录中；需永久锁定请写入「我的说明」。',
          'AI may still auto-update after edits or clearing; old versions stay in History. Use My notes to lock permanently.'
        )));
      }

      if (draft) {
        var stale = revs[zone] !== draft.revision;
        var editor = el('textarea', 'dp-editor');
        editor.id = 'dp-input-' + zone + '-' + key;
        editor.rows = 4;
        editor.value = draft.text;
        editor.disabled = profileSaving;
        editor.setAttribute('aria-label', title + ' — ' + zoneLabels[zone]);
        var count = el('span', 'card-note');
        count.id = 'dp-count-' + zone + '-' + key;
        editor.setAttribute('aria-describedby', count.id);
        var limitNote = el('div', 'card-note');
        limitNote.id = 'dp-limit-' + zone + '-' + key;
        var otherBytes = zonePoolBytes(dp, zone, key);
        var save = control(t('保存', 'Save'), 'save-' + zone + '-' + key, function () {
          if (save.disabled) return;
          var fields = { text: normalized() };
          if (draft.restoreId) fields.restoreId = draft.restoreId;
          send(zone === 'user' ? 'user-save' : 'ai-save', zone, fields);
        }, 'dp-primary');
        var cancel = control(t('取消', 'Cancel'), 'cancel-' + zone + '-' + key, function () {
          delete profileDrafts[draftKey];
          profileFeedback = '';
          render();
          var cardNode = document.getElementById('dp-card-' + key);
          if (cardNode) cardNode.focus({ preventScroll: true });
        });
        function normalized() {
          return editor.value.replace(/\\r\\n?/g, '\\n').trim();
        }
        function validate() {
          draft.text = editor.value;
          var text = normalized();
          var bytes = utf8Bytes(text);
          var hasControl = /[\\u0000-\\u0009\\u000b-\\u001f\\u007f-\\u009f\\ud800-\\udfff]/u.test(text);
          var overZone = bytes > zoneMax;
          var overPool = otherBytes + bytes > poolMax[zone];
          var invalid = !bytes || overZone || overPool || hasControl;
          count.textContent = t(
            '已用 ' + bytes + ' / ' + zoneMax + ' B（约 ≤200 汉字）',
            'Used ' + bytes + ' / ' + zoneMax + ' B (~600 EN / 200 CJK chars)'
          );
          count.className = 'card-note' + (invalid && bytes ? ' dp-count-invalid' : '');
          if (overZone) {
            limitNote.textContent = t('已超过单区 600 B 上限，请精简后再保存（不会自动截断）。', 'Exceeds the 600 B zone limit. Shorten before saving (no auto-truncation).');
          } else if (overPool) {
            limitNote.textContent = t(
              '已超过「' + zoneLabels[zone] + '」总池 ' + poolMax[zone] + ' B 上限，请先精简本区内容（不会自动截断）。',
              'Exceeds the ' + zoneLabels[zone] + ' pool limit of ' + poolMax[zone] + ' B. Shorten before saving (no auto-truncation).'
            );
          } else if (hasControl) {
            limitNote.textContent = t('请去除无效字符。', 'Remove invalid characters.');
          } else {
            limitNote.textContent = '';
          }
          editor.setAttribute('aria-invalid', invalid ? 'true' : 'false');
          save.disabled = profileSaving || invalid || stale;
        }
        editor.addEventListener('input', validate);
        validate();
        if (stale) {
          add(zoneBox, el('p', 'dp-feedback', t('此区已更新。草稿已保留，请复制所需内容，取消后重新编辑。', 'This zone changed. Copy any draft text you need, cancel and edit again.')));
        }
        add(zoneBox, editor, add(el('div', 'dp-actions'), save, cancel, count));
        if (limitNote.textContent) zoneBox.appendChild(limitNote);
      } else if (canWrite) {
        var actions = el('div', 'dp-actions');
        add(actions, control(activeEntry ? t('编辑', 'Edit') : t('填写', 'Write'), 'edit-' + zone + '-' + key, function () {
          begin(zone, activeEntry ? activeEntry.text : '');
        }, 'dp-primary'));
        if (activeEntry) {
          add(actions, control(t('清空', 'Clear'), 'clear-' + zone + '-' + key, function () {
            send(zone === 'user' ? 'user-clear' : 'ai-clear', zone, { id: activeEntry.id });
          }));
        }
        zoneBox.appendChild(actions);
      }
      return zoneBox;
    }

    add(box, renderZone('user', userActive), renderZone('ai', aiActive));

    if (history.length) {
      var versions = el('details', 'dp-history');
      versions.appendChild(el('summary', '', t('历史记录', 'History') + ' (' + history.length + ')'));
      history.forEach(function (item, index) {
        var rowBox = el('div', 'dp-history-item');
        var meta = el('div', 'dp-actions card-note');
        add(meta,
          pill(zoneLabels[item.zone] || item.zone, item.zone === 'user' ? 'accent' : 'muted'),
          el('span', '', item.actor === 'ai' ? 'AI' : t('用户', 'User')),
          pill(reasons[item.archiveReason] || item.archiveReason || ''),
          el('span', '', fmtTime(item.archivedAt || item.createdAt) + ' UTC'));
        add(rowBox, meta, versionText(item, previous.get(item), index < historyPreviewCount));
        if (item.basis) add(rowBox, el('div', 'card-note', t('依据 · ', 'Basis · ') + item.basis));
        if (canWrite && !profileDrafts[key + ':' + item.zone]) {
          rowBox.appendChild(add(el('div', 'dp-actions'),
            control(t('回退到草稿', 'Restore as draft'), 'restore-' + item.id + '-' + key, function () {
              begin(item.zone, item.text, item.id);
            })));
        }
        versions.appendChild(rowBox);
      });
      box.appendChild(versions);
    }
    return box;
  }

  function renderDynamicProfileBudget(dp) {
    var budget = dp.budget || {
      userPoolBytes: zonePoolBytes(dp, 'user'),
      userPoolMaxBytes: 1800,
      aiPoolBytes: zonePoolBytes(dp, 'ai'),
      aiPoolMaxBytes: 1800,
      totalActiveMaxBytes: 3600,
    };
    var wrap = el('div', 'dp-budget');
    function item(zone, label, used, max) {
      return add(el('div', 'dp-budget-item'),
        add(el('div', 'dp-budget-row'),
          el('span', '', label), el('strong', 'mono', used + ' / ' + max + ' B')),
        poolChart(dp, zone, label, max));
    }
    add(wrap,
      item('user', t('我的说明', 'My notes'), budget.userPoolBytes, budget.userPoolMaxBytes),
      item('ai', t('AI 自动画像', 'AI auto-profile'), budget.aiPoolBytes, budget.aiPoolMaxBytes));
    return wrap;
  }

  function renderDynamicProfile(view, dp) {
    var ready = dp.version === 3 && (dp.status === 'ready' || dp.status === 'uninitialized');
    var canWrite = ready && profileWritable && document.getElementById('snapshot').hidden;
    var section = sectionCard(t('动态用户画像', 'User profile'), canWrite ? t('仅本地保存 · 不同步', 'Local only · No sync') : t('只读', 'Read-only'));
    view.appendChild(section);
    if (!ready || !dp.catalog || !Array.isArray(dp.catalog.cards)) {
      var notice = dp.status === 'legacy'
        ? t('检测到旧版画像（v1/v2）。为保留原数据，已暂停写入。请先授权手动归档旧文件。', 'Legacy profile (v1/v2) detected. Writes are blocked until you authorize manual archival.')
        : t('画像暂不可用，请核对隔离存储后刷新。', 'Profile unavailable. Check the isolated store and refresh.');
      add(section, el('div', 'dp-feedback', notice));
      return;
    }
    add(section, el('p', 'scope-note', t(
      '每张卡分为「我的说明」（AI 永不覆盖）与「AI 自动画像」（单卡单段客观陈述句，免审核更新，用户随时可编辑、清空或回退）。两区配额独立，总硬顶 3,600 B。请勿填写性格标签、凭据或敏感原话；行为要求请写入规则。',
      'Each card separates My notes (never overwritten by AI) from AI auto-profile (one objective statement updated without approval; editable, clearable and restorable anytime). Separate 1,800 B pools (3,600 B total cap). Omit personality labels, secrets and sensitive quotes. Use Rules for instructions.'
    )));
    section.appendChild(renderDynamicProfileBudget(dp));
    var grid = el('div', 'dp-grid');
    dp.catalog.cards.forEach(function (definition) { grid.appendChild(renderProfileCard(dp, definition, canWrite)); });
    section.appendChild(grid);
  }

  function renderProfile(view) {
    if (state.dynamic_profile) {
      renderDynamicProfile(view, state.dynamic_profile);
    } else {
      view.appendChild(empty(t('画像暂不可用。', 'Dynamic profile is unavailable.')));
    }
  }

  function render() {
    if (!state) return;
    renderMeta();
    renderSyncBanner();
    renderTabs();
    var view = document.getElementById('view');
    clear(view);
    view.setAttribute('aria-labelledby', 'tab-' + tab);
    if (tab === 'rules') renderRules(view);
    else if (tab === 'growth') renderGrowth(view);
    else if (tab === 'health') renderHealth(view);
    else if (tab === 'profile') renderProfile(view);
    else renderOverview(view);
  }

  function showLoading() {
    var view = document.getElementById('view');
    clear(view);
    var box = el('div', 'loading');
    box.appendChild(el('span', 'spinner'));
    box.appendChild(document.createTextNode(t('正在读取 Tailor 数据…', 'Loading Tailor data…')));
    view.appendChild(box);
  }

  function showError(error) {
    var view = document.getElementById('view');
    clear(view);
    var box = el('div', 'error-box');
    box.setAttribute('role', 'alert');
    add(box, el('strong', '', t('读取失败：', 'Could not load data. ')), el('span', '', error && error.message ? error.message : String(error)));
    view.appendChild(box);
    var again = button(t('重试', 'Try again'), function () { load(); });
    again.style.marginTop = '10px';
    view.appendChild(again);
  }

  function parseError(text, status) {
    try {
      var data = JSON.parse(text);
      if (data && data.error) return new Error(data.error + ' (HTTP ' + status + t('）', ')'));
    } catch (ignore) {}
    return new Error('HTTP ' + status);
  }

  function load() {
    var refresh = document.getElementById('refresh');
    if (refresh.disabled) return;
    refresh.disabled = true;
    refresh.textContent = t('刷新中…', 'Refreshing…');
    if (writable) updateSwitches();
    document.getElementById('rule-feedback').hidden = true;
    if (!state) showLoading();
    var request = typeof window.__tailorLoadState === 'function'
      ? Promise.resolve(window.__tailorLoadState())
      : fetch('/api/state', { cache: 'no-store' });
    request
      .then(function (response) {
        if (!response.ok) {
          return response.text().then(function (text) {
            throw parseError(text, response.status);
          });
        }
        var notice = document.getElementById('snapshot');
        notice.hidden = !response.snapshot;
        notice.textContent = response.snapshot ? t('未能刷新，当前显示上次快照。请点击「刷新数据」重试。', 'Refresh failed. Showing the last snapshot. Select Refresh to try again.') : '';
        return response.json();
      })
      .then(function (data) {
        state = data;
        render();
      })
      .catch(function (error) {
        showError(error);
      })
      .finally(function () {
        refresh.disabled = false;
        if (writable) updateSwitches();
        refresh.textContent = t('刷新数据', 'Refresh');
      });
  }

  document.getElementById('refresh').addEventListener('click', function () { load(); });
  var syncButtonNode = document.getElementById('sync-hosts');
  if (syncButtonNode) syncButtonNode.addEventListener('click', function () { triggerSyncHosts(); });
  load();
})();
</script>
</body>
</html>
`;
