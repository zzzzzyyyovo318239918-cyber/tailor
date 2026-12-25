# ZHE-11 最小真实只读观察（Real Read-Only Pilot）

状态：**仓库内工具与协议已实现并通过隔离合成验证；技能已本地安装至 `~/.agents/skills/tailor/` 以待真实任务触发，5–10 任务观察数据尚未采集**。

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

## 合成输入示例

参见宿主协议 [skills/tailor/PILOT.md](../skills/tailor/PILOT.md)。
