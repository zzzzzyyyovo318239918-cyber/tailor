# ZHE-12 最小三维动态画像（隔离原型）

状态：**已拍板并实现独立隔离原型（`~/.tailor-profile/`，三维封闭枚举，只读 UI 预留槽）；未接入正式 `~/.tailor`、未接入宿主技能、未启用写操作面板。**

本模块依据 [ZHE-11 8/8 首轮实证](PILOT.md#首轮实证结果2026-12-2588-antigravity) 中 `profile=6/14 (42.9%)`（`communication=4`、`workflow=1`、`expertise=1`，其余 4 维为 `0`）的反推结果落地，遵守零新增运行时依赖、零自由文本、禁止自我验证与默认隔离原则。

## 已拍板决策

| 决策项 | 结论 |
|---|---|
| 存储隔离 | 独立目录 `~/.tailor-profile/`（`--profile-home` / `TAILOR_PROFILE_HOME` 覆盖）；代码层拒绝 `--home`、拒绝与 `~/.tailor` / `~/.tailor-pilot` 重叠或含正式标记的目录 |
| 首版维度 | 仅定义三维枚举（`communication` / `workflow` / `expertise`）；其余 4 维（`decision` / `risk` / `efficiency` / `pain-history`）留路线图，不进 schema |
| 数据形态 | 纯封闭枚举 + opaque UUIDv4（`id` / `originId` / `projectId`）+ 时间戳；不存原话、备注、路径、项目名或人格推断；错误不回显输入 |
| 三种状态 | `observing`（观察中，永不自动升级） / `confirmed`（仅显式用户确认可进入） / `expired`（停止引用，恢复须重新确认） |
| 防自证 | 拦截 `profile-induced` / `self-rating` / `silence` 反证；`originId` 去重；同槽不同值标记 `conflict` 并暂停引用（`usable=false`）；`grants` 恒为 `[]` |
| UI 预留 | `UiState.dynamic_profile` 与手册标签页（`profile`）新增**只读预留槽**（`writeEnabled=false`）；不开放 UI 写入与确认 |

## 封闭枚举词表（`src/dynamic-profile.ts`）

- **`communication`**：`answer-order`（`conclusion-first` / `steps-first` / `context-first`）、`length`（`concise` / `balanced` / `detailed`）、`question-format`（`options-prompt` / `plain-text` / `batch-questions`）、`terminology`（`zh-with-en-terms` / `zh-only` / `en-only`）、`tone`（`direct` / `neutral` / `guided`）。
- **`workflow`**：`edit-mode`（`plan-before-edit` / `direct-edit` / `confirm-before-edit`）、`verify-cadence`（`batch-verify` / `step-verify` / `minimal-verify`）、`read-scope`（`minimal-read` / `targeted-read` / `broad-read`）、`phase-grouping`（`checkpoint-per-phase` / `single-commit` / `separate-analysis-action`）、`handoff`（`summary-first` / `diff-first` / `checklist`）。
- **`expertise`**：域 `frontend` / `backend` / `tooling` / `git` / `architecture` / `testing` / `docs` / `general`，值（仅解释深度，不评定个人能力）`high-level` / `balanced` / `deep-dive`。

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
