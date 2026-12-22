# 当前任务

## 下一项：T-28 面板与真实投递可行性（范围待确认）

- 先读 [产品契约 §12.6](../PLAN.md#126-智能调度的本地预览m9t-27独立于只读面板)。M9 智能调度：T-27 本地预览可验收，T-28 等待宿主能力核验方案和独立授权。
- 确定交互入口及权限边界。保留现有只读面板（Web、DSH、Codex、Claude Code）与 Codex settings 入口。
- 设计宿主可用性检查和可靠回执关联。未加载、客户端关闭、无法确认空闲或无法关联回执时，不假定可投递或已执行。
- 确定跨重启去重和未知结果的人工核对流程。禁止自动重发、切换目标或抢占写锁。
- 交互写入、实际投递、实机测试、插件安装与环境变更按各自授权推进。

## 最近完成：UI 需求基线 v1.0（2026-12-22，文档固化）

- 已把 2026-12-21～22 多轮 UI 工程反馈整理为正式需求文档 [UI 需求基线](../UI_REQUIREMENTS.md)（12 项 UI 需求 UI-R-01～UI-R-12 + 1 项相邻体验需求 UX-R-01），并固化到 [计划 §12.8](../PLAN.md#128-ui-需求基线2026-12-22-定稿)、[工程规则](../../AGENTS.md)、[项目入口](../../PROJECT_INDEX.md)、两份 README 与 [工作队列](../ISSUES.md)（新增 T-30、T-31）。
- 现状摘要（核验于 2026-12-22）：DSH 侧栏、Codex settings、Web 只读面板与 Claude 文字版已验证；Claude 图形化待 `/reload-plugins` 后真机确认；「说明书」页滚动卡住未闭环（工作树有未提交的滚动窗口改动，未纳入本次文档 checkpoint）；统一安装/跨宿主自动匹配（UI-R-11）未实现，T-30 待范围决策。
- 本次仅文档变更（需求基线 + 计划/规则/索引/任务/队列/阶段记录）；不改代码、不改只读边界、未 push。

## 最近完成：M10 Claude Code 原生面板（2026-12-22，真机文字版 + 图形化离线验证）

- T-29 已实现：`tailor ui --json` + `claude-plugin/`（输入框上方 band 的 `7: 打开 Tailor 面板` 入口按钮与 `/tailor` 打开只读 Pane，五标签、规则搜索/过滤、刷新数据、错误重试）。契约见 [§12.7](../PLAN.md#127-claude-code-原生面板mods2026-12-22t-29)，记录见 [验收](../ACCEPTANCE.md)。
- 2026-12-22 真机验收（用户截图，Claude Desktop 自带 Claude Code 2.1.354）：经用户同意安装本地市场与插件到真实 `~/.claude` 后，新会话出现 `7: 打开 Tailor 面板`，打开 Pane 显示 16:13:18 实时数据（规则 11、待定候选 0、纠正 3、复发率 33.3%、事件 30 等），文字版 Pane 已通过。
- 2026-12-22 图形化补充（用户问“没有更图形化的吗”）：新增 [graphics.js](../../claude-plugin/plugins/tailor/hooks/graphics.js)（纯函数内联 SVG，零依赖/无外部资源）；Claude Desktop 与 VS Code 面板在宿主提供 `Svg` 且 `e.surface !== 'terminal'` 时渲染图形化仪表盘（总览 KPI 卡/成长+健康双栏/活动条/规则分类堆叠条/同步目标预算条，规则分布，成长三图，健康三图，说明书来源构成，共 13 块，每块带 `alt` 摘要）；终端保持文字布局。`claude plugin validate` 通过，`claude plugin test` **13/13**；已同步到用户真实插件缓存（`register.js`、`graphics.js` 哈希一致）。
- 未验证：图形化版本在重载后的真实 Claude Desktop 会话中的视觉外观（需用户 `/reload-plugins` 或新开会话后截图确认）；VS Code 面板与非 Windows 平台未真机验证。
- 备注：宿主 `Svg` 节点会丢弃 `key` prop；真实插件安装仅追加了 `~/.claude/settings.json` 的 `extraKnownMarketplaces` / `enabledPlugins`（原 `env` 未动，备份在 `%TEMP%\tailor-claude-settings-backup-20261222-161158.json`），未 push。

本地基线与验证范围见 [本月阶段记录](history/2026-12.md)。
