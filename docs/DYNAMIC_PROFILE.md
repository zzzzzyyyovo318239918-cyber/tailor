# ZHE-12 v2 动态用户画像契约

**阶段 1 · 已通过隔离回归，三端实机待验收。** [产品计划](PLAN.md#zhe-12)定义用途，[UI 需求 v1.5](UI_REQUIREMENTS.md)定义三端交互。本文约定存储、状态转换和输入边界。旧版 18 键下拉框退出验收，不把旧偏好自动改写为个人描述。

## 1. 画像与行为规则

Rules（`~/.tailor/`）记录 AI 必须做什么、禁止做什么。Profile（`~/.tailor-profile/`）描述用户的背景与可观察的协作特征。例如「熟悉接口设计，较少接触部署」可写入画像。「部署前必须征得同意」属于规则。画像不能授予权限、改变规则优先级或替代当前任务的明确要求。

四张卡均为全局、选填、纯文字。标题和说明随界面语言切换，正文保留用户书写或确认的原文。空卡不生成记录，不根据其他卡、规则或历史会话补全。

| 卡片 ID | 中文标题与说明 | English title and guidance |
|---|---|---|
| `background` | **技术与领域背景**。熟悉或不熟悉的领域、工具链和日常环境。 | **Technical and domain background**. Describe familiar and unfamiliar domains, tools and everyday environments. |
| `collaboration` | **复杂任务与协作方式**。如何拆解任务、分配自主空间、选择对齐时机。 | **Collaboration on complex tasks**. Describe how you break down work, delegate decisions and check in. |
| `cognition` | **沟通与理解特点**。哪些信息视角和密度有助于理解，避免重复刚性规则。 | **Communication and understanding**. Describe which perspectives and level of detail help you understand the work. Leave binding instructions to Rules. |
| `boundaries` | **关注重点与敏感点**。工作中在意的风险面与雷区，只写客观协作特征。 | **Priorities and sensitive areas**. Describe work risks and pitfalls that matter to you. Use observable facts and avoid personality labels. |

所有卡片及候选依据均禁止心理或性格定性、敏感原话、密钥、令牌和其他凭据。只写协作所需的最少信息。项目特例不得推定为全局特征。

## 2. 存储与版本

唯一画像数据文件为 `~/.tailor-profile/dynamic-profile.json`。以下为拟议的 v2 空库结构。只读访问不存在的目录时返回空视图，不建目录或文件。

```json
{
  "version": 2,
  "revisions": { "background": 0, "collaboration": 0, "cognition": 0, "boundaries": 0 },
  "entries": []
}
```

| 字段 | 约束 |
|---|---|
| `revisions[card]` | 各卡独立的非负安全整数。当前正文变更或撤回后加一，即使卡片再次为空也不归零。 |
| `id`、`card`、`text` | 每条记录有唯一 UUIDv4、上表中的一个卡片 ID、完整正文或候选全文。正文不原地改写。 |
| `state`、`sourceKind` | 初始组合仅允许 `confirmed / user-explicit` 或 `observing / ai-suggestion`。失效后保留原来源。 |
| `baseRevision`、`createdAt` | 创建时对应的卡片版本及服务端生成的 UTC ISO 8601 时间。写入时核对版本。 |
| `originId`、`basis` | AI 建议必填。前者是原始事件的匿名 UUIDv4，后者是简短客观依据。相同卡片和事件只收一次，跨宿主副本、转述与重试不得重复计证。 |
| `derivedFrom` | 采用或改写后采用时指向同卡候选 ID，回退时指向同卡已失效的用户版本 ID。直接手写可省略。 |
| `expiredAt`、`expireReason` | 仅 `expired` 必填，保留失效时间和原因。失效正文仅用于追溯，不进入当前画像。 |

每卡最多一个 `confirmed`，允许多条独立 `observing`。字段按来源和状态严格校验。遇到旧版 `version: 1`、未知版本、损坏文件、重复当前版本或不合法引用，提示不可写并保留原文件。禁止自动迁移、覆盖、删除或以空库替换，旧库处置另行确认。

## 3. 状态机与显式确认

| 操作 | 结果 | 原记录处理 |
|---|---|---|
| 用户手写或编辑后点「保存」 | 立即新建 `confirmed`，来源 `user-explicit` | 原当前版本转 `expired / superseded` |
| 用户撤回当前版本 | 当前卡为空，停止引用 | 原版本转 `expired / user-retracted`，不恢复更早的内容 |
| AI 提议 | 只创建 `observing`，含目标卡、建议全文和依据 | 当前版本不变，候选不参与画像应用 |
| 用户点「采用」或「改写后采用」 | 以所选建议全文或用户最终文案新建 `confirmed / user-explicit` | 候选转 `expired / accepted`，原当前版本转 `expired / superseded` |
| 用户点「驳回」 | 当前版本不变 | 仅所选候选转 `expired / rejected` |
| 用户从历史回退 | 将旧用户版本载入草稿，显式保存后生成新的 `confirmed` | 历史记录保持失效，当前版本按编辑处理 |

- 仅用户明确操作可变更当前版本。输入、失焦、刷新、取消或重复观察均不提交。撤回与驳回不等于删除历史。不得用空文本隐式撤回。
- 更新时在同一次受互斥保护的读改写中核对卡片、记录 ID、状态与版本，原子提交全部转换。当前版本变化后，同卡其余基于旧版本的候选一并转 `expired / stale`。并发冲突、过期操作或写入失败时不部分落盘，提示刷新后重新审核。
- 只接受当前任务中独立、可观察且已脱敏的事实。AI 自身输出、按画像诱导的结果、AI 自评、用户沉默或未反对均不能证明画像。不得自动扫描历史会话、后台采集、自动批准或由建议创建 Rules。来源与用户动作依赖宿主如实传递，布尔字段本身不能证明用户身份。

## 4. 写入协议与校验

每次仅提交一张卡或一条候选。动作字段为 `action`，共同必填 `card`、`baseRevision`。下表列出额外字段。除 `observe` 外均要求用户显式操作及 `explicitConfirmation: true`。禁止客户端指定状态、来源、路径、权限或时间戳。

| 动作 | 额外字段 | 允许入口 |
|---|---|---|
| `save` | `text`，从历史回退时另带 `restoreId` | 用户面板或用户 CLI |
| `retract` | 当前版本 `id` | 用户面板或用户 CLI |
| `observe` | `text`、`basis`、`originId` | 仅候选提交入口，AI 唯一可发起的动作 |
| `accept` | 候选 `id`，由服务端取候选原文 | 用户面板或用户 CLI |
| `rewrite-accept` | 候选 `id`、最终 `text` | 用户面板或用户 CLI |
| `reject` | 候选 `id` | 用户面板或用户 CLI |

- **长度**。正文和候选全文各限 1–400 个 Unicode 码点，依据限 1–120 个码点。先将 CRLF 和 CR 统一为 LF，再去首尾空白，内部换行计一字。拒绝空白正文、未配对代理项和除 LF 外的控制字符。超限拒绝，不静默截断。界面计数与服务端一致。
- **体积**。每次画像请求上限 **8 KiB（8192 字节）**。DSH 原始 HTTP body 和 CLI 标准输入按 UTF-8 字节限流后再解析。MCP 按完整工具参数对象序列化后的 UTF-8 字节计，含会话凭据，不含 JSON-RPC 外壳。DSH 超限返回 413，其他入口返回受控错误。规则开关上限不变。画像库保留 1 MiB 文件上限，超限拒写，不自动清理历史。
- **校验**。只接收合法 UTF-8 JSON 对象，严格核对动作、字段白名单、类型、UUID、同卡归属和当前状态。拒绝批量操作、未知字段、路径覆盖、明显凭据或疑似敏感原文。提醒用户复核，自动检测不能保证识别所有敏感信息。错误、日志、遥测和命令行参数不得包含正文、依据或凭据。
- **隔离**。仅服务端解析画像目录。CLI 允许 `--profile-home` 或 `TAILOR_PROFILE_HOME`，拒绝 `--home`。拒绝与正式库、试点库及其覆盖目录相同、互为祖先或含正式库标记的路径，防止符号链接、目录联接和硬链接绕过。画像操作不得改动规则、规则事件、试点库、宿主配置或同步目标。
- **宿主**。DSH 仅同源回环 `POST /tailor-dsh/api/profile`，校验 Host、Origin、会话、`X-Tailor-Panel: profile` 和 JSON 类型。Codex / Antigravity 仅限应用内 `tailor.setProfile` / `tailor_set_profile`，校验会话随机 `capability`，不向模型暴露用户操作。缺失写通道时降级为只读。
- **展示**。`UiState.dynamic_profile` 始终 `writeEnabled: false`、`grants: []`，分开展示当前正文和待审核建议，失效版本只供历史追溯。动态文本仅用 `textContent` 或表单 `value`，禁止 `innerHTML`。嵌入脚本的 JSON 必须安全转义，卡片内容不能解释为 HTML、可执行指令或授权。零新增运行时依赖，不调用外部模型 API。

## 5. CLI

沿用 `tailor user-profile`，不改变只读说明书命令 `tailor profile`。写操作从标准输入读取单个 JSON 对象，子命令与 `action` 必须匹配。用户动作仅供用户明确发起，AI 只能提交建议。

```text
tailor user-profile status|snapshot [--json]
tailor user-profile list [--card <card>] [--state <confirmed|observing|expired>] [--json]
tailor user-profile observe
tailor user-profile save|retract
tailor user-profile accept|rewrite-accept|reject
```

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

1. **隔离体验**。按 [UI 需求 §5.5](UI_REQUIREMENTS.md#55-只读安全与工程约束ui-r-09硬约束)分别验收 DSH、Codex、Antigravity 的「说明书」。覆盖手写、修改、刷新、撤回、回退、候选三种裁决、过期与并发冲突、输入边界和安全渲染。核对正式库、试点库和同步目标无变化，Web 与 Claude Code 只读。自动化使用合成数据及临时目录，实机结论逐端记录。
2. **独立同步区块**。阶段 1 三端体验验收通过后另行立项。仅考虑已确认的当前正文，与 Rules 受管区块彼此隔离、互不覆盖。阶段 1 不接入 `tailor sync`，不改 ZHE-11 冻结内核。
