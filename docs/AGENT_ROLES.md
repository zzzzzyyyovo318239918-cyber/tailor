# Tailor 多 Agent 分工（DSH / Codex / Gemini）— 讨论稿

> **状态：讨论稿，非执行规则（2026-12-22）。** 本文档仅用于讨论和后续决策，未绑定到任何 agent 入口文件，不能作为强制分工或自动执行依据；实际执行以用户即时指令和 `AGENTS.md` 的固定约定为准。
>
> 适用于 Tailor 项目中同时使用 DeepSeek Harness（DSH）、Codex、Gemini（Antigravity）时的协作。
> 本文件只提供角色边界与交接方式的建议，不替代各工具的权限与用户审批要求；与用户即时指令或 `AGENTS.md` 的安全、隐私、审批边界冲突时，以后者为准。

## 1. 一句话分工

- **DSH：主控与集成者（Lead / Integrator）** — 接需求、拆任务、主写主工作树、本地 checkpoint、DSH 侧集成与日常验收、最终向用户汇报。
- **Codex：独立验证者兼 Codex 集成负责人（Verifier / Release Gate / Codex surface owner）** — 独立复现与审查；拥有 Codex 插件、MCP Apps 入口与 Codex 侧验收。
- **Gemini：方向评估与对抗性评审（Direction Reviewer / Red Team）** — 挑战路线与范围、找反例和文档矛盾、外部调研与验收场景设计；默认只读评审。

## 2. 职责、交付物与边界

### DSH

- **负责**：需求澄清与范围登记；任务拆分与排序；`src/`、`test/`、CLI 与 Web/DSH 面板的主实现与集成；`docs/PLAN.md`、`docs/ISSUES.md` 契约与状态维护；本地 checkpoint（commit + backup tag + bundle）；日常自动化与运行验证；版本准备；汇总三方结论向用户汇报。
- **交付物**：commit / 分支、变更摘要、实际执行的测试与结果、未验证项、风险与待决策点、checkpoint 信息。
- **不做**：未经用户批准 push、创建 Release、改写历史、修改其他工具的配置；覆盖其他 agent 未提交的改动；把个人规则或 `~/.tailor` 数据写入公开仓库；用测试或模拟结果冒充真实使用验收。

### Codex

- **负责**：独立验证（干净 worktree 或临时环境复现）、审查契约/安全/隐私、核对测试与文档是否一致、发布候选 Gate 清单；Codex 桌面版插件（`codex-plugin/**`、`src/mcp.ts` 的 MCP Apps 面、`tailor sync --target codex` 兼容性、Codex 侧设置页验收）。需要写代码时在独立分支 `agent/codex/<task>` 提交并交接，由 DSH 复核集成。
- **交付物**：验证报告（命令、环境、结果、未覆盖项）、按严重度排列的审查发现、Codex 侧修复的 commit / 分支、验收记录。
- **不做**：未经协调直接改 `main` 上的共享文件；push / Release；手改 Codex 配置或插件缓存（走插件管理器）；把本机 Codex 数据或路径提交到仓库。

### Gemini

- **负责**：方向、范围与取舍的独立评审；挑战假设并提出更小可验收切片；审查 `docs/PLAN.md`、`docs/ISSUES.md`、`docs/ACCEPTANCE.md`、README 的一致性与夸大表述；设计对抗性测试场景与边界用例；外部资料调研。需要写代码时只在用户或 DSH 明确指派的独立分支 `agent/gemini/<task>` 上做，并交接给 DSH。
- **交付物**：评审备忘录（结论、依据、风险、建议选项）、问题/反例清单、可复现步骤、外部来源链接。
- **不做**：默认修改仓库主分支；自行扩大范围；发 Release；改 DSH/Codex 配置；把个人规则或私有数据写进文档或仓库。

## 3. 任务路由

| 任务类型 | 主做 | 独立复核 | 审批 |
| --- | --- | --- | --- |
| 方向/范围/路线取舍 | Gemini 评审 → DSH 汇总 | Codex 评估可行性与发布风险 | 用户 |
| 核心代码（CLI、store、sync、report、growth） | DSH | Codex | 高风险范围变更需用户 |
| DSH 面板与 DSH 同步目标 | DSH | Gemini（UX/文档，可选） | 插件安装等环境变更需用户 |
| Codex 插件、MCP Apps、Codex 同步目标 | Codex | DSH 集成验证 | 插件安装等环境变更需用户 |
| 文档、验收记录、发布说明 | 主实现者起草 | 另一工具复核 | — |
| 发布/推送 | DSH 准备候选 | Codex Gate + Gemini 文案审查（可选） | 用户明确批准 |

## 4. 协作协议

- **单一写者**：同一时间只允许一个 agent 在主工作树写入；并发开发使用单独的 worktree/分支（`agent/<tool>/<task>`），合并前由另一工具复核。写前运行 `git status --short`，遇到其他模型未提交的改动先停下报告，不覆盖、不回滚。
- **交接走文件**：不依赖聊天记录交接。交接摘要写明：目标/范围、分支与 commit、改动文件、执行过的命令与结果（含未验证项）、风险与未决问题、下一步建议。入口是 `docs/context/NOW.md` 或对应 `docs/ISSUES.md` 任务。
- **每个任务一个 owner**：由 DSH 在开始前标明主做和复核角色；复核者不顺手重写实现，发现的问题先反馈给 owner。
- **分歧处理**：各方给选项、代价和证据；不能收敛时由用户决定，由 DSH 记录在 `docs/PLAN.md`（契约）、`docs/ISSUES.md`（任务）、`docs/ACCEPTANCE.md`（验收）或 `docs/context/NOW.md`。不静默推翻其他人的决定。
- **完成与提交**：按 `AGENTS.md` 的 Checkpoint & backup protocol 本地提交；push、Release、历史改写仍需用户单独批准。
- **验证口径**：复用已验证结论时写明对应 commit、版本、环境；相关代码/依赖/环境变化后只重跑受影响范围；真实使用路径验收与单元/模拟验收分开报告。
- **隐私**：遵守 `AGENTS.md` 的 Public-repo privacy；不提交个人规则、个人路径、真实 `~/.tailor` 数据或凭据；示例一律使用合成内容。
- **不越权改配置**：各工具不修改其他工具的配置、凭据或插件缓存；安装/卸载/启用插件只走各自的管理器，并按环境变更授权执行。
- **时效**：文档可能落后于实现，动手前以源码、测试与实时状态为准。

## 5. 当前环境事实（按需核验）

- **DSH**：DeepSeek Harness（桌面 profile `desktop`，DSH 0.3.x）；个人规则在 `~/.dsh/AGENTS.md`；原生面板目录 `dsh-plugin/` 由 DSH 主责。
- **Codex**：Codex 桌面版 `26.1215.5372.0`（`OpenAI.Codex` 包，Codex 模式）；Tailor 面板从 **插件管理 → Tailor → 打开设置** 进入（settings entrypoint，不使用会叠加聊天输入条的 global entrypoint）；规则同步目标为 `~/.codex/AGENTS.md`。
- **Gemini**：Antigravity；全局规则在 `~/.gemini/config/GEMINI.md`，项目根 `GEMINI.md` 指向 `AGENTS.md`。历史贡献（v0.1 的 T-09–T-14、方向评估）仅作背景，不构成永久职责绑定。

## 6. 新任务默认流程

1. 用户提出需求 → DSH 确认目标、范围、验收标准并登记到 `docs/context/NOW.md` 或 `docs/ISSUES.md`。
2. DSH 判断需要的复核类型：方向/契约找 Gemini，独立验证/发布找 Codex，Codex 侧工作由 Codex 主责。
3. owner 在分配的分支/工作树实现或评审，按交接格式产出。
4. DSH 集成并运行受影响验证，更新文档，做本地 checkpoint。
5. 涉及发布时：DSH 准备候选；Codex 给出 Gate 结果；Gemini 复核用户可见声明（可选）；用户批准后执行 push/Release 并记录。
