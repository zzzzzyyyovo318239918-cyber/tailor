# Tailor 项目入口

Tailor 将用户确认的纠正整理成可追溯、可迁移的个人规则。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前均为 `0.2.0`。v0.3 只读面板（Web、DSH、Codex、Claude Code、Antigravity App）与 M9 调度预览尚未发布。
- 当前里程碑为 M9 智能调度（T-27 本地预览可验收，T-28 等待宿主能力核验方案和独立授权）与 M11 统一安装（T-30、[T-33](docs/ACCEPTANCE.md#t-33-antigravity-app-全页插件)）。四端通过隔离安装，Antigravity App 2.42.0 官方目录安装后桌面实测通过，另三端新版入口待验。
- T-34 规则开关和双语界面已通过 DSH、Antigravity 原生实测，Codex 待设置页确认。开关仅更新本地规则与事件，同步单独执行。调度仍缺主会话选档和可靠执行回执。
- [UI 需求基线](docs/UI_REQUIREMENTS.md) §6 记录宿主验证范围。Claude 插件 `0.2.1` 在 Windows Desktop 新会话通过图形与滚动[验收](docs/ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)。
- 最后核验日期为 2026-12-23。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，只读面板见 §12.1–12.5 与 §12.7（Claude Code mods），智能调度见 §12.6。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
