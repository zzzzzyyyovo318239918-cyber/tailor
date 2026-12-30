# ZHE-12 v3 动态用户画像契约

**阶段 1（v2 / UI v1.5）已通过[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)；阶段 1.5（v2.1 / UI v1.6）已完成[三端实机走查闭环](ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)并拍板转向 v3。本文为 ZHE-12 v3 契约，已实现并通过[隔离回归](ACCEPTANCE.md#zhe-12-v3ui-v17-隔离回归)与[三端实机验收](ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)（2026-12-26）。** [产品计划](PLAN.md#zhe-12)定义用途，[UI 需求 v1.7](UI_REQUIREMENTS.md)定义三端交互。本文约定双区免审核模型、UTF-8 字节预算、强化陈述句护栏、`version: 3` 存储、状态机、兼容策略与写入协议。旧版 18 键下拉框已退出验收，不把旧偏好自动改写为个人描述；阶段 1.5 的候选审批流（「待审核 / 采用 / 改写后采用 / 合并所选进草稿 / 驳回」）与「复制 AI 整理提示」按钮在 v3 契约中全部取消。**§7 记录 2026-12-26 评审定稿的阶段 2「独立画像同步区块」契约（阶段 2a `zone: "user"` 与阶段 2b `zone: "ai"` 均已于 2026-12-28 实现并通过隔离回归及 DSH / Codex 实机验收，默认关闭，验收后均已清理还原）。**

## 1. 画像与行为规则

Rules（`~/.tailor/`）记录 AI 必须做什么、禁止做什么。Profile（`~/.tailor-profile/`）描述用户的背景与可观察的协作特征。例如「熟悉接口设计，较少接触部署」可写入画像。「部署前必须征得同意」属于规则。画像不能授予权限、改变规则优先级或替代当前任务的明确要求。

权重顺序固定为：**当前任务明确要求 > 正式行为规则（`~/.tailor/`）> 「我的说明」（`zone: "user"`）> 「AI 自动画像」（`zone: "ai"`）**。

四张卡均为全局、选填、纯文字。标题和说明随界面语言切换，正文保留用户或 AI 写入的原文。空区不生成记录，不根据其他卡、规则或历史会话补全。每张卡拆为两个语义解耦的独立区域：

- **「我的说明」（`zone: "user"` / English: `My notes`）**：由用户手写、编辑、清空或从用户区历史回退。AI **永不**覆盖、改写或撤回。
- **「AI 自动画像」（`zone: "ai"` / English: `AI auto-profile`）**：**单卡单段客观陈述句**。AI 在满足护栏与防自证约束后免审核更新，保留脱敏客观依据（`basis` + `originId`）与完整不可覆盖历史快照；用户随时可编辑、清空或从 AI 区历史回退。用户编辑或清空 AI 区后，AI 仍可继续免审核更新，旧版（含用户编辑版）全量保留在历史中；如需永久锁定不被 AI 改动，则写入「我的说明」。

| 卡片 ID | 中文标题与说明 | English title and guidance |
|---|---|---|
| `background` | **技术与领域背景**。熟悉或不熟悉的领域、工具链和日常环境。 | **Technical and domain background**. Describe familiar and unfamiliar domains, tools and everyday environments. |
| `collaboration` | **复杂任务与协作方式**。如何拆解任务、分配自主空间、选择对齐时机。 | **Collaboration on complex tasks**. Describe how you break down work, delegate decisions and check in. |
| `cognition` | **沟通与理解特点**。哪些信息视角和密度有助于理解，避免重复刚性规则。 | **Communication and understanding**. Describe which perspectives and level of detail help you understand the work. Leave binding instructions to Rules. |
| `boundaries` | **关注重点与敏感点**。工作中在意的风险面与雷区，只写客观协作特征。 | **Priorities and sensitive areas**. Describe work risks and pitfalls that matter to you. Use observable facts and avoid personality labels. |

所有卡片正文及客观依据均禁止心理或性格定性（含 MBTI、九型人格等类型标签）、敏感原话、密钥、令牌和其他凭据。只写协作所需的最少信息。项目特例不得推定为全局特征。

### AI 陈述句与非规则护栏（v3 强化，已实现并验收）

- **契约与协议层**：AI 提交 `ai-update` 之前必须判断句意归属。画像正文**仅允许客观陈述句**，主语应落在用户的技术背景、习惯、关注重点或可观察协作特征上。凡要求 AI 做什么/不做什么的行为指令，必须分流给 Rules（`tailor candidate` / `tailor add`），禁止换皮写入 `boundaries` 或 `cognition` 卡。宿主侧提取、四态判定（`ADD / UPDATE / DELETE / NONE`）、同义防抖动、`600 B / 1,800 B` 信息量优先压缩与 `basis` 自检协议见 [skills/tailor/PROFILE.md](../skills/tailor/PROFILE.md)。
- **正反例（合成示例）**：

| 类型 | 合规示例（客观陈述句，可写入画像） | 不合规示例（应分流至 Rules 或拒绝） |
|---|---|---|
| `background` | 熟悉关系型数据库索引与查询计划，较少接触前端打包。 | 回答数据库问题时必须先贴执行计划。 |
| `collaboration` | 处理跨模块重构时通常先拆成可独立验证的小步。 | 禁止在未经确认前修改多个模块。 |
| `cognition` | 排查问题时偏好先看结论与关键证据，再展开推导过程。 | 务必在每次回复开头先写总结。 |
| `boundaries` | 涉及生产配置与权限变更时会重点核对影响范围。 | 未获授权不得执行任何部署命令。 |
| 隐性指令 / AI 主语 | 在长任务中习惯先看风险清单再决定执行顺序。 | 请先列出风险再动代码；助手应当主动检查测试；AI should summarize before editing. |
| 心理/性格定性 | （禁止） | 用户是 INTJ、九型人格 1 号、完美主义或控制欲强。 |

- **服务端确定性拦截层**：**仅对 `action === 'ai-update'` 启用**，**不拦截**用户手动提交的 `user-save` 或 `ai-save`（避免误伤用户表达自由）。在 v2.1 保守正则基础上强化三类高置信度拦截：
  1. **显式行为指令语态**：如「必须/务必/严禁/禁止/不得/切勿/请勿/一律/每次都要/永远不要/不要+动作」；`always` / `never` / `must (not)` / `do not` / `don't` / `forbid` / `prohibit` + 动作；
  2. **隐性行为指令与面向 AI/助手的约束句式**：如「请先/应当/应该/需要/回复时要/回答时先/修改前先/输出应…」或主语为「AI/助手/模型/agent + 要/应/需/必须/不要…」；`should` / `need to` / `please` / `make sure to` / `remember to` + 动作，或 `AI` / `assistant` / `model` / `agent` + `must` / `should` / `will` / `needs to`…；
  3. **心理/性格/人格定性词表**：含 `MBTI`、常见四字母类型、九型人格、性格/人格/心理特征标签、情绪/控制欲/完美主义定性等。
- 命中任一拦截时拒收并返回不含原正文的受控错误。严禁在错误、日志、遥测或命令行参数中回显正文、依据或凭据。

## 2. 存储与版本（`version: 3` 双区独立存储）

唯一画像数据文件仍为 `~/.tailor-profile/dynamic-profile.json`（隔离边界不变）。v3 升级存储格式为 **`version: 3`**，采用双区独立版本号与清晰状态机。只读访问不存在的目录时返回空视图，不建目录或文件。

```json
{
  "version": 3,
  "revisions": {
    "background": { "user": 0, "ai": 0 },
    "collaboration": { "user": 0, "ai": 0 },
    "cognition": { "user": 0, "ai": 0 },
    "boundaries": { "user": 0, "ai": 0 }
  },
  "nudge": { "updatesSinceAck": 0 },
  "entries": []
}
```

**记录字段约束：**

| 字段 | 约束 |
|---|---|
| `revisions[card][zone]` | 各卡各区独立的非负安全整数（`zone` 为 `"user"` 或 `"ai"`）。对应区发生写入、编辑或清空后加一，即使该区再次为空也不归零。双区互不影响。 |
| `nudge` | 顶层对象。`updatesSinceAck` 为非负安全整数，记录自上次提示或用户任意画像写操作以来成功执行的 `ai-update` 次数；缺省视为 `0`。`lastNotifiedAt` 为可选 UTC ISO 8601 时间。 |
| `id`、`card`、`zone` | 每条记录有唯一 UUIDv4、上表中的一个卡片 ID、所属区域（`"user" | "ai"`）。 |
| `actor` | 写入主体（`"user" | "ai"`）。`zone === "user"` 仅允许 `actor: "user"`；`zone === "ai"` 允许 `"ai"` 或 `"user"`。 |
| `state` | `"active" | "history"`。每卡每区最多 **1 条** `active`；正文永不原地改写。 |
| `text` | 规范化后 **1–600 UTF-8 字节**（纯中文约 200 汉字，纯英文 600 字符约 90–100 词）。 |
| `baseRevision`、`createdAt` | 创建时对应的 `revisions[card][zone]` 及服务端生成的 UTC ISO 8601 时间。写入时核对版本。 |
| `originId`、`basis` | 仅 `actor === "ai"` 必填。`originId` 为原始事件的匿名 UUIDv4（同卡去重，跨宿主副本、转述与重试不得重复计证）；`basis` 为 **1–360 UTF-8 字节**脱敏客观依据（启用防自证检查）。`actor === "user"` 省略。 |
| `derivedFrom` | 可选，用户从历史回退时指向同卡同区的一条 `history` 记录 UUIDv4（`user-save` 仅可回退同卡 `zone: "user"` 历史；`ai-save` 可回退同卡 `zone: "ai"` 任意历史版本，无论该历史原 `actor` 为 `"ai"` 还是 `"user"`）。 |
| `archivedAt`、`archiveReason` | 仅 `state === "history"` 必填，保留归档时间与原因。合法原因：`zone: "user"` 为 `user-updated`、`user-cleared`；`zone: "ai"` 为 `ai-updated`、`user-edited`、`user-cleared`。归档正文仅用于追溯，不进入当前活跃画像或字节配额。 |

**兼容策略（`v1 / v2` 统一只读 `legacy`）：** 遇到旧版 `version: 1` 或 `version: 2` 文件、未知版本、损坏文件、重复 `active` 版本或不合法引用时，统一识别为只读 `status: "legacy"`（或损坏时的 `unavailable`）并拒写，完整保留原文件。**禁止**自动迁移、静默截断、覆盖或以空库替换；旧库须经用户明确授权后手动归档移出。

## 3. 状态机、双区解耦与低打扰轻提示

双区完全解耦：修改或清空「我的说明」**不会**清空、过期或影响「AI 自动画像」，反之亦然。所有审批动作（`accept`、`rewrite-accept`、`merge-accept`、`reject`）及 `observing` 多条候选队列在 v3 中全部取消。

| 动作 | 区域与主体 | 结果 | 原记录处理 |
|---|---|---|---|
| `user-save`（编辑/回退） | `zone: "user"` / `user` | 新建 `active`（`actor: "user"`），`revisions[card].user++`，`nudge.updatesSinceAck` 归零 | 原 `user` 区 `active` 转 `history / user-updated`；不影响 `ai` 区 |
| `user-clear` | `zone: "user"` / `user` | 该卡 `user` 区为空，`revisions[card].user++`，`nudge.updatesSinceAck` 归零 | 原 `user` 区 `active` 转 `history / user-cleared`；不影响 `ai` 区 |
| `ai-update` | `zone: "ai"` / `ai` | 免审核新建 `active`（`actor: "ai"`，含 `basis` 与 `originId`），`revisions[card].ai++`，`nudge.updatesSinceAck += 1` | 原 `ai` 区 `active`（无论原 `actor` 为 `ai` 或 `user`）转 `history / ai-updated`；绝不触碰 `user` 区 |
| `ai-save`（编辑/回退） | `zone: "ai"` / `user` | 新建 `active`（`actor: "user"`），`revisions[card].ai++`，`nudge.updatesSinceAck` 归零；AI 后续仍可免审核更新 | 原 `ai` 区 `active` 转 `history / user-edited`；不影响 `user` 区 |
| `ai-clear` | `zone: "ai"` / `user` | 该卡 `ai` 区为空，`revisions[card].ai++`，`nudge.updatesSinceAck` 归零；AI 后续仍可免审核更新 | 原 `ai` 区 `active` 转 `history / user-cleared`；不影响 `user` 区 |
| `ack-nudge` | 全局 / 宿主或用户 | `nudge.updatesSinceAck` 归零，写入 `nudge.lastNotifiedAt` | 不改动任何 `entries` 或 `revisions` |

- **「我的说明」锁定权**：仅用户明确操作可变更 `zone: "user"`。输入、失焦、切换语言、刷新、取消均不写入。不得用空文本隐式清空。
- **「AI 自动画像」免审核与可编辑权**：AI 通过 `ai-update` 免审核整段更新该卡 AI 区正文（单卡单段客观陈述句），无需事前弹窗确认；用户随时可通过 `ai-save` 编辑改写、通过 `ai-clear` 清空，或从 AI 区任意历史快照（含旧 AI 版与旧用户编辑版）回退到草稿后保存。用户编辑或清空 AI 区**不会**锁定该区；若希望某条描述永不被 AI 改动，请写入「我的说明」。
- **完整不可覆盖历史**：清空、编辑和 AI 更新均保留原版快照，不删除历史记录。
- **周期末尾轻提示（阈值固定 = `3` 次）**：跨卡累计 `nudge.updatesSinceAck` 在每次成功 `ai-update` 后加 1。当累计达到 **`3` 次** 时，宿主在**当前任务答复交付后的对话末尾**发出一句**非阻塞、单行、无弹窗**轻提示（提醒用户空闲时可前往「个人 AI 说明书」查看、编辑、清空或回退 AI 自动画像）。**单次会话最多提示一次**，绝不追问或阻断任务；用户忽略或沉默**绝不**视为确认。提示发出后调用 `ack-nudge` 归零；用户任意画像写操作（`user-save`、`user-clear`、`ai-save`、`ai-clear`）也会自动归零该计数。**面板内不设轮询或通知弹窗。**
- **原子性与并发**：更新时在同一次受互斥保护的读改写中核对卡片、区域、目标 ID、状态、`revisions[card][zone]` 与两池字节配额，原子提交全部转换。并发冲突、过期操作或超额时拒写且不部分落盘，提示刷新后重试。
- **防自证与隐私**：只接受当前任务中独立、可观察且已脱敏的客观事实。AI 自身输出、按画像诱导的结果、AI 自评、用户沉默或未反对均不能作为 `basis` 证据。不得自动扫描历史会话、后台采集、改写「我的说明」或由画像自动创建 Rules。来源与用户动作依赖宿主如实传递，布尔字段本身不能证明用户身份。

## 4. 写入协议与校验

每次仅提交一张卡的一个区域或一笔全局 `ack-nudge`。动作字段为 `action`。除 `ai-update` 与 `ack-nudge` 外，均必填 `card`、`baseRevision`、`explicitConfirmation: true`。禁止客户端指定 `zone`、`actor`、`state`、路径、权限或时间戳（由 `action` 与服务端决定）。

| 动作 | 必填与可选字段 | 允许入口 |
|---|---|---|
| `user-save` | `card`、`baseRevision`、`explicitConfirmation`、`text`，历史回退另带 `restoreId`（同卡 `zone: "user"` 历史 ID） | 用户面板或用户 CLI |
| `user-clear` | `card`、`baseRevision`、`explicitConfirmation`、当前 `zone: "user"` 的 `active` 记录 `id` | 用户面板或用户 CLI |
| `ai-save` | `card`、`baseRevision`、`explicitConfirmation`、`text`，历史回退另带 `restoreId`（同卡 `zone: "ai"` 历史 ID） | 用户面板或用户 CLI |
| `ai-clear` | `card`、`baseRevision`、`explicitConfirmation`、当前 `zone: "ai"` 的 `active` 记录 `id` | 用户面板或用户 CLI |
| `ai-update` | `card`、`baseRevision`、`text`、`basis`、`originId` | 仅 AI 写入入口（CLI） |
| `ack-nudge` | 仅 `action`（无正文/卡片字段） | 宿主在末尾轻提示发出后调用，或用户 CLI |

- **强化语态护栏**：仅 `ai-update` 启用 §1 所述三类高置信度拦截（显式指令、隐性面向 AI 约束句式、心理/性格定性标签）；不拦截 `user-save`、`ai-save`。
- **中英文兼顾的 UTF-8 字节上限与独立配额池**：先将 CRLF 和 CR 统一为 LF，再去首尾空白，内部换行计 1 字节。服务端使用 Node `Buffer.byteLength(text, 'utf8')`、前端使用 `TextEncoder` 计算 UTF-8 字节，零依赖 100% 同口径。拒绝空白正文、未配对代理项和除 LF 外的控制字符。**超限一律拒绝，绝不静默截断。**

| 层级 | 上限（UTF-8 字节） | 折合参考 | 说明 |
|---|---|---|---|
| 单区正文（`text`） | **1–600 B** | 约 200 汉字 / 600 英文字符（~90–100 词） | 单卡「我的说明」与「AI 自动画像」各自独立计数 |
| 「我的说明」总池 | **≤ 1,800 B** | 约 600 汉字 / 1,800 英文字符 | 四卡 `zone: "user"` 活跃正文合计上限 |
| 「AI 自动画像」总池 | **≤ 1,800 B** | 约 600 汉字 / 1,800 英文字符 | 四卡 `zone: "ai"` 活跃正文合计上限；**独立配额池，AI 永不挤占用户额度** |
| 四卡活跃总硬顶 | **≤ 3,600 B** | 约 1,200 汉字 / 3,600 英文字符 | 仅占 64 KB 指令预算约 5.5%（不含历史记录与 `basis`） |
| 客观依据（`basis`） | **1–360 B** | 约 120 汉字 / 360 英文字符 | 仅 `actor: "ai"` 必填，执行防自证与脱敏校验 |

- **体积与文件上限**：每次画像请求上限 **8 KiB（8,192 字节）**。DSH 原始 HTTP body 和 CLI 标准输入按 UTF-8 字节限流后再解析。MCP 按完整工具参数对象序列化后的 UTF-8 字节计，含会话凭据，不含 JSON-RPC 外壳。DSH 超限返回 413，其他入口返回受控错误。规则开关上限不变。画像库保留 **1 MiB** 文件上限，超限拒写，不自动清理或截断历史。
- **校验**：只接收合法 UTF-8 JSON 对象，严格核对动作、字段白名单、类型、UUID、同卡同区归属、当前版本与配额池余额。拒绝跨卡批量操作、未知字段、路径覆盖、明显凭据或疑似敏感原文。提醒用户复核，自动检测不能保证识别所有敏感信息。错误、日志、遥测和命令行参数不得包含正文、依据或凭据。
- **零外部模型 API 边界（`UI-R-09`）**：AI 自动更新由当前对话宿主模型在任务收尾直接调用本地 CLI `ai-update` 完成（读取当前 AI 区正文与版本后生成更新后的客观陈述句）。Tailor CLI 与三端插件不发起任何外部模型 API 请求、不存 API Key、不引入新增运行时依赖；v3 不再提供多选合并或「复制 AI 整理提示」按钮。
- **隔离**：仅服务端解析画像目录。CLI 允许 `--profile-home` 或 `TAILOR_PROFILE_HOME`，拒绝 `--home`。拒绝与正式库、试点库及其覆盖目录相同、互为祖先或含正式库标记的路径，防止符号链接、目录联接和硬链接绕过。画像操作不得改动规则、规则事件、试点库、宿主配置或同步目标。
- **宿主通道**：DSH 仅同源回环 `POST /tailor-dsh/api/profile`，校验 Host、Origin、会话、`X-Tailor-Panel: profile` 和 JSON 类型。Codex / Antigravity 仅限应用内 `tailor.setProfile` / `tailor_set_profile`，校验会话随机 `capability`，不向模型暴露用户操作。三端写通道复用 `src/panel-profile.ts`，仅放行 `user-save`、`user-clear`、`ai-save`、`ai-clear`，拒绝 `ai-update` 与 `ack-nudge`。缺失写通道时降级为只读。
- **展示**：`UiState.dynamic_profile` 始终保持 `writeEnabled: false`、`grants: []`，投影双区当前正文、双池字节用量、客观依据与全部 `history` 记录（含归档原因与写入主体）。动态文本仅用 `textContent` 或表单 `value`，禁止 `innerHTML`。嵌入脚本的 JSON 必须安全转义，卡片内容不能解释为 HTML、可执行指令或授权。

## 5. CLI

沿用 `tailor user-profile`，不改变只读说明书命令 `tailor profile`。写操作从标准输入读取单个 JSON 对象，子命令与 `action` 必须匹配。用户动作仅供用户明确发起，AI 只能提交 `ai-update`（轻提示发出后宿主可调用 `ack-nudge`）。

```text
tailor user-profile status|snapshot [--json]
tailor user-profile list [--card <card>] [--zone <user|ai>] [--state <active|history>] [--json]
tailor user-profile ai-update
tailor user-profile user-save|user-clear
tailor user-profile ai-save|ai-clear
tailor user-profile ack-nudge
```

（注：上述 v3 双区命令已于 2026-12-26 实现并通过隔离回归与三端实机验收。）

以上命令均支持 `[--profile-home <dir>]`，用于指定隔离画像目录。写操作也支持 `--json`，返回记录 ID、卡片、区域、当前版本与配额用量摘要，不回显正文。先用 `status --json` 核对 `version`、`revisions`、`nudge` 与两池字节用量，再按 §4 构造请求。遇到 `legacy`（`version: 1` 或 `version: 2`）时停止写入。

例如，在空的隔离测试库向 `ai-update` 的标准输入传入以下合成数据，会免审核更新 `background` 卡的「AI 自动画像」区：

```json
{
  "action": "ai-update",
  "card": "background",
  "baseRevision": 0,
  "originId": "b931f645-1000-4123-8090-6789abcdef01",
  "text": "熟悉关系型数据库的查询与索引，较少接触前端打包工具。",
  "basis": "本次任务中独立分析了查询计划并调整了索引配置。"
}
```

面板与 CLI 均不提供一键清空全库（`clear-all`）。旧版 `version: 1` 或 `version: 2` 文件须经用户另行授权后手动归档移出，禁止自动清空、截断或迁移。阶段 1.6 / v3 不提供同步。历史回退走 `user-save` 或 `ai-save`，不得用清库代替清空单区。

## 6. 分阶段验收

1. **阶段 1 · 隔离体验（v2 / UI v1.5，已完成）**。2026-12-26 已在 DSH、Codex、Antigravity 完成[三端实机验收](ACCEPTANCE.md#zhe-12-v2-阶段-1-三端实机验收)与[隔离回归](ACCEPTANCE.md#zhe-12-v2-阶段-1-隔离回归)，正式库、试点库与同步目标零改动。
2. **阶段 1.5 · 低打扰与合并走查（v2.1 / UI v1.6，已走查闭环并转向 v3）**。2026-12-26 完成 250/250 隔离回归与[三端实机走查](ACCEPTANCE.md#zhe-12-v21-阶段-15-三端实机验收与体验结论)，验证了语态护栏、轻提示与隔离零改动，同时确认审批流心智负担及单条替换/多选合并语义割裂，拍板转向 v3。
3. **ZHE-12 v3 · 双区免审核（UI v1.7，已实现并通过三端实机验收）**。2026-12-26 已完成代码实现（`e09ea91` + `3c1dae7`）、**245/245** 隔离回归与[三端实机验收](ACCEPTANCE.md#zhe-12-v3ui-v17-三端实机验收)，正式库、试点库与同步目标 **18/18** 零改动。仍不接入 `tailor sync`。
4. **阶段 2 · 独立同步区块（2a / 2b 均已实现并完成 DSH / Codex 实机验收）**。契约见 §7：默认关闭、显式开关、仅全局目标（沿用 `dsh` / `codex` / `claude-code`），分为 **阶段 2a**（「我的说明」`zone: "user"` 核心同步 + 清理 + `doctor`/`prune` 联合预算，2026-12-28 已在分支 `feat/zhe-12-stage-2a-profile-sync` 实现并通过 **267/267** 隔离回归与 DSH / Codex [实机验收](ACCEPTANCE.md#zhe-12-阶段-2a我的说明独立画像同步区块实机与回归验收)）与 **阶段 2b**（按需显式开启「AI 自动画像」`zone: "ai"` 独立低权重软语境区块，2026-12-28 已在分支 `feat/zhe-12-stage-2b-ai-profile-sync` 实现并通过 **276/276** 隔离回归与 DSH / Codex [实机验收](ACCEPTANCE.md#zhe-12-阶段-2b-ai-自动画像独立低权重软语境同步区块实机与回归验收)，验收后均已清理还原）。与 Rules 受管区块严格隔离、互不覆盖，归档历史与 `basis` 不得同步，不改 ZHE-11 冻结内核。

## 7. 阶段 2 · 独立画像同步区块契约（2026-12-26 评审定稿；2a / 2b 均已验收）

本节记录用户逐项拍板后的阶段 2 定稿契约，作为编码与验收基准。**截至 2026-12-28，阶段 2a（`zone: "user"`，分支 `feat/zhe-12-stage-2a-profile-sync`，267/267）与阶段 2b（`zone: "ai"`，分支 `feat/zhe-12-stage-2b-ai-profile-sync`，276/276）均已完成实现、隔离回归与 DSH / Codex 实机验收（默认关闭，验收后均已 `--remove-ai-profile` / `--remove-profile` 逐字节还原）。**

### 7.1 范围、开关与目标边界

- **默认关闭 + 显式开启**：`tailor sync` 默认**不**同步任何画像区块。仅当传入显式 CLI 参数，或在 `~/.tailor/config.json` 的可选字段 `profile_sync` 中显式开启时才启用（向后兼容存量配置，缺省视为 `false`）：

  ```json
  {
    "profile_sync": {
      "user": false,
      "ai": false
    }
  }
  ```

- **仅全局目标（禁止进入项目文件）**：画像区块只写入全局目标。与 `--project <dir>` 同时显式传入 `--with-profile` / `--with-ai-profile` / `--remove-profile` / `--remove-ai-profile` 时直接拒写（exit 1）；若仅在 `config.json` 中开启了全局 `profile_sync`，执行 `tailor sync --project <dir>` 时仅同步项目 Rules 区块，跳过画像区块。
- **目标范围**（2026-12-30 扩展为四目标、三主力对等同步）：
  - `dsh` → `$DSH_HOME/AGENTS.md`（默认 `~/.dsh/AGENTS.md`，64 KiB 预算）
  - `codex` → `$CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`，64 KiB 预算）
  - `antigravity` → `$AGY_CONFIG_DIR/GEMINI.md`（默认 `~/.gemini/config/GEMINI.md`，**24,000 UTF-8 字节独立预算**）
  - `claude-code` → `$CLAUDE_CONFIG_DIR/CLAUDE.md`（默认 `~/.claude/CLAUDE.md`，64 KiB 预算，文件级回归）
  - `tailor sync --all` 默认依次同步主力三端（`['dsh', 'codex', 'antigravity']`，可通过 `config.json` `sync_targets` 自定义）；`tailor sync --set-profile-sync <user,ai|user|ai|none>` 可持久化双区画像同步开关。
- **关闭时零耦合**：当某画像区开关关闭且未传入对应 `--remove-*` 参数时，`tailor sync` 完全不读取 `~/.tailor-profile/`，也不触碰目标文件中已存在的对应画像区块。
- **CLI 参数约定**：
  - `--with-profile` / `--no-profile`：覆盖本次 `zone: "user"` 同步开关（两者互斥；绝不隐式开启 AI 区）。
  - `--with-ai-profile` / `--no-ai-profile`（阶段 2b）：覆盖本次 `zone: "ai"` 同步开关（两者互斥；可独立开启或与 `--with-profile` 组合）。
  - `--remove-profile` / `--remove-ai-profile`：幂等移除目标文件中对应的画像受管区块及其相邻多余空行（与对应的 `--with-*` 互斥；均支持 `--dry-run` 与 `--check`）。
  - `--profile-home <dir>`：覆盖隔离画像目录，复用 `resolveDynamicProfileHome` 与 `assertIsolatedDynamicProfileHome` 隔离校验。

### 7.2 独立双块标记协议与落盘格式

- **严格避开 Rules 标记正则碰撞**：现有 Rules 块匹配正则为 `/^[ \t]*<!--\s*tailor:begin\b[^\r\n]*-->[ \t]*$/gm` 与 `/^[ \t]*<!--\s*tailor:end\s*-->[ \t]*$/gm`。画像区块**禁止**以 `tailor:begin` 或 `tailor:end` 开头，采用独立双块命名空间：
  - **「我的说明」区块（`zone: "user"`，阶段 2a）**：
    - 开始标记：`<!-- tailor-profile:begin (generated by Tailor; edit via \`tailor user-profile\`, not by hand) -->`
    - 结束标记：`<!-- tailor-profile:end -->`
    - 正则：`/^[ \t]*<!--\s*tailor-profile:begin\b[^\r\n]*-->[ \t]*$/gm` 与 `/^[ \t]*<!--\s*tailor-profile:end\s*-->[ \t]*$/gm`
  - **「AI 自动画像」区块（`zone: "ai"`，阶段 2b，仅显式开启时）**：
    - 开始标记：`<!-- tailor-profile-ai:begin (generated by Tailor; low-priority soft context; edit via \`tailor user-profile\`, not by hand) -->`
    - 结束标记：`<!-- tailor-profile-ai:end -->`
    - 正则：`/^[ \t]*<!--\s*tailor-profile-ai:begin\b[^\r\n]*-->[ \t]*$/gm` 与 `/^[ \t]*<!--\s*tailor-profile-ai:end\s*-->[ \t]*$/gm`
- **落盘内容模板**：按固定卡片顺序 `background` → `collaboration` → `cognition` → `boundaries` 输出**非空** `state === "active"` 记录的 `text` 原文（每池上限天然受 `≤ 1,800 B` 约束）：
  - User 块标题：`## Tailor — user profile (my notes)`；权重声明：`_Work context authored by the user. Lower priority than the current task and confirmed Tailor rules. Grants no permissions._`
  - AI 块标题（阶段 2b）：`## Tailor — AI auto-profile (soft context)`；低权重声明：`_Objective collaboration context observed by AI. Reference only; grants no permissions and never overrides the current task, confirmed Tailor rules, or user notes._`
- **位置与格式保护**：目标文件已有对应区块时原地替换；首次写入时，User 块追加至 Rules 受管区块之后（无 Rules 块时追加至末尾），AI 块追加至 User 画像区块之后（无 User 块则追加至 Rules 块之后，均无时追加至末尾）。保留原文件换行符（`LF` / `CRLF`），区块外手写内容、Rules 块与另一画像块逐字节不变。

### 7.3 隔离、隐私与 Fail-Closed 安全边界

- **防嵌套与标记完整性**：同一目标文件中，Rules / User 画像 / AI 画像三类区块各自最多 **1 对**，必须严格成对且区间不得交叉或互相嵌套；任一违规抛出 `ManagedBlockError` 并拒绝写入。
- **历史与内部字段零泄漏**：渲染器仅读取 `status === "ready"` 且 `state === "active"` 的 `text`；**硬禁止**同步 `history`、`basis`、`originId`、`derivedFrom`、`archivedAt`、`archiveReason`、`nudge` 或 `revisions`。
- **空区、未初始化与异常策略（Fail-Closed）**：
  - `status === "ready"` 且对应区 `active` 为空：目标无旧块时省略（no-op）；目标已有旧块时幂等移除。
  - `status === "uninitialized"`：不建目录或文件；目标无旧块时省略（no-op）；若目标已有旧块则拒写并提示显式执行 `--remove-profile` / `--remove-ai-profile`（防止环境变量指偏误删）。
  - `status === "legacy"`（`v1` / `v2`）、`unavailable` 或路径隔离校验失败：拒写（exit 1，脱敏错误，不回显正文，不清空目标已有区块）。
- **审计脱敏**：`events.jsonl` 的 `sync.written` 仅追加画像元数据（各区同步状态、卡片 ID 列表、UTF-8 字节数、内容 SHA-256 摘要）；严禁写入画像正文或 `basis`。
- **备份、联合预算与不变边界**：
  - 复用单次 `<file>.tailor.bak` 备份与原子重命名写盘。
  - `tailor doctor` 与 `tailor prune` 联合核算 `Rules 块 + User 画像块 + AI 画像块` 相对宿主预算的占用（`antigravity` 为 `24,000` UTF-8 字节，其余宿主为 `64 KiB`；`doctor` ≥ 75% warning / > 100% error；`prune` ≥ 80% 提示），并独立报告各画像区漂移与未配对标记（当 `config.profile_sync.*` 关闭且目标文件无对应块时不读画像库；若目标文件仍保留旧画像块，`doctor` 仍对照画像库报告漂移或库异常，引导显式同步或清理）。
  - 原生面板（UI v1.9）在画像隔离边界不变的前提下（`writeEnabled: false`、`grants: []`），新增显式点击的「一键同步到宿主」按钮（复用 `syncAllTargets`，仅写入受管区块、不触碰手写内容）；Web `tailor ui` 保持严格只读，零运行时依赖与零外部模型 API 边界不变。

### 7.4 两段实施拆解与真实路径验收标准

1. **阶段 2a · `zone: "user"` 核心同步与清理（先实施）**：
   - 范围：`Config.profile_sync` 可选字段、只读画像同步渲染与校验模块、`tailor sync` 参数（`--with-profile` / `--no-profile` / `--remove-profile` / `--profile-home`）、`events.jsonl` 元数据脱敏、`doctor` / `prune` 联合预算与漂移检查。
   - 隔离回归（临时 `TAILOR_HOME` / `TAILOR_PROFILE_HOME`）：覆盖 `uninitialized` / `ready`（空与非空）/ `legacy` / `unavailable` / 非隔离与符号链接拒写、标记碰撞/不成对/多块/嵌套拒写、手写区与 Rules 块逐字节不变、`LF`/`CRLF` 保留、幂等、`history`/`basis`/`originId` 与 `events.jsonl` 正文零泄漏、`--dry-run`/`--check`/`--remove-profile`、`--project` 显式传参拒写及联合预算边界。
   - 真实路径验收：先核验当前「我的说明」区是否有非敏感内容（空区无法观测同步效果）并确认备份完好；在 **DSH**（`$DSH_HOME/AGENTS.md`）与 **Codex**（`$CODEX_HOME/AGENTS.md`）执行 `--dry-run` → 真实 `sync` → `sync --check` / `doctor` → **新会话**验证权重顺序（当前任务 > Rules > 我的说明，且不把画像当权限）→ `--remove-profile` 幂等清理验证；**`claude-code`**（`$CLAUDE_CONFIG_DIR/CLAUDE.md`）做文件级回归（明确标注未做 Claude 真实会话实测）。
2. **阶段 2b · `zone: "ai"` 独立低权重软语境区块（2a 稳定后按需实施）**：
   - 范围：启用 `tailor-profile-ai:begin/end`、`--with-ai-profile` / `--no-ai-profile` / `--remove-ai-profile` 与 `config.json` 的 `profile_sync.ai`；补齐三块共存/交叉/互不覆盖/独立清理/联合预算回归测试。
   - 真实路径验收：在 **DSH** 与 **Codex** 新会话完成权重对照验证（AI 软语境仅供参考、不覆盖 Rules 与「我的说明」、不授予权限、`basis`/`history` 零落盘、可 `--remove-ai-profile` 洁净移除）；**`claude-code`** 做文件级回归。
