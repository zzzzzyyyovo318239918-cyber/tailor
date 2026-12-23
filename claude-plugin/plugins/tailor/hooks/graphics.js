// Pure SVG builders for the Claude Code Pane's graphical dashboard.
//
// Everything here is a projection of the same `UiState` the CLI, the web page,
// and the DSH/Codex panels render: no data logic, no I/O, no network. Each
// builder returns `{ key, alt, height, source }` where `source` is a complete
// standalone `<svg>` document sized for a 620-unit-wide canvas. The host kit's
// `Svg` element scales it to the pane width.

export const SVG_WIDTH = 620

const PAD = 16
const CW = SVG_WIDTH - PAD * 2
const FONT = "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif"
const MONO = "ui-monospace, 'Cascadia Mono', Consolas, Menlo, monospace"

// Dark palette shared with the web page's dark theme, so the cards read well
// in the dark Desktop app without depending on the host theme.
const P = {
  bg: '#0f161d',
  outline: '#1b2733',
  card: '#161e26',
  cardHi: '#1b242e',
  line: '#30404f',
  track: '#22303d',
  ink: '#e7eef5',
  muted: '#9dafc0',
  faint: '#96aabd',
  accent: '#63d3b9',
  accentSoft: '#163a33',
  blue: '#7aa2f7',
  blueSoft: '#1c2b47',
  ok: '#83dfac',
  okSoft: '#173a26',
  warn: '#f0c26d',
  warnSoft: '#3a2f1a',
  danger: '#f09b9b',
  dangerSoft: '#3d2222',
  purple: '#bb9af7',
  purpleSoft: '#2f2442',
  grey: '#5f7387',
}

const CATS = ['communication', 'workflow', 'tooling', 'output', 'boundary', 'project']
const CAT_LABELS = { communication: '沟通', workflow: '流程', tooling: '工具', output: '输出', boundary: '边界', project: '项目' }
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

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function rnd(value) {
  return Math.round(value * 10) / 10
}

function isWide(ch) {
  return /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u3000-\u303F]/.test(ch)
}

function charW(ch, size) {
  if (ch === ' ') return size * 0.3
  if (isWide(ch)) return size
  if (/[A-Z0-9]/.test(ch)) return size * 0.62
  return size * 0.54
}

function measure(value, size) {
  let w = 0
  for (const ch of String(value)) w += charW(ch, size)
  return w
}

function wrapText(input, maxWidth, size, maxLines) {
  const raw = String(input === null || input === undefined ? '' : input)
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) return ['']
  const lines = []
  let cur = ''
  let curW = 0
  for (const ch of raw) {
    const cw = charW(ch, size)
    if (cur && curW + cw > maxWidth) {
      lines.push(cur.replace(/\s+$/, ''))
      cur = ch === ' ' ? '' : ch
      curW = ch === ' ' ? 0 : cw
      if (maxLines && lines.length === maxLines) break
    } else {
      cur += ch
      curW += cw
    }
  }
  if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur.replace(/\s+$/, ''))
  if (maxLines && lines.length === maxLines) {
    const consumed = lines.join('').replace(/\s+/g, '').length
    if (consumed < raw.replace(/\s+/g, '').length) {
      let last = lines[maxLines - 1]
      while (last.length > 0 && measure(last + '…', size) > maxWidth) last = last.slice(0, -1)
      lines[maxLines - 1] = last.replace(/\s+$/, '') + '…'
    }
  }
  return lines.length > 0 ? lines : ['']
}

function clipLine(input, maxWidth, size) {
  return wrapText(input, maxWidth, size, 1)[0]
}

function rrect(x, y, w, h, r, fill, stroke) {
  const attrs = [
    'x="' + rnd(x) + '"',
    'y="' + rnd(y) + '"',
    'width="' + Math.max(0, rnd(w)) + '"',
    'height="' + Math.max(0, rnd(h)) + '"',
    'rx="' + rnd(r) + '"',
    'fill="' + (fill || 'none') + '"',
  ]
  if (stroke) attrs.push('stroke="' + stroke + '"', 'stroke-width="1"')
  return '<rect ' + attrs.join(' ') + '/>'
}

function line(x1, y1, x2, y2, stroke, width) {
  return (
    '<line x1="' + rnd(x1) + '" y1="' + rnd(y1) + '" x2="' + rnd(x2) + '" y2="' + rnd(y2) + '" stroke="' + stroke + '" stroke-width="' + (width || 1) + '" stroke-linecap="round"/>'
  )
}

function text(x, y, value, opt) {
  opt = opt || {}
  const size = opt.size || 12
  const attrs = [
    'x="' + rnd(x) + '"',
    'y="' + rnd(y) + '"',
    'font-family="' + (opt.mono ? MONO : FONT) + '"',
    'font-size="' + size + '"',
    'font-weight="' + (opt.weight || 400) + '"',
    'fill="' + (opt.fill || P.ink) + '"',
  ]
  if (opt.anchor) attrs.push('text-anchor="' + opt.anchor + '"')
  if (opt.opacity !== undefined && opt.opacity !== null) attrs.push('fill-opacity="' + opt.opacity + '"')
  return '<text ' + attrs.join(' ') + '>' + esc(value) + '</text>'
}

function paragraph(x, y, lines, opt) {
  opt = opt || {}
  const size = opt.size || 12
  const lineH = opt.lineH || Math.round(size * 1.4)
  const attrs = [
    'x="' + rnd(x) + '"',
    'y="' + rnd(y) + '"',
    'font-family="' + FONT + '"',
    'font-size="' + size + '"',
    'font-weight="' + (opt.weight || 400) + '"',
    'fill="' + (opt.fill || P.ink) + '"',
  ]
  let out = '<text ' + attrs.join(' ') + '>'
  lines.forEach(function (ln, i) {
    out += '<tspan x="' + rnd(x) + '" dy="' + (i === 0 ? 0 : lineH) + '">' + esc(ln) + '</tspan>'
  })
  return out + '</text>'
}

function circle(cx, cy, r, fill, stroke, strokeWidth) {
  const attrs = ['cx="' + rnd(cx) + '"', 'cy="' + rnd(cy) + '"', 'r="' + rnd(r) + '"', 'fill="' + (fill || 'none') + '"']
  if (stroke) attrs.push('stroke="' + stroke + '"', 'stroke-width="' + (strokeWidth || 1) + '"')
  return '<circle ' + attrs.join(' ') + '/>'
}

function block(key, alt, height, body) {
  const h = Math.ceil(height)
  const canvas = rrect(0.5, 0.5, SVG_WIDTH - 1, h - 1, 16, P.bg, P.outline)
  return {
    key: key,
    alt: alt,
    height: h,
    source: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + SVG_WIDTH + ' ' + h + '" width="' + SVG_WIDTH + '" height="' + h + '">' + canvas + body + '</svg>',
  }
}

// ---------------------------------------------------------------------------
// Shared formatting / tones
// ---------------------------------------------------------------------------

function fmtPct(rate) {
  if (rate === null || rate === undefined) return '—'
  return (rate * 100).toFixed(1) + '%'
}

function fmtTime(iso) {
  if (!iso) return '—'
  return String(iso).replace('T', ' ').slice(0, 19)
}

function shortDate(iso) {
  if (!iso) return '—'
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? m[2] + '-' + m[3] : String(iso).slice(0, 10)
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

function rateTone(rate) {
  if (rate === null || rate === undefined) return { color: P.muted, soft: P.track }
  if (rate >= 0.75) return { color: P.danger, soft: P.dangerSoft }
  if (rate >= 0.5) return { color: P.warn, soft: P.warnSoft }
  return { color: P.ok, soft: P.okSoft }
}

// Arc donut drawn with stroke-dasharray on circles. `segments` is a list of
// `{ value, color }`; when the total is zero only the track is drawn.
function donut(cx, cy, r, sw, segments, centerLabel, centerSub) {
  const c = 2 * Math.PI * r
  let out = circle(cx, cy, r, 'none', P.track, sw)
  const total = segments.reduce(function (sum, seg) {
    return sum + (Number(seg.value) || 0)
  }, 0)
  if (total > 0) {
    let offset = 0
    segments.forEach(function (seg) {
      const v = Number(seg.value) || 0
      if (v <= 0) return
      const frac = v / total
      out +=
        '<circle cx="' + rnd(cx) + '" cy="' + rnd(cy) + '" r="' + rnd(r) + '" fill="none" stroke="' + seg.color + '" stroke-width="' + sw + '" stroke-dasharray="' + rnd(frac * c) + ' ' + rnd(c) + '" stroke-dashoffset="' + rnd(-offset * c) + '" transform="rotate(-90 ' + rnd(cx) + ' ' + rnd(cy) + ')"/>'
      offset += frac
    })
  }
  if (centerSub) {
    out += text(cx, cy - 1, centerLabel, { size: 15, weight: 700, anchor: 'middle' })
    out += text(cx, cy + 15, centerSub, { size: 9.5, anchor: 'middle', fill: P.muted })
  } else {
    out += text(cx, cy + 5, centerLabel, { size: 15, weight: 700, anchor: 'middle' })
  }
  return out
}

// ---------------------------------------------------------------------------
// Overview blocks
// ---------------------------------------------------------------------------

function kpiBlock(state) {
  const r = state.report
  const g = r.growth
  const rt = rateTone(g.recurrence_rate)
  const tileW = (CW - 30) / 4
  const tiles = [
    { label: '生效规则', value: String(state.counts.active_rules), sub: '全局 ' + r.scopes.global_active + ' · 项目 ' + r.scopes.project_active, tone: P.accent },
    { label: '待定候选', value: String(state.counts.candidates), sub: '确认前不会同步', tone: P.purple },
    { label: '窗口内纠正', value: String(g.corrections_total), sub: '最近 ' + r.days + ' 天', tone: P.blue },
    { label: '复发率', value: fmtPct(g.recurrence_rate), sub: g.recurrences + ' 次复发 / ' + g.corrections_total + ' 次纠正', tone: rt.color, fill: rt.color },
  ]
  let body = ''
  tiles.forEach(function (t, i) {
    const x = PAD + i * (tileW + 10)
    const y = PAD
    body += rrect(x, y, tileW, 92, 12, i === 0 ? P.accentSoft : P.card, i === 0 ? P.accent : P.line)
    body += circle(x + 18, y + 20, 3.4, t.tone)
    body += text(x + 28, y + 24, t.label, { size: 13, weight: 600, fill: i === 0 ? P.accent : P.ink })
    body += text(x + 14, y + 58, t.value, { size: 28, weight: 700, fill: t.fill || P.ink })
    body += text(x + 14, y + 79, clipLine(t.sub, tileW - 26, 11.5), { size: 11.5, fill: P.faint })
  })
  const alt =
    '关键指标：生效规则 ' + state.counts.active_rules + ' 条，待定候选 ' + state.counts.candidates + ' 条，最近 ' + r.days + ' 天纠正 ' + g.corrections_total + ' 次，复发率 ' + fmtPct(g.recurrence_rate) + '。'
  return block('gfx-kpi', alt, PAD * 2 + 92, body)
}

// The denominator is all corrections. A single positive segment would
// normalize to a full circle even for one recurrence in ten corrections.
function recurrenceRing(cx, cy, radius, width, rate) {
  const value = rate == null ? 0 : Math.max(0, Math.min(1, rate))
  return donut(cx, cy, radius, width, [
    { value, color: rateTone(rate).color },
    { value: 1 - value, color: P.track },
  ], fmtPct(rate), '复发率')
}

function pulseBlock(state) {
  const r = state.report
  const g = r.growth
  const d = state.doctor
  const p = state.prune
  const y0 = PAD
  const cardH = 252
  const gw = 286
  const hx = PAD + gw + 12
  const hw = CW - gw - 12
  let body = ''

  // ---- Growth card ----
  const gx = PAD
  body += rrect(gx, y0, gw, cardH, 14, P.card, P.line)
  body += text(gx + 16, y0 + 26, '成长快照', { size: 14, weight: 600 })
  body += text(gx + gw - 16, y0 + 26, '最近 ' + r.days + ' 天', { size: 11, fill: P.muted, anchor: 'end' })
  const rt = rateTone(g.recurrence_rate)
  body += recurrenceRing(gx + 66, y0 + 98, 36, 11, g.recurrence_rate)
  const rx = gx + 120
  const rw = gx + gw - 16 - rx
  body += text(rx, y0 + 72, '纠正 ' + g.corrections_total + ' · 复发 ' + g.recurrences, { size: 12.5, weight: 600 })
  const prev = g.previous_window || { corrections_total: 0, recurrences: 0, recurrence_rate: null }
  const prevHead = prev.corrections_total === 0 ? '上一窗口：无基线' : '上一窗口：' + fmtPct(prev.recurrence_rate)
  const prevSub = prev.corrections_total === 0 ? '' : prev.corrections_total + ' 次纠正 · ' + prev.recurrences + ' 次复发'
  body += paragraph(rx, y0 + 90, [prevHead, clipLine(prevSub, rw, 11)], { size: 11, fill: P.muted, lineH: 15 })
  body += text(rx, y0 + 128, '窗口 ' + shortDate(r.window_start) + ' → ' + shortDate(r.window_end), { size: 10.5, fill: P.faint })
  body += text(rx, y0 + 145, clipLine('规则库 ' + r.totals.rules_total + ' 条 · ' + r.totals.rules_active + ' 生效 / ' + r.totals.rules_disabled + ' 停用', rw, 10.5), { size: 10.5, fill: P.faint })
  body += line(gx + 16, y0 + 164, gx + gw - 16, y0 + 164, P.line, 1)
  body += text(gx + 16, y0 + 184, '复发最多', { size: 10.5, fill: P.muted })
  if (g.top_recurring.length > 0) {
    const top = g.top_recurring[0]
    body += text(gx + gw - 16, y0 + 184, '×' + top.count, { size: 12, weight: 700, fill: rt.color === P.muted ? P.warn : rt.color, anchor: 'end' })
    body += text(gx + 16, y0 + 202, top.rule_id + ' [' + stateLabel(top.state) + ']', { size: 11.5, weight: 600, fill: P.accent })
    body += paragraph(gx + 16, y0 + 219, wrapText(top.text, gw - 32, 12, 2), { size: 12, lineH: 16 })
  } else {
    body += text(gx + 16, y0 + 208, '当前窗口还没有复发记录。', { size: 11.5, fill: P.muted })
  }

  // ---- Health card ----
  body += rrect(hx, y0, hw, cardH, 14, P.card, P.line)
  body += text(hx + 16, y0 + 26, '健康摘要', { size: 14, weight: 600 })
  body += text(hx + hw - 16, y0 + 26, '检查与建议', { size: 11, fill: P.muted, anchor: 'end' })
  const docTone = d.ok ? { color: P.ok, soft: P.okSoft } : { color: P.danger, soft: P.dangerSoft }
  body += rrect(hx + 16, y0 + 40, hw - 32, 28, 14, docTone.soft, docTone.color)
  body += text(hx + hw / 2, y0 + 59, (d.ok ? '检查通过' : '需要检查') + ' · ' + d.counts.errors + ' 错误 · ' + d.counts.warnings + ' 警告', { size: 12, weight: 600, fill: docTone.color, anchor: 'middle' })

  const buckets = [
    { label: '高复发规则', value: p.high_recurrence.items.length, sub: '窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次' },
    { label: '候选积压', value: p.pending_candidates.items.length, sub: '超过 ' + p.thresholds.candidate_days + ' 天未处理' },
    { label: '近似重复', value: p.near_duplicates.items.length, sub: 'Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard },
    { label: '预算提醒', value: p.budget.items.length, sub: '规则数或注入块大小' },
  ]
  const tileW = (hw - 32 - 10) / 2
  const tileH = 72
  buckets.forEach(function (b, i) {
    const tx = hx + 16 + (i % 2) * (tileW + 10)
    const ty = y0 + 80 + Math.floor(i / 2) * (tileH + 10)
    const flagged = b.value > 0
    body += rrect(tx, ty, tileW, tileH, 10, P.cardHi, P.line)
    body += text(tx + 12, ty + 21, b.label, { size: 11, fill: P.muted })
    body += circle(tx + tileW - 15, ty + 17, 3, flagged ? P.warn : P.ok)
    body += text(tx + 12, ty + 48, String(b.value), { size: 23, weight: 700, fill: flagged ? P.warn : P.ink })
    body += text(tx + 12, ty + 64, clipLine(b.sub, tileW - 24, 9.5), { size: 9.5, fill: P.faint })
  })

  const alt =
    '成长快照：最近 ' +
    r.days +
    ' 天纠正 ' +
    g.corrections_total +
    ' 次、复发 ' +
    g.recurrences +
    ' 次，复发率 ' +
    fmtPct(g.recurrence_rate) +
    '。健康摘要：doctor ' +
    (d.ok ? '正常' : '有问题') +
    '，' +
    d.counts.errors +
    ' 个错误，' +
    d.counts.warnings +
    ' 个警告；四桶建议 ' +
    (buckets[0].value + buckets[1].value + buckets[2].value + buckets[3].value) +
    ' 条。'
  return block('gfx-pulse', alt, PAD * 2 + cardH, body)
}

function activityBlock(state, key) {
  const r = state.report
  const y0 = PAD
  const colW = (CW - 32 - 20) / 2
  const max = Math.max.apply(
    null,
    [1].concat(
      ACTIVITY.map(function (a) {
        return Number(r.activity[a[0]]) || 0
      }),
    ),
  )
  let body = ''
  body += text(PAD + 16, y0 + 24, '窗口内活动', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '最近 ' + r.days + ' 天 · 事件总数 ' + r.totals.events_total, { size: 11, fill: P.muted, anchor: 'end' })
  ACTIVITY.forEach(function (def, i) {
    const col = i < 5 ? 0 : 1
    const row = i % 5
    const cx = PAD + 16 + col * (colW + 20)
    const ry = y0 + 52 + row * 23
    const v = Number(r.activity[def[0]]) || 0
    const trackX = cx + 66
    const trackW = colW - 66 - 34
    body += text(cx, ry, def[1], { size: 11.5, fill: P.muted })
    body += rrect(trackX, ry - 8.5, trackW, 8, 4, P.track)
    if (v > 0) body += rrect(trackX, ry - 8.5, Math.max(6, (v / max) * trackW), 8, 4, P.accent)
    body += text(cx + colW, ry, String(v), { size: 12, weight: 600, fill: v > 0 ? P.ink : P.faint, anchor: 'end' })
  })
  const alt =
    '窗口内活动：' +
    ACTIVITY.map(function (def) {
      return def[1] + ' ' + (Number(r.activity[def[0]]) || 0)
    }).join('，') +
    '。'
  return block(key || 'gfx-activity', alt, PAD * 2 + 160, body)
}

function categoriesBlock(state) {
  const r = state.report
  const y0 = PAD
  const cats = r.categories || {}
  const max = Math.max(
    1,
    CATS.reduce(function (m, c) {
      return Math.max(m, (cats[c] && cats[c].total) || 0)
    }, 0),
  )
  const trackX = PAD + 56
  const trackW = CW - 32 - 56 - 112
  let body = ''
  body += text(PAD + 16, y0 + 24, '规则分类分布', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '规则库 ' + r.totals.rules_total + ' 条', { size: 11, fill: P.muted, anchor: 'end' })
  CATS.forEach(function (cat, i) {
    const c = cats[cat] || { active: 0, disabled: 0, total: 0 }
    const ry = y0 + 54 + i * 23
    body += text(PAD + 16, ry, catName(cat), { size: 11.5 })
    body += rrect(trackX, ry - 8.5, trackW, 8, 4, P.track)
    const aw = ((Number(c.active) || 0) / max) * trackW
    const dw = ((Number(c.disabled) || 0) / max) * trackW
    if (aw > 0) body += rrect(trackX, ry - 8.5, Math.max(5, aw), 8, 4, P.accent)
    if (dw > 0) body += rrect(trackX + aw, ry - 8.5, Math.max(5, dw), 8, 4, P.grey)
    body += text(PAD + CW - 16, ry, '生效 ' + c.active + ' · 停用 ' + c.disabled, { size: 10.5, fill: P.muted, anchor: 'end' })
  })
  const alt =
    '规则分类分布：' +
    CATS.map(function (cat) {
      const c = cats[cat] || { active: 0, disabled: 0 }
      return catName(cat) + ' 生效 ' + c.active + '、停用 ' + c.disabled
    }).join('，') +
    '。'
  return block('gfx-categories', alt, PAD + 196 + 20, body)
}

function syncBlock(state) {
  const r = state.report
  const targets = r.sync_targets || []
  const docTargets = (state.doctor && state.doctor.targets) || []
  const y0 = PAD
  let body = ''
  body += text(PAD + 16, y0 + 24, '同步目标', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '来自最近 sync 事件', { size: 11, fill: P.muted, anchor: 'end' })
  if (targets.length === 0) {
    body += text(PAD + 16, y0 + 54, '还没有 sync 记录。运行 tailor sync --target dsh 后，这里会显示目标文件与注入预算。', { size: 11.5, fill: P.muted })
    return block('gfx-sync', '同步目标：还没有 sync 记录。', PAD + 70 + PAD, body)
  }
  const firstRy = y0 + 52
  targets.forEach(function (t, i) {
    const ry = firstRy + i * 66
    const doc =
      docTargets.filter(function (d) {
        return d.target === t.target && d.scope === t.scope && (d.project_path || '') === (t.project_path || '') && d.path === t.path
      })[0] || docTargets.filter(function (d) { return d.path === t.path })[0]
    const status = doc ? doc.status : 'ok'
    let tone = P.ok
    let pct = null
    if (doc && doc.budget_bytes > 0) pct = Math.min(100, Math.round((doc.block_bytes / doc.budget_bytes) * 100))
    if (status !== 'ok') tone = P.danger
    else if (pct !== null && pct >= 85) tone = P.danger
    else if (pct !== null && pct >= 60) tone = P.warn
    body += circle(PAD + 22, ry - 4, 3, tone)
    body += text(PAD + 32, ry, t.target + ' · ' + scopeText(t.scope, t.project_path), { size: 12.5, weight: 600 })
    body += text(PAD + CW - 16, ry, '窗口内写入 ' + t.writes_in_window + (doc ? ' · ' + statusLabel(status) : ''), { size: 11, fill: status === 'ok' ? P.muted : P.danger, anchor: 'end' })
    const bx = PAD + 32
    const bw = CW - 32 - 32 - 176
    body += rrect(bx, ry + 7, bw, 8, 4, P.track)
    if (pct !== null && pct > 0) body += rrect(bx, ry + 7, Math.max(5, (pct / 100) * bw), 8, 4, tone)
    const bytesText = doc ? doc.block_bytes + ' / ' + doc.budget_bytes + ' bytes · ' + pct + '%' : '注入预算未知'
    body += text(PAD + CW - 16, ry + 16, bytesText, { size: 10.5, fill: doc ? P.muted : P.faint, anchor: 'end' })
    body += text(bx, ry + 33, clipLine('路径 ' + t.path, CW - 48, 10.5), { size: 10.5, fill: P.faint })
    body += text(bx, ry + 48, '最近写入 ' + fmtTime(t.last_written_at) + ' · 规则 ' + t.last_rules_count + ' / legacy ' + t.last_legacy_count, { size: 10.5, fill: P.faint })
  })
  const lastRy = firstRy + (targets.length - 1) * 66
  const h = lastRy + 48 + PAD + 14
  const alt =
    '同步目标 ' +
    targets.length +
    ' 个：' +
    targets
      .map(function (t) {
        return t.target + ' ' + scopeText(t.scope, t.project_path) + '，窗口内写入 ' + t.writes_in_window + ' 次'
      })
      .join('；') +
    '。'
  return block('gfx-sync', alt, h, body)
}

export function overviewGraphics(state) {
  return [kpiBlock(state), pulseBlock(state), activityBlock(state, 'gfx-activity'), categoriesBlock(state), syncBlock(state)]
}

// ---------------------------------------------------------------------------
// Rules block
// ---------------------------------------------------------------------------

function rulesBlock(state, filtered) {
  const y0 = PAD
  const active = filtered.filter(function (r) { return r.state === 'active' }).length
  const disabled = filtered.filter(function (r) { return r.state === 'disabled' }).length
  let body = ''
  body += rrect(PAD, y0, CW, 204, 14, P.card, P.line)
  body += text(PAD + 16, y0 + 24, '规则分布', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '显示 ' + filtered.length + ' / ' + state.rules.length + ' 条规则', { size: 11, fill: P.muted, anchor: 'end' })
  const cx = PAD + 70
  const cy = y0 + 98
  body += donut(cx, cy, 36, 11, [{ value: active, color: P.accent }, { value: disabled, color: P.grey }], String(filtered.length), '条规则')
  body += circle(cx - 30, y0 + 160, 3, P.accent)
  body += text(cx - 22, y0 + 163, '生效 ' + active, { size: 11, fill: P.muted })
  body += circle(cx - 30, y0 + 177, 3, P.grey)
  body += text(cx - 22, y0 + 180, '已停用 ' + disabled, { size: 11, fill: P.muted })

  const byCat = {}
  filtered.forEach(function (r) {
    const c = r.category || 'project'
    if (!byCat[c]) byCat[c] = { active: 0, disabled: 0 }
    if (r.state === 'active') byCat[c].active += 1
    else if (r.state === 'disabled') byCat[c].disabled += 1
  })
  const max = Math.max(
    1,
    CATS.reduce(function (m, c) {
      const v = byCat[c] ? byCat[c].active + byCat[c].disabled : 0
      return Math.max(m, v)
    }, 0),
  )
  const rx = PAD + 150
  const trackX = rx + 36
  const trackW = PAD + CW - 16 - 112 - trackX
  CATS.forEach(function (cat, i) {
    const c = byCat[cat] || { active: 0, disabled: 0 }
    const ry = y0 + 70 + i * 22
    body += text(rx, ry, catName(cat), { size: 11.5, fill: c.active + c.disabled > 0 ? P.ink : P.faint })
    body += rrect(trackX, ry - 8.5, trackW, 8, 4, P.track)
    const aw = (c.active / max) * trackW
    const dw = (c.disabled / max) * trackW
    if (aw > 0) body += rrect(trackX, ry - 8.5, Math.max(5, aw), 8, 4, P.accent)
    if (dw > 0) body += rrect(trackX + aw, ry - 8.5, Math.max(5, dw), 8, 4, P.grey)
    body += text(PAD + CW - 16, ry, c.active + ' 生效 · ' + c.disabled + ' 停用', { size: 10.5, fill: P.muted, anchor: 'end' })
  })
  const alt = '规则分布：显示 ' + filtered.length + ' 条（' + active + ' 生效、' + disabled + ' 已停用）；' +
    CATS.map(function (c) {
      const v = byCat[c] || { active: 0, disabled: 0 }
      return catName(c) + ' ' + (v.active + v.disabled)
    }).join('，') + '。'
  return block('gfx-rules', alt, PAD + 204 + PAD, body)
}

export function rulesGraphics(state, filtered) {
  return [rulesBlock(state, filtered)]
}

// ---------------------------------------------------------------------------
// Growth blocks
// ---------------------------------------------------------------------------

function growthGaugeBlock(state) {
  const r = state.report
  const g = r.growth
  const prev = g.previous_window || { corrections_total: 0, recurrences: 0, recurrence_rate: null }
  const y0 = PAD
  let body = ''
  body += rrect(PAD, y0, CW, 148, 14, P.card, P.line)
  body += text(PAD + 16, y0 + 24, '成长与复发', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '窗口 ' + shortDate(r.window_start) + ' → ' + shortDate(r.window_end) + ' · 最近 ' + r.days + ' 天', { size: 11, fill: P.muted, anchor: 'end' })
  body += recurrenceRing(PAD + 72, y0 + 92, 38, 12, g.recurrence_rate)
  const tiles = [
    { label: '窗口内纠正', value: String(g.corrections_total), sub: '最近 ' + r.days + ' 天', tone: P.blue, fill: P.ink },
    { label: '复发', value: String(g.recurrences), sub: '命中 active 规则的纠正', tone: P.warn, fill: P.ink },
    { label: '上一窗口复发率', value: fmtPct(prev.recurrence_rate), sub: prev.corrections_total === 0 ? '无基线' : prev.corrections_total + ' 次纠正 · ' + prev.recurrences + ' 次复发', tone: rateTone(prev.recurrence_rate).color, fill: prev.recurrence_rate === null || prev.recurrence_rate === undefined ? P.muted : rateTone(prev.recurrence_rate).color },
  ]
  const tx0 = PAD + 160
  const tw = (CW - 160 - 16 - 2 * 10) / 3
  tiles.forEach(function (t, i) {
    const x = tx0 + i * (tw + 10)
    const y = y0 + 46
    body += rrect(x, y, tw, 86, 10, P.cardHi, P.line)
    body += circle(x + 16, y + 17, 3, t.tone)
    body += text(x + 26, y + 21, t.label, { size: 11, fill: P.muted })
    body += text(x + 12, y + 52, t.value, { size: 24, weight: 700, fill: t.fill })
    body += text(x + 12, y + 71, clipLine(t.sub, tw - 24, 10), { size: 10, fill: P.faint })
  })
  const alt = '成长与复发：最近 ' + r.days + ' 天纠正 ' + g.corrections_total + ' 次，复发 ' + g.recurrences + ' 次，复发率 ' + fmtPct(g.recurrence_rate) + '；上一窗口复发率 ' + fmtPct(prev.recurrence_rate) + '。'
  return block('gfx-growth-gauge', alt, PAD + 148 + PAD, body)
}

function topRecurringBlock(state) {
  const g = state.report.growth
  const y0 = PAD
  let body = ''
  body += text(PAD + 16, y0 + 24, '复发最多的规则', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, 'Top ' + g.top_recurring.length + ' · 只读', { size: 11, fill: P.muted, anchor: 'end' })
  const items = (g.top_recurring || []).slice(0, 10)
  if (items.length === 0) {
    body += text(PAD + 16, y0 + 54, '当前窗口还没有复发记录。', { size: 11.5, fill: P.muted })
    return block('gfx-top', '复发最多的规则：当前窗口还没有复发记录。', PAD + 70 + PAD, body)
  }
  const max = Math.max.apply(
    null,
    [1].concat(
      items.map(function (it) {
        return Number(it.count) || 0
      }),
    ),
  )
  let cursor = y0 + 50
  items.slice().forEach(function (item) {
    const lines = wrapText(item.text, CW - 32, 11.5, 2)
    body += text(PAD + 16, cursor, item.rule_id, { size: 12.5, weight: 700, fill: P.accent })
    let bx = PAD + 16 + measure(item.rule_id, 12.5) + 8
    const badge = '[' + stateLabel(item.state) + ']'
    body += text(bx, cursor, badge, { size: 11, fill: item.state === 'active' ? P.ok : P.muted })
    bx += measure(badge, 11) + 8
    const meta = [item.category ? catName(item.category) : '', item.scope ? scopeText(item.scope, item.project_path) : ''].filter(Boolean).join(' · ')
    if (meta) body += text(bx, cursor, clipLine(meta, PAD + CW - 16 - bx - 48, 11), { size: 11, fill: P.muted })
    body += text(PAD + CW - 16, cursor, '× ' + item.count, { size: 13, weight: 700, fill: P.warn, anchor: 'end' })
    const barY = cursor + 10
    const bw = CW - 32
    body += rrect(PAD + 16, barY, bw, 8, 4, P.track)
    body += rrect(PAD + 16, barY, Math.max(6, ((Number(item.count) || 0) / max) * bw), 8, 4, P.accent)
    body += paragraph(PAD + 16, cursor + 36, lines, { size: 11.5, lineH: 16 })
    cursor += 36 + (lines.length - 1) * 16 + 22
  })
  const h = cursor + PAD - 8
  const alt =
    '复发最多的规则：' +
    items
      .map(function (it) {
        return it.rule_id + ' 复发 ' + it.count + ' 次（' + stateLabel(it.state) + '）'
      })
      .join('；') +
    '。'
  return block('gfx-top', alt, h, body)
}

export function growthGraphics(state) {
  return [growthGaugeBlock(state), activityBlock(state, 'gfx-activity'), topRecurringBlock(state)]
}

// ---------------------------------------------------------------------------
// Health blocks
// ---------------------------------------------------------------------------

function doctorBlock(state) {
  const d = state.doctor
  const y0 = PAD
  const tone = d.ok ? { color: P.ok, soft: P.okSoft } : { color: P.danger, soft: P.dangerSoft }
  let body = ''
  body += rrect(PAD, y0, CW, 118, 14, P.card, P.line)
  body += text(PAD + 16, y0 + 24, 'Doctor 状态', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '只读检查，不自动修复', { size: 11, fill: P.muted, anchor: 'end' })
  const bx = PAD + 16
  const by = y0 + 40
  const bw = CW - 32
  body += rrect(bx, by, bw, 64, 12, P.cardHi, P.line)
  const ccx = bx + 34
  const ccy = by + 32
  body += circle(ccx, ccy, 18, tone.soft, tone.color, 1.5)
  if (d.ok) {
    body += '<path d="M ' + rnd(ccx - 7) + ' ' + rnd(ccy) + ' l 5 6 l 10 -12" fill="none" stroke="' + tone.color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
  } else {
    body += line(ccx, ccy - 8, ccx, ccy + 2, tone.color, 3)
    body += circle(ccx, ccy + 8, 2, tone.color)
  }
  body += text(bx + 66, by + 30, (d.ok ? '检查通过' : '需要检查'), { size: 16, weight: 700, fill: tone.color })
  const countsLine = '错误 ' + d.counts.errors + ' · 警告 ' + d.counts.warnings + ' · 生效 ' + d.counts.active_rules + ' / ' + d.counts.rules + ' 条规则 · 候选 ' + d.counts.candidates + ' · legacy ' + d.counts.legacy + ' · 事件 ' + d.counts.events
  body += text(bx + 66, by + 50, clipLine(countsLine, bw - 66 - 14, 10.5), { size: 10.5, fill: P.muted })
  const alt = 'Doctor 状态：' + (d.ok ? '正常' : '有问题') + '，错误 ' + d.counts.errors + ' 个，警告 ' + d.counts.warnings + ' 个，事件 ' + d.counts.events + ' 条。'
  return block('gfx-doctor', alt, PAD + 118 + PAD, body)
}

function bucketsBlock(state) {
  const p = state.prune
  const y0 = PAD
  const warnKB = Math.round((p.thresholds.dsh_block_warn_bytes || 0) / 1024)
  const tiles = [
    { label: '高复发规则', value: p.high_recurrence.items.length, sub: '窗口内复发 ≥ ' + p.thresholds.recurrence_min + ' 次' },
    { label: '候选积压', value: p.pending_candidates.items.length, sub: '超过 ' + p.thresholds.candidate_days + ' 天未处理' },
    { label: '近似重复', value: p.near_duplicates.items.length, sub: 'Jaccard ≥ ' + p.thresholds.near_duplicate_jaccard },
    { label: '预算提醒', value: p.budget.items.length, sub: 'active > ' + p.thresholds.max_active_rules + ' 或块 ≥ ' + warnKB + ' KB' },
  ]
  let body = ''
  body += rrect(PAD, y0, CW, 132, 14, P.card, P.line)
  body += text(PAD + 16, y0 + 24, '四桶建议', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '只读建议，不自动停用 / 合并 / 删除 / 恢复', { size: 11, fill: P.muted, anchor: 'end' })
  const tw = (CW - 32 - 3 * 10) / 4
  tiles.forEach(function (t, i) {
    const x = PAD + 16 + i * (tw + 10)
    const y = y0 + 40
    const flagged = t.value > 0
    body += rrect(x, y, tw, 78, 10, P.cardHi, P.line)
    body += text(x + 12, y + 20, t.label, { size: 11, fill: P.muted })
    body += circle(x + tw - 15, y + 16, 3, flagged ? P.warn : P.ok)
    body += text(x + 12, y + 50, String(t.value), { size: 26, weight: 700, fill: flagged ? P.warn : P.ink })
    body += text(x + 12, y + 68, clipLine(t.sub, tw - 24, 9.5), { size: 9.5, fill: P.faint })
  })
  const alt = '四桶建议：' + tiles.map(function (t) { return t.label + ' ' + t.value }).join('，') + '。'
  return block('gfx-buckets', alt, PAD + 132 + PAD, body)
}

function targetsBlock(state) {
  const targets = (state.doctor && state.doctor.targets) || []
  const y0 = PAD
  let body = ''
  body += text(PAD + 16, y0 + 24, '同步目标 · 注入预算', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, targets.length + ' 个目标', { size: 11, fill: P.muted, anchor: 'end' })
  if (targets.length === 0) {
    body += text(PAD + 16, y0 + 54, '没有需要检查的同步目标。', { size: 11.5, fill: P.muted })
    return block('gfx-targets', '同步目标检查：没有需要检查的同步目标。', PAD + 70 + PAD, body)
  }
  const firstRy = y0 + 54
  let altParts = []
  targets.forEach(function (tg, i) {
    const ry = firstRy + i * 60
    const pct = tg.budget_bytes > 0 ? Math.min(100, Math.round((tg.block_bytes / tg.budget_bytes) * 100)) : 0
    let tone = P.ok
    if (tg.status !== 'ok' || pct >= 85) tone = P.danger
    else if (pct >= 60) tone = P.warn
    body += circle(PAD + 22, ry - 4, 3, tone)
    body += text(PAD + 32, ry, tg.target + ' · ' + scopeText(tg.scope, tg.project_path), { size: 12.5, weight: 600 })
    body += text(PAD + CW - 16, ry, statusLabel(tg.status), { size: 11.5, weight: 600, fill: tg.status === 'ok' ? P.ok : P.danger, anchor: 'end' })
    const bx = PAD + 32
    const bw = CW - 32 - 32 - 196
    body += rrect(bx, ry + 7, bw, 8, 4, P.track)
    if (pct > 0) body += rrect(bx, ry + 7, Math.max(5, (pct / 100) * bw), 8, 4, tone)
    body += text(PAD + CW - 16, ry + 16, tg.block_bytes + ' / ' + tg.budget_bytes + ' bytes · ' + pct + '%', { size: 10.5, fill: tone === P.ok ? P.muted : tone, anchor: 'end' })
    body += text(bx, ry + 33, clipLine(tg.path, CW - 48, 10.5), { size: 10.5, fill: P.faint })
    altParts.push(tg.target + ' ' + statusLabel(tg.status) + '，注入块 ' + Math.round((tg.block_bytes / 1024) * 10) / 10 + ' KB，占预算 ' + pct + '%')
  })
  const lastRy = firstRy + (targets.length - 1) * 60
  const h = lastRy + 33 + PAD + 16
  const alt = '同步目标注入预算：' + altParts.join('；') + '。'
  return block('gfx-targets', alt, h, body)
}

export function healthGraphics(state) {
  return [doctorBlock(state), bucketsBlock(state), targetsBlock(state)]
}

// ---------------------------------------------------------------------------
// Manual (personal AI manual / profile) block
// ---------------------------------------------------------------------------

function manualBlock(state) {
  const pr = state.profile
  const totals = pr.totals
  const y0 = PAD
  let body = ''
  body += rrect(PAD, y0, CW, 204, 14, P.card, P.line)
  body += text(PAD + 16, y0 + 24, '个人 AI 规则库', { size: 14, weight: 600 })
  body += text(PAD + CW - 16, y0 + 24, '仅全局 active · ' + totals.active_global_rules + ' 条', { size: 11, fill: P.muted, anchor: 'end' })
  const cx = PAD + 70
  const cy = y0 + 98
  body += donut(cx, cy, 36, 11, [{ value: totals.manual, color: P.accent }, { value: totals.corrections, color: P.blue }], String(totals.active_global_rules), '全局规则')
  body += circle(cx - 30, y0 + 160, 3, P.accent)
  body += text(cx - 22, y0 + 163, '手工来源 ' + totals.manual, { size: 11, fill: P.muted })
  body += circle(cx - 30, y0 + 177, 3, P.blue)
  body += text(cx - 22, y0 + 180, '纠正来源 ' + totals.corrections, { size: 11, fill: P.muted })
  const rx = PAD + 150
  const trackX = rx + 36
  const trackW = PAD + CW - 16 - 70 - trackX
  const counts = CATS.map(function (cat) {
    return { cat: cat, n: (pr.categories[cat] || []).length }
  })
  const max = Math.max(
    1,
    counts.reduce(function (m, c) {
      return Math.max(m, c.n)
    }, 0),
  )
  counts.forEach(function (c, i) {
    const ry = y0 + 70 + i * 22
    body += text(rx, ry, catName(c.cat), { size: 11.5, fill: c.n > 0 ? P.ink : P.faint })
    body += rrect(trackX, ry - 8.5, trackW, 8, 4, P.track)
    if (c.n > 0) body += rrect(trackX, ry - 8.5, Math.max(5, (c.n / max) * trackW), 8, 4, P.accent)
    body += text(PAD + CW - 16, ry, c.n + ' 条', { size: 10.5, fill: P.muted, anchor: 'end' })
  })
  const alt = '个人 AI 规则库：全局生效规则 ' + totals.active_global_rules + ' 条，其中手工来源 ' + totals.manual + ' 条、纠正来源 ' + totals.corrections + ' 条、带原话 ' + totals.with_quote + ' 条。'
  return block('gfx-manual', alt, PAD + 204 + PAD, body)
}

export function manualGraphics(state) {
  return [manualBlock(state)]
}
