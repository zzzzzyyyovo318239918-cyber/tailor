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
  .bar { height: 6px; border-radius: 4px; background: var(--muted-soft); overflow: hidden; min-width: 70px; margin-top: 3px; }
  .bar > span { display: block; height: 100%; background: linear-gradient(90deg, var(--accent-strong), var(--accent)); border-radius: 4px; }
  .bar > span.warn { background: var(--warn); }
  .bar > span.danger { background: var(--danger); }
  .subrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
  .top-recurring { display: flex; flex-direction: column; gap: 8px; }
  .recurring-item, .suggestion-item { border: 1px solid var(--line); border-radius: 10px; padding: 9px 11px; background: var(--panel-2); }
  .recurring-item .text, .suggestion-item .text { font-size: 13.5px; overflow-wrap: anywhere; margin: 3px 0; }
  .recurring-item .row, .suggestion-item .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .dup-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0; }
  .dup-side { border: 1px solid var(--line); border-radius: 8px; padding: 7px 9px; background: var(--panel); font-size: 13px; overflow-wrap: anywhere; }
  .dup-side .who { color: var(--muted); font-size: 11.5px; display: block; margin-bottom: 2px; }
  .dup-head { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .activity-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
  .activity-cell { background: var(--panel-2); border: 1px solid var(--line); border-radius: 9px; padding: 7px 9px; }
  .activity-cell .num { font-size: 18px; font-weight: 700; }
  .activity-cell .lab { color: var(--muted); font-size: 11.5px; }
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
  .dp-review { padding: 10px 12px; background: var(--panel); border-radius: 8px; margin-top: 12px; }
  .dp-merge-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--muted); cursor: pointer; }
  .dp-merge-bar { margin-top: 10px; }
  .dp-prompt-box { width: 100%; font: inherit; font-size: 12.5px; padding: 8px; margin-top: 8px; border-radius: 8px; background: var(--panel); color: var(--ink); border: 1px solid var(--line); }
  .dp-history { margin-top: 12px; font-size: 13px; }
  .dp-history summary { cursor: pointer; color: var(--muted); }
  .dp-history .card-note { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 8px; }
  .dp-history .dp-actions { margin-top: 6px; }
  .dp-feedback { margin: 8px 0 10px; border-radius: 9px; background: var(--warn-soft); color: var(--warn); padding: 7px 10px; font-size: 12.5px; }
  @media (prefers-reduced-motion: no-preference) { .rule-switch { transition: background-color .16s, box-shadow .16s, border-color .16s; } .rule-switch::before { transition: transform .16s cubic-bezier(.22, 1, .36, 1); } }
  #rule-feedback, #snapshot { margin-bottom: 12px; border-radius: 9px; background: var(--warn-soft); color: var(--warn); padding: 8px 12px; font-size: 13px; }
  .error-box { border: 1px solid var(--danger); background: var(--danger-soft); color: var(--danger); border-radius: 11px; padding: 12px 14px; font-size: 13.5px; overflow-wrap: anywhere; }
  .loading { color: var(--muted); font-size: 13.5px; padding: 18px 2px; }
  .spinner { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--line); border-top-color: var(--accent); border-radius: 50%; vertical-align: -1px; margin-right: 6px; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (max-width: 1040px) {
    .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 760px) {
    .app { padding: 14px 12px 22px; }
    .embedded .app { padding-bottom: calc(max(112px, var(--host-safe-bottom, 0px)) + env(safe-area-inset-bottom, 0px)); }
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cols-2, .cols-3 { grid-template-columns: 1fr; }
    .dup-grid { grid-template-columns: 1fr; }
    .activity-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
  .rate-ring { display: grid; place-items: center; width: 76px; height: 76px; border-radius: 50%; corner-shape: round; color: var(--accent); background: conic-gradient(currentColor var(--rate), var(--line) 0); }
  .rate-ring strong { display: grid; place-items: center; width: 62px; height: 62px; background: var(--panel); color: var(--ink); border-radius: 50%; corner-shape: round; font-size: 14px; font-weight: 700; }
  .rate-ring.warn { color: var(--warn); }
  .rate-ring.danger { color: var(--danger); }
  .comparison { display: grid; grid-template-columns: auto minmax(20px, 1fr) auto; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
  .comparison .bar { min-width: 0; height: 8px; margin: 0; }
  .comparison + .comparison { color: var(--muted); }
  .comparison + .comparison .bar > span { background: var(--muted); }
  .cols-2 > .card { margin-bottom: 0; }
  .cols-2 .btn-link { margin-top: 10px; min-height: 32px; font-weight: 600; }
  .cols-2 .kv { margin: 8px 0; grid-template-columns: minmax(80px, 26%) 1fr; row-gap: 9px; }
  .activity-cell .bar { min-width: 0; height: 4px; margin-top: 8px; }
  .rule-card.is-disabled { background: var(--panel-2); opacity: 0.84; }
  .rule-top .pill { white-space: normal; max-width: 100%; }
  .btn, .tab, .toolbar select, .toolbar input { min-height: 36px; }
  @container (max-width: 940px) {
    .summary { grid-template-columns: 1fr 1fr; }
    .shortcuts { grid-column: 1 / -1; }
    .stats-grid, .activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @container (max-width: 700px) {
    .cols-2, .dup-grid { grid-template-columns: 1fr; }
    .tab { padding: 6px 8px; flex: 1; }
    .tabs { gap: 2px; }
    .stats-grid, .activity-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
    .bar > span { transform-origin: left; animation: tailor-fill 250ms ease-out; }
  }
  @media (prefers-reduced-motion: reduce) {
    .spinner { animation: none; }
  }
  @keyframes tailor-enter { from { opacity: .65; transform: translateY(3px); } }
  @keyframes tailor-fill { from { transform: scaleX(0); } }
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
      <button id="refresh" class="btn" type="button">刷新数据</button>
    </div>
  </header>
  <div id="snapshot" role="status" hidden></div>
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
  var saving = false;
  var profileSaving = false;
  var profileFeedback = '';
  var profileDrafts = Object.create(null);
  var profileMergeSelected = Object.create(null);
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
      ? t('开关会保存到本地规则库。运行 tailor sync 更新同步目标。', 'Switches save locally. Run tailor sync to update target files.')
      : t('只读面板 · 通过 CLI 或 DSH skill 修改规则。', 'Read-only dashboard. Use the CLI or DSH skill to change rules.');
    document.getElementById('tabs').setAttribute('aria-label', t('视图', 'Views'));
    var refresh = document.getElementById('refresh');
    refresh.textContent = refresh.disabled && !saving && !profileSaving ? t('刷新中…', 'Refreshing…') : t('刷新数据', 'Refresh');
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
    parts.push((src.kind === 'correction' ? t('纠正', 'Correction') : t('手工', 'Manual')) + ' / ' + (src.agent || 'manual'));
    if (src.quote) parts.push(t('原话：「', 'Quote “') + src.quote + t('」', '”'));
    if (src.at) parts.push(fmtTime(src.at));
    if (src.project) parts.push(t('项目 ', 'Project ') + src.project);
    return parts.join(' · ');
  }

  function sourceMeta(src) {
    if (!src) return '';
    var parts = [];
    parts.push((src.kind === 'correction' ? t('纠正', 'Correction') : t('手工', 'Manual')) + ' / ' + (src.agent || 'manual'));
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
    ring.style.setProperty('--rate', (g.recurrence_rate || 0) * 100 + '%');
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

    var cols = el('div', 'grid cols-2');

    var growthCard = sectionCard(t('成长快照', 'Growth snapshot'), t('最近 ', 'Last ') + r.days + t(' 天', ' days'));
    var growthBody = el('div');
    growthBody.appendChild(el('div', 'card-note', fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end)));
    function comparison(label, period) {
      var bar = el('div', 'bar');
      var fill = el('span');
      fill.style.width = (period.recurrence_rate || 0) * 100 + '%';
      bar.appendChild(fill);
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

  function candidateCard(c) {
    var box = el('div', 'recurring-item');
    var head = el('div', 'row');
    add(head,
      el('span', 'mono', c.id),
      statePill(c.state),
      catPill(c.category, catName(c.category)),
      pill(scopeText(c.scope, c.project_path), 'scope'),
      c.conflicts.length > 0 ? pill(t('冲突 ', 'Conflicts ') + c.conflicts.join(', '), 'danger') : null
    );
    add(box, head, el('div', 'text', c.text));
    var meta = el('div', 'subrow');
    add(meta, el('span', '', t('记录于 ', 'Recorded ') + fmtTime(c.created) + t(' · 更新于 ', ' · Updated ') + fmtTime(c.updated)));
    add(box, meta);
    if (c.source && c.source.quote) {
      var quote = el('div', 'subrow');
      add(quote, el('span', '', t('原话：「', 'Quote “') + c.source.quote + t('」', '”')));
      add(box, quote);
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

    var count = el('div', 'list-count');
    count.id = 'rules-count';
    count.setAttribute('role', 'status');
    view.appendChild(count);

    var list = el('div', 'rule-list');
    list.id = 'rules-list';
    view.appendChild(list);
    renderRuleList();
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
        + t('。运行 tailor sync 更新同步目标。', '. Run tailor sync to update target files.');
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
    add(top,
      el('span', 'mono rule-id', r.id),
      statePill(r.state),
      catPill(r.category, categoryLabel(r.category)),
      pill(scopeText(r.scope, r.project_path), 'scope')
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
    var noteP = el('p', 'scope-note', g.scope_note);
    add(noteCard, noteP);
    var rangeP = el('p', 'scope-note', t('统计窗口：', 'Period ') + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end) + t(' · 事件类型：correction.observed', ' · Event type correction.observed'));
    add(noteCard, rangeP);
    view.appendChild(noteCard);

    var topCard = sectionCard(t('复发最多的规则（Top Recurring Rules）', 'Top recurring rules'), t('规则之后被停用仍会显示并标注状态', 'Includes rules disabled later, with current status'));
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
    var actGrid = el('div', 'activity-grid');
    var peak = Math.max(1, ...ACTIVITY.map(function (def) { return r.activity[def[0]] || 0; }));
    for (var a = 0; a < ACTIVITY.length; a += 1) {
      var key = ACTIVITY[a][0];
      var cell = el('div', 'activity-cell');
      add(cell, el('div', 'num', String(r.activity[key] || 0)), el('div', 'lab', ACTIVITY[a][1]));
      var bar = el('div', 'bar');
      var fill = el('span');
      fill.style.width = (r.activity[key] || 0) / peak * 100 + '%';
      cell.appendChild(add(bar, fill));
      actGrid.appendChild(cell);
    }
    actCard.appendChild(actGrid);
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
          pill(scopeText(hi.scope, hi.project_path), 'scope')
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
    if (status === 'missing') return pill(t('缺失', 'Missing'), 'warn');
    if (status === 'drift') return pill(t('漂移', 'Drift'), 'warn');
    if (status === 'unpaired') return pill(t('区块未配对', 'Unpaired block'), 'danger');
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
        var pct = tg.budget_bytes > 0 ? Math.min(100, Math.round((tg.block_bytes / tg.budget_bytes) * 100)) : 0;
        var bar = el('div', 'bar');
        var fill = el('span', pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : '');
        fill.style.width = pct + '%';
        bar.appendChild(fill);
        var sizeCell = el('td');
        add(sizeCell, el('span', '', tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes (' + pct + '%)'), bar);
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

    var budgetCard = sectionCard(t('预算提醒（只读）', 'Budget alerts (read-only)'), 'active > ' + p.thresholds.max_active_rules + t(' 或 DSH 注入块 ≥ ', ' or DSH block ≥ ') + p.thresholds.dsh_block_warn_bytes + ' bytes');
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
      el('p', 'scope-note', t('阈值：复发 ≥ ', 'Recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次；候选超过 ', ', candidates older than ') + p.thresholds.candidate_days + t(' 天；近似重复 Jaccard ≥ ', ' days, Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard + t('；active 规则上限 ', ', active rule limit ') + p.thresholds.max_active_rules + t('；DSH 注入块告警 ', ', DSH block warning at ') + p.thresholds.dsh_block_warn_bytes + t(' bytes（预算 ', ' bytes (budget ') + p.thresholds.dsh_block_budget_bytes + t(' bytes）。', ' bytes).'))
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

  // Unsaved edits stay in this panel only, including across refreshes and language changes.
  async function submitProfile(payload) {
    var refresh = document.getElementById('refresh');
    if (profileSaving || !profileWritable || refresh.disabled || !document.getElementById('snapshot').hidden) return;
    profileSaving = true;
    refresh.disabled = true;
    profileFeedback = '';
    render();
    try {
      var next = await window.__tailorSetProfile(payload);
      var dp = next && next.dynamic_profile;
      if (!dp || dp.status !== 'ready') throw new Error();
      var current = dp.entries.find(function (entry) {
        return entry.card === payload.card && entry.state === 'confirmed';
      });
      var rejected = payload.action === 'reject';
      if (dp.revisions[payload.card] !== payload.baseRevision + (rejected ? 0 : 1)) throw new Error();
      if (rejected) {
        if (!dp.entries.some(function (e) { return e.id === payload.id && e.expireReason === 'rejected'; })) throw new Error();
      } else if (payload.action === 'retract') {
        if (current) throw new Error();
      } else if (payload.action === 'merge-accept') {
        if (!current || (payload.text && current.text !== payload.text) ||
            !Array.isArray(current.derivedFromIds) ||
            current.derivedFromIds.length !== payload.ids.length ||
            !payload.ids.every(function (id) { return current.derivedFromIds.indexOf(id) >= 0; })) throw new Error();
      } else if (!current || (payload.text && current.text !== payload.text) ||
                 (payload.id && current.derivedFrom !== payload.id)) throw new Error();
      state = next;
      delete profileDrafts[payload.card];
      delete profileMergeSelected[payload.card];
    } catch (_) {
      profileFeedback = payload.card;
    } finally {
      refresh.disabled = false;
      profileSaving = false;
      render();
      if (writable) updateSwitches();
      if (tab === 'profile') document.getElementById('dp-card-' + payload.card).focus({ preventScroll: true });
    }
  }

  function mergeProfileTexts(texts) {
    var seen = Object.create(null);
    var out = [];
    texts.forEach(function (block) {
      String(block || '').split(/\\r?\\n/).forEach(function (line) {
        var trimmed = line.trim();
        if (!trimmed || seen[trimmed]) return;
        seen[trimmed] = true;
        out.push(trimmed);
      });
    });
    return out.join('\\n');
  }

  function buildProfileMergePrompt(title, texts, draftText) {
    var parts = [
      t('请把以下关于「' + title + '」的多条客观观察整理成一段不超过 400 字的中文纯文字画像。',
        'Please refine the following objective observations for "' + title + '" into a single plain-text profile paragraph of at most 400 characters.'),
      t('要求：只客观描述用户背景或协作习惯，不要写成对 AI 的「必须/禁止/不要」行为规则，不要贴心理或性格标签，不要编造未提及的事实。',
        'Rules: Describe objective user context or collaboration habits only. Do not write binding instructions for AI (no must/never/do not rules), no personality labels, and do not invent facts.'),
      t('当前草稿：', 'Current draft:'),
      draftText || '',
    ];
    if (Array.isArray(texts) && texts.length) {
      parts.push(t('原始观察条目：', 'Original observations:'));
      texts.forEach(function (item, idx) { parts.push((idx + 1) + '. ' + item); });
    }
    return parts.join('\\n');
  }

  function renderProfileCard(dp, definition, canWrite) {
    var key = definition.card;
    var title = t(definition.zh, definition.en);
    var revision = dp.revisions[key];
    var entries = dp.entries.filter(function (item) { return item.card === key; });
    var current = entries.find(function (item) { return item.state === 'confirmed'; });
    var suggestions = entries.filter(function (item) { return item.state === 'observing'; });
    var eligible = suggestions.filter(function (item) { return item.baseRevision === revision; });
    var history = entries.filter(function (item) { return item.state === 'expired'; }).reverse();
    var draft = canWrite && profileDrafts[key];
    var selectedMap = profileMergeSelected[key] || Object.create(null);
    var activeSelectedIds = eligible.filter(function (item) { return !!selectedMap[item.id]; }).map(function (item) { return item.id; });
    var reasons = {
      'user-retracted': t('已撤回', 'Retracted'),
      superseded: t('已取代', 'Superseded'),
      accepted: t('已采用', 'Accepted'),
      rejected: t('已驳回', 'Rejected'),
      stale: t('已过期', 'Outdated'),
      'ai-updated': t('已更新', 'Updated by AI'),
    };
    var box = el('article', 'dp-card');
    box.id = 'dp-card-' + key;
    box.tabIndex = -1;
    var head = el('div', 'dp-actions');
    add(head, el('h3', '', title), current ? pill(t('已确认', 'Confirmed'), 'ok') : pill(t('选填', 'Optional')));
    add(box, head, el('p', 'card-note', t(definition.descriptionZh, definition.descriptionEn)),
      el('div', current ? 'dp-text' : 'dp-text card-note', current ? current.text : t('尚未填写', 'No entry yet')));

    function control(label, action, onClick, style) {
      var b = button(label, onClick, 'dp-btn ' + (style || ''));
      b.id = 'dp-' + action + '-' + key;
      b.disabled = profileSaving;
      return b;
    }

    function begin(text, suggestionId, restoreId, mergeIds, mergeSources) {
      profileDrafts[key] = {
        text: text,
        revision: revision,
        suggestionId: suggestionId,
        restoreId: restoreId,
        mergeIds: mergeIds,
        mergeSources: mergeSources,
        promptText: '',
        promptStatus: '',
      };
      delete profileMergeSelected[key];
      profileFeedback = '';
      render();
      document.getElementById('dp-input-' + key).focus();
    }

    function send(action, fields) {
      submitProfile(Object.assign({ action: action, card: key, baseRevision: revision, explicitConfirmation: true }, fields));
    }

    if (profileFeedback === key) {
      var error = el('p', 'dp-feedback', t('未能确认更改。请刷新后核对内容，再试一次。', 'Could not confirm the change. Refresh and review before trying again.'));
      error.setAttribute('role', 'alert');
      box.appendChild(error);
    }
    if (draft) {
      var isMerge = Array.isArray(draft.mergeIds) && draft.mergeIds.length >= 2;
      var stale = revision !== draft.revision ||
        (!!draft.suggestionId && !suggestions.some(function (s) { return s.id === draft.suggestionId; })) ||
        (isMerge && !draft.mergeIds.every(function (id) { return suggestions.some(function (s) { return s.id === id; }); }));
      var editor = el('textarea', 'dp-editor');
      editor.id = 'dp-input-' + key;
      editor.rows = 5;
      editor.value = draft.text;
      editor.disabled = profileSaving;
      editor.setAttribute('aria-label', title);
      var count = el('span', 'card-note');
      count.id = 'dp-count-' + key;
      editor.setAttribute('aria-describedby', count.id);
      var saveLabel = isMerge
        ? t('确认合并保存', 'Confirm merged version')
        : draft.suggestionId
          ? t('确认改写后采用', 'Accept edited version')
          : t('保存', 'Save');
      var save = control(saveLabel, 'save', function () {
        if (save.disabled) return;
        var fields = { text: normalized() };
        if (draft.restoreId) fields.restoreId = draft.restoreId;
        if (isMerge) {
          fields.ids = draft.mergeIds.slice();
          send('merge-accept', fields);
        } else {
          if (draft.suggestionId) fields.id = draft.suggestionId;
          send(draft.suggestionId ? 'rewrite-accept' : 'save', fields);
        }
      }, 'dp-primary');
      var cancel = control(t('取消', 'Cancel'), 'cancel', function () {
        delete profileDrafts[key];
        profileFeedback = '';
        render();
        document.getElementById('dp-card-' + key).focus({ preventScroll: true });
      });
      function normalized() {
        return editor.value.replace(/\\r\\n?/g, '\\n').trim();
      }
      function validate() {
        draft.text = editor.value;
        var text = normalized();
        var length = Array.from(text).length;
        var invalid = !length || length > 400 || /[\\u0000-\\u0009\\u000b-\\u001f\\u007f-\\u009f\\ud800-\\udfff]/u.test(text);
        count.textContent = length + ' / 400';
        count.style.color = invalid && length ? 'var(--danger)' : '';
        editor.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        save.disabled = profileSaving || invalid || stale;
      }
      editor.addEventListener('input', validate);
      validate();
      if (stale) {
        add(box, el('p', 'dp-feedback', t('此卡或建议已更新。草稿已保留，请复制所需内容，取消后重新编辑。', 'This card or suggestion changed. Copy any draft text you need, cancel and edit again.')));
      }
      var actionRow = add(el('div', 'dp-actions'), save, cancel);
      if (isMerge) {
        var copyPrompt = control(t('复制 AI 整理提示', 'Copy prompt for host AI'), 'copy-prompt', function () {
          var prompt = buildProfileMergePrompt(title, draft.mergeSources, normalized());
          draft.promptText = prompt;
          var clip = typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText;
          if (clip) {
            Promise.resolve(navigator.clipboard.writeText(prompt)).then(function () {
              draft.promptStatus = 'copied';
              draft.promptText = '';
              render();
            }, function () {
              draft.promptStatus = 'fallback';
              render();
            });
          } else {
            draft.promptStatus = 'fallback';
            render();
          }
        });
        actionRow.appendChild(copyPrompt);
      }
      actionRow.appendChild(count);
      add(box, editor, actionRow);
      if (isMerge && draft.promptStatus === 'copied') {
        add(box, el('p', 'card-note', t('已复制整理提示，可粘贴到当前宿主会话润色后回填草稿。', 'Prompt copied. Paste into your host chat to refine, then paste back here.')));
      } else if (isMerge && draft.promptStatus === 'fallback' && draft.promptText) {
        var promptArea = el('textarea', 'dp-prompt-box');
        promptArea.id = 'dp-prompt-' + key;
        promptArea.rows = 5;
        promptArea.readOnly = true;
        promptArea.value = draft.promptText;
        promptArea.setAttribute('aria-label', t('AI 整理提示', 'Prompt for host AI'));
        add(box, el('p', 'card-note', t('请复制下方提示到当前宿主会话润色，再粘贴回草稿。', 'Copy the prompt below into your host chat to refine, then paste back into the draft.')), promptArea);
      }
    } else if (canWrite) {
      var actions = el('div', 'dp-actions');
      add(actions, control(current ? t('编辑', 'Edit') : t('填写', 'Write'), 'edit', function () {
        begin(current ? current.text : '');
      }, 'dp-primary'));
      if (current) add(actions, control(t('撤回', 'Retract'), 'retract', function () {
        send('retract', { id: current.id });
      }));
      box.appendChild(actions);
    }

    var canMerge = canWrite && !draft && eligible.length >= 2;
    suggestions.forEach(function (item) {
      var review = el('div', 'dp-review');
      add(review, pill(t('AI 建议 · 待审核', 'AI suggestion · Pending review'), 'warn'),
        el('div', 'dp-text', item.text), el('div', 'card-note', t('依据 · ', 'Basis · ') + item.basis));
      if (canMerge && item.baseRevision === revision) {
        var label = el('label', 'dp-merge-check');
        var checkbox = el('input', '');
        checkbox.type = 'checkbox';
        checkbox.id = 'dp-pick-' + item.id;
        checkbox.checked = !!selectedMap[item.id];
        checkbox.disabled = profileSaving;
        checkbox.addEventListener('change', function () {
          var nextMap = Object.assign(Object.create(null), profileMergeSelected[key] || null);
          if (checkbox.checked) nextMap[item.id] = true;
          else delete nextMap[item.id];
          profileMergeSelected[key] = nextMap;
          render();
        });
        add(label, checkbox, document.createTextNode(t('选择合并', 'Select to merge')));
        review.appendChild(label);
      }
      if (canWrite && !draft && item.baseRevision === revision) {
        add(review, add(el('div', 'dp-actions'),
          control(t('采用', 'Accept'), 'accept-' + item.id, function () { send('accept', { id: item.id }); }, 'dp-primary'),
          control(t('改写后采用', 'Edit and accept'), 'rewrite-' + item.id, function () { begin(item.text, item.id); }),
          control(t('驳回', 'Reject'), 'reject-' + item.id, function () { send('reject', { id: item.id }); })));
      }
      box.appendChild(review);
    });
    if (canMerge) {
      var mergeLabel = t('合并所选进草稿', 'Merge selected into draft') +
        (activeSelectedIds.length ? ' (' + activeSelectedIds.length + ')' : '');
      var mergeBtn = control(mergeLabel, 'merge', function () {
        if (mergeBtn.disabled) return;
        var chosen = eligible.filter(function (item) { return activeSelectedIds.indexOf(item.id) >= 0; });
        var sources = chosen.map(function (item) { return item.text; });
        var merged = mergeProfileTexts((current ? [current.text] : []).concat(sources));
        begin(merged, undefined, undefined, activeSelectedIds.slice(), sources);
      });
      mergeBtn.disabled = profileSaving || activeSelectedIds.length < 2;
      add(box, add(el('div', 'dp-actions dp-merge-bar'), mergeBtn));
    }
    if (history.length) {
      var versions = el('details', 'dp-history');
      versions.appendChild(el('summary', '', t('历史记录', 'History') + ' (' + history.length + ')'));
      history.forEach(function (item) {
        var meta = el('div', 'dp-actions card-note');
        add(meta,
          el('span', '', item.sourceKind === 'user-explicit' ? t('我的版本', 'My version') : t('AI 建议', 'AI suggestion')),
          pill(reasons[item.expireReason] || item.expireReason || ''),
          el('span', '', fmtTime(item.expiredAt || item.createdAt) + ' UTC'));
        add(versions, meta, el('div', 'dp-text', item.text));
        if (canWrite && !draft && item.sourceKind === 'user-explicit') {
          versions.appendChild(control(t('回退到草稿', 'Restore as draft'), 'restore-' + item.id, function () {
            begin(item.text, undefined, item.id);
          }));
        }
      });
      box.appendChild(versions);
    }
    return box;
  }

  function renderDynamicProfile(view, dp) {
    var ready = dp.status === 'ready' || dp.status === 'uninitialized';
    var canWrite = ready && profileWritable && document.getElementById('snapshot').hidden;
    var section = sectionCard(t('动态用户画像', 'User profile'), canWrite ? t('仅本地保存 · 不同步', 'Local only · No sync') : t('只读', 'Read-only'));
    view.appendChild(section);
    if (!ready || !dp.catalog || !Array.isArray(dp.catalog.cards)) {
      var notice = dp.status === 'legacy'
        ? t('检测到旧版画像。为保留原数据，已暂停写入。请先授权手动归档旧文件。', 'Legacy profile detected. Writes are blocked until you authorize manual archival.')
        : t('画像暂不可用，请核对隔离存储后刷新。', 'Profile unavailable. Check the isolated store and refresh.');
      add(section, el('div', 'dp-feedback', notice));
      return;
    }
    add(section, el('p', 'scope-note', t(
      '用户自述卡片已锁定，AI 不会覆盖。AI 独立观察层仅作低权重软语境，可随时一键驳回或合并锁定。请勿填写性格标签、凭据或敏感原话；行为要求请写入规则。',
      'User-written cards are locked and never overwritten by AI. AI observations are an independent soft-context layer you can dismiss in one click or merge into a locked card. Omit personality labels, secrets and sensitive quotes. Use Rules for instructions.'
    )));
    var grid = el('div', 'dp-grid');
    dp.catalog.cards.forEach(function (definition) { grid.appendChild(renderProfileCard(dp, definition, canWrite)); });
    section.appendChild(grid);
  }

  function renderProfile(view) {
    var pr = state.profile;
    add(view, statGrid([
      [t('生效全局规则', 'Active global rules'), pr.totals.active_global_rules, t('仅 global + active', 'Global scope only')],
      [t('来自纠正', 'From corrections'), pr.totals.corrections, t('correction 来源', 'Correction source')],
      [t('来自手工', 'Added manually'), pr.totals.manual, t('manual 来源', 'Manual source')],
      [t('带原话', 'With quotes'), pr.totals.with_quote, t('可追溯原话', 'Includes original wording')],
      [t('项目规则', 'Project rules'), state.counts.active_rules - pr.totals.active_global_rules, t('不在此说明书，仅全局规则', 'Excluded from this global manual')],
      [t('候选', 'Candidate'), state.counts.candidates, t('未确认，不进入说明书', 'Excluded until confirmed')]
    ]));

    var noteCard = sectionCard('Personal AI Manual (Tailor Profile)', t('只读', 'Read-only'));
    add(noteCard, el('p', 'scope-note', pr.scope_note));
    view.appendChild(noteCard);

    if (state.dynamic_profile) renderDynamicProfile(view, state.dynamic_profile);

    if (pr.totals.active_global_rules === 0) {
      view.appendChild(empty(t('还没有 active 的全局规则。', 'No active global rules yet.')));
      return;
    }
    for (var c = 0; c < CATS.length; c += 1) {
      var cat = CATS[c];
      var entries = pr.categories[cat] || [];
      var card = sectionCard(categoryLabel(cat), entries.length + t(' 条', ' rules'));
      if (entries.length === 0) {
        card.appendChild(empty(t('该分类暂无规则。', 'No rules in this category.')));
      } else {
        for (var e = 0; e < entries.length; e += 1) {
          var entry = entries[e];
          var box = el('div', 'recurring-item');
          var row = el('div', 'row');
          add(row,
            el('span', 'mono', entry.id),
            catPill(entry.category, catName(entry.category)),
            pill(entry.source_kind === 'correction' ? t('纠正来源', 'Correction') : t('手工来源', 'Manual'), entry.source_kind === 'correction' ? 'accent' : 'muted'),
            entry.has_quote ? pill(t('含原话', 'With quote'), 'ok') : null
          );
          add(box, row, el('div', 'text', entry.text));
          add(box, el('div', 'subrow', t('来源 agent：', 'Source agent ') + entry.source_agent));
          card.appendChild(box);
        }
      }
      view.appendChild(card);
    }
  }

  function render() {
    if (!state) return;
    renderMeta();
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
  load();
})();
</script>
</body>
</html>
`;
