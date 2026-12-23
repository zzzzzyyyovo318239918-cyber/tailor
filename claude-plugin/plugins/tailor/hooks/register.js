// Tailor for Claude Code — a read-only native dashboard rendered as a mods pane.
//
// The mod owns no data logic: it asks the Tailor CLI for the same JSON state
// projection that `tailor ui` and the DSH/Codex panels render, then draws it
// with Pane elements. Nothing here writes rules, candidates, events, or sync
// targets, and the hooks module makes no network requests of its own.

import { overviewGraphics, rulesGraphics, growthGraphics, healthGraphics, manualGraphics } from './graphics.js'

const PANE = 'tailor-pane'

const TABS = [
  { id: 'overview', label: '总览', hotkey: '1' },
  { id: 'rules', label: '规则', hotkey: '2' },
  { id: 'growth', label: '成长', hotkey: '3' },
  { id: 'health', label: '健康', hotkey: '4' },
  { id: 'manual', label: '说明书', hotkey: '5' },
]

const CATS = ['communication', 'workflow', 'tooling', 'output', 'boundary', 'project']
const CAT_LABELS = {
  communication: '沟通',
  workflow: '流程',
  tooling: '工具',
  output: '输出',
  boundary: '边界',
  project: '项目',
}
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
]

// Pane state lives in this module for the life of the session.
let activeTab = 'overview'
let state = null
let error = null
let loading = false
let ruleQuery = ''
let ruleScope = 'all'
let ruleCat = 'all'
let ruleStatus = 'all'

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function fmtTime(iso) {
  if (!iso) return '—'
  return String(iso).replace('T', ' ').slice(0, 19)
}

function fmtPct(rate) {
  if (rate === null || rate === undefined) return '—'
  return (rate * 100).toFixed(1) + '%'
}

function catName(cat) {
  return CAT_LABELS[cat] || cat || '—'
}

function scopeText(scope, projectPath) {
  if (scope === 'project') return '项目 · ' + (projectPath || '?')
  return '全局'
}

function stateLabel(s) {
  if (s === 'active') return '生效'
  if (s === 'disabled') return '已停用'
  if (s === 'candidate') return '候选'
  if (s === 'missing') return '规则缺失'
  return String(s || '—')
}

function statusLabel(s) {
  if (s === 'ok') return '正常'
  if (s === 'missing') return '缺失'
  if (s === 'drift') return '漂移'
  if (s === 'unpaired') return '区块未配对'
  return String(s || '—')
}

function sourceText(src) {
  if (!src) return ''
  const parts = []
  parts.push((src.kind === 'correction' ? '纠正' : '手工') + ' / ' + (src.agent || 'manual'))
  if (src.quote) parts.push('原话：「' + src.quote + '」')
  if (src.at) parts.push(fmtTime(src.at))
  if (src.project) parts.push('项目 ' + src.project)
  return parts.join(' · ')
}

function describeError(err) {
  if (!err) return '未知错误'
  if (typeof err === 'string') return err
  return err.message ? err.message : String(err)
}

function firstLine(text) {
  if (!text) return ''
  const line = String(text).trim().split(/\r?\n/)[0] || ''
  return line.length > 160 ? line.slice(0, 160) + '…' : line
}

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

// `runProcess` is a closure over $.process.run supplied by a hook, so this
// helper never receives the mods API object as a value.
async function loadState(runProcess) {
  loading = true
  error = null
  let res = null
  try {
    res = await runProcess(['tailor', 'ui', '--json'])
  } catch (first) {
    // Windows npm installs create `tailor.cmd`; a shell-less spawn needs cmd.exe.
    try {
      res = await runProcess(['cmd.exe', '/d', '/s', '/c', 'tailor.cmd ui --json'])
    } catch (second) {
      error = '无法运行 tailor，请确认已安装 Tailor CLI 并在 PATH 中（tailor --version）。' + describeError(second)
      loading = false
      return
    }
  }
  try {
    if (res.exitCode !== 0) {
      error = 'tailor ui --json 退出码 ' + res.exitCode + (res.stderr ? '：' + firstLine(res.stderr) : '')
      return
    }
    let parsed
    try {
      parsed = JSON.parse(res.stdout)
    } catch (parseErr) {
      error = 'tailor ui --json 输出不是有效的 JSON：' + describeError(parseErr)
      return
    }
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.counts ||
      !parsed.report ||
      !parsed.prune ||
      !parsed.doctor ||
      !parsed.profile ||
      !Array.isArray(parsed.rules) ||
      !Array.isArray(parsed.candidates)
    ) {
      error = 'tailor ui --json 返回了意外的数据结构。'
      return
    }
    state = parsed
  } finally {
    loading = false
  }
}

// ---------------------------------------------------------------------------
// Pane rendering (pure: only the element kit and redraw/refresh actions)
// ---------------------------------------------------------------------------

function renderPane(kit, actions, e) {
  const Text = kit.Text
  const Button = kit.Button
  // Desktop / VS Code / mobile kits ship the `Svg` element and draw real
  // graphics; the terminal kit keeps the line-based layout below.
  const graphic = typeof kit.Svg === 'function' && !!e && e.surface !== 'terminal'
  const bodyColumns = e && e.props && e.props.bodyColumns ? Number(e.props.bodyColumns) : 66

  const T = function (key, value, extra) {
    return Text(Object.assign({ key: key, children: [String(value)] }, extra || null))
  }
  const B = function (key, props, children) {
    return kit.Box(
      Object.assign({ key: key, flexDirection: 'column' }, props || null, {
        children: children.filter(function (child) {
          return child !== null && child !== undefined && child !== false
        }),
      }),
    )
  }
  const svgNode = function (b) {
    const pxW = Math.max(300, Math.min(640, Math.round(bodyColumns * 8)))
    const pxH = Math.round((pxW * b.height) / 620)
    const chart = kit.Svg({ key: b.key, source: b.source, alt: b.alt, width: pxW, height: pxH })
    if (e.surface !== 'desktop') return chart
    // Keep a stable slot in the native scroll tree even when the graphic
    // leaves the viewport. Desktop 2.1.354 uses a ~20px body row.
    return B(b.key + '-slot', { minHeight: Math.ceil(pxH / 20), flexShrink: 0 }, [chart])
  }
  const graphicsColumn = function (key, blocks) {
    return B(key, { gap: 1 }, blocks.map(svgNode))
  }

  function card(key, title, note, children) {
    const inner = [T(key + '-title', '▎' + title, { bold: true })]
    if (note) inner.push(T(key + '-note', note, { dimColor: true }))
    return B(key, graphic ? { backgroundColor: '#161e26', padding: 1 } : null, inner.concat(children))
  }

  function statRow(key, label, value, sub, tone) {
    const valueProps = { bold: true }
    if (tone === 'ok') valueProps.color = 'green'
    if (tone === 'warn') valueProps.color = 'yellow'
    if (tone === 'danger') valueProps.color = 'red'
    const parts = [T(key + '-label', label, { dimColor: true }), T(key + '-value', value, valueProps)]
    if (sub) parts.push(T(key + '-sub', sub, { dimColor: true }))
    return B(key, { flexDirection: 'row', columnGap: 1 }, parts)
  }

  function candidateNode(key, c) {
    const parts = [
      T(key + '-head', c.id + ' · 候选 · ' + catName(c.category) + ' · ' + scopeText(c.scope, c.project_path), { bold: true }),
    ]
    if (c.conflicts && c.conflicts.length > 0) parts.push(T(key + '-conflict', '冲突 ' + c.conflicts.join(', '), { color: 'red' }))
    parts.push(T(key + '-text', c.text))
    parts.push(T(key + '-meta', '记录于 ' + fmtTime(c.created) + ' · 更新于 ' + fmtTime(c.updated), { dimColor: true }))
    if (c.source && c.source.quote) parts.push(T(key + '-quote', '原话：「' + c.source.quote + '」', { dimColor: true }))
    return B(key, null, parts)
  }

  function goTab(tabId) {
    activeTab = tabId
    return actions.redraw()
  }

  // ---- 总览 ---------------------------------------------------------------

  function ruleShortcuts() {
    function shortcut(status, label, count) {
      return Button({
        key: 'go-' + status,
        label: label + ' ' + count + ' →',
        onPress: function () {
          ruleQuery = ''
          ruleScope = 'all'
          ruleCat = 'all'
          ruleStatus = status
          return goTab('rules')
        },
      })
    }
    return B('rule-shortcuts', { flexDirection: 'row', columnGap: 1 }, [
      shortcut('active', '查看生效', state.counts.active_rules),
      shortcut('disabled', '查看停用', state.counts.disabled_rules),
    ])
  }

  function overviewBody() {
    const r = state.report
    const g = r.growth
    const d = state.doctor
    const p = state.prune
    const out = []

    if (graphic) {
      const blocks = overviewGraphics(state)
      out.push(graphicsColumn('overview-graphics', blocks.slice(0, 2)))
      out.push(ruleShortcuts())
      out.push(
        B('overview-actions', { flexDirection: 'row', columnGap: 2 }, [
          Button({ key: 'go-growth', label: '查看成长与周报 →', onPress: function () { return goTab('growth') } }),
          Button({ key: 'go-health', label: '查看健康检查 →', onPress: function () { return goTab('health') } }),
        ]),
      )
      out.push(graphicsColumn('overview-details', blocks.slice(2)))
      const candKids = []
      if (state.candidates.length === 0) candKids.push(T('cand-empty', '没有待定候选。', { dimColor: true }))
      else state.candidates.forEach(function (c, i) { candKids.push(candidateNode('cand-' + i, c)) })
      out.push(card('card-candidates', '待定候选', state.candidates.length + ' 条待确认', candKids))
      return B('overview-body', { gap: 1 }, out)
    }

    let rateTone = 'ok'
    if (g.recurrence_rate !== null && g.recurrence_rate !== undefined) {
      if (g.recurrence_rate >= 0.75) rateTone = 'danger'
      else if (g.recurrence_rate >= 0.5) rateTone = 'warn'
    }

    out.push(statRow('stat-active', '生效规则', String(state.counts.active_rules), '全局 ' + r.scopes.global_active + ' · 项目 ' + r.scopes.project_active))
    out.push(statRow('stat-disabled', '已停用', String(state.counts.disabled_rules), '保留可追溯，不参与同步'))
    out.push(statRow('stat-candidates', '待定候选', String(state.counts.candidates), '确认前不会同步'))
    out.push(statRow('stat-corrections', '窗口内纠正', String(g.corrections_total), '最近 ' + r.days + ' 天'))
    out.push(statRow('stat-rate', '复发率', fmtPct(g.recurrence_rate), g.recurrences + ' 次复发 / ' + g.corrections_total + ' 次纠正', rateTone))
    out.push(statRow('stat-events', '事件总数', String(r.totals.events_total), '含 ' + r.totals.invalid_events + ' 条损坏行'))

    out.push(ruleShortcuts())
    const growthKids = []
    growthKids.push(T('growth-kv1', '纠正 / 复发：' + g.corrections_total + ' / ' + g.recurrences + '（' + fmtPct(g.recurrence_rate) + '）'))
    growthKids.push(
      T(
        'growth-kv2',
        '上一等长窗口：' +
          (g.previous_window.corrections_total === 0
            ? '无基线（no baseline）'
            : g.previous_window.corrections_total + ' / ' + g.previous_window.recurrences + '（' + fmtPct(g.previous_window.recurrence_rate) + '）'),
      ),
    )
    growthKids.push(T('growth-kv3', '窗口范围：' + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end)))
    growthKids.push(T('growth-kv4', '规则库：' + r.totals.rules_total + ' 条规则（' + r.totals.rules_active + ' 生效 / ' + r.totals.rules_disabled + ' 停用）'))
    if (g.top_recurring.length > 0) {
      growthKids.push(T('growth-top-head', '复发最多的规则', { bold: true }))
      g.top_recurring.slice(0, 3).forEach(function (item, i) {
        growthKids.push(T('growth-top-' + i, '· ' + item.rule_id + ' × ' + item.count + ' [' + stateLabel(item.state) + '] ' + item.text))
      })
    } else {
      growthKids.push(T('growth-top-empty', '当前窗口还没有复发记录。', { dimColor: true }))
    }
    growthKids.push(Button({ key: 'go-growth', label: '查看成长与周报 →', plain: true, onPress: function () { return goTab('growth') } }))
    out.push(card('card-growth', '成长快照', '最近 ' + r.days + ' 天', growthKids))

    const healthKids = []
    healthKids.push(T('health-status', (d.ok ? 'doctor 正常' : 'doctor 有问题') + ' · 错误 ' + d.counts.errors + ' · 警告 ' + d.counts.warnings))
    healthKids.push(T('health-prune', '高复发规则：' + p.high_recurrence.items.length + ' 条（窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次）'))
    healthKids.push(T('health-stale', '候选积压：' + p.pending_candidates.items.length + ' 条（超过 ' + p.thresholds.candidate_days + ' 天未处理）'))
    healthKids.push(T('health-dup', '近似重复：' + p.near_duplicates.items.length + ' 对（Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard + '）'))
    healthKids.push(T('health-budget', '预算提醒：' + p.budget.items.length + ' 条（active > ' + p.thresholds.max_active_rules + ' 或注入块 ≥ ' + p.thresholds.dsh_block_warn_bytes + ' bytes）'))
    healthKids.push(Button({ key: 'go-health', label: '查看健康检查 →', plain: true, onPress: function () { return goTab('health') } }))
    out.push(card('card-health', '健康摘要', 'doctor + prune', healthKids))

    const syncKids = []
    if (r.sync_targets.length === 0) {
      syncKids.push(T('sync-empty', '还没有 sync 记录。运行 tailor sync --target dsh 后，这里会显示目标文件、规则数与窗口内写入次数。', { dimColor: true }))
    } else {
      r.sync_targets.forEach(function (t, i) {
        const k = 'sync-' + i
        syncKids.push(T(k + '-head', '● ' + t.target + ' · ' + scopeText(t.scope, t.project_path), { bold: true }))
        syncKids.push(T(k + '-path', '路径：' + t.path))
        syncKids.push(T(k + '-meta', '最近写入 ' + fmtTime(t.last_written_at) + ' · 规则 ' + t.last_rules_count + ' / legacy ' + t.last_legacy_count + ' · 窗口内写入 ' + t.writes_in_window))
      })
    }
    out.push(card('card-sync', '同步目标', '来自最近 sync 事件', syncKids))

    const candKids = []
    if (state.candidates.length === 0) candKids.push(T('cand-empty', '没有待定候选。', { dimColor: true }))
    else state.candidates.forEach(function (c, i) { candKids.push(candidateNode('cand-' + i, c)) })
    out.push(card('card-candidates', '待定候选', state.candidates.length + ' 条待确认', candKids))

    return B('overview-body', null, out)
  }

  // ---- 规则 ---------------------------------------------------------------

  function rulesBody() {
    const q = ruleQuery.trim().toLowerCase()
    const filtered = state.rules
      .filter(function (r) {
        if (ruleScope !== 'all' && r.scope !== ruleScope) return false
        if (ruleCat !== 'all' && r.category !== ruleCat) return false
        if (ruleStatus !== 'all' && r.state !== ruleStatus) return false
        if (q) {
          const haystack = [r.id, r.text, r.category, catName(r.category), r.project_path || '', r.source && r.source.quote ? r.source.quote : ''].join(' ').toLowerCase()
          if (haystack.indexOf(q) < 0) return false
        }
        return true
      })
      .slice()
      .sort(function (a, b) {
        const ao = a.state === 'active' ? 0 : 1
        const bo = b.state === 'active' ? 0 : 1
        if (ao !== bo) return ao - bo
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
      })

    const out = []
    out.push(
      B('rule-toolbar', null, [
        kit.Input({
          key: 'rule-search',
          label: '搜索',
          placeholder: '规则 / ID / 分类 / 原话（回车应用）',
          value: ruleQuery,
          submitLabel: '查找',
          onSubmit: function (value) {
            ruleQuery = typeof value === 'string' ? value : ''
            return actions.redraw()
          },
        }),
        B('rule-filters', { flexDirection: 'row', columnGap: 1 }, [
          kit.Select({
            key: 'rule-scope',
            options: [
              { value: 'all', label: '全部范围' },
              { value: 'global', label: '全局' },
              { value: 'project', label: '项目' },
            ],
            value: ruleScope,
            onSelect: function (value) {
              ruleScope = value
              return actions.redraw()
            },
          }),
          kit.Select({
            key: 'rule-cat',
            options: [{ value: 'all', label: '全部分类' }].concat(
              CATS.map(function (c) {
                return { value: c, label: catName(c) }
              }),
            ),
            value: ruleCat,
            onSelect: function (value) {
              ruleCat = value
              return actions.redraw()
            },
          }),
          kit.Select({
            key: 'rule-status',
            options: [
              { value: 'all', label: '全部状态' },
              { value: 'active', label: '生效' },
              { value: 'disabled', label: '已停用' },
            ],
            value: ruleStatus,
            onSelect: function (value) {
              ruleStatus = value
              return actions.redraw()
            },
          }),
        ]),
        B('rule-count-row', { flexDirection: 'row', columnGap: 2 }, [
          T('rule-count', '显示 ' + filtered.length + ' / ' + state.rules.length + ' 条规则', { dimColor: true }),
          Button({
            key: 'rule-reset',
            label: '清除筛选',
            onPress: function () {
              ruleQuery = ''
              ruleScope = 'all'
              ruleCat = 'all'
              ruleStatus = 'all'
              return actions.redraw()
            },
          }),
        ]),
      ]),
    )

    if (graphic && filtered.length > 0) out.push(graphicsColumn('rules-graphics', rulesGraphics(state, filtered)))
    if (filtered.length === 0) {
      out.push(T('rule-empty', state.rules.length ? '没有匹配的规则。可清除筛选后重试。' : '规则库为空，确认规则后会显示在这里。', { dimColor: true }))
    } else {
      filtered.forEach(function (r, i) {
        const k = 'rule-' + i
        const parts = []
        parts.push(
          B(k + '-head', { flexDirection: 'row', columnGap: 1 }, [
            T(k + '-id', r.id, { bold: true }),
            T(k + '-state', stateLabel(r.state), r.state === 'active' ? null : { dimColor: true }),
            T(k + '-cat', catName(r.category) + ' · ' + r.category),
            T(k + '-scope', scopeText(r.scope, r.project_path), { dimColor: true }),
          ]),
        )
        parts.push(T(k + '-text', r.text))
        parts.push(T(k + '-meta', sourceText(r.source), { dimColor: true }))
        if (r.tags && r.tags.length > 0) parts.push(T(k + '-tags', '标签 ' + r.tags.join(', '), { dimColor: true }))
        if (r.superseded_by) parts.push(T(k + '-sup', '被 ' + r.superseded_by + ' 取代', { dimColor: true }))
        out.push(B(k, graphic ? { backgroundColor: '#161e26', padding: 1 } : null, parts))
      })
    }
    return B('rules-body', null, out)
  }

  // ---- 成长 ---------------------------------------------------------------

  function growthBody() {
    const r = state.report
    const g = r.growth
    const p = state.prune
    const out = []

    if (graphic) {
      out.push(graphicsColumn('growth-graphics', growthGraphics(state)))
    } else {
      out.push(statRow('g-corrections', '窗口内纠正', String(g.corrections_total), '最近 ' + r.days + ' 天'))
      out.push(statRow('g-recurrences', '复发', String(g.recurrences), '命中 active 规则的纠正'))
      out.push(statRow('g-rate', '复发率', fmtPct(g.recurrence_rate), '复发的纠正 / 全部纠正'))
      out.push(
        statRow(
          'g-prev-rate',
          '上一窗口复发率',
          fmtPct(g.previous_window.recurrence_rate),
          g.previous_window.corrections_total === 0 ? '无基线' : g.previous_window.corrections_total + ' 次纠正',
        ),
      )
      out.push(statRow('g-top-count', 'Top 复发规则', String(g.top_recurring.length), '最多展示 10 条'))
      out.push(
        statRow(
          'g-prune-count',
          '四桶建议',
          String(g.prune.high_recurrence + g.prune.pending_candidates + g.prune.near_duplicates + g.prune.budget),
          '高复发 ' + g.prune.high_recurrence + ' · 候选 ' + g.prune.pending_candidates + ' · 重复 ' + g.prune.near_duplicates + ' · 预算 ' + g.prune.budget,
        ),
      )
    }

    out.push(
      card('g-note', '口径说明', null, [
        T('g-note-scope', g.scope_note, { dimColor: true }),
        T('g-note-range', '统计窗口：' + fmtTime(r.window_start) + ' → ' + fmtTime(r.window_end) + ' · 事件类型：correction.observed', { dimColor: true }),
      ]),
    )

    if (!graphic) {
      const topKids = []
      if (g.top_recurring.length === 0) {
        topKids.push(T('g-top-empty', '当前窗口还没有复发记录。', { dimColor: true }))
      } else {
        g.top_recurring.forEach(function (item, i) {
          const k = 'g-top-' + i
          topKids.push(T(k + '-head', item.rule_id + ' · ' + stateLabel(item.state) + ' · × ' + item.count + (item.category ? ' · ' + catName(item.category) : '') + (item.scope ? ' · ' + scopeText(item.scope, item.project_path) : ''), { bold: true }))
          topKids.push(T(k + '-text', item.text))
        })
      }
      out.push(card('g-top', '复发最多的规则（Top Recurring Rules）', '规则之后被停用仍会显示并标注状态', topKids))

      const actKids = []
      ACTIVITY.forEach(function (def) {
        actKids.push(T('g-act-' + def[0], def[1] + '  ' + String(r.activity[def[0]] || 0)))
      })
      out.push(card('g-activity', '窗口内活动', '最近 ' + r.days + ' 天', actKids))
    }

    const highKids = []
    if (p.high_recurrence.items.length === 0) {
      highKids.push(T('g-high-empty', '没有达到阈值的高复发规则。', { dimColor: true }))
    } else {
      highKids.push(T('g-high-suggestion', p.high_recurrence.suggestion, { dimColor: true }))
      p.high_recurrence.items.forEach(function (hi, i) {
        const k = 'g-high-' + i
        highKids.push(T(k + '-head', hi.rule_id + ' · × ' + hi.count + ' · ' + catName(hi.category) + ' · ' + scopeText(hi.scope, hi.project_path), { bold: true }))
        highKids.push(T(k + '-text', hi.text))
        highKids.push(T(k + '-quote', '最近原话：「' + hi.latest_quote + '」 · ' + fmtTime(hi.latest_at), { dimColor: true }))
      })
    }
    out.push(card('g-high', '高复发规则（只读建议）', '窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次', highKids))

    const staleKids = []
    if (p.pending_candidates.items.length === 0) {
      staleKids.push(T('g-stale-empty', '没有超过 ' + p.thresholds.candidate_days + ' 天未处理的候选。', { dimColor: true }))
    } else {
      staleKids.push(T('g-stale-suggestion', p.pending_candidates.suggestion, { dimColor: true }))
      p.pending_candidates.items.forEach(function (pc, i) {
        const k = 'g-stale-' + i
        staleKids.push(T(k + '-head', pc.id + ' · 等待 ' + pc.waiting_days + ' 天 · ' + catName(pc.category) + ' · ' + scopeText(pc.scope, pc.project_path), { bold: true }))
        staleKids.push(T(k + '-text', pc.text))
        staleKids.push(T(k + '-meta', '创建于 ' + fmtTime(pc.created) + ' · 更新于 ' + fmtTime(pc.updated), { dimColor: true }))
      })
    }
    out.push(card('g-stale', '候选积压（只读建议）', '超过 ' + p.thresholds.candidate_days + ' 天未处理', staleKids))

    return B('growth-body', null, out)
  }

  // ---- 健康 ---------------------------------------------------------------

  function healthBody() {
    const d = state.doctor
    const p = state.prune
    const out = []

    if (graphic) {
      out.push(graphicsColumn('health-graphics', healthGraphics(state)))
    } else {
      out.push(statRow('h-doctor', 'doctor 状态', d.ok ? '正常' : '有问题', d.ok ? '未发现 error 级问题' : '存在 error 级问题', d.ok ? 'ok' : 'danger'))
      out.push(statRow('h-errors', '错误', String(d.counts.errors), 'doctor findings', d.counts.errors > 0 ? 'danger' : null))
      out.push(statRow('h-warnings', '警告', String(d.counts.warnings), 'doctor findings', d.counts.warnings > 0 ? 'warn' : null))
      out.push(statRow('h-rules', '规则 / 候选', d.counts.active_rules + ' / ' + d.counts.candidates, d.counts.rules + ' 条规则（含停用）· ' + d.counts.legacy + ' legacy'))
      out.push(statRow('h-events', '事件', String(d.counts.events), 'events.jsonl 可解析行数'))
      out.push(
        statRow(
          'h-prune',
          '四桶建议',
          String(p.high_recurrence.items.length + p.pending_candidates.items.length + p.near_duplicates.items.length + p.budget.items.length),
          '只读，不自动修改',
        ),
      )
    }

    const docKids = []
    if (d.findings.length === 0) {
      docKids.push(T('h-doc-empty', '没有发现问题。', { dimColor: true }))
    } else {
      d.findings.forEach(function (f, i) {
        const where = []
        if (f.path) where.push(f.path)
        if (f.id) where.push(f.id)
        docKids.push(T('h-find-' + i + '-head', '[' + (f.severity === 'error' ? '错误' : '警告') + '] ' + f.code, { bold: true, color: f.severity === 'error' ? 'red' : 'yellow' }))
        docKids.push(T('h-find-' + i + '-msg', f.message))
        if (where.length > 0) docKids.push(T('h-find-' + i + '-where', where.join(' · '), { dimColor: true }))
      })
    }
    out.push(card('h-doctor-card', 'Doctor 检查结果', '只读检查，不修复', docKids))

    const targetKids = []
    if (d.targets.length === 0) {
      targetKids.push(T('h-target-empty', '没有需要检查的同步目标。', { dimColor: true }))
    } else {
      d.targets.forEach(function (tg, i) {
        const pct = tg.budget_bytes > 0 ? Math.min(100, Math.round((tg.block_bytes / tg.budget_bytes) * 100)) : 0
        const k = 'h-target-' + i
        targetKids.push(T(k + '-head', tg.target + ' · ' + scopeText(tg.scope, tg.project_path) + ' · ' + statusLabel(tg.status), { bold: true }))
        targetKids.push(T(k + '-path', tg.path))
        targetKids.push(T(k + '-bytes', '注入块 ' + tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes（' + pct + '%）', { dimColor: true }))
      })
    }
    out.push(card('h-target-card', '同步目标检查', d.targets.length + ' 个目标', targetKids))

    const dupKids = []
    if (p.near_duplicates.items.length === 0) {
      dupKids.push(T('h-dup-empty', '没有近似重复的 active 规则。', { dimColor: true }))
    } else {
      dupKids.push(T('h-dup-suggestion', p.near_duplicates.suggestion, { dimColor: true }))
      p.near_duplicates.items.forEach(function (dup, i) {
        const k = 'h-dup-' + i
        dupKids.push(T(k + '-head', '相似度 ' + Math.round(dup.similarity * 100) + '%' + (dup.exact ? ' · 归一化后相同' : '') + ' · ' + catName(dup.category) + ' · ' + scopeText(dup.scope, dup.project_path), { bold: true }))
        dupKids.push(T(k + '-left', dup.left.id + '：' + dup.left.text))
        dupKids.push(T(k + '-right', dup.right.id + '：' + dup.right.text))
      })
    }
    out.push(card('h-dup-card', '近似重复规则（只读）', p.near_duplicates.items.length + ' 对 · Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard, dupKids))

    const budgetKids = []
    if (p.budget.items.length === 0) {
      budgetKids.push(T('h-budget-empty', '规则数量与注入块大小均在预算内。', { dimColor: true }))
    } else {
      budgetKids.push(T('h-budget-suggestion', p.budget.suggestion, { dimColor: true }))
      p.budget.items.forEach(function (bi, i) {
        const k = 'h-budget-' + i
        budgetKids.push(T(k + '-head', bi.kind + ' · ' + bi.current + ' / ' + bi.threshold, { bold: true }))
        budgetKids.push(T(k + '-msg', bi.message))
      })
    }
    out.push(card('h-budget-card', '预算提醒（只读）', 'active > ' + p.thresholds.max_active_rules + ' 或 DSH 注入块 ≥ ' + p.thresholds.dsh_block_warn_bytes + ' bytes', budgetKids))

    out.push(
      card('h-note-card', '只读与阈值说明', null, [
        T('h-note-scope', p.scope_note, { dimColor: true }),
        T(
          'h-note-thresholds',
          '阈值：复发 ≥ ' + p.thresholds.recurrence_min + ' 次；候选超过 ' + p.thresholds.candidate_days + ' 天；近似重复 Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard + '；active 规则上限 ' + p.thresholds.max_active_rules + '；DSH 注入块告警 ' + p.thresholds.dsh_block_warn_bytes + ' bytes（预算 ' + p.thresholds.dsh_block_budget_bytes + ' bytes）。',
          { dimColor: true },
        ),
      ]),
    )

    const legacyKids = []
    if (state.legacy.length === 0) {
      legacyKids.push(T('h-legacy-empty', '没有导入 legacy 规则包。', { dimColor: true }))
    } else {
      state.legacy.forEach(function (lv, i) {
        const k = 'h-legacy-' + i
        legacyKids.push(T(k + '-head', lv.id + ' · ' + scopeText(lv.scope, lv.project_path) + ' · ' + lv.source_path, { bold: true }))
        legacyKids.push(T(k + '-meta', '导入于 ' + fmtTime(lv.imported_at) + ' · sha256 ' + String(lv.sha256 || '').slice(0, 12), { dimColor: true }))
        legacyKids.push(T(k + '-text', lv.text))
      })
    }
    out.push(card('h-legacy-card', 'Legacy 规则包', state.legacy.length + ' 个', legacyKids))

    return B('health-body', null, out)
  }

  // ---- 说明书 -------------------------------------------------------------

  function manualBody() {
    const pr = state.profile
    const out = []

    if (graphic) {
      out.push(graphicsColumn('manual-graphics', manualGraphics(state)))
    } else {
      out.push(statRow('m-global', '生效全局规则', String(pr.totals.active_global_rules), '仅 global + active'))
      out.push(statRow('m-corrections', '来自纠正', String(pr.totals.corrections), 'correction 来源'))
      out.push(statRow('m-manual', '来自手工', String(pr.totals.manual), 'manual 来源'))
      out.push(statRow('m-quotes', '带原话', String(pr.totals.with_quote), '可追溯原话'))
      out.push(statRow('m-project', '项目规则', String(state.counts.active_rules - pr.totals.active_global_rules), '不在此说明书，仅全局规则'))
      out.push(statRow('m-candidates', '候选', String(state.counts.candidates), '未确认，不进入说明书'))
    }

    out.push(card('m-note', 'Personal AI Manual（Tailor Profile）', '只读', [T('m-note-scope', pr.scope_note, { dimColor: true })]))

    if (pr.totals.active_global_rules === 0) {
      out.push(T('m-empty', '还没有 active 的全局规则。', { dimColor: true }))
    } else {
      CATS.forEach(function (cat) {
        const entries = pr.categories[cat] || []
        const k = 'm-cat-' + cat
        const kids = []
        if (entries.length === 0) {
          kids.push(T(k + '-empty', '该分类暂无规则。', { dimColor: true }))
        } else {
          entries.forEach(function (entry, i) {
            const e = k + '-' + i
            kids.push(
              T(e + '-head', entry.id + ' · ' + catName(entry.category) + ' · ' + (entry.source_kind === 'correction' ? '纠正来源' : '手工来源') + (entry.has_quote ? ' · 含原话' : ''), { bold: true }),
            )
            kids.push(T(e + '-text', entry.text))
            kids.push(T(e + '-meta', '来源 agent：' + entry.source_agent, { dimColor: true }))
          })
        }
        out.push(card(k, catName(cat) + ' · ' + cat, entries.length + ' 条', kids))
      })
    }
    return B('manual-body', null, out)
  }

  // ---- Frame --------------------------------------------------------------

  const children = []
  children.push(
    B('header', { flexDirection: 'row', columnGap: 2 }, [
      T('brand', 'Tailor', { bold: true }),
      T('brand-sub', 'Make every AI suit you · 只读', { dimColor: true }),
    ]),
  )

  if (state) {
    children.push(
      B('meta', { flexDirection: 'row', columnGap: 2 }, [
        T('meta-version', 'v' + state.version, { dimColor: true }),
        T('meta-generated', '数据生成 ' + fmtTime(state.generated_at), { dimColor: true }),
        Button({ key: 'refresh', label: loading ? '刷新中…' : '刷新数据', onPress: actions.refresh }),
      ]),
    )
    children.push(
      B(
        'tabs',
        { flexDirection: 'row', columnGap: 1 },
        TABS.map(function (tab) {
          const btn = {
            key: 'tab-' + tab.id,
            label: (activeTab === tab.id ? '● ' : '') + tab.label,
            hotkey: tab.hotkey,
            onPress: function () {
              return goTab(tab.id)
            },
          }
          if (graphic) {
            btn.label = tab.label
            btn.variant = activeTab === tab.id ? 'primary' : 'secondary'
          } else {
            btn.plain = true
            btn.dimColor = activeTab !== tab.id
          }
          return Button(btn)
        }),
      ),
    )
  }

  if (error) {
    children.push(
      B('error-box', null, [
        T('error-title', '读取失败：', { bold: true, color: 'red' }),
        T('error-message', error),
        Button({ key: 'retry', label: '重试', onPress: actions.refresh }),
      ]),
    )
  } else if (!state) {
    children.push(B('loading-box', null, [T('loading-text', loading ? '正在读取 Tailor 数据…' : '正在读取 Tailor 数据…', { dimColor: true })]))
  } else {
    const views = { overview: overviewBody, rules: rulesBody, growth: growthBody, health: healthBody, manual: manualBody }
    const view = views[activeTab] || overviewBody
    children.push(view())
  }

  children.push(T('footer', '只读面板 · 不会修改规则、候选、事件或同步目标；所有变更须通过 CLI 显式确认后执行。', { dimColor: true }))

  return B('root', null, children)
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function register(on) {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'tailor',
      description: '打开 Tailor 只读仪表盘（规则、成长、健康与说明书）',
    })
    return next(e)
  })

  on('command.run', { command: 'tailor' }, async ($) => {
    await loadState(function (argv) {
      return $.process.run(argv)
    })
    await $.ui.open({ id: PANE, title: 'Tailor', rows: 24, columns: 66, focus: true, closeOnEscape: true })
    return {}
  })

  // Always-visible entry above the prompt, the Claude Code counterpart of the
  // DSH sidebar entry and the Codex settings entrypoint. In the terminal a
  // bare digit in the empty prompt presses the button (hotkey); a click works
  // in the Desktop app, VS Code, and fullscreen terminals. `/tailor` stays as
  // the command-list route.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // A survey owns the band while it runs: yield rather than crowd it.
    if (e.props && e.props.hasSurvey) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    // Before v2.1.323 every mod shared one band drawing, so keep whatever
    // later mods draw: the result of next(e) joins a Box with no sizing props.
    const rest = await next(e)
    const children = [
      Box({
        key: 'tailor-entry-row',
        flexDirection: 'row',
        columnGap: 1,
        children: [
          Button({
            key: 'open-tailor',
            label: '打开 Tailor 面板',
            hotkey: '7',
            plain: true,
            onPress: async function () {
              await loadState(function (argv) {
                return $.process.run(argv)
              })
              await $.ui.open({ id: PANE, title: 'Tailor', rows: 24, columns: 66, focus: true, closeOnEscape: true })
            },
          }),
          Text({ key: 'open-tailor-hint', children: ['只读 · 规则 / 成长 / 健康'], dimColor: true }),
        ],
      }),
    ]
    if (rest !== null && rest !== undefined && rest !== false) children.push(rest)
    return Box({ key: 'tailor-band', children: children })
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE) return next(e)
    const kit = $.ui.resolve(e)
    const redraw = function () {
      return $.ui.invalidate('ui.render')
    }
    const refresh = async function () {
      await loadState(function (argv) {
        return $.process.run(argv)
      })
      return redraw()
    }
    // A plugin reload drops this module's state while the pane stays open:
    // load once instead of sitting on "正在读取…" until /tailor is run again.
    if (!state && !loading && !error) {
      Promise.resolve().then(function () {
        return refresh()
      })
    }
    return renderPane(kit, { redraw: redraw, refresh: refresh }, e)
  })
}
