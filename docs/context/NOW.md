# 当前任务

## ZHE-12 · 三维词表定稿与三端隔离画像设置界面已完成（自动化通过，待实机验收）

2026-12-25，已完成：
1. **契约先落盘（UI-R-12）**：更新 [DYNAMIC_PROFILE.md](../DYNAMIC_PROFILE.md)、[UI_REQUIREMENTS.md](../UI_REQUIREMENTS.md)（升级至 **v1.4**）、[PLAN.md](../PLAN.md)（ZHE-12 与 §12.8）、[ISSUES.md](../ISSUES.md) 与 [AGENTS.md](../../AGENTS.md)。锁定现有 18 键 / 54 值不变并定稿中英文展示名；获批在 **DSH / Codex / Antigravity** 三端「说明书」页开放隔离 `~/.tailor-profile/` 最小可控设置界面（Web `tailor ui` 与 Claude Code 保持只读）。
2. **代码实现与自动化回归**：
   - `src/dynamic-profile.ts`：导出 `DYNAMIC_PROFILE_CATALOG`（1:1 对齐 `PROFILE_ENUM_VALUES` 与 4 组元字段双语名）并注入 `UiState.dynamic_profile.catalog`；新增原子 `setGlobalPreference`（强制 `explicitConfirmation: true`，同槽自动取代旧 `confirmed`/`observing` 条目为 `expired` + `superseded`，同值 `observing` 原地晋升）。
   - `src/panel-profile.ts`：新增受控写网关（仅放行 `set` / `confirm` / `retract`，服务端解析隔离目录，拒绝路径/作用域/自由文本/清空全库，错误不回显输入）。
   - `dsh-plugin/host.js` & `dsh-plugin/client.js`：接入 `POST /tailor-dsh/api/profile`（回环 + `Host`/`Origin`/`X-Tailor-Session` + `X-Tailor-Panel: profile` + 1KB 上限）与双语设置界面。
   - `src/mcp.ts` & `src/ui-page.ts`：接入应用内工具 `tailor.setProfile` / `tailor_set_profile`（`visibility: ['app']` + 会话 `capability` token）与双语设置界面；Web 无 `__tailorSetProfile` 时保持零写控件只读。
   - 自动化：`typecheck`、`build`（含 `antigravity-plugin/dist/panel-profile.js`）、`node --check dsh-plugin/client.js` 通过；新/改单测全部通过（`test/panel-profile.test.mjs`、`test/dynamic-profile.test.mjs`、`test/dsh-plugin.test.mjs`、`test/mcp.test.mjs`、`test/ui.test.mjs`）。

**待做 / 未验证边界**：
- **实机验收待做**：DSH / Codex / Antigravity 三端真实宿主中的「设置 → 刷新 → 撤回 → 再确认」交互与 `~/.tailor-profile/` 落地核验尚未执行；更新本机 Antigravity 安装副本需另行授权后运行 `agy plugin install`。
- **零正式库触碰**：`~/.tailor/`、`~/.tailor-pilot/` 与各同步目标零修改；本机 `~/.tailor-profile/` 未被本轮自动化写入；未推送远端。
- **前一阶段基线**：三端只读卡片实机验收见[验收记录](../ACCEPTANCE.md#zhe-12-只读画像卡片三端实机验收)与[本月记录](history/2026-12.md#zhe-12-只读画像卡片三端实机验收)。

## ZHE-11 · 最小真实只读观察（8/8 已完成，green）

2026-12-25 已在真实 Antigravity 会话完成 **8/8** 只读试点并达 **`green`** 门禁（准确率 `92.3%`、误报率 `7.7%`、漏识别率 `14.3%`、正式规则库零改动），详见[试点方案与首轮实证](../../docs/PILOT.md#首轮实证结果2026-12-2588-antigravity)与[验收记录](../../docs/ACCEPTANCE.md#zhe-11-最小真实只读观察88-实机验收)。`~/.tailor-pilot/` 保留本地数据备查（未清空）。

## ZHE-11 · L3 已冻结

无活动开发项。[L3-01 至 L3-05](../TRIAL.md#l3-05-评估与审计验收)均已通过隔离合成验收与全套回归（215/215），L3 机制已冻结；见[本月记录](history/2026-12.md#zhe-11-l3-05)。L3-05 成果纳入本地 checkpoint（未推送）。不重复规划，不追加实验。未授权观察、真实数据采集、宿主接入、试用、写正式规则、同步或续用。

## L2 已冻结

见[集中验收与限制](../LEARNING.md#任务三验收与冻结)和[本月归档](history/2026-12.md#zhe-11-l2-任务三)。L1、L2 成果已纳入本地提交 108f9fe。L2 默认关闭，候选未生效，未发布。不追加实验。

## L1 已冻结

本地只读原型已结项，无活动开发项。见[冻结范围](../PLAN.md#l1-冻结范围)、[验收与限制](../ACCEPTANCE.md#l1-结项)和[本月记录](history/2026-12.md#zhe-11-p0p1)。不追加实验，不接入日常会话。未发布。

- 关联核心能力 [ZHE-12 动态用户画像](../PLAN.md#zhe-12) 已单独进入 Backlog，未排期，不阻塞 ZHE-11。设计交界处时核对七个维度、三种状态和独立证据要求。未授权采集或建档。
- 未授权真实数据采集、生产积累、试用、写规则或同步。不要自动进入下一阶段。

## 规划收口（2026-12-25）

- 当前主线聚焦 **ZHE-11（AI 主动复盘与自主补充规则）** 与 **ZHE-12（动态用户画像）**，详见 [规划顺序](../ISSUES.md#当前规划)。
- ZHE-5 / T-15、ZHE-9 / T-16、写操作面板与桌面壳、T-30 后续扩展已**冻结后置**；显式事实卡、技能/工作流沉淀、遵守度自动统计列为**低优观察**。

## 宿主安装边界

- [T-30](../ACCEPTANCE.md#t-30-统一安装与宿主匹配) Codex 当前启动器限 Windows；后续扩展（升级/卸载、非 Windows Codex 启动器、新增宿主适配）已**冻结后置**。保留现有宿主插件，不自动升级。安装与交互的验收范围见[本月记录](history/2026-12.md)。
