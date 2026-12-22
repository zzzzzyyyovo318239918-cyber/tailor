window.__ModuleLoader__.load({
  id: 'dsh-tailor-panel',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const STATE_URL = '/tailor-dsh/api/state';
    const CATS = ['communication', 'workflow', 'tooling', 'output', 'boundary', 'project'];
    const CAT_LABELS = {
      communication: '沟通',
      workflow: '流程',
      tooling: '工具',
      output: '输出',
      boundary: '边界',
      project: '项目',
    };
    const ACTIVITY = [
      ['rules_added', '新增规则'],
      ['rules_confirmed', '确认规则'],
      ['rules_disabled', '停用规则'],
      ['rules_enabled', '启用规则'],
      ['rules_superseded', '取代旧规则'],
      ['candidates_created', '新建候选'],
      ['candidates_rejected', '拒绝候选'],
      ['conflicts_decided', '冲突裁决'],
      ['legacy_imported', '导入 legacy'],
      ['syncs_written', '同步写入'],
    ];
    const TABS = [
      ['overview', '总览'],
      ['rules', '规则'],
      ['growth', '成长'],
      ['health', '健康'],
      ['profile', '说明书'],
    ];

    const CSS = `
      .tailor-dsh-root { height: 100%; overflow-y: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
        font: 13.5px/1.55 -apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif; }
      .tailor-dsh-root *, .tailor-dsh-root *::before, .tailor-dsh-root *::after { box-sizing: border-box; }
      .tailor-dsh-root .app { max-width: 1180px; margin: 0 auto; padding: 18px 22px 28px; }
      .tailor-dsh-root .mono { font-family: ui-monospace, "Cascadia Mono", Consolas, "SFMono-Regular", monospace; font-size: 0.92em; }
      .tailor-dsh-root .topbar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; justify-content: space-between; margin-bottom: 14px; }
      .tailor-dsh-root .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
      .tailor-dsh-root .logo { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
        background: var(--dsw-alias-brand-primary); color: #fff; font-weight: 800; font-size: 18px; }
      .tailor-dsh-root .brand-name { font-size: 17px; font-weight: 700; letter-spacing: 0.2px; }
      .tailor-dsh-root .brand-sub { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .tailor-dsh-root .topbar-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .tailor-dsh-root .chip { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .tailor-dsh-root .btn { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
        border-radius: 8px; padding: 5px 11px; font: inherit; font-size: 12.5px; cursor: pointer; }
      .tailor-dsh-root .btn:hover { border-color: var(--dsw-alias-brand-primary); }
      .tailor-dsh-root .btn:disabled { opacity: 0.55; cursor: default; }
      .tailor-dsh-root .btn-link { border: none; background: none; color: var(--dsw-alias-brand-primary); padding: 0; cursor: pointer; font: inherit; font-size: 12.5px; }
      .tailor-dsh-root .btn-link:hover { text-decoration: underline; }
      .tailor-dsh-root .tabs { display: flex; gap: 4px; overflow-x: auto; padding: 4px; border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 11px; background: var(--dsw-alias-bg-layer-1); margin-bottom: 14px; }
      .tailor-dsh-root .tab { flex: 0 0 auto; border: none; background: none; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px;
        padding: 6px 13px; border-radius: 7px; cursor: pointer; white-space: nowrap; }
      .tailor-dsh-root .tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
      .tailor-dsh-root .tab.active { color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); font-weight: 650; }
      .tailor-dsh-root .btn:focus-visible, .tailor-dsh-root .tab:focus-visible, .tailor-dsh-root input:focus-visible,
      .tailor-dsh-root select:focus-visible, .tailor-dsh-root summary:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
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
      .tailor-dsh-root .pill { display: inline-flex; align-items: center; padding: 1.5px 8px; border-radius: 999px; font-size: 11.5px;
        background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); white-space: nowrap; line-height: 1.5; border: 1px solid var(--dsw-alias-border-l1); }
      .tailor-dsh-root .pill-ok { color: var(--dsw-alias-state-success-primary); }
      .tailor-dsh-root .pill-warn { color: var(--dsw-alias-state-warn-primary); }
      .tailor-dsh-root .pill-danger { color: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .pill-accent, .tailor-dsh-root .pill-cat { color: var(--dsw-alias-brand-primary); }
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
      .tailor-dsh-root .rule-list { display: flex; flex-direction: column; gap: 8px; }
      .tailor-dsh-root .rule-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px 12px; }
      .tailor-dsh-root .rule-top { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 5px; }
      .tailor-dsh-root .rule-id { font-weight: 650; color: var(--dsw-alias-label-secondary); margin-right: 2px; }
      .tailor-dsh-root .rule-text { margin: 0 0 6px; font-size: 13.5px; line-height: 1.55; overflow-wrap: anywhere; }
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
      .tailor-dsh-root .bar { height: 6px; border-radius: 4px; background: var(--dsw-alias-bg-layer-2); overflow: hidden; min-width: 70px; margin-top: 3px; }
      .tailor-dsh-root .bar > span { display: block; height: 100%; background: var(--dsw-alias-brand-primary); border-radius: 4px; }
      .tailor-dsh-root .bar > span.warn { background: var(--dsw-alias-state-warn-primary); }
      .tailor-dsh-root .bar > span.danger { background: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .subrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
      .tailor-dsh-root .top-recurring { display: flex; flex-direction: column; gap: 8px; }
      .tailor-dsh-root .recurring-item, .tailor-dsh-root .suggestion-item { border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; padding: 8px 10px; background: var(--dsw-alias-bg-layer-2); }
      .tailor-dsh-root .recurring-item .text, .tailor-dsh-root .suggestion-item .text { font-size: 13px; overflow-wrap: anywhere; margin: 3px 0; }
      .tailor-dsh-root .recurring-item .row, .tailor-dsh-root .suggestion-item .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .tailor-dsh-root .dup-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0; }
      .tailor-dsh-root .dup-side { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 7px 9px; background: var(--dsw-alias-bg-layer-1); font-size: 12.5px; overflow-wrap: anywhere; }
      .tailor-dsh-root .dup-side .who { color: var(--dsw-alias-label-secondary); font-size: 11px; display: block; margin-bottom: 2px; }
      .tailor-dsh-root .dup-head { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .tailor-dsh-root .activity-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
      .tailor-dsh-root .activity-cell { background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 7px 9px; }
      .tailor-dsh-root .activity-cell .num { font-size: 17px; font-weight: 700; }
      .tailor-dsh-root .activity-cell .lab { color: var(--dsw-alias-label-secondary); font-size: 11px; }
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
        border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; vertical-align: -1px; margin-right: 6px; animation: tailor-dsh-spin 0.8s linear infinite; }
      @keyframes tailor-dsh-spin { to { transform: rotate(360deg); } }
      @media (max-width: 1040px) {
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .tailor-dsh-root .activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      @media (max-width: 760px) {
        .tailor-dsh-root .app { padding: 12px 12px 20px; }
        .tailor-dsh-root .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .tailor-dsh-root .cols-2 { grid-template-columns: 1fr; }
        .tailor-dsh-root .dup-grid { grid-template-columns: 1fr; }
        .tailor-dsh-root .activity-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .tailor-dsh-root .app { container-type: inline-size; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .tailor-dsh-root .summary { display: grid; grid-template-columns: 1.12fr 1fr 1fr; gap: 12px; margin-bottom: 14px; }
      .tailor-dsh-root .metrics { display: grid; grid-template-columns: 1fr 1fr; align-items: center; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .tailor-dsh-root .metrics .stat { border: none; background: transparent; box-shadow: none; padding: 12px; }
      .tailor-dsh-root .metrics .stat + .stat { border-left: 1px solid var(--dsw-alias-border-l1); border-radius: 0; }
      .tailor-dsh-root .jump { display: grid; text-align: left; cursor: pointer; border: 0; background: transparent; font: inherit; color: inherit; border-radius: 12px; padding: 14px; height: 100%; align-content: center; }
      .tailor-dsh-root .jump:first-child { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); }
      .tailor-dsh-root .jump:first-child .stat-label { color: inherit; font-weight: 650; }
      .tailor-dsh-root .jump:hover { box-shadow: inset 0 0 0 1px var(--dsw-alias-brand-primary); }
      .tailor-dsh-root .jump:focus-visible, .tailor-dsh-root .btn-link:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .tailor-dsh-root .metrics .stat-value { font-size: 26px; margin: 3px 0; }
      .tailor-dsh-root .metrics .stat-sub, .tailor-dsh-root .metrics .stat-label { font-size: 12px; }
      .tailor-dsh-root .pulse { grid-template-columns: auto 1fr; gap: 14px; padding: 12px 16px; }
      .tailor-dsh-root .rate-ring { display: grid; place-items: center; width: 76px; height: 76px; border-radius: 50%; color: var(--dsw-alias-brand-primary); background: conic-gradient(currentColor var(--rate), var(--dsw-alias-border-l1) 0); }
      .tailor-dsh-root .rate-ring strong { display: grid; place-items: center; width: 62px; height: 62px; background: var(--dsw-alias-bg-layer-1); border-radius: 50%; font-size: 14px; }
      .tailor-dsh-root .rate-ring.warn { color: var(--dsw-alias-state-warn-primary); }
      .tailor-dsh-root .rate-ring.danger { color: var(--dsw-alias-state-error-primary); }
      .tailor-dsh-root .comparison { display: grid; grid-template-columns: auto minmax(20px, 1fr) auto; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
      .tailor-dsh-root .comparison .bar { min-width: 0; height: 8px; margin: 0; }
      .tailor-dsh-root .comparison + .comparison { color: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .comparison + .comparison .bar > span { background: var(--dsw-alias-label-secondary); }
      .tailor-dsh-root .cols-2 > .card { margin-bottom: 0; }
      .tailor-dsh-root .cols-2 .btn-link { margin-top: 10px; min-height: 32px; font-weight: 600; }
      .tailor-dsh-root .cols-2 .kv { margin: 8px 0; grid-template-columns: minmax(80px, 26%) 1fr; row-gap: 9px; }
      .tailor-dsh-root .activity-cell .bar { min-width: 0; height: 4px; margin-top: 8px; }
      .tailor-dsh-root .rule-card.is-disabled { background: var(--dsw-alias-bg-layer-2); }
      .tailor-dsh-root .rule-top .pill { white-space: normal; max-width: 100%; }
      .tailor-dsh-root .btn, .tailor-dsh-root .tab, .tailor-dsh-root .toolbar select, .tailor-dsh-root .toolbar input { min-height: 36px; }
      .tailor-dsh-root .tab.active { box-shadow: inset 0 -2px var(--dsw-alias-brand-primary); }
      @container (max-width: 940px) {
        .tailor-dsh-root .summary { grid-template-columns: 1fr 1fr; }
        .tailor-dsh-root .shortcuts { grid-column: 1 / -1; }
        .tailor-dsh-root .stats-grid, .tailor-dsh-root .activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      @container (max-width: 700px) {
        .tailor-dsh-root .cols-2, .tailor-dsh-root .dup-grid { grid-template-columns: 1fr; }
        .tailor-dsh-root .tab { padding: 6px 8px; flex: 1; }
        .tailor-dsh-root .tabs { gap: 2px; }
        .tailor-dsh-root .stats-grid, .tailor-dsh-root .activity-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
        .tailor-dsh-root .bar > span { transform-origin: left; animation: tailor-dsh-fill 250ms ease-out; }
      }
      @media (prefers-reduced-motion: reduce) {
        .tailor-dsh-root .spinner { animation: none; }
      }
      @keyframes tailor-dsh-enter { from { opacity: .65; transform: translateY(3px); } }
      @keyframes tailor-dsh-fill { from { transform: scaleX(0); } }
    `;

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
      if (scope === 'project') return '项目 · ' + (projectPath || '?');
      return '全局';
    }
    function pill(text, kind) {
      return h('span', { className: 'pill pill-' + (kind || 'muted') }, text);
    }
    function statePill(s) {
      if (s === 'active') return pill('生效', 'ok');
      if (s === 'disabled') return pill('已停用', 'muted');
      if (s === 'candidate') return pill('候选', 'warn');
      if (s === 'missing') return pill('规则缺失', 'danger');
      return pill(String(s), 'muted');
    }
    function statusPill(status) {
      if (status === 'ok') return pill('正常', 'ok');
      if (status === 'missing') return pill('缺失', 'warn');
      if (status === 'drift') return pill('漂移', 'warn');
      if (status === 'unpaired') return pill('区块未配对', 'danger');
      return pill(status, 'danger');
    }
    function sourceText(src) {
      if (!src) return '';
      const parts = [];
      parts.push((src.kind === 'correction' ? '纠正' : '手工') + ' / ' + (src.agent || 'manual'));
      if (src.quote) parts.push('原话：「' + src.quote + '」');
      if (src.at) parts.push(fmtTime(src.at));
      if (src.project) parts.push('项目 ' + src.project);
      return parts.join(' · ');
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
    function statGrid(items) {
      return h('div', { className: 'grid stats-grid' },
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

    function candidateCard(c, key) {
      return h('div', { className: 'recurring-item', key },
        h('div', { className: 'row' },
          h('span', { className: 'mono' }, c.id),
          statePill(c.state),
          pill(catName(c.category), 'cat'),
          pill(scopeText(c.scope, c.project_path), 'scope'),
          c.conflicts.length > 0 ? pill('冲突 ' + c.conflicts.join(', '), 'danger') : null),
        h('div', { className: 'text' }, c.text),
        h('div', { className: 'subrow' },
          h('span', null, '记录于 ' + fmtTime(c.created) + ' · 更新于 ' + fmtTime(c.updated))),
        c.source && c.source.quote
          ? h('div', { className: 'subrow' }, h('span', null, '原话：「' + c.source.quote + '」'))
          : null);
    }
    function ruleCard(r, key) {
      return h('article', { className: 'rule-card' + (r.state === 'disabled' ? ' is-disabled' : ''), key },
        h('div', { className: 'rule-top' },
          h('span', { className: 'mono rule-id' }, r.id),
          statePill(r.state),
          pill(catName(r.category) + ' · ' + r.category, 'cat'),
          pill(scopeText(r.scope, r.project_path), 'scope')),
        h('p', { className: 'rule-text' }, r.text),
        h('div', { className: 'rule-meta' },
          h('span', null, sourceText(r.source)),
          r.tags && r.tags.length > 0 ? h('span', null, '标签 ' + r.tags.join(', ')) : null,
          r.superseded_by ? h('span', null, '被 ' + r.superseded_by + ' 取代') : null));
    }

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
          shortcut('active', '生效规则', data.counts.active_rules, '全局 ' + r.scopes.global_active + ' · 项目 ' + r.scopes.project_active),
          shortcut('disabled', '已停用', data.counts.disabled_rules, '不参与同步')),
        h('div', { className: 'metrics pulse' },
          h('div', { className: 'rate-ring ' + rateTone, style: { '--rate': (g.recurrence_rate || 0) * 100 + '%' } },
            h('strong', null, fmtPct(g.recurrence_rate))),
          h('div', null,
            h('strong', null, '近 ' + r.days + ' 天复发率'),
            h('div', { className: 'stat-sub' }, g.corrections_total ? g.corrections_total + ' 次纠正 · ' + g.recurrences + ' 次复发' : '尚无纠正记录'),
            h('div', { className: 'stat-sub' }, g.previous_window.corrections_total ? '上期 ' + fmtPct(g.previous_window.recurrence_rate) : '上期无基线'))),
        h('div', { className: 'metrics totals' },
          stat('待定候选', data.counts.candidates, '确认前不同步', data.counts.candidates ? 'warn' : ''),
          stat('事件总数', r.totals.events_total, '损坏行 ' + r.totals.invalid_events, r.totals.invalid_events ? 'danger' : '')));

      function comparison(label, period) {
        const detail = period.corrections_total
          ? period.recurrences + ' / ' + period.corrections_total + ' · ' + fmtPct(period.recurrence_rate)
          : '无记录';
        return h('div', { key: label, className: 'comparison' }, h('span', null, label),
          h('div', { className: 'bar' }, h('span', { style: { width: (period.recurrence_rate || 0) * 100 + '%' } })),
          h('strong', null, detail));
      }
      const growthCard = card('成长快照', '最近 ' + r.days + ' 天', [
        h('div', { key: 'window', className: 'card-note' }, fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end)),
        h('h3', { key: 'label', className: 'subhead' }, '复发次数 / 纠正次数'),
        comparison('本期', g), comparison('上期', g.previous_window),
        g.top_recurring.length > 0
          ? h('div', { key: 'top' },
              h('h3', { className: 'subhead' }, '复发最多的规则'),
              h('div', { className: 'top-recurring' },
                g.top_recurring.slice(0, 3).map((item, i) => h('div', { className: 'recurring-item', key: item.rule_id + ':' + i },
                  h('div', { className: 'row' },
                    h('span', { className: 'mono' }, item.rule_id),
                    statePill(item.state),
                    pill('× ' + item.count, 'accent')),
                  h('div', { className: 'text' }, item.text)))))
          : empty('当前窗口还没有复发记录。', 'empty'),
        h('div', { key: 'foot', className: 'subrow' }, linkButton('查看成长与周报 →', () => goTab('growth'))),
      ]);

      const healthCard = card('健康摘要', '检查与建议', [
        h('div', { key: 'ok', className: 'subrow' },
          pill(d.ok ? '检查通过' : '需要检查', d.ok ? 'ok' : 'danger'),
          pill('错误 ' + d.counts.errors, d.counts.errors > 0 ? 'danger' : 'muted'),
          pill('警告 ' + d.counts.warnings, d.counts.warnings > 0 ? 'warn' : 'muted')),
        h('h3', { key: 'h', className: 'subhead' }, '规则维护建议'),
        h('dl', { key: 'kv', className: 'kv' },
          h('dt', null, '高复发规则'), h('dd', null, p.high_recurrence.items.length + ' 条（窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次）'),
          h('dt', null, '候选积压'), h('dd', null, p.pending_candidates.items.length + ' 条（超过 ' + p.thresholds.candidate_days + ' 天未处理）'),
          h('dt', null, '近似重复'), h('dd', null, p.near_duplicates.items.length + ' 对（Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard + '）'),
          h('dt', null, '预算提醒'), h('dd', null, p.budget.items.length + ' 条（active > ' + p.thresholds.max_active_rules + ' 或注入块 ≥ ' + p.thresholds.dsh_block_warn_bytes + ' bytes）')),
        h('div', { key: 'foot', className: 'subrow' }, linkButton('查看健康检查 →', () => goTab('health'))),
      ]);

      const syncRows = r.sync_targets.map((t) => [
        h('span', { className: 'mono' }, t.target),
        scopeText(t.scope, t.project_path),
        h('span', { className: 'mono' }, t.path),
        fmtTime(t.last_written_at),
        t.last_rules_count + ' / ' + t.last_legacy_count,
        String(t.writes_in_window),
      ]);
      const syncCard = card('同步目标', '来自最近 sync 事件',
        r.sync_targets.length === 0
          ? empty('还没有 sync 记录。运行 tailor sync --target dsh 后，这里会显示目标文件、规则数与窗口内写入次数。')
          : table(['目标', '范围', '路径', '最近写入', '规则 / legacy', '窗口内写入'], syncRows));

      const pendingCard = card('待定候选', data.candidates.length + ' 条待确认',
        data.candidates.length === 0
          ? empty('没有待定候选。')
          : data.candidates.map((c, i) => candidateCard(c, c.id + ':' + i)));

      return h(React.Fragment, null,
        summary,
        h('div', { className: 'grid cols-2' }, growthCard, healthCard),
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
            placeholder: '搜索规则 / ID / 分类 / 原话…',
            'aria-label': '搜索规则',
            onChange: (e) => onFilters({ q: e.target.value }),
          }),
          h('select', { value: filters.scope, 'aria-label': '按范围筛选', onChange: (e) => onFilters({ scope: e.target.value }) },
            option('全部范围', 'all'), option('全局', 'global'), option('项目', 'project')),
          h('select', { value: filters.category, 'aria-label': '按分类筛选', onChange: (e) => onFilters({ category: e.target.value }) },
            option('全部分类', 'all'),
            CATS.map((cat) => h('option', { key: cat, value: cat }, catName(cat) + ' ' + cat))),
          h('select', { value: filters.state, 'aria-label': '按状态筛选', onChange: (e) => onFilters({ state: e.target.value }) },
            option('全部状态', 'all'), option('生效', 'active'), option('已停用', 'disabled')),
          h('button', { className: 'btn', type: 'button', onClick: () => {
            onFilters({ q: '', scope: 'all', category: 'all', state: 'all' });
            search.current.focus();
          } }, '清除筛选')),
        h('div', { className: 'list-count', role: 'status' }, '显示 ' + filtered.length + ' / ' + data.rules.length + ' 条规则'),
        filtered.length === 0
          ? empty(data.rules.length ? '没有匹配的规则。可清除筛选后重试。' : '规则库为空，确认规则后会显示在这里。')
          : h('div', { className: 'rule-list' }, filtered.map((r, i) => ruleCard(r, r.id + ':' + i))));
    }

    function GrowthView(props) {
      const data = props.data;
      const r = data.report;
      const g = r.growth;
      const p = data.prune;

      const topCard = card('复发最多的规则（Top Recurring Rules）', '规则之后被停用仍会显示并标注状态',
        g.top_recurring.length === 0
          ? empty('当前窗口还没有复发记录。')
          : g.top_recurring.map((item, i) => h('div', { className: 'recurring-item', key: item.rule_id + ':' + i },
              h('div', { className: 'row' },
                h('span', { className: 'mono' }, item.rule_id),
                statePill(item.state),
                pill('× ' + item.count, 'accent'),
                item.category ? pill(catName(item.category), 'cat') : null,
                item.scope ? pill(scopeText(item.scope, item.project_path), 'scope') : null),
              h('div', { className: 'text' }, item.text))));

      const peak = Math.max(1, ...ACTIVITY.map(([key]) => r.activity[key] || 0));
      const actCard = card('窗口内活动', '最近 ' + r.days + ' 天',
        h('div', { className: 'activity-grid' },
          ACTIVITY.map((def, i) => h('div', { className: 'activity-cell', key: i },
            h('div', { className: 'num' }, String(r.activity[def[0]] || 0)),
            h('div', { className: 'lab' }, def[1]),
            h('div', { className: 'bar' }, h('span', { style: { width: (r.activity[def[0]] || 0) / peak * 100 + '%' } }))))));

      const highCard = card('高复发规则（只读建议）', '窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次',
        p.high_recurrence.items.length === 0
          ? empty('没有达到阈值的高复发规则。')
          : [
              h('p', { key: 'note', className: 'scope-note' }, p.high_recurrence.suggestion),
              ...p.high_recurrence.items.map((hi, i) => h('div', { className: 'suggestion-item', key: hi.rule_id + ':' + i },
                h('div', { className: 'row' },
                  h('span', { className: 'mono' }, hi.rule_id),
                  pill('× ' + hi.count, 'warn'),
                  pill(catName(hi.category), 'cat'),
                  pill(scopeText(hi.scope, hi.project_path), 'scope')),
                h('div', { className: 'text' }, hi.text),
                h('div', { className: 'subrow' }, '最近原话：「' + hi.latest_quote + '」 · ' + fmtTime(hi.latest_at)))),
            ]);

      const staleCard = card('候选积压（只读建议）', '超过 ' + p.thresholds.candidate_days + ' 天未处理',
        p.pending_candidates.items.length === 0
          ? empty('没有超过 ' + p.thresholds.candidate_days + ' 天未处理的候选。')
          : [
              h('p', { key: 'note', className: 'scope-note' }, p.pending_candidates.suggestion),
              ...p.pending_candidates.items.map((pc, i) => h('div', { className: 'suggestion-item', key: pc.id + ':' + i },
                h('div', { className: 'row' },
                  h('span', { className: 'mono' }, pc.id),
                  pill('等待 ' + pc.waiting_days + ' 天', 'warn'),
                  pill(catName(pc.category), 'cat'),
                  pill(scopeText(pc.scope, pc.project_path), 'scope')),
                h('div', { className: 'text' }, pc.text),
                h('div', { className: 'subrow' }, '创建于 ' + fmtTime(pc.created) + ' · 更新于 ' + fmtTime(pc.updated)))),
            ]);

      return h(React.Fragment, null,
        statGrid([
          ['窗口内纠正', g.corrections_total, '最近 ' + r.days + ' 天'],
          ['复发', g.recurrences, '命中 active 规则的纠正'],
          ['复发率', fmtPct(g.recurrence_rate), '复发的纠正 / 全部纠正'],
          ['上一窗口复发率', fmtPct(g.previous_window.recurrence_rate), g.previous_window.corrections_total === 0 ? '无基线' : g.previous_window.corrections_total + ' 次纠正'],
          ['Top 复发规则', g.top_recurring.length, '最多展示 10 条'],
          ['四桶建议', g.prune.high_recurrence + g.prune.pending_candidates + g.prune.near_duplicates + g.prune.budget,
            '高复发 ' + g.prune.high_recurrence + ' · 候选 ' + g.prune.pending_candidates + ' · 重复 ' + g.prune.near_duplicates + ' · 预算 ' + g.prune.budget],
        ]),
        card('口径说明', null, [
          h('p', { key: 'note', className: 'scope-note' }, g.scope_note),
          h('p', { key: 'range', className: 'scope-note' }, '统计窗口：' + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end) + ' · 事件类型：correction.observed'),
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

      const docCard = card('Doctor 检查结果', '只读检查，不修复',
        d.findings.length === 0
          ? empty('没有发现问题。')
          : d.findings.map((f, i) => {
              const where = [];
              if (f.path) where.push(f.path);
              if (f.id) where.push(f.id);
              return h('div', { className: 'finding', key: f.code + ':' + i },
                pill(f.severity === 'error' ? '错误' : '警告', f.severity === 'error' ? 'danger' : 'warn'),
                h('span', { className: 'mono' }, f.code),
                h('span', { className: 'msg' }, f.message),
                where.length > 0 ? h('span', { className: 'where' }, where.join(' · ')) : null);
            }));

      const targetRows = d.targets.map((tg) => {
        const pct = tg.budget_bytes > 0 ? Math.min(100, Math.round((tg.block_bytes / tg.budget_bytes) * 100)) : 0;
        const fillClass = pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : '';
        return [
          h('span', { className: 'mono' }, tg.target),
          scopeText(tg.scope, tg.project_path),
          h('span', { className: 'mono' }, tg.path),
          statusPill(tg.status),
          h('div', null,
            h('span', null, tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes（' + pct + '%）'),
            h('div', { className: 'bar' }, h('span', { className: fillClass, style: { width: pct + '%' } }))),
        ];
      });
      const targetCard = card('同步目标检查', d.targets.length + ' 个目标',
        d.targets.length === 0
          ? empty('没有需要检查的同步目标。')
          : table(['目标', '范围', '路径', '状态', '注入块 / 预算'], targetRows));

      const dupCard = card('近似重复规则（只读）', p.near_duplicates.items.length + ' 对 · Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard,
        p.near_duplicates.items.length === 0
          ? empty('没有近似重复的 active 规则。')
          : [
              h('p', { key: 'note', className: 'scope-note' }, p.near_duplicates.suggestion),
              ...p.near_duplicates.items.map((dup, i) => h('div', { className: 'suggestion-item', key: i },
                h('div', { className: 'dup-head' },
                  pill('相似度 ' + Math.round(dup.similarity * 100) + '%', 'warn'),
                  dup.exact ? pill('归一化后相同', 'danger') : null,
                  pill(catName(dup.category), 'cat'),
                  pill(scopeText(dup.scope, dup.project_path), 'scope')),
                h('div', { className: 'dup-grid' },
                  h('div', { className: 'dup-side' },
                    h('span', { className: 'who mono' }, dup.left.id), dup.left.text),
                  h('div', { className: 'dup-side' },
                    h('span', { className: 'who mono' }, dup.right.id), dup.right.text)))),
            ]);

      const budgetCard = card('预算提醒（只读）', 'active > ' + p.thresholds.max_active_rules + ' 或 DSH 注入块 ≥ ' + p.thresholds.dsh_block_warn_bytes + ' bytes',
        p.budget.items.length === 0
          ? empty('规则数量与注入块大小均在预算内。')
          : [
              h('p', { key: 'note', className: 'scope-note' }, p.budget.suggestion),
              ...p.budget.items.map((bi, i) => h('div', { className: 'suggestion-item', key: i },
                h('div', { className: 'row' },
                  pill(bi.kind, 'warn'),
                  h('span', { className: 'mono' }, bi.current + ' / ' + bi.threshold)),
                h('div', { className: 'text' }, bi.message))),
            ]);

      const noteCard = card('只读与阈值说明', null, [
        h('p', { key: 'note', className: 'scope-note' }, p.scope_note),
        h('p', { key: 'th', className: 'scope-note' },
          '阈值：复发 ≥ ' + p.thresholds.recurrence_min + ' 次；候选超过 ' + p.thresholds.candidate_days + ' 天；近似重复 Jaccard ≥ ' +
          p.thresholds.near_duplicate_jaccard + '；active 规则上限 ' + p.thresholds.max_active_rules + '；DSH 注入块告警 ' +
          p.thresholds.dsh_block_warn_bytes + ' bytes（预算 ' + p.thresholds.dsh_block_budget_bytes + ' bytes）。'),
      ]);

      const legacyCard = card('Legacy 规则包', data.legacy.length + ' 个',
        data.legacy.length === 0
          ? empty('没有导入 legacy 规则包。')
          : data.legacy.map((lv) => h('details', { className: 'legacy', key: lv.id },
              h('summary', null, lv.id + ' · ' + scopeText(lv.scope, lv.project_path) + ' · ' + lv.source_path),
              h('div', { className: 'subrow' }, h('span', null, '导入于 ' + fmtTime(lv.imported_at) + ' · sha256 ' + lv.sha256.slice(0, 12))),
              h('div', { className: 'legacy-text' }, lv.text))));

      return h(React.Fragment, null,
        statGrid([
          ['doctor 状态', d.ok ? '正常' : '有问题', d.ok ? '未发现 error 级问题' : '存在 error 级问题', d.ok ? 'ok' : 'danger'],
          ['错误', d.counts.errors, 'doctor findings'],
          ['警告', d.counts.warnings, 'doctor findings'],
          ['规则 / 候选', d.counts.active_rules + ' / ' + d.counts.candidates, d.counts.rules + ' 条规则（含停用）· ' + d.counts.legacy + ' legacy'],
          ['事件', d.counts.events, 'events.jsonl 可解析行数'],
          ['四桶建议', p.high_recurrence.items.length + p.pending_candidates.items.length + p.near_duplicates.items.length + p.budget.items.length, '只读，不自动修改'],
        ]),
        docCard,
        targetCard,
        dupCard,
        budgetCard,
        noteCard,
        legacyCard);
    }

    function ProfileView(props) {
      const data = props.data;
      const pr = data.profile;
      const cards = [];
      if (pr.totals.active_global_rules > 0) {
        for (const cat of CATS) {
          const entries = pr.categories[cat] || [];
          cards.push(card(catName(cat) + ' · ' + cat, entries.length + ' 条',
            entries.length === 0
              ? empty('该分类暂无规则。')
              : entries.map((entry, i) => h('div', { className: 'recurring-item', key: entry.id + ':' + i },
                  h('div', { className: 'row' },
                    h('span', { className: 'mono' }, entry.id),
                    pill(catName(entry.category), 'cat'),
                    pill(entry.source_kind === 'correction' ? '纠正来源' : '手工来源', entry.source_kind === 'correction' ? 'accent' : 'muted'),
                    entry.has_quote ? pill('含原话', 'ok') : null),
                  h('div', { className: 'text' }, entry.text),
                  h('div', { className: 'subrow' }, '来源 agent：' + entry.source_agent))), cat));
        }
      }
      return h(React.Fragment, null,
        statGrid([
          ['生效全局规则', pr.totals.active_global_rules, '仅 global + active'],
          ['来自纠正', pr.totals.corrections, 'correction 来源'],
          ['来自手工', pr.totals.manual, 'manual 来源'],
          ['带原话', pr.totals.with_quote, '可追溯原话'],
          ['项目规则', data.counts.active_rules - pr.totals.active_global_rules, '不在此说明书，仅全局规则'],
          ['候选', data.counts.candidates, '未确认，不进入说明书'],
        ]),
        card('Personal AI Manual（Tailor Profile）', '只读', h('p', { className: 'scope-note' }, pr.scope_note)),
        pr.totals.active_global_rules === 0 ? empty('还没有 active 的全局规则。') : cards);
    }

    function TailorPanel() {
      const [data, setData] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [error, setError] = React.useState(null);
      const [tab, setTab] = React.useState('overview');
      const [filters, setFilters] = React.useState({ q: '', scope: 'all', category: 'all', state: 'all' });
      const root = React.useRef(null);
      const loadSeq = React.useRef(0);

      const load = React.useCallback(() => {
        const seq = ++loadSeq.current;
        setLoading(true);
        setError(null);
        fetch(STATE_URL, { cache: 'no-store', headers: { Accept: 'application/json' } })
          .then((response) => response.text().then((text) => {
            let payload = null;
            try { payload = JSON.parse(text); } catch (ignore) { payload = null; }
            if (!response.ok) {
              throw new Error(payload && payload.error ? payload.error + '（HTTP ' + response.status + '）' : 'HTTP ' + response.status);
            }
            if (!payload || typeof payload !== 'object') throw new Error('Tailor host returned invalid JSON.');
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
            h('strong', null, '读取失败：'),
            h('span', null, error)),
          h('div', { style: { marginTop: '10px' } },
            h('button', { type: 'button', className: 'btn', onClick: load }, '重试')));
      } else if (!data) {
        body = h('div', { className: 'loading' },
          h('span', { className: 'spinner' }),
          '正在读取 Tailor 数据…');
      } else if (tab === 'rules') {
        body = h(RulesView, {
          data,
          filters,
          onFilters: (patch) => setFilters((prev) => Object.assign({}, prev, patch)),
        });
      } else if (tab === 'growth') {
        body = h(GrowthView, { data });
      } else if (tab === 'health') {
        body = h(HealthView, { data });
      } else if (tab === 'profile') {
        body = h(ProfileView, { data });
      } else {
        body = h(OverviewView, { data, goTab, showRules: (state) => {
          setFilters({ q: '', scope: 'all', category: 'all', state });
          goTab('rules');
        } });
      }

      return h('div', { className: 'tailor-dsh-root', ref: root },
        h('style', null, CSS),
        h('div', { className: 'app' },
          h('header', { className: 'topbar' },
            h('div', { className: 'brand' },
              h('div', { className: 'logo', 'aria-hidden': true }, 'T'),
              h('div', null,
                h('div', { className: 'brand-name' }, 'Tailor'),
                h('div', { className: 'brand-sub' }, '个人 AI 规则 · 只读'))),
            h('div', { className: 'topbar-meta' },
              data ? h('span', { className: 'chip' }, 'v' + data.version) : null,
              data ? h('span', { className: 'chip' }, '数据生成 ' + fmtTime(data.generated_at)) : null,
              h('button', { className: 'btn', type: 'button', onClick: load, disabled: loading }, loading ? '刷新中…' : '刷新数据'))),
          h('nav', { className: 'tabs', 'aria-label': '视图', role: 'tablist' },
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
          h('main', { key: tab, id: 'tailor-view', className: 'view', role: 'tabpanel', 'aria-labelledby': 'tailor-tab-' + tab }, body),
          h('footer', { className: 'footer' },
            h('span', null, '只读面板 · 不会修改规则、候选、事件或同步目标；所有变更须通过 CLI 或 DSH skill 显式确认后执行。'),
            data ? h('span', { className: 'mono' }, data.home) : null)));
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
        'aria-hidden': true,
      },
      h('rect', { x: 2, y: 2.5, width: 12, height: 11, rx: 1.8 }),
      h('path', { d: 'M5 6h6M8 6v4.5M6.2 10.5h3.6' }));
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
