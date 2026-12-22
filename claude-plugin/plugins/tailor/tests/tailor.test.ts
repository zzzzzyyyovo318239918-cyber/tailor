import { expect, test } from 'claude-code/testing'
import fixture from './fixtures/state'

const PANE = 'tailor-pane'
const STATE_JSON = JSON.stringify(fixture)

function paneProps(surface: 'terminal' | 'desktop' = 'terminal', bodyRows = 24) {
  return {
    plugin: 'tailor',
    component: 'Pane',
    requestId: PANE,
    surface,
    viewport: { columns: 100, rows: 30 },
    props: {
      title: 'Tailor',
      isFocused: true,
      bodyColumns: 66,
      placement: 'inline',
      scroll: { offset: 0, bodyRows },
      view: {},
    },
  } as const
}

// What Claude Code passes to a ui.render hook for the band above the prompt.
function bandProps(
  surface: 'terminal' | 'desktop' = 'terminal',
  props: { hasSurvey?: boolean; isCollapsed?: boolean } = {},
) {
  return {
    plugin: 'tailor',
    component: 'AbovePrompt',
    surface,
    viewport: { columns: 100, rows: 30 },
    props: {
      hasSurvey: props.hasSurvey ?? false,
      isCollapsed: props.isCollapsed ?? false,
      isFocused: false,
      isWorking: false,
      maxRows: 12,
      bodyColumns: 95,
      scroll: { offset: 0, bodyRows: 12 },
      view: {},
    },
  } as const
}

// Registers the stubs every scenario needs: the session start event, command
// registration, the process call that reads the CLI state projection, and the
// ui calls the mod makes.
function harness(on: any, options: { stdout?: string; exitCode?: number; stderr?: string; denyFirst?: boolean }) {
  const calls: string[][] = []
  const registered: any[] = []
  const opened: any[] = []
  let processes = 0

  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', (_$: any, e: any) => {
    registered.push(e)
    return { value: undefined }
  })
  on('ui.open', (_$: any, e: any) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })
  on('process.run', (_$: any, e: any) => {
    processes += 1
    calls.push(e.argv)
    if (options.denyFirst && processes === 1) return { deny: 'spawn ENOENT' }
    return {
      value: {
        exitCode: options.exitCode ?? 0,
        stdout: options.stdout ?? STATE_JSON,
        stderr: options.stderr ?? '',
      },
    }
  })

  return { calls, registered, opened }
}

async function openTailor($: any) {
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'tailor', args: '' })
}

// Svg nodes keep their props (source, alt, width, height) but the host drops
// the element key, so tests locate a graphic by its accessible alt text.
async function svgByAlt(ui: any, re: RegExp) {
  const svgs = await ui.findAll({ type: 'Svg' })
  return svgs.find((s: any) => re.test(String(s.props.alt || '')))
}

test('session.start registers the tailor command', async ($, on) => {
  const h = harness(on, {})
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(h.registered.length).toBe(1)
  expect(h.registered[0].name).toBe('tailor')
  expect(h.registered[0].description).toMatch(/Tailor/)
})

test('command.run reads tailor ui --json and opens the read-only pane', async ($, on) => {
  const h = harness(on, {})
  await openTailor($)

  expect(h.calls).toEqual([['tailor', 'ui', '--json']])
  expect(h.opened.length).toBe(1)
  expect(h.opened[0].id).toBe(PANE)
  expect(h.opened[0].title).toBe('Tailor')
  expect(h.opened[0].focus).toBe(true)
  expect(h.opened[0].closeOnEscape).toBe(true)
  expect(h.registered[0].name).toBe('tailor')
})

test('the band above the prompt shows an entry button that opens the pane', async ($, on) => {
  const h = harness(on, {})
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const callsBefore = h.calls.length
    const openedBefore = h.opened.length
    const ui = await $.ui.mount(bandProps(surface))
    const button = await ui.find({ key: 'open-tailor' })
    expect(button).toBeDefined()
    expect(button.props.label).toBe('打开 Tailor 面板')
    expect(button.props.hotkey).toBe('7')
    expect(button.props.plain).toBe(true)
    // A one-row hint names the entry and what it is.
    expect(await ui.find({ type: 'Text', text: /只读 · 规则 \/ 成长 \/ 健康/ })).toBeDefined()

    // Pressing the entry button (digit hotkey in the terminal, a click in the
    // Desktop app) reads the state and opens the same pane as `/tailor`.
    await ui.press({ key: 'open-tailor' })
    expect(h.calls.length).toBe(callsBefore + 1)
    expect(h.calls[callsBefore]).toEqual(['tailor', 'ui', '--json'])
    expect(h.opened.length).toBe(openedBefore + 1)
    expect(h.opened[openedBefore].id).toBe(PANE)
    expect(h.opened[openedBefore].focus).toBe(true)
    expect(h.opened[openedBefore].closeOnEscape).toBe(true)
    await ui.unmount()
  }

  // The pane the band button opened renders the projection the CLI returned.
  const pane = await $.ui.mount(paneProps())
  expect(await pane.find({ type: 'Text', text: '生效规则' })).toBeDefined()
  expect(await pane.find({ key: 'tab-overview' })).toBeDefined()
  await pane.unmount()

  // `/tailor` still works alongside the button.
  await $.command.run({ command: 'tailor', args: '' })
  expect(h.calls.length).toBe(3)
  expect(h.opened.length).toBe(3)
})

test('the band entry yields to a survey and keeps later mods drawing (pre-2.1.323 band)', async ($, on) => {
  harness(on, {})
  // Stand-in for what a later mod in the shared band would have drawn.
  on('ui.render', { plugin: 'tailor' }, () => ({ type: 'Text', props: {}, children: ['row from a later mod'] }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const survey = await $.ui.mount(bandProps('terminal', { hasSurvey: true }))
  expect(await survey.find({ key: 'open-tailor' })).toBeUndefined()
  await survey.unmount()

  const ui = await $.ui.mount(bandProps())
  expect(await ui.find({ key: 'open-tailor' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'row from a later mod' })).toBeDefined()
  await ui.unmount()
})

test('overview shows the same projection as the CLI state', async ($, on) => {
  harness(on, {})
  await openTailor($)

  // Terminal keeps the line-based layout: every figure is a Text node.
  const term = await $.ui.mount(paneProps('terminal'))
  expect(await term.find({ type: 'Text', text: /Make every AI suit you/ })).toBeDefined()
  expect(await term.find({ type: 'Text', text: /只读面板 · 不会修改规则/ })).toBeDefined()
  expect(await term.find({ type: 'Text', text: /待定候选/ })).toBeDefined()
  expect(await term.find({ type: 'Text', text: '生效规则' })).toBeDefined()
  expect(await term.find({ type: 'Text', text: '已停用' })).toBeDefined()
  expect(await term.find({ type: 'Text', text: '100.0%' })).toBeDefined()
  expect(await term.find({ type: 'Text', text: /2 次复发 \/ 2 次纠正/ })).toBeDefined()
  expect(await term.find({ type: 'Text', text: /● dsh · 全局/ })).toBeDefined()
  expect(await term.find({ type: 'Text', text: /还没有 sync 记录/ })).toBeUndefined()
  expect(await term.find({ key: 'tab-overview' })).toBeDefined()
  expect(await term.find({ key: 'refresh' })).toBeDefined()
  expect(await term.findAll({ type: 'Svg' })).toHaveLength(0)
  await term.unmount()

  // Desktop draws the same state as Svg graphics cards plus host controls.
  const ui = await $.ui.mount(paneProps('desktop'))
  expect(await ui.find({ type: 'Text', text: /Make every AI suit you/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /只读面板 · 不会修改规则/ })).toBeDefined()
  expect(await ui.find({ key: 'tab-overview' })).toBeDefined()
  expect(await ui.find({ key: 'refresh' })).toBeDefined()
  expect(await ui.find({ key: 'go-growth' })).toBeDefined()
  expect(await ui.find({ key: 'go-health' })).toBeDefined()

  const svgs = await ui.findAll({ type: 'Svg' })
  expect(svgs.length).toBeGreaterThanOrEqual(5)
  expect(await svgByAlt(ui, /^关键指标/)).toBeDefined()
  expect(await svgByAlt(ui, /^成长快照/)).toBeDefined()
  expect(await svgByAlt(ui, /^窗口内活动/)).toBeDefined()
  expect(await svgByAlt(ui, /^规则分类分布/)).toBeDefined()
  expect(await svgByAlt(ui, /^同步目标 1 个/)).toBeDefined()
  const kpi = await svgByAlt(ui, /^关键指标/)
  expect(kpi.props.source).toMatch(/^<svg /)
  expect(kpi.props.source).toContain('100.0%')
  expect(kpi.props.source).toContain('生效规则')
  expect(kpi.props.source).toContain('待定候选')
  expect(kpi.props.width).toBeGreaterThan(300)
  expect(kpi.props.height).toBeGreaterThan(60)
  expect(kpi.props.alt).toMatch(/关键指标/)
  const pulse = await svgByAlt(ui, /^成长快照/)
  expect(pulse.props.alt).toContain('健康摘要')
  expect(pulse.props.source).toContain('100.0%')
  expect(pulse.props.source).toContain('复发率')
  expect(pulse.props.source).toContain('成长快照')
  expect(pulse.props.source).toContain('Lead with the conclusion first.')
  const sync = await svgByAlt(ui, /^同步目标 1 个/)
  expect(sync.props.source).toContain('AGENTS.md')
  expect(sync.props.source).toContain('全局')
  expect(sync.props.alt).toContain('窗口内写入 1 次')

  // The overview action buttons switch tabs like the tab bar does.
  await ui.press({ key: 'go-growth' })
  expect(await svgByAlt(ui, /^成长与复发/)).toBeDefined()
  await ui.press({ key: 'tab-overview' })
  expect(await svgByAlt(ui, /^关键指标/)).toBeDefined()
  await ui.unmount()
})

test('desktop pane draws the graphics dashboard on every tab', async ($, on) => {
  harness(on, {})
  await openTailor($)

  const ui = await $.ui.mount(paneProps('desktop'))

  await ui.press({ key: 'tab-rules' })
  expect(await ui.find({ type: 'Text', text: '显示 2 / 2 条规则' })).toBeDefined()
  const rules = await svgByAlt(ui, /^规则分布/)
  expect(rules).toBeDefined()
  expect(rules.props.source).toContain('显示 2 / 2 条规则')
  expect(rules.props.source).toContain('生效 1')
  expect(rules.props.source).toContain('已停用 1')
  expect(rules.props.source).toContain('沟通')
  expect(rules.props.source).toContain('流程')
  await ui.input({ key: 'rule-search', text: 'option' })
  const filtered = await svgByAlt(ui, /^规则分布/)
  expect(filtered).toBeDefined()
  expect(filtered.props.source).toContain('显示 1 / 2 条规则')
  expect(filtered.props.source).toContain('沟通')
  expect(filtered.props.source).toContain('生效 0')
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeUndefined()
  await ui.press({ key: 'rule-reset' })

  await ui.press({ key: 'tab-growth' })
  const gauge = await svgByAlt(ui, /^成长与复发/)
  expect(gauge).toBeDefined()
  expect(await svgByAlt(ui, /^窗口内活动/)).toBeDefined()
  const top = await svgByAlt(ui, /^复发最多的规则/)
  expect(top).toBeDefined()
  expect(gauge.props.alt).toMatch(/成长与复发/)
  expect(gauge.props.source).toContain('100.0%')
  expect(top.props.source).toContain('r-0001')
  expect(top.props.source).toContain('Lead with the conclusion first.')
  // Line-based extras stay visible below the graphics.
  expect(await ui.find({ type: 'Text', text: /高复发规则（只读建议）/ })).toBeDefined()
  // No stale line-based stat rows duplicate the graphics.
  expect(await ui.find({ key: 'g-recurrences' })).toBeUndefined()

  await ui.press({ key: 'tab-health' })
  const doctor = await svgByAlt(ui, /^Doctor 状态/)
  expect(doctor).toBeDefined()
  expect(await svgByAlt(ui, /^四桶建议/)).toBeDefined()
  expect(await svgByAlt(ui, /^同步目标注入预算/)).toBeDefined()
  expect(doctor.props.alt).toMatch(/Doctor 状态：正常/)
  expect(await ui.find({ key: 'h-doctor' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'dsh · 全局 · 正常' })).toBeDefined()

  await ui.press({ key: 'tab-manual' })
  const manual = await svgByAlt(ui, /^个人 AI 规则库/)
  expect(manual).toBeDefined()
  expect(manual.props.source).toContain('手工')
  expect(manual.props.source).toContain('流程')
  expect(await ui.find({ key: 'm-global' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Personal AI Manual/ })).toBeDefined()

  await ui.press({ key: 'tab-overview' })
  expect(await svgByAlt(ui, /^关键指标/)).toBeDefined()
  await ui.unmount()
})

test('small Desktop panes retain the entire manual and its footer in native scroll order', async ($, on) => {
  const data = JSON.parse(STATE_JSON)
  const entries = Array.from({ length: 30 }, (_, i) => ({
    ...data.profile.categories.workflow[0], id: 'workflow-' + i, text: 'Entry ' + i,
  }))
  data.profile.categories.workflow = entries
  data.profile.totals.active_global_rules = entries.length
  harness(on, { stdout: JSON.stringify(data) })
  await openTailor($)
  for (const [rows, offset] of [[16, 0], [24, 12], [47, 13], [47, 25]]) {
    const pane = paneProps('desktop', rows)
    const ui = await $.ui.mount({ ...pane, props: { ...pane.props, scroll: { offset, bodyRows: rows } } })
    await ui.press({ key: 'tab-manual' })
    const slot = await ui.find({ key: 'gfx-manual-slot' })
    const graphic = await ui.find({ type: 'Svg' })
    expect(slot?.props.flexShrink).toBe(0)
    expect(slot?.props.minHeight).toBe(Math.ceil(Number(graphic?.props.height) / 20))
    expect(await ui.find({ type: 'Text', text: 'Entry 0' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Entry 29' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /输出 · output/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /边界 · boundary/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /项目 · project/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /只读面板 · 不会修改规则/ })).toBeDefined()
    await ui.unmount()
  }
})

test('desktop tab bar uses host button variants when Svg is available', async ($, on) => {
  harness(on, {})
  await openTailor($)
  const ui = await $.ui.mount(paneProps('desktop'))

  const active = await ui.find({ key: 'tab-overview' })
  expect(active.props.variant).toBe('primary')
  expect(active.props.label).toBe('总览')
  const idle = await ui.find({ key: 'tab-rules' })
  expect(idle.props.variant).toBe('secondary')
  expect(idle.props.label).toBe('规则')
  await ui.unmount()
})

test('overview and growth arcs use the reported fraction, shortcuts replace stale filters', async ($, on) => {
  const data = JSON.parse(STATE_JSON)
  data.doctor.ok = false
  data.doctor.counts.errors = 1
  data.report.growth.corrections_total = 8
  data.report.growth.recurrence_rate = 0.25
  harness(on, { stdout: JSON.stringify(data) })
  await openTailor($)
  const ui = await $.ui.mount(paneProps('desktop'))
  for (const [tab, alt] of [['overview', /^成长快照/], ['growth', /^成长与复发/]] as const) {
    await ui.press({ key: 'tab-' + tab })
    const chart = await svgByAlt(ui, alt)
    const arc = chart.props.source.match(/stroke-dasharray="([0-9.]+) ([0-9.]+)"/)
    expect(Math.round(100 * Number(arc[1]) / Number(arc[2]))).toBe(25)
  }
  await ui.press({ key: 'tab-health' })
  const health = await svgByAlt(ui, /^Doctor 状态/)
  expect(health.props.source).toContain('需要检查')
  expect(health.props.source.includes('l 5 6 l 10 -12')).toBe(false)
  await ui.press({ key: 'tab-overview' })
  await ui.press({ key: 'go-disabled' })
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeUndefined()
  await ui.input({ key: 'rule-search', text: '沟通' })
  expect(await ui.find({ type: 'Text', text: '显示 1 / 2 条规则' })).toBeDefined()
  await ui.press({ key: 'tab-overview' })
  await ui.press({ key: 'go-active' })
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeUndefined()
  await ui.unmount()
})

test('rules tab lists rules and filters by search, status, and category', async ($, on) => {
  harness(on, {})
  await openTailor($)

  const ui = await $.ui.mount(paneProps())
  await ui.press({ key: 'tab-rules' })

  expect(await ui.find({ type: 'Text', text: '显示 2 / 2 条规则' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()

  // Search narrows to the rule whose text matches.
  await ui.input({ key: 'rule-search', text: 'option' })
  expect(await ui.find({ type: 'Text', text: '显示 1 / 2 条规则' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeUndefined()

  // Reset restores both rules.
  await ui.press({ key: 'rule-reset' })
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()

  // Status select: only the disabled one.
  await ui.select({ key: 'rule-status', value: 'disabled' })
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()

  // Status select: only the active one.
  await ui.select({ key: 'rule-status', value: 'active' })
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()

  await ui.select({ key: 'rule-status', value: 'all' })
  await ui.select({ key: 'rule-cat', value: 'workflow' })
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()

  await ui.select({ key: 'rule-cat', value: 'communication' })
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()

  await ui.press({ key: 'rule-reset' })
  expect(await ui.find({ type: 'Text', text: 'r-0001' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'r-0002' })).toBeDefined()
  await ui.unmount()
})

test('growth, health, and manual tabs render their sections', async ($, on) => {
  harness(on, {})
  await openTailor($)

  const ui = await $.ui.mount(paneProps())

  await ui.press({ key: 'tab-growth' })
  expect(await ui.find({ type: 'Text', text: /复发最多的规则/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /复发的纠正 \/ 全部纠正/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Lead with the conclusion first.' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /口径说明/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /高复发规则（只读建议）/ })).toBeDefined()

  await ui.press({ key: 'tab-health' })
  expect(await ui.find({ type: 'Text', text: /Doctor 检查结果/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'dsh · 全局 · 正常' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Legacy 规则包/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Check status\./ })).toBeDefined()

  await ui.press({ key: 'tab-manual' })
  expect(await ui.find({ type: 'Text', text: /Personal AI Manual/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Lead with the conclusion first.' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /流程 · workflow/ })).toBeDefined()

  await ui.press({ key: 'tab-overview' })
  expect(await ui.find({ type: 'Text', text: '生效规则' })).toBeDefined()
  await ui.unmount()
})

test('a failed CLI call shows the error and retry recovers', async ($, on) => {
  let calls = 0
  const opened: any[] = []
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', () => ({ value: undefined }))
  on('ui.open', (_$: any, e: any) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })
  on('process.run', (_$: any, e: any) => {
    calls += 1
    if (calls === 1) {
      return { value: { exitCode: 1, stdout: '', stderr: 'tailor: store not initialized. Run `tailor init` first.\nmore detail' } }
    }
    return { value: { exitCode: 0, stdout: STATE_JSON, stderr: '' } }
  })

  await openTailor($)
  expect(opened.length).toBe(1)

  const ui = await $.ui.mount(paneProps())
  expect(await ui.find({ type: 'Text', text: '读取失败：' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /store not initialized/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /more detail/ })).toBeUndefined()
  // Tabs only render once state loaded.
  expect(await ui.find({ key: 'tab-overview' })).toBeUndefined()

  await ui.press({ key: 'retry' })
  expect(calls).toBe(2)
  expect(await ui.find({ type: 'Text', text: '读取失败：' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: '生效规则' })).toBeDefined()
  expect(await ui.find({ key: 'tab-overview' })).toBeDefined()
  await ui.unmount()
})

test('invalid JSON from the CLI is reported instead of throwing', async ($, on) => {
  const opened: any[] = []
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', () => ({ value: undefined }))
  on('ui.open', (_$: any, e: any) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'not json at all', stderr: '' } }))

  await openTailor($)
  expect(opened.length).toBe(1)
  const ui = await $.ui.mount(paneProps())
  expect(await ui.find({ type: 'Text', text: /不是有效的 JSON/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '生效规则' })).toBeUndefined()
  await ui.unmount()
})

test('falls back to tailor.cmd via cmd.exe when tailor cannot start', async ($, on) => {
  const calls: string[][] = []
  const opened: any[] = []
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', () => ({ value: undefined }))
  on('ui.open', (_$: any, e: any) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })
  on('process.run', (_$: any, e: any) => {
    calls.push(e.argv)
    if (e.argv[0] === 'tailor') return { deny: 'spawn ENOENT' }
    return { value: { exitCode: 0, stdout: STATE_JSON, stderr: '' } }
  })

  await openTailor($)
  expect(calls).toEqual([
    ['tailor', 'ui', '--json'],
    ['cmd.exe', '/d', '/s', '/c', 'tailor.cmd ui --json'],
  ])
  expect(opened.length).toBe(1)

  const ui = await $.ui.mount(paneProps())
  expect(await ui.find({ type: 'Text', text: '生效规则' })).toBeDefined()
  await ui.unmount()
})

test('when both spawn paths fail the pane explains what is missing', async ($, on) => {
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ deny: 'spawn ENOENT' }))

  await openTailor($)
  const ui = await $.ui.mount(paneProps())
  expect(await ui.find({ type: 'Text', text: /无法运行 tailor/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /tailor --version/ })).toBeDefined()
  await ui.unmount()
})
