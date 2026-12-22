# Tailor 项目入口

Tailor 将用户确认的纠正整理成可追溯、可迁移的个人规则。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前均为 `0.2.0`。v0.3 只读面板（Web、DSH、Codex、Claude Code）与 M9 调度预览尚未发布。
- 活动里程碑为 M10 Claude Code 原生面板（T-29 已实现并离线验证）与 M9 智能调度（T-27 本地预览可验收，T-28 等待宿主能力核验方案和独立授权）。
- 主要限制为文本队列无法设置主会话档位，入队后仍需可靠的执行回执；Claude Code 面板仅通过宿主离线测试工具链验证，真实登录交互会话的视觉渲染待有订阅/登录会话时补测。Web、DSH、Codex settings 与 Claude Code 面板保持只读。
- UI 需求基线见 [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md) 与 [计划 §12.8](docs/PLAN.md)（v1.0，2026-12-22 定稿）：12 项 UI 需求 + 1 项相邻体验需求；现状快照与未闭环事项在需求文档 §6（含 Claude Desktop 滚动未闭环、统一安装/自动匹配 UI-R-11 未实现、T-30/T-31 待办）。
- 最后核验日期为 2026-12-22。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，只读面板见 §12.1–12.5 与 §12.7（Claude Code mods），智能调度见 §12.6。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
