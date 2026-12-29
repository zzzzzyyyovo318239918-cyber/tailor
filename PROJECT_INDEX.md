# Tailor 项目入口

Tailor 将用户确认的纠正整理成可追溯、可迁移的个人规则。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前为 `0.4.0`（v0.4.0 已发布）。包含原生面板、只读 Web 面板和本地调度预览。
- **ZHE-11 的 L1/L2/L3 已冻结；Antigravity 首轮 8/8 与二轮 5/5 均已达 `green` 并正式归档；四向分流与 DSH 复测包已就绪。** L1 [验收与限制](docs/ACCEPTANCE.md#l1-结项)、[L2](docs/LEARNING.md#任务三验收与冻结)、[L3](docs/TRIAL.md#l3-05-评估与审计验收) 保持冻结。2026-12-25 完成 [首轮 8/8](docs/PILOT.md#首轮实证结果2026-12-2588-antigravity)，2026-12-26 完成 [二轮 5/5 正式归档](docs/ACCEPTANCE.md#zhe-11-二轮校准靶向复测55-antigravity-实机验收)（有效认可率 92.3%、误报率 7.7%、漏识别率 0.0%、正式库零改动），2026-12-29 落地[四向分流与机械护栏校准](docs/PILOT.md#四向痛点分流与机械护栏校准2026-12-29)并同步本机技能目录；**按用户决定跳过 DSH 5/5 集中试点**（以 Antigravity 两轮 13/13 `green` 归档收口，DSH 实机样本标为未验证，操作卡保留按需使用）。接手读[当前任务](docs/context/NOW.md)和[规划顺序](docs/ISSUES.md#当前规划)。
- 四端通过隔离安装。[T-33](docs/ACCEPTANCE.md#t-33-antigravity-app-全页插件) Windows 标准位置 agy 首装及重复验证通过，保留已有异版。DSH 侧栏和 Codex 设置页已通过 [T-32 交互回归](docs/ACCEPTANCE.md#t-32-三端面板交互)。
- T-34 规则开关和双语界面已通过 [DSH、Antigravity 双端 v0.3.0 实机验收](docs/ACCEPTANCE.md#双端-v030-实机验收)，用户确认 Codex 设置页、规则启停和双语切换通过。开关仅更新本地规则与事件，同步单独执行。
- [UI 需求基线](docs/UI_REQUIREMENTS.md) §6 记录宿主验证范围。Claude 插件 `0.2.1` 在 Windows Desktop 新会话通过图形与滚动[验收](docs/ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)（专项已停止开发，冻结只读存量，不纳入后续实机验收）。
- **当前里程碑 · UI v1.8（2026-12-28）**。[T-35](docs/ISSUES.md#t-35--四端五页图形与画像历史对比ui-v18) 四端五页 SVG 与同区历史对比已实现，隔离回归通过，待[四端实机验收](docs/context/NOW.md)。包版本仍为 `0.4.0`。
- **已验收基线 · [ZHE-12 v3 / UI v1.7](docs/PLAN.md#zhe-12)**。关闭旧 18 键枚举与候选审批流。改用四张双区选填文字卡片（「我的说明」用户手写 AI 永不覆盖 +「AI 自动画像」单段客观陈述句免审核更新、可编辑/清空/回退），配合 UTF-8 字节上限与双池独立配额。2026-12-26 已完成代码实现（`e09ea91` + `3c1dae7`）、**245/245** 隔离回归、Antigravity **21/21** 插件更新与 DSH / Codex / Antigravity **三端实机验收**（[验收记录](docs/ACCEPTANCE.md#zhe-12-v3ui-v17三端实机验收)，**18/18** 正式库/试点库/同步目标零变化，`formalRulesTouched=0`，Web 与 Claude Code 严格只读）。**阶段 2a（`zone: "user"`，分支 `feat/zhe-12-stage-2a-profile-sync`，`751141b`，267/267）与阶段 2b（`zone: "ai"`，分支 `feat/zhe-12-stage-2b-ai-profile-sync`，`e9ac49f`，276/276）均已于 2026-12-28 完成实现、隔离回归与 DSH / Codex [实机验收](docs/ACCEPTANCE.md#zhe-12-阶段-2bai-自动画像独立低权重软语境同步区块实机与回归验收)（默认关闭，验收后均已清理还原），详见[画像契约 §7](docs/DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿2a--2b-均已验收)。**
- 历史里程碑：阶段 1（v2 / UI v1.5）[三端实机验收](docs/ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)与阶段 1.5（v2.1 / UI v1.6）[三端走查闭环](docs/ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)均已归档记录，详见[当前任务](docs/context/NOW.md)与[本月阶段记录](docs/context/history/2026-12.md)。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，只读面板见 §12.1–12.5 与 §12.7（Claude Code mods），智能调度见 §12.6。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
