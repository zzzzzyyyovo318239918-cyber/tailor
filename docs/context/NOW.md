# 当前任务

## ZHE-12 v3（UI v1.7）· 已完成三端实机验收

**ZHE-12 v3 / UI v1.7 代码实现、隔离回归与三端实机验收已闭环（2026-12-26，代码 `e09ea91` + DSH `version === 3` 失败关闭补丁 `3c1dae7`，契约 `8722db4`）。**

- **隔离回归**：`npm.cmd run typecheck`、`npm.cmd run build`（含 `antigravity-plugin/dist`）、`npm.cmd test`（**245/245** 全部通过、0 失败、0 跳过）及 `git diff --check` 全部通过。
- **插件更新与实机验收**：Antigravity 插件副本经备份后官方更新并复核 **21/21** SHA-256 零差异；旧 `v2` 隔离文件已非破坏归档（保留一键恢复命令）；空库实测三类 `ai-update` 护栏 **3/3 拒收**零写入。用户已完成 DSH Desktop / Codex / Antigravity 三端实机审查，终态隔离库 `version=3`、`totals={total:7, active:3, activeUser:1, activeAi:2, history:4}`、`budget={userPoolBytes:132/1800, aiPoolBytes:186/1800, totalActiveBytes:318/3600}`、`nudge.updatesSinceAck=0`、`formalRulesTouched=0`。
- **只读与零改动复核**：Web `tailor ui --port 0` 在 `legacy` 与 `v3 ready` 两态下均只读通过（`POST /api/profile` 返回 `405`）；**18/18** 受保护基线（正式库、试点库与同步目标）哈希与修改时间均零变化。详情见[验收记录](../ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)。
- 历史阶段记录：阶段 1.5（v2.1 / UI v1.6）走查闭环与转向 v3 决议已移入[本月记录](history/2026-12.md#zhe-12-v21-阶段-15-走查闭环与-v3-方向决议)。

**未验证边界与门禁**：独立的 `tailor sync` 画像区块（阶段 2，默认仅考虑同步「我的说明」区）须另行立项评审并取得授权，当前未接入同步、未推远端。（注：Claude Desktop / Claude Code 原生面板专项已停止开发，冻结只读存量，不纳入后续验收。）

## ZHE-11 · 校准协议已同步宿主，待新会话受控复测

Antigravity [首轮只读试点](../ACCEPTANCE.md#zhe-11-最小真实只读观察88-实机验收)完成 8/8，达到 `green`。2026-12-26 已先备份并经官方 `tailor install-skill --force` 将 3 项提取偏差校准（`skills/tailor/PILOT.md`、`REFLECT.md`，提交 `413c861`）同步至宿主技能目录 `~/.agents/skills/tailor/`，3/3 文件 SHA-256 零差异，并完成 `tailor reflect` 纯内存契约冒烟。校准后受控复测按 3–5 轮靶向设计推进（聚焦 C1/C2/C3，独立目录 `~/.tailor-pilot-r2` 隔离，保留首轮 `~/.tailor-pilot/` 8/8 基线），**尚未在新会话真实任务中完成「试点复盘」实测，校准效果仍待验证**。

[L1](../ACCEPTANCE.md#l1-结项)、[L2](../LEARNING.md#任务三验收与冻结)、[L3](../TRIAL.md#l3-05-评估与审计验收) 保持冻结，L2 默认关闭，候选未生效。工单进行中不扩大授权，不追加实验、接入日常会话、持续采集、试用、写正式规则或同步。ZHE-12 不是 ZHE-11 的前置条件。

## 代码审查遗留项修复（2026-12-26）

已完成[本月阶段记录](history/2026-12.md#2026-12-25--提交-9c92132-独立只读复查)中指定的 4 项遗留问题修复与回归测试，未改宿主已安装副本，未推送远端、未打 tag：

1. `dsh-plugin/host.js`：将回环来源与本地 `Host` 校验提升到 `createRouteHandler` 统一入口，覆盖 `GET /tailor-dsh/api/state`、`/health` 与 `POST` 路由（非回环或非法 `Host` 返回 `403` 且不泄露 `X-Tailor-Session`）。
2. `src/install-ui.ts`：导出 `UI_ASSETS`，为 `dsh` 与 `antigravity` 资源校验清单补齐 `dist/panel-rule.js` 与 `dist/panel-profile.js`。
3. `src/report.ts`（同步调整 `src/ui.ts` 与 `src/cli.ts` 调用点）：`BuildReportOptions` 新增可选 `pruneDays` / `env` / `cwd`；默认不向 `buildPruneReport` 强制传入报告窗口 `days`，与 `prune` 默认 30 天窗口对齐并转发 `env` / `cwd`。
4. `src/types.ts`：移除残留过期常量 `VERSION = '0.2.0'`（权威版本常量仍为 `src/index.ts` 的 `'0.3.0'`）。

- **已验证**：`npm.cmd run typecheck`、`npm.cmd run build`（CLI 与 Antigravity 双目标）、`node --check dsh-plugin/host.js`、定向回归 **48/48**、全量 `npm.cmd test` **249/249** 全部通过（0 失败 / 0 跳过）。
- **未验证**：宿主已安装插件副本（DSH / Antigravity / Codex）未重装、未重做实机验收；远端推送/合并/发版未执行。

## 当前规划

2026-12-26 已与 Linear「成长性 AI」里程碑及 [ISSUES.md](../ISSUES.md#当前规划) 同步。ZHE-12 v3 / UI v1.7 三端实机验收与首版真实画像审核已完成（Claude Desktop 专项停更）；下一步待选：① ZHE-12 阶段 2（画像同步区块）立项评审；② ZHE-11 校准后 3–5 轮新会话靶向复测（宿主技能已同步，待新会话「试点复盘」实测）；③ 审查本地累计提交并审批推送远端 / 发版。ZHE-6 / T-28 已取消，保留 T-27 本地预览。冻结与低优先级事项见[工作队列](../ISSUES.md#当前规划)。

## 宿主安装边界

- [T-30](../ACCEPTANCE.md#t-30-统一安装与宿主匹配) Codex 当前启动器限 Windows；后续扩展（升级/卸载、非 Windows Codex 启动器、新增宿主适配）已**冻结后置**。保留现有宿主插件，不自动升级。安装与交互的验收范围见[本月记录](history/2026-12.md)。
