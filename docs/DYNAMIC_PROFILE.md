# ZHE-12 最小三维动态画像（隔离原型）

状态：**已拍板并实现独立隔离原型（`~/.tailor-profile/`，三维封闭枚举 + 中英文权威词表），并按 [UI 需求基线 v1.4](UI_REQUIREMENTS.md) 获批在 DSH / Codex / Antigravity 三端开放最小可控的隔离设置界面（仅写 `~/.tailor-profile/`）；未接入正式 `~/.tailor`、未接入宿主技能，Web（`tailor ui`）与 Claude Code 保持只读。**

本模块依据 [ZHE-11 8/8 首轮实证](PILOT.md#首轮实证结果2026-12-2588-antigravity) 中 `profile=6/14 (42.9%)`（`communication=4`、`workflow=1`、`expertise=1`，其余 4 维为 `0`）的反推结果落地，遵守零新增运行时依赖、零自由文本、禁止自我验证与默认隔离原则。

## 已拍板决策

| 决策项 | 结论 |
|---|---|
| 存储隔离 | 独立目录 `~/.tailor-profile/`（`--profile-home` / `TAILOR_PROFILE_HOME` 覆盖）；代码层拒绝 `--home`、拒绝与 `~/.tailor` / `~/.tailor-pilot` 重叠或含正式标记的目录 |
| 首版维度 | 仅定义三维枚举（`communication` / `workflow` / `expertise`，18 键 / 54 值不变）；其余 4 维（`decision` / `risk` / `efficiency` / `pain-history`）留路线图，不进 schema |
| 数据形态 | 纯封闭枚举 + opaque UUIDv4（`id` / `originId` / `projectId`）+ 时间戳；不存原话、备注、路径、项目名或人格推断；错误不回显输入 |
| 三种状态 | `observing`（观察中，永不自动升级） / `confirmed`（仅显式用户确认可进入） / `expired`（停止引用，恢复须重新确认） |
| 防自证 | 拦截 `profile-induced` / `self-rating` / `silence` 反证；`originId` 去重；同槽不同值标记 `conflict` 并暂停引用（`usable=false`）；`grants` 恒为 `[]` |
| UI 设置范围（v1.4） | **DSH / Codex / Antigravity** 三端「说明书」页开放最小可控设置（全局 3D 封闭枚举下拉保存并自动取代同槽旧值、单条撤回、观察中/冲突/已失效条目确认与撤回）；无自由文本、无 UI 清空全库（`clear` 留 CLI）、无项目/临时新建表单、不触发 `sync`；**Web 与 Claude Code 保持只读**；`UiState.dynamic_profile.writeEnabled` 保持 `false`（仅由各宿主受控写通道执行） |

## 封闭枚举词表与中英文展示名（权威源：`src/dynamic-profile.ts` → `DYNAMIC_PROFILE_CATALOG`）

### 维度 1：`communication` — 沟通偏好（Communication）

| 键（Key） | 中文名 | 英文名 | 枚举值（Value）与中英文展示名 |
|---|---|---|---|
| `answer-order` | 回答顺序 | Answer order | `conclusion-first` 先给结论 / Conclusion first；`steps-first` 先给步骤 / Steps first；`context-first` 先给背景 / Context first |
| `length` | 回复篇幅 | Reply length | `concise` 简洁 / Concise；`balanced` 适中 / Balanced；`detailed` 详尽 / Detailed |
| `question-format` | 提问方式 | Question format | `options-prompt` 选项弹窗 / Options prompt；`plain-text` 纯文本提问 / Plain text；`batch-questions` 汇总后批量提问 / Batch questions |
| `terminology` | 术语语言 | Terminology language | `zh-with-en-terms` 中文为主（保留英文术语） / Chinese with English terms；`zh-only` 纯中文 / Chinese only；`en-only` 纯英文 / English only |
| `tone` | 表达风格 | Expression style | `direct` 直截了当 / Direct；`neutral` 客观中性 / Neutral；`guided` 循序引导 / Guided |

### 维度 2：`workflow` — 工作习惯（Workflow）

| 键（Key） | 中文名 | 英文名 | 枚举值（Value）与中英文展示名 |
|---|---|---|---|
| `edit-mode` | 修改前节奏 | Pre-edit rhythm | `plan-before-edit` 先出方案再改 / Plan before edit；`direct-edit` 直接修改 / Direct edit；`confirm-before-edit` 改前逐项确认 / Confirm before edit |
| `verify-cadence` | 验收节奏 | Verification cadence | `batch-verify` 阶段汇总验收 / Batch verification；`step-verify` 每步即时验收 / Step-by-step verification；`minimal-verify` 最小必要验收 / Minimal verification |
| `read-scope` | 上下文阅读范围 | Context reading scope | `minimal-read` 最小按需读取 / Minimal on-demand；`targeted-read` 定向读取相关文件 / Targeted files；`broad-read` 全面通读上下文 / Broad context |
| `phase-grouping` | 阶段与提交划分 | Phase & commit grouping | `checkpoint-per-phase` 每阶段建 Checkpoint / Checkpoint per phase；`single-commit` 完成后单次提交 / Single commit at end；`separate-analysis-action` 先分析对齐再动手 / Separate analysis & action |
| `handoff` | 汇报与交接方式 | Handoff & reporting | `summary-first` 先给结论摘要 / Summary first；`diff-first` 先看改动差异 / Diff first；`checklist` 按验收清单汇报 / Checklist |

### 维度 3：`expertise` — 解释深度（按领域）（Explanation Depth）

- 领域键（8 项）：`frontend` 前端与界面 / Frontend & UI、`backend` 后端与服务 / Backend & services、`tooling` 工具链与脚本 / Tooling & scripts、`git` Git 与版本控制 / Git & version control、`architecture` 架构与设计 / Architecture & design、`testing` 测试与验收 / Testing & verification、`docs` 文档与写作 / Docs & writing、`general` 通用领域 / General。
- 共用值（仅表达解释深度，不评定个人能力）：`high-level` 只讲要点（精简） / High-level summary、`balanced` 适中解释 / Balanced explanation、`deep-dive` 深入拆解（含细节） / Deep dive。

### 元字段展示名

- **状态（state）**：`confirmed` 已确认 / Confirmed；`observing` 观察中 / Observing；`expired` 已失效 / Expired。
- **作用域（scope）**：`global` 全局 / Global；`project` 项目 / Project；`temporary` 临时 / Temporary。
- **来源（sourceKind）**：`user-explicit` 用户显式设置 / User explicit；`work-signal` 工作信号观察 / Work signal。
- **失效原因（expireReason）**：`user-retracted` 用户撤回 / User retracted；`superseded` 被新偏好取代 / Superseded；`condition-gone` 适用条件消失 / Condition gone；`ttl-expired` 临时期限已到 / TTL expired。

## UI 隔离写边界与交互语义

- **写通道**（`src/panel-profile.ts`）：仅允许 `set`（全局封闭枚举偏好，强制 `explicitConfirmation: true`；同槽位其他非失效 `confirmed`/`observing` 条目自动标为 `expired` + `superseded`；若同槽位已有同值非失效 `observing` 条目则原地晋升而非重复新增）、`confirm`（确认已有 `observing` 或重确认 `expired` 条目）、`retract`（单条置为 `expired` + `user-retracted`）。不接收 `profileHome`、`home`、`scope`、`projectId`、`expiresAt`、`reason`、`clear` 或任何自由文本。
- **DSH**：同源 `POST /tailor-dsh/api/profile`，沿用本地回环、`Host`/`Origin`/`X-Tailor-Session`、`X-Tailor-Panel: profile`、`application/json` 及 1KB 请求体上限校验。
- **Codex / Antigravity MCP Apps**：应用内工具 `tailor.setProfile` / `tailor_set_profile`（`visibility: ['app']`、`readOnlyHint: false`），要求会话随机 `capability` token。
- **零正式库触碰**：所有面板画像写入均在服务端解析 `resolveDynamicProfileHome(undefined, env, cwd)` 并经 `assertIsolatedDynamicProfileHome` 校验，仅写入 `~/.tailor-profile/dynamic-profile.json`，对 `~/.tailor/`、`~/.tailor-pilot/` 与同步目标零修改。

## CLI 与回退

为避免与现有只读说明书命令 `tailor profile`（`src/profile.ts`）冲突，独立命令名为 `tailor user-profile`：

```text
tailor user-profile status   [--profile-home <dir>] [--json]
tailor user-profile observe  [--profile-home <dir>] [--json]   # stdin 传入封闭枚举 work-signal JSON
tailor user-profile confirm  [--profile-home <dir>] [--json]   # stdin 传入 explicitConfirmation: true JSON
tailor user-profile expire   <id> --reason <user-retracted|superseded|condition-gone|ttl-expired> [--profile-home <dir>] [--json]
tailor user-profile list     [--state <state>] [--dimension <dim>] [--profile-home <dir>] [--json]
tailor user-profile snapshot [--profile-home <dir>] [--json]   # 同 UiState.dynamic_profile 只读投影
tailor user-profile clear    [--profile-home <dir>] [--json]
```

- **回退**：执行 `tailor user-profile clear` 删除 `dynamic-profile.json` 并在目录为空时移除 `~/.tailor-profile/`，对 `~/.tailor` 与 `~/.tailor-pilot` 零影响。
- **注意**：`src/reflection.ts`、`src/reflection-input.ts`、`L2`、`L3` 冻结内核均未改动。
