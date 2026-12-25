# Tailor 项目入口

Tailor 将用户确认的纠正整理成可追溯、可迁移的个人规则。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前均为 `0.3.0`。包含原生面板、只读 Web 面板和本地调度预览。
- **ZHE-11 的 L1 只读原型已结项并冻结。** [验收与限制](docs/ACCEPTANCE.md#l1-结项)及[技术路线](docs/PLAN.md#l1-冻结范围)。默认关闭，未接入日常会话，未发布。[L2 已冻结](docs/LEARNING.md#任务三验收与冻结)，合成场景 24/24 通过，[L3 可逆试用方案](docs/TRIAL.md)中 L3-01 至 L3-05（资格与授权、前瞻基线、临时应用与退出、效果对照与独立裁决、评估与审计）已通过合成验收并冻结，未授权观察或试用。接手读[当前任务](docs/context/NOW.md)和[规划顺序](docs/ISSUES.md#当前规划)。T-28 后置。
- 四端通过隔离安装。[T-33](docs/ACCEPTANCE.md#t-33-antigravity-app-全页插件) Windows 标准位置 agy 首装及重复验证通过，保留已有异版。DSH 侧栏和 Codex 设置页已通过 [T-32 交互回归](docs/ACCEPTANCE.md#t-32-三端面板交互)。
- T-34 规则开关和双语界面已通过 [DSH、Antigravity 双端 v0.3.0 实机验收](docs/ACCEPTANCE.md#双端-v030-实机验收)，用户确认 Codex 设置页、规则启停和双语切换通过。开关仅更新本地规则与事件，同步单独执行。调度仍缺主会话选档和可靠执行回执。
- [UI 需求基线](docs/UI_REQUIREMENTS.md) §6 记录宿主验证范围。Claude 插件 `0.2.1` 在 Windows Desktop 新会话通过图形与滚动[验收](docs/ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)。
- **动态用户画像是独立核心能力**，见 [ZHE-12](docs/PLAN.md#zhe-12)。关联 ZHE-11，尚未排期。画像仅辅助理解场景，不能证明自身正确或代替授权。
- 最后核验日期为 2026-12-25。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，只读面板见 §12.1–12.5 与 §12.7（Claude Code mods），智能调度见 §12.6。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
