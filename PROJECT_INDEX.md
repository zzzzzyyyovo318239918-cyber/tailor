# Tailor 项目入口

Tailor 将用户确认的纠正整理成可追溯、可迁移的个人规则。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前均为 `0.3.0`。包含原生面板、只读 Web 面板和本地调度预览。
- **ZHE-11 的 L1/L2/L3 已冻结；8/8 最小真实只读观察已达 `green`。** L1 [验收与限制](docs/ACCEPTANCE.md#l1-结项)、[L2](docs/LEARNING.md#任务三验收与冻结)、[L3](docs/TRIAL.md#l3-05-评估与审计验收) 保持冻结。2026-12-25 在 Antigravity 完成 [8/8 只读试点](docs/PILOT.md#首轮实证结果2026-12-2588-antigravity)（准确率 92.3%、误报率 7.7%、漏识别率 14.3%、正式库零改动），接手读[当前任务](docs/context/NOW.md)和[规划顺序](docs/ISSUES.md#当前规划)。
- 四端通过隔离安装。[T-33](docs/ACCEPTANCE.md#t-33-antigravity-app-全页插件) Windows 标准位置 agy 首装及重复验证通过，保留已有异版。DSH 侧栏和 Codex 设置页已通过 [T-32 交互回归](docs/ACCEPTANCE.md#t-32-三端面板交互)。
- T-34 规则开关和双语界面已通过 [DSH、Antigravity 双端 v0.3.0 实机验收](docs/ACCEPTANCE.md#双端-v030-实机验收)，用户确认 Codex 设置页、规则启停和双语切换通过。开关仅更新本地规则与事件，同步单独执行。
- [UI 需求基线](docs/UI_REQUIREMENTS.md) §6 记录宿主验证范围。Claude 插件 `0.2.1` 在 Windows Desktop 新会话通过图形与滚动[验收](docs/ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)。
- **动态用户画像是独立核心能力**，见 [ZHE-12](docs/PLAN.md#zhe-12) 与 [隔离原型说明](docs/DYNAMIC_PROFILE.md)。已落地最小三维隔离原型（18 键 / 54 值中英文权威词表，`~/.tailor-profile/`，`tailor user-profile`）及三端只读卡片[实机验收](docs/ACCEPTANCE.md#zhe-12-只读画像卡片三端实机验收)。2026-12-25 已按 [UI 需求基线 v1.4](docs/UI_REQUIREMENTS.md) 实现 **DSH / Codex / Antigravity** 三端隔离画像设置界面（Web 与 Claude Code 保持只读，`~/.tailor/` 零触碰），自动化回归通过，**三端实机交互验收待做**。ZHE-11 3 项提取偏差校准已落盘于协议文件（零动冻结内核）。
- 2026-12-26 核对 Linear「成长性 AI」里程碑。当前重点是 ZHE-12 三端设置实机验收，详见[工作队列](docs/ISSUES.md#当前规划)。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，只读面板见 §12.1–12.5 与 §12.7（Claude Code mods），智能调度见 §12.6。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
