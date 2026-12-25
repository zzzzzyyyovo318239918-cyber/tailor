# ZHE-6 / T-28 多宿主边界清单与实测方法

本文档记录 ZHE-6 / T-28 的只读可行性核验结论、多宿主边界方案与真实宿主能力实测方法，衔接 [调度预览契约](PLAN.md#126-智能调度的本地预览m9t-27独立于只读面板) 与 [T-27](../src/schedule.ts) / [模拟投递层](../src/dispatch.ts)。

## 1. 状态与前提

- **当前状态**：仅完成只读核验与文档归档。未修改 `src/`、`test/` 或任何插件代码，未执行真实宿主探查、真实投递或宿主配置变更，也未触发面板写入。
- **已知宿主硬前提**：
  1. DSH、Codex、Gemini（含 Antigravity）的推理档位称呼与支持范围各不相同（且随具体模型变化），不能假定所有宿主共用同一套 `low / medium / high / xhigh` 线缆枚举。
  2. DSH 已自带「自调节推理档位」功能，不得在 DSH 上重复造轮子或与其原生自调节冲突。
- **当前排期与阻塞**：**Codex 当前无模型额度**，Codex 需消耗额度的实测（阶段 2）暂缓至额度恢复后执行。各宿主零额度的只读探查（阶段 1）不受额度限制，但仍需按单宿主逐项授权后执行。
- **既有基线约束**：现有 [调度预览](../src/schedule.ts) 仍把四档枚举、UUID 会话标识及 `--child` 提示词片段按单宿主假设写死，[模拟适配层](../src/dispatch.ts) 仅维护进程内 `Map` 去重；未完成解耦与单宿主实测前，不接通真实投递。

## 2. 档位与宿主适配边界

Tailor 后续需将档位控制拆为三层，不再把内部四档直接透传为宿主协议参数：

1. **抽象意图层**：`auto`（由启发式得出 `low | medium | high | xhigh` 与理由）或显式意图 `manual(<tier>)` / `host-auto`。
2. **宿主策略层**：声明档位主权——`host-auto`（宿主主导，DSH 默认）、`explicit-if-supported`（支持则显式传参）、`unsupported-per-turn`（不支持逐轮传参，仅预览）。
3. **映射结果层**：输出 `{ policy, mappedValue | null, status: 'delegated' | 'mapped' | 'unchanged' | 'unsupported', notice }`。

| 宿主 | 原生档位称呼与支持范围 | Tailor 默认策略 | 显式覆写与映射边界 | 无法精确匹配时的保守处理 |
| --- | --- | --- | --- | --- |
| **DSH** | 自带「自调节推理档位」（内部枚举与覆写 API **未验证**） | **`host-auto`（默认完全让渡）**：不传档位字段，不向正文塞 `reasoning_effort=...` | 仅在「用户显式覆写」**且**「官方 API 明确支持不冲突覆写」同时成立时传递；未验证前一律视为不支持覆写 | fail-closed 提示“DSH 由宿主原生自调节管理档位，当前不支持显式覆写”，供用户选择让渡或中止，不向正文硬塞档位指令 |
| **Codex**（CLI / `app-server`） | `none` / `minimal` / `low` / `medium` / `high` / `xhigh`（**随目标模型变化**，非法值报错） | 新建：`explicit-if-supported`（按目标模型能力集校验）；续接队列：`unchanged` | 仅在目标模型支持集合内映射 `low / medium / high / xhigh`；暂不自动推荐 `none / minimal` | 不兼容时不静默降档：自动推荐时提示并请用户改选兼容档，手动指定时直接拒绝并列出支持集合 |
| **Antigravity**（App / `agy` CLI） | UI 为 `Low / Medium / High / Extra`，CLI 为 `low / medium / high / xhigh`；**按模型分化**：`Gemini 4 Carbon` 仅支持 `Low / Medium / High`（无 `XHigh`），`Neon / Hydrogen / Helium` 支持四档，`Orchestrator` 无单一平面档位开关；`ConversationService.CreateConversation` 仅接受 `model` 别名/ID，无独立 `effort` 字段 | `agy` CLI 路线为 `explicit-if-supported`；`ConversationService` 路线无独立 `effort` 字段 | 仅在所选模型白名单支持目标档位时传递；UI 说明将 `xhigh` 标注为对应 `Extra / XHigh` | 遇到 `Carbon + xhigh`、`Orchestrator` 或无 `effort` 接口时直接拒绝并提示，**绝不静默降档或切换模型系列** |
| **Gemini CLI**（非 Antigravity） | Gemini 3+ 使用 `thinkingLevel`，Gemini 2.5 使用 `thinkingBudget`（两者互斥，混用报错）；传统上依赖 `settings.json` 配置而非统一逐轮 flag | **`unsupported-per-turn`**（仅预览） | **禁止**为单次投递修改宿主 `settings.json` | 明确提示“无逐轮档位参数且 Tailor 不修改宿主配置”，维持预览或交由用户手动配置 |

**子任务（`--child`）保守边界**：

- 在 DSH 自调节模式或无独立子代理档位语义的宿主下，不得硬拼 `fork_turns=none, reasoning_effort=...` 覆盖宿主行为。
- 在所有宿主下，子任务段保持 advisory-only，不可作为“子代理已启动”的回执依据，且其档位提示同样受宿主/模型兼容性校验约束。

## 3. 宿主能力与投递可靠性边界

### 3.1 前置可用性检查（准入硬规则）

每次真实投递前必须先确认客户端在线、凭据完整、目标会话已加载且处于空闲状态。任一项失败或字段缺失/超时，一律直接返回 `rejected-precheck`，不创建在途操作；**禁止**自动拉起桌面客户端、抢占写锁或自动改投其他会话。

| 维度 | DSH | Codex（Desktop / `app-server`） | Antigravity（App / `ConversationService` / `agy`） | Gemini CLI |
| --- | --- | --- | --- | --- |
| **客户端与服务现状** | `dsh-plugin/` 当前仅注入 `webServer`，无已验证的会话/队列服务 | 独立 `app-server` 可握手；**独立 `app-server` 内存会话表 ≠ Codex Desktop 桌面会话表** | `ConversationService` 依赖运行环境注入的 `ANTIGRAVITY_LS_ADDRESS` 与 CSRF 凭据，外部 MCP 插件默认无访问凭据 | 无常驻后台会话守护进程（一次性 CLI 进程） |
| **加载与空闲检查** | **未验证** | `app-server` 有 `thread/loaded/list`、`thread/read`、`thread/resume`；但对桌面端占用线程 `resume` 有并发/写锁风险 | `GetConversation` 返回 `state.runState`（`RUN_STATE_IDLE` / `RUNNING` / `CANCELLING`） | 不适用 |
| **新建 / 续接** | **未验证** | 独立 `app-server` 可评估新建；接管桌面既有会话高风险/未验证 | `CreateConversation` 可新建（无独立 `effort`）；**无向已有会话追加消息/入队的 RPC** | 不纳入首批真实投递目标 |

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
