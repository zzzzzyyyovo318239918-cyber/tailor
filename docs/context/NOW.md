# 当前任务

## ZHE-12 阶段 2b · 「AI 自动画像」独立低权重软语境同步区块已完成实现与 DSH/Codex 实机验收（2026-12-28）

- 分支 `feat/zhe-12-stage-2b-ai-profile-sync`（基于 `feat/zhe-12-stage-2a-profile-sync` `51e8820` 切出），实现提交 `e9ac49f`（`backup/20261228-215220`），落地 `zone: "ai"` 独立低权重软语境区块（默认关闭、显式 `--with-ai-profile` / `--no-ai-profile` / `--remove-ai-profile` 与 `config.profile_sync.ai`、与 User 区块完全解耦自由组合、仅全局目标、独立 `tailor-profile-ai:begin/end` 命名空间、`doctor`/`prune` 三块联合 64 KB 预算与独立 AI 漂移检查、`events.jsonl` 脱敏元数据）。未新增 `antigravity` 同步目标，未改面板写权限或 ZHE-11 冻结内核，未推送远端。
- **已验证**：`npm.cmd run typecheck`、CLI + Antigravity 双目标 `build`、`npm.cmd test` **276/276** 通过、`git diff --check` 退出 `0`、独立只读审查（无 P0/P1）后修复 1 P2 + 1 Nit 并补强测试；真实 DSH / Codex 三块共存写入（`Rules → User 367 B → AI 2,138 B`）、幂等、`--check`、`doctor --json`（`profile_status: "ok"`、`ai_profile_status: "ok"`）、双端新会话权重对照（`当前指令 > Rules > user profile > AI auto-profile`，无授权、`basis`/`history` 不可见）、先 `--remove-ai-profile` 保留 User 块再 `--remove-profile` 逐字节 SHA-256 精确还原（DSH `681ea2ff...`、Codex `58964a0c...`）均通过（[验收记录](../ACCEPTANCE.md#zhe-12-阶段-2b-ai-自动画像独立低权重软语境同步区块实机与回归验收)）。`~/.claude/CLAUDE.md` 本机不存在，仅跑 `--with-ai-profile --dry-run` 退出 `0`（文件级回归由隔离单测覆盖）。
- **未验证边界**：未做 Claude Code 真实会话实测；Antigravity / DSH 已安装宿主插件副本与全局 npm 链接未重装；分支尚未合入 `main` 或推送远端。

## ZHE-12 阶段 2a · 「我的说明」独立画像同步区块已完成实现与 DSH/Codex 实机验收（2026-12-28）

- 分支 `feat/zhe-12-stage-2a-profile-sync`（基于 `feature/tailor-ui-install` `9a99e55` 切出），实现提交 `751141b`（`backup/20261228-203121`），仅落地 `zone: "user"`（默认关闭、显式 `--with-profile` / `config.profile_sync.user`、仅全局目标、独立 `tailor-profile:begin/end` 区块、`--remove-profile` 幂等清理、`doctor`/`prune` 联合预算与漂移检查、`events.jsonl` 脱敏元数据），已完成 **267/267** 隔离回归与 DSH / Codex 实机验收并清理还原（[验收记录](../ACCEPTANCE.md#zhe-12-阶段-2a我的说明独立画像同步区块实机与回归验收)）。未推送远端。

## T-35 · UI v1.8 待四端实机验收（2026-12-28）

- 五页 SVG、双池分卡与相邻版本对比的[本地实现与隔离验证](history/2026-12.md#t-35--ui-v18-四端图形与历史对比)已完成。仅在当前分支留本地 checkpoint。未更新宿主安装副本、推送或发版。UI 基线版本独立于包版本。
- **待用户确认**。Web 本地面板、DSH 侧栏、Codex 设置页、Antigravity 插件全页分别核验中英、明暗、分类跳转与过滤重绘、刷新、目标预算、长页滚动到底。在说明书核对双池、同卡同区增删方向、首版及清空标识、纯原文。三端可回退到草稿并取消，Web 不提供编辑。实机证据另记验收文档。

## v0.4.0 发布（2026-12-26）

- **Git 与分支基线**：`18f03ce` 及之前的提交（含 ZHE-12 v3 实现与三端验收、4 项代码审查修复）已通过 PR #2（`ab654a0`）合入 `origin/main`；本轮合并 `f044b5b`、`671023b`、`bc58f96` 及定稿文档提交并正式发布 `v0.4.0`（tag 与 GitHub Release）。
- **v0.4.0 范围（方案 A）**：纳入 **ZHE-12 v3 / UI v1.7** 隔离双区动态画像（`~/.tailor-profile/`，未接入 `tailor sync`）、**ZHE-11** L1/L2/L3 冻结内核与 Antigravity 8/8 首轮只读试点（`green`）、多端 UI 视觉统一及 `18f03ce` 四项审查修复。`claude-plugin` 保持冻结只读 `0.2.1`。
- **版本号与验收**：`package.json`、`package-lock.json`、`src/index.ts`、`dsh-plugin/package.json`、`antigravity-plugin/plugin.json`、`codex-plugin/plugins/tailor/.codex-plugin/plugin.json` 已统一升至 `0.4.0`；`test/dsh-plugin.test.mjs` 改用 `VERSION` 常量校验。用户已完成 **DSH / Codex `0.4.0` 轻量真机复验**。Antigravity 独立副本本次未改，按需退出 App 后自行更新；ZHE-12 阶段 2 同步区块与 ZHE-11 二轮复测留在后续。验收与打包记录见[验收记录](../ACCEPTANCE.md#v040-发布验收与打包核验)。

## ZHE-12 v3（UI v1.7）· 已完成三端实机验收

**ZHE-12 v3 / UI v1.7 代码实现、隔离回归与三端实机验收已闭环（2026-12-26，代码 `e09ea91` + DSH `version === 3` 失败关闭补丁 `3c1dae7`，契约 `8722db4`）。**

- **隔离回归**：`npm.cmd run typecheck`、`npm.cmd run build`（含 `antigravity-plugin/dist`）、`npm.cmd test`（**245/245** 全部通过、0 失败、0 跳过）及 `git diff --check` 全部通过。
- **插件更新与实机验收**：Antigravity 插件副本经备份后官方更新并复核 **21/21** SHA-256 零差异；旧 `v2` 隔离文件已非破坏归档（保留一键恢复命令）；空库实测三类 `ai-update` 护栏 **3/3 拒收**零写入。用户已完成 DSH Desktop / Codex / Antigravity 三端实机审查，终态隔离库 `version=3`、`totals={total:7, active:3, activeUser:1, activeAi:2, history:4}`、`budget={userPoolBytes:132/1800, aiPoolBytes:186/1800, totalActiveBytes:318/3600}`、`nudge.updatesSinceAck=0`、`formalRulesTouched=0`。
- **只读与零改动复核**：Web `tailor ui --port 0` 在 `legacy` 与 `v3 ready` 两态下均只读通过（`POST /api/profile` 返回 `405`）；**18/18** 受保护基线（正式库、试点库与同步目标）哈希与修改时间均零变化。详情见[验收记录](../ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)。
- 历史阶段记录：阶段 1.5（v2.1 / UI v1.6）走查闭环与转向 v3 决议已移入[本月记录](history/2026-12.md#zhe-12-v21-阶段-15-走查闭环与-v3-方向决议)。
- **AI 自动画像提取协议与 P0 护栏修复（2026-12-27，`e2061c7` + `b3577e1` 及验收归档）**：新增宿主侧协议 [skills/tailor/PROFILE.md](../../skills/tailor/PROFILE.md)（`SKILL.md` frontmatter 与路由入口、`docs/DYNAMIC_PROFILE.md` 交叉引用），修复 `src/dynamic-profile.ts` 三项 P0 缺陷（G-1 `AI 应用/应对/应急` 误杀、G-2 `objectiveBasis` NFKC 归一化、G-3 `has/have/had never run/read/put` 误杀），`npm.cmd test` **250/250** 通过并已通过 `tailor.cmd install-skill --force` 同步至 `~/.agents/skills/tailor/`（4/4 SHA-256 一致）。**隔离新会话多轮实机观察已通过**（`--profile-home ~/.tailor-profile-obs`，验收后已清理；受保护基线零改动，详见[验收记录](../ACCEPTANCE.md#zhe-12-v3-ai-自动画像提取协议与-p0-护栏修复验收)）。**未验证边界**：真实长段落触达 `600 B` / `1,800 B` 在线压缩与多句卡部分删除未做实机压测；当前分支 `feature/tailor-ui-install` 待决定是否推送并提 PR 合入 `main`。

**未验证边界与门禁**：独立的 `tailor sync` 阶段 2a（「我的说明」`zone: "user"`）与阶段 2b（「AI 自动画像」`zone: "ai"`）均已于 2026-12-28 完成实现与 DSH / Codex 实机验收并清理还原（见本页顶部）。（注：Claude Desktop / Claude Code 原生面板专项已停止开发，冻结只读存量，不纳入后续验收。）

## ZHE-11 · 二轮校准复测达 `green`（5/5），内核保持冻结

Antigravity [首轮只读试点](../ACCEPTANCE.md#zhe-11-最小真实只读观察88-实机验收)完成 8/8（`green`）；2026-12-26 经官方 `tailor install-skill --force` 将 3 项提取偏差校准（`skills/tailor/PILOT.md`、`REFLECT.md`，提交 `413c861`）同步至 `~/.agents/skills/tailor/`（3/3 哈希零差异），并在独立隔离目录 `~/.tailor-pilot-r2` 完成 **5/5 Antigravity 真实会话靶向复测**（覆盖 `development=2 / review=1 / research=1 / delivery=1`，含 `explicit-correction=2`、`self-review-only=3`）：

- **核心指标与门禁**：`readiness=green`、`stopLossAlerts=[]`、`formalRulesTouched=0`、打扰度 `none=4 / low=1`；总发现 `17`（已评 `13`、`unreviewed=4`、`accurate=11`、`scene-only=1`、`inaccurate=1` [`normal-collaboration`]）；准确率 `84.6%`、有效认可率 `92.3%`、误报率 `7.7%`、**漏识别率 `0.0%`（`0/12`，较首轮 `14.3%` 清零）**。受保护基线 `15/15`（含首轮 `~/.tailor-pilot/` 8/8 数据、正式规则与同步目标）零改动，`events.jsonl` 复测期间零新增。
- **三项校准对照**：① C1（`collaboration` 滥标 + `abstain`/`blocked` 透出）：**通过**，`0` 次滥标 `collaboration`、`over-filtered` 漏识别 `2 → 0`；② C2（对照已加载规则检查 `rule`）：**明显改善但留 1 条残余**，`execution-gap` 准确标 `rule="missed"` 由 `1/3 (33.3%)` 升至 `4/5 (80.0%)`，仍有 `1/5` 标为 `rule="none"`（另出现 `1` 条正常协作误标 `rule="missed"`）；③ C3（工程 `effect` R0/R1 分级）：**通过**，`R0/R1` 由首轮 `0/15` 升至 `10/17`（`R0=3 / R1=7 / R2=7 / R3=0`），12 条工程主题中 `10` 条落 `R0/R1`、`0` 条误标 `unknown`。
- **未验证边界**：仍为单宿主（`antigravity=5`，`dsh=0`），样本跨度约 3.5 小时；纯封闭枚举记录不存聊天正文，透出行文案格式仅由 `over-filtered=0` 间接佐证；未写入 `docs/ACCEPTANCE.md` 正式归档。

[L1](../ACCEPTANCE.md#l1-结项)、[L2](../LEARNING.md#任务三验收与冻结)、[L3](../TRIAL.md#l3-05-评估与审计验收) 保持冻结，L2 默认关闭，候选未生效。工单进行中不扩大授权，不追加实验、接入日常会话、持续采集、试用、写正式规则或同步。ZHE-12 不是 ZHE-11 的前置条件。

## 代码审查遗留项修复（2026-12-26）

已完成[本月阶段记录](history/2026-12.md#2026-12-25--提交-9c92132-独立只读复查)中指定的 4 项遗留问题修复与回归测试，未改宿主已安装副本，未推送远端、未打 tag：

1. `dsh-plugin/host.js`：将回环来源与本地 `Host` 校验提升到 `createRouteHandler` 统一入口，覆盖 `GET /tailor-dsh/api/state`、`/health` 与 `POST` 路由（非回环或非法 `Host` 返回 `403` 且不泄露 `X-Tailor-Session`）。
2. `src/install-ui.ts`：导出 `UI_ASSETS`，为 `dsh` 与 `antigravity` 资源校验清单补齐 `dist/panel-rule.js` 与 `dist/panel-profile.js`。
3. `src/report.ts`（同步调整 `src/ui.ts` 与 `src/cli.ts` 调用点）：`BuildReportOptions` 新增可选 `pruneDays` / `env` / `cwd`；默认不向 `buildPruneReport` 强制传入报告窗口 `days`，与 `prune` 默认 30 天窗口对齐并转发 `env` / `cwd`。
4. `src/types.ts`：移除残留过期常量 `VERSION = '0.2.0'`（权威版本常量仍为 `src/index.ts`，现已随发版准备升至 `'0.4.0'`）。

- **已验证**：`npm.cmd run typecheck`、`npm.cmd run build`（CLI 与 Antigravity 双目标）、`node --check dsh-plugin/host.js`、定向回归 **48/48**、全量 `npm.cmd test` **249/249** 全部通过（0 失败 / 0 跳过）。
- **未验证**：宿主已安装插件副本（DSH / Antigravity / Codex）未重装、未重做实机验收；远端推送/合并/发版未执行。

## 当前规划

2026-12-28 已与 [ISSUES.md](../ISSUES.md#当前规划) 同步（注：Linear 上 ZHE-11 与 ZHE-12 已标 `Done`，仓库内继续如实追踪后续实测与阶段 2 编码）。ZHE-12 v3 / UI v1.7 三端实机验收与阶段 2a/2b（User 与 AI 独立同步区块，默认关闭、DSH/Codex 实测并已清理还原）均已完成（Claude Desktop 专项停更）；**`v0.4.0` 已按方案 A 完成 DSH / Codex 轻复验并发布**。后续待选：① T-35 UI v1.8 四端实机验收；② 将 `feat/zhe-12-stage-2b-ai-profile-sync`（含阶段 2a/2b 与 T-35）合入 `main` 并按需推送/发版；③ ZHE-11 二轮校准复测已达 green（5/5 Antigravity，独立目录 `~/.tailor-pilot-r2`；DSH 跨宿主与正式验收归档按需补做）；④ 按需退出 Antigravity App 后更新独立插件副本。ZHE-6 / T-28 已取消，保留 T-27 本地预览。冻结与低优先级事项见[工作队列](../ISSUES.md#当前规划)。

## 宿主安装边界

- [T-30](../ACCEPTANCE.md#t-30-统一安装与宿主匹配) Codex 当前启动器限 Windows；后续扩展（升级/卸载、非 Windows Codex 启动器、新增宿主适配）已**冻结后置**。保留现有宿主插件，不自动升级。安装与交互的验收范围见[本月记录](history/2026-12.md)。
