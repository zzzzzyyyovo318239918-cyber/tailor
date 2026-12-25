# 当前任务

## ZHE-12 · 最小三维动态画像隔离原型 + ZHE-11 提取协议校准（已落地，228/228）

- **ZHE-11 提取协议校准（零动冻结内核）**：已更新 [REFLECT.md](../../skills/tailor/REFLECT.md) 与 [PILOT.md](../../skills/tailor/PILOT.md)，覆盖三项首轮偏差：① 区分正常协作与可避免缺上下文摩擦，且不得静默隐藏 `abstain` / `blocked` 事件；② 不读 `~/.tailor/` 但先核对当前会话上下文已加载规则，不确定标 `unknown` 而非兜底 `none`；③ 明确 `effect` 五级判定表避免工程主题偏高标成 `experience`。`src/reflection.ts`、L1/L2/L3 冻结内核**零改动**。未同步至工作区外 `~/.agents/skills/tailor/`。
- **ZHE-12 最小三维隔离原型**：已新增 `src/dynamic-profile.ts`、`src/dynamic-profile-cli.ts`（CLI `tailor user-profile`）与[说明文档](../DYNAMIC_PROFILE.md)，独立隔离于 `~/.tailor-profile/`（拒绝 `--home` 及与 `~/.tailor`/`~/.tailor-pilot` 重叠），仅定义三维封闭枚举（`communication` / `workflow` / `expertise`）、三态机（`observing` 永不自动升级 / `confirmed` 仅显式确认 / `expired` 停止引用）、防自证拦截（`profile-induced` / `self-rating` / `silence`）、`originId` 去重、同槽冲突暂停与临时项 TTL 失效。
- **UI 只读预留槽**：`UiState.dynamic_profile` 与手册标签页（`profile`）已预留只读展示槽（`writeEnabled=false`、`grants=[]`），不写入磁盘、不开放 UI 编辑/确认。
- **验证与盲区**：`npm.cmd run typecheck`、`npm.cmd run build`、`npm.cmd test` 全部通过（**228/228**）。未验证：真实浏览器/四端宿主面板的视觉验收、宿主技能同步后的跨宿主补测（`dsh=0`、`delivery=0`、`explicit-correction=0`）。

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
