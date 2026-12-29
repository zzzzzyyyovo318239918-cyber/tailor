# ZHE-11 最小真实只读观察（Real Read-Only Pilot）

状态：**首轮 8/8（2026-12-25）与二轮校准靶向复测 5/5（2026-12-26，2026-12-29 正式归档）均已在 Antigravity 达 `green` 门禁，正式规则库零改动；痛点四向分流与机械护栏校准已完成（本机技能目录已同步 4/4 SHA-256 一致；按用户决定跳过 DSH 5/5 集中人工复测，以 Antigravity 两轮 13/13 `green` 归档收口，DSH 实机样本标为未验证，操作卡保留按需使用）**。

本试点在不改动已冻结的 L1 / L2 / L3 内核的前提下，以最小风险验证 AI 主动复盘在真实日常任务中的识别准确率、误报率、漏识别率，以及真实痛点在「行为规则（ZHE-11）」与「动态用户画像（ZHE-12 七维）」之间的分布。

## 已拍板决策

| 决策项 | 结论 |
|---|---|
| 试点宿主 | **Antigravity（主力）/ DSH（可选）**（共用 `~/.agents/skills/tailor/` 与 `~/.tailor-pilot/`，按 `host` 枚举区分） |
| 触发方式 | **纯手动显式口令**「试点复盘」（前台答复交付后触发，与正式写规则的「复盘」/「记下来」严格区分） |
| 数据隔离 | 独立目录 `~/.tailor-pilot/`（可用 `--pilot-home` 或 `TAILOR_PILOT_HOME` 覆盖），代码层拒绝指向 `~/.tailor` 及其子/父目录或含正式库标记的目录 |
| 脱敏粒度 | **纯封闭枚举，零自由文本**（不存原话、备注、代码、路径、项目名、凭据或推理文本；错误不回显输入） |
| 落地形态 | 新增独立隔离命令 `tailor pilot status\|record\|list\|summary\|clear`（零新增运行时依赖，不改 L1/L2/L3 冻结模块） |

## 标注闭环与数据口径

每轮「试点复盘」调用冻结的 `tailor reflect` 做纯内存预览，再用一次弹窗完成标注：

1. **四选一判决（per finding）**：
   - `accurate`（准确）
   - `scene-only`（仅限此场景）
   - `inaccurate`（不准确，可选标 `falsePositiveKind`：`normal-collaboration` / `required-review` / `over-generalized` / `speculation` / `other`）
   - `observe`（暂观察）
2. **缺口归类（`accurate` / `scene-only` 必填）**：`rule`、`profile:<ZHE-12 七维>`（`communication` / `decision` / `workflow` / `risk` / `expertise` / `efficiency` / `pain-history`）、`execution-gap`、`vocab-gap`、`one-off`。
3. **漏识别检查（每任务必问）**：记录漏识别条数、`reason`（`extract-missed` / `vocab-gap` / `over-filtered` / `unknown`）及非 `none` 的 `gapKind`。
4. **打扰度（可选）**：`none` / `low` / `medium` / `high`。

## 试点规模、核心指标与退出门禁

- **规模**：目标 8 个真实日常任务（下限 5 个、上限 10 个），自然顺序纳入，总观察期 ≤ 10 天。
- **核心指标**（由 `tailor pilot summary` 输出，分母为 0 时返回 `null` / `N/A`，同时列报 `observe` 与 `unreviewed` 数）：
  - `accuracyRate` = `accurate / (accurate + scene-only + inaccurate)`
  - `partialAcceptanceRate` = `scene-only / evaluated`
  - `effectiveAcceptanceRate` = `(accurate + scene-only) / evaluated`
  - `falsePositiveRate` = `inaccurate / evaluated`
  - `missRate` = `misses.total / (accurate + scene-only + misses.total)`
  - `gaps` = 对 `accurate + scene-only + misses` 的规则 vs `ZHE-12` 七维分布矩阵。
- **止损告警（`stopLossAlerts`）**：
  - `consecutive-high-fp`：最近 3 个含已评价 finding 的任务误报率均 > 50%
  - `high-disruption`：任一任务记录 `disruption = high`
  - `sample-cap-reached`：任务数达到 10
  - 人工红线：任何一次触碰 `~/.tailor` 或泄露敏感原文、或明显阻塞前台答复，立即停止。
- **门禁判定（`readiness`）**：
  - `insufficient-samples`：任务数 < 5 或已评价 finding < 8
  - `red`：误报率 > 40%
  - `green`：准确率 ≥ 60%、有效认可率（含 `scene-only`）≥ 75%、误报率 ≤ 25%
  - `yellow`：其余情况（优先排查词表/反证/提取协议，暂不升 L2）

## CLI 与回退

```text
tailor pilot status  [--pilot-home <dir>] [--json]
tailor pilot record  [--pilot-home <dir>] [--json]   # stdin 传入封闭枚举 JSON（≤64 KiB）
tailor pilot list    [--pilot-home <dir>] [--json]
tailor pilot summary [--pilot-home <dir>] [--json]
tailor pilot clear   [--pilot-home <dir>] [--json]
```

- `tailor pilot` 显式拒绝 `--home` 参数，避免误指正式 `~/.tailor`。
- `record` 采用独占目录锁 `.lock` 与 `.pending` 原子替换；损坏或残留锁时报错退出，不静默覆盖。
- **回退**：执行 `tailor pilot clear` 删除 `observations.json` 并在目录为空时移除 `~/.tailor-pilot/`，对正式 `~/.tailor`、规则、候选、事件与同步目标零影响。代码侧可直接从本地 backup 标签回退。

## 首轮实证结果（2026-12-25，8/8 Antigravity）

- **门禁与安全**：`readiness=green`、`stopLossAlerts=[]`，正式规则库与事件日志全程零写入；打扰度 `none=7`、`low=1`。
- **样本与指标**：
  - 任务：`8/8`（`antigravity=8`、`dsh=0`；`research=5`、`development=1`、`review=1`、`other=1`；`self-review-only=8`）。
  - 发现：总计 `15` 条，已评 `13` 条（`accurate=12`、`scene-only=0`、`inaccurate=1` [`normal-collaboration`]；`observe=0`、`unreviewed=2`）。
  - `accuracyRate=92.3%`、`partialAcceptanceRate=0.0%`、`effectiveAcceptanceRate=92.3%`、`falsePositiveRate=7.7%`。
  - 漏识别：`2` 条（`missRate=14.3%`，全为 `over-filtered`；`extract-missed=0`、`vocab-gap=0`）。
- **缺口矩阵（14 个真实痛点）**：
  - **动态画像 `ZHE-12`**：`6`（`42.9%`）— `communication=4`、`workflow=1`、`expertise=1`（其余 4 维均为 `0`）。
  - **行为规则 `rule`**：`5`（`35.7%`）。
  - **已有规则漏执行 `execution-gap`**：`3`（`21.4%`）。
- **3 项机制发现**：
  1. 全部 2 次 `over-filtered` 漏识别精准对应 2 条被 L1 `abstain` 静默隐藏的 `unreviewed` 事件（`counter: ["collaboration"]` + `context: "no"`）。
  2. 3 条 `execution-gap` 中有 2 条被宿主标为 `rule: "none"`，说明收尾提取未先对照当前生效规则。
  3. 15/15 条发现均落在 `R2`（`13`）或 `R3`（`2`），`R0/R1` 为 `0`（部分工程主题 `diagnosis`、`investigation`、`implementation` 的 `effect` 被偏高标成 `experience`）。
- **样本边界**：单宿主（`antigravity`）、约 75 分钟窗口、`research` 占 5/8、`delivery=0`、`explicit-correction=0`。
- **下一步**：已完成二轮 5/5 靶向校准复测（见下节）与 2026-12-29 四向痛点分流加固；不擅自改动已冻结的 L1/L2/L3 内核。

## 二轮校准靶向复测结果（2026-12-26，5/5 Antigravity）

独立隔离目录 `~/.tailor-pilot-r2`（跨度约 `3.5 h`），正式归档见 [ACCEPTANCE.md](ACCEPTANCE.md#zhe-11-二轮校准靶向复测55-antigravity-实机验收)。

- **门禁与样本**：`readiness=green`、`stopLossAlerts=[]`、`formalRulesTouched=0`、打扰度 `none=4 / low=1`；任务 `5/5`（`antigravity=5`、`dsh=0`；`development=2`、`review=1`、`research=1`、`delivery=1`；`withExplicitCorrection=2`、`selfReviewOnly=3`）。
- **发现与比率**：总计 `17` 条，已评 `13` 条（`accurate=11`、`scene-only=1`、`inaccurate=1` [`normal-collaboration`]、`observe=0`、`unreviewed=4` [`2 blocked + 2 abstain`]）；准确率 `84.6%`、部分认可率 `7.7%`、有效认可率 `92.3%`、误报率 `7.7%`、**漏识别率 `0.0%`（`0/12`）**。
- **缺口分布（12 个已确认痛点）**：`execution-gap=5`（`41.7%`）、`profile=3`（`25.0%`：`communication=2`、`workflow=1`）、`rule=2`（`16.7%`）、`one-off=2`（`16.7%`）、`vocab-gap=0`。
- **C1 / C2 / C3 对照首轮 8/8**：
  - **C1（`collaboration` 滥标 + `abstain`/`blocked` 透出）**：**通过** — `counter: ["collaboration"]=0`、`over-filtered=0`（首轮 `2`，漏识别率 `14.3% → 0.0%`）。
  - **C2（对照已加载规则检查 `rule`）**：**明显改善，留 1 残余与 1 误标** — `execution-gap` 命中 `rule="missed"` 由 `1/3 (33.3%)` 升至 `4/5 (80.0%)`，仍留 `1/5` 标为 `rule="none"`，另出现 `1` 例正常协作误标 `rule="missed"`。
  - **C3（工程 `effect` R0/R1 分级）**：**通过** — `R0/R1` 由 `0/15` 升至 `10/17`（`R0=3 / R1=7 / R2=7 / R3=0`），`effect="unknown"` 为 `0`。

## 四向痛点分流与机械护栏校准（2026-12-29）

针对二轮 1/5 `execution-gap` 残余与 1 例正常协作误标，在**零改动冻结内核 L1/L2/L3 与 `src/pilot.ts`** 的前提下完成协议与只读建议升级：

1. **强制两步规则预检与协作反例**（[skills/tailor/REFLECT.md](../skills/tailor/REFLECT.md)）：构造 `facts` 前先在内存列举当前上下文已加载规则 ID（如 `r-NNNN`）与遵守状态（`followed` / `missed` / `conflict`），再映射 `fact.rule`；明确禁止将正常协作误标为 `rule: "missed"`，并补充 `execution-gap`（`repair-execution`）合成反例。
2. **痛点四向分流判定表**：按 Procedural（`Rules`）/ Semantic（`Profile`）/ Episodic（`Execution-Gap`）/ **机械护栏（Hook / Lint / Test / Script）** 严格分流，一次性特例直接丢弃；`skills/tailor/PILOT.md` 在简洁预览中为每条 actionable finding 附一行只读参考去向，不诱导自动写入。
3. **高复发规则机械护栏建议**（`src/prune.ts`）：`high_recurrence` 只读建议补齐“或下沉为机械检查（hook / lint / test），而非仅靠文本提示词”，不改变 `PruneReport` JSON schema 与只读语义。
4. **DSH 跨宿主靶向复测指引**：详见 [skills/tailor/PILOT.md](../skills/tailor/PILOT.md) 的 Cross-Host DSH Runbook（`host: "dsh"`、`ask_user_question`、独立目录 Windows PowerShell `--pilot-home "$HOME\.tailor-pilot-dsh-r2"` [勿传字面 `~`]、5 个自然日常任务与外部只读 SHA-256 零改动核对）。**2026-12-29 按用户决定跳过 DSH 5/5 集中真实会话复测**，不纳入当前验收门禁；本机技能目录已完成同步，操作卡保留供日后按需抽查，DSH 端实机样本保持未验证边界。

## 合成输入示例

参见宿主协议 [skills/tailor/PILOT.md](../skills/tailor/PILOT.md)。
