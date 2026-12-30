# ZHE-12 v3 AI 自动画像提取、合并与冲突替换协议

宿主模型在主任务收尾时用于更新 `~/.tailor-profile/` 中「AI 自动画像」（`zone: "ai"`）的本地协议。设计思想参考常见四态记忆更新与防串味约束（独立编写，零外部 API、零运行时依赖、不扫描历史会话、不自动同步）。契约权威见 [docs/DYNAMIC_PROFILE.md](../../docs/DYNAMIC_PROFILE.md)。

## 1. 不变边界

- **隔离目录**：仅操作 `~/.tailor-profile/`（或显式 `--profile-home` / `TAILOR_PROFILE_HOME`）。严禁传入 `--home`，严禁读取或改动 `~/.tailor/`、`~/.tailor-pilot/`、宿主配置或 `tailor sync` 目标。
- **双区锁界**：AI 仅通过 `tailor user-profile ai-update` 写入 `zone: "ai"`（单卡单段客观陈述句）。永不调用 `user-save` / `user-clear` / `ai-save` / `ai-clear`，永不覆盖、改写或回采「我的说明」（`zone: "user"`）。
- **权重与定位**：画像描述工作背景与可观察协作特征，不授予权限。权重固定：`当前任务明确要求 > 正式行为规则 > 我的说明 > AI 自动画像`。
- **诚实溯源**：被问及来源时，如实说明来自 `~/.tailor-profile/` 的 AI 自动画像（用户可随时在面板查看、编辑、清空或回退）；严禁虚构来源。
- **红线排除**：仅限 4 张工作协作卡（`background` / `collaboration` / `cognition` / `boundaries`）。禁止私人生活信息（饮食、健康、家庭、娱乐、住址、人际）、情绪/性格/人格标签（MBTI、九型人格、完美主义、控制欲、焦虑等）、密钥凭据、敏感原话、从助手推荐/复述中提取。

## 2. 触发时机与跳过条件

- **触发时机**：主任务答复已完整生成或即将收尾交付时，宿主静默评估 1 轮（不阻断主任务、不弹窗确认）。
- **单事件去重**：同一原始观测事件只分配 1 个匿名 UUIDv4 `originId`（CLI 按 `card:originId` 去重；跨宿主副本、转述或重试不得更换 `originId` 重复计证）。
- **直接跳过（判 `NONE`，不调用写 CLI）**：
  - 纯寒暄、确认、机械性指令或一次性任务特例；
  - 行为指令（要求 AI 必须/禁止/先做什么）——分流至 [SKILL.md](SKILL.md) 的 Rules 流程，禁止换皮写入 `boundaries` 或 `cognition`；
  - 本轮无用户**新的、可独立观察且跨任务可复用**的工作协作事实；
  - 涉及凭据、敏感原话、私人生活或心理/性格描述。

## 3. 写前状态读取（成对只读）

Windows PowerShell 若拦截脚本执行，改用 `tailor.cmd`。先成对读取元数据与当前活跃 AI 正文（`status --json` 不含 `text`）：

```text
tailor user-profile status --json
tailor user-profile list --zone ai --state active --json
```

闸门检查：
1. `status === "legacy"`（`v1` / `v2`）或 `status === "unavailable"`：**立即中止**，不写入、不自动迁移、不清空。
2. `status === "uninitialized"`：视为空库（各卡 `revisions[card].ai = 0`、`aiPoolBytes = 0`）；仅在确有高置信客观事实时才发起首次 `ai-update`，不为空探测创建目录。
3. 记录各卡 `revisions[card].ai`、`budget.aiPoolBytes`（上限 `1,800 B`）、`budget.zoneMaxBytes`（上限 `600 B`）、`nudge.updatesSinceAck`（阈值 `3`）。
4. 现有 `zone: "ai"` 活跃 `text` **仅用于去重、合并与冲突判定**，不得把旧记录中未被本轮提及的细节拼入本轮 `basis` 或补全成虚假新事实。

## 4. 证据白名单与四卡归属

- **唯一合法证据源**：用户在本轮任务中主动呈现的、可独立观察的工作协作事实。
- **排除源（零提取）**：AI 自身输出/建议/总结/复述、System Prompt 与已加载 Rules（`AGENTS.md` / `CLAUDE.md` / `<user_rules>`）、用户沉默/未反对/未回应/未打断、旧画像正文或历史快照、无信息量元动作（如「要求缩短第二段」）。
- **卡片归属（单事实仅落最贴切一卡，不跨卡复制）**：
  - `background`：熟悉/不熟悉的领域、技术栈、工具链、日常运行环境。
  - `collaboration`：拆解复杂任务的方式、自主空间分配、对齐时机、验证习惯（写用户怎么做，不写 AI 必须怎么做）。
  - `cognition`：帮助理解的信息视角、推导顺序与信息密度特征。
  - `boundaries`：工作中客观在意的风险面与雷区（不写行为禁令）。
- **语言与精度**：保留用户原始语言、脚本与中英混合风格；原样保留工具名、框架名、版本号与专有名词，不翻译、不泛化。

## 5. 四态判定规则与防抖动（`ADD / UPDATE / DELETE / NONE`）

策略原则：**宁可不写（`NONE`），绝不硬凑。**

| 判定态 | 触发条件 | CLI 映射与效果 |
|---|---|---|
| `NONE`（默认） | 语义等价（同义改写、语序微调、语气强弱变化如「熟悉→较熟悉」）、无实质新信息量、来源在黑名单、一次性特例，或压缩后将丢失关键准确度 | 不调用 CLI；`revisions` 与 `updatesSinceAck` 不变 |
| `ADD` | 卡片为空，或包含该卡尚未覆盖的新独立维度事实 | 融合去重为单段客观陈述句后调 `ai-update` |
| `UPDATE` | 新事实信息量明显更完整具体；工具链/协作习惯发生真实切换（保留新旧过渡关系）；或新事实直接推翻旧子句并给出替代事实 | 用更新后的单段陈述句调 `ai-update`（保留未受影响子句，淘汰失效子句；旧版进 `history / ai-updated`） |
| `DELETE` | 用户明确否定旧记录且无新事实替代 | **多句卡（删后非空）**：剔除失效子句并调 `ai-update`。<br>**单句卡（删后为空）**：记为 `PENDING_USER_CLEAR`，不调用 `ai-update` / `ai-clear`，严禁写 `"暂无"` / `"None"` 占位；仅在答复末尾单行提醒用户可在面板清空或改写 |

## 6. 字节预算（600 B / 1,800 B）与信息量优先压缩

按 UTF-8 字节计数（CRLF/CR 归一为 LF 后计 1 B；严禁静默截断）：
- 单区 `text`：**`1–600 B`**（建议留余量控制在 `≤ 540 B`）；
- AI 总池（替换本卡后 = `当前 aiPoolBytes - 本卡旧 active 字节 + 新 text 字节`）：**`≤ 1,800 B`**（独立于用户池 `1,800 B`）；
- 客观依据 `basis`：**`1–360 B`**；单次 stdin JSON：**`≤ 8,192 B`**。

超限压缩顺序：
1. 淘汰已被推翻或过时的旧子句；
2. 合并重复主语、垫词与重叠修饰语，保持单段客观陈述句；
3. 按「高频工具链与当前协作习惯 > 长期领域熟悉度 > 偶发边缘经验」淘汰低信号信息，优先保留专有名词、限定词与过渡方向；
4. 若仍超限或继续压缩会损失关键准确度，或 AI 总池超 `1,800 B`（严禁为写本卡而删改无关卡片）：判 **`NONE`** 跳过写入。

## 7. `basis` 与陈述句写入前自检清单

调用 `ai-update` 前逐项确认：
1. **客观陈述句**：`text` 主语落在用户背景/习惯/视角/关注点上，无显式指令（必须/务必/严禁/不得/always/never/must/do not）、无隐性面向 AI 约束（请先/回复前/应当/AI 应/should/please）、无人格/情绪/心理定性标签。
2. **独立客观依据**：`basis` 仅描述本轮可观察用户行为，不含 AI 输出/建议/复述、用户沉默/未反对/无异议、已加载 Rules 或旧画像内容。
3. **脱敏无原话**：`text` 与 `basis` 均不含密钥/令牌/密码/凭据 URL，不含 `原话：` / `逐字引用：` / `verbatim:` 等敏感原话标签，不含私人生活细节。
4. **防抖动与字段白名单**：非同义改写；JSON 仅含 `action`、`card`、`baseRevision`、`originId`、`basis`、`text` 六个字段（禁止 `zone`/`actor`/`state` 等多余字段）。
5. **编码与字节预检**：无除 LF 外的控制字符或未配对代理项；`text ∈ [1, 600] B`、`basis ∈ [1, 360] B`、替换后 AI 总池 `≤ 1,800 B`、请求总长 `≤ 8,192 B`。
6. **避免误踩本地正则**：核查 `basis` 中是否误用会被 `SELF_EVIDENCE` 拦截的字面词（如 `silence` 参数、「模型输出」），在不失真前提下改用等价技术表述（如「静音检测参数」、「推理响应结构」）。

## 8. 提交、错误处理与周期轻提示

通过 stdin 传入单个 UTF-8 JSON 对象并关闭 stdin（严禁把正文放入命令行参数）：

```json
{
  "action": "ai-update",
  "card": "background",
  "baseRevision": 0,
  "originId": "00000000-0000-4000-8000-000000000001",
  "text": "熟悉关系型数据库查询计划与索引调优，较少接触前端打包工具。",
  "basis": "本次任务中独立分析查询计划并说明前端打包经验较少。"
}
```

```text
tailor user-profile ai-update --json
```

错误处理（Fail-Closed，绝不打断主任务）：
- 并发版本冲突（`Refresh`）：重新执行 §3 两条只读命令，最多重试 **1 次**；仍冲突则放弃。
- `Duplicate profile observation.`：视为幂等已完成，不更换 `originId` 重试。
- 护栏/自证/字节/配额/`legacy`/隔离报错：本轮直接放弃写入，不在回复中回显正文、依据或敏感片段。

周期末尾轻提示：
- 当返回 `shouldNudge: true`（或 `status.nudge.shouldNudge === true`，即跨卡累计 `updatesSinceAck >= 3`）且本会话尚未提示过时，在**主任务答复末尾**附**唯一一行**非阻塞、无弹窗轻提示（例如：`提示：AI 自动画像近期已更新 3 次，空闲时可在「个人 AI 说明书」查看、编辑、清空或回退。`）。
- 发出后立即通过 stdin 调用 `tailor user-profile ack-nudge --json`（载荷 `{"action":"ack-nudge"}`）。用户忽略或沉默绝不追问，也不视为确认。

## 9. 正反例速查（全部为合成示例）

| 场景 | 旧 AI 正文 | 本轮观测 | 判定 | 说明 |
|---|---|---|---|---|
| `background` / `ADD` | （空） | 独立分析 SQLite 执行计划，说明较少接触前端打包 | `ADD` | 写入具体领域与工具名，不泛化为「熟悉数据库」 |
| `collaboration` / `ADD` | （空） | Split a refactor into 3 independently verifiable steps | `ADD` | `"Breaks cross-module refactors into small, independently verifiable steps."` |
| `cognition` / `NONE` | 「偏好先看结论与关键证据，再展开推导。」 | 再次请求「直接给结论和证据」 | `NONE` | 语义等价、无新增信息量，零写入防抖动 |
| `background` / `UPDATE` | 「使用 macOS 与 bash 环境。」 | 说明主力已迁至 Windows PowerShell 5.1，偶用 WSL2 | `UPDATE` | 保留过渡关系与版本号 |
| `boundaries` / 部分删除 | 「维护 Go 服务；对生产权限与依赖升级变更敏感。」 | 表示已停用 Go，改用 TypeScript | `UPDATE` | 剔除 Go 子句，补充 TypeScript，保留关注点 |
| `background` / 单句删除 | 「日常使用 Jenkins 维护 CI。」 | 表示早已停用 Jenkins，未提新工具 | `PENDING_USER_CLEAR` | 零写入、不写占位，仅末尾单行提示 |
| 防串味 | 「常用编辑器为 Neovim。」 | 仅说「刚跑测试很顺」 | `NONE` | 严禁补全为「用 Neovim 跑测试很顺」 |
| 混合术语保真 | （空） | 中文讨论中直接使用 `MCP stdio`、`Playwright` | `ADD` | 保留英文术语原样，不强译 |
| 规则/人格/回声 | （空） | 「部署前必须先问我」/「我是 INTJ」/ AI 推荐 Vitest 且用户未表态 | `NONE` | 指令分流 Rules；人格与 AI 推荐一律拒收 |
