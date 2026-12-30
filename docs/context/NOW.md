# 当前任务

## 瘦身清理 + 打通跨端成长闭环（UI v1.9，2026-12-30 已完成全流程重构与本地合入 `main`）

- **Phase 0–4 已全部落地并逐阶段 checkpoint**（均保留 `backup/20261230-*` 标签与 `.backups/` bundle）：
  1. **Phase 1 瘦身清理**：干净移除 `schedule`/`dispatch`、L1 `closeout` + L3 `trial-*`、L2 `learning-*`/`pilot`/`reflect`、`claude-plugin/`（保留 `--target claude-code` `CLAUDE.md` 同步）、旧 `tailor profile` 与 `UiState.profile`；`src/skill.ts` 改为显式清单 `['SKILL.md', 'PROFILE.md']` 并安全处理断链；「说明书」页统一只展示 `dynamic_profile` 双区动态画像，冻结 SVG 图表复杂度。
  2. **Phase 2 跨主力三端对等同步**：`SourceAgent` 扩展为 `manual | dsh | codex | antigravity | claude-code`；新增 `antigravity` 同步目标（`~/.gemini/config/GEMINI.md`、`AGY_CONFIG_DIR`、`24,000` UTF-8 字节独立预算，在 `doctor` 75%/100% 与 `prune` 80% 差异化核算）；新增 `tailor sync --all`（默认 `['dsh', 'codex', 'antigravity']`，支持 `config.sync_targets`）及 `tailor sync --set-profile-sync <user,ai|user|ai|none>` 持久化双区画像同步开关。
  3. **Phase 3 三端原生面板升级（UI v1.9）**：新增受控写网关 `src/panel-candidate.ts`（显式确认、冲突必选 `supersede`/`keep-both`、乐观锁 + 跨进程锁）与 `src/panel-sync.ts`（显式一键全局同步）；`UiState.sync` 投影同步漂移状态；DSH（`POST /tailor-dsh/api/candidate` & `/sync`）与 Codex / Antigravity MCP（`tailor.resolveCandidate` / `tailor_resolve_candidate`、`tailor.syncHosts` / `tailor_sync_hosts`）补齐鉴权、漂移横幅、候选按钮、一键同步按钮与高复发机械护栏提醒；Web `tailor ui` 维持严格 GET-only（POST → 405）。
  4. **Phase 4 ZHE-11 轻量收尾四向分流**：`RuleSource.kind` 与 `CorrectionSource` 扩展 `self-review`（服务端拦截凭据与敏感原话标签，禁止 AI 自动 `add`）；`report` Growth 区新增 `by_source` 拆解；升级 `skills/tailor/SKILL.md` 内聚两步已加载规则预检与四向分流协议（联动 `PROFILE.md`）。
- **Phase 5 验证与安全审查**：
  - `npm.cmd run typecheck`、CLI + Antigravity 双目标 `npm.cmd run build`、`node --check dsh-plugin/host.js`、`node --check dsh-plugin/client.js`、`npm.cmd test` **165/165** 全部通过（0 失败 / 0 跳过）。
  - 真实子进程端到端验收（`test/e2e-growth-loop.test.mjs`）：完整覆盖 `self-review` 候选 + `ai-update` / `user-save` + `execution-gap` → MCP stdio 子进程与 DSH HTTP 路由确认候选、切开关、一键三端同步 → DSH / Codex / Antigravity 三块共存且手写区逐字节零改动、`doctor --json` 全绿、真实 `tailor ui --port 0` 进程写请求全部 `405`。
  - 独立只读子代理安全与 diff 审查：0 P0，已全部修复 4 P1（DSH `updateRule` 强制会话校验与字节解码、`renderManagedBlock` 拦截保留标记注入、Codex `.mcp.json` 透传 `AGY_CONFIG_DIR`/`TAILOR_PROFILE_HOME`、`assertSafeSelfReviewSummary` 对齐凭据词表并校验候选正文）、6 P2 与 3 Nit 并补齐回归测试；公开仓库隐私与 `git diff --check` 全绿。
  - 本机 `~/.agents/skills/tailor/` 已先备份旧 `PILOT.md` / `REFLECT.md` 后通过 `node dist/cli.js install-skill --force` 刷新，核验 `SKILL.md` 与 `PROFILE.md` 2/2 SHA-256 一致且无废弃残留。
- **未验证边界与下一步**：
  - 本机未触碰真实 `~/.tailor`、`~/.tailor-profile`、`~/.dsh/AGENTS.md`、`~/.codex/AGENTS.md`、`~/.gemini/config/GEMINI.md`；
  - DSH / Codex / Antigravity 宿主 GUI 中对新按钮（候选确认/驳回、一键同步到宿主）的人工点击与视觉走查待用户在重启/更新对应宿主插件副本后按需实测；
  - 未执行 `git push` 或发版（待用户明确批准）。

## 历史阶段摘要

- **2026-12-26–29**：完成 ZHE-12 v3（UI v1.7）三端实机验收、`v0.4.0` 发布、ZHE-12 阶段 2a/2b DSH/Codex 实机验收及 ZHE-11 Antigravity 两轮 13/13 只读试点归档，详细流水见 [本月记录](history/2026-12.md) 与 [验收记录](../ACCEPTANCE.md)。
