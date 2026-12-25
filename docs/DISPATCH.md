# ZHE-6 / T-28 多宿主边界清单与实测方法

本文档记录 ZHE-6 / T-28 的只读可行性核验结论、多宿主边界方案与真实宿主能力实测方法，衔接 [调度预览契约](PLAN.md#126-智能调度的本地预览m9t-27独立于只读面板) 与 [T-27](../src/schedule.ts) / [模拟投递层](../src/dispatch.ts)。

## 1. 状态与前提

- **当前状态**：已完成只读可行性核验与 **阶段 1 零额度只读摸底（DSH / Antigravity / Gemini CLI，2026-12-25）**，实测证据表与初步准入定档见 §6。未修改 `src/`、`test/` 或任何插件代码，未执行阶段 2 真实会话/模型调用、真实投递或宿主配置变更，也未触发面板写入。
- **已知宿主硬前提**：
  1. DSH、Codex、Gemini（含 Antigravity）的推理档位称呼与支持范围各不相同（且随具体模型变化），不能假定所有宿主共用同一套 `low / medium / high / xhigh` 线缆枚举。
  2. DSH 已自带「自调节推理档位」功能，不得在 DSH 上重复造轮子或与其原生自调节冲突。
- **当前排期与阻塞**：**Codex 当前无模型额度**，Codex 阶段 1 与阶段 2 摸底均暂存未触碰，待额度恢复并单独授权后再推进。DSH 与 Antigravity 的阶段 2（真实交互/小任务隔离实测）须按单宿主另行授权后执行。
- **既有基线约束**：现有 [调度预览](../src/schedule.ts) 仍把四档枚举、UUID 会话标识及 `--child` 提示词片段按单宿主假设写死，[模拟适配层](../src/dispatch.ts) 仅维护进程内 `Map` 去重；未完成解耦与单宿主实测前，不接通真实投递。

## 2. 档位与宿主适配边界

Tailor 后续需将档位控制拆为三层，不再把内部四档直接透传为宿主协议参数：

1. **抽象意图层**：`auto`（由启发式得出 `low | medium | high | xhigh` 与理由）或显式意图 `manual(<tier>)` / `host-auto`。
2. **宿主策略层**：声明档位主权——`host-auto`（宿主主导，DSH 默认）、`explicit-if-supported`（支持则显式传参）、`unsupported-per-turn`（不支持逐轮传参，仅预览）。
3. **映射结果层**：输出 `{ policy, mappedValue | null, status: 'delegated' | 'mapped' | 'unchanged' | 'unsupported', notice }`。

| 宿主 | 原生档位称呼与支持范围 | Tailor 默认策略 | 显式覆写与映射边界 | 无法精确匹配时的保守处理 |
| --- | --- | --- | --- | --- |
| **DSH** | 自带「自调节推理档位」；0.3.0-rc.2 文档显示核心抽象为适配器自有 `ReasoningEffortId`（`dsh-llm-deepseek` 为 `off \| low \| high \| max`，默认 `high`，非法值报 `UNSUPPORTED_REASONING_EFFORT`；`dsh-llm-pi-ai` 的 Gemini 路由为 `minimal \| low \| medium \| high \| xhigh`）；`agent.model.select()` 省略 `reasoningEffort` 即表示 Auto（交由适配器默认） | **`host-auto`（默认完全让渡）**：不传档位字段，不向正文塞 `reasoning_effort=...` | 仅在「用户显式覆写」**且**「确切 provider/model 元数据声明支持」且「经会话级 `agent.model.select()` 或 ACP `session/set_config_option` 传递」时可评估；**禁止调用 `ctx.sessionController.selectModel()` 做单次覆写**（该接口会在后台写回全局默认）；阶段 2 实测前仍按保守处理 | fail-closed 提示“DSH 由宿主原生自调节管理档位，当前不支持显式覆写”，供用户选择让渡或中止，不向正文硬塞档位指令 |
| **Codex**（CLI / `app-server`） | `none` / `minimal` / `low` / `medium` / `high` / `xhigh`（**随目标模型变化**，非法值报错） | 新建：`explicit-if-supported`（按目标模型能力集校验）；续接队列：`unchanged` | 仅在目标模型支持集合内映射 `low / medium / high / xhigh`；暂不自动推荐 `none / minimal` | 不兼容时不静默降档：自动推荐时提示并请用户改选兼容档，手动指定时直接拒绝并列出支持集合 |
| **Antigravity**（App / `agy` CLI） | UI 为 `Low / Medium / High / Extra`；标准位置 `agy 1.6.2` 暴露 `--effort (none\|low\|medium\|high\|xhigh\|max)`；实测 `agy models`（23 项）按模型分化：`gemini-4-neon` / `gemini-helium` / `gemini-4-hydrogen` 支持四档（`low/medium/high/xhigh`），`gemini-4-carbon` / `claude-opus-5-5` / `claude-sonnet-5-5` 仅支持三档（无 `xhigh`），`orchestrator` 系列无平面档位后缀；`ConversationService.CreateConversation` 仅接受 `model`，无独立 `effort` 字段 | `agy` CLI 路线为 `explicit-if-supported`；`ConversationService` 路线无独立 `effort` 字段 | 仅在所选模型白名单支持目标档位时传递；UI 说明将 `xhigh` 标注为对应 `Extra / XHigh` | 遇到 `Carbon + xhigh`、`Orchestrator` 或无 `effort` 接口时直接拒绝并提示，**绝不静默降档或切换模型系列**（不兼容组合在 `agy` CLI 中的 fail-closed 报错待阶段 2 验证） |
| **Gemini CLI**（非 Antigravity） | Gemini 3+ 使用 `thinkingLevel`，Gemini 2.5 使用 `thinkingBudget`（两者互斥，混用报错）；传统上依赖 `settings.json` 配置而非统一逐轮 flag | **`unsupported-per-turn`**（仅预览） | **禁止**为单次投递修改宿主 `settings.json` | 明确提示“无逐轮档位参数且 Tailor 不修改宿主配置”，维持预览或交由用户手动配置 |

**子任务（`--child`）保守边界**：

- 在 DSH 自调节模式或无独立子代理档位语义的宿主下，不得硬拼 `fork_turns=none, reasoning_effort=...` 覆盖宿主行为。
- 在所有宿主下，子任务段保持 advisory-only，不可作为“子代理已启动”的回执依据，且其档位提示同样受宿主/模型兼容性校验约束。

## 3. 宿主能力与投递可靠性边界

### 3.1 前置可用性检查（准入硬规则）

每次真实投递前必须先确认客户端在线、凭据完整、目标会话已加载且处于空闲状态。任一项失败或字段缺失/超时，一律直接返回 `rejected-precheck`，不创建在途操作；**禁止**自动拉起桌面客户端、抢占写锁或自动改投其他会话。

| 维度 | DSH | Codex（Desktop / `app-server`） | Antigravity（App / `ConversationService` / `agy`） | Gemini CLI |
| --- | --- | --- | --- | --- |
| **客户端与服务现状** | `0.3.0-rc.2` 安装包文档核实：进程内 Cordis 除 `webServer` 外还公开 `ctx.agents`、`ctx.sessionController`、`ctx.sessions`、`ctx.llm`、`ctx.schedule` 等服务；另提供独立 `dsh --profile acp` 与 `headless`（默认禁用 GUI 凭据库）；`dsh-plugin/` 当前仅注入 `webServer` | 独立 `app-server` 可握手；**独立 `app-server` 内存会话表 ≠ Codex Desktop 桌面会话表** | `ConversationService` 依赖运行环境注入的 `ANTIGRAVITY_LS_ADDRESS` 与 CSRF 凭据（缺 CSRF 实测返 401）；`antigravity-plugin/mcp_config.json` 与源码未注入/引用该凭据且 `global` 视图无 `message` 能力；标准位置 `agy 1.6.2` 的 `agy server status` 实测 `inactive`，证实共享 CLI server 独立于 App LS | 无常驻后台会话守护进程（一次性 CLI 进程） |
| **加载与空闲检查** | `Agent.status` 公开二值 `'idle' \| 'running'`（无独立 `cancelling` 第三态，且 `running` 覆盖整个驱动排空周期而非单轮）；`ctx.agents.get(id)` 仅查驻留会话；`sessionController.list` 只读缓存头不激活冷会话；写方法会隐式恢复冷会话（需阶段 2 实测验证） | `app-server` 有 `thread/loaded/list`、`thread/read`、`thread/resume`；但对桌面端占用线程 `resume` 有并发/写锁风险 | `GetConversation` 实测返回 `state.runState`（已验证 `RUN_STATE_RUNNING`，文档定义含 `RUN_STATE_IDLE` / `CANCELLING`），不存在会话实测返 404 `not_found` | 不适用 |
| **新建 / 续接** | 进程内 `sessionController.create` / `prompt` 与 `agent.followup` 支持新建与入队，但仅返回收件箱入队 `MessageId`（属 L3 级回执，不保证完成）；外部 `headless`/`acp` 与桌面端写锁隔离（`session/writer-held`）；均待阶段 2 隔离实测 | 独立 `app-server` 可评估新建；接管桌面既有会话高风险/未验证 | `CreateConversation` 与 `agy --print` 可评估新建；**`ConversationService` 无向已有会话追加消息/入队的 RPC**；`agy --resume` 与 App 并发关系未验证，不纳入首批续接 | 不纳入首批真实投递目标 |

### 3.2 `operationId` 与回执三级关联

1. **L1 原生请求关联**：宿主 API 原生接收并原样回传客户端 `operationId` / `clientRequestId`（当前各宿主均未证实完全支持）。
2. **L2 远端句柄绑定**：响应同步返回唯一 `threadId` + `turnId`（或等效会话/轮次句柄）后，持久化绑定 `(operationId ↔ host, remoteThreadId, remoteTurnId)`，后续仅接受匹配该绑定的终态事件。
3. **L3 纯入队停在 `queued`**：若宿主只确认入队而不返回可追踪的轮次/消息 ID，状态停在 `queued` 并标明“已入队，无法自动核验执行结果”，不得伪报为 `started` 或 `completed`。
- **禁止推测关联**：不得凭会话回到空闲、时间相近或任意新轮次推断某次 `operationId` 已执行。

### 3.3 跨重启持久化去重

- 在 `TAILOR_HOME` 下使用**独立于规则库与 `events.jsonl` 的本地持久化去重日志**（如独立 journal 或单操作原子文件，零运行时依赖），避免污染 `report` / `prune` / `sync` 口径。
- **先落盘后发包（WAL 语义）**：
  1. 发送前按 `operationId` 加锁校验：已存在且 `planHash` 相同 → 返回既有记录（不重发）；`planHash` 不同 → 报错拒绝。
  2. 先落盘 `status: 'intent'`（含 `operationId`、`planHash`、`host`、`target`、`effortMapping`、`createdAt`），再调用宿主 API。
  3. 明确拒绝记 `failed`；有效受理记 `queued` 或 `started` 与远端句柄；超时、断流、畸形响应或重启后发现遗留 `intent`，一律升格为 `unknown`。
- 凡处于 `intent` / `queued` / `started` / `unknown` 的记录，跨重启永远阻止自动重发与切换路由。

### 3.4 `unknown` 未知结果的人工核对四步闭环

1. **锁定操作**：标记 `status: 'unknown'`、`retryable: false`，拒绝自动重试或同 ID 重发。
2. **输出可定位证据包**：展示 `operationId`、时间戳、目标宿主、目录或会话 ID、已知远端句柄、发送阶段（`thread` / `turn` / `queue`）与脱敏任务摘要。
3. **只读核对（不自动结案）**：若存在已知远端句柄且宿主支持只读查询（如 `GetConversation` / `thread/read`），允许用户触发只读反查展示当前远端状态，但不凭“空闲”自动标记完成；无句柄时指引用户在宿主界面核对最近会话。
4. **人工显式结案**：由用户显式标记为 `executed`（已执行，归档）、`not-executed`（未执行，归档；**如需重发必须生成全新 `operationId` 并重新预览确认**）或 `abandoned`（放弃追踪）。

## 4. 入口与权限边界

### 4.1 保留现有面板权限与入口

| 现有表面 | 当前权限边界 | T-28 硬边界 |
| --- | --- | --- |
| Web 面板（`tailor ui`） | 纯只读 | 保持纯只读，不新增写路由或投递入口 |
| Claude Code 面板（`claude-plugin/`） | 纯只读 | 保持纯只读，不扩展写能力 |
| DSH 侧栏（`dsh-plugin/`） | 只读状态 + 已确认规则启停（`POST /tailor-dsh/api/rule`、`X-Tailor-Panel: rule`） | 保留侧栏入口与规则开关；规则启停权限不得延伸至任务投递 |
| Codex 面板（`codex-plugin/` + `tailor mcp`） | **`settings` 入口**（禁止注册 `global`）+ 规则启停（`tailor.setRule`、`switchCapability`） | 保留 `settings` 入口与规则开关；`switchCapability` 严禁复用于任务投递 |
| Antigravity 面板（`antigravity-plugin/`） | 全页入口 + 规则启停（`tailor_set_rule`、`switchCapability`） | 保留全页入口与规则开关；不得静默向 `mcp_config.json` 注入投递凭据 |

### 4.2 分阶段入口与最小授权

- **阶段 1（推荐优先）**：保留 `tailor schedule` 为零写入纯预览；未来若获准真实投递，先走**独立的显式 CLI 预览 + 交互确认入口**（显式指定目标宿主与确认动作），不改动现有仪表盘权限。
- **阶段 2（可选面板入口）**：须先按 [UI 需求基线](UI_REQUIREMENTS.md)（UI-R-12）更新需求基线并单独立项，使用**独立于规则开关的能力通道**（独立路由/工具与绑定 `(operationId, planHash, host, mappedEffort)` 的单次确认令牌）。
- **最小授权清单**：单次确认仅授权「1 个宿主 × 1 个目标 × 1 个固定 `planHash` × 明确展示的档位策略/映射结果」的 1 次提交；编辑任意字段必须作废旧确认并重新预览。投递授权与规则写入、`tailor sync`、宿主配置修改、插件安装严格隔离。

## 5. 真实宿主能力实测方法

### 5.1 安全与三隔离底线

- **逐宿主、逐阶段单独授权**：读取工作区外宿主安装目录/文档、或发起任何真实会话/模型调用前，均须取得一次性最小授权。
- **三隔离**：使用全新临时工作目录（如 `%TEMP%\tailor-probe-<host>`）；不读写真实 `~/.tailor`、日常会话与宿主配置（`~/.dsh`、`~/.codex`、`~/.gemini`）；阶段 2 若调用模型，仅用单句最小提示（如“只回复 OK”），加测试标签并在完成后清理或归档。

### 5.2 统一 6 项探针（P1–P6）

每个宿主逐项记录「命令/调用 → 原始现象 → 判定（`支持` / `不支持` / `阻塞`）」：

- **P1 档位与覆写**：实际支持的档位枚举、是否随模型变化、非法档位是否明确报错（fail-closed）；DSH 额外核验与原生自调节是否冲突。
- **P2 在线/离线探活**：客户端关闭、服务未起或凭据缺失时，能否确定失败而不误发或静默拉起客户端。
- **P3 会话加载与空闲判定**：能否明确区分不存在、未加载、空闲、执行中、取消中。
- **P4 新建会话与首轮回执**：能否稳定取得唯一会话 ID、轮次 ID（若有）及终态事件。
- **P5 续接已有会话与并发安全**：能否安全排队、不抢占桌面 UI 写锁、不改变主档位。
- **P6 异常反查与跨进程关联**：模拟断连/超时后，新进程能否只读反查原句柄，验证是否存在可靠 `operationId` 或 `(threadId, turnId)` 关联依据。

### 5.3 执行顺序与分宿主步骤（已纳入 Codex 当前无额度）

1. **当前可先做的零额度只读核验（阶段 1，均需逐项单独授权）**：
   - **DSH 阶段 1**：只读核查本地 DSH 安装文档与插件服务声明（确认是否存在除 `webServer` 外的会话创建、队列、空闲查询及显式档位覆写 API，并核清与原生自调节的关系）；若无公开服务，立即止损定性为 `preview-only`。
   - **Antigravity 阶段 1**：只读执行 `agy --help`（标准位置 `LOCALAPPDATA/agy/bin/agy.exe`）核验 `--effort`、非交互输出与会话 ID 回执；核验 MCP 子进程是否无 `ConversationService` 凭据；只读确认 `ListConversations` / `GetConversation` 返回结构与 `runState` 枚举。
   - **Codex 阶段 1（零额度只读）**：仅在确认不触发模型调用前提下，用隔离 `codex app-server` 完成握手，核对本机版本支持的 JSON-RPC 方法清单、各模型 `reasoning_effort` 支持集合，以及与 Codex Desktop 进程的隔离关系。
   - **Gemini CLI 快速分流**：仅检查本机是否安装及 `gemini --help` 参数，确认无逐轮档位 flag 与常驻会话服务后维持 `preview-only`。
2. **待条件满足并单独授权后的阶段 2（真实交互/单次小任务）**：
   - **Codex 阶段 2（暂缓：当前无额度）**：待额度恢复并单独授权后，在空临时目录执行非法档位拒绝（P1）、最小提示 `thread/start + turn/start`（P4）、Desktop 可见性与并发安全核对（P3/P5）、断连后 `thread/read` 只读反查（P6）。
   - **DSH 阶段 2（前置依赖 DSH 阶段 1 确认存在官方公开服务）**：在隔离 profile 空白会话对照测试“默认不传档位（原生自调节接管）”与（若支持）显式覆写，并完成 P2–P6。
   - **Antigravity 阶段 2（需单独授权）**：通过 `CreateConversation` 创建带 `tags: ["tailor-probe"]` 的隔离会话，验证空提示 `RUN_STATE_IDLE` 与最小提示状态迁移，并测 `agy` 不兼容组合（如 `Carbon + xhigh`）是否报错（续接已确认无 RPC）。

### 5.4 验收记录口径

每完成一个宿主实测，产出一份脱敏证据表（可经确认后归档至 [验收记录](ACCEPTANCE.md)），包含：

1. **环境基线**：宿主名称、确切版本、实测日期、隔离目录说明。
2. **P1–P6 实测矩阵**：逐项记录原始现象与结论。
3. **准入定档**：`可进入适配开发（新建+续接）` / `仅可评估新建（不支持续接）` / `维持 preview-only（注明阻塞原因）`。

模拟测试（`test/schedule.test.mjs`）仅作回归证据，不得替代真实宿主验收。

## 6. 阶段 1 零额度只读摸底证据表与初步定档（2026-12-25）

### 基线与隔离说明

- **实测日期**：`2026-12-25`。全程零模型调用、零真实投递、未读写真实 `~/.dsh` 与 `~/.gemini/settings.json`、未修改任何宿主文件或仓库代码、未触碰 Codex。
- **环境基线**：
  - **DSH**：Windows 安装包 `DeepSeek Harness`（`%LOCALAPPDATA%\Programs\DeepSeek Harness`），`runtime.json` 与 `dsh.cmd --version` 均为 `0.3.0-rc.2`；只读核查 CLI `--help` 与安装包内 `@deepseek-ai/*` 公开包清单及文档。
  - **Antigravity**：Windows App `2.43.1`（`Antigravity.exe` `2.43.1` / `ANTIGRAVITY_LS_VERSION=hub-2.43.1`）与标准位置 `%LOCALAPPDATA%\agy\bin\agy.exe` `1.6.2`（不在 `PATH`）；只读核查 `agy` 帮助与 `models`/`server status`、`antigravity-plugin/` 清单与源码、内置官方规范，以及只读 `ListConversations` / `GetConversation` 元数据结构与错误码（未输出任何真实标题/正文/会话 ID）。
  - **Gemini CLI**：Windows `PATH` 与 `%APPDATA%\npm` 均未检出 `gemini` 可执行文件。
  - **Codex**：本阶段暂存未触碰。

### 初步准入定档汇总

| 宿主 | 阶段 1 版本基线 | 初步定档 | 关键依据与边界摘要 |
| --- | --- | --- | --- |
| **DSH** | Desktop / CLI `0.3.0-rc.2` | **可评估阶段 2（受限）** | 存在官方进程内 Cordis 会话服务（`ctx.agents` / `ctx.sessionController`）与独立 `acp`；默认严守 `host-auto`（省略 `reasoningEffort`），禁止用 `sessionController.selectModel` 覆写以免改写全局默认；桌面进程内 `prompt`/`followup` 属 L3 入队回执，需隔离 profile 做阶段 2 实测。 |
| **Antigravity** | App `2.43.1` / LS `hub-2.43.1` / `agy 1.6.2` | **仅可评估新建（可进入阶段 2，不支持续接）** | `ConversationService` 实测支持 401/404 与 `runState` 只读检查，但无续接 RPC 与独立 `effort`；`agy 1.6.2` 支持 `--effort` 与 `--output-format json/stream-json`，共享 CLI server 独立于 App LS；MCP `global` 插件无投递凭据与 `message` 能力。 |
| **Gemini CLI** | 本机未安装 | **维持 `preview-only`** | `PATH` 与 `%APPDATA%\npm` 均未检出 `gemini`；结合禁止修改 `~/.gemini/settings.json` 与无常驻会话服务约束，不纳入首批真实投递。 |
| **Codex** | 暂存（未触碰） | **暂缓** | 当前无模型额度，阶段 1 与阶段 2 均暂存，待额度恢复后单独授权再测。 |

### 6.1 DSH（`0.3.0-rc.2`）P1–P6 证据矩阵

| 探针 | 只读核查方式 | 原始只读现象（脱敏） | 阶段 1 判定 |
| --- | --- | --- | --- |
| **P1 档位与覆写** | 查 `dsh-llm`、`dsh-llm-deepseek`、`dsh-llm-pi-ai`、`dsh-agent`、`dsh-api-session-controller`、`dsh-acp`、`dsh-headless` 文档与 `dsh headless --help` | 核心以不透明 `ReasoningEffortId` 抽象档位；`dsh-llm-deepseek` 声明 `off \| low \| high \| max`（默认 `high`，非法值网络前报 `UNSUPPORTED_REASONING_EFFORT`），`dsh-llm-pi-ai` Gemini 路由接受 `minimal \| low \| medium \| high \| xhigh`；`agent.model.select()` 省略 `reasoningEffort` 表示 Auto 且不改部署默认，但 `sessionController.selectModel()` 会在后台保存全局默认；`dsh headless` 无档位参数 | 支持（文档确认，需阶段 2 实测验证；默认严守 `host-auto`，禁用 `selectModel` 做单次覆写） |
| **P2 在线/离线探活** | 查 `dsh-base` / `dsh-web-app` Cordis 依赖、`dsh-llm-deepseek-account` 与 `dsh-headless` 文档 | 进程内插件经 Cordis `inject` 感知服务是否存在；DeepSeek 账号未登录报 `ACCOUNT_SIGN_IN_REQUIRED` 且目录为空；`dsh --profile headless` 默认禁用 GUI 凭据库；`dsh --profile acp` 为独立 stdio 进程 | 支持（进程内服务/账号态可判；离线与未登录行为待阶段 2 实测） |
| **P3 会话加载与空闲判定** | 查 `subsystems/core.md`、`subsystems/session.md`、`dsh-api-session-controller`、`dsh-tool-session-control` 文档 | `Agent.status` 为二值 `'idle' \| 'running'`（无独立 `cancelling` 态，且 `running` 跨越整个驱动排空周期）；`ctx.agents.get(id)` 仅返回驻留实例；`sessionController.list` 只读缓存头不激活冷会话；冷会话被写接口调用时自动恢复，不存在/写锁占用报 `session/not-found` / `session/writer-held`，归档/子代理会话在跨会话工具路径报 `SESSION_MESSAGE_ARCHIVED` / `SESSION_MESSAGE_SUBAGENT_OWNED` | 部分支持（可判驻留与 `idle`/`running`，无独立取消态；只读探活须避开会隐式激活冷会话的写方法；待阶段 2 实测） |
| **P4 新建会话与首轮回执** | 查 `dsh-api-session-controller`、`dsh-agent`、`dsh-acp` 文档 | `sessionController.create` 返回新 `sessionId`；`sessionController.prompt` 与 `agent.followup()` 仅确认写入收件箱并返回 `MessageId`，明确不返回轮次句柄也不等待执行完成，`whenIdle()` 观察整个 Agent 静默；`dsh --profile acp` 提供 `session/new` + 串行 `session/prompt` + `session/update` 直到完成，但与桌面 GUI 隔离 | 部分支持（进程内属 L3 入队回执；ACP 可评估新建但与桌面端隔离；待阶段 2 实测） |
| **P5 续接已有会话与并发安全** | 查 `dsh-agent`、`dsh-api-session-controller`、`dsh/docs/user/session-control.md` | 进程内 `prompt` / `followup` / `steer` 与 `updateQueue` 支持入队与改队；`session_send_message` 默认禁用、无速率/跳数限制且取消后可能报 `ABORTED` 却未撤回已入队消息，官方文档明确禁止未知态自动重发；外部 `headless --session-id` / `acp session/resume` 与桌面端共享持久化目录存在 `session/writer-held` 写锁冲突 | 部分支持但高风险（进程内仅 L3 入队且受取消后未知态约束；外部进程续接桌面会话受写锁冲突阻塞；待阶段 2 隔离实测） |
| **P6 异常反查与跨进程关联** | 查 `dsh-api-session-controller`、`dsh-agent` 文档 | `prompt` 首次提交入队支持按请求身份去重防并发重入，持久事件日志记录 `MessageId` 对应的 `inserted` / `claimed` / `discarded` 事实，可通过 `sessionController.events` / `follow` 只读反查；但 `MessageId` 不绑定最终助手产出或轮次终态，`initiator` 归属仅进程内有效 | 部分支持（具备持久事件流与 `MessageId` 反查基础，但仍须人工核对最终执行结果；待阶段 2 实测） |

### 6.2 Antigravity（App `2.43.1` / LS `hub-2.43.1` / `agy 1.6.2`）P1–P6 证据矩阵

| 探针 | 只读核查方式 | 原始只读现象（脱敏） | 阶段 1 判定 |
| --- | --- | --- | --- |
| **P1 档位与覆写** | 执行 `agy --help`、`agy models`；核对内置 `conversations` 规范 | `agy 1.6.2` 提供 `--effort (none\|low\|medium\|high\|xhigh\|max)` 与 `--model`；`agy models` 返回 23 项，按模型分化为四档（`gemini-4-neon` / `gemini-helium` / `gemini-4-hydrogen`）、三档无 `xhigh`（`gemini-4-carbon` / `claude-opus-5-5` / `claude-sonnet-5-5`）及无平面档位后缀（`gemini-pro-orchestrator*`）；`ConversationService/CreateConversation` 仅接受 `model`（别名或 ID），无独立 `effort` 字段 | 部分支持（CLI 有 `--effort` 与精确模型目录，`ConversationService` 无独立 `effort`；不兼容组合 fail-closed 行为待阶段 2 实测） |
| **P2 在线/离线探活** | 核查 `antigravity-plugin/mcp_config.json`、`server.mjs`、`src/mcp.ts` 及内置 MCP/插件规范；实测无 CSRF 请求 `ListConversations` 与 `agy server status` | `mcp_config.json` 未声明凭据 `env`，源码未引用 `ANTIGRAVITY_LS_ADDRESS`/`ANTIGRAVITY_CSRF_TOKEN`；官方规范表明凭据仅注入给 agent shell，且 MCP `global` 视图无 `message`/`updateModelContext` 能力；无 CSRF token 调用 `ListConversations` 实测返回 HTTP `401`（`unauthenticated: missing CSRF token`）；`agy server status` 在 App 运行时仍返回 `Status: inactive`，且 `agy` 提供 `--server`（无运行中共享服务则失败） | 支持（鉴权缺失返回确定性 401，CLI 共享服务与 App LS 独立且可探活，MCP 插件默认无投递凭据） |
| **P3 会话加载与空闲判定** | 只读调用 `ListConversations`（`pageSize: 1`）、`GetConversation`（当前会话与不存在 UUID）；查 `agy conversations list --help` | `ListConversations` 返 HTTP `200`（键 `conversations` / `nextPageToken`）；`GetConversation` 返 HTTP `200`，结构含 `id`、`metadata`、`annotations`、`state.{summary, runState, updateTime}`，实测 `state.runState` 为 `RUN_STATE_RUNNING`（文档含 `RUN_STATE_IDLE` / `RUN_STATE_CANCELLING`）；不存在 UUID 返 HTTP `404`（`not_found`）；`agy conversations list` 仅列磁盘占用不含实时运行态 | 支持（`ConversationService` 可精确区分 404 与三态 `runState`；`agy` CLI 侧不提供实时单会话 `runState`） |
| **P4 新建会话与首轮回执** | 查 `conversations` 规范与 `agy --help` / `agy help acp` | `CreateConversation` 文档返回 `conversation.id`（本阶段未调用）；`agy --print` 支持 `--output-format text\|json\|stream-json`、`--input-format`、`--print-timeout`，并含 `agy acp` stdio 服务；具体返回结构与 `conversationId` 回执未触发模型实测 | 可评估阶段 2（两条新建路径均存在，具体 ID 与终态回执待阶段 2 最小提示实测） |
| **P5 续接已有会话与并发安全** | 查 `conversations` 规范方法列表与 `agy --help` | `ConversationService` 仅暴露 `Create`/`List`/`Get`/`Update`/`DeleteConversation`，**无向已有会话追加消息或入队的 RPC**；`agy --conversation`/`--resume`/`--continue` 走 CLI 共享 server 或 `--no-server` 嵌入式 LS，与运行中 App 会话并发/写锁隔离关系未验证 | 不支持（`ConversationService` 无续接 RPC；CLI 续接与 App 并发关系高风险未验证，不纳入首批续接） |
| **P6 异常反查与跨进程关联** | 核对 `ConversationService` 请求/响应结构与 `agy --help` | `ConversationService` 无 `clientRequestId`/`operationId` 字段，但 `CreateConversation` 支持 `tags`（可由 `ListConversations` 按标签过滤），且 `GetConversation(id)` 可跨进程只读反查 `runState` 与 `updateTime`（无独立 `turnId`，不可凭回到 `IDLE` 自动断言完成）；`agy` CLI 无原生 `operationId` 参数 | 部分支持（`ConversationService` 具备 `id` + `tags` + 只读反查基础，无 `turnId` / 原生 `operationId`；异常恢复待阶段 2 实测） |

### 6.3 Gemini CLI 快速分流（P1–P6）

- **实测现象**：Windows `PATH` 与 `%APPDATA%\npm` 均未检出 `gemini` 可执行文件（未读写 `~/.gemini/settings.json`）。
- **判定**：P1–P6 均无法在当前环境实测且不满足常驻会话/不改配置前提，直接分流定档为 **`维持 preview-only`**。
