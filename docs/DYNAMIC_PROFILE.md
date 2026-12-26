# ZHE-12 v2.1 动态用户画像契约

**阶段 1（v2）已通过[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)；阶段 1.5（v2.1）契约已确认并完成[隔离回归](ACCEPTANCE.md#zhe-12-v21-阶段-15-隔离回归)（250/250），待三端实机验收。** [产品计划](PLAN.md#zhe-12)定义用途，[UI 需求 v1.6](UI_REQUIREMENTS.md)定义三端交互。本文约定存储、状态转换、语态护栏、双层治理和输入边界。旧版 18 键下拉框已退出验收，不把旧偏好自动改写为个人描述。

## 1. 画像与行为规则

Rules（`~/.tailor/`）记录 AI 必须做什么、禁止做什么。Profile（`~/.tailor-profile/`）描述用户的背景与可观察的协作特征。例如「熟悉接口设计，较少接触部署」可写入画像。「部署前必须征得同意」属于规则。画像不能授予权限、改变规则优先级或替代当前任务的明确要求。

四张卡均为全局、选填、纯文字。标题和说明随界面语言切换，正文保留用户书写或确认的原文。空卡不生成记录，不根据其他卡、规则或历史会话补全。

| 卡片 ID | 中文标题与说明 | English title and guidance |
|---|---|---|
| `background` | **技术与领域背景**。熟悉或不熟悉的领域、工具链和日常环境。 | **Technical and domain background**. Describe familiar and unfamiliar domains, tools and everyday environments. |
| `collaboration` | **复杂任务与协作方式**。如何拆解任务、分配自主空间、选择对齐时机。 | **Collaboration on complex tasks**. Describe how you break down work, delegate decisions and check in. |
| `cognition` | **沟通与理解特点**。哪些信息视角和密度有助于理解，避免重复刚性规则。 | **Communication and understanding**. Describe which perspectives and level of detail help you understand the work. Leave binding instructions to Rules. |
| `boundaries` | **关注重点与敏感点**。工作中在意的风险面与雷区，只写客观协作特征。 | **Priorities and sensitive areas**. Describe work risks and pitfalls that matter to you. Use observable facts and avoid personality labels. |

所有卡片及候选依据均禁止心理或性格定性（含 MBTI 等类型标签）、敏感原话、密钥、令牌和其他凭据。只写协作所需的最少信息。项目特例不得推定为全局特征。

### AI 提议语态护栏（v2.1，已通过隔离回归）

- **契约与协议层**：AI 提交 `observe` 之前必须判断句意归属。凡要求 AI「必须/禁止/不得/务必/每次都要/不要…」的行为指令，必须分流给 Rules（`tailor candidate` / `tailor add`），禁止换皮写入 `boundaries` 或 `cognition` 卡。画像正文的主语应落在用户的背景、能力、习惯或可观察协作特征上。
- **正反例（合成示例）**：

| 类型 | 合规示例（写入画像） | 不合规示例（应分流至 Rules 或拒绝） |
|---|---|---|
| `background` | 熟悉关系型数据库索引与查询计划，较少接触前端打包。 | 回答数据库问题时必须先贴执行计划。 |
| `collaboration` | 处理跨模块重构时通常先拆成可独立验证的小步。 | 禁止在未经确认前修改多个模块。 |
| `cognition` | 排查问题时偏好先看结论与关键证据，再展开推导过程。 | 务必在每次回复开头先写总结。 |
| `boundaries` | 涉及生产配置与权限变更时会重点核对影响范围。 | 未获授权不得执行任何部署命令。 |
| 心理/性格定性 | （禁止） | 用户是 INTJ、性格偏谨慎/控制欲强。 |

- **服务端确定性拦截层**：**仅对 `action === 'observe'`** 启用保守的高置信度指令语态与性格/心理定性标签拦截（如「必须/禁止/不得/务必/不要…」「always/never/must/do not…」等行为指令句式，以及常见性格定性模式）。命中时拒收并返回不含原正文的受控错误。**不拦截用户手写 `save`、单条 `rewrite-accept` 或多选 `merge-accept`**，避免误伤用户表达自由。

## 2. 存储与版本（双层分治，v2 向前兼容）

唯一画像数据文件为 `~/.tailor-profile/dynamic-profile.json`。v2.1 维持 **`version: 2`**，仅引入向前兼容的可选字段，**完全兼容阶段 1 已有 v2 隔离库，无需迁移且不触发 `legacy` 阻断**。只读访问不存在的目录时返回空视图，不建目录或文件。

```json
{
  "version": 2,
  "revisions": { "background": 0, "collaboration": 0, "cognition": 0, "boundaries": 0 },
  "nudge": { "updatesSinceAck": 0 },
  "entries": []
}
```

**双层语义（v2.1，已通过隔离回归）：**

- **用户自述层（已锁定）**：`confirmed / user-explicit`，每卡最多 1 条。AI 永不覆盖、改写或撤回；权重始终高于 AI 观察层（且两层均低于当前任务要求与 Rules）。
- **AI 独立观察层（低打扰自动更新 / 事后一键撤回）**：`observing / ai-suggestion`，每卡活跃上限 **5 条**。与用户自述层分开展示，作为低权重软语境并显式标注 AI 来源与客观依据。满足语态护栏、防自证与去重后可由 AI 自动写入或更新（仅限观察层内部）；用户无需事前弹窗确认，随时可一键「驳回」移出，也可采纳、改写或合并升格为用户锁定层。

| 字段 | 约束 |
|---|---|
| `revisions[card]` | 各卡独立的非负安全整数。仅用户层变更或撤回（`confirmed` 变动）后加一，即使卡片再次为空也不归零。 |
| `nudge` | 顶层可选对象（v2.1）。`updatesSinceAck` 为非负安全整数，记录自上次提示或用户操作以来成功写入的 `observe` 总次数；缺省视为 `0`。`lastNotifiedAt` 为可选 UTC ISO 8601 时间。 |
| `id`、`card`、`text` | 每条记录有唯一 UUIDv4、上表中的一个卡片 ID、完整正文或观察全文。正文不原地改写。 |
| `state`、`sourceKind` | 初始组合仅允许 `confirmed / user-explicit` 或 `observing / ai-suggestion`。失效后保留原来源。 |
| `baseRevision`、`createdAt` | 创建时对应的卡片版本及服务端生成的 UTC ISO 8601 时间。写入时核对版本。 |
| `originId`、`basis` | AI 观察必填。前者是原始事件的匿名 UUIDv4，后者是简短客观依据。相同卡片和事件只收一次，跨宿主副本、转述与重试不得重复计证。 |
| `derivedFrom` | 单条采用、改写后采用时指向同卡观察 ID，回退时指向同卡已失效的用户版本 ID。直接手写可省略。 |
| `derivedFromIds` | 多选合并采用（`merge-accept`，v2.1）必填，包含 2–10 个去重的同卡 `observing` UUIDv4；与单条 `derivedFrom` 互斥并兼容既有记录。 |
| `expiredAt`、`expireReason` | 仅 `expired` 必填，保留失效时间和原因（用户版本：`user-retracted`、`superseded`；AI 观察：`accepted`、`rejected`、`stale`、`ai-updated`）。失效正文仅用于追溯，不进入当前画像。 |

每卡最多一个 `confirmed`，最多 **5 条**活跃 `observing`（超过上限时拒收，或由 AI 通过 `supersedesId` 主动更新旧观察）。字段按来源和状态严格校验。遇到旧版 `version: 1`、未知版本、损坏文件、重复当前版本或不合法引用，提示不可写并保留原文件。禁止自动迁移、覆盖、删除或以空库替换，旧库处置另行确认。

## 3. 状态机、低打扰更新与显式确认

| 操作 | 结果 | 原记录处理 |
|---|---|---|
| 用户手写或编辑后点「保存」 | 立即新建 `confirmed`，来源 `user-explicit`；`revisions[card]++`；`nudge.updatesSinceAck` 归零 | 原当前版本转 `expired / superseded`；同卡旧 `observing` 转 `expired / stale` |
| 用户撤回当前版本 | 当前卡用户层为空，停止引用；`revisions[card]++`；`nudge.updatesSinceAck` 归零 | 原版本转 `expired / user-retracted`，不恢复更早的内容；同卡旧 `observing` 转 `expired / stale` |
| AI 提议 / 更新观察层（`observe`） | 创建 `observing / ai-suggestion`，含目标卡、正文和依据；`nudge.updatesSinceAck += 1` | 不改变 `confirmed` 用户层；若带合法 `supersedesId`（同卡活跃 `observing`），该旧观察转 `expired / ai-updated` |
| 用户点「采用」或「改写后采用」 | 以所选观察全文或用户最终文案新建 `confirmed / user-explicit`；`revisions[card]++`；`nudge.updatesSinceAck` 归零 | 该观察转 `expired / accepted`，原当前版本转 `expired / superseded`，同卡其余旧观察转 `expired / stale` |
| 用户多选「合并进草稿」后确认（`merge-accept`，v2.1） | 以用户最终编辑文案新建 `confirmed / user-explicit`，写入 `derivedFromIds`；`revisions[card]++`；`nudge.updatesSinceAck` 归零 | 所选 2–10 条观察均转 `expired / accepted`，原当前版本转 `expired / superseded`，其余未选旧观察转 `expired / stale` |
| 用户一键「驳回」（opt-out） | 用户层不变；`nudge.updatesSinceAck` 归零 | 仅所选观察转 `expired / rejected` 并移出活跃观察层 |
| 用户从历史回退 | 将旧用户版本载入草稿，显式保存后生成新的 `confirmed` | 历史记录保持失效，当前版本按编辑处理 |
| 宿主发送周期轻提示后（`ack-nudge`，v2.1） | `nudge.updatesSinceAck` 归零，写入 `nudge.lastNotifiedAt` | 不改动任何 `entries` 或 `revisions` |

- **用户锁定层仅用户可改**。仅用户明确操作可变更 `confirmed`。输入、失焦、刷新、取消或重复观察均不提交。撤回与驳回不等于删除历史。不得用空文本隐式撤回。
- **AI 观察层低打扰边界**。AI 只能写入或更新 `observing`（支持 `supersedesId` 原位换新旧观察，每卡活跃上限 **5 条**），绝不可触碰 `confirmed`。默认无需事前弹窗审批，用户可在面板中随时事后一键「驳回」，或采纳/改写/合并升格为锁定层。
- **周期末尾轻提示（阈值固定 = `3` 次，v2.1）**。每成功写入一条 `observe`，跨卡累计 `nudge.updatesSinceAck += 1`。当累计达到 **`3` 次** 时，宿主在**当前任务答复交付后的对话末尾**给出一句**非阻塞、单行、无弹窗**轻提示（提醒用户空闲时可前往「个人 AI 说明书」一键驳回不准确项或合并锁定）。**单次会话最多提示一次**，绝不追问或阻断任务；用户忽略/沉默**绝不**视为确认。提示发出后调用 `ack-nudge` 归零；用户任意画像写操作也会自动归零该计数。
- **原子性与并发**。更新时在同一次受互斥保护的读改写中核对卡片、记录 ID、状态与版本，原子提交全部转换。当前用户层变化后，同卡其余未消费且基于旧版本的观察一并转 `expired / stale`。并发冲突、过期操作或写入失败时不部分落盘，提示刷新后重新审核。
- **防自证与隐私**。只接受当前任务中独立、可观察且已脱敏的事实。AI 自身输出、按画像诱导的结果、AI 自评、用户沉默或未反对均不能证明画像。不得自动扫描历史会话、后台采集、自动批准用户层或由观察自动创建 Rules。来源与用户动作依赖宿主如实传递，布尔字段本身不能证明用户身份。

## 4. 写入协议与校验

每次仅提交一张卡或一笔明确动作。动作字段为 `action`。除 `observe` 与 `ack-nudge` 外，均必填 `card`、`baseRevision`、`explicitConfirmation: true`。禁止客户端指定状态、来源、路径、权限或时间戳。

| 动作 | 必填与可选字段 | 允许入口 |
|---|---|---|
| `save` | `card`、`baseRevision`、`explicitConfirmation`、`text`，历史回退另带 `restoreId` | 用户面板或用户 CLI |
| `retract` | `card`、`baseRevision`、`explicitConfirmation`、当前版本 `id` | 用户面板或用户 CLI |
| `observe` | `card`、`baseRevision`、`text`、`basis`、`originId`，可选 `supersedesId`（同卡活跃 `observing` UUIDv4） | 仅 AI 观察提交入口 |
| `accept` | `card`、`baseRevision`、`explicitConfirmation`、观察 `id`（由服务端取原文） | 用户面板或用户 CLI |
| `rewrite-accept` | `card`、`baseRevision`、`explicitConfirmation`、观察 `id`、最终 `text` | 用户面板或用户 CLI |
| `merge-accept`（v2.1） | `card`、`baseRevision`、`explicitConfirmation`、`ids`（2–10 个去重同卡 `observing` UUIDv4）、最终 `text` | 用户面板或用户 CLI |
| `reject` | `card`、`baseRevision`、`explicitConfirmation`、观察 `id` | 用户面板或用户 CLI |
| `ack-nudge`（v2.1） | 仅 `action`（无正文/卡片字段） | 宿主在末尾轻提示发出后调用，或用户 CLI |

- **语态与标签护栏（v2.1）**。仅 `observe` 启用保守的高置信度行为指令语态（如「必须/禁止/不得/务必/不要…」/ `always`/`never`/`must`）及心理/性格定性标签拦截；不拦截 `save`、`rewrite-accept`、`merge-accept`。
- **长度**。正文和观察全文各限 1–400 个 Unicode 码点，依据限 1–120 个码点。先将 CRLF 和 CR 统一为 LF，再去首尾空白，内部换行计一字。拒绝空白正文、未配对代理项和除 LF 外的控制字符。超限拒绝，不静默截断。界面计数与服务端一致。
- **体积与上限**。每次画像请求上限 **8 KiB（8192 字节）**；单卡活跃 `observing` 上限 **5 条**（超限拒收，或由 `observe` 带 `supersedesId` 更新旧观察）。DSH 原始 HTTP body 和 CLI 标准输入按 UTF-8 字节限流后再解析。MCP 按完整工具参数对象序列化后的 UTF-8 字节计，含会话凭据，不含 JSON-RPC 外壳。DSH 超限返回 413，其他入口返回受控错误。规则开关上限不变。画像库保留 1 MiB 文件上限，超限拒写，不自动清理历史。
- **校验**。只接收合法 UTF-8 JSON 对象，严格核对动作、字段白名单、类型、UUID、同卡归属和当前状态。拒绝跨卡批量操作、未知字段、路径覆盖、明显凭据或疑似敏感原文。提醒用户复核，自动检测不能保证识别所有敏感信息。错误、日志、遥测和命令行参数不得包含正文、依据或凭据。
- **零外部模型 API 边界（`UI-R-09`）**。合并多条观察时，面板仅做纯本地确定性拼接进草稿（换行合并、去重完全相同行）；需要 AI 润色为一段 ≤400 字客观描述时，通过纯本地「复制 AI 整理提示」交由当前宿主会话模型整理，插件与 CLI 不发起任何外部模型 API 请求、不存 API Key、不引入新运行时依赖。
- **隔离**。仅服务端解析画像目录。CLI 允许 `--profile-home` 或 `TAILOR_PROFILE_HOME`，拒绝 `--home`。拒绝与正式库、试点库及其覆盖目录相同、互为祖先或含正式库标记的路径，防止符号链接、目录联接和硬链接绕过。画像操作不得改动规则、规则事件、试点库、宿主配置或同步目标。
- **宿主**。DSH 仅同源回环 `POST /tailor-dsh/api/profile`，校验 Host、Origin、会话、`X-Tailor-Panel: profile` 和 JSON 类型。Codex / Antigravity 仅限应用内 `tailor.setProfile` / `tailor_set_profile`，校验会话随机 `capability`，不向模型暴露用户操作。缺失写通道时降级为只读。
- **展示**。`UiState.dynamic_profile` 始终 `writeEnabled: false`、`grants: []`，分开展示用户锁定层、AI 独立观察层和全部 `expired` 历史记录（含状态原因）。动态文本仅用 `textContent` 或表单 `value`，禁止 `innerHTML`。嵌入脚本的 JSON 必须安全转义，卡片内容不能解释为 HTML、可执行指令或授权。零新增运行时依赖，不调用外部模型 API。

## 5. CLI

沿用 `tailor user-profile`，不改变只读说明书命令 `tailor profile`。写操作从标准输入读取单个 JSON 对象，子命令与 `action` 必须匹配。用户动作仅供用户明确发起，AI 只能提交建议。

```text
tailor user-profile status|snapshot [--json]
tailor user-profile list [--card <card>] [--state <confirmed|observing|expired>] [--json]
tailor user-profile observe
tailor user-profile save|retract
tailor user-profile accept|rewrite-accept|merge-accept|reject
tailor user-profile ack-nudge
```

（注：`observe` 可选 `supersedesId`、`merge-accept` 与 `ack-nudge` 已随 v2.1 实现并通过隔离回归，待三端实机验收。）

以上命令均支持 `[--profile-home <dir>]`，用于指定隔离画像目录。 写操作也支持 `--json`，返回记录 ID、卡片和当前版本，不回显正文。先用 `status --json` 核对状态和对应卡片的 `revisions`，再按 §4 构造请求。遇到 `legacy` 时停止写入。

例如，在空的隔离测试库向 `observe` 的标准输入传入以下合成数据，只产生一条待审核建议。

```json
{
  "action": "observe",
  "card": "background",
  "baseRevision": 0,
  "originId": "b931f645-1000-4123-8090-6789abcdef01",
  "text": "熟悉关系型数据库的查询与索引。",
  "basis": "本次任务中独立分析了查询计划并调整索引。"
}
```

使用 `list --card background --state observing --json` 查看候选，用户可在原生面板逐条审核。通过 CLI 审核时，需使用候选的 `id`、`card` 与原 `baseRevision`，不得自动替换为更新的版本。

阶段 1 的 CLI 和面板均不提供 `clear`，旧版 `version: 1` 文件须经用户另行授权后手动归档移出，禁止自动清空或迁移。阶段 1 不提供批量确认或同步。旧版 CLI 参数不隐式映射到新动作。历史回退走 `save`，不得用清库代替撤回。

## 6. 分阶段验收

1. **阶段 1 · 隔离体验（v2，已完成）**。2026-12-26 已在 DSH、Codex、Antigravity 完成[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)与[隔离回归](ACCEPTANCE.md#zhe-12-v2-阶段-1-隔离回归)，正式库、试点库与同步目标零改动。
2. **阶段 1.5 · 低打扰与合并演进（v2.1，已通过隔离回归，待三端实机验收）**。2026-12-26 已完成实现与[隔离回归](ACCEPTANCE.md#zhe-12-v21-阶段-15-隔离回归)（250/250），覆盖：`observe` 指令语态/性格标签拒收（不误伤用户手写）、双层分治与 `supersedesId` 更新观察层、单卡 5 条上限、`merge-accept` 多选拼接及「复制 AI 整理提示」两段式协作、`nudge.updatesSinceAck` 达 3 次末尾单行轻提示与归零、既有阶段 1 v2 隔离库零迁移兼容、以及三端统一文案与全量 `expired` 历史区对齐。仍不接入 `tailor sync`，宿主插件更新与三端实机验收待另行授权执行。
3. **阶段 2 · 独立同步区块（另行立项）**。仅在取得独立授权后评审接入 `tailor sync`。**默认仅允许用户锁定层（`confirmed / user-explicit`）进入同步区块**；AI 独立观察层是否以独立低权重软语境区块同步须在阶段 2 单独审批。与 Rules 受管区块彼此隔离、互不覆盖，失效版本不得同步，不改 ZHE-11 冻结内核。
