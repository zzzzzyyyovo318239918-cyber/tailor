# Tailor 产品计划

v0.4.0 已发布，当前分支正在推进「**瘦身清理 + 跨端成长闭环**」（2026-12-30 用户批准契约）：① 清理 5 类非核心/休眠模块（`schedule`/`dispatch`、L1 `closeout` + L3 `trial-*`、L2 `learning-*`/`pilot`/`reflect`、`claude-plugin/`、旧 `tailor profile` 与 `UiState.profile`）；② 打通三端对等同步（扩展 `SourceAgent` 为 `manual|dsh|codex|antigravity|claude-code`，新增 `antigravity` 目标 `~/.gemini/config/GEMINI.md` 及 `24,000 B` 独立预算、`tailor sync --all` 与 `--set-profile-sync` 持久化开关）；③ 三端原生面板升级至 **UI v1.9**（新增「候选确认/驳回」与「一键同步到宿主」两项受控操作及高复发机械护栏提醒，Web `tailor ui` 严格只读）；④ 打通 ZHE-11 轻量收尾 `self-review` 四向分流（`RuleSource.kind` 扩展 `self-review`、`CorrectionSource` 扩展 `self-review`、在 `skills/tailor/SKILL.md` 内聚静默收尾协议）。见[工作队列](ISSUES.md#当前规划)。

## ZHE-11

**AI 主动复盘与自主补充规则。** [P0/P1](ISSUES.md#zhe-11-本地任务)仅覆盖[设计归档](REFLECTION.md)和当前任务的 L1 只读预览。目标是让 AI 在本轮工作中自己发现问题、提出改进，并在后续同类任务中验证。[L2 跨任务学习积累](LEARNING.md#任务三验收与冻结)已通过 24 项合成验收并冻结。候选未生效，[L3 可逆试用与效果验证](TRIAL.md)已定稿，L3-01 至 L3-05（资格与授权、前瞻基线、临时应用与退出、效果对照与独立裁决、评估与审计）已通过合成验收并冻结。

### 现有流程的冲突与缺口

- 现有复盘依赖用户主动要求或明确纠正，收尾提醒同样依赖纠正。没有明确反馈时，AI 缺少主动发现问题的流程。
- 现有纠正必须有逐字原话。自查只能记录工作证据，不能将推测记作用户偏好或纠正事件。
- 现有技能要求用户选择后才保存候选，正式规则逐条确认。自主保存候选需要单独设计权限，是否允许自动生效另行决定。
- §11 的复发率仅覆盖已记录的纠正。用户沉默、放弃或缺少相似任务都不能证明改善。

### 两条并行的学习机制

1. **用户反馈学习（保留）**。记录明确纠正的原话与范围，匹配已有规则并标记冲突，由用户确认、暂存或放弃。继续跟踪纠正复发率。
2. **AI 自查**。从当前任务的结果、失败和返工中提取证据，说明原因和下次可执行的改进。先检查是否已有规则未执行。未来如获授权再去重、检查冲突与风险，单独标注 AI 候选，比较同类任务的重复失误、返工和完成结果。样本不足时标为待验证。两类信号分别统计。

### 用户痛点识别

先找出用户为完成原目标额外付出的成本。重点观察重复要求、纠正方向、代做细节决策、手动补操作、追问解释、反复核实六类信号，分别对应重复、纠正、决策、操作、理解和信任成本。分开描述可观察行为、可能原因和反证。排除需求变化、正常协作、授权要求和外部中断后，再判断哪些麻烦本可避免。

### 反事实复盘

在任务收尾时，用当时可获得的信息回答五个问题。

1. 用户为原目标多做了什么？
2. 其中哪些工作 AI 本可承担？
3. 当时是否具备所需的上下文、能力和授权？
4. 换一种做法能减少多少负担？会引入什么风险？
5. 哪些改进可用于下一次同类任务，怎样判断有效？

例如，用户因中断重发请求，先核对上次执行状态，避免重复操作。仅凭重发不能认定 AI 理解错误。若缺少写入授权，可提前列出影响范围，但不能代替用户授权。

### 证据分级

- **A 明确反馈**。用户直接表达困难或纠正。保留原意，按现有流程确认规则。确认了困难也不等于认可某个解决方案。
- **B 强证据**。多个独立任务出现同因返工且有证据支持。拟生成标明来源的 AI 候选，评估可逆试用，不能直接生效。
- **C 弱证据**。单次追问、重复操作或疑似遗漏。先观察，等待独立证据，不升格为偏好。
- **D 不确定**。仅有沉默、语气、中断或放弃。放弃本次推断，不建规则。

证据强度和行动风险分别判断，不凭模型自评分自动写入。仅在答案会改变后续行为时低频询问，让用户选择“准确、仅限此场景、不准确、暂时观察”。反馈过的同一问题不反复询问。

### 效果验证

按任务类型、复杂度和成功标准匹配改进前后的样本，分别统计用户反馈与 AI 自查。优先复用已有规则，检查未执行的原因。

- 识别准确率看已明确评价的判断中有多少获认可，部分认可单列。漏识别率看用户后来明确指出的问题中有多少此前未识别。另报样本量与未评价数，避免只看被确认的判断。
- 比较每项任务中用户额外干预次数、同类失误在可比机会中的复发比例，以及经用户判定无价值的询问占已评价询问的比例。
- 改进有效率看已完成验证的改进中，有多少在质量和权限边界得到保证的前提下降低了返工或额外干预。样本不足标为待验证。按结果建议保留、调整或撤回，不用对话轮次减少代替质量验证。

### 与动态用户画像的协作

先依据当前任务要求和适用的已确认规则判断行为是否偏离用户预期。画像只能提供可选语境，不能代替规则、授权或独立证据。例如，发布前按约定复核属于正常流程，不能据此推断信任不足。

画像的来源、状态和反证要求见独立工单 [ZHE-12](#zhe-12)。ZHE-11 可在没有画像的情况下依据当前任务证据复盘。

### L1 冻结范围

2026-12-23，L1 以[合成任务只读预览](ACCEPTANCE.md#l1-结项)结项。以下实验保留为证据，不继续扩展。

1. 正常答复优先。只在明确获知整项任务成功且最终答复已交付后，异步提取一次本任务的结构化事实。逐轮提取仅保留作对照。回合结束、空闲、超时都不能代替任务完成。
2. 本地判断只生成内存预览，正常完成且输入有效时复盘一次。关闭、失败、取消或边界不明时跳过。新任务到达即取消旧后台工作，丢弃迟到结果，不排队补跑。实验中的 250 ms 等待不作为产品承诺。
3. 日常宿主保持关闭。若另行授权接入，首选保留前台原会话，由 Codex app-server 独立线程承担后台工作。仅允许明确授权的最小输入，不自动复制会话。缺少可靠任务边界或无法保护前台响应时跳过复盘。此路线尚未部署。
4. 不采集个人数据，不跨任务积累，不写候选或规则，不试用或同步。真实宿主接入和 L2 以上能力均不在本次范围内。

### 实验依据与权限边界

L1 [多轮实验](ACCEPTANCE.md#l1-同一模型多轮提取)仅用于合成任务。每任务独立实例，默认关闭。开启时逐轮暂存结构化增量，后续同一事件仅可追加反证。普通答复先交付，回合结束不复盘。只有宿主明确确认整个任务成功完成且轮次齐全时才调用一次只读判断。失败、取消、断流、关闭或增量无效时丢弃，不重试。

[异步对照](ACCEPTANCE.md#l1-答复后异步提取)沿用相同边界。后台提取前只记已交付轮数。宿主确认任务成功、最后一条答复写出后，向同一合成会话请求一次整项任务的事实摘要。逐轮与异步路径互斥。关闭时请求取消并忽略迟到结果，无法保证已开始的模型计算立即停止。不得从历史会话恢复或把后台耗时计作答复耗时。

[前台优先实验](ACCEPTANCE.md#l1-新任务优先)仅在合成驱动器中启用。每个独立前台任务开始时取消上一任务尚未结束的后台工作。同一任务的追加轮次仍用原实例。成功收尾后先等待短暂空闲期，再提取一次。取消可使该任务复盘次数降为零，不补跑、不积压。传输按请求编号匹配，迟到结果不得交给新任务。取消通知、模型停止推理和用户收到答复是三个独立观测点。

复用本地存储、来源追溯和冲突检查。候选保存、规则启用和跨宿主同步分开处理，设计撤回路径。保留不扫描历史会话、不保存敏感原文的边界。[L3 授权与退出](TRIAL.md#授权与退出)采用分级授权，开始和结束简短告知，异常立即提示。按[独立基线](TRIAL.md#可比基线)验证用户减负，质量、必要验收与权限为硬约束。个人偏好、权限变化、覆盖旧规则和扩大范围需用户确认。本规划不改变下文现行契约，不授权自动写入、生效或同步。

## ZHE-12

### v3 · 四张文字卡片与双区免审核演进（已实现并通过三端实机验收，2026-12-26）

**Rules 管 AI 的行为，Profile 描述用户的背景与协作特征。** 刚性指令归入 `~/.tailor/` 的行为规则。画像独立保存在 `~/.tailor-profile/`，只提供语境，不授予权限，不改变当前任务要求或正式规则。权重顺序固定：**当前任务要求 > 正式规则 > 「我的说明」> 「AI 自动画像」**。旧版 18 键封闭枚举已关闭其设置交互验收队列。[旧版只读验收](ACCEPTANCE.md#zhe-12-只读画像卡片三端实机验收)仅作历史证据。

四张纯文字卡片均选填，标题和说明提供中英文，正文保留原文。**中英文兼顾的 UTF-8 字节上限与独立配额池**：单区正文 **1–600 B**（约 200 汉字 / 600 英文字符），四卡「我的说明」总计 **≤1,800 B**，四卡「AI 自动画像」总计 **≤1,800 B**，活跃总硬顶 **3,600 B**（仅占 64 KB 指令预算约 5.5%），客观依据 `basis` **1–360 B**，单次请求 **≤8 KiB**，单文件历史总上限 **1 MiB**。卡片定义、强化护栏、`version: 3` 存储、状态机与 CLI 见[画像契约](DYNAMIC_PROFILE.md)。

| 卡片 | 内容 |
|---|---|
| `background` 技术与领域背景 | 熟悉或不熟悉的领域、工具链和日常环境 |
| `collaboration` 复杂任务与协作方式 | 任务拆解、自主度和对齐节奏 |
| `cognition` 沟通与理解特点 | 有助于理解的信息视角与密度，不重复单条刚性规则 |
| `boundaries` 关注重点与敏感点 | 工作中的风险面与雷区，仅记录客观协作特征 |

### 谁能更新画像（v3 已实现并验收）

- **双区免审核（取消全部审批流）**：取消「待审核 / 采用 / 改写后采用 / 合并所选进草稿 / 驳回」审批流及面板内「复制 AI 整理提示」按钮。每张卡拆为两个语义解耦区域：
  - **「我的说明」（`zone: "user"`）**：用户手写、编辑、清空或从用户区历史回退；AI **永不**覆盖、改写或撤回。
  - **「AI 自动画像」（`zone: "ai"`）**：**单卡单段客观陈述句**；AI 免审核更新（`ai-update`），附脱敏客观依据（`basis` + `originId`）与完整不可覆盖历史；用户随时可编辑（`ai-save`）、清空（`ai-clear`）或从 AI 区历史回退；用户编辑或清空后 AI 仍可免审核更新，旧版全量保留在历史中。
- **强化陈述句护栏与零外部模型 API**：服务端仅对 `ai-update` 启用三类高置信度拦截（显式行为指令、隐性面向 AI 约束句式、心理/性格/人格定性标签），不拦截用户手动 `user-save` / `ai-save`。AI 自动更新由当前宿主会话模型调用本地 CLI 完成，零外部模型 API、零新增运行时依赖。
- **知情权与低打扰轻提示**：沿用跨卡累计 `nudge.updatesSinceAck` 达 **`3` 次** 时在宿主对话末尾发出单行非阻塞轻提示（单会话最多一次，沉默绝不作确认）。
- **兼容策略**：存储升至 **`version: 3`**（双区独立版本号）；读到 `version: 1` 或 `version: 2` 时统一识别为只读 `legacy` 拒写并保留原文件，禁止自动迁移或静默截断。
- 禁止自我验证。AI 输出、画像诱导的结果、自评和用户沉默均不构成证据。同源观察只计一次。不得自动扫描历史会话、存储密钥或敏感原话、推断人格或心理特征。不得由画像自动生成规则。

### 实施与验收顺序

1. **阶段 1，隔离验证（v2 / UI v1.5，已完成）**。2026-12-26 已在 DSH、Codex、Antigravity 完成[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)与[隔离回归](ACCEPTANCE.md#zhe-12-v2-阶段-1-隔离回归)。Web 与 Claude Code 保持只读，此阶段未接入同步。
2. **阶段 1.5，低打扰与合并走查（v2.1 / UI v1.6，已走查闭环并转向 v3）**。2026-12-26 完成 250/250 隔离回归与[三端实机走查](ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)，验证了隔离边界与零改动，并沉淀取消审批流、转向双区免审核的决议。
3. **ZHE-12 v3，双区免审核（UI v1.7，已完成）**。2026-12-26 已完成代码实现（`e09ea91` + `3c1dae7`）、**245/245** 隔离回归与[三端实机验收](ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)。仍不接入 `tailor sync`。
4. **阶段 2，独立同步区块（2026-12-26 评审定稿，尚未进入代码实现）**。定稿契约见[画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现)：`tailor sync` **默认关闭、显式开关开启、仅写入全局目标**（沿用 `dsh` / `codex` / `claude-code`；新增 `antigravity` 目标另行立项）；「我的说明」（`zone: "user"`）与可选「AI 自动画像」（`zone: "ai"`，默认关闭、显式开启为低权重软语境区块）分别使用独立命名空间 `tailor-profile:begin/end` 与 `tailor-profile-ai:begin/end`，与 Rules 块严格隔离、互不覆盖、禁止嵌套；严禁同步 `history`/`basis`/`originId`；提供 `--remove-profile`/`--remove-ai-profile` 幂等清理并复用单次 `.tailor.bak` 备份；分 **阶段 2a**（`user` 区核心同步 + `doctor`/`prune` 联合预算）与 **阶段 2b**（按需 `ai` 区）两段实施。当前仍未接入 `tailor sync`。

## 0. 决策快照

| 议题 | 决定 | 来源 |
|---|---|---|
| 产品定位 | 可迁移的个人 AI 规则层；不是训练模型、不是自动记忆；先让规则适合你 | 第 4–6 轮 |
| 首个用户 | 先用在自己身上；先做编码/项目工作，最终覆盖全部 AI 使用 | 第 5–6 轮 |
| 首个工具 | DSH 端到端；再 Codex / Claude Code；网页聊天后置 | 第 7 轮 |
| 核心闭环 | 纠正 → 候选规则 → 我确认 → 写入规则库 → 同步 AGENTS.md / CLAUDE.md → 新会话生效 | 第 4、7 轮 |
| 捕获方式 | DSH skill：说“记下来”即时提候选；说“复盘”扫本轮补漏；逐条确认 | 第 7 轮 |
| 导入现状 | 把现有 `~/.codex/AGENTS.md` 原样作为 legacy 规则包挂给 DSH；以后按需拆条 | 第 7 轮 |
| MVP 范围 | 行为规则 + 项目规则；规则周报；本地数据 + 可选 git；CLI + 标准文件 + DSH skill | 第 5–7 轮 |
| 非 MVP | 长期记忆/事实、技能/工作流生成、规则包导出/导入与社区市场、写操作 UI、网页聊天/浏览器扩展、自动扫会话、云、模型 API（只读本地 Web 面板已于 2026-12-21 作为 v0.3 启动，见下行与 §12） | 第 5–7 轮、后续补充 |
| 冷启动/生态 | MVP 用 legacy 导入与 starter pack 起步；规则包（Tailor Pack）与社区市场列为 V2 生态线，排在成长闭环 v0.2 之后（见 §2.1、§13） | 后续补充 |
| 防误判 | 人工确认、证据溯源、显式冲突裁决；规则与事实分离；不静默覆盖 | 第 6 轮 |
| 数据 | 本地文件夹（默认 `~/.tailor/`）+ 可选 git；不依赖 Obsidian | 第 6 轮 |
| 验收 | 1 为主（纠错→入库→跨工具生效）、4 顺带（规则周报）；跨 agent 以 DSH 端到端 + Codex/Claude Code 文件级验证 | 第 5、7 轮 |
| 节奏/预算 | 4 周、5–10 小时/周；0 元；不额外调用模型 API | 第 1、5 轮 |
| 命名 | 工作名 **Tailor**；仓库 `tailor`；CLI `tailor` | 第 7 轮 |
| 技术 | Node.js + TypeScript；运行时零依赖；测试用 `node:test`；MIT | 本计划建议 |
| 成长方向（2026-12-20） | v0.2 核心指标 = 纠正复发率下降；反馈数据来自会话内写本地事件（不扫会话日志、不调外部模型）；先做复发追踪/淘汰瘦身/低摩擦捕获，再做规则包/市场 | 2026-12-20 方向评估 |
| 封版（2026-12-20） | 保留 v0.1 规则闭环作为成长骨架，先封 v0.1.0 稳定底座；T-15/T-16 属 V2 生态线，待范围决策 | 2026-12-20 |
| 成长闭环契约（2026-12-21） | v0.2 先做成长闭环（T-17–T-21）：会话内纠正/复发事件 + 复发率 + 只读瘦身建议 + 低摩擦 skill；不扫会话日志、不调模型、不自动停用/合并/删除；规则文件不存统计；T-15/T-16 后置 | 2026-12-21 用户决定 |
| 成长闭环实现（2026-12-21） | T-17–T-21 已实现并自验收：真实会话 2 次纠正 / 1 次复发（1/2 = 50.0%），prune 只读四桶均空；已发布 v0.2.0（版本号/tag/push/GitHub Release） | 2026-12-21 实现与发布 |
| UI 范围（2026-12-21） | 启动 v0.3：本地 Web 面板 `tailor ui`，只绑 `127.0.0.1`、默认 7575、零依赖；首版为**只读仪表盘**（总览/规则/成长/健康/个人 AI 说明书）；不做任何写操作（确认候选、启停/编辑/删除规则、触发 sync），不做远程访问/鉴权/规则包界面；写操作面板后续单独评审 | 2026-12-21 用户决定 |
| Codex 原生入口（2026-12-21，2026-12-22 入口调整） | 通过本地 Codex 插件市场（`codex-plugin/`）+ `tailor mcp`（MCP Apps settings entrypoint）在 Codex 桌面版提供只读 Tailor 面板；入口位于 插件管理 → Tailor → 打开设置（settings 界面无宿主聊天输入条）；不注册 global 入口（全局入口会带 Codex 聊天输入条）；资源 URI 带模板指纹以绕过 Codex 按 URI 缓存；只读、零依赖、不手改 Codex 配置 | 2026-12-21 用户决定与实现；2026-12-22 用户要求去掉聊天输入条 |
| Claude Code 原生入口（2026-12-22） | 通过本地 Claude Code 插件市场（`claude-plugin/`）在 Claude Code 中提供只读 Tailor 面板：输入框上方一行的 **`7: 打开 Tailor 面板`** 按钮或 `/tailor` 命令打开宿主原生 Pane（mods），数据来自 `tailor ui --json`；终端、Desktop Code 标签页与 VS Code 扩展聊天面板可用；只读、零依赖、不手改 Claude 配置；本机无 Claude 订阅，真实登录会话的视觉验收待补测 | 2026-12-22 用户决定与实现 |
| UI 实现（2026-12-21） | T-22–T-24 已实现并自验收：`tailor ui` 真实进程 200、页面无外部脚本、`/api/state` 与 CLI 一致、home 文件哈希零差异；未改版本号，待发布审批 | 2026-12-21 实现与验收 |
| UI 入口（2026-12-21） | 新增只读 DSH 原生侧栏面板（`dsh-plugin/`，T-25）：侧栏 Tailor 入口 + `main` 面板复用同一状态投影，经插件同源路由 `GET /tailor-dsh/api/state` 读取；仅 GET、无写接口、无外部资源、零新增依赖；已安装到 desktop profile 并在 DSH 窗口实机验收 | 2026-12-21 用户选择与验证 |
| UI 需求基线（2026-12-22） | [UI 需求基线](UI_REQUIREMENTS.md) v1.1 保留原生入口、零手动启动、干净嵌入、完整滚动、统一五标签、富界面图形化和终端文字回退、只读/本地/零依赖/同一 `UiState`。UI-R-11 首批范围见 §12.8。写操作 UI 与桌面壳另行评审 | 2026-12-22 用户确认 |

> 说明：第 6 轮你给“可视化”的补充是“UI 很重要，但先功能、后 UI”；第 7 轮确认 MVP 不做 UI。因此“分类 / 可读 / 报告”在 MVP 通过 CLI 输出与 Markdown 报告体现。2026-12-21 启动 v0.3 只读本地 Web 面板（见 §12）；写操作 UI 已冻结后置。
>
> 关于“B（全部 AI 使用）中好实现的也同步进行”：**“好实现”的判定标准**是 ① 不依赖平台 API 或登录，② 不引入新数据模型/后端，③ 不改变主线交付，④ 纯文本输出即可复用。按此标准，MVP 期间最多顺手做“可复制的通用规则卡”（T-14，P2/stretch）。

## 1. 问题与切入点

### 1.1 我们观察到的真实问题（来自早期使用记录）

- 规则散落在 Codex 全局 `AGENTS.md`、DSH skills、各项目 `AGENTS.md` 里，**工具之间不会自动继承**：我们在实际使用中发现，一边的全局规则有近 10KB，另一边却没有对应的全局文件，agent 从未加载过这些规则。
- 每个项目都要**多轮纠正**：同样的偏好（先给结论、别先铺垫、直接发文本、不要日文、不要中断、不要动鼠标、规则写进文件）反复出现。
- **跨会话衰减**：真实使用记录里出现过“全历史时像、新会话却不像”的抱怨；规则不进文件，就会丢。
- **记忆与规则混在一起**：现有 memory 功能自动记、不可审、不跨工具；一旦记错，很难发现、很难改。
- **成本与时间**：反复纠正、反复确认、反复找规则，直接增加对话轮次和 token 花费。
- **冷启动**：规则的价值随使用而积累；刚下载时规则库为空，首日正反馈低。即使有工具，用户也可能在“培养出第一批规则”之前流失——需要可分享的规则包/社区市场（§2.1）。

### 1.2 洞察

**纠正（correction）是最高信号、最低成本的数据。** 用户的一次纠正已经说明了“要什么、不要什么、在什么场景下”。

但主流方案走了两条路：

- **配置同步**：把已有的规则文件复制/映射到多个 agent。解决了“分发”，没解决“规则从哪来、凭什么可信、冲突怎么办”。
- **自动记忆**：让模型自己决定记什么。解决了“省事”，没解决“可审计、可迁移、不误判”。

Tailor 走第三条路：**把纠正变成由你确认、带证据、可冲突裁决的标准规则文件，再分发到各 agent。**

### 1.3 产品原则

1. **本地优先，纯文本**：数据在本地文件夹，readable、diffable、可 git；不依赖云、不依赖 Obsidian。
2. **人工确认，不静默入库**：任何规则在生效前都必须经你点头；候选与生效规则物理分开。
3. **证据溯源**：每条规则保留用户原话、时间、项目/工具、来源文件（legacy 还带 sha256）。
4. **冲突显式裁决**：冲突时提示你选，不覆盖、不静默丢弃；项目规则优先于全局规则。
5. **规则与事实分离**：v0.1 只存“行为规则”，不存“事实/记忆”；不凭规则推断事实。
6. **小步、可回滚**：规则可禁用/启用；同步可 dry-run；事件日志可查。
7. **标准输出，跨 agent**：同步到标准 `AGENTS.md` / `CLAUDE.md`，用受管区块（managed block）合并，保护你手写的内容。
8. **不额外花钱**：CLI 不调用模型；理解对话由你正在用的 agent（DSH skill）完成。

## 2. 竞品与差异

| 方案 | 它做什么 | Tailor 的不同 |
|---|---|---|
| Rulesync（rulesync.dyoshikawa.com） | 把规则同步到 cursor / claudecode / opencode / codexcli 等目标 | 它是“分发已有配置”；Tailor 还负责“从纠正里长出规则 + 确认 + 来源 + 冲突” |
| Ruler（@intellectronica/ruler） | 集中管理指令并分发到各 agent 配置 | 同上；Ruler 不处理“规则来源与人工确认”这层 |
| ChatGPT / Claude / Codex memory | 平台内自动记忆、自动个性化 | 平台私有、自动、不可审、不可携；Tailor 是本地、显式、可迁移的规则文件 |
| TellOnce 等研究（arXiv:2606.13174） | 将对话纠正转成持久、有作用域、可修订的行为规则；论文证明方向有效 | Tailor 把它做成日常可用的本地工具：CLI、标准文件、跨 agent、人工确认、冲突裁决 |

一句话差异：**别人同步规则；Tailor 让规则从你的纠正里长出来，并且只留下你确认过的。**

### 2.1 生态：规则包与社区市场（解决冷启动）

Tailor 的价值会随规则积累而上升，因此新用户刚下载时会遇到“空规则库”的冷启动问题。解决方向不是让用户独自熬过学习期，而是让“别人已经培养好的 AI 适配层”变得可分享。

- **Tailor Pack（规则包）**：可版本化的分享单元 = `pack.json`（name、version、author、license、targets、minTailorVersion、tags）+ 若干规则文件 + README。它下载的是**规则/适配层，不是模型权重**；仍然可读、可 diff、可停用、可 fork/remix。
- **安装即预览**：`tailor pack install <pack>` 先展示将新增/冲突/覆盖哪些规则，经你确认后才进入候选/生效规则；不静默生效、不自动同步。
- **来源可追溯**：导入的规则保留原包 author/repo/commit/license；`tailor show` 能区分“我自己的纠正”与“来自社区包”。
- **市场 v0（0 元、无后端）**：先用 Git 仓库做 registry（PR 提交、索引文件、CLI 读取），支持 `tailor pack search/install`；跑通后再评估托管网页市场（浏览、评分、更新提醒、审核）。
- **冷启动的第一层**：MVP 仍靠 legacy 导入让已有 Codex 用户当天见效；V2 的规则包 + 内置 starter packs 让没有历史规则的新用户也能立即装上一套可用的起点（再按自己的纠正微调）。
- **安全与质量**：包是外部内容，默认不信任；安装前显示 diff/规则全文；rules 中禁止脚本/密钥/路径穿越；冲突显式裁决；社区包需 review 与举报机制；包不能绕过确认闸门。

### 2.2 为什么尽早开源（关于“被捷足先登”）

- 核心点子不是秘密：规则同步已有 Rulesync/Ruler，纠正→规则已有 TellOnce 等研究。靠保密建立壁垒不现实，公开也不增加被抄的风险。
- 真正的壁垒是**执行速度 + 本地优先/安全确认的口碑 + 跨工具互操作 + 规则包生态的网络效应**。代码可以被复制，社区、pack 库、贡献者与信任不能。
- 公开仓库换来：提交时间线证明作者与优先级、早期反馈、贡献者、作品集证据；MIT 降低使用/集成门槛，符合“社区影响力 + 求职作品集”的目标。
- 若未来做托管市场/审核服务，可采用 open-core：CLI/格式保持 MIT，托管与运营单独演进。
- 公开前只做隐私清理（个人路径、本机配置、会话记录不进仓库），不靠隐藏路线图。

## 3. 用户旅程（MVP）

### 3.1 第一次使用：先让 DSH 继承已有习惯

```powershell
tailor init
tailor import "$HOME\.codex\AGENTS.md"
tailor sync --target dsh
```

结果：`$DSH_HOME\AGENTS.md`（默认 `~\.dsh\AGENTS.md`）里出现一个 `tailor:begin` / `tailor:end` 受管区块，内含 legacy 规则原样内容；新开一个 DSH 会话即可读到（DSH 的用户全局指令链包含 `$DSH_HOME/AGENTS.md`）。

这一天的验收：**DSH 开始遵守你原来只在 Codex 里写的规则**。这是第一个可见效果。

### 3.2 日常：纠正 → 确认 → 生效

在 DSH 里被纠正后：

```text
用户：记下来：以后回答先用一句话给结论，再展开，别先铺垫。

Tailor 技能：找到 1 条候选规则——
  规则：回答先给一句话结论，再展开。
  分类：communication　作用域：global
  来源：“记下来：以后回答先用一句话给结论，再展开，别先铺垫。”
  [确认写入] [存为候选稍后定] [不保存] [修改文本]
```

确认后：`tailor add ...` 写入规则库，`tailor sync --target dsh` 更新 `~/.dsh/AGENTS.md`；**新会话生效**（当前会话是否热加载取决于 DSH 的刷新时机，不承诺即时生效）。

### 3.3 收尾复盘

```text
用户：复盘
```

技能回顾本轮对话，找出你明确纠正过的行为点，每条附原话；对已有规则的重复/冲突做标记；用 `ask_user_question` 逐条确认；只写入确认过的；未确认的可以存为候选（`tailor candidates`），之后用 `tailor confirm <id>` / `tailor reject <id>` 处理。

> 收尾询问的由来：如果用户有“会话结束后把可复用内容记进知识库”的习惯，技能也可以在收尾问一句“要不要复盘成 Tailor 规则？”——但不经确认不创建、不入库。

### 3.4 新项目与跨工具

```powershell
# 项目级规则
tailor add "本项目的提交信息用中文" --scope project --project "D:\path\to\project" --category project
tailor sync --project "D:\path\to\project"

# 未来接入 Codex / Claude Code（只写受管区块，不动你手写内容）
tailor sync --target codex --dry-run
tailor sync --target claude-code --dry-run
```

- 新项目无需配置就继承全局规则（因为全局 `AGENTS.md` 已被写入）。
- 项目级规则写进该项目的 `AGENTS.md`（DSH/Codex）或 `CLAUDE.md`（Claude Code）的受管区块；项目规则优先于全局规则。
- Codex / Claude Code 在 MVP 做**文件级验证**（生成、幂等、dry-run、单测）；等你订阅 Plus / 安装 CLI 后再做真实会话实测。

### 3.5 周报

```powershell
tailor report --days 7 --out .\tailor-report.md
```

Markdown 周报：本周新增/确认/禁用/取代的规则、分类分布、待处理候选、legacy 包、同步目标。`--json` 留给未来 UI。**注意：MVP 的周报是“规则活动”，不是“AI 违规率”**；真正的遵守度统计需要后续的会话扫描。

## 4. 数据模型与存储

### 4.1 目录

`TAILOR_HOME` 可覆盖，默认 `~/.tailor/`：

```text
~/.tailor/
  config.json              # 版本、默认 target、target 路径覆盖等
  rules/
    r-0001.md              # 一条生效/停用的规则
  candidates/
    c-0001.md              # 尚未确认的候选（不会被同步）
  legacy/
    l-0001.md              # 原样导入的 legacy 规则包（例如 Codex AGENTS.md）
  events.jsonl             # 只追加的审计事件
  reports/
    report-2026-12-19.md   # 可选保存
```

可选 git：`tailor init --git` 在数据目录里初始化 Git 仓库，便于版本管理/迁移；不自动 commit、不自动 push，也不要求默认开启。

### 4.2 文件格式（零依赖、可读、可 diff）

每条规则一个 Markdown 文件；文件头是 `---` 包裹的 frontmatter，**每个值都是 JSON 字面量**，避免引入 YAML 解析依赖：

```markdown
---
id: "r-0001"
scope: "global"
project_path: null
category: "communication"
state: "active"
created: "2026-12-19T22:50:00+08:00"
updated: "2026-12-19T22:50:00+08:00"
tags: ["output", "concise"]
source: {"kind":"correction","agent":"dsh","quote":"以后回答先用一句话给结论，再展开，别先铺垫","session":null,"project":"D:\\projects\\my-app","at":"2026-12-19T22:50:00+08:00"}
---

回答先给一句话结论，再展开；不要先铺垫。
```

- `state`：`active` / `disabled`（候选存于 `candidates/`，不参与同步）。
- `scope`：`global` | `project`；`scope=project` 时 `project_path` 必填（规范化绝对路径）。
- `category`（MVP 固定六类，可扩展）：`communication` 沟通表达、`workflow` 做事流程、`tooling` 工具与命令、`output` 输出格式、`boundary` 禁区/安全、`project` 项目约定。
- 候选文件结构相同，`id` 为 `c-0001`，`state` 为 `candidate`，多一个 `conflicts: ["r-0003"]` 字段（可为空）。
- legacy 包：`id: "l-0001"`、`kind: "legacy"`、`source_path`、`sha256`、`scope`、`project_path`、`imported_at`；正文是原文件内容，**不做改写**。
- 事件：`{ "at": "...", "type": "rule.added", ... }`，类型包括 `init`、`legacy.imported`、`candidate.created`、`rule.added`、`rule.confirmed`、`candidate.rejected`、`rule.disabled`、`rule.enabled`、`rule.superseded`、`conflict.decided`、`sync.written`、`sync.skipped`、`report.generated`、`skill.installed`、`correction.observed`（v0.2，见 §11）。
- 写入采用临时文件 + rename；`tailor doctor` 检查字段完整性、ID 唯一、坏 JSON、断链引用、受管区块配对。

### 4.3 同步目标

| target | 全局文件 | 项目文件 |
|---|---|---|
| `dsh`（MVP 默认） | `$DSH_HOME/AGENTS.md`（默认 `~/.dsh/AGENTS.md`） | `<project>/AGENTS.md` |
| `codex` | `$CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`） | `<project>/AGENTS.md` |
| `claude-code` | `~/.claude/CLAUDE.md`（可用 `CLAUDE_CONFIG_DIR` 覆盖） | `<project>/CLAUDE.md` |

> DSH 的用户全局链还会读取 `~/.agents/AGENTS.md`（`DSH_AGENTS_HOME` 或 `~/.agents`）；MVP 不把它作为 target，避免与 `DSH_HOME` 重复注入。

### 4.4 受管区块

```text
<!-- tailor:begin (generated by Tailor; edit via `tailor`, not by hand) -->
## Tailor — personal rules

### communication
- (r-0001) 回答先给一句话结论，再展开。

### project
- (r-0012) 本项目的提交信息用中文。

## Imported legacy: l-0001 (from ~/.codex/AGENTS.md)
...原样内容...
<!-- tailor:end -->
```

规则：

- 只替换 `tailor:begin` 与 `tailor:end` 之间的内容；区块外内容一字不改。
- 文件不存在则创建；无区块则追加到文件末尾；区块标记不成对则报错并拒绝写入。
- 同一 target 上若 legacy 的来源文件就是目标文件（例如将来同步回 `~/.codex/AGENTS.md`），同步时跳过该 legacy 包，避免内容重复。
- 写入前对已有文件做一次备份（`<file>.tailor.bak`）；`--dry-run` 输出 diff；`--check` 只检查不写入（用于 CI/验收）。
- 注入内容不包含 `source.quote` 等证据字段，保持 AGENTS.md 精简；证据在 `tailor show` 中查看。
- 同步只包含 `state=active` 的规则；`candidates/` 与 `state=disabled` 永不进入目标文件。
- 项目同步（`sync --project <dir>`）的受管区块包含全局 active 规则 + 该项目 active 规则，写在项目 `AGENTS.md`（dsh/codex）或 `CLAUDE.md`（claude-code）中；项目规则在后，位于 `## Project rules (higher priority)` 下并声明优先。全局 legacy 包只进入全局目标，不复制进项目区块。
- **阶段 2 独立画像区块（2026-12-26 评审定稿，尚未实现）**：拟使用 `tailor-profile:begin/end`（`zone: "user"`）与 `tailor-profile-ai:begin/end`（`zone: "ai"`，默认关闭、显式开启）两套独立命名空间，仅限全局目标、默认关闭、显式开关开启，与 Rules `tailor:begin/end` 严格隔离且不得嵌套。详见[画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现)。

## 5. CLI 与 DSH skill 协议

### 5.1 CLI（MVP）

```text
tailor init [--git]
tailor install-skill [--force]                       # 把 skills/tailor 放进 DSH 可发现的用户技能目录
tailor import <file> [--scope global|project] [--project <dir>]
tailor add "<rule>" [--category <cat>] [--scope global|project] [--project <dir>]
           [--source-agent manual|dsh] [--source-quote "<text>"]
           [--conflicts-with <ids>] [--supersede <ids>] [--keep-both]
tailor candidate "<rule>" ... [--quote "<text>"] [--agent dsh] [--conflicts-with <ids>]
tailor candidates
tailor confirm <id> [--supersede <ids>] [--keep-both]
tailor reject <id>
tailor list [--all] [--json] [--scope ...] [--category ...]
tailor show <id>
tailor disable <id>
tailor enable <id>
tailor sync [--target dsh|codex|claude-code]... [--project <dir>] [--dry-run] [--check]
tailor report [--days 7] [--out <file>] [--json]
tailor correction "<原话>" [--rule <id>] [--agent manual|dsh] [--project <dir>] [--source session|retro] [--json]
tailor prune [--days 30] [--json]
tailor ui [--port <n>]
tailor mcp                                            # 只读 MCP stdio server（Codex 原生面板入口）
tailor doctor
tailor --help | --version
```

- 规则文本默认用用户语言；CLI 消息与报告标题用英文（开源默认），文档中英文；skill 跟用户语言对话。
- 所有命令支持 `--home <dir>` 或 `TAILOR_HOME` 环境变量；测试必须使用临时目录，绝不触碰真实 home。
- `--json` 用于 skill/未来 UI；MVP 至少 `list`、`show`、`report` 提供 `--json`。
- `add` 是显式写入（手动或已确认的 skill 调用）；`candidate` 只写 `candidates/`；`confirm` 才把候选变成 active。
- v0.2 增量：`correction`、`prune` 与 `report` 的 Growth 区（见 §11）；仍遵守零依赖、纯本地；`correction` 只追加事件、`prune` 只读，均不修改规则文件、不触发 sync。
- v0.3 增量：`ui [--port <n>] [--json]`（只读本地 Web 面板与一次性状态 JSON，见 §12/§12.7）、`mcp`（只读 MCP stdio server，供 Codex 原生面板使用，见 §12.5），以及 DSH 原生面板插件（`dsh-plugin/`，见 §12.4）与 Claude Code 原生面板插件（`claude-plugin/`，见 §12.7）；仍零依赖、只读、无模型 API。
- 阶段 2 规划（2026-12-26 评审定稿，尚未实现）：`tailor sync` 拟新增 `--with-profile` / `--no-profile` / `--with-ai-profile` / `--no-ai-profile` / `--remove-profile` / `--remove-ai-profile` / `--profile-home <dir>`（默认关闭、仅全局、与 `--project` 显式组合拒写）。详见[画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现)。

### 5.2 DSH skill（`skills/tailor/SKILL.md`）

- 技能名 `tailor`；安装到 DSH 用户技能根：`<agentsHome>/skills/tailor/`（默认 `~/.agents/skills/tailor/`；DSH 本地技能发现含 `user-agents` 根）或 `<dshHome>/skills/tailor/`；具体路径在实现时用 DSH 文档确认。`tailor install-skill` 负责复制并打印结果。
- **触发**：用户说“记下来：…”（即时）、“复盘”（扫本轮补漏）；出现明确纠正时可在收尾询问是否复盘，但不自动写入。
- **流程（记下来）**：
  1. 把用户原话提炼成一条**可执行、单一行为、不改原意**的规则；用用户语言。
  2. 读取 `tailor list --json`，检查重复/覆盖/冲突；冲突时标出已有规则 id。
  3. 展示规则文本、分类、作用域、原话引用；用 `ask_user_question` 让用户选：确认写入 / 存为候选 / 不保存 / 修改文本。
  4. 用户确认后执行 `tailor add ... --source-agent dsh --source-quote "<原话>"`（若有冲突，按用户选择加 `--supersede <id>` 或 `--keep-both`；存为候选则用 `tailor candidate`）。
  5. 成功后执行 `tailor sync --target dsh`；告知“新会话生效”。
- **流程（复盘）**：
  1. 回顾本轮对话；只提取“用户明确纠正/要求的行为规则”，每条必须附**逐字原话**；不提取事实、不提取一次性指令、不推断。
  2. 对照现有 active 规则，去重并标出冲突；已有规则已覆盖的不再提。
  3. 用 `ask_user_question` 逐条确认（可一次多题）；对冲突让用户选“新规则取代旧规则 / 两者都保留 / 旧规则保留”。
  4. 只写入用户确认的；未确认的可以存候选；最后 sync 并汇总“写入/保留/跳过”。
- **硬约束**：不直接编辑 AGENTS.md/CLAUDE.md（只通过 CLI）；不保存事实（v0.1 只做规则）；不编造原话；不把项目级纠正擅自提升为全局；规则短小、可执行（建议 ≤ 200 字）；不把密钥/隐私写进规则；不调用额外模型 API。
- **v0.2 记录补充**：每次明确纠正先执行 `tailor correction`（命中已有 active 规则时带 `--rule <id>` 表示复发），再走上述候选/确认流程；复盘/周报先看 `tailor report` 成长区与 `tailor prune` 建议。不扫描会话日志、不自行推断纠正。详见 §11.4。
- 如果 `tailor` 不在 PATH：告知用户如何构建/安装（`npm install && npm run build && npm link`），不要自行手写目标文件。

## 6. 防误判设计（对抗“规则让人产生幻觉/误判”）

1. **确认闸门**：`candidates/` 与 `rules/` 物理分离；`sync` 只读 `rules/` 中 `state=active`；skill 只有在用户明确确认后才调用 `add`；CLI 不会自动确认、不会自动把候选升级。
2. **证据溯源**：每条规则 `source` 必须包含 `kind`、`agent`、`quote`、`at`、`project`（实际 session id 若可取得则填）；legacy 包含 `source_path` + `sha256`；`tailor show` 展示原话与来源。
3. **冲突检测与裁决**：
   - **语义冲突**由 DSH 当前 agent 在候选阶段对照 active 规则识别（它本来就在理解对话，不额外调用模型）；skill 把冲突 id 写进候选/展示给用户。
   - **确定性检查**由 CLI 做：同 scope 完全相同/规范化后重复的规则拒绝；候选带 `conflicts` 时，`confirm` 必须带显式裁决（`--supersede` 或 `--keep-both`），否则拒绝；`--supersede` 会把旧规则置为 `disabled` 并记录 `superseded_by`（写 `rule.superseded`），不会删除；`--keep-both` 保留双方并写 `conflict.decided`。冲突目标必须是同 scope 的 active 规则；跨 scope 目标不算冲突，CLI 会拒绝。
   - 跨 scope 的差异视为优先级问题（项目 > 全局），不算冲突；技能只对同 scope 矛盾或显式覆盖全局时提示。
   - 明确写进文档：MVP 不做关键词“猜冲突”；语义冲突依赖当前 agent 的对照 + 用户裁决，不声称自动化 100%。
4. **规则/事实分离**：MVP 不存事实；skill 遇到“记住我的名字/我的信息”等事实类请求，告知 V2 才支持“显式事实卡（来源 + 时间 + 确认）”，不擅自转成规则。
5. **规则质量护栏**：一条规则一个行为；保留用户原意；不把一次性指令写成全局；不把规则写成“事实断言”；`doctor` 对超长规则给出警告（阈值待定，建议 300 字符）。
6. **可回滚**：`disable` / `enable`；同步前备份；事件日志记录每次变更；可选 git。

## 7. 非目标（MVP 明确不做）

- 长期记忆/事实卡（V2；必须显式、带来源和时间、经确认；不做自动记忆）
- 技能/工作流生成或迁移（V2；现有 skills 先不动）
- 写操作 UI（确认候选、启停/编辑规则、管理规则包等）；v0.3 已先做只读本地 Web 面板（见 §12），写操作面板另行评审
- 网页 AI 一键规则卡 / 浏览器扩展（V2；先在 agent 侧跑通）
- 自动扫描 DSH 会话日志提取候选（MVP 由 skill 在对话中完成；不额外调模型 API；v0.2 仍不做，`correction` 事件仅由会话内显式记录，见 §11）
- 云同步、账号、团队协作、App、Obsidian 写入（V2 可选适配）
- 规则包（Tailor Pack）导出/导入、starter packs、社区市场 v0（V2 生态线，排在成长闭环 v0.2 之后，见 §2.1、§13）；遵守度自动统计（更晚）

> B（全部 AI 使用）是最终目标，不是 MVP 目标；MVP 的“顺手项”判定标准见 §0（T-14）。任何网页/浏览器集成都必须等 agent 侧闭环跑通并进入 V2。

## 8. 4 周里程碑（5–10 小时/周；以 Codex 生成为主，你负责决策与验收）

| 周 | 重点 | 交付 | 出口标准（Exit） | 预估 |
|---|---|---|---|---|
| W0（现在） | 计划 + 骨架 | 本计划、README、AGENTS.md、`docs/ISSUES.md`、仓库骨架、git 初始化 | 你能评审计划；GitHub 仓库可创建 | 1–2h |
| W1 | 内核 + 首胜 | 规则存储/CLI 基础、legacy 导入、DSH 全局同步（受管区块）、doctor/check 基础、测试 | `import` Codex AGENTS.md → `sync --target dsh` → 新 DSH 会话遵守 legacy 规则；单测通过 | 6–10h |
| W2 | 捕获闭环 | DSH skill（记下来/复盘）、确认/候选/拒绝、来源、冲突裁决、sync 联动 | 在 DSH 中“记下来/复盘”→ 确认 → 新会话生效；未确认绝不入库；冲突不静默覆盖 | 6–10h |
| W3 | 跨项目/跨 agent | 项目 scope 与项目同步；Codex / Claude Code 适配器；`doctor`、`--check`；适配器测试 | 项目规则可写项目 AGENTS.md/CLAUDE.md；Codex/CC 文件级验证通过（真实会话待订阅/安装） | 6–10h |
| W4 | 周报 + 发布 | `tailor report`、示例报告、README EN/ZH 完成、验收记录、演示脚本、issue 模板、v0.1.0 | 4 项验收全过；新用户可按 README 复现；决定是否订阅 Plus | 6–10h |

**如果时间不够，砍的顺序**：`--json` 报告 → `doctor` 的增强检查 → CI 细节 → 英文 README 润色。**不能砍**：确认闸门、证据溯源、受管区块不覆盖手写内容、DSH 端到端、测试。

**用户验收线（按你第 5 轮的选择）**：

1. **主验收**：DSH 中“纠错 → 确认 → 入库 → 同步 → 新会话不再犯/按新规则做”，同时规则可跨工具导出；外加一条纠错变成规则后跨项目/跨工具生效的证据。
2. **次要验收**：`tailor report` 生成规则周报（新增、分类、待确认、冲突处理）。

## 9. 验收清单（MVP）

- [ ] `tailor init` 创建 `~/.tailor/`；`TAILOR_HOME` 可覆盖；测试不碰真实 home。
- [ ] `tailor import ~/.codex/AGENTS.md` 生成 legacy 包（带 sha256、source_path）；重复导入同内容为 no-op。
- [ ] `tailor sync --target dsh` 在 `~/.dsh/AGENTS.md` 生成受管区块；手写内容保留；重复执行幂等；`--dry-run` 不改文件；`--check` 能发现漂移。
- [ ] 新开 DSH 会话，legacy 规则生效（人工验收记录）。
- [ ] 在 DSH 里用“记下来”/“复盘”提出候选；确认后 `tailor add`/`confirm` 写入；`show` 显示原话来源。
- [ ] 候选/停用规则不出现在同步结果中。
- [ ] 冲突：候选/`add` 带冲突标记时，不显式裁决则拒绝；`--supersede` 停用旧规则并记录；`--keep-both` 记录并保留。
- [ ] 项目级规则写入项目 `AGENTS.md`（受管区块）；`scope=project` 的规则不泄漏到全局。
- [ ] `sync --target codex --dry-run` / `--target claude-code --dry-run` 输出预期区块；自动化测试覆盖生成/幂等/冲突标记/源文件跳过 legacy。
- [ ] `tailor report --days 7` 生成 Markdown；分类分布正确；`--json` 可解析。
- [ ] `tailor doctor` 报告坏文件/重复 ID/断链/未配对标记/超长规则。
- [ ] README（EN + ZH）可让新用户复现 W1 的首胜；`docs/PLAN.md` 与 `docs/ISSUES.md` 同步更新。
- [ ] 已记录“哪些未实测”（Codex/Claude Code 真实会话、Windows 外平台）。

## 10. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| DSH skill 触发不稳定（模型没调 skill） | 捕获不到纠正 | 技能描述写清触发词与收尾询问；README 教用户说“复盘”；后续可加更明确的触发句 |
| DSH 沙箱不允许写 `~/.tailor` / `~/.dsh` | 技能内 `tailor` 调用被拒/需审批 | 文档说明会触发审批；可让用户在终端手动跑命令；MVP 不假设静默写 home |
| DSH 当前会话不热加载新规则 | 用户以为没生效 | 文档/技能统一说“新会话生效”；验收用新会话验证；不承诺即时刷新 |
| AGENTS.md 指令预算 64KB | 规则/legacy 过大被截断 | 注入块精简（不带来源）；`doctor` 告警；legacy 包与规则保持短小并在预算内 |
| 语义冲突检测依赖当前 agent | 可能漏报冲突 | 明确文档限制；CLI 强制显式裁决；不做关键词瞎猜；用户可 `show` 审阅 |
| 规则被误写/误判 | 行为反而变差 | 确认闸门 + 来源 + 可禁用/回滚 + git；先只做规则，不混事实 |
| 项目范围蔓延（UI/记忆/技能/网页） | 4 周做不完 | 本计划与 repo `AGENTS.md` 明确非目标；新增先开 issue 评审 |
| 5–10h/周 时间紧 | 里程碑滑期 | P0 优先；W4 有砍单清单；W1 先出可见效果 |
| Plus 订阅时间未定 | Codex 实测不可控 | 以 DSH 端到端为 MVP 验收；Codex/CC 只做文件级；订阅后补实测 |
| GitHub 发布与凭证 | 仓库上传/发布依赖维护者本机凭证 | 首次公开由维护者完成；仓库不保存 token，CI 只做构建/测试；后续发布走手动流程 |
| 0 元预算 | 不能调外部模型 | skill 复用当前 agent；CLI 纯本地；不引入 API 依赖 |
| 现有全局 AGENTS.md 被误改 | 用户既有配置受损 | 只写受管区块；备份 + dry-run + check；legacy 导入不改源文件；测试用临时目录 |

## 11. v0.2 成长闭环契约（2026-12-21 定稿，已实现 T-17–T-21）

> 一句话：**把“纠正 → 规则 → 是否复发”变成可度量的本地数据，让规则库随时间变准、变瘦，而不是只变多。**
> 依据：§0 2026-12-20 / 2026-12-21 决策；实现拆分见 `docs/ISSUES.md` T-17–T-21。

### 11.1 目标与非目标

目标：

1. **复发追踪**：每次明确用户纠正可在会话内记录为本地事件；命中已有 active 规则时记为“复发”。
2. **度量**：`tailor report` 的 Growth 区给出纠正总数、复发数、复发率、Top 复发规则、与上一等长窗口对比；无数据时明确写“无数据/无基线”，不除零、不虚报。
3. **瘦身建议**：`tailor prune` 只读输出复查/瘦身建议（高复发规则、候选积压、近似重复、预算提示）；**永不自动停用、合并、删除**。
4. **低摩擦捕获**：skill 在识别到明确纠正时先记录事件，再走原有候选/确认流程；记录不打断用户。
5. **单一权威源**：规则文件仍是规则内容与状态的唯一权威源；统计只从 `events.jsonl` 派生，规则文件不存计数字段。

非目标（v0.2 不做，沿用 v0.1 边界）：

- 不扫描 DSH/Codex/Claude Code 会话日志；不自动提取纠正；不统计遵守度/违规率。事件仅由会话内 agent 或用户显式调用 `tailor correction` 写入。
- 不调用任何外部模型 API。
- 不自动确认候选、不自动停用/取代/合并/删除规则；所有变更仍需显式用户选择。
- 不新增长期记忆/事实卡、skills/workflows 生成、规则包/市场、UI、云同步、团队功能。
- **零复发是正面信号，不是淘汰依据**：不设“长期未复发 → 建议停用”类建议。

### 11.2 事件与数据

`events.jsonl` 新增 `correction.observed`（沿用 `appendEvent`：`{ at: nowIso(), ...event }`，调用方不可覆盖 `at`）：

```json
{"at":"2026-12-21T18:30:00+08:00","type":"correction.observed","quote":"以后回复先给步骤再给结论","agent":"dsh","project":"D:\\projects\\my-app","rule_id":"r-0001","source":"session"}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `type` | 是 | 固定 `correction.observed` |
| `quote` | 是 | 用户原话，逐字；去首尾空白后非空，不编造 |
| `agent` | 否 | `manual`（默认）或 `dsh` |
| `project` | 否 | 规范化绝对路径，或省略/null（无项目即全局） |
| `rule_id` | 否 | 命中现有 **active** 规则时填其 id，表示“复发”；必须存在且 `state=active`，否则命令拒绝写入 |
| `source` | 否 | `session`（默认，会话内记录）或 `retro`（复盘补记） |

- 复发定义：时间窗口内 `correction.observed` 且带 `rule_id` 的事件。
- 不自动去重：同一原话重复记录会重复计数；由 skill 保证“一次纠正只记一次”（见 §11.4）。`report` 的 `invalid_events` 统计坏事件行（丢弃，不中断）。
- 规模假设：本地事件量为千条级，report/prune 全量读取线性扫描即可，不引入索引。
- 隐私：`events.jsonl` 中的 `quote` 不会进入同步目标；同步内容仍只来自规则文件正文（§4.4）。

### 11.3 CLI 与报告增量

```text
tailor correction "<原话>" [--rule <id>] [--agent manual|dsh] [--project <dir>] [--source session|retro] [--json]
tailor prune [--days 30] [--json]
```

- `correction`：校验后追加一条事件；`--json` 输出写入的事件；不修改规则文件、不 sync、不写其他事件；成功退出 0，校验失败非 0。
- 实现补充：`correction` 同时接受 `--quote "<原话>"` 与位置参数二选一（二者同时给出则拒绝）；事件 `at` 由 `appendEvent` 强制为当前时间，调用方不可覆盖。
- `prune`：只读；不写事件、不改规则、不 sync；分四桶：
  - `high_recurrence`：窗口内复发次数 ≥ 2 的 active 规则（附次数与最近原话）；
  - `pending_candidates`：`candidates/` 中创建/更新超过 `--days`（默认 30）未处理的候选；
  - `near_duplicates`：同 scope、同 category 的 active 规则对；归一化（去首尾空白、空白折叠、转小写）后相同，或去空白标点后的字符二元组 Jaccard ≥ 0.75（阈值最终实现时写入输出）；
  - `budget`：active 规则总数 > 50，或 dsh 全局同步注入块 ≥ 64KB 预算的 80% 时提示。
  - 每桶给出建议动作（改写/拆细/停用、确认或拒绝、合并/保留其一、复查瘦身），仅供参考。
- `report --days N` 新增 Growth 区（英文标题，沿用 CLI 英文惯例）：`corrections_total`、`recurrences`、`recurrence_rate`（分母为 0 → `null` / `no data`）、`previous_window`（前一等长相邻窗口同口径；无数据 → `no baseline`）、`top_recurring`（≤ 10 条：rule_id、次数、规则摘要与当前状态）、`prune` 四桶计数摘要；`--json` 增加 `growth` 对象；既有字段保持兼容。
- 口径声明（必须出现在 Markdown 报告与 `--json` 的说明字段中）：*Based on in-session correction events recorded via the skill or CLI; session logs are not scanned, and this does not measure every correction or AI compliance.* 不把复发率说成遵守率。

### 11.4 skill 变化

1. **任何明确纠正先记录**：对照 `tailor list --json`，若纠正对应已有 active 规则 → `tailor correction "<原话>" --rule <id> --agent dsh`（复发）；否则 `tailor correction "<原话>" --agent dsh`（新纠正）。然后才进入 v0.1 的候选/冲突/确认流程。
2. **一次纠正只记一次**：复盘时跳过本轮已记录的原话；不遍历完整会话日志、不自行推断纠正（只记录用户明确说出的纠正，或“记下来/复盘”中确认过的原话）。
3. **低摩擦**：记录本身不弹窗打断；但原话必须逐字，含密钥/隐私的原话不写入事件与规则。
4. **复盘/周报**：先运行 `tailor report --days 7` 看 Growth 区，对复发规则逐条用 `ask_user_question` 让用户选“改写/停用/保留”；再运行 `tailor prune` 展示复查建议；均由用户显式选择后才执行。
5. v0.1 的硬约束与确认闸门不变（未确认不写入规则、不直接编辑 AGENTS.md/CLAUDE.md、不调模型 API）。

### 11.5 指标与口径

- 核心指标：**纠正复发率** = 窗口内带 `rule_id` 的 `correction.observed` 数 / 窗口内全部 `correction.observed` 数；同口径下目标随时间下降。
- 首周为基线；与上一等长窗口对比仅作参考，小样本波动不宣称因果。
- 已知局限（写入 README/报告）：依赖 skill 记录完整度；漏记的纠正不进分母；重复记录会虚增分母；不扫日志因此无法估计遗漏率；只反映“用户再次纠正”这一可见信号。

### 11.6 验收指引

- 自动化（临时 `TAILOR_HOME`）：`correction` 写入与校验（缺 quote、rule_id 不存在/停用/候选被拒、`--rule` 成功）；report 窗口/上一窗口/无数据/规则停用后展示；prune 四桶、阈值边界、只读断言；`--json` 结构；既有测试不回归。
- 人工：真实会话一次新纠正 → 事件；再次重复同一纠正（命中 active 规则）→ 复发事件；`tailor report --days 7` 显示 1 次复发、复发率 1/2；`tailor prune` 给出对应建议；全程未自动改写规则、未把事件原话写进 AGENTS.md/CLAUDE.md。
- 沿用 v0.1 发布流程：实现完成 → 文档/验收 → 用户批准 → 版本号与 tag/Release。

## 12. 只读 Web 面板（v0.3，2026-12-21 启动）

> 一句话：**不新增数据、不写任何文件，把已有规则库、成长报告、健康检查与个人说明书放进一个本地只读页面，先让人“看得见”，再谈交互。**

### 12.1 范围与边界

1. 新增命令 `tailor ui [--port <n>]`，默认 `7575`，只绑定 `127.0.0.1`；`--port 0` 自动选空闲端口并在 stdout 打印 URL。启动前要求 `TAILOR_HOME` 已初始化（与其它命令一致）。
2. 首版是**只读仪表盘**：总览（规则/候选/事件/同步目标/复发率）、规则（搜索与 scope/category/state 过滤）、成长（Growth 详情、窗口与口径）、健康（doctor 结果、同步区块预算与漂移、近似重复、pending 候选、legacy 包）、个人 AI 说明书（active 全局规则按分类）。
3. 页面是单个内联 HTML/CSS/JS 字符串（`src/ui-page.ts`），由 CLI 进程直接提供；不引入运行时依赖、不建前端构建、不引 CDN/外部字体/外部脚本。
4. 仅暴露两个读取路由：`GET /` 与 `GET /api/state`（聚合 `listRules` / `listCandidates` / `listLegacy`、`buildReport`、`buildPruneReport`、`runDoctor`、`buildProfile`）；另提供 `GET /favicon.ico` → 204。其他路由 404；非 GET 405 + `Allow: GET`；`Host` 仅允许 `127.0.0.1:<port>` 或 `localhost:<port>`（否则 400）；响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer` 与严格 CSP；页面动态内容全部用 DOM `textContent` 渲染，不使用 `innerHTML`。
5. **不做**（v0.3 首版）：任何写操作（确认候选、启停/编辑/取代/删除规则、触发 sync）、登录/鉴权/远程访问、自动刷新轮询、规则包/市场界面、网页/浏览器集成、新的数据文件或事件类型。页面每次加载读取一次快照；操作仍走 CLI 与 skill 确认闸门。
6. DSH 原生侧栏面板入口、Codex 原生面板入口与 Claude Code 原生面板入口已作为同一只读范围的独立入口实现（分别见 §12.4 T-25、§12.5 T-26 与 §12.7 T-29）；已冻结后置：写操作面板、规则包市场页面、Tauri/Electron 桌面壳。

### 12.2 CLI 与错误处理

- `--port` 只接受 0–65535 的整数；非法值给用法错误（exit 1）；多余位置参数拒绝；未初始化 store 给与其它命令一致的提示。
- `--json`（2026-12-22，T-29 为 Claude Code 面板加入）：把同一份 `UiState` 作为单个 JSON 文档写到 stdout 后退出 0，不启动服务、不写文件；不能与 `--port` 组合（用法错误 exit 1）；同样要求 store 已初始化。
- 端口被占用等启动失败：stderr 输出 `tailor: error: ...`，进程退出码 1；Ctrl+C 停止服务。
- 输出：`Tailor UI is running at http://127.0.0.1:<port>`、`Data home: <home>`、`Read-only panel; press Ctrl+C to stop.`（URL 不带尾斜杠）。
- 口径提示：页面数据全部来自现有命令的同一套构建函数（`buildReport` / `buildPruneReport` / `runDoctor` / `buildProfile`），不另算指标；Growth 的局限说明（依赖记录完整度、不扫日志、非遵守率）原样展示。

### 12.3 验收

- 自动化（临时 `TAILOR_HOME`，`test/ui.test.mjs`）：`ui` 命令校验；`buildUiState` 字段与计数；HTTP 路由（200/404/405/204）、安全头、Host 校验、客户端脚本无外部依赖且 `node --check` 通过、页面无写操作；启动前后 home 文件快照一致；未初始化 store 拒绝启动；真实入口 `node dist/cli.js ui --port 0` 可用。
- 真实进程：临时 store 种子数据后启动 `tailor ui --port 0`，`/` 与 `/api/state` 返回 200，counts 与 CLI `list` / `doctor` / `report` 一致，home 前后哈希零差异；无头环境仅验证 HTTP/脚本，不替代浏览器视觉验收。

### 12.4 DSH 原生侧栏面板（2026-12-21，T-25）

1. 新增 DSH 插件 `dsh-plugin/`（包名 `dsh-tailor-panel`，bundle patch 注册 `id: tailor-panel`）：在 DSH 侧栏 `sidebar.panellist` 注册 `Tailor` 入口（`id: tailor`，`order: 20`），点击后 `layout.selectPanel('tailor')` 进入 `main` keyed slot 的 `key: tailor` 原生 React 面板。
2. 面板为**只读**，五个标签页与 `tailor ui` 一致（总览/规则/成长/健康/说明书）；数据来自 Tailor 仓库 `dist/ui.js` 的 `buildUiState`（动态导入、按 `dist/ui.js` mtime 传递缓存查询串），不另算口径。
3. 宿主插件注入 `webServer` 注册同源前缀路由 `/tailor-dsh`：`GET /tailor-dsh/api/state` 返回只读状态 JSON，`GET /tailor-dsh/api/health` 返回健康 JSON；仅 GET（非 GET 405 + `Allow: GET`）、未知路径 404、非法 URL 400；响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`；没有写接口。
4. `dsh.client.inject` 仅声明 `@deepseek-ai/dsh-client-ui-layout` 与 `@deepseek-ai/dsh-client-ui-sidebar` 以使用 slot 注册；客户端全部动态文本经 React children 渲染，无 `innerHTML`、无外部资源/字体/CDN、无前端构建、无新增运行时依赖；配色使用 DSH 主题 token，随 DSH 主题切换。
5. 安装通过 DSH 插件管理器安装本地 `dsh-plugin` 目录完成（不手改 profile）；插件通过 `tailorDir` 配置/`TAILOR_DIR` 或插件目录父级定位 Tailor 仓库，需先执行 `npm run build` 生成 `dist/ui.js`；未初始化 home 或缺 build 时返回友好 500 错误。
6. **不做**：任何写操作、遥测、自动刷新轮询、profile 自动修改、桌面壳；DSH 面板与 `tailor ui` 同属只读边界，任何写能力需另行评审。
7. 验收（`test/dsh-plugin.test.mjs`）：manifest/locale/icon/客户端静态检查（无写操作、无外部 URL、使用 `textContent` 等价 React 渲染、`main` 与 `sidebar.panellist` 注册）、`ctx.effect` + `webServer.register` 注册、`resolvePluginOptions`、GET state/health、405/404、只读快照、未初始化/缺 build 的友好错误；实机验收：DSH desktop profile 安装插件后侧栏出现 `Tailor`，点击打开只读仪表盘并显示真实 store 数据（6 条生效规则、21 条事件、复发率 50%）。

### 12.5 Codex 原生面板（MCP Apps，2026-12-21，T-26）

> 一句话：复用同一份只读仪表盘页面，通过 `tailor mcp` 作为 MCP Apps 服务器接入 Codex 桌面版，让 Codex 里也能从插件设置进入 Tailor。

1. 新增 `tailor mcp`（`src/mcp.ts`，`src/cli.ts`）：stdio 换行分隔 JSON-RPC 2.0 服务器，支持 `initialize`、`tools/list`、`tools/call`、`resources/list`、`resources/read`、`ping`；只提供两个只读工具：`tailor.open`（MCP Apps `settings` entrypoint，`searchTerms: ['tailor','rules','dashboard']`，`_meta.ui.resourceUri` 指向仪表盘资源）与 `tailor.refresh`（app 内刷新，返回当前状态快照）；`resources/read` 返回 `text/html;profile=mcp-app` 的完整内联页面。
2. 页面复用 `src/ui-page.ts` 的只读仪表盘；`src/mcp.ts` 在页面前注入 MCP Apps bridge：通过 `postMessage` 向宿主发送 `ui/initialize`（含 `appInfo`、`appCapabilities`、`protocolVersion`），收到响应后发送 `ui/notifications/initialized`，随后用 `tools/call tailor.refresh` 取最新状态；握手未完成或失败时回退到内嵌的初始快照。bridge 不得依赖直接网络请求，不引入外部资源。
3. 新增 `codex-plugin/` 本地插件市场（市场名 `tailor-local`，插件 `tailor` 版本 0.2.0）：`.agents/plugins/marketplace.json`、`plugins/tailor/.codex-plugin/plugin.json`（显示名、描述、图标、`mcpServers: "./.mcp.json"`）、`plugins/tailor/.mcp.json`（启动 `cmd.exe /d /s /c tailor.cmd mcp`，仅透传必要的环境变量）、`assets/tailor.svg`、`README.md`。安装只通过 Codex 插件管理器：`codex plugin marketplace add "<repo>\codex-plugin"` 与 `codex plugin add tailor@tailor-local --json`；安装后进入 Codex **插件管理 → Tailor → 打开设置**（插件设置页的 `Open Tailor` 按钮），在设置界面打开只读仪表盘。**不注册 `global` entrypoint**：Codex 会把它渲染在主界面并固定叠加聊天输入条（跨源 iframe 无法隐藏宿主 UI，`showComposerInFullWidth` 与远程配置也不对本地插件开放）；settings 界面没有聊天输入条。
4. **只读与安全边界**：MCP 只暴露只读工具与一个 HTML 资源，无写工具、无文件写入、无网络回连、无遥测、无外部资源/CDN、无前端构建、零新增运行时依赖；页面数据全部来自 `buildUiState`（与 `tailor ui`、DSH 面板同一口径）。不手改 Codex profile / config，安装与卸载由 Codex 插件管理器负责。
5. **Codex 缓存**：Codex 按资源 URI 缓存 MCP App HTML；仅重建 `dist/` 不会刷新已缓存页面。因此 `MCP_UI_RESOURCE_URI` 为 `ui://tailor/dashboard/<fingerprint>`，指纹取 `sha256(VERSION + UI_PAGE + bridgeScript 模板)[:12]`，模板或 bridge 变化会自动换 URI，旧 URI 缓存不再使用。不要回退为静态 URI。
6. **不做**：任何写操作、独立 HTTP 服务器、自动启动 `tailor ui`、自动刷新轮询、桌面壳或新的数据/事件类型；Codex 面板与其它只读面板同属只读边界，任何写能力需另行评审。
7. 验收（`test/mcp.test.mjs`）：协议 `initialize` / `tools/list` / `tools/call` / `resources/read`、只读工具与未知工具错误、页面内嵌状态转义与 fallback、stdio 传输与解析错误、`tailor mcp` CLI 入口、状态快照前后 store 文件不变；实机：Codex 桌面版 `26.1215.5372.0` 安装插件后 `tailor mcp` 可列出；插件管理中 Tailor 详情页显示 `Open Tailor` 设置项，点击「打开设置」进入 settings 界面，只读仪表盘显示真实数据（7 条生效规则、24 条事件、复发率 33.3%），五个标签与 `刷新数据` 可用，页面底部无聊天输入条；“更多”菜单不再出现 `Open Tailor`。已知限制：入口依赖 PATH 中的 `tailor.cmd` 与已构建 `dist/`；入口需经 插件管理 → Tailor → 打开设置（不在侧栏「更多」中）；旧 URI 缓存需刷新一次 Codex 页面/重启后才会切到新 URI。

### 12.6 智能调度的本地预览（M9，T-27，独立于只读面板）

`tailor schedule "<任务>"` 只生成预览。无需初始化规则库，不读取会话或规则，不保存任务，不启动其他程序。`--json` 输出与文本预览来自同一计划。没有发送参数或默认客户端。

**选档。** 主任务和可选子任务分别按中英文关键词匹配跨组件、结构变更、复杂诊断、迁移恢复、运行风险五类信号。同类只计一次，命中两类及以上建议 `xhigh`，一类建议 `high`。无信号时，简单文字或命名修改可用 `low`，其余回退到 `medium`。这套启发式规则可能误读否定句或背景描述。`--effort` 和 `--child-effort` 各自优先于 `auto`，保留原建议和依据。

| 选择 | 预览校验 | 模拟适配层契约（`src/dispatch.ts`） |
| --- | --- | --- |
| 新建 | `--project` 指定已有目录，默认当前目录 | 模拟 `thread/start` 传工作目录，获得有效会话标识后才调用一次 `turn/start`，传文本和主任务 `effort`。 |
| 续接 | `--thread` 指定非零 UUID，与目录互斥。只校验格式 | 仅通过文本队列提交，`mainEffort=unchanged`，手选主档位也仅为偏好。不得抢占写锁或自动改投其他会话。 |

只在提供 `--child` 时，消息才附加由主 Agent 协调一个独立上下文子任务的请求，包含子任务文本、`fork_turns=none` 和独立档位。主 Agent 提供上下文、检查结果。该请求无法证明宿主支持委派或子任务已经启动。

**回执。** `src/dispatch.ts` 定义模拟用客户端契约。队列确认只记 `queued`，有效首轮回执记 `started`。后续事件须由宿主关联到原操作和会话，绑定轮次后拒收其他轮次。仅接受明确的 `completed` 或 `failed` 作为终态。响应缺失字段、传输异常记 `unknown`，保留已知会话标识。不得凭会话空闲或任意新轮次推断执行。无自动重试、无备用路由。

去重仅覆盖同一个适配器实例，同标识不同计划报错。

### 12.7 Claude Code 原生面板（Mods，2026-12-22，T-29）

> 一句话：用 Claude Code 的 mods 机制，把 Tailor 只读仪表盘渲染成宿主自带的 Pane；数据来自新增的 `tailor ui --json` 一次性快照，不另写一套 UI。

1. 新增 `tailor ui --json`（`src/cli.ts` 的 `cmdUi`）：要求 store 已初始化（与 `ui` 一致），把与 `GET /api/state` 相同的 `UiState`（`buildUiState`，`src/ui.ts`）以单个 JSON 文档打印到 stdout 后退出 0；不启动服务、不写任何文件；不能与 `--port` 同时使用（用法错误 exit 1）；帮助文本同步说明。自动化见 `test/ui.test.mjs`。
2. 新增 `claude-plugin/` 本地 Claude Code 插件市场（市场 `tailor-local`，插件 `tailor` 独立版本 `0.2.1`，CLI 版本 `0.2.0`）：`.claude-plugin/marketplace.json`；`plugins/tailor/.claude-plugin/plugin.json`、`icon.png`；`hooks/hooks.json`（`modules: ["./register.js"]`）；`hooks/register.js`（mods 模块）；`tests/tailor.test.ts` 与脱敏夹具 `tests/fixtures/state.ts`；`README.md` 及 `claude-plugin/README.md`。安装经 Claude Code 插件管理器（`claude plugin marketplace add "<repo>\claude-plugin"` 后 `claude plugin install tailor@tailor-local`，或 `/plugin` 菜单；单次试用 `claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"`），不手改 `~/.claude/settings.json` 或插件缓存。
3. mods 模块行为：`session.start` 中通过 `$.command.register` 注册 `/tailor`；`command.run{command:"tailor"}` 先 `$.process.run(['tailor','ui','--json'])` 读取状态（失败时在 Windows 回退 `['cmd.exe','/d','/s','/c','tailor.cmd ui --json']`），再 `$.ui.open({id:'tailor-pane', title:'Tailor', rows:24, columns:66, focus:true, closeOnEscape:true})`；`ui.render{component:"Pane"}` 只接管自己的 `requestId`，其余 `next(e)`。**可见入口**：`ui.render{component:"AbovePrompt"}` 在输入框上方 band 渲染一行入口——`Button({key:'open-tailor', label:'打开 Tailor 面板', hotkey:'7', plain:true})`（显示为 `7: 打开 Tailor 面板`，空输入框按 `7` 或点击触发；Desktop / VS Code / 全屏终端可点击）与 dim 提示 `只读 · 规则 / 成长 / 健康`；`onPress` 与 `/tailor` 一样先运行 `tailor ui --json` 再打开 Pane。宿主问卷占用 band（`e.props.hasSurvey`）时 `next(e)` 不绘制入口（避免盖住问卷行）；必须把 `await next(e)` 结果放进无 width/height/minWidth/minHeight/position/insets/display/overflow 的 Box 的 children 里，以兼容 v2.1.323 之前所有 mod 共用一个 band 的绘制方式。宿主没有侧栏/设置 entrypoint 可注册，故 band 按钮是最接近 DSH 侧栏入口与 Codex 设置入口的可见入口。面板用宿主 `$.ui.resolve(e)` 提供的 `Box` / `Text` / `Button` / `Svg` 元素绘制：五个标签（总览 / 规则 / 成长 / 健康 / 说明书，按键 1–5 切换；规则页有搜索框与 scope/category/state 选择器）、**刷新数据** 重新运行 `tailor ui --json` 并 `$.ui.invalidate('ui.render')` 重绘、读取失败显示原因与 **重试**。不轮询、不自动刷新；打开时与手动刷新时读数。**图形化（2026-12-22 补充）**：当宿主提供 `Svg` 元素且 `e.surface !== 'terminal'`（Claude Desktop 的 Code 标签页、VS Code 聊天面板）时，Pane 改为图形化仪表盘——`hooks/graphics.js` 产出纯内联 SVG（无外部资源/字体/依赖、无 Node API），每块带 `alt` 摘要：总览 5 块（关键指标 4 卡：生效规则/待定候选/窗口内纠正/复发率；成长快照 + 健康摘要双栏卡；窗口内活动 10 项横条；规则分类分布堆叠条；同步目标注入预算进度条）；规则页 1 块（生效/已停用 donut + 分类条，随搜索/状态/分类过滤重绘）；成长页 3 块（复发率 gauge + 纠正/复发/上一窗口指标、活动条、Top 复发规则排名）；健康页 3 块（doctor 状态、四桶建议、各目标注入预算）；说明书页 1 块（手工/纠正来源 donut + 全局规则分类条）。图形上方的标签按钮用宿主 `variant: primary | secondary`，图形下方的口径说明/建议/发现/正文仍用宿主 `Text`。终端没有 `Svg` 元素时保持原文字行布局不变。固定深色卡片配色（宿主未提供查询主题的 API）。
4. 只读与安全边界：hooks 模块不 import Node API、不直接读写文件或网络、不做遥测；只通过 `$.process.run` 调用本机 `tailor ui --json`（会启动 Tailor CLI 进程），数据全部来自 `buildUiState`（与 `tailor ui`、DSH/Codex 面板同一口径）；没有任何写操作、写接口或 sync 触发；零新增运行时依赖、无前端构建、无外部资源/CDN；不改规则库、候选、事件或同步目标。
5. 宿主兼容：需要带 mods 的 Claude Code——终端 v2.1.287+、Desktop 的 Code 标签页 v2.1.286+、VS Code 扩展聊天面板 v2.1.299+（不拉取 feature flags 的会话如 Bedrock 需 v2.1.304+）；`claude -p` / Agent SDK 会跑 hooks 但不绘制；Desktop 的 WSL/SSH 会话与多数云会话不显示 Pane；`disableAllHooks` 与组织的 `allowManagedModsOnly` 会停用 mod。hooks 在任何模型提供方下都能运行；面板本身不调模型。要求 `tailor` 在 PATH 上（Windows npm 安装的 `tailor.cmd` 走回退路径）。
6. **不做**：任何写操作、自动刷新轮询、`tailor ui` 服务自动启动、额外命令/设置页面/侧栏入口、遥测、外部网络请求、桌面壳、新的数据/事件类型；与其它只读面板同属只读边界，任何写能力需另行评审。
7. 验收：`claude plugin validate claude-plugin/plugins/tailor` 通过（Claude Code CLI `2.1.355`，装到临时目录验证）；`claude plugin test`（在 `claude-plugin/plugins/tailor` 下运行）13/13 通过——注册 `/tailor`、命令触发 `tailor ui --json` 并打开 Pane、band 入口按钮（terminal/desktop 渲染与提示文本、按 `open-tailor` 触发、宿主问卷让出 band、pre-2.1.323 共享 band 兼容）、terminal 面同一投影、desktop 面各标签图形（Svg 数量与 `alt` 摘要、SVG 内容含状态数据、规则搜索后图表随过滤更新、desktop 标签按钮 variant、总览行动按钮切页）、规则搜索/过滤、读取失败与重试、非法 JSON、Windows `cmd.exe` 回退、两条启动路径都失败时的提示；覆盖 terminal 与 desktop 两种 surface；夹具脱敏。Tailor 自身 `npm.cmd run build`、`npm test` 82/82 通过（含 `ui --json` 测试）。**真机**：2026-12-22 用户 Claude Desktop Code 标签页（自带 Claude Code `2.1.354`）真实会话验证了文字版 Pane 与 `7: 打开 Tailor 面板` 入口（用户截图）；图形化与滚动实测见[T-31 验收](ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)。已知限制：需 `tailor` 在 PATH 且 `tailor ui --json` 可运行、终端/Desktop/VS Code 版本要求如上、`claude -p` 不绘制、band 在宿主问卷占用或被折叠时不显示入口；终端无 `Svg`，仍为文字布局。

### 12.8 UI 需求基线（2026-12-22 定稿，2026-12-30 升至 v1.9）

**UI v1.9（2026-12-30，用户批准，P0，瘦身清理 + 跨端成长闭环）**。按 UI-R-12 登记：① 退役并移除已停更的 `claude-plugin/` 与撞名旧命令 `tailor profile` / `UiState.profile`，「个人 AI 说明书」页统一只展示 `dynamic_profile` 双区动态画像，冻结 SVG 图表复杂度；② 扩展跨主力三端对等同步（`SourceAgent` 含 `codex` / `antigravity` / `claude-code`，新增 `antigravity` 全局目标 `~/.gemini/config/GEMINI.md` 及 `24,000` UTF-8 字节预算、`tailor sync --all` 与持久化 `--set-profile-sync` 开关）；③ DSH、Codex、Antigravity 三端原生面板升级为「拍板 + 一键生效控制台」，在 T-34 规则开关和 ZHE-12 v3 双区画像之外，新增 **待定候选确认/驳回**（`src/panel-candidate.ts`，存在冲突必须显式裁决）与 **显式一键同步全局宿主**（`src/panel-sync.ts`，顶部显示同步漂移 `needsSync` 与漂移目标列表），并在窗口内复发/漏执行 ≥ 2 次的规则上标注机械护栏提醒；**Web 面板 `tailor ui` 保持严格只读（GET-only，POST 一律 405）**；④ 打通 ZHE-11 轻量收尾 `self-review` 四向分流（`RuleSource.kind` 与 `CorrectionSource` 均扩展 `self-review`，`SKILL.md` 内聚两步预检与四向分流，AI 仅能静默写入候选或漏执行事件，永不自动 `add`）。

**UI v1.8（2026-12-28，用户确认，P1）**。按 UI-R-12 登记四端五页内联 SVG、独立配额分卡展示与同卡同区相邻版本 Diff，见[基线 §5.4–5.5](UI_REQUIREMENTS.md#54-图形化与回退ui-r-07ui-r-08)。仅消费现有 `UiState`，保留原文和本区草稿回退，不扩大写权限。Web 只读，Claude 冻结，四端实机另验。

**T-34（v1.3，用户确认）** DSH、Codex、Antigravity 原生面板增加中英文选择和逐条规则开关。以下只读限制对这三端仅放开用户显式启停已确认规则及对应事件记录。同步仍单独执行，Web 保持只读。

**ZHE-12 v2（UI v1.5，2026-12-26，已通过三端实机验收）**。下列范围优先于各宿主早期只读说明。仅 DSH、Codex、Antigravity 原生「说明书」页可让用户逐卡手写、编辑、撤回、回退和审核 `observing` 候选。移除枚举下拉框。单卡最多 400 字，画像请求最多 8 KiB。只写隔离画像库，无批量清空或同步。共享投影保持 `writeEnabled: false`、`grants: []`，Web 和 Claude Code 只读。具体校验、会话与安全渲染要求见[画像契约](DYNAMIC_PROFILE.md)和 UI 需求 §5.5。

**ZHE-12 v2.1（UI v1.6，2026-12-26，已三端实机走查闭环并转向 v3）**。按 `UI-R-12` 完成 250/250 隔离回归与[三端实机走查](ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)，验证了语态护栏、轻提示与隔离零改动，并沉淀取消审批流、转向双区免审核的决议。

**ZHE-12 v3（UI v1.7，2026-12-26，已实现并通过隔离回归与三端实机验收）**。按 `UI-R-12` 修订契约：取消全部审批流与「复制 AI 整理提示」按钮；每卡拆为「我的说明」（用户手写，AI 永不覆盖）+「AI 自动画像」（单卡单段客观陈述句，AI 免审核更新、附客观依据与全量不可覆盖历史，用户随时可编辑/清空/回退）；采用中英文兼顾 UTF-8 字节上限与独立配额池（单区 ≤600 B、用户池 ≤1,800 B + AI 池 ≤1,800 B、活跃总顶 3,600 B、`basis` ≤360 B）；强化 `ai-update` 三类陈述句护栏（仅拦 AI 不拦用户手写）；存储升至 `version: 3`，`v1/v2` 统一只读 `legacy` 拒写；保留累计 3 次末尾单行非阻塞轻提示。仍不接入 `tailor sync`，Web 与 Claude Code 保持只读。

> 一句话：**Tailor 的 UI 必须原生地融入用户正在使用的每个 AI 宿主——打开即见、界面干净、图形化可读、只读可信，并最终做到装一份 Tailor 自动加载与宿主匹配的界面。**

1. 全部面板与后续 UI 工作以 [docs/UI_REQUIREMENTS.md](UI_REQUIREMENTS.md)（v1.8，2026-12-28）为需求基线。实现细节见 §12.1–§12.7 和 §12.9。两者不一致时先更新文档，再改实现。
2. 需求清单（编号、验收标准与来源追溯见需求文档 §4–§5、§5.9）：
   - **P0 必须**：UI-R-01 原生可见入口；UI-R-02 面板用户零手动启动；UI-R-03 干净嵌入（无宿主聊天输入条、无遮挡）；UI-R-04 长页面滚动到底、内容不截断；UI-R-05 统一五标签信息架构；UI-R-09 只读/本地/零外部资源/零新增依赖/无前端构建/不手改宿主配置；UI-R-10 单一 `UiState` 口径。
   - **P1 应当**：UI-R-06 搜索/过滤/刷新/重试/不轮询；UI-R-07 富界面图形化（KPI 卡、环图、条形/堆叠条、进度条等，带文字摘要）；UI-R-08 终端文字回退；UI-R-11 一份安装、跨宿主自动匹配（v1.1，T-30）；UI-R-12 需求变更管理。
   - **相邻体验**：UX-R-01 提问弹窗时 DSH 窗口自动恢复并置前（`dsh-question-focus`，已实现并真机确认；托盘隐藏场景未覆盖）。
3. 当前状态（2026-12-22 核验快照，详见需求文档 §6）：
   - DSH 侧栏、Codex settings、Web 只读面板与 Claude Code 文字版已实现并验证；Codex 经 settings entrypoint 打开后底部无聊天输入条。
   - T-31 在 Desktop 为每个 SVG 预留不可压缩的最小高度，整页由宿主原生滚动。Windows Claude Desktop 新会话已验证五页图形与页脚，滚轮可越过「输出」到达「边界」和「项目」。实体触控板未单独验证。
   - 更新现有安装时运行 `claude plugin update tailor@tailor-local`，然后新开 Code 会话。旧会话执行 `/reload-plugins` 后仍可能使用旧版。
   - **T-30 / T-33**（2026-12-22 用户要求开发 Antigravity 插件，UI-R-11 v1.2）：`tailor install-ui` 同包匹配 DSH 侧栏、Claude Code Pane、Codex settings 和 Antigravity App 全页。交互逐端确认，非交互默认预览，仅对明确列出的宿主执行。核对管理器登记，跳过已安装项，隔离各端失败，不覆盖来源或自动升级、卸载。实机 UI 另验。`install-skill` 仍只安装技能。
4. 除本节限定的 T-34 规则开关和 ZHE-12 v3 隔离画像操作外，现有面板保持只读。完整编辑与同步面板、桌面壳、规则包与市场页面、T-30 后续扩展均已冻结后置。安装须通过宿主官方插件管理器，环境级改动逐项取得用户授权。无扩展点或安装失败时回退到 `tailor ui` 通用面板并说明原因。保持零运行时依赖，不调用模型，不扫描日志。
5. 验收与变更：以用户真实路径（真实宿主入口 → 真实数据 → 关键操作 → 滚动到底/截图）为准，离线测试与模拟只是回归证据；证据写入 `docs/ACCEPTANCE.md`，状态摘要维护在 `docs/context/NOW.md`；需求变化先更新需求文档与本节，经用户确认后进入 `docs/ISSUES.md` 与实现。

### 12.9 Antigravity App 只读插件（T-33）

1. `antigravity-plugin/` 通过本地 Node stdio 提供 [MCP Apps 全页入口](https://antigravity.google/docs/mcp-apps/)。仅在宿主声明支持时注册 `com.google.antigravity/ui` 的 `global`，Codex 仍只注册 settings。
2. 复用 §12.5 的五页、只读状态与刷新机制。Antigravity 使用 `tailor_open` 和 `tailor_refresh`，工具声明与页面请求须一致。Codex 保持带点的工具名。非图形客户端不提供个人规则数据。无同步、钩子、自动写入、外部服务或新依赖。
3. `install-ui --apply antigravity` 通过 [agy plugin](https://antigravity.google/docs/plugins/) 校验、安装和复查。缺少 agy 时保留官方本地目录安装路径。真实 App 的插件入口、数据、筛选、刷新、全页滚动与底部无遮挡须另验。

## 13. 路线图（2026-12-26 核对）

**核心主线（成长性 AI）：**

1. **ZHE-11 AI 主动复盘与自主补充规则**。L1、L2、L3 已冻结。Antigravity [首轮只读试点](ACCEPTANCE.md#zhe-11-最小真实只读观察88-实机验收)完成 8/8，达到 `green`。三项提取偏差已在仓库协议中校准，尚未同步至宿主或验证校准效果。
2. **ZHE-12 动态用户画像**。旧版枚举验收队列已关闭。阶段 1（v2 / UI v1.5）已通过[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)；v2.1 / UI v1.6 已完成[三端实机走查闭环](ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)并拍板转向 v3；**v3 / UI v1.7（双区免审核、UTF-8 字节独立配额池、强化陈述句护栏、`version: 3` 只读 `legacy` 兼容）已实现并通过隔离回归与[三端实机验收](ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)（2026-12-26）**；**阶段 2（独立画像同步区块）契约已于 2026-12-26 评审定稿（见[画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现)，分 2a/2b 两段，尚未进入代码实现）**。

**已交付底座：** v0.2.0 成长闭环（T-17–T-21）、v0.3.0 多端面板与统一安装基线（T-22–T-26、T-29–T-34）、`tailor card` 纯文本规则卡（T-14）、`tailor schedule` 本地预览（T-27）。

ZHE-6 / T-28 真实投递与执行回执评估已取消，T-27 本地预览保持不变。

**冻结后置（2026-12-25 决定，不纳入当前主线）：**

1. **规则包（Tailor Pack，ZHE-5 / T-15）**：pack 格式、导入导出与 starter packs。
2. **社区市场（ZHE-9 / T-16 与托管网页市场）**：Git 注册表及更晚的网页市场。
3. **写操作面板与 Tauri/Electron 桌面壳**。
4. **T-30 统一安装器后续扩展**：升级/卸载、非 Windows Codex 启动器与新增宿主适配。

**低优观察：**

1. **显式事实卡 / 长期记忆**（含 Obsidian 可选导出）：与 ZHE-12 高度重叠，后续合并评估，不另起炉灶。
2. **技能 / 工作流沉淀与复用**：待 ZHE-11 在日常任务中的减负效果得到验证后再评估。
3. **遵守度自动统计**：与不扫历史日志 / 0 元约束冲突，优先观察 ZHE-11 独立基线验证。

长期画面：**你拥有一个随工作成长的个人 AI 适配层；换 agent、换模型、换电脑，规则都跟着你走。**

## 14. 参考

- Rulesync: <https://rulesync.dyoshikawa.com/guide/configuration.html>
- Ruler: <https://www.npmjs.com/package/@intellectronica/ruler>
- TellOnce (arXiv:2606.13174): <https://arxiv.org/abs/2606.13174>
- DSH 技能发现（本地安装）：`<DSH_INSTALL_DIR>/docs/subsystems/skills.md`
- DSH 指令加载：`<DSH_INSTALL_DIR>/node_modules/@deepseek-ai/dsh-agent-instructions/README.md`
