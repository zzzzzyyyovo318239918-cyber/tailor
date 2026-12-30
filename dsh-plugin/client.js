window.__ModuleLoader__.load({
  id: 'dsh-tailor-panel',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const STATE_URL = '/tailor-dsh/api/state';
    const CATS = ['communication', 'workflow', 'tooling', 'output', 'boundary', 'project'];
    const CSS = `
      .tailor-dsh-root {
        --accent: var(--tailor-accent);
        --ok: var(--dsw-alias-state-success-primary);
        --warn: var(--dsw-alias-state-warn-primary);
        --danger: var(--dsw-alias-state-error-primary);
        --ink: var(--dsw-alias-label-primary);
        --muted: var(--dsw-alias-label-secondary);
        --line: var(--dsw-alias-border-l1);
        color-scheme: light dark;
        --tailor-accent: light-dark(#0a7c62, #34d399);
        --tailor-accent-strong: light-dark(#0d6e58, #10b981);
        --tailor-accent-soft: light-dark(rgba(10, 124, 98, 0.10), rgba(16, 185, 129, 0.13));
        --tailor-accent-line: light-dark(rgba(10, 124, 98, 0.36), rgba(52, 211, 153, 0.38));
        height: 100%; overflow-y: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
        font: 13.5px/1.55 -apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif; }
      .tailor-dsh-root *, .tailor-dsh-root *::before, .tailor-dsh-root *::after { box-sizing: border-box; }
      .tailor-dsh-root .app { max-width: 1180px; margin: 0 auto; padding: 18px 22px 28px; }
      .tailor-dsh-root .mono { font-family: ui-monospace, "Cascadia Mono", Consolas, "SFMono-Regular", monospace; font-size: 0.92em; }
      .tailor-dsh-root .topbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; justify-content: space-between; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
      .tailor-dsh-root .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
      .tailor-dsh-root .logo { width: 38px; height: 38px; border-radius: 10px; overflow: hidden; display: flex; align-items: center; justify-content: center; flex: none;
        box-shadow: light-dark(0 2px 8px rgba(9, 59, 49, 0.22), 0 4px 14px rgba(0, 0, 0, 0.38)), inset 0 1px 0 rgba(255, 255, 255, 0.14); }
      .tailor-dsh-root .logo svg { display: block; width: 100%; height: 100%; }
      .tailor-dsh-root .brand-name { font-size: 18px; font-weight: 720; letter-spacing: -0.01em; line-height: 1.2; }
      .tailor-dsh-root .brand-sub { color: var(--dsw-alias-label-secondary); font-size: 12px; margin-top: 1px; }
      .tailor-dsh-root .topbar-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .tailor-dsh-root .chip { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .tailor-dsh-root .btn { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
        border-radius: 8px; padding: 5px 11px; font: inherit; font-size: 12.5px; cursor: pointer; }
      .tailor-dsh-root .btn:hover { border-color: var(--tailor-accent-line); }
      .tailor-dsh-root .btn:disabled { opacity: 0.55; cursor: default; }
      .tailor-dsh-root .btn-link { border: none; background: none; color: var(--tailor-accent); padding: 0; cursor: pointer; font: inherit; font-size: 12.5px; }
      .tailor-dsh-root .btn-link:hover { text-decoration: underline; }
      .tailor-dsh-root .tabs { display: flex; gap: 4px; overflow-x: auto; padding: 4px; border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 11px; background: var(--dsw-alias-bg-layer-1); margin-bottom: 14px; width: fit-content; max-width: 100%; }
      .tailor-dsh-root .tab { position: relative; flex: 0 0 auto; border: 1px solid transparent; background: none; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px;
        padding: 6px 13px; border-radius: 7px; cursor: pointer; white-space: nowrap; }
      .tailor-dsh-root .tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
      .tailor-dsh-root .tab.active { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1); font-weight: 650;
        box-shadow: inset 0 1px 0 light-dark(rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0.08)), 0 1px 2px rgba(0, 0, 0, 0.18); }
      .tailor-dsh-root .tab.active::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: 0; height: 2px; border-radius: 999px; background: var(--tailor-accent); }
      .tailor-dsh-root .btn:focus-visible, .tailor-dsh-root .tab:focus-visible, .tailor-dsh-root input:focus-visible,
      .tailor-dsh-root select:focus-visible, .tailor-dsh-root summary:focus-visible { outline: 2px solid var(--tailor-accent); outline-offset: 2px; }
      .tailor-dsh-root .view { min-height: 50vh; }
      .tailor-dsh-root .grid { display: grid; gap: 10px; }
      .tailor-dsh-root .stats-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); margin-bottom: 12px; }
      .tailor-dsh-root .cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-bottom: 12px; }
      .tailor-dsh-root .stat { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 11px; padding: 10px 12px; min-width: 0; }
      .tailor-dsh-root .stat-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .tailor-dsh-root .stat-value { font-size: 22px; font-weight: 740; line-height: 1.25; margin: 2px 0 1px; letter-spacing: -0.2px; }
      .tailor-dsh-root .stat-value.ok { color: var(--dsw-alias-state-success-primary); }
      .tailor-dsh-root .stat-value.warn { color: var(--dsw-alias-state-warn-primary); }
      .tailor-dsh-root .stat-value.danger { color: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .stat-sub { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
      .tailor-dsh-root .card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 11px;
        padding: 13px 14px; margin-bottom: 12px; min-width: 0; }
      .tailor-dsh-root .card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px 12px; margin-bottom: 9px; flex-wrap: wrap; }
      .tailor-dsh-root .card-title { font-size: 14px; font-weight: 700; margin: 0; }
      .tailor-dsh-root .card-note { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .tailor-dsh-root h3.subhead { font-size: 12.5px; font-weight: 700; margin: 13px 0 6px; color: var(--dsw-alias-label-primary); }
      .tailor-dsh-root .pill { display: inline-flex; align-items: center; padding: 1.5px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 500;
        background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); white-space: nowrap; line-height: 1.5; border: 1px solid var(--dsw-alias-border-l1); }
      .tailor-dsh-root .pill-ok { color: var(--dsw-alias-state-success-primary); background: light-dark(rgba(13, 122, 79, 0.10), rgba(16, 185, 129, 0.12)); border-color: light-dark(rgba(13, 122, 79, 0.22), rgba(52, 211, 153, 0.24)); }
      .tailor-dsh-root .pill-warn { color: var(--dsw-alias-state-warn-primary); background: light-dark(rgba(217, 119, 6, 0.10), rgba(245, 158, 11, 0.12)); border-color: light-dark(rgba(217, 119, 6, 0.24), rgba(251, 191, 36, 0.24)); }
      .tailor-dsh-root .pill-danger { color: var(--dsw-alias-state-error-primary); background: light-dark(rgba(225, 29, 72, 0.09), rgba(244, 63, 94, 0.12)); border-color: light-dark(rgba(225, 29, 72, 0.22), rgba(251, 113, 133, 0.24)); }
      .tailor-dsh-root .pill-accent, .tailor-dsh-root .pill-cat { color: var(--tailor-accent); background: var(--tailor-accent-soft); border-color: var(--tailor-accent-line); }
      .tailor-dsh-root .pill-cat-communication { background: light-dark(rgba(2, 132, 199, 0.09), rgba(56, 189, 248, 0.11)); color: light-dark(#0369a1, #7dd3fc); border-color: light-dark(rgba(2, 132, 199, 0.22), rgba(56, 189, 248, 0.24)); }
      .tailor-dsh-root .pill-cat-workflow { background: light-dark(rgba(5, 150, 105, 0.09), rgba(16, 185, 129, 0.11)); color: light-dark(#047857, #6ee7b7); border-color: light-dark(rgba(5, 150, 105, 0.22), rgba(16, 185, 129, 0.24)); }
      .tailor-dsh-root .pill-cat-output { background: light-dark(rgba(124, 58, 237, 0.09), rgba(167, 139, 250, 0.12)); color: light-dark(#6d28d9, #c4b5fd); border-color: light-dark(rgba(124, 58, 237, 0.22), rgba(167, 139, 250, 0.24)); }
      .tailor-dsh-root .pill-cat-boundary { background: light-dark(rgba(217, 119, 6, 0.10), rgba(245, 158, 11, 0.11)); color: light-dark(#b45309, #fcd34d); border-color: light-dark(rgba(217, 119, 6, 0.24), rgba(245, 158, 11, 0.24)); }
      .tailor-dsh-root .pill-cat-tooling { background: light-dark(rgba(79, 70, 229, 0.09), rgba(129, 140, 248, 0.12)); color: light-dark(#4338ca, #a5b4fc); border-color: light-dark(rgba(79, 70, 229, 0.22), rgba(129, 140, 248, 0.24)); }
      .tailor-dsh-root .pill-cat-project { background: light-dark(rgba(225, 29, 72, 0.08), rgba(251, 113, 133, 0.11)); color: light-dark(#be123c, #fda4af); border-color: light-dark(rgba(225, 29, 72, 0.22), rgba(251, 113, 133, 0.24)); }
      .tailor-dsh-root .pill-muted, .tailor-dsh-root .pill-scope { color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .empty { color: var(--dsw-alias-label-secondary); font-size: 12.5px; padding: 9px 2px; }
      .tailor-dsh-root .table-wrap { overflow-x: auto; }
      .tailor-dsh-root table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
      .tailor-dsh-root th { text-align: left; color: var(--dsw-alias-label-secondary); font-weight: 600; font-size: 11px; padding: 6px 8px;
        border-bottom: 1px solid var(--dsw-alias-border-l1); white-space: nowrap; }
      .tailor-dsh-root td { padding: 7px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); vertical-align: top; overflow-wrap: anywhere; }
      .tailor-dsh-root tr:last-child td { border-bottom: none; }
      .tailor-dsh-root .list-count { color: var(--dsw-alias-label-secondary); font-size: 12px; margin: 0 2px 8px; }
      .tailor-dsh-root .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .tailor-dsh-root .toolbar input[type="search"] { flex: 1 1 220px; min-width: 150px; border: 1px solid var(--dsw-alias-border-l1);
        background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border-radius: 8px; padding: 6px 10px; font: inherit; font-size: 12.5px; }
      .tailor-dsh-root .toolbar select { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
        border-radius: 8px; padding: 6px 8px; font: inherit; font-size: 12.5px; max-width: 180px; }
      .tailor-dsh-root .rule-list { display: flex; flex-direction: column; gap: 9px; }
      .tailor-dsh-root .rule-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 13px 15px; transition: border-color 150ms ease; }
      .tailor-dsh-root .rule-card:hover { border-color: light-dark(rgba(15, 23, 42, 0.22), rgba(255, 255, 255, 0.18)); }
      .tailor-dsh-root .rule-switch { margin-left:auto; width:42px; height:24px; border:1px solid light-dark(rgba(15, 23, 42, 0.12), rgba(255, 255, 255, 0.08)); padding:3px;
        background:light-dark(#94a3b8, #2b3646); border-radius:999px; corner-shape:round; cursor:pointer; flex:none; }
      .tailor-dsh-root .rule-switch::before { content:""; display:block; width:16px; height:16px; border-radius:50%; corner-shape:round; background:#ffffff; box-shadow:0 1px 3px rgba(0, 0, 0, 0.28); }
      .tailor-dsh-root .rule-switch[aria-checked="true"] { background:linear-gradient(180deg, #10b981 0%, #059669 100%); border-color:rgba(52, 211, 153, 0.35); box-shadow:0 0 12px rgba(16, 185, 129, 0.24); }
      .tailor-dsh-root .rule-switch[aria-checked="true"]::before { transform:translateX(18px); }
      .tailor-dsh-root .rule-switch:disabled { opacity:.55; cursor:wait; }
      .tailor-dsh-root .rule-switch:focus-visible { outline:2px solid var(--tailor-accent); outline-offset:3px; }
      @media (prefers-reduced-motion: no-preference) {
        .tailor-dsh-root .rule-switch { transition: background-color 160ms, box-shadow 160ms, border-color 160ms; }
        .tailor-dsh-root .rule-switch::before { transition: transform 160ms cubic-bezier(.22, 1, .36, 1); }
      }
      .tailor-dsh-root .rule-top { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
      .tailor-dsh-root .rule-id { font-weight: 650; color: var(--dsw-alias-label-secondary); margin-right: 2px; }
      .tailor-dsh-root .rule-text { margin: 0 0 8px; font-size: 13.5px; font-weight: 550; line-height: 1.55; overflow-wrap: anywhere; letter-spacing: -0.005em; }
      .tailor-dsh-root .rule-quote { margin: 0 0 9px; padding: 6px 10px; border-left: 2.5px solid var(--tailor-accent-line); background: light-dark(rgba(15, 23, 42, 0.04), rgba(255, 255, 255, 0.045)); border-radius: 0 7px 7px 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
      .tailor-dsh-root .rule-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .tailor-dsh-root .rule-meta span { overflow-wrap: anywhere; }
      .tailor-dsh-root .kv { display: grid; grid-template-columns: minmax(105px, 36%) 1fr; gap: 4px 10px; font-size: 12.5px; margin: 0; }
      .tailor-dsh-root .kv dt { color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .kv dd { margin: 0; overflow-wrap: anywhere; }
      .tailor-dsh-root .finding { display: flex; flex-wrap: wrap; gap: 6px 9px; align-items: baseline; padding: 7px 0;
        border-bottom: 1px solid var(--dsw-alias-border-l1); font-size: 12.5px; }
      .tailor-dsh-root .finding:last-child { border-bottom: none; }
      .tailor-dsh-root .finding .msg { flex: 1 1 240px; overflow-wrap: anywhere; }
      .tailor-dsh-root .finding .where { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
      .tailor-dsh-root .subrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .tailor-dsh-root .top-recurring { display: flex; flex-direction: column; gap: 8px; }
      .tailor-dsh-root .recurring-item, .tailor-dsh-root .suggestion-item { border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; padding: 8px 10px; background: var(--dsw-alias-bg-layer-2); }
      .tailor-dsh-root .recurring-item .text, .tailor-dsh-root .suggestion-item .text { font-size: 13px; overflow-wrap: anywhere; margin: 3px 0; }
      .tailor-dsh-root .recurring-item .row, .tailor-dsh-root .suggestion-item .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .tailor-dsh-root .dup-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0; }
      .tailor-dsh-root .dup-side { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 7px 9px; background: var(--dsw-alias-bg-layer-1); font-size: 12.5px; overflow-wrap: anywhere; }
      .tailor-dsh-root .dup-side .who { color: var(--dsw-alias-label-secondary); font-size: 11px; display: block; margin-bottom: 2px; }
      .tailor-dsh-root .dup-head { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .tailor-dsh-root details.legacy { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 7px 10px; background: var(--dsw-alias-bg-layer-2); margin-top: 7px; }
      .tailor-dsh-root details.legacy summary { cursor: pointer; font-size: 12.5px; overflow-wrap: anywhere; }
      .tailor-dsh-root .legacy-text { white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace;
        margin-top: 7px; max-height: 240px; overflow: auto; color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .scope-note { color: var(--dsw-alias-label-secondary); font-size: 11.5px; margin: 0 0 9px; line-height: 1.5; }
      .tailor-dsh-root .footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; color: var(--dsw-alias-label-secondary);
        font-size: 11px; margin-top: 18px; padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .tailor-dsh-root .footer .mono { overflow-wrap: anywhere; }
      .tailor-dsh-root .error-box { border: 1px solid var(--dsw-alias-state-error-primary); background: var(--dsw-alias-bg-layer-2);
        color: var(--dsw-alias-state-error-primary); border-radius: 10px; padding: 11px 13px; font-size: 13px; overflow-wrap: anywhere; }
      .tailor-dsh-root .loading { color: var(--dsw-alias-label-secondary); font-size: 13px; padding: 16px 2px; }
      .tailor-dsh-root .spinner { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--dsw-alias-border-l2);
        border-top-color: var(--tailor-accent); border-radius: 50%; vertical-align: -1px; margin-right: 6px; animation: tailor-dsh-spin 0.8s linear infinite; }
      @keyframes tailor-dsh-spin { to { transform: rotate(360deg); } }
      @media (max-width: 1040px) {
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      @media (max-width: 760px) {
        .tailor-dsh-root .app { padding: 12px 12px 20px; }
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .tailor-dsh-root .cols-2 { grid-template-columns: 1fr; }
        .tailor-dsh-root .dup-grid { grid-template-columns: 1fr; }
      }
      .tailor-dsh-root .app { container-type: inline-size; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .tailor-dsh-root .summary { display: grid; grid-template-columns: 1.12fr 1fr 1fr; gap: 12px; margin-bottom: 14px; }
      .tailor-dsh-root .metrics { display: grid; grid-template-columns: 1fr 1fr; align-items: center; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .tailor-dsh-root .metrics .stat { border: none; background: transparent; box-shadow: none; padding: 12px; }
      .tailor-dsh-root .metrics .stat + .stat { border-left: 1px solid var(--dsw-alias-border-l1); border-radius: 0; }
      .tailor-dsh-root .jump { display: grid; text-align: left; cursor: pointer; border: 0; background: transparent; font: inherit; color: inherit; border-radius: 12px; padding: 14px; height: 100%; align-content: center; }
      .tailor-dsh-root .jump:first-child { background: var(--tailor-accent-soft); color: var(--tailor-accent); }
      .tailor-dsh-root .jump:first-child .stat-label { color: inherit; font-weight: 650; }
      .tailor-dsh-root .jump:hover { box-shadow: inset 0 0 0 1px var(--tailor-accent); }
      .tailor-dsh-root .jump:focus-visible, .tailor-dsh-root .btn-link:focus-visible { outline: 2px solid var(--tailor-accent); outline-offset: 1px; }
      .tailor-dsh-root .metrics .stat-value { font-size: 26px; margin: 3px 0; }
      .tailor-dsh-root .metrics .stat-sub, .tailor-dsh-root .metrics .stat-label { font-size: 12px; }
      .tailor-dsh-root .pulse { grid-template-columns: auto 1fr; gap: 14px; padding: 12px 16px; }
      .tailor-dsh-root .rate-ring { position: relative; display: grid; place-items: center; width: 76px; height: 76px; border-radius: 0; color: var(--tailor-accent); background: none; }
      .tailor-dsh-root .rate-ring svg, .tailor-dsh-root .rate-ring strong { grid-area: 1 / 1; }
      .tailor-dsh-root .rate-ring strong { display: grid; place-items: center; width: auto; height: auto; background: none; color: var(--dsw-alias-label-primary); border-radius: 0; font-size: 14px; font-weight: 700; }
      .tailor-dsh-root .plot { display: block; width: 100%; min-width: 0; height: 8px; border-radius: 3px; overflow: hidden; }
      .tailor-dsh-root .rate-ring .plot { grid-area: 1 / 1; height: 100%; }
      .tailor-dsh-root .plot-caption, .tailor-dsh-root .plot-key { display: flex; gap: 4px 12px; align-items: center; flex-wrap: wrap; overflow-wrap: anywhere; font-size: 12.5px; }
      .tailor-dsh-root .plot-caption strong { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
      .tailor-dsh-root .plot-key { color: var(--muted); }
      .tailor-dsh-root .swatch { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-inline-end: 5px; background: var(--accent); }
      .tailor-dsh-root .swatch.ink { background: var(--ink); }
      .tailor-dsh-root .swatch.muted { background: var(--muted); }
      .tailor-dsh-root .swatch.warn { background: var(--warn); }
      .tailor-dsh-root .swatch.danger { background: var(--danger); }
      .tailor-dsh-root .plot-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 16px; }
      .tailor-dsh-root .breakdown { display: grid; align-content: start; gap: 7px; min-width: 0; font-size: 13px; }
      .tailor-dsh-root .plot-cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr)); gap: 8px; margin-top: 10px; }
      .tailor-dsh-root .plot-cat { display: grid; min-width: 0; gap: 7px; border: 1px solid var(--line); border-radius: 8px; padding: 8px; background: none; font: inherit; color: var(--ink); }
      .tailor-dsh-root button.plot-cat { cursor: pointer; }
      .tailor-dsh-root button.plot-cat:hover, .tailor-dsh-root button.plot-cat:focus-visible { border-color: var(--accent); color: var(--accent); }
      .tailor-dsh-root .plot-series { display: grid; gap: 8px; margin: 10px 0; }
      .tailor-dsh-root .plot-row { display: grid; grid-template-columns: minmax(0, 32%) minmax(20px, 1fr) auto; gap: 10px; align-items: center; font-size: 13px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .tailor-dsh-root .target-meter { display: grid; gap: 6px; margin: 12px 0 4px; grid-template-columns: minmax(0, 1fr); }
      .tailor-dsh-root .dp-budget-row { flex-wrap: wrap; margin-bottom: 6px; }
      .tailor-dsh-root .dp-compare { min-height: 30px; overflow-wrap: anywhere; }
      .tailor-dsh-root .dp-diff-add { background: color-mix(in srgb, var(--ok) 16%, transparent); text-decoration: underline 2px var(--ok); text-underline-offset: 3px; }
      .tailor-dsh-root .dp-diff-del { background: color-mix(in srgb, var(--danger) 15%, transparent); text-decoration: line-through 2px var(--danger); }
      .tailor-dsh-root .rate-ring.warn { color: var(--dsw-alias-state-warn-primary); }
      .tailor-dsh-root .rate-ring.danger { color: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .comparison { display: grid; grid-template-columns: auto minmax(20px, 1fr) auto; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
      .tailor-dsh-root .comparison + .comparison { color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .cols-2 > .card { margin-bottom: 0; }
      .tailor-dsh-root .cols-2 .btn-link { margin-top: 10px; min-height: 32px; font-weight: 600; }
      .tailor-dsh-root .cols-2 .kv { margin: 8px 0; grid-template-columns: minmax(80px, 26%) 1fr; row-gap: 9px; }
      .tailor-dsh-root .rule-card.is-disabled { background: var(--dsw-alias-bg-layer-2); opacity: 0.84; }
      .tailor-dsh-root .rule-top .pill { white-space: normal; max-width: 100%; }
      .tailor-dsh-root .btn, .tailor-dsh-root .tab, .tailor-dsh-root .toolbar select, .tailor-dsh-root .toolbar input { min-height: 36px; }
      @container (max-width: 940px) {
        .tailor-dsh-root .summary { grid-template-columns: 1fr 1fr; }
        .tailor-dsh-root .shortcuts { grid-column: 1 / -1; }
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      .tailor-dsh-root .dp-grid { align-items: start; gap: 12px; margin: 14px 0 0; }
      .tailor-dsh-root .dp-topic { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 14px; min-width: 0; background: var(--dsw-alias-bg-base); }
      .tailor-dsh-root .dp-topic:focus-within { border-color: var(--tailor-accent-line); }
      .tailor-dsh-root .dp-text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; margin: 7px 0 12px; }
      .tailor-dsh-root .dp-editor { display: block; width: 100%; min-height: 108px; margin: 8px 0; padding: 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; resize: vertical; color: inherit; background: var(--dsw-alias-bg-layer-1); font: inherit; }
      .tailor-dsh-root .dp-editor:focus { outline: 2px solid var(--tailor-accent); outline-offset: 1px; }
      .tailor-dsh-root .dp-save { font-weight: 600; color: var(--tailor-accent); border-color: var(--tailor-accent-line); background: var(--tailor-accent-soft); }
      .tailor-dsh-root .dp-count { margin-inline-start: auto; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .dp-count.invalid { color: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .dp-zone { border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; padding: 10px 12px; background: var(--dsw-alias-bg-layer-1); margin-top: 10px; }
      .tailor-dsh-root .dp-zone-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 6px; }
      .tailor-dsh-root .dp-zone-title { font-size: 13px; font-weight: 650; }
      .tailor-dsh-root .dp-zone-meta { margin-inline-start: auto; display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .tailor-dsh-root .dp-budget { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 10px 0 12px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); }
      @container (max-width: 640px) { .tailor-dsh-root .dp-budget { grid-template-columns: 1fr; } }
      .tailor-dsh-root .dp-budget-item { min-width: 0; }
      .tailor-dsh-root .dp-budget-row { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .dp-budget-row strong { color: var(--dsw-alias-label-primary); font-weight: 650; }
      .tailor-dsh-root .dp-history { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .tailor-dsh-root .dp-history summary { cursor: pointer; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .dp-topic .error-box { margin-top: 10px; }
      @container (max-width: 700px) {
        .tailor-dsh-root .cols-2, .tailor-dsh-root .dup-grid { grid-template-columns: 1fr; }
        .tailor-dsh-root .tab { padding: 6px 8px; flex: 1; }
        .tailor-dsh-root .tabs { gap: 2px; }
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @container (max-width: 550px) {
        .tailor-dsh-root .summary { grid-template-columns: 1fr; gap: 8px; }
        .tailor-dsh-root .jump, .tailor-dsh-root .metrics .stat { padding: 10px 14px; }
        .tailor-dsh-root .pulse { gap: 18px; }
        .tailor-dsh-root .toolbar input[type="search"] { flex-basis: 100%; }
        .tailor-dsh-root .toolbar select, .tailor-dsh-root .toolbar .btn { flex: 1 1 40%; min-width: 0; max-width: none; }
        .tailor-dsh-root .topbar-meta { gap: 5px; }
        .tailor-dsh-root .chip { font-size: 11px; padding: 3px 5px; }
        .tailor-dsh-root .tab { padding-inline: 2px; font-size: 13px; }
      }
      @media (prefers-reduced-motion: no-preference) {
        .tailor-dsh-root .view > :first-child { animation: tailor-dsh-enter 180ms ease-out; }
        .tailor-dsh-root .tab, .tailor-dsh-root .btn, .tailor-dsh-root .jump { transition: background-color 140ms, box-shadow 140ms, color 140ms; }
      }
      @media (prefers-reduced-motion: reduce) {
        .tailor-dsh-root .spinner { animation: none; }
      }
      @keyframes tailor-dsh-enter { from { opacity: .65; transform: translateY(3px); } }
      .tailor-dsh-root .sync-banner { margin: 0 0 12px; padding: 10px 14px; border-radius: 11px; border: 1px solid light-dark(rgba(217, 119, 6, 0.35), rgba(245, 158, 11, 0.38)); background: light-dark(rgba(217, 119, 6, 0.08), rgba(245, 158, 11, 0.10)); font-size: 13px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .tailor-dsh-root .guardrail-badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; background: light-dark(rgba(217, 119, 6, 0.12), rgba(245, 158, 11, 0.16)); color: var(--dsw-alias-state-warn-primary); border: 1px solid light-dark(rgba(217, 119, 6, 0.35), rgba(245, 158, 11, 0.38)); }
      .tailor-dsh-root .cand-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
    `;

    function createViews(english) {
      const t = (zh, en) => english ? en : zh;
      const CAT_LABELS = {
        communication: t('沟通', 'Communication'),
        workflow: t('流程', 'Workflow'),
        tooling: t('工具', 'Tooling'),
        output: t('输出', 'Output'),
        boundary: t('边界', 'Boundaries'),
        project: t('项目', 'Project'),
      };
      const ACTIVITY = [
        ['rules_added', t('新增规则', 'Added')],
        ['rules_confirmed', t('确认规则', 'Confirmed')],
        ['rules_disabled', t('停用规则', 'Disabled')],
        ['rules_enabled', t('启用规则', 'Enabled')],
        ['rules_superseded', t('取代旧规则', 'Superseded')],
        ['candidates_created', t('新建候选', 'New candidates')],
        ['candidates_rejected', t('拒绝候选', 'Rejected')],
        ['conflicts_decided', t('冲突裁决', 'Conflicts resolved')],
        ['legacy_imported', t('导入 legacy', 'Legacy imports')],
        ['syncs_written', t('同步写入', 'Sync writes')],
      ];
      const TABS = [
        ['overview', t('总览', 'Overview')],
        ['rules', t('规则', 'Rules')],
        ['growth', t('成长', 'Growth')],
        ['health', t('健康', 'Health')],
        ['profile', t('说明书', 'Manual')],
      ];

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
      function scopeText(scope, projectPath) {
        if (scope === 'project') return t('项目 · ', 'Project · ') + (projectPath || '?');
        return t('全局', 'Global');
      }
      function pill(text, kind) {
        return h('span', { className: 'pill pill-' + (kind || 'muted') }, text);
      }
      function catPill(cat, label) {
        const known = CATS.includes(cat) ? ' pill-cat-' + cat : '';
        return h('span', { className: 'pill pill-cat' + known }, label);
      }
      function statePill(s) {
        if (s === 'active') return pill(t('生效', 'Active'), 'ok');
        if (s === 'disabled') return pill(t('已停用', 'Disabled'), 'muted');
        if (s === 'candidate') return pill(t('候选', 'Candidate'), 'warn');
        if (s === 'missing') return pill(t('规则缺失', 'Missing rule'), 'danger');
        return pill(String(s), 'muted');
      }
      function statusPill(status) {
        if (status === 'ok') return pill(t('正常', 'OK'), 'ok');
        if (status === 'missing') return pill(t('缺失', 'Missing'), 'muted');
        if (status === 'drift') return pill(t('漂移', 'Drift'), 'warn');
        if (status === 'unpaired') return pill(t('区块未配对', 'Unpaired block'), 'danger');
        if (status === 'error') return pill(t('错误', 'Error'), 'danger');
        return pill(status, 'danger');
      }
      function sourceKindLabel(kind) {
        if (kind === 'correction') return t('纠正', 'Correction');
        if (kind === 'self-review') return t('AI 自查', 'Self-review');
        return t('手工', 'Manual');
      }
      function sourceText(src) {
        if (!src) return '';
        const parts = [];
        parts.push(sourceKindLabel(src.kind) + ' / ' + (src.agent || 'manual'));
        if (src.quote) parts.push((src.kind === 'self-review' ? t('返工依据：「', 'Evidence: “') : t('原话：「', 'Quote: “')) + src.quote + t('」', '”'));
        if (src.at) parts.push(fmtTime(src.at));
        if (src.project) parts.push(t('项目 ', 'Project ') + src.project);
        return parts.join(' · ');
      }
      function sourceMeta(src) {
        if (!src) return '';
        const parts = [];
        parts.push(sourceKindLabel(src.kind) + ' / ' + (src.agent || 'manual'));
        if (src.at) parts.push(fmtTime(src.at));
        if (src.project) parts.push(t('项目 ', 'Project ') + src.project);
        return parts.join(' · ');
      }
      function guardrailBadge() {
        return h('span', { className: 'guardrail-badge' },
          t('文字提示词多次漏执行，建议精简或下沉为脚本/lint/hook', 'Prose prompt missed repeatedly — simplify or enforce via script/lint/hook'));
      }
      function empty(text, key) {
        return h('div', { className: 'empty', key }, text);
      }
      function stat(label, value, sub, tone, key) {
        return h('div', { className: 'stat', key },
          h('div', { className: 'stat-label' }, label),
          h('div', { className: 'stat-value' + (tone ? ' ' + tone : '') }, value),
          sub ? h('div', { className: 'stat-sub' }, sub) : null);
      }
      function statGrid(items, key) {
        return h('div', { className: 'grid stats-grid', key },
          items.map((it, i) => stat(it[0], it[1], it[2], it[3], i)));
      }
      function card(title, note, children, key) {
        return h('section', { className: 'card', key },
          h('div', { className: 'card-head' },
            h('h2', { className: 'card-title' }, title),
            note ? h('span', { className: 'card-note' }, note) : null),
          children);
      }
      function linkButton(text, onClick) {
        return h('button', { type: 'button', className: 'btn-link', onClick }, text);
      }
      function option(text, value) {
        return h('option', { value }, text);
      }
      function table(headers, rows) {
        return h('div', { className: 'table-wrap' },
          h('table', null,
            h('thead', null, h('tr', null, headers.map((head, i) => h('th', { key: i }, head)))),
            h('tbody', null, rows.map((cells, ri) => h('tr', { key: ri }, cells.map((cell, ci) => h('td', { key: ci }, cell)))))));
      }

      function candidateCard(c, key, props) {
        const canResolve = !!(props && props.resolveCandidate);
        const busy = !!(props && props.busy);
        return h('div', { className: 'recurring-item', key },
          h('div', { className: 'row' },
            h('span', { className: 'mono' }, c.id),
            statePill(c.state),
            catPill(c.category, catName(c.category)),
            pill(scopeText(c.scope, c.project_path), 'scope'),
            c.source && c.source.kind ? pill(sourceKindLabel(c.source.kind), c.source.kind === 'self-review' ? 'warn' : 'muted') : null,
            c.conflicts.length > 0 ? pill(t('冲突 ', 'Conflict ') + c.conflicts.join(', '), 'danger') : null),
          h('div', { className: 'text' }, c.text),
          h('div', { className: 'subrow' },
            h('span', null, t('记录于 ', 'Recorded ') + fmtTime(c.created) + t(' · 更新于 ', ' · Updated ') + fmtTime(c.updated))),
          c.source && c.source.quote
            ? h('div', { className: 'subrow' }, h('span', null, (c.source.kind === 'self-review' ? t('返工依据：「', 'Evidence: “') : t('原话：「', 'Quote: “')) + c.source.quote + t('」', '”')))
            : null,
          canResolve && h('div', { className: 'cand-actions' },
            c.conflicts.length === 0
              ? h('button', {
                  type: 'button', id: 'cand-confirm-' + c.id, className: 'btn dp-save', disabled: busy,
                  onClick: () => props.resolveCandidate({ action: 'confirm', id: c.id, updated: c.updated, explicitConfirmation: true }),
                }, t('确认启用', 'Confirm & Enable'))
              : [
                  h('button', {
                    key: 'sup', type: 'button', id: 'cand-supersede-' + c.id, className: 'btn dp-save', disabled: busy,
                    onClick: () => props.resolveCandidate({ action: 'confirm', id: c.id, updated: c.updated, explicitConfirmation: true, decision: 'supersede', targets: c.conflicts }),
                  }, t('取代旧规则并启用', 'Confirm (Supersede)')),
                  h('button', {
                    key: 'keep', type: 'button', id: 'cand-keep-' + c.id, className: 'btn', disabled: busy,
                    onClick: () => props.resolveCandidate({ action: 'confirm', id: c.id, updated: c.updated, explicitConfirmation: true, decision: 'keep-both', targets: c.conflicts }),
                  }, t('两者均保留并启用', 'Confirm (Keep Both)')),
                ],
            h('button', {
              type: 'button', id: 'cand-reject-' + c.id, className: 'btn', disabled: busy,
              onClick: () => props.resolveCandidate({ action: 'reject', id: c.id, updated: c.updated, explicitConfirmation: true }),
            }, t('驳回', 'Reject'))));
      }
      function ruleCard(r, key, props) {
        const highItems = props.data?.prune?.high_recurrence?.items || [];
        const isHigh = highItems.some((item) => item.rule_id === r.id && item.count >= 2);
        return h('article', { className: 'rule-card' + (r.state === 'disabled' ? ' is-disabled' : ''), key },
          h('div', { className: 'rule-top' },
            h('span', { className: 'mono rule-id' }, r.id),
            statePill(r.state),
            catPill(r.category, english ? catName(r.category) : catName(r.category) + ' · ' + r.category),
            pill(scopeText(r.scope, r.project_path), 'scope'),
            isHigh ? guardrailBadge() : null,
            h('button', {
              type: 'button', role: 'switch', className: 'rule-switch',
              'aria-checked': r.state === 'active',
              'aria-label': t('启用规则 ', 'Enable rule ') + r.id,
              disabled: props.busy,
              onClick: () => props.toggleRule(r),
            })),
          h('p', { className: 'rule-text' }, r.text),
          r.source && r.source.quote
            ? h('div', { className: 'rule-quote' }, t('「', '“') + r.source.quote + t('」', '”'))
            : null,
          h('div', { className: 'rule-meta' },
            h('span', null, r.source && r.source.quote ? sourceMeta(r.source) : sourceText(r.source)),
            r.tags && r.tags.length > 0 ? h('span', null, t('标签 ', 'Tags ') + r.tags.join(', ')) : null,
            r.superseded_by ? h('span', null, t('被 ', 'Replaced by ') + r.superseded_by + t(' 取代', '')) : null));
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

      function OverviewView(props) {
        const data = props.data;
        const goTab = props.goTab;
        const r = data.report;
        const g = r.growth;
        const d = data.doctor;
        const p = data.prune;
        let rateTone = '';
        if (g.recurrence_rate !== null && g.recurrence_rate >= 0.5) rateTone = 'warn';
        if (g.recurrence_rate !== null && g.recurrence_rate >= 0.75) rateTone = 'danger';

        function shortcut(status, label, value, sub) {
          return h('button', { type: 'button', className: 'jump', onClick: () => props.showRules(status) },
            h('span', { className: 'stat-label' }, label + ' ↗'),
            h('strong', { className: 'stat-value' }, value),
            h('span', { className: 'stat-sub' }, sub));
        }
        const summary = h('div', { className: 'summary' },
          h('div', { className: 'metrics shortcuts' },
            shortcut('active', t('生效规则', 'Active rules'), data.counts.active_rules, t('全局 ', 'Global ') + r.scopes.global_active + t(' · 项目 ', ' · Project ') + r.scopes.project_active),
            shortcut('disabled', t('已停用', 'Disabled'), data.counts.disabled_rules, t('不参与同步', 'Excluded from sync'))),
          h('div', { className: 'metrics pulse' },
            h('div', { className: 'rate-ring ' + rateTone },
              recurrenceRing(g.recurrence_rate),
              h('strong', null, fmtPct(g.recurrence_rate))),
            h('div', null,
              h('strong', null, t('近 ', 'Last ') + r.days + t(' 天复发率', ' days · Recurrence')),
              h('div', { className: 'stat-sub' }, g.corrections_total ? g.corrections_total + t(' 次纠正 · ', ' corrections · ') + g.recurrences + t(' 次复发', ' recurrences') : t('尚无纠正记录', 'No corrections yet')),
              h('div', { className: 'stat-sub' }, g.previous_window.corrections_total ? t('上期 ', 'Previous ') + fmtPct(g.previous_window.recurrence_rate) : t('上期无基线', 'No previous baseline')))),
          h('div', { className: 'metrics totals' },
            stat(t('待定候选', 'Pending candidates'), data.counts.candidates, t('确认前不同步', 'Sync after confirmation'), data.counts.candidates ? 'warn' : ''),
            stat(t('事件总数', 'Total events'), r.totals.events_total, t('损坏行 ', 'Invalid lines ') + r.totals.invalid_events, r.totals.invalid_events ? 'danger' : '')));

        function comparison(label, period) {
          const detail = period.corrections_total
            ? period.recurrences + ' / ' + period.corrections_total + ' · ' + fmtPct(period.recurrence_rate)
            : t('无记录', 'No records');
          return h('div', { key: label, className: 'comparison' }, h('span', null, label),
            meter(label + ' · ' + fmtPct(period.recurrence_rate), [[period.recurrence_rate, period === g ? 'accent' : 'muted']], 1),
            h('strong', null, detail));
        }
        const growthCard = card(t('成长快照', 'Growth snapshot'), t('最近 ', 'Last ') + r.days + t(' 天', ' days'), [
          h('div', { key: 'window', className: 'card-note' }, fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end)),
          h('h3', { key: 'label', className: 'subhead' }, t('复发次数 / 纠正次数', 'Recurrences / corrections')),
          comparison(t('本期', 'Current'), g), comparison(t('上期', 'Previous'), g.previous_window),
          g.top_recurring.length > 0
            ? h('div', { key: 'top' },
                h('h3', { className: 'subhead' }, t('复发最多的规则', 'Most recurring rules')),
                h('div', { className: 'top-recurring' },
                  g.top_recurring.slice(0, 3).map((item, i) => h('div', { className: 'recurring-item', key: item.rule_id + ':' + i },
                    h('div', { className: 'row' },
                      h('span', { className: 'mono' }, item.rule_id),
                      statePill(item.state),
                      pill('× ' + item.count, 'accent')),
                    h('div', { className: 'text' }, item.text)))))
            : empty(t('当前窗口还没有复发记录。', 'No recurrences during this period.'), 'empty'),
          h('div', { key: 'foot', className: 'subrow' }, linkButton(t('查看成长与周报 →', 'View growth and weekly report →'), () => goTab('growth'))),
        ]);

        const healthCard = card(t('健康摘要', 'Health summary'), t('检查与建议', 'Checks and suggestions'), [
          h('div', { key: 'ok', className: 'subrow' },
            pill(d.ok ? t('检查通过', 'Checks passed') : t('需要检查', 'Review required'), d.ok ? 'ok' : 'danger'),
            pill(t('错误 ', 'Errors ') + d.counts.errors, d.counts.errors > 0 ? 'danger' : 'muted'),
            pill(t('警告 ', 'Warnings ') + d.counts.warnings, d.counts.warnings > 0 ? 'warn' : 'muted')),
          h('h3', { key: 'h', className: 'subhead' }, t('规则维护建议', 'Rule maintenance')),
          h('dl', { key: 'kv', className: 'kv' },
            h('dt', null, t('高复发规则', 'Frequent recurrences')), h('dd', null, p.high_recurrence.items.length + t(' 条（窗口内复发 ≥ ', ' (recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次）', ')')),
            h('dt', null, t('候选积压', 'Pending backlog')), h('dd', null, p.pending_candidates.items.length + t(' 条（超过 ', ' (older than ') + p.thresholds.candidate_days + t(' 天未处理）', ' days)')),
            h('dt', null, t('近似重复', 'Near duplicates')), h('dd', null, p.near_duplicates.items.length + t(' 对（Jaccard ≥ ', ' pairs (Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard + t('）', ')')),
            h('dt', null, t('预算提醒', 'Budget alerts')), h('dd', null, p.budget.items.length + t(' 条（active > ', ' (active > ') + p.thresholds.max_active_rules + t(' 或注入块 ≥ ', ' or block ≥ ') + p.thresholds.dsh_block_warn_bytes + t(' bytes）', ' bytes)'))),
          h('div', { key: 'foot', className: 'subrow' }, linkButton(t('查看健康检查 →', 'View health checks →'), () => goTab('health'))),
        ]);

        const syncRows = r.sync_targets.map((t) => [
          h('span', { className: 'mono' }, t.target),
          scopeText(t.scope, t.project_path),
          h('span', { className: 'mono' }, t.path),
          fmtTime(t.last_written_at),
          t.last_rules_count + ' / ' + t.last_legacy_count,
          String(t.writes_in_window),
        ]);
        const syncCard = card(t('同步目标', 'Sync targets'), t('来自最近 sync 事件', 'From latest sync events'),
          r.sync_targets.length === 0
            ? empty(t('还没有 sync 记录。运行 tailor sync --target dsh 后，这里会显示目标文件、规则数与窗口内写入次数。', 'No sync history. Run tailor sync --target dsh to see files, rule counts and writes during this period.'))
            : table([t('目标', 'Target'), t('范围', 'Scope'), t('路径', 'Path'), t('最近写入', 'Last write'), t('规则 / legacy', 'Rules / legacy'), t('窗口内写入', 'Writes')], syncRows));

        const pendingCard = card(t('待定候选', 'Pending candidates'), data.candidates.length + t(' 条待确认', ' pending'),
          data.candidates.length === 0
            ? empty(t('没有待定候选。', 'No pending candidates.'))
            : data.candidates.map((c, i) => candidateCard(c, c.id + ':' + i, props)));

        return h(React.Fragment, null,
          summary,
          ruleSummary(data.rules.filter(rule => rule.state === 'active'), cat => props.showRules('active', cat)),
          h('div', { className: 'grid cols-2' }, growthCard, healthCard),
          targetBudgets(d.targets),
          syncCard,
          pendingCard);
      }

      function RulesView(props) {
        const data = props.data;
        const search = React.useRef(null);
        const filters = props.filters;
        const onFilters = props.onFilters;
        const q = filters.q.trim().toLowerCase();
        const filtered = React.useMemo(() => {
          return data.rules.filter((r) => {
            if (filters.scope !== 'all' && r.scope !== filters.scope) return false;
            if (filters.category !== 'all' && r.category !== filters.category) return false;
            if (filters.state !== 'all' && r.state !== filters.state) return false;
            if (q) {
              const haystack = [r.id, r.text, r.category, catName(r.category), r.project_path || '', r.source && r.source.quote ? r.source.quote : ''].join(' ').toLowerCase();
              if (haystack.indexOf(q) < 0) return false;
            }
            return true;
          }).sort((a, b) => {
            const ao = a.state === 'active' ? 0 : 1;
            const bo = b.state === 'active' ? 0 : 1;
            if (ao !== bo) return ao - bo;
            return a.id.localeCompare(b.id);
          });
        }, [data.rules, filters.scope, filters.category, filters.state, q]);

        return h(React.Fragment, null,
          h('div', { className: 'card toolbar' },
            h('input', {
              type: 'search', ref: search,
              value: filters.q,
              placeholder: t('搜索规则 / ID / 分类 / 原话…', 'Search rules, IDs, categories or quotes…'),
              'aria-label': t('搜索规则', 'Search rules'),
              onChange: (e) => onFilters({ q: e.target.value }),
            }),
            h('select', { value: filters.scope, 'aria-label': t('按范围筛选', 'Filter by scope'), onChange: (e) => onFilters({ scope: e.target.value }) },
              option(t('全部范围', 'All scopes'), 'all'), option(t('全局', 'Global'), 'global'), option(t('项目', 'Project'), 'project')),
            h('select', { value: filters.category, 'aria-label': t('按分类筛选', 'Filter by category'), onChange: (e) => onFilters({ category: e.target.value }) },
              option(t('全部分类', 'All categories'), 'all'),
              CATS.map((cat) => h('option', { key: cat, value: cat }, english ? catName(cat) : catName(cat) + ' · ' + cat))),
            h('select', { value: filters.state, 'aria-label': t('按状态筛选', 'Filter by status'), onChange: (e) => onFilters({ state: e.target.value }) },
              option(t('全部状态', 'All statuses'), 'all'), option(t('生效', 'Active'), 'active'), option(t('已停用', 'Disabled'), 'disabled')),
            h('button', { className: 'btn', type: 'button', onClick: () => {
              onFilters({ q: '', scope: 'all', category: 'all', state: 'all' });
              search.current.focus();
            } }, t('清除筛选', 'Clear filters'))),
          ruleSummary(filtered),
          h('div', { className: 'list-count', role: 'status' }, t('显示 ', 'Showing ') + filtered.length + ' / ' + data.rules.length + t(' 条规则', ' rules')),
          filtered.length === 0
            ? empty(data.rules.length ? t('没有匹配的规则。可清除筛选后重试。', 'No matching rules. Try clearing the filters.') : t('规则库为空，确认规则后会显示在这里。', 'Confirmed rules will appear here.'))
            : h('div', { className: 'rule-list' }, filtered.map((r, i) => ruleCard(r, r.id + ':' + i, props))),
          data.candidates.length > 0
            ? card(t('待定候选', 'Pending candidates'), data.candidates.length + t(' 条待确认', ' pending'),
                data.candidates.map((c, i) => candidateCard(c, 'rules-' + c.id + ':' + i, props)), 'rules-pending')
            : null);
      }

      function GrowthView(props) {
        const data = props.data;
        const r = data.report;
        const g = r.growth;
        const p = data.prune;

        const topCard = card(t('复发最多的规则（Top Recurring Rules）', 'Top recurring rules'), t('规则之后被停用仍会显示并标注状态', 'Includes rules disabled after the event'),
          g.top_recurring.length === 0
            ? empty(t('当前窗口还没有复发记录。', 'No recurrences during this period.'))
            : h(React.Fragment, null, series(g.top_recurring.map(item => [item.rule_id, item.count])),
              g.top_recurring.map((item, i) => h('div', { className: 'recurring-item', key: item.rule_id + ':' + i },
                h('div', { className: 'row' },
                  h('span', { className: 'mono' }, item.rule_id),
                  statePill(item.state),
                  pill('× ' + item.count, 'accent'),
                  item.category ? catPill(item.category, catName(item.category)) : null,
                  item.scope ? pill(scopeText(item.scope, item.project_path), 'scope') : null),
                h('div', { className: 'text' }, item.text)))));

        const actCard = card(t('窗口内活动', 'Activity'), t('最近 ', 'Last ') + r.days + t(' 天', ' days'),
          series(ACTIVITY.map(([key, label]) => [label, r.activity[key] || 0])));

        const highCard = card(t('高复发规则（只读建议）', 'Frequent recurrences (suggestions)'), t('窗口内复发 ≥ ', 'Recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次', ' times'),
          p.high_recurrence.items.length === 0
            ? empty(t('没有达到阈值的高复发规则。', 'No rules meet the threshold.'))
            : [
                h('p', { key: 'note', className: 'scope-note' }, p.high_recurrence.suggestion),
                ...p.high_recurrence.items.map((hi, i) => h('div', { className: 'suggestion-item', key: hi.rule_id + ':' + i },
                  h('div', { className: 'row' },
                    h('span', { className: 'mono' }, hi.rule_id),
                    pill('× ' + hi.count, 'warn'),
                    catPill(hi.category, catName(hi.category)),
                    pill(scopeText(hi.scope, hi.project_path), 'scope'),
                    guardrailBadge()),
                  h('div', { className: 'text' }, hi.text),
                  h('div', { className: 'subrow' }, t('最近原话：「', 'Latest quote: “') + hi.latest_quote + t('」 · ', '” · ') + fmtTime(hi.latest_at)))),
              ]);

        const staleCard = card(t('候选积压（只读建议）', 'Pending backlog (suggestions)'), t('超过 ', 'Over ') + p.thresholds.candidate_days + t(' 天未处理', ' days pending'),
          p.pending_candidates.items.length === 0
            ? empty(t('没有超过 ', 'No candidates pending over ') + p.thresholds.candidate_days + t(' 天未处理的候选。', ' days.'))
            : [
                h('p', { key: 'note', className: 'scope-note' }, p.pending_candidates.suggestion),
                ...p.pending_candidates.items.map((pc, i) => h('div', { className: 'suggestion-item', key: pc.id + ':' + i },
                  h('div', { className: 'row' },
                    h('span', { className: 'mono' }, pc.id),
                    pill(t('等待 ', 'Waiting ') + pc.waiting_days + t(' 天', ' days'), 'warn'),
                    catPill(pc.category, catName(pc.category)),
                    pill(scopeText(pc.scope, pc.project_path), 'scope')),
                  h('div', { className: 'text' }, pc.text),
                  h('div', { className: 'subrow' }, t('创建于 ', 'Created ') + fmtTime(pc.created) + t(' · 更新于 ', ' · Updated ') + fmtTime(pc.updated)))),
              ]);

        return h(React.Fragment, null,
          statGrid([
            [t('窗口内纠正', 'Corrections'), g.corrections_total, t('最近 ', 'Last ') + r.days + t(' 天', ' days')],
            [t('复发', 'Recurrences'), g.recurrences, t('命中 active 规则的纠正', 'Corrections matching active rules')],
            [t('复发率', 'Recurrence rate'), fmtPct(g.recurrence_rate), t('复发的纠正 / 全部纠正', 'Recurring corrections / all corrections')],
            [t('上一窗口复发率', 'Previous rate'), fmtPct(g.previous_window.recurrence_rate), g.previous_window.corrections_total === 0 ? t('无基线', 'No baseline') : g.previous_window.corrections_total + t(' 次纠正', ' corrections')],
            [t('Top 复发规则', 'Top recurring rules'), g.top_recurring.length, t('最多展示 10 条', 'Up to 10')],
            [t('四桶建议', 'Suggestions'), g.prune.high_recurrence + g.prune.pending_candidates + g.prune.near_duplicates + g.prune.budget,
              t('高复发 ', 'Recurring ') + g.prune.high_recurrence + t(' · 候选 ', ' · Pending ') + g.prune.pending_candidates + t(' · 重复 ', ' · Duplicates ') + g.prune.near_duplicates + t(' · 预算 ', ' · Budget ') + g.prune.budget],
          ]),
          card(t('复发率对比', 'Recurrence rates'), null, rateComparison(g)),
          card(t('口径说明', 'How metrics work'), null, [
            h('p', { key: 'note', className: 'scope-note' }, g.scope_note),
            h('p', { key: 'range', className: 'scope-note' }, t('统计窗口：', 'Period: ') + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end) + t(' · 事件类型：correction.observed', ' · Event: correction.observed')),
            g.by_source && h('p', { key: 'by-source', className: 'scope-note' }, t(
              '来源拆解：用户显式纠正 ' + g.by_source.user_corrections + ' 次（复发 ' + g.by_source.user_recurrences + ' 次）· AI 自查漏执行 ' + g.by_source.self_review_gaps + ' 次',
              'Source breakdown: ' + g.by_source.user_corrections + ' user correction(s) (' + g.by_source.user_recurrences + ' recurring) · ' + g.by_source.self_review_gaps + ' AI self-review execution gap(s)')),
          ]),
          topCard,
          actCard,
          highCard,
          staleCard);
      }

      function HealthView(props) {
        const data = props.data;
        const d = data.doctor;
        const p = data.prune;

        const docCard = card(t('Doctor 检查结果', 'Doctor results'), t('只读检查，不修复', 'Read-only check'),
          d.findings.length === 0
            ? empty(t('没有发现问题。', 'No issues found.'))
            : d.findings.map((f, i) => {
                const where = [];
                if (f.path) where.push(f.path);
                if (f.id) where.push(f.id);
                return h('div', { className: 'finding', key: f.code + ':' + i },
                  pill(f.severity === 'error' ? t('错误', 'Errors') : t('警告', 'Warnings'), f.severity === 'error' ? 'danger' : 'warn'),
                  h('span', { className: 'mono' }, f.code),
                  h('span', { className: 'msg' }, f.message),
                  where.length > 0 ? h('span', { className: 'where' }, where.join(' · ')) : null);
              }));

        const targetRows = d.targets.map((tg) => {
          const pct = fmtPct(tg.budget_bytes > 0 ? tg.block_bytes / tg.budget_bytes : null);
          return [
            h('span', { className: 'mono' }, tg.target),
            scopeText(tg.scope, tg.project_path),
            h('span', { className: 'mono' }, tg.path),
            statusPill(tg.status),
            tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes (' + pct + ')',
          ];
        });
        const targetCard = card(t('同步目标检查', 'Sync target checks'), d.targets.length + t(' 个目标', ' targets'),
          d.targets.length === 0
            ? empty(t('没有需要检查的同步目标。', 'No sync targets to check.'))
            : table([t('目标', 'Target'), t('范围', 'Scope'), t('路径', 'Path'), t('状态', 'Status'), t('注入块 / 预算', 'Managed block / budget')], targetRows));

        const dupCard = card(t('近似重复规则（只读）', 'Near duplicates (read-only)'), p.near_duplicates.items.length + t(' 对 · Jaccard ≥ ', ' pairs · Jaccard ≥ ') + p.thresholds.near_duplicate_jaccard,
          p.near_duplicates.items.length === 0
            ? empty(t('没有近似重复的 active 规则。', 'No similar active rules.'))
            : [
                h('p', { key: 'note', className: 'scope-note' }, p.near_duplicates.suggestion),
                ...p.near_duplicates.items.map((dup, i) => h('div', { className: 'suggestion-item', key: i },
                  h('div', { className: 'dup-head' },
                    pill(t('相似度 ', 'Similarity ') + Math.round(dup.similarity * 100) + '%', 'warn'),
                    dup.exact ? pill(t('归一化后相同', 'Identical after normalization'), 'danger') : null,
                    catPill(dup.category, catName(dup.category)),
                    pill(scopeText(dup.scope, dup.project_path), 'scope')),
                  h('div', { className: 'dup-grid' },
                    h('div', { className: 'dup-side' },
                      h('span', { className: 'who mono' }, dup.left.id), dup.left.text),
                    h('div', { className: 'dup-side' },
                      h('span', { className: 'who mono' }, dup.right.id), dup.right.text)))),
              ]);

        const budgetCard = card(t('预算提醒（只读）', 'Budget alerts (read-only)'), 'active > ' + p.thresholds.max_active_rules + ' · DSH ≥ ' + p.thresholds.dsh_block_warn_bytes + ' B · Antigravity ≥ ' + (p.thresholds.antigravity_block_warn_bytes || 19200) + ' B',
          p.budget.items.length === 0
            ? empty(t('规则数量与注入块大小均在预算内。', 'Rule count and block size are within budget.'))
            : [
                h('p', { key: 'note', className: 'scope-note' }, p.budget.suggestion),
                ...p.budget.items.map((bi, i) => h('div', { className: 'suggestion-item', key: i },
                  h('div', { className: 'row' },
                    pill(bi.kind, 'warn'),
                    h('span', { className: 'mono' }, bi.current + ' / ' + bi.threshold)),
                  h('div', { className: 'text' }, bi.message))),
              ]);

        const noteCard = card(t('只读与阈值说明', 'Thresholds and scope'), null, [
          h('p', { key: 'note', className: 'scope-note' }, p.scope_note),
          h('p', { key: 'th', className: 'scope-note' },
            t('阈值：复发 ≥ ', 'Thresholds: recurrences ≥ ') + p.thresholds.recurrence_min + t(' 次；候选超过 ', ', candidates older than ') + p.thresholds.candidate_days + t(' 天；近似重复 Jaccard ≥ ', ' days, similarity ≥ ') +
            p.thresholds.near_duplicate_jaccard + t('；active 规则上限 ', ', active limit ') + p.thresholds.max_active_rules + t('；DSH 注入块告警 ', ', DSH block warning ') +
            p.thresholds.dsh_block_warn_bytes + t(' B（预算 ', ' B (budget ') + p.thresholds.dsh_block_budget_bytes + t(' B）；Antigravity 告警 ', ' B); Antigravity warning ') +
            (p.thresholds.antigravity_block_warn_bytes || 19200) + t(' B（预算 ', ' B (budget ') + (p.thresholds.antigravity_block_budget_bytes || 24000) + t(' B）。', ' B).')),
        ]);

        const legacyCard = card(t('Legacy 规则包', 'Legacy packs'), data.legacy.length + t(' 个', ' packs'),
          data.legacy.length === 0
            ? empty(t('没有导入 legacy 规则包。', 'No legacy packs imported.'))
            : data.legacy.map((lv) => h('details', { className: 'legacy', key: lv.id },
                h('summary', null, lv.id + ' · ' + scopeText(lv.scope, lv.project_path) + ' · ' + lv.source_path),
                h('div', { className: 'subrow' }, h('span', null, t('导入于 ', 'Imported ') + fmtTime(lv.imported_at) + ' · sha256 ' + lv.sha256.slice(0, 12))),
                h('div', { className: 'legacy-text' }, lv.text))));

        return h(React.Fragment, null,
          statGrid([
            [t('doctor 状态', 'Doctor status'), d.ok ? t('正常', 'OK') : t('有问题', 'Issues found'), d.ok ? t('未发现 error 级问题', 'No errors found') : t('存在 error 级问题', 'Errors found'), d.ok ? 'ok' : 'danger'],
            [t('错误', 'Errors'), d.counts.errors, 'doctor findings'],
            [t('警告', 'Warnings'), d.counts.warnings, 'doctor findings'],
            [t('规则 / 候选', 'Rules / candidates'), d.counts.active_rules + ' / ' + d.counts.candidates, d.counts.rules + t(' 条规则（含停用）· ', ' rules (including disabled) · ') + d.counts.legacy + ' legacy'],
            [t('事件', 'Events'), d.counts.events, t('events.jsonl 可解析行数', 'Valid events.jsonl lines')],
            [t('四桶建议', 'Suggestions'), p.high_recurrence.items.length + p.pending_candidates.items.length + p.near_duplicates.items.length + p.budget.items.length, t('只读，不自动修改', 'Suggestions only')],
          ]),
          healthSummary(d, p),
          docCard,
          targetBudgets(d.targets),
          targetCard,
          dupCard,
          budgetCard,
          noteCard,
          legacyCard);
      }

      function utf8Bytes(str) {
        const s = String(str || '');
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(s).length;
        let total = 0;
        for (let i = 0; i < s.length; i += 1) {
          const code = s.charCodeAt(i);
          if (code < 0x80) total += 1;
          else if (code < 0x800) total += 2;
          else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
            const next = s.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) { total += 4; i += 1; }
            else total += 3;
          } else total += 3;
        }
        return total;
      }

      function zonePoolBytes(dp, zone, excludeCard) {
        let total = 0;
        for (const entry of (Array.isArray(dp.entries) ? dp.entries : [])) {
          if (entry.state !== 'active' || entry.zone !== zone) continue;
          if (excludeCard && entry.card === excludeCard) continue;
          total += utf8Bytes(entry.text);
        }
        return total;
      }

      // Per-zone drafts live above the language-dependent view so language changes,
      // tab switches and refreshes do not discard edits or rebase them silently.
      // Keep the standalone DSH and inline Web/MCP algorithms in sync (test/ui-diff.test.mjs).
      function diffTokens(text) {
        return text.match(/[A-Za-z0-9_.-]+|\s+|./gu) || [];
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
      function VersionText({ entry, previous, preview }) {
        const active = entry.state === 'active';
        const [compare, setCompare] = React.useState(preview);
        const parts = React.useMemo(() => compare && previous && profileDiff(previous.text, entry.text), [compare, previous, entry]);
        const label = compare ? t('纯原文', 'Original text')
          : active ? t('查看相对上一版改动', 'Show changes from previous version') : t('对比视图', 'Compare');
        return h('div', null,
          !previous && !active && pill(t('首次记录', 'Initial version'), 'muted'),
          previous && (parts === null
            ? h('span', { className: 'card-note' }, t('差异过长，仅显示原文', 'Large change · Original text only'))
            : h('button', { type: 'button', className: 'btn-link dp-compare', onClick: () => setCompare(!compare) }, label)),
          parts && compare
            ? h('p', { className: 'dp-text' }, parts.map(([kind, value], key) => {
                if (kind === 'add') return h('ins', { key, className: 'dp-diff-add' }, value);
                if (kind === 'del') return h('del', { key, className: 'dp-diff-del' }, value);
                return h('span', { key, className: 'dp-diff-eq' }, value);
              }))
            : h('p', { className: 'dp-text' }, entry.text));
      }

      function profileTopic(topic, props) {
        const dp = props.data.dynamic_profile;
        const key = topic.card;
        const title = t(topic.zh, topic.en);
        const revs = dp.revisions[key] || { user: 0, ai: 0 };
        const entries = dp.entries.filter(item => item.card === key);
        const previous = predecessors(entries);
        const userActive = entries.find(item => item.zone === 'user' && item.state === 'active');
        const aiActive = entries.find(item => item.zone === 'ai' && item.state === 'active');
        const history = entries.filter(item => item.state === 'history').reverse();
        const canWrite = !!props.updateProfile && ['ready', 'uninitialized'].includes(dp.status);
        const zoneMax = dp.budget?.zoneMaxBytes || 600;
        const poolMax = {
          user: dp.budget?.userPoolMaxBytes || 1800,
          ai: dp.budget?.aiPoolMaxBytes || 1800,
        };
        const zoneLabels = {
          user: t('我的说明', 'My notes'),
          ai: t('AI 自动画像', 'AI auto-profile'),
        };
        const reasons = {
          'user-updated': t('已更新', 'Updated'),
          'user-cleared': t('用户已清空', 'Cleared'),
          'ai-updated': t('AI 已更新', 'Updated by AI'),
          'user-edited': t('用户已改写', 'Edited by user'),
        };
        const button = (id, label, onClick, disabled = false, primary = false) =>
          h('button', { id: 'dp-' + id, type: 'button', className: primary ? 'btn dp-save' : 'btn',
            disabled: props.profileBusy || disabled, onClick }, label);
        const text = (entry, preview = false) => h(VersionText, { key: entry.id, entry, preview, previous: previous.get(entry) });
        const submit = (action, zone, fields) => props.updateProfile({
          action, card: key, baseRevision: revs[zone], explicitConfirmation: true, ...fields,
        });

        function renderZone(zone, activeEntry) {
          const draftKey = key + ':' + zone;
          const draft = props.drafts[draftKey];
          const setDraft = value => props.setDraft(draftKey, key, value);
          const begin = (value, extra) => setDraft({ text: value, baseRevision: revs[zone], ...extra });
          let editor = null;
          if (draft) {
            const normalized = draft.text.replace(/\r\n?/g, '\n').trim();
            const bytes = utf8Bytes(normalized);
            const hasControl = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u.test(normalized);
            const otherBytes = zonePoolBytes(dp, zone, key);
            const overZone = bytes > zoneMax;
            const overPool = otherBytes + bytes > poolMax[zone];
            const invalid = !bytes || overZone || overPool || hasControl;
            const stale = draft.baseRevision !== revs[zone];
            const save = () => {
              if (invalid || stale || !canWrite) return;
              const action = zone === 'user' ? 'user-save' : 'ai-save';
              return submit(action, zone, draft.restoreId
                ? { text: normalized, restoreId: draft.restoreId } : { text: normalized });
            };
            editor = h('div', null,
              h('label', { className: 'subrow', htmlFor: 'dp-text-' + zone + '-' + key },
                draft.restoreId ? t('历史版本草稿', 'Restored draft') : t('编辑草稿', 'Edit draft')),
              h('textarea', {
                id: 'dp-text-' + zone + '-' + key, className: 'dp-editor', rows: 4, value: draft.text, autoFocus: true,
                'aria-label': title + ' — ' + zoneLabels[zone], 'aria-invalid': invalid, 'aria-describedby': 'dp-count-' + zone + '-' + key,
                spellCheck: false, autoComplete: 'off', disabled: props.profileBusy,
                onChange: event => setDraft({ ...draft, text: event.target.value }),
              }),
              h('div', { className: 'toolbar' },
                canWrite && button('save-' + zone + '-' + key, t('保存', 'Save'), save, !!stale || invalid, true),
                button('cancel-' + zone + '-' + key, t('取消', 'Cancel'), () => setDraft(null)),
                h('span', { id: 'dp-count-' + zone + '-' + key, className: 'dp-count' + (invalid && bytes ? ' invalid' : '') },
                  t('已用 ' + bytes + ' / ' + zoneMax + ' B（约 ≤200 汉字）',
                    'Used ' + bytes + ' / ' + zoneMax + ' B (~600 EN / 200 CJK chars)'))),
              overZone && h('div', { className: 'subrow', role: 'status' },
                t('已超过单区 600 B 上限，请精简后再保存（不会自动截断）。', 'Exceeds the 600 B zone limit. Shorten before saving (no auto-truncation).')),
              !overZone && overPool && h('div', { className: 'subrow', role: 'status' },
                t('已超过「' + zoneLabels[zone] + '」总池 ' + poolMax[zone] + ' B 上限，请先精简本区内容（不会自动截断）。',
                  'Exceeds the ' + zoneLabels[zone] + ' pool limit of ' + poolMax[zone] + ' B. Shorten before saving (no auto-truncation).')),
              !overZone && !overPool && hasControl && h('div', { className: 'subrow', role: 'status' },
                t('请去除无效字符。', 'Remove invalid characters.')),
              stale && h('div', { className: 'error-box', role: 'alert' },
                t('此区已变化。请复制需要保留的草稿，取消后重新核对。',
                  'This zone changed. Copy any draft you need, then cancel and review again.')));
          }

          return h('div', { className: 'dp-zone', id: 'dp-zone-' + zone + '-' + key },
            h('div', { className: 'dp-zone-head' },
              h('span', { className: 'dp-zone-title' }, zoneLabels[zone]),
              h('span', { className: 'dp-zone-meta' },
                zone === 'user'
                  ? pill(t('AI 永不覆盖', 'Never overwritten by AI'), 'accent')
                  : activeEntry
                    ? (activeEntry.actor === 'ai'
                      ? pill(t('AI 已更新', 'Updated by AI'), 'warn')
                      : pill(t('用户已改写', 'Edited by user'), 'ok'))
                    : pill(t('免审核更新', 'Auto-updated'), 'muted'),
                activeEntry ? pill(utf8Bytes(activeEntry.text) + ' / ' + zoneMax + ' B', 'muted') : null)),
            activeEntry ? text(activeEntry) : empty(t('尚未填写', 'No entry yet')),
            zone === 'ai' && activeEntry && activeEntry.actor === 'ai' && activeEntry.basis &&
              h('div', { className: 'subrow', ref: node => {
                const value = t('依据 · ', 'Basis · ') + activeEntry.basis;
                if (node && node.textContent !== value) node.textContent = value;
              } }),
            zone === 'ai' && h('p', { className: 'scope-note' },
              t('编辑或清空后 AI 仍可免审核更新，旧版保留在历史记录中；需永久锁定请写入「我的说明」。',
                'AI may still auto-update after edits or clearing; old versions stay in History. Use My notes to lock permanently.')),
            canWrite && !draft && h('div', { className: 'toolbar' },
              button('edit-' + zone + '-' + key, activeEntry ? t('编辑', 'Edit') : t('填写', 'Write'),
                () => begin(activeEntry?.text || ''), false, true),
              activeEntry && button('clear-' + zone + '-' + key, t('清空', 'Clear'),
                () => submit(zone === 'user' ? 'user-clear' : 'ai-clear', zone, { id: activeEntry.id }))),
            editor);
        }

        return h('section', { key, className: 'dp-topic', 'aria-labelledby': 'dp-title-' + key },
          h('div', { className: 'card-head' },
            h('h3', { className: 'card-title', id: 'dp-title-' + key }, title),
            (userActive || aiActive) ? pill(t('已记录', 'Active'), 'ok') : pill(t('选填', 'Optional'))),
          h('p', { className: 'scope-note' }, t(topic.descriptionZh, topic.descriptionEn)),
          renderZone('user', userActive),
          renderZone('ai', aiActive),
          props.profileError?.card === key && h('div', { className: 'error-box', role: 'alert' },
            props.profileError.status === 409
              ? t('当前版本已变化，请刷新并重新核对。', 'This version changed. Refresh and review again.')
              : t('未能确认保存。请检查内容，刷新后核对。', 'Save unconfirmed. Check the text and refresh to review.'),
            props.profileError.status ? ' (HTTP ' + props.profileError.status + ')' : null),
          history.length > 0 && h('details', { className: 'dp-history' },
            h('summary', null, t('历史记录', 'History') + ' (' + history.length + ')'),
            history.map((item, index) => h('div', { key: item.id, className: 'dp-history' },
              h('div', { className: 'subrow' },
                pill(zoneLabels[item.zone] || item.zone, item.zone === 'user' ? 'accent' : 'muted'),
                item.actor === 'ai' ? 'AI' : t('用户', 'User'),
                pill(reasons[item.archiveReason] || item.archiveReason || ''),
                fmtTime(item.archivedAt || item.createdAt) + ' UTC'),
              text(item, index < historyPreviewCount),
              item.basis && h('div', { className: 'subrow', ref: node => {
                const value = t('依据 · ', 'Basis · ') + item.basis;
                if (node && node.textContent !== value) node.textContent = value;
              } }),
              canWrite && !props.drafts[key + ':' + item.zone] &&
                button('restore-' + item.id, t('回退到草稿', 'Restore as draft'),
                  () => props.setDraft(key + ':' + item.zone, key, {
                    text: item.text, baseRevision: revs[item.zone], restoreId: item.id,
                  }))))));
      }

      function ProfileView(props) {
        const data = props.data;
        const dp = data.dynamic_profile;
        const available = dp?.catalog?.cards && dp.revisions;
        const isLegacy = dp?.status === 'legacy' || (!!dp && (dp.version === 1 || dp.version === 2));
        const ready = !isLegacy && available && dp.version === 3 && ['ready', 'uninitialized'].includes(dp.status);
        const writable = ready && !!props.updateProfile;
        const budget = dp?.budget || {
          userPoolBytes: dp ? zonePoolBytes(dp, 'user') : 0,
          userPoolMaxBytes: 1800,
          aiPoolBytes: dp ? zonePoolBytes(dp, 'ai') : 0,
          aiPoolMaxBytes: 1800,
          totalActiveMaxBytes: 3600,
        };
        function budgetItem(zone, label, used, max) {
          return h('div', { className: 'dp-budget-item' },
            h('div', { className: 'dp-budget-row' },
              h('span', null, label),
              h('strong', { className: 'mono' }, used + ' / ' + max + ' B')),
            poolChart(dp, zone, label, max));
        }
        return card(t('动态用户画像', 'Dynamic user profile'),
          writable ? t('仅本地保存 · 不同步', 'Local only · No sync') : t('只读', 'Read-only'),
          h(React.Fragment, null,
            h('p', { className: 'scope-note' },
              t('每张卡分为「我的说明」（AI 永不覆盖）与「AI 自动画像」（单卡单段客观陈述句，免审核更新，用户随时可编辑、清空或回退）。两区配额独立，总硬顶 3,600 B。请勿填写性格判断、密钥、凭据或敏感原话。刚性指令请放入规则。',
                'Each card separates My notes (never overwritten by AI) from AI auto-profile (one objective statement updated without approval; editable, clearable and restorable anytime). Separate 1,800 B pools (3,600 B total cap). Omit personality labels, secrets, credentials and sensitive quotes. Keep binding instructions in Rules.')),
            isLegacy
              ? h('div', { className: 'error-box', role: 'alert' }, t(
                '检测到旧版画像（v1/v2），已保护原文件。请另行授权手动归档后再编辑。',
                'Legacy profile (v1/v2) protected. Authorize manual archiving separately before editing.'))
              : !ready && h('div', { className: 'error-box', role: 'alert' },
                t('画像不可用，已停止写入。', 'Profile unavailable. Editing is disabled.')),
            ready && h('div', { className: 'dp-budget' },
              budgetItem('user', t('我的说明', 'My notes'), budget.userPoolBytes, budget.userPoolMaxBytes),
              budgetItem('ai', t('AI 自动画像', 'AI auto-profile'), budget.aiPoolBytes, budget.aiPoolMaxBytes)),
            ready && h('div', { className: 'grid cols-2 dp-grid' },
              dp.catalog.cards.map(topic => profileTopic(topic, props)))),
          'dynamic-profile');
      }

      return { t, TABS, fmtTime, OverviewView, RulesView, GrowthView, HealthView, ProfileView };
    }

    function readLanguage() {
      try { return window.localStorage.getItem('tailor.language') === 'en' ? 'en' : 'zh'; }
      catch { return 'zh'; }
    }

    function TailorPanel() {
      const [language, setLanguage] = React.useState(readLanguage());
      const { t, TABS, fmtTime, OverviewView, RulesView, GrowthView, HealthView, ProfileView } =
        React.useMemo(() => createViews(language === 'en'), [language]);
      const [saving, setSaving] = React.useState(false);
      const [saveError, setSaveError] = React.useState(false);
      const [actionError, setActionError] = React.useState('');
      const [syncing, setSyncing] = React.useState(false);
      const [actionStatus, setActionStatus] = React.useState('');
      const [profileSaving, setProfileSaving] = React.useState(false);
      const [profileError, setProfileError] = React.useState(null);
      const [drafts, setDrafts] = React.useState({});
      function setDraft(draftKey, card, draft) {
        setDrafts(prev => ({ ...prev, [draftKey]: draft }));
        setProfileError(prev => prev?.card === card ? null : prev);
      }
      const writing = React.useRef(false);
      const profileWriting = React.useRef(false);
      function changeLanguage(event) {
        const next = event.target.value;
        setLanguage(next);
        try { window.localStorage.setItem('tailor.language', next); }
        catch { /* Storage may be disabled by the host. */ }
      }
      const [data, setData] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [error, setError] = React.useState(null);
      const [tab, setTab] = React.useState('overview');
      const [filters, setFilters] = React.useState({ q: '', scope: 'all', category: 'all', state: 'all' });
      const root = React.useRef(null);
      const loadSeq = React.useRef(0);
      const session = React.useRef('');

      const load = React.useCallback(() => {
        if (writing.current || profileWriting.current) return;
        const seq = ++loadSeq.current;
        setSaveError(false);
        setProfileError(null);
        setLoading(true);
        setError(null);
        fetch(STATE_URL, { cache: 'no-store', headers: { Accept: 'application/json' } })
          .then((response) => response.text().then((text) => {
            let payload = null;
            try { payload = JSON.parse(text); } catch (ignore) { payload = null; }
            if (!response.ok) {
              throw new Error(payload && payload.error ? payload.error + t('（HTTP ', ' (HTTP ') + response.status + t('）', ')') : 'HTTP ' + response.status);
            }
            if (!payload || typeof payload !== 'object') throw new Error('Tailor host returned invalid JSON.');
            if (loadSeq.current === seq) session.current = response.headers?.get('X-Tailor-Session') || '';
            return payload;
          }))
          .then((payload) => {
            if (loadSeq.current !== seq) return;
            setData(payload);
            setLoading(false);
          })
          .catch((err) => {
            if (loadSeq.current !== seq) return;
            setError(err && err.message ? err.message : String(err));
            setLoading(false);
          });
      }, []);

      React.useEffect(() => {
        load();
        return () => {
          loadSeq.current += 1;
        };
      }, [load]);

      async function toggleRule(rule) {
        if (writing.current || profileWriting.current || loading) return;
        writing.current = true;
        setSaving(true);
        setSaveError(false);
        const seq = ++loadSeq.current;
        try {
          const response = await fetch('/tailor-dsh/api/rule', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Tailor-Panel': 'rule', 'X-Tailor-Session': session.current },
            body: JSON.stringify({ id: rule.id, enabled: rule.state !== 'active', updated: rule.updated }),
          });
          if (!response.ok) {
            const reason = response.status === 403 ? (await response.json()).error : '';
            if (loadSeq.current === seq) setSaveError('HTTP ' + response.status + ' ' + reason);
            return;
          }
          const fresh = await response.json();
          if (loadSeq.current === seq) setData(fresh);
        } catch {
          if (loadSeq.current === seq) setSaveError(true);
        } finally {
          writing.current = false;
          if (loadSeq.current === seq) setSaving(false);
        }
      }

      async function updateProfile(payload) {
        if (writing.current || profileWriting.current || loading || !session.current) return;
        profileWriting.current = true;
        setProfileSaving(true);
        setProfileError(null);
        const seq = ++loadSeq.current;
        try {
          const response = await fetch('/tailor-dsh/api/profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Tailor-Panel': 'profile',
              'X-Tailor-Session': session.current,
            },
            body: JSON.stringify(payload),
          });
          if (!response.ok) {
            if (loadSeq.current === seq) setProfileError({ card: payload.card, status: response.status });
            return;
          }
          const fresh = await response.json();
          const nextSession = response.headers?.get('X-Tailor-Session');
          if (loadSeq.current === seq) {
            if (nextSession) session.current = nextSession;
            if (!fresh?.dynamic_profile) throw new Error('Invalid response');
            const zone = (payload.action === 'user-save' || payload.action === 'user-clear') ? 'user' : 'ai';
            setDraft(payload.card + ':' + zone, payload.card, null);
            setData(fresh);
          }
        } catch {
          if (loadSeq.current === seq) setProfileError({ card: payload.card });
        } finally {
          profileWriting.current = false;
          if (loadSeq.current === seq) setProfileSaving(false);
        }
      }

      async function resolveCandidate(payload) {
        if (writing.current || profileWriting.current || loading || !session.current) return;
        writing.current = true;
        setSaving(true);
        setSaveError(false);
        setActionError('');
        setActionStatus('');
        const seq = ++loadSeq.current;
        try {
          const response = await fetch('/tailor-dsh/api/candidate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Tailor-Panel': 'candidate',
              'X-Tailor-Session': session.current,
            },
            body: JSON.stringify(payload),
          });
          if (!response.ok) {
            if (loadSeq.current === seq) setActionError(t('无法完成候选操作，请刷新后核对。', 'Could not resolve candidate. Refresh and try again.') + ' (HTTP ' + response.status + ')');
            return;
          }
          const fresh = await response.json();
          const nextSession = response.headers?.get('X-Tailor-Session');
          if (loadSeq.current === seq) {
            if (nextSession) session.current = nextSession;
            setData(fresh);
            setActionStatus(payload.action === 'confirm'
              ? payload.id + t(' 已确认启用。', ' confirmed and enabled.')
              : payload.id + t(' 已驳回。', ' rejected.'));
          }
        } catch {
          if (loadSeq.current === seq) setActionError(t('无法完成候选操作，请刷新后核对。', 'Could not resolve candidate. Refresh and try again.'));
        } finally {
          writing.current = false;
          if (loadSeq.current === seq) setSaving(false);
        }
      }

      async function syncHosts() {
        if (writing.current || profileWriting.current || loading || !session.current) return;
        writing.current = true;
        setSyncing(true);
        setSaveError(false);
        setActionError('');
        setActionStatus('');
        const seq = ++loadSeq.current;
        try {
          const response = await fetch('/tailor-dsh/api/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Tailor-Panel': 'sync',
              'X-Tailor-Session': session.current,
            },
            body: JSON.stringify({ explicitConfirmation: true }),
          });
          if (!response.ok) {
            if (loadSeq.current === seq) setActionError(t('宿主同步失败，请刷新后核对健康检查页。', 'Host sync failed. Refresh and check the Health tab.') + ' (HTTP ' + response.status + ')');
            return;
          }
          const body = await response.json();
          const nextSession = response.headers?.get('X-Tailor-Session');
          if (loadSeq.current === seq) {
            if (nextSession) session.current = nextSession;
            if (body?.state) setData(body.state);
            const targets = body?.result?.targets || [];
            const summary = targets.map((item) => item.target + ': ' + (
              item.status === 'written' ? t('已写入', 'written') : item.status === 'unchanged' ? t('已是最新', 'up to date') : t('失败', 'failed')
            )).join(' · ');
            setActionStatus((body?.result?.ok ? t('宿主同步完成：', 'Host sync complete: ') : t('部分宿主同步失败：', 'Host sync completed with errors: ')) + summary);
          }
        } catch {
          if (loadSeq.current === seq) setActionError(t('宿主同步失败，请刷新后核对健康检查页。', 'Host sync failed. Refresh and check the Health tab.'));
        } finally {
          writing.current = false;
          if (loadSeq.current === seq) setSyncing(false);
        }
      }

      const goTab = React.useCallback((next) => {
        setTab(next);
        root.current.scrollTop = 0;
        const tabs = root.current.querySelectorAll('[role="tab"]');
        tabs[TABS.findIndex(([id]) => id === next)].focus({ preventScroll: true });
      }, []);

      let body;
      if (error) {
        body = h('div', null,
          h('div', { className: 'error-box', role: 'alert' },
            h('strong', null, t('读取失败：', 'Failed to load: ')),
            h('span', null, error)),
          h('div', { style: { marginTop: '10px' } },
            h('button', { type: 'button', className: 'btn', onClick: load }, t('重试', 'Retry'))));
      } else if (!data) {
        body = h('div', { className: 'loading' },
          h('span', { className: 'spinner' }),
          t('正在读取 Tailor 数据…', 'Loading Tailor data…'));
      } else if (tab === 'rules') {
        body = h(RulesView, {
          data,
          filters,
          toggleRule,
          resolveCandidate: session.current ? resolveCandidate : null,
          busy: saving || profileSaving || syncing || loading,
          onFilters: (patch) => setFilters((prev) => Object.assign({}, prev, patch)),
        });
      } else if (tab === 'growth') {
        body = h(GrowthView, { data });
      } else if (tab === 'health') {
        body = h(HealthView, { data });
      } else if (tab === 'profile') {
        body = h(ProfileView, { data, drafts, setDraft, updateProfile: session.current ? updateProfile : null,
          profileBusy: saving || profileSaving || syncing || loading, profileError });
      } else {
        body = h(OverviewView, {
          data,
          goTab,
          resolveCandidate: session.current ? resolveCandidate : null,
          busy: saving || profileSaving || syncing || loading,
          showRules: (state, category = 'all') => {
            setFilters({ q: '', scope: 'all', category, state });
            goTab('rules');
          },
        });
      }

      return h('div', { className: 'tailor-dsh-root', lang: language, ref: root },
        h('style', null, CSS),
        h('div', { className: 'app' },
          h('header', { className: 'topbar' },
            h('div', { className: 'brand' },
              h('div', { className: 'logo', 'aria-hidden': true }, h(TailorLogoMark)),
              h('div', null,
                h('div', { className: 'brand-name' }, 'Tailor'),
                h('div', { className: 'brand-sub' }, t('个人 AI 规则', 'Personal AI rules')))),
            h('div', { className: 'topbar-meta' },
              h('label', null, 'Language ',
                h('select', { className: 'btn', value: language, onChange: changeLanguage },
                  h('option', { value: 'zh' }, '简体中文'),
                  h('option', { value: 'en' }, 'English'))),
              data ? h('span', { className: 'chip' }, 'v' + data.version) : null,
              data ? h('span', { className: 'chip' }, t('数据生成 ', 'Generated ') + fmtTime(data.generated_at)) : null,
              session.current ? h('button', {
                id: 'tailor-sync-hosts',
                className: 'btn dp-save',
                type: 'button',
                onClick: syncHosts,
                disabled: loading || saving || profileSaving || syncing,
              }, syncing ? t('同步中…', 'Syncing…') : t('一键同步到宿主', 'Sync Hosts')) : null,
              h('button', { className: 'btn', type: 'button', onClick: load, disabled: loading || saving || profileSaving || syncing }, loading ? t('刷新中…', 'Refreshing…') : t('刷新数据', 'Refresh')))),
          data?.sync?.needsSync ? h('div', { className: 'sync-banner', role: 'status' },
            t('检测到未同步变更（目标：' + (data.sync.driftedTargets || []).join(', ') + '）。点击「一键同步到宿主」写入受管区块。',
              'Unsynced changes detected (targets: ' + (data.sync.driftedTargets || []).join(', ') + '). Click Sync Hosts to update managed blocks.')) : null,
          actionStatus ? h('div', { className: 'card-note', role: 'status', style: { marginBottom: '10px' } }, actionStatus) : null,
          h('nav', { className: 'tabs', 'aria-label': t('视图', 'Views'), role: 'tablist' },
            TABS.map((def, index) => h('button', {
              key: def[0],
              type: 'button',
              role: 'tab',
              'aria-selected': tab === def[0] ? 'true' : 'false',
              className: 'tab' + (tab === def[0] ? ' active' : ''),
              id: 'tailor-tab-' + def[0],
              tabIndex: tab === def[0] ? 0 : -1,
              'aria-controls': 'tailor-view',
              onClick: () => goTab(def[0]),
              onKeyDown: (event) => {
                const last = TABS.length - 1;
                let next;
                if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
                else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = last;
                else return;
                event.preventDefault();
                goTab(TABS[next][0]);
              },
            }, def[1]))),
          actionError ? h('div', { role: 'alert', className: 'error-box' }, actionError) : null,
          saveError ? h('div', { role: 'alert', className: 'error-box' },
            t('未确认规则状态，请刷新核对。', 'Rule status unconfirmed. Refresh to check.'),
            typeof saveError === 'string' ? ' (' + saveError + ', ' + window.location.origin + ')' : null) : null,
          h('main', { key: tab, id: 'tailor-view', className: 'view', role: 'tabpanel', 'aria-labelledby': 'tailor-tab-' + tab }, body),
          h('footer', { className: 'footer' },
            h('span', null, t('原生控制台 · 仅在显式操作后修改本地数据或同步受管区块。', 'Native console. Writes local data or syncs managed blocks only on explicit action.')),
            data ? h('span', { className: 'mono' }, data.home) : null)));
    }

    function TailorLogoMark() {
      return h('svg', { viewBox: '0 0 64 64', width: 38, height: 38, 'aria-hidden': true },
        h('defs', null,
          h('linearGradient', { id: 'tailor-dsh-bg', x1: '0', y1: '0', x2: '1', y2: '1' },
            h('stop', { offset: '0%', stopColor: '#107a64' }),
            h('stop', { offset: '100%', stopColor: '#093b31' }))),
        h('rect', { width: 64, height: 64, rx: 15, fill: 'url(#tailor-dsh-bg)' }),
        h('rect', { x: 0.75, y: 0.75, width: 62.5, height: 62.5, rx: 14.25, fill: 'none', stroke: 'rgba(255,255,255,0.18)', strokeWidth: 1.5 }),
        h('path', { d: 'M14 21 L19 16 L45 16 L50 21 L50 26 L36.5 26 L36.5 47 L27.5 47 L27.5 26 L14 26 Z', fill: '#f8fafc' }),
        h('path', { d: 'M19 42 L45 20', fill: 'none', stroke: '#34d399', strokeWidth: 2.6, strokeLinecap: 'round', strokeDasharray: '4.5 3.5' }),
        h('circle', { cx: 46, cy: 19, r: 3.4, fill: '#6ee7b7', stroke: '#093b31', strokeWidth: 1.5 }));
    }

    function TailorIcon(props) {
      const size = props && props.size ? props.size : 16;
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('path', { d: 'M3.2 5 L4.5 3.6 H11.5 L12.8 5 V6.2 H9.2 V12.6 H6.8 V6.2 H3.2 Z' }),
      h('path', { d: 'M3.5 11.4 L12.2 4.2', strokeDasharray: '2 1.6' }),
      h('circle', { cx: 12.6, cy: 3.8, r: 0.9, fill: 'currentColor', stroke: 'none' }));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'tailor',
        }, TailorPanel));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'tailor',
          order: 20,
          label: () => 'Tailor',
        }, TailorIcon));
      },
    };
  },
});
