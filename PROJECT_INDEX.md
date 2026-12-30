# Tailor 项目入口

Tailor 将用户确认的纠正与 AI 自查候选整理成可追溯、可迁移的个人规则与双区动态画像，同步到主力多端 AI 宿主。先读 [固定约定](AGENTS.md)，再按任务打开专题。

- 版本以 [package.json](package.json) 和 [CLI 版本常量](src/index.ts) 为准，当前包版本 `0.4.0`。
- **当前基线（2026-12-30，UI v1.9 · 瘦身清理 + 跨端成长闭环）**：
  1. **五类包袱已移除**：清理 `schedule`/`dispatch`、L1 `closeout` + L3 `trial-*`、L2 `learning-*`/`pilot`/`reflect`（保留两步预检与四向分流进入 `SKILL.md`）、已停更的 `claude-plugin/`（保留 CLI `tailor sync --target claude-code` 同步 `CLAUDE.md` 能力）、以及撞名旧命令 `tailor profile` 与 `UiState.profile`（「说明书」页统一消费 `dynamic_profile` 双区画像）；历史背景保留在 `docs/` 与 Git `backup/*` 标签。
  2. **跨主力三端对等同步**：`SourceAgent` 扩展为 `manual | dsh | codex | antigravity | claude-code`；新增 `antigravity` 同步目标（`~/.gemini/config/GEMINI.md`、`AGY_CONFIG_DIR`、`24,000` UTF-8 字节独立预算）；新增 `tailor sync --all`（默认同步 `dsh`、`codex`、`antigravity`，可由 `config.json` `sync_targets` 自定义）与 `tailor sync --set-profile-sync <user,ai|user|ai|none>` 持久化双区画像同步开关。
  3. **三端原生面板升级（UI v1.9）**：DSH、Codex、Antigravity 原生面板在规则开关（T-34）和隔离双区画像（ZHE-12 v3）之外，新增 **待定候选确认/驳回**（`src/panel-candidate.ts`，冲突必选 `supersede` / `keep-both`）与 **一键同步到宿主**（`src/panel-sync.ts`，顶部显示漂移 `needsSync`），并对高复发/漏执行 ≥ 2 次规则展示机械护栏提醒；**Web `tailor ui` 保持严格只读（GET-only，POST 返回 405）**。
  4. **ZHE-11 轻量收尾四向分流**：`RuleSource.kind` 与 `CorrectionSource` 均扩展 `self-review`（拦截凭据与敏感原话标签，严禁 AI 绕过确认直接 `add`），`report` Growth 区区分用户显式纠正与 AI 自查漏执行，`skills/tailor/SKILL.md` 内聚实质性任务静默四向分流协议（联动 `PROFILE.md`）。
- **已验证与未验证边界**：`npm.cmd run typecheck`、CLI + Antigravity 双目标 `build`、JS 语法检查、`npm.cmd test`（**165/165**，含真实子进程 E2E 与独立只读安全审查修复）全部通过；本机 `~/.agents/skills/tailor/` 已同步（仅 `SKILL.md` 与 `PROFILE.md`）。宿主 GUI 人工点击新面板按钮与远端推送待用户确认。

## 按需阅读

- 开发与交接见 [当前任务](docs/context/NOW.md) 和 [工作队列](docs/ISSUES.md)。
- 产品契约见 [计划](docs/PLAN.md)，动态画像与同步契约见 [动态画像契约](docs/DYNAMIC_PROFILE.md)，面板基线见 [UI 需求基线](docs/UI_REQUIREMENTS.md)。
- 运行与验收见 [中文使用说明](README.zh-CN.md)、[历史验收记录](docs/ACCEPTANCE.md) 和 [本月阶段记录](docs/context/history/2026-12.md)。
