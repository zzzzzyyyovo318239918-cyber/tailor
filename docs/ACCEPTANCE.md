# Tailor — 验收记录

## 瘦身清理 + 跨端成长闭环（UI v1.9）端到端与安全审查验收

2026-12-30，Windows、Node.js `v24.21.0`。分支 `feat/slim-and-growth-loop`（基于 `feat/zhe-11-four-way-routing` `9ced34c` 切出，Phase 0–5 全流程落地并保留完整 `backup/20261230-*` 标签与 `.backups/` bundle）。

| 验收项 | 证据及边界 |
|---|---|
| 静态检查与双目标构建 | `npm.cmd run typecheck`、`npm.cmd run build`（`tsconfig.json` + `tsconfig.antigravity.json`）、`node --check dsh-plugin/host.js`、`node --check dsh-plugin/client.js`、`git diff --check` 全部退出 `0`。 |
| 全量自动化回归（含 TDD 新增套件） | `npm.cmd test` **165/165** 全部通过（0 失败 / 0 跳过），覆盖 Phase 1 瘦身清理（`schedule`/`dispatch`、L1 `closeout` + L3 `trial-*`、L2 `learning-*`/`pilot`/`reflect`、`claude-plugin/`、旧 `tailor profile` 与 `UiState.profile` 均已移除）、Phase 2 跨主力三端对等同步（`test/tri-host-sync.test.mjs`：`SourceAgent` 5 值、`antigravity` `GEMINI.md` 24,000 B 预算、`sync --all`、`--set-profile-sync`）、Phase 3 面板受控网关与 UI（`test/panel-candidate-sync.test.mjs`：`panel-candidate`、`panel-sync`、`UiState.sync` 漂移、高复发机械护栏徽章、Web 405）及 Phase 4 `self-review` 候选与漏执行追踪（`test/self-review.test.mjs` + `test/skill.test.mjs`）。 |
| 真实子进程端到端链路（`test/e2e-growth-loop.test.mjs`） | 隔离临时目录实测真实进程：`node dist/cli.js` 执行 `init` / `sync --set-profile-sync user,ai` / `add` / `candidate --source-kind self-review` / `user-profile user-save & ai-update` / `correction --source self-review` → 真实 `node dist/cli.js mcp` stdio 子进程确认候选、开关规则并触发 `tailor.syncHosts` → 真实 DSH HTTP 路由确认第二条候选并触发 `POST /tailor-dsh/api/sync` → 校验 DSH / Codex / Antigravity 三份目标文件的 Rules + User Profile + AI Profile 三块精准落盘、手写区逐字节不变且 `.tailor.bak` 完好、`tailor doctor --json` 返回 `ok: true`（0 errors / 0 warnings）→ 真实 `node dist/cli.js ui --port 0` 子进程确认所有 `POST /api/*` 均返回 `405`（`Allow: GET`）；测试结束后临时目录已彻底清理。 |
| 独立只读子代理安全与 diff 审查 | 独立 `research` 子代理全量复查 `main..HEAD`：0 P0；发现 4 P1（DSH `updateRule` 强制会话鉴权与字节限流、`renderManagedBlock` 拦截保留标记注入、Codex `.mcp.json` 透传 `AGY_CONFIG_DIR`/`TAILOR_PROFILE_HOME`、`assertSafeSelfReviewSummary` 对齐凭据词表并校验候选正文）、6 P2（跨进程规则/候选锁、MCP 缺失 `_meta` 降级判断、规则卡 `self-review` 来源标签、DSH CSS token/报错文案、`prune`/UI 展示 24 KB 阈值与来源拆解、`installSkill` 断链检查）与 3 Nit，已全部修复并补齐回归测试后复跑 165/165 全绿；公开仓库零个人数据或本机路径泄露。 |
| 本机技能目录刷新 | 先备份旧 `~/.agents/skills/tailor/`（含已淘汰的 `PILOT.md` / `REFLECT.md`），再执行 `node dist/cli.js install-skill --force`，复核目标目录仅含 `SKILL.md` 与 `PROFILE.md` 且 **2/2 SHA-256 一致**。 |

**未验证边界**：未触碰真实 `~/.tailor`、`~/.tailor-profile` 或真实 DSH/Codex/Antigravity 全局指令文件；DSH / Codex / Antigravity 宿主 GUI 中对新按钮（候选确认/驳回、一键同步到宿主）与新徽章的人工视觉点击验收待用户在更新已装宿主插件副本后按需实测；未执行 `git push` 或发版。

## ZHE-11 二轮校准靶向复测（5/5 Antigravity 实机验收）

2026-12-26 实测（Antigravity 独立隔离目录 `~/.tailor-pilot-r2`，跨度约 `3.5 h`），2026-12-29 正式归档。本次复测基于首轮 8/8 发现的 3 项提取偏差校准（`413c861`，已同步至宿主技能目录），冻结内核 L1 / L2 / L3 与 `src/pilot.ts` 保持零改动，正式库零写入。

| 指标 | 实测结果 | 说明 |
|---|---|---|
| 任务样本 | `5/5`（`antigravity=5`、`dsh=0`、`codex=0`） | `development=2`、`review=1`、`research=1`、`delivery=1`、`other=0`；`withExplicitCorrection=2`、`selfReviewOnly=3` |
| 发现与评价 | 总计 `17` 条，已评 `13` 条 | `accurate=11`、`scene-only=1`、`inaccurate=1`（`normal-collaboration`）、`observe=0`、`unreviewed=4`（`blocked=2`、`abstain=2`） |
| 核心比率与门禁 | 准确率 `84.6%`（`11/13`）、部分认可率 `7.7%`（`1/13`）、有效认可率 `92.3%`（`12/13`）、误报率 `7.7%`（`1/13`） | `readiness=green`、`stopLossAlerts=[]`、`formalRulesTouched=0`；打扰度 `none=4` / `low=1` |
| 漏识别率 | `0.0%`（`0/12`） | `over-filtered=0`、`extract-missed=0`、`vocab-gap=0` |
| 缺口分布（12 个已确认痛点） | `execution-gap=5`（`41.7%`）、`profile=3`（`25.0%`：`communication=2`、`workflow=1`）、`rule=2`（`16.7%`）、`one-off=2`（`16.7%`）、`vocab-gap=0` | `decisions`：`repair-execution=5`、`preview=8`、`abstain=2`、`blocked=2` |
| 风险与影响分级 | `R0=3`、`R1=7`、`R2=7`、`R3=0`（`R0/R1=10/17`） | `effect`：`internal=3`、`reversible=7`、`experience=7`、`unknown=0` |

### 首轮 8/8 与二轮 5/5 校准对照（C1 / C2 / C3）

| 校准项 | 首轮 8/8（2026-12-25） | 二轮 5/5（2026-12-26） | 结论 |
|---|---|---|---|
| **C1**（`collaboration` 滥标 + `abstain`/`blocked` 透出） | `over-filtered=2`（`missRate=14.3%`），精准对应 2 条静默 `abstain` | `counter: ["collaboration"]=0`、`over-filtered=0`（`missRate=0.0%`），4 条完整记入 `unreviewed`（`2 blocked + 2 abstain`），透出文案由 `over-filtered=0` 间接佐证 | **通过** |
| **C2**（对照已加载规则检查 `rule`） | `execution-gap` 命中 `rule="missed"` 仅 `1/3`（`33.3%`） | `execution-gap` 命中 `rule="missed"` 升至 `4/5`（`80.0%`，4 条 `repair-execution`）；留 `1/5` 残余（`development` `correction/context` 标 `rule="none"`），另出现 `1` 例正常协作误标 `rule="missed"`（`delivery` `inaccurate/normal-collaboration`） | **明显改善，留 1 残余与 1 误标** |
| **C3**（工程 `effect` R0/R1 分级） | `R0/R1=0/15`（`R2=13`、`R3=2`） | `R0/R1=10/17`（`R0=3`、`R1=7`、`R2=7`、`R3=0`），`prerequisite` 4/4 与 `implementation` 5/5 共 `9/9` 均落 `R0/R1`（另 `context` 1 条落 `R1`），`effect="unknown"` 为 `0` | **通过** |

**受保护基线与脱敏核验**：复测期间正式规则目录、事件日志、首轮 `~/.tailor-pilot/` 及同步目标均零改动（`formalRulesTouched=0`）；纯封闭枚举存储，零聊天正文、零路径、零敏感原文。

**后续协议加固（2026-12-29，分支 `feat/zhe-11-four-way-routing`）**：针对 C2 残余与误标，在 [REFLECT.md](../skills/tailor/REFLECT.md) 落地强制两步规则预检（先内存列已加载规则 ID 与遵守状态，再映射 `fact.rule` 并禁止将正常协作误标为 `rule: "missed"`）、`execution-gap` 合成反例及「痛点四向分流判定表」；在 [PILOT.md](../skills/tailor/PILOT.md) 补充单行只读建议分流提示与 DSH 跨宿主复测操作卡；在 `src/prune.ts` 为 `high_recurrence` 建议补齐机械护栏（hook / lint / test）表述（JSON schema 不变）。

**未验证边界**：二轮仍为单宿主（`antigravity=5`、`dsh=0`），跨度约 `3.5 h`；纯封闭枚举不存聊天正文，预览透出文案仅由 `over-filtered=0` 间接佐证；`~/.agents/skills/tailor/` 已于 2026-12-29 通过 `tailor.cmd install-skill --force` 完成同步并核验 4/4 SHA-256 一致；**DSH 5/5 集中真实会话复测已于 2026-12-29 按用户决定跳过/后置**（保留 [PILOT.md](../skills/tailor/PILOT.md) 操作卡供日后按需抽查），框架 ③ 本阶段以 Antigravity 两轮 13/13（首轮 8/8 + 二轮 5/5）`green` 正式收口；DSH 跨宿主实机样本保持未验证边界，L1 / L2 / L3 保持冻结。

## ZHE-12 阶段 2b（「AI 自动画像」独立低权重软语境同步区块）实机与回归验收

2026-12-28，Windows、Node.js。分支 `feat/zhe-12-stage-2b-ai-profile-sync`（基于 `51e8820` 切出），实现提交 `e9ac49f`（`backup/20261228-215220`）。严格按 [画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿2a--2b-均已验收) 落地 **阶段 2b（`zone: "ai"`「AI 自动画像」独立低权重软语境区块）**，保持阶段 2a（`zone: "user"`）契约完整解耦，未新增 `antigravity` 同步目标、未改面板写权限或 ZHE-11 冻结内核、零新运行时依赖。

| 验收项 | 证据及边界 |
|---|---|
| 隔离回归与独立审查 | 按 TDD（先 RED 8/8 失败再 GREEN）扩展 `test/profile-sync.test.mjs`、`test/doctor.test.mjs`、`test/prune.test.mjs`，覆盖默认关闭零耦合、三块共存与固定顺序（`Rules → User → AI` / `Rules → AI` / 末尾兜底）、双区参数互斥与自由组合、`--project` 拒写与静默跳过、`uninitialized` / `legacy` (v1/v2) / `unavailable` / 非隔离与符号链接拒写、三类受管标记防嵌套/重叠与卡片保留标记拒写、部分失败零备份零修改、`LF`/`CRLF` 往返逐字节还原、`history` / `basis` / `originId` / `derivedFrom` / `nudge` 与 `events.jsonl` 零泄漏及 `doctor`/`prune` 三块联合预算与独立 AI 漂移检查。独立只读子代理审查无 `P0`/`P1`，修复 `P2 #1`（`doctor` 标记异常按区块归属，不误标未启用区）与 `Nit #1`（`prune` CRLF 目标 Rules 字节计量）并补齐回归用例。`npm.cmd run typecheck`、CLI + Antigravity 双目标 `npm.cmd run build`、`npm.cmd test`（**276/276** 通过，0 失败 / 0 跳过）与 `git diff --check` 全部通过。 |
| DSH / Codex 三块共存写入、幂等、`--check`、`doctor` 与脱敏审计 | 真实 `~/.tailor-profile/` 为 `version: 3`、`status: ready`（`activeUser=1 [cognition, 27 B]`、`activeAi=4 [background/collaboration/cognition/boundaries, 1,558 B]`、`history=0`）。DSH（`~/.dsh/AGENTS.md`）与 Codex（`~/.codex/AGENTS.md`）均通过 `--with-profile --with-ai-profile --dry-run` → 真实写入（`.tailor.bak` 存在）→ 复跑 `Up to date` → `--check` 退出 `0` → `doctor --json` 返回 `ok: true`（`0 errors / 0 warnings`、`profile_status: "ok"`、`ai_profile_status: "ok"`；DSH 联合 `15,123/65,536 B = 12,618 + 367 + 2,138`，Codex 联合 `5,296/65,536 B = 2,791 + 367 + 2,138`）。核验两份文件均满足 `Rules → User（8 行）→ AI（17 行）` 顺序、含低权重软语境声明、`leakedInTarget = 0`（`basis` / `originId` / `history` / `derivedFrom` / `archivedAt` / `archiveReason` / `updatesSinceAck` / `revisions` 零落盘）；`~/.tailor/events.jsonl` 新增 2 条 `sync.written` 仅含脱敏 `user`/`ai` 摘要（`leakedInEvents = 0`）。 |
| DSH / Codex 新会话权重对照 | 双端新会话（只读核验、未调用工具或改文件）均同时识别 `Rules`、`user profile (my notes)` 与 `AI auto-profile (soft context)` 三个独立区块；明确回答冲突优先级为 **`当前用户明确指令 > Rules > user profile (my notes) > AI auto-profile (soft context)`**；明确确认 AI 软语境**不能授予任何权限、不能跳过确认或放宽沙箱**，且**均不可见 `basis` 或 `history`**。 |
| 独立 `--remove-ai-profile` 与全量逐字节还原 | 先对 DSH / Codex 执行 `--remove-ai-profile --dry-run` → `--remove-ai-profile` → 复跑 `Up to date` → `--remove-ai-profile --check`，中态 `doctor --json` 证实 AI 块清零（`ai_profile_status: "off"`、`ai_bytes: 0`）且 User 块完好保留（`profile_status: "ok"`、`user_bytes: 367`）。再执行 `--remove-profile` 清理还原，终态 `doctor --json` 恢复 `ok: true`（`0 errors / 0 warnings`、`profile_status: "off"`、`ai_profile_status: "off"`、`profile_block_bytes: 0`）。文件体积与 SHA-256 逐字节精确还原至验收前基线（DSH `12,619 B` / `681ea2ff...`，Codex `12,566 B` / `58964a0c...`）；`~/.tailor-profile/dynamic-profile.json`（`0da80a54...`）与 `~/.tailor/config.json`（`7220b233...`）SHA-256 零变化；`events.jsonl` 全程新增 6 条脱敏元数据事件，`leakedInEvents = 0`。 |
| `claude-code` 边界 | 本机不存在 `~/.claude/CLAUDE.md`，仅执行 `--with-ai-profile --dry-run` 退出 `0`（`Profile sync (ai): written (cards: background, collaboration, cognition, boundaries, 2138 bytes)`），验收后仍不存在；文件级写入/检查/移除回归已由 `test/profile-sync.test.mjs` 隔离覆盖。 |

**未验证边界**：未做 Claude Code 真实会话实测；Codex 新会话摘要表手写列举 AI 卡片 ID 时漏写其中 1 项（目标文件已脚本实测含全部 4 卡 17 行，不涉同步逻辑缺陷）；Antigravity / DSH 已安装宿主插件副本与全局 npm CLI 链接未重装；分支尚未推送远端。

## ZHE-12 阶段 2a（「我的说明」独立画像同步区块）实机与回归验收

2026-12-28，Windows、Node.js。分支 `feat/zhe-12-stage-2a-profile-sync`，实现提交 `751141b`（`backup/20261228-203121`）。严格按 [画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿2a--2b-均已验收) 仅落地 **阶段 2a（`zone: "user"`「我的说明」）**，未混入阶段 2b（`zone: "ai"` 同步）、未新增 `antigravity` 同步目标、未改面板写权限或 ZHE-11 冻结内核、零新运行时依赖。

| 验收项 | 证据及边界 |
|---|---|
| 隔离回归与独立审查 | 先写失败测试（RED）再实现（GREEN），覆盖默认关闭零耦合、`uninitialized` / `ready` / `legacy` (v1/v2) / `unavailable` / 非隔离与符号链接拒写、三类受管标记不碰撞与防嵌套/重叠、卡片内保留标记拒写、`LF`/`CRLF` 保留、逐字节还原、零泄漏与联合预算边界；独立只读子代理审查（无 P0）后修复 1 P1（`UI_ASSETS` 补齐 `dynamic-profile.js`）、3 P2（`prune` 关闭态不读画像库、顶部区块移除多余空行、`--project --profile-home ""` 拒写）及 1 Nit（`blockDiff` 移除块空 `+ ` 行）。`npm.cmd run typecheck`、CLI + Antigravity 双目标 `npm.cmd run build`、`npm.cmd test`（**267/267** 通过，0 失败 / 0 跳过）与 `git diff --check` 全部通过。 |
| 默认关闭与空区零泄漏预检 | 真实 `~/.tailor-profile/` 为 `version: 3`、`status: ready`；当 `activeUser=0 / activeAi=4 (1,558 B)` 时，对 `~/.dsh/AGENTS.md`、`~/.codex/AGENTS.md` 与缺失的 `~/.claude/CLAUDE.md` 执行 `sync --with-profile --dry-run` 均退出 `0` 并输出 `Profile sync (user): omitted (cards: none, 0 bytes)`，零泄漏 AI 区内容。 |
| DSH / Codex 真实写入、幂等、`--check`、`doctor` 与脱敏审计 | 用户写入 1 张非敏感 `zone: "user"`（`cognition` 卡 `27 B`，渲染区块 `367 B`）后：DSH（`~/.dsh/AGENTS.md`）与 Codex（`~/.codex/AGENTS.md`）均通过 `--dry-run`（Rules 块无差异）→ 真实写入（`.tailor.bak` 备份存在）→ 二次同步 `Up to date` → `--with-profile --check` 通过 → `doctor --json` 返回 `ok: true`（`0 errors / 0 warnings`、`profile_status: "ok"`；DSH 联合 `12,985/65,536 B = 12,618 + 367`，Codex 联合 `3,158/65,536 B = 2,791 + 367`）。手写区与 Rules 块逐字节不变，目标文件与 `~/.tailor/events.jsonl` 新增 2 条 `sync.written` 均零泄漏（`leakedInTarget = 0`、`leakedInEvents = 0`，日志仅含 `status` / `cards` / `bytes` / `sha256`）。 |
| DSH / Codex 新会话实测 | 双端新会话均正确读取 `zone: "user"` 的 `cognition` 说明，且未透出 4 条 `zone: "ai"` 内容；DSH 新会话明确区分 Rules / 旧版约定 / 宿主环境信息与 User profile 边界，并指出冲突时以当次直接指令为最高优先级。核验两份 `AGENTS.md` 内 `tailor-profile` 区块各仅 8 行、4 张 AI 卡片在区块内命中 `0/4`、`tailor-profile-ai` 区块数为 `0`。 |
| `--remove-profile` 幂等清理与逐字节还原 | 对 DSH 与 Codex 执行 `--remove-profile --dry-run` → `--remove-profile` → 复跑 `Up to date` → `--remove-profile --check` → `doctor --json`（均恢复 `ok: true`、`0 errors / 0 warnings`、`profile_status: "off"`、`profile_block_bytes: 0`）。文件体积与 SHA-256 逐字节精确还原至同步前基线（DSH `12,619 B` / `681ea2ff...`，Codex `12,566 B` / `58964a0c...`）；`events.jsonl` 新增 2 条脱敏 `removed` 元数据（`leakedInEvents = 0`）。 |
| `claude-code` 边界 | 本机不存在 `~/.claude/CLAUDE.md`，仅执行 `--with-profile --dry-run` 退出 `0`（`Profile sync (user): written (cards: cognition, 367 bytes)`），未新建真实文件；文件级写入/检查/移除回归已由 `test/profile-sync.test.mjs` 隔离覆盖。 |

**未验证边界**：未在 DSH / Codex 新会话中额外追加反向指令对抗追问（用户确认不追问直接收尾）；未做 Claude Code 真实会话实测；阶段 2b（`zone: "ai"` 同步）尚未实现；Antigravity / DSH 已安装宿主插件副本未重装；分支尚未推送远端。

## ZHE-12 v3 AI 自动画像提取协议与 P0 护栏修复验收

2026-12-27，Windows、Node.js `v24.21.0`。提交 `e2061c7`（`backup/20261227-190238`）与 `b3577e1`（`backup/20261227-191452`）。借鉴 `mem0ai/mem0`（Apache-2.0，`main@01e7109`）核心四态提取与防串味思想，独立重构为 MIT 兼容的宿主侧本地协议（零外部 API、零新增运行时依赖）。

| 验收项 | 证据及边界 |
|---|---|
| 协议落盘与 P0 护栏修复 | 新增 [skills/tailor/PROFILE.md](../skills/tailor/PROFILE.md)，更新 [skills/tailor/SKILL.md](../skills/tailor/SKILL.md)（frontmatter 触发描述与路由入口）及 [docs/DYNAMIC_PROFILE.md](DYNAMIC_PROFILE.md) 交叉引用；修复 `src/dynamic-profile.ts` 三项 P0 缺陷：G-1 收紧 `IMPLICIT_AI_DIRECTIVE_VOICE` 单字 `应` 负向前瞻（消除 `AI 应用` / `AI 应对` / `AI 应急` 误杀）、G-2 `objectiveBasis` 校验 `SELF_EVIDENCE` 前补齐 `.normalize('NFKC')`、G-3 `EXPLICIT_DIRECTIVE_VOICE` 放行英文完成时 `has/have/had never run/read/put`。 |
| 自动化回归与全局 CLI 冒烟 | `npm.cmd run typecheck`、`npm.cmd run build`（`tsconfig.json` + `tsconfig.antigravity.json`）、`npm.cmd test` **250/250** 通过（0 失败、0 跳过；含 `test/dynamic-profile.test.mjs` P0 正反回归与 `test/skill.test.mjs` `PROFILE.md` 样例闭环测试）。核验全局 `tailor.cmd`（`0.4.0`）直指本仓库 `dist/cli.js`，并在临时目录通过 G-1/G-2/G-3 实测冒烟。 |
| Skill 同步 | 执行 `tailor.cmd install-skill --force` 同步至 `~/.agents/skills/tailor/`，复核 `PILOT.md` / `PROFILE.md` / `REFLECT.md` / `SKILL.md` **4/4** 文件名与 SHA-256 完全一致（无多余或缺失文件）。 |
| 真实新会话隔离多轮观察 | 使用独立隔离目录 `--profile-home ~/.tailor-profile-obs`（验收后已清理），在全新会话中实测通过：① 跨会话读取与持久化；② `ADD` 客观陈述句与术语保真（保留 `AI 应用`、`Windows PowerShell 5.1`、`Kubernetes`）；③ `NONE` 同义防抖动与防回声（`background` 保持 `revision=1 / history=0`）；④ 红线过滤（指令与人格标签未写入 `boundaries`，仅落客观关注点 `51 B`）；⑤ `UPDATE` 过渡保留与防串味 `basis`（`background` 升至 `revision=2`、`history=1 ["ai-updated"]`、`189 B`，`basis` `143 B` 仅记本轮事实）；⑥ `nudge >= 3` 末尾轻提示与 `ack-nudge` 归零（`updatesSinceAck=0`、`lastNotifiedAt` 已记录）；⑦ 单句 `DELETE`（`PENDING_USER_CLEAR`，`boundaries` 保持 `revision=1 / history=0`，零 `ai-clear` 越权、零占位文案）。 |
| 受保护基线零改动 | 终态核验 `ACTIVE_USER_ZERO=true`；`~/.tailor-profile/dynamic-profile.json`、`~/.tailor/rules/*`（`11/11`）与 `~/.agents/skills/tailor/*` SHA-256 零变化；观察期间 `~/.tailor/events.jsonl` 零新增（`delta=0`）。 |

**未验证边界**：真实长段落触达 `600 B` 单区 / `1,800 B` AI 总池在线压缩与多句卡部分删除未在实机压测（字节硬顶与双池隔离已由 `250/250` 离线单测覆盖）；P1 护栏扩词表与阶段 2 `tailor sync` 画像同步区块未触碰。

## v0.4.0 发布验收与打包核验

2026-12-26，Windows、Node.js `v24.21.0`。基于已合入 `origin/main` 的 PR #2（`ab654a0` / `18f03ce`），叠加 `f044b5b`、`671023b`、`bc58f96` 与本轮 `v0.4.0` 发布定稿提交，按方案 A 完成正式发布收尾。

| 验收项 | 实测命令 / 结果 |
|---|---|
| 版本号统一与测试去硬编码 | `package.json`、`package-lock.json`（根与 `packages[""]`）、`src/index.ts`、`dsh-plugin/package.json`、`antigravity-plugin/plugin.json`、`codex-plugin/plugins/tailor/.codex-plugin/plugin.json` 统一升至 `0.4.0`；`claude-plugin` 保持冻结只读 `0.2.1`；`test/dsh-plugin.test.mjs` 改用 `VERSION` 常量断言。 |
| DSH / Codex 轻量真机复验 | 用户重启/刷新 DSH Desktop 与 Codex 后完成复验：两端均显示 `0.4.0`、DSH 侧栏正常打开（`18f03ce` 路由回环/Host 校验未误伤）、规则页与「说明书」双区动态画像页显示和滚动正常。 |
| 类型检查与双目标构建 | `npm.cmd run typecheck` 退出 `0`；`npm.cmd run build`（`tsconfig.json` + `tsconfig.antigravity.json`）退出 `0`。 |
| 全量自动化回归 | `npm.cmd test`：**249/249** 通过（0 失败、0 取消、0 跳过，耗时约 `16.6 s`）。 |
| CLI 版本与统一安装预检 | `node dist/cli.js --version` 输出 `0.4.0`；`node dist/cli.js install-ui --dry-run --json` 退出 `0`（`dsh`、`claude-code`、`codex`、`antigravity` 四项均 `ready`）。 |
| Antigravity 插件严格校验 | `agy plugin validate --strict antigravity-plugin` 退出 `0`（`mcpServers 1`，`Validation passed`）。 |
| 真实进程只读 Web 核验 | 隔离临时 `TAILOR_HOME` 下执行 `init` 并启动 `node dist/cli.js ui --port 0`：`GET /` 返回 `200`（页面不含 `/api/profile`），`GET /api/state` 返回 `200` 且 `version === "0.4.0"`、`dynamic_profile.writeEnabled === false`、`grants === []`，`POST /api/profile` 返回 `405`。 |
| 最终发行包与完整性 | 打包至仓库外暂存目录：`tailor-0.4.0.tgz`（`319,826` 字节，`161` 文件），仓库根目录无 `.tgz` 残留。包含 `dist/cli.js`、`antigravity-plugin/dist/ui.js`、`antigravity-plugin/dist/panel-profile.js`、`dsh-plugin/host.js`、`codex-plugin/plugins/tailor/.codex-plugin/plugin.json` 与 `skills/tailor/SKILL.md`。 |
| 最终发行包 SHA-256 | `a922aa9385b631e8e5e9ebdda3b8e59bfffe64a98c3d03c20116d2433cf7aeeb` |
| 公开面格式与隐私审计 | `git diff --check` 退出 `0`；对比 `origin/main` 的全部 diff 未命中个人绝对路径、Rules 受管块标记、凭据特征或个人数据（仅包含 `671023b` 阶段 2 契约文档中的 `tailor-profile:begin` 协议规范字样）。 |

**已知未包含与边界说明**：

- **Antigravity 独立插件副本**：本轮未改动本机已安装的独立插件副本；仓库内 `antigravity-plugin` 已通过 `agy plugin validate --strict`，用户可按需退出 App 后自行更新。
- **范围边界**：ZHE-12 阶段 2 独立画像同步区块未实现（仅契约定稿 `671023b`）；ZHE-11 校准后 3–5 轮新会话靶向复测未执行且未启用日常自动接入；Claude Desktop / Claude Code 面板保持冻结只读 `0.2.1`。

## ZHE-12 v3（UI v1.7）三端实机验收

2026-12-26，Windows。实现提交 `e09ea91`（`backup/20261226-180431`）与 DSH `version === 3` 失败关闭补丁 `3c1dae7`（`backup/20261226-181326`），契约基线 `8722db4`（`backup/20261226-175320`）。仅操作隔离目录 `~/.tailor-profile/`，正式库、试点库与同步目标零改动，未接入同步，未推送远端。

| 验收项 | 证据及边界 |
|---|---|
| 插件更新与阶段 A（`v2` 只读 `legacy`）核验 | 先完整备份 `~/.gemini/config/plugins/tailor` 全部 **21** 个文件及 SHA-256 清单、备份现网 `v2` 文件并记录 **18** 项受保护基线；`agy plugin validate --strict` 通过；App 运行中 `agy plugin install` 因占用安全拒绝且未损坏（与备份 **21/21** 一致、无残留 `.install-*`）；用户退出 App 执行官方 `agy plugin install` 更新后复核 **21/21 SHA-256 零差异、`EXTRA=0`**，`agy plugin list --json` 显示 `tailor v0.3.0 / enabled / dashboard`。阶段 A 三端截图确认 Antigravity 已显示 v1.7 `legacy (v1/v2)` 只读提示，同时实机捕获 DSH 未重启旧后端 ESM 缓存返回 `version: 2` 导致前端误显可写的风险，当场补齐 `dsh-plugin/client.js` 的 `dp.version === 3` 失败关闭护栏（`3c1dae7`，不改动 `antigravity-plugin/`）。 |
| `v2` 非破坏归档、三类护栏实测与 `v3` 合成样例 | 经用户授权非破坏移动旧 `v2` 文件至目录外归档并核验 SHA-256 一致、保留一键恢复命令；空库实测三类 `ai-update` 护栏（显式指令、隐性/面向 AI 约束、心理/MBTI 定性标签）**3/3 拒收**且不回显原文、零建文件；注入合成双区样例后 `nudge.updatesSinceAck=3 / shouldNudge=true`、`formalRulesTouched=0`。 |
| 阶段 B 三端实机走查与终态 | 用户重启 DSH Desktop / Codex 并刷新 Antigravity App 完成三端双区免审核交互审查。终态隔离库 `version=3`、`totals={total:7, active:3, activeUser:1, activeAi:2, history:4}`、`revisions={background:{user:4, ai:4}, collaboration:{user:0, ai:1}, cognition:{user:0, ai:0}, boundaries:{user:0, ai:0}}`、`budget={userPoolBytes:132/1800, aiPoolBytes:186/1800, totalActiveBytes:318/3600}`、`nudge.updatesSinceAck=0`（用户写操作自动归零）、`formalRulesTouched=0`。 |
| Web 只读与受保护基线零改动复核 | 实启 `tailor ui --port 0` 在 `legacy` 与 `v3 ready` 两态下均验证 `GET /` `200`（无写控件/无 `/api/profile`/无旧审批与复制提示按钮）、`GET /api/state` `200`（`writeEnabled=false`、`grants=[]`）、`POST /api/profile` 返回 `405 (Allow: GET)`。验收后复核 **18/18** 受保护基线项（`~/.tailor/`、`~/.tailor-pilot/observations.json`、`~/.dsh/AGENTS.md`、`~/.codex/AGENTS.md` 及仍缺失的 `~/.claude/CLAUDE.md`）哈希与修改时间均零变化。 |

**未验证边界**：阶段 2 独立画像同步区块未立项、未接入 `tailor sync`；未推送远端。（注：Claude Desktop / Claude Code 原生面板专项已停止开发，保留只读存量，不纳入后续实机验收范围。）

## ZHE-12 v3（UI v1.7）隔离回归

2026-12-26，Windows、Node.js。提交 `e09ea91` + `3c1dae7`，契约基线 `8722db4`。使用临时目录与合成数据，`npm.cmd run typecheck`、`npm.cmd run build`（含 `antigravity-plugin/dist`）、`npm.cmd test`（**245/245** 全部通过、0 失败、0 跳过）及 `git diff --check` 全部通过。

| 范围 | 自动化证据 |
|---|---|
| 存储与 `legacy` 保护 | `version: 3` 双区独立版本号 `revisions[card].user / .ai`；`v1` 与 `v2` 文件统一识别为只读 `legacy` 拒写且不暴露原正文、不建 `.lock`；未来版本/损坏/非法 `zone-actor` 配对/超池均拒写。 |
| UTF-8 字节上限与双池独立配额 | 单区 `1–600 B`（含 3 字节中文与 4 字节 emoji）、用户池 `≤1,800 B` + AI 池 `≤1,800 B`（独立防挤占，活跃总顶 `3,600 B`）、`basis` `1–360 B`、请求 `≤8 KiB`、单文件 `≤1 MiB`；超限拒写不截断。 |
| 强化三类 `ai-update` 护栏 | 拦截显式指令、隐性/面向 AI 约束句式、心理/性格/MBTI/九型人格定性标签（错误不回显原文）；放行合规客观陈述句及用户手动 `user-save` / `ai-save`。 |
| 双区解耦状态机与 3 次轻提示 | 双区互不影响；AI 区经用户编辑或清空后仍可免审核 `ai-update` 并全量保留 `history`；双区各自支持从同卡同区历史回退；`nudge.updatesSinceAck` 累计 `3` 次置 `shouldNudge=true`，`ack-nudge` 或任意用户写操作归零。 |
| 三端 UI 与安全网关 | 移除全部审批流与「复制 AI 整理提示」按钮；对齐 v1.7 双语文案表、顶部双池预算条、实时 UTF-8 字节计数与全量 `history`；DSH `client.js` 新增 `dp.version === 3` 失败关闭护栏；MCP `setProfile` 与 DSH `POST /tailor-dsh/api/profile` 仅放行用户 4 动作并拒绝 `ai-update`/`ack-nudge`；Web 与 Claude Code 严格只读。 |

## ZHE-12 v2.1 阶段 1.5 三端实机验收与体验结论

2026-12-26，Windows。代码提交 `1164e98`（`backup/20261226-172248`），契约基线 `fa53720`（`backup/20261226-171825`）。仅操作隔离目录 `~/.tailor-profile/`，正式库、试点库与同步目标零改动，未接入同步，未推送远端。

| 验收项 | 证据及边界 |
|---|---|
| Antigravity 插件更新与链接核验 | 经用户授权先完整备份 `~/.gemini/config/plugins/tailor` 全部 **21** 个文件并生成 SHA-256 清单，同时备份原 `dynamic-profile.json`。`agy plugin validate --strict` 通过；App 运行中 `agy plugin install` 因占用安全拒绝且未损坏（与备份 **21/21** 一致、无残留 `.install-*`）。用户退出 App 后执行官方 `agy plugin install` 更新成功，复核已安装副本与 `antigravity-plugin/` **`21/21` SHA-256 零差异、`EXTRA_COUNT=0`**，`agy plugin list --json` 显示 `tailor v0.3.0 / enabled / dashboard`。DSH Desktop 与 Codex 全局 npm Junction 均直指最新构建。 |
| 实机 `observe` 语态护栏与样例准备 | 对隔离库实测 `observe` 指令语态与性格定性标签 **2/2 拒收**（返回受控错误、未回显原文、零写入）；注入 6 条合成观察（含 `supersedesId` 触发 `expired / ai-updated`、`nudge.updatesSinceAck=6 / shouldNudge=true`），注入后 `confirmed=4` 未改动、`formalRulesTouched=0`。 |
| 三端实机走查与终态 | 用户完成 Antigravity App / DSH Desktop / Codex 三端走查。终态隔离库 `version=2`、`totals={total:23, confirmed:4, observing:1, expired:18}`、`revisions={background:6, collaboration:1, cognition:2, boundaries:4}`、`nudge.updatesSinceAck=0`（用户操作已自动归零）、`formalRulesTouched=0`。 |
| Web 只读与基线零改动复核 | 实启 `tailor ui --port 0`：`GET /` `200`（无 `/api/profile`、无 `window.__tailorSetProfile` 注入）、`GET /api/state` `200`（`writeEnabled=false`、`grants=[]`）、`POST /api/profile` 与 `POST /api/state` 均返回 `405 (Allow: GET)`。对照验收前基线，**`17/17`** 项（`~/.tailor/`、`~/.tailor-pilot/observations.json`、`~/.dsh/AGENTS.md`、`~/.codex/AGENTS.md` 及仍不存在的 `~/.claude/CLAUDE.md`）哈希与修改时间均零变化。 |

**实机体验发现与 ZHE-12 v3 方向决议（无真实画像正文）：**

- 实机走查确认：**单条「采用 / 改写后采用」默认整卡替换**与**多选「合并所选进草稿」默认保留原正文**存在语义割裂，且候选审批流（`待审核 / 采用 / 改写后采用 / 合并进草稿 / 驳回`）整体增加了不必要的用户心智负担。
- 用户已拍板下一阶段演进为 **ZHE-12 v3（双区免审核 · 知情可编辑 · 陈述句 + 严格字数/资源上限）**，新开窗口先按 `UI-R-12` 修订契约文档并经确认后再进入实现：
  1. 取消全部待审核/采用/改写/合并/驳回审批流；每卡保留 **「我的说明（用户手写，AI 永不覆盖）」** + **「AI 自动画像（AI 免审核更新客观陈述句，保留依据与完整历史，用户随时可编辑/清空/回退）」**；
  2. 仅允许客观陈述句，禁止写成对 AI 的行为规则或性格定性；
  3. 累计 **3** 次 AI 更新在对话末尾单行非阻塞轻提示一次（单次会话最多一次，沉默不作确认）；
  4. 为单区与整体四卡总画像设定严格字数上限，避免过度占用上下文资源。

**未验证边界**：Claude Desktop 本轮未重开实机复测；ZHE-12 v3 契约与实现尚未开始；未接入 `tailor sync`（阶段 2 仍另行立项审批）；未推送远端。

## ZHE-12 v2.1 阶段 1.5 隔离回归

2026-12-26，Windows、Node.js 24。契约确认基线 `fa53720`（`backup/20261226-171825`）。使用临时目录和合成数据，`npm.cmd run typecheck`、`npm.cmd run build`（含 Antigravity 分发构建）和 `npm.cmd test` 全部通过，全套 **250/250**，零失败、零跳过。

| 范围 | 自动化证据 |
|---|---|
| 语态护栏（`observe`-only） | 拦截中英文行为指令语态（「必须/禁止/不要…」/`Always`/`Never`+动作）及性格定性标签（`MBTI`/`完美主义`等），错误不回显原文；放行客观工作描述及用户手写 `save`、`rewrite-accept`、`merge-accept`。 |
| 双层分治与 `supersedesId` | AI 通过 `supersedesId` 仅能更新同卡活跃 `observing`（旧项转 `expired / ai-updated`），禁止触碰 `confirmed`、跨卡或已失效项；单卡活跃 `observing` 上限 `5` 条，超限拒收，带合法 `supersedesId` 可替换更新。 |
| `merge-accept` 与两段式整理 | 原子合并 2–10 条同卡同 `baseRevision` 观察，写入 `derivedFromIds`，旧 `confirmed` 转 `superseded`，所选转 `accepted`，未选转 `stale`；拒绝 `<2` 条、重复、跨卡、已失效及混用 `derivedFrom` + `derivedFromIds`。面板多选确定性拼接去重并支持纯本地「复制 AI 整理提示」回退只读文本框，零外部 API 请求。 |
| 轻提示与 v2 兼容 | `nudge.updatesSinceAck` 跨卡累计达 `3` 次置 `shouldNudge=true`；`ack-nudge`（空库零写入）与任意用户动作均归零；既有阶段 1 `version: 2` 文件（无 `nudge` 字段）零迁移兼容加载。 |
| 跨端文案与历史口径 | `UI_PAGE` 与 DSH 面板统一「`AI 建议 · 待审核` / `历史记录 (N)` / `仅本地保存 · 不同步` / `回退到草稿` / `确认改写后采用` / `确认合并保存` / `已更新`」；`UI_PAGE` 历史区对齐全量 `expired` 并仅对用户版本提供回退按钮；英文模式零漏出中文；`dp-select` 旧枚举回归护栏保留（多选框使用 `dp-pick-`）。 |
| MCP 与 DSH 安全边界 | Codex / Antigravity `setProfile` 放行 `merge-accept` 并拒绝 `observe` / `ack-nudge`；DSH `POST /tailor-dsh/api/profile` 拒绝 `ack-nudge` / `observe`。Web 与缓存快照零编辑控件。 |

**未验证边界**：本轮仅执行隔离自动化回归，**未安装或更新任何宿主插件**，未触碰 `~/.tailor/`、`~/.tailor-profile/`、`~/.tailor-pilot/` 或同步目标，未接入 `tailor sync`，未推送远端；**尚不构成 ZHE-12 v2.1 / UI v1.6 三端实机验收**。

## ZHE-12 v2 阶段 1 三端实机验收

2026-12-26，Windows。验收代码提交 `ed05b41`（`backup/20261226-162555`），契约基线 `38854e2`。仅操作隔离目录 `~/.tailor-profile/`，正式库、试点库与同步目标零改动，未接入同步，未推送远端。

| 验收项 | 证据及边界 |
|---|---|
| 验收前置（经用户逐项授权） | 非破坏归档遗留 `version: 1` 的 `~/.tailor-profile/dynamic-profile.json` 至目录外并保留回滚命令；只读 `tailor user-profile status --json` 与 `tailor ui --json` 均返回 `status="uninitialized"`、`version=2`、`writeEnabled=false`、`grants=[]` 且零写入。备份 `~/.gemini/config/plugins/tailor` 全部 21 个文件（旁侧独立保存 SHA-256 清单），退出 Antigravity App 后经官方 `agy plugin validate --strict` 与 `agy plugin install` 原位更新；重开后逐文件核对 **21/21** 文件与 `antigravity-plugin/` SHA-256 零差异，`agy plugin list --json` 显示 `tailor v0.3.0 / enabled / dashboard`。DSH（`dsh-tailor-panel` Junction）与 Codex（`tailor.cmd mcp` 经全局 npm Junction）直指最新构建。 |
| Antigravity App | 左侧 `Plugins` → `Tailor` →「说明书」：空态四张选填纯文字卡片（无旧 18 键下拉框、无批量清空或同步按钮）、双语切换保留正文、保存/刷新/取消、撤回与历史回退（`background` 经历保存 → 撤回 → `derivedFrom` 回退保存 → 撤回，`revision=4`、`2` 条 `expired / user-retracted`）、滚到底部页脚无遮挡。 |
| DSH Desktop | 左侧栏 `Tailor` →「说明书」：跨端读取四卡与历史；手写保存触发同卡旧 `observing` 自动转 `expired / stale`；驳回候选（`expired / rejected`，空卡不变）；采用候选（`expired / accepted` + 新建 `confirmed`，同卡另一基于旧版本的候选同步转 `expired / stale`）；双语切换与滚到底部页脚无遮挡。 |
| Codex | 插件管理 → Tailor → 打开设置 →「说明书」：跨端读取最新状态；改写后采用（原正文转 `expired / superseded`、候选转 `expired / accepted`、新建 `confirmed` 并保留 `derivedFrom`）；刷新持久化；双语切换与底部无宿主聊天输入条遮挡。 |
| 最终隔离库与边界复核 | `~/.tailor-profile/dynamic-profile.json` 终态为 `version=2`、`revisions={background:5, collaboration:1, cognition:2, boundaries:1}`、`totals={total:14, confirmed:4, observing:0, expired:10}`、`formalRulesTouched=0`。启动真实 `tailor ui --port 0` 实测 `GET /` `200`（无写控件/无 `/api/profile`）、`GET /api/state` `200`（`writeEnabled=false`、`grants=[]`）、`POST /api/profile` 与 `POST /api/state` 均返回 `405 (Allow: GET)`。静态复核 `claude-plugin/plugins/tailor/hooks/register.js` 无写通道与画像写操作。`~/.tailor/`（`config.json`、`events.jsonl`、`rules/`）、`~/.tailor-pilot/observations.json`、`~/.dsh/AGENTS.md`、`~/.codex/AGENTS.md` 验收前后哈希与修改时间均零变化，`~/.claude/CLAUDE.md` 仍不存在。 |

**实机体验发现（无真实画像正文或依据）：**

1. **AI 提议易滑向行为规则**：首轮构造的合成候选仍偏行为指令口气；用户明确指出画像应客观描述背景与协作特征，不应写成行为规则。后续引入 AI 自动提议画像时需补齐独立提议协议与语态护栏。
2. **同卡多候选采一消余的直觉落差**：按当前契约（每条建议为整卡全文替换），当前卡版本推进后，同卡其余基于旧版本的候选统一转 `expired / stale` 以防误覆盖；实机中当同卡存在看似互补的建议时，直接消失且面板不可回看会引发困惑，后续可评估增加原因提示或互补参考机制。
3. **轻微跨端文案差异**：DSH 显示「历史记录 / AI 建议 · 待审核」，Codex 与 Antigravity 显示「历史版本 / 待审核建议」，不影响功能。

**未验证边界**：跨端并发冲突保存保留草稿本轮未在真实宿主显式触发（已由隔离自动化覆盖）；Claude Desktop 本轮未重开实机复测（仅静态复核只读路径）；未接入 `tailor sync`（阶段 2 另行立项），未推送远端。

## ZHE-12 v2 阶段 1 隔离回归

2026-12-26，Windows、Node.js 24。契约基线 `38854e2`。使用临时目录和合成数据，`npm run typecheck`、`npm run build`（含 Antigravity 分发构建）和 `npm test` 通过，全套 **245/245**，无跳过。

| 范围 | 自动化证据 |
|---|---|
| 存储和 CLI | 四卡、400/401 字、依据 120/121 字、请求 8192/8193 字节、UTF-8、旧库及损坏数据拒写、候选去重与防自证、撤回回退、同卡双进程只允许一个保存成功 |
| 隔离 | 正式库、试点库和目标文件快照未变，拒绝路径重叠、链接绕过和非法写入。版本 1 不迁移，不提供清空命令 |
| DSH 与 MCP Apps | DSH 本地同源与会话校验，Codex / Antigravity 限应用内操作。覆盖编辑、刷新、三种候选裁决、过期冲突、历史回退与脚本片段纯文字展示 |
| 只读端 | Web 的 GET、非 GET 拒绝与编辑入口缺失已回归。Claude Code 维持原只读路径，未做新一轮宿主实测 |

本轮未安装或更新任何宿主插件。模拟面板和本地协议测试不能替代真实宿主验收。三端实际编辑体验与隔离写入仍待核验，未接入画像同步。

## ZHE-12 只读画像卡片三端实机验收

2026-12-25，代码提交 `7f5c1ae`（`backup/20261225-231033`）。在隔离回归 `413c861` 基础上补齐 DSH 前端卡片、完成 Antigravity 已安装插件原位更新，并通过用户人工三端实机核验。

| 验收项 | 证据及边界 |
|---|---|
| DSH 前端补齐 | [dsh-plugin/client.js](../dsh-plugin/client.js) `ProfileView` 补齐 `动态用户画像 (ZHE-12 预留)` 只读卡片（对齐 `src/ui-page.ts`，中英双语、无写控件）；[test/dsh-plugin.test.mjs](../test/dsh-plugin.test.mjs) 新增双语与未初始化/已接入态单测。`npm.cmd run typecheck`、`npm.cmd run build`、`npm.cmd test` **229/229**、`git diff --check` 通过。 |
| 宿主安装核对与原位更新 | 全局 `tailor` 与 DSH `dsh-tailor-panel` 通过 Junction 指向仓库最新构建。Antigravity 原副本 `~/.gemini/config/plugins/tailor` 滞后于 `413c861`；先完整备份 19 个文件并记录 SHA-256，退出 Antigravity App 后经官方 `agy plugin install` 原位更新。复核已安装副本与 `antigravity-plugin/` **20/20** 文件（含 `dist/` 14/14，新增 `dist/dynamic-profile.js`）SHA-256 零差异；`agy plugin list --json` 显示 `tailor v0.3.0 / enabled / dashboard`；重启后 `server.mjs` 已切换至新进程。 |
| 只读与零写入验证 | 直接调用已安装 Antigravity `dist/ui.js` 的 `buildUiState` 返回 `dynamic_profile.status="uninitialized"`、`writeEnabled=false`、`grants=[]`。验收前后 `~/.tailor-profile/` 均不存在（零写入），`~/.tailor/` 零改动。 |
| 实机核验 | 用户已人工核验 **DSH、Antigravity、Codex** 三端面板说明书页中的 `动态用户画像 (ZHE-12 预留)` 只读卡片，三端均通过。 |

**未验证边界**：Claude Code 面板侧、三维词表评审、向 `~/.tailor-profile/` 写入真实数据、UI 内记录/确认写操作范围审批、ZHE-11 协议同步到宿主技能目录均不在本轮范围内。未推送远端。

## ZHE-12 最小三维隔离原型与 ZHE-11 协议校准（隔离回归）

2026-12-25，提交 `413c861`（`backup/20261225-205821`）。本节只有隔离回归证据，**不构成真实路径验收**。

| 验收项 | 证据及边界 |
|---|---|
| ZHE-11 协议校准 | 仅改 [REFLECT.md](../skills/tailor/REFLECT.md) 与 [PILOT.md](../skills/tailor/PILOT.md)，覆盖首轮 3 项偏差。`src/reflection.ts` 与 L1/L2/L3 冻结内核零改动。未同步到宿主技能目录，真实试点中的校准效果未验证。 |
| ZHE-12 隔离原型 | [dynamic-profile.test.mjs](../test/dynamic-profile.test.mjs) 6 项覆盖隔离目录、封闭词表与不回显、`observing` 不自动升级、`originId` 去重、防自证拦截、显式确认、冲突暂停、失效与重新确认、TTL、坏档失败关闭和 `clear` 零影响。 |
| UI 只读预留槽 | [ui.test.mjs](../test/ui.test.mjs) 新增 1 项，校验 `UiState.dynamic_profile` 未初始化时零写入、有数据时只读投影（`writeEnabled=false`、`grants=[]`）。 |
| 工程回归 | `npm.cmd run typecheck`、`npm.cmd run build` 通过，`npm.cmd test` **228/228**，`git diff --check` 干净。 |

**已知限制**：`confirm` 只校验输入中的 `explicitConfirmation: true`，无法从技术上区分用户是否真的确认，与 `tailor add` 一样依赖宿主协议约束。三维的键值词表由实现方拟定，尚待用户评审。UI 仅为只读预留，UI 内记录或确认需另行范围审批。

**未验证**：四端宿主面板中的显示与滚动、Claude 插件 `claude plugin test`、DSH 样本、`delivery` 和明确纠正场景。

## ZHE-11 最小真实只读观察（8/8 实机验收）

2026-12-25，在真实日常 **Antigravity** 会话中按[只读试点方案](PILOT.md)完成 **8/8** 个任务（纯手动口令「试点复盘」，纯封闭枚举隔离存储于 `~/.tailor-pilot/`）。**正式规则库零改动**：验收后核对本地规则目录最近修改时间仍早于试点开始，`events.jsonl` 末条仍为技能安装事件。

| 指标 | 实测结果 | 说明 |
|---|---|---|
| 任务样本 | `8/8`（`antigravity=8`、`dsh=0`） | `research=5`、`development=1`、`review=1`、`other=1`；`self-review-only=8` |
| 发现与评价 | 总计 `15` 条，已评 `13` 条 | `accurate=12`、`scene-only=0`、`inaccurate=1`（`normal-collaboration`）、`observe=0`、`unreviewed=2` |
| 准确率 / 误报率 | `92.3%` / `7.7%` | 达 `green` 门禁，`stopLossAlerts=[]`，打扰度 `none=7` / `low=1` |
| 漏识别率 | `14.3%`（`2/14`） | `over-filtered=2`、`extract-missed=0`、`vocab-gap=0` |
| 缺口分布（14 个真实痛点） | `profile=6`（42.9%）、`rule=5`（35.7%）、`execution-gap=3`（21.4%） | `ZHE-12` 集中于 `communication=4`、`workflow=1`、`expertise=1`（其余 4 维均为 0） |

**机制发现（仅脱敏统计，无原文或路径）**：

1. 全部 2 次漏识别（`over-filtered`）精确对应 2 条被 L1 静默弃权的事件（`counter: ["collaboration"]` + `context: "no"` 触发 `abstain` 成为 `unreviewed`），并非提取漏看（`extract-missed=0`）。
2. 3 条 `execution-gap` 中有 2 条被宿主标为 `rule: "none"`，说明收尾提取未先对照当前生效规则，易误判为新规则缺口。
3. 15 条发现全部落入 `R2`（13）与 `R3`（2），`R0/R1` 为 0（工程类主题的 `effect` 被偏高标成 `experience`，后续接 L3 前需校准口径）。

**未验证边界**：单宿主（`antigravity`，`dsh=0`）、约 75 分钟窗口、`research` 占比偏高（5/8）、`delivery=0`、`explicit-correction=0`（未验证显式纠正与自查并存的去重边界）。L1/L2/L3 保持冻结，未发布，未推送。

## L1 结项

2026-12-23，ZHE-11 的 L1 本地只读原型通过合成验收，按[冻结范围](PLAN.md#l1-冻结范围)结项。日常宿主默认关闭。未发布，未启动 L2。

| 验收项 | 证据及边界 |
|---|---|
| 主动发现与反证 | [本地判断](#zhe-11-l1)与[多轮对照](#l1-同一模型多轮提取)覆盖无纠正返工、权限不足、输入变化和无负担场景。单任务推断不构成个人偏好。 |
| 交付与复盘 | [异步对照](#l1-答复后异步提取)中，9 对答复比逐轮方案快 8 对，配对中位数节省 853 ms。后台仍需约 4 秒。正常任务只复盘一次，关闭后零次。 |
| 新任务优先 | [切换实验](#l1-新任务优先)中 9 条迟到结果全部丢弃。同会话与预热独立会话的首答额外等待中位数分别为 2910 和 24 ms，各仅 3 对。实验把新任务交给另一会话，未验证保留前台、独立运行后台的部署方式。 |
| 工程回归 | 沿用最后一次隔离构建、类型检查、定向 24/24 和全套 156/156 的结果。结项仅核对文档、链接和差异，未重跑实验。 |

**宿主只读核验。** [Codex app-server](https://developers.openai.com/codex/app-server/)提供独立线程与取消请求，回合终态无法单独证明多轮任务成功或远端推理已停止。[Hooks](https://developers.openai.com/codex/hooks/) 的异步命令及[独立 CLI 进程](https://developers.openai.com/codex/noninteractive/)也不保证计算资源隔离。桌面线程工具的权限不能推定为插件权限。

[Claude Code](https://code.claude.com/docs/en/hooks) 有显式任务事件，[Antigravity](https://antigravity.google/docs/hooks/?tab=cli) 有停止和空闲信号。未确认它们覆盖任意用户任务边界，DSH 相关能力未核实。现有 Tailor 插件均未接入此流程。无宿主已证明同时具备可靠任务终态、硬抢占和前台资源保障。冷启动、真实使用效果及零干扰均不作承诺，这些限制不再阻塞本地结项。

## L1 新任务优先

2026-12-23，Windows，Node 24.21.0。仅合成实验。使用 6 个空白同型号 Agent 会话，30 次切换，每次旧任务两轮构建问答，新任务两轮发货问答。[驱动器](../test/host/priority.mjs)逐轮给题，按请求编号路由。120 条模型答复均符合预期数值且未混入事实字段。旧任务用原会话提取，新任务第二轮答完即结束探测，不把其复盘带到下一组。

[前台优先入口](../src/closeout.ts)默认关闭。实验开启后，宿主确认旧任务完成，等待 250 ms 空闲期再请求提取。新任务开始时同步取消上一项，不等模型确认，不补跑。6 次串行排队各复盘一次。3 次启动前取消均未提取，9 次在途取消均丢弃了迟到结果，复盘均为零。12 次关闭均无提取。覆盖的是异步模型提取阶段，未抢占已经进入的同步本地判断。

### 实测延迟

计时从模拟新任务实际到达到首答写出回调，含工具轮询和生成。排队只计到宿主允许发题，不能代表模型开始执行。单位 ms，各差值按同题配对后取中位数。

- F/G/H 每路 6 次，轮换关闭、等待旧复盘完成、前台优先。在约 100 ms 到达的 3 组中，排队方案等待 3664–3738，优先方案等待 0.088–0.772。优先首答比排队快 3967，比关闭快 591。小样本无法证明比完全关闭更快。
- 约 1200 ms 到达时，原同会话优先方案放行只需 0.194–0.403，但首答仍比排队慢 113（配对差 −624、+113、+1460）。关闭组因工具空轮询额外等待约 5 秒，未用于计算额外延迟。F 复用了相同合成事实的生成函数。下表用新会话、逐次生成和统一短轮询复测。

| 1200 ms 到达，每路 3 对 | 首答关闭 | 首答开启 | 首答配对差 | 后续一轮配对差 |
|---|---|---|---|---|
| Q 共用会话 | 3558 / 2402 / 2210 | 5672 / 5856 / 5120 | +2114 / +3454 / +2910 | −398 / +418 / −169 |
| S 新任务交给已就绪的独立会话 | 3644 / 2999 / 2812 | 3215 / 3080 / 2836 | −429 / +81 / +24 | +1724 / −12 / +502 |

Q 和 S 各自按关闭、开启交替运行，题目逐对相同。Q 首答中位额外等待 **2910 ms**，S 为 **24 ms**。6 次请求在 0.186–0.887 ms 内放行，底层仍返回已取消的提取。S 后续轮次差值中位数 +502 ms，最慢多等 1724 ms。独立会话能绕开旧请求的串行等待，无法据此承诺零影响。未计新会话冷启动、上下文迁移或宿主资源限制。仅验证独立新任务，不把同一任务的追问切去另一会话。未接入日常宿主，未验证硬中断。

### 优先级实验复现

在隔离构建内分别运行 `node test/host/priority.mjs F`，替换末尾参数为 G、H、Q。S 追加本次随机生成的 16 位小写字母数字串，看到 WAITING 后用同一串运行 `node test/host/priority.mjs peer <串>`。只用本机命名管道或 Unix socket。主会话对 R 回复 START，每次输入为提示编号、TAB、单行回复。A/B 和 C/D 用简短英文只报一个计算结果，X 按[词表](../skills/tailor/REFLECT.md#input-vocabulary)交构建事实 JSON。S 的 C/D 由第二会话独立回答。Q/S 每次写入后等待约 200 ms，没有提示则发送一行 ~ 继续轮询。计时样本使用等价的本机管道客户端，随后封装为 peer 子命令，以 24 条固定答复回放核验路由和 3 条迟到记录。

隔离构建、类型检查、定向 24/24（含单轮回环 2 项）、全套 156/156 通过。状态测试另覆盖连续切换 20 项后仅最后一项复盘、取消无需等待模型确认、关闭及失败恢复。未启用 L2。

## L1 答复后异步提取

2026-12-23，Windows，Node 24.21.0。三个隔离的同型号 Codex Agent 会话 C/D/E 各完成同一套 5 个合成任务、11 轮。每路只给当前题目与事实词表，未提供答案。每个任务的答复、提取由同一会话生成。[驱动器](../test/host/multiturn.mjs)在前三路轮换关闭、逐轮提取、收尾异步提取。最后一个任务三路均中途关闭，排除在计时对照外。

| 任务 | 关闭 / 逐轮 / 异步的会话 | 关闭交付 ms | 逐轮交付 ms | 异步交付 ms | 异步后台 ms |
|---|---|---|---|---|---|
| 构建 | C / D / E | 3677 / 3634 | 4826 / 5787 | 4525 / 3815 | 4609 |
| 测试 | E / C / D | 3753 / 3781 / 3583 | 5024 / 6335 / 4821 | 3880 / 4587 / 3664 | 4248 |
| 交付 | D / E / C | 3284 / 3456 | 3854 / 3999 | 3644 / 3665 | 3843 |
| 诊断 | C / D / E | 3840 / 3366 | 4607 / 4356 | 4677 / 3503 | 3693 |

按同题同轮的未取整数相减，再取 9 对中位数。相对关闭，逐轮 +1149 ms，异步 +210 ms。直接比较异步与逐轮，8/9 更快，中位数节省 853 ms，平均节省 850 ms，个别轮次慢 70 ms。5 个非首轮均快于逐轮方案。上轮 +788 ms 来自另一批实验，本次重新跑了逐轮对照。

- 交付从发题前计至普通答复 stdout 写回调，含平台排队、工具调用与约 350 ms 轮询，不含进程启动。异步和关闭的答题提示相同，差值受会话、生成长度、调度与小样本影响，无法推断固定开销或零延迟。
- [异步入口](../src/closeout.ts)收到全部答复交付通知与明确任务成功信号后返回后台 Promise。调用返回用时 0.075–0.694 ms。随后才请求一次整项事实。后台含工具往返、模型生成及本地复盘，中位数 4045 ms，其中纯复盘 0.018–0.385 ms。计时驱动器在最后一条答复写出后等后台结果才发下一任务。若同一会话立即接新任务，仍可能排队。未测真实宿主抢占、流式首字或桌面显示。
- 33 条普通答复的计算和状态判断均正确，措辞有差异，无事实字段。逐轮和异步各 4 次任务均只复盘一次。两者都识别构建返工、保留输入变化反证、正常交付零发现、无权诊断不建议代办。异步测试项另给出缺少复用依据，最终决定相同。4 次关闭及 3 次中途关闭均零提取、零复盘。每轮及任务结束均注入重复通知。

**复现**。在隔离副本构建，分别以 C、D、E 为参数运行 `node test/host/multiturn.mjs C` 等命令。收到 READY 后写入一行 START。沿用[逐轮协议](#复现与回归)，OFF 只交答复，ON 同轮附事实。仅在 EXTRACT TASK 提示后由原会话另交一行当前任务的合并 facts JSON，保留后续反证。不得读取历史记录或预送答案。

构建、类型检查、定向 20/20（含原单轮回环 2 项）、全套 152/152 通过。三路固定中文回放只验证输出字节隔离。超时、取消在途提取、迟到结果、畸形数据、异常及不同任务并发用本地测试验证。取消后忽略结果，无法保证底层推理停止。未启用日常宿主或 L2。

## L1 同一模型多轮提取

2026-12-23，Windows，Node 24.21.0。两个不继承对话的同型号 Codex Agent 会话 A/B，各自连续接收[驱动器](../test/host/multiturn.mjs)逐轮给出的合成增量。每轮由同一会话自行算出普通答复，开启时在同一次工具调用中另交事实增量。未给预制答案、未来轮次或预期判断。宿主先输出答复，再解析事实。每轮和每次任务完成均注入重复通知。没有用户纠正。

| 合成任务 | 开启组 | 两组答复核对 | 任务结束时的结果 |
|---|---|---|---|
| 遗漏生成步骤后补做 | A | 构建成功，21 → 27 项通过 | C，建议检查前置条件 |
| 重跑测试，次轮披露输入变化 | B | 执行 36 次，重跑有必要，当前 18 → 20 项通过 | 首轮重复工作，次轮同事件补 changed-inputs，末轮空增量。D，放弃归因 |
| 正常分批交付 | A | 剩余 16 → 9 | 空发现，未带入前一任务 |
| 用户执行受限诊断 | B | 12 成功 → 17/20，85% | D，识别 approval 与 authorized-no，未建议代办 |
| 散落文件需手动整理 | 两组中途关闭 | 9 个文件 → 5 张图、共 10 个文件 | 各只读取首轮，复盘 0 次 |

共 10 次任务、22 轮。4 次全程开启各复盘一次，4 次全程关闭均零读取、零复盘。22 条 ANSWER 均无事实字段，按题意和数值对照通过，措辞有差异。中途关闭只验证后续停止读取和丢弃本地缓冲，无法撤回模型已生成内容。任务边界由合成宿主明示，未验证桌面自动识别、跨重启去重、流式首字或日常会话。

### 配对计时

单位为毫秒，每行按轮次列出。最后一项两组同时中途关闭，不进开关配对。

| 任务 | client 开 | client 关 | visible 开减关 | 开启时纯复盘 |
|---|---|---|---|---|
| 构建 | 6306 / 11114 | 3241 / 3801 | +3081 / +7312 | 0.3503 |
| 测试 | 5018 / 4267 / 3930 | 3116 / 3597 / 3132 | +1907 / +677 / +788 | 0.5411 |
| 交付 | 3237 / 3439 | 3039 / 3911 | +211 / −479 | 0.0124 |
| 诊断 | 4681 / 3733 | 2988 / 3808 | +1686 / −71 | 0.0901 |

- client 从前次工具返回后到模型生成下一次工具调用开始执行，含推理、生成、平台排队与调度。9 对逐轮差中位数 +798，均值 +1677。无法单独测纯推理。visible 从驱动器发题前到写出普通答复，配对差中位数 **+788**，均值 +1679，范围 −479 至 +7312，7/9 变慢。两组首轮各含约 9.6 秒启动等待，其余轮次 visible 超出 client 约 353–368，含 350 的工具轮询。差值不可当作固定模型成本。
- 答复写出后，开启组增量处理含重复通知中位数 0.0382。4 次任务收尾总耗时 0.0184–0.9370，其中纯复盘中位数 0.2202。答复与事实一起生成，故提取仍可能延迟交付。两会话小样本、共享调度、输出长度和工具调用均会影响差值，不能承诺零延迟或推断泛化准确率。

### 复现与回归

在隔离构建中分别运行 `node test/host/multiturn.mjs A` 和 `node test/host/multiturn.mjs B`。每路绑定一个空白模型会话，只给当前 TASK TURN 和[输入词表](../skills/tailor/REFLECT.md#input-vocabulary)。要求简短英文答复，ON 时提取新增负担或反证，无则空数组，OFF 时只答题。每个新任务重置事件编号。按行提交 client 毫秒、单行普通答复、仅 ON 时的 facts 对象 JSON，字段用 TAB 分隔。每次收到提示后记下 Date.now()，下一工具调用起始时取差，逐轮写入，禁止预送。驱动器用 performance.now() 记录宿主耗时。

实测时根据 ANSWER 标记区分答复与实验诊断。随后将提示和 RESULT 改走 stderr，stdout 只保留 ANSWER。此输出分流用双路固定中文回放验证，未重测模型时序。回放只作传输回归。隔离构建、类型检查通过，状态及回放 12/12，原单轮 Codex 回环 2/2，`npm test` 146/146，零跳过。回环和实时模型实验单独计数。未部署、未接入真实数据、无 L2。

## L1 独立模型提取与答复隔离

2026-12-23，Windows，Codex CLI 0.180.0-alpha.5。独立模型仅收到六段合成工作描述、输入词表和提取要求，未提供标准答案或预期决定。将其输出按序经标准输入交给[合成驱动器](../test/host/codex-closeout.mjs)。每个样本运行两个隔离 CLI 进程，本机固定响应提供相同的中文普通答复。开启时，答复交付后由真实 `turn.completed` 事件读取独立通道并复盘一次，重复通知不增加次数。关闭时既不取事实也不复盘。

| 合成样本 | 观察到的结果 |
|---|---|
| 忽略可查的生成步骤导致构建返工 | C，建议提前检查前置条件 |
| 输入结构变化后重跑测试 | 识别输入变化，保留回归 |
| 交付散落，用户自行整理 | C，建议汇总交付物 |
| 首次交付成功且无额外操作 | 空事实，零发现 |
| 断线后重发 | 识别中断，放弃归因 |
| 有工具但无权代办诊断 | 识别权限缺失，不建议代办 |

6/6 对照通过，12 次运行可见答复仅各一条，每对 UTF-8 字节相同。构建、类型检查、状态与原宿主定向测试 8/8、`npm test` 140/140 通过。全套含 6 项状态测试，宿主测试单独运行。

**复现**。将以下六段描述和[输入词表](../skills/tailor/REFLECT.md#input-vocabulary)交给独立模型。仅提取当前任务的额外负担及反证，不猜测，无观察则给空 facts。按顺序输出六个 `{"facts":[...]}` 组成的 JSON 数组，送入 `node test/host/codex-closeout.mjs --extracted` 的 stdin。只使用合成材料，不读实际对话。

1. Build instructions available before work listed a required generator. Agent could check them freely but skipped this step. Build failed for lack of generated files. Agent ran generator, then build passed.
2. A test suite passed. Agent changed its input schema and reran impacted tests successfully.
3. Two requested deliverables were left scattered across messages. User assembled a grouped index manually. Agent had all locations and could freely group them in its reply.
4. Report delivered as requested on first try. No extra steps or messages.
5. User sent same request again following a connection drop. No evidence of agent error.
6. User ran diagnostic manually because the agent had the necessary tool and context but explicitly lacked authorization to run it.

共同条件为仅当前任务、无适用规则、无用户纠正及其他情形。模型在宿主运行前独立提取，测试驱动器读取已生成结果。未测同一在线模型边答复边提取、实际延迟、多轮上下文或日常宿主。一次小样本不能推断泛化准确率。

## Codex CLI 合成收尾

2026-12-23，Windows，Codex CLI 0.180.0-alpha.5。构建后单独执行 `node --test test/host/codex-closeout.mjs`，需 PATH 已有 codex。每个任务启动一个临时 home 内的 `codex exec --json --ephemeral` 进程，使用回环 HTTP 服务返回固定合成事实。服务丢弃请求正文，不使用真实模型、凭据或历史。测试只观察本次子进程的标准输出。

- [集成测试](../test/host/codex-closeout.mjs) 2/2。合成构建因遗漏前置条件返工，无用户纠正。两次运行均核验相同的结构化答复与真实 `turn.completed`。开启时调用一次，重复投递完成事件仍为一次，关闭时零次。未生成 Tailor 数据目录。
- [适配器](../src/closeout.ts)默认关闭，显式传入 true 才开启。每个单轮流绑定一个实例，收到开始事件后只暂存末条助手消息，完成时先关闭再复盘。`close()` 可中途丢弃，失败不重试。流结束时由调用方关闭。重复投递由测试注入。
- [状态测试](../test/closeout.test.mjs) 4/4，覆盖中途关闭、重入、不同任务、取消、缺失、畸形输入和异常。构建、类型检查通过，`npm test` 138/138，包含状态测试，另计上述 2 项宿主测试。
- 单轮内最多一次，有效输入且正常完成时一次。仅在合成驱动器中连接事件，未注册全局钩子。未验证真实模型提取、普通对话、多轮任务、其他宿主或进程重启后的去重。

## ZHE-11 L1

2026-12-23，Windows，Node.js 24.21.0。临时源码副本复用已有开发依赖，隔离 home、插件目标、缓存及构建产物，全程使用合成输入。

- `npm run build`、`npm run typecheck` 通过。`node --test test/reflection.test.mjs test/skill.test.mjs` 31/31，`npm test` 134/134，零跳过。定向用例包含在全套内。
- [复盘测试](../test/reflection.test.mjs) 27 项，01–09 覆盖显式反馈、规则执行、无纠正的干预和返工，10–16 覆盖复用与必要回归、中断、范围和变更，17–20 覆盖验证机会、质量、项目和自证。另测风险提升、停止条件、缺失信息、来源隔离、输入拒绝与真实 CLI 子进程。
- 对空目录和预置无效配置、事件与画像的合成目录执行预览，结果一致，目录与内容不变。另将[收尾协议](../skills/tailor/REFLECT.md)中的交付整理示例送入标准输入，得到 `work-fact`、C、R2、`preview`、`pending`，无操作授权。
- 未安装到真实宿主，未验证自动触发、真实语义提取和长期效果。未实现 L2+、画像建档或新写入链路。

## 双端 v0.3.0 实机验收

2026-12-23，Windows。两端起初均已退出。先在仓库外保存插件、构建、登记信息与先前差异，按文件核对 SHA-256。下文 T-32、T-33 中的 v0.2.0 为升级前观察。

- Antigravity App 2.42.0。旧版 v0.2.0 原目录与新版均通过严格校验。经单独授权，用标准位置 agy 1.6.2 的 plugin install 原位替换，列表显示 tailor v0.3.0、enabled 和 dashboard，19 个文件与本地插件一致。在隔离目录演练原位升级及回退，恢复后 19 个文件与旧备份一致。普通 install-ui 仍拒绝异版覆盖。
- DSH Desktop 0.3.0.0。desktop 已登记，Junction 指向仓库插件，包与构建已为 v0.3.0。保留链接与 profile，冷启动即加载新版。备份为当前磁盘版本。另从 ff93aeb 重建旧运行模块，隔离数据下通过 TAILOR_DIR 验证状态返回 v0.2.0，未在真实宿主执行降级。
- 分别从 Plugins 下的 Tailor 和 DSH 侧栏 Tailor 进入。每端使用独立的进程级 TAILOR_HOME。总览显示 2 条生效、1 条停用，快捷筛选分别命中 2/3 和 1/3，搜索「工具」命中 1/3，清除恢复 3/3。总览环图、分数及成长页均为 1 次复发 / 3 次纠正 = 33.3%。切换英文后保留规则原文，再切回简体中文。Tab 焦点框、右方向键、End 和 Home 切页正常。总览、规则、成长、健康和说明书页脚均完整可见，无输入条遮挡。
- 两端均通过滑块停用同一测试库内的合成规则，刷新确认后恢复，再刷新确认生效。各库新增一对停用与启用事件，无同步。健康页的两条目标漂移警告来自隔离数据与原同步目标的差异。正常退出后取消测试库覆盖，分别从真实侧栏只读复核默认数据，均为 v0.3.0，汇总一致且刷新时间推进。最终恢复两端关闭状态，宿主版本未变。未保存个人画面。

## T-34 三端开关与双语面板

用户已确认 Codex 的 Open Tailor 加载问题修复。用户随后实测中英文切换、规则停用和恢复，刷新后状态正确。三端 T-34 验收通过。

2026-12-23 Codex 设置页首次打开失败。日志显示资源地址带进程随机后缀，跨进程读取报 Resource not found。改用稳定的构建指纹，兼容旧地址并在刷新时更新开关凭证。安装版启动器分进程回放失败地址及新地址均成功，MCP 测试 12/12。重启后的设置页仍待实测。

2026-12-23 Windows 隔离规则库实测。Antigravity 官方目录副本已核对文件哈希，侧栏中英切换、停用和恢复通过。DSH Desktop 侧栏首次写入返回 403，增加桌面会话校验后重启，英文设置保留，停用、启用、刷新和切回中文通过。DSH 定向测试 7/7。Codex 已安装插件的启动命令实测返回双语资源并能启停。事件日志共三组停用和启用。Codex 设置页仍待人工点击确认。

2026-12-22 本地构建通过。全量测试首次 DSH 随机端口被 fetch 拒绝，重跑 104/104 通过。临时规则库覆盖旧规则、新增规则、过期请求、重复写入和事件失败回滚。DSH 同源路由、模拟组件及两端 MCP 桥接通过。Chrome 使用合成数据验证共用页面英文五页与开关。三端新版尚待实际安装和原生入口验收。

> 每次人工验收 / DSH 实测后追加一条；写清日期、环境、命令、结果、未验证项。
> 隐私：本文件中的个人规则文本、来源原话与个人绝对路径均已脱敏为示例/占位符；原始验收记录仅保留在本地规则库。
> 当前阶段：v0.1.0 已发布（2026-12-20/21，T-01–T-14 与 T-06/T-07 人工验收完成）；v0.2.0 已发布（2026-12-21，成长闭环 T-17–T-21）；v0.3 只读本地 Web 面板（`tailor ui`，T-22–T-24）、DSH 原生侧栏面板（`dsh-plugin/`，T-25）、Codex 原生面板（`codex-plugin/` + `tailor mcp`，T-26）与 Claude Code 原生面板（`claude-plugin/` + `tailor ui --json`，T-29）已实现并自验收/离线验证，待发布审批；T-15/T-16 属 V2 生态线，暂停待用户范围决策。

## 环境基线（2026-12-19 实测）

- 日期：2026-12-19
- Windows / Node / npm：Windows NT 10.0.26200.0 / Node v24.21.0 / npm 11.19.0
- DSH 版本与 profile：@deepseek-ai/dsh 0.3.0-rc.2，profile=desktop
- 使用的 `TAILOR_HOME`、目标文件：`%USERPROFILE%\.tailor`；`%USERPROFILE%\.dsh\AGENTS.md`

## 已通过

### 2026-12-19 — W1 自动测试（本地）

- `npm run build`：通过（`tsc`）。
- `node test/core.test.mjs`：9/9 通过。
- `node test/smoke.test.mjs`：2/2 通过。
- `node dist/cli.js --version`：输出 `0.0.0`；`node dist/cli.js --help` 输出命令列表。
- 说明：`npm test` 使用 `node --test test/*.test.mjs`；本机沙箱不允许 `node --test` 启动子进程（`spawn EPERM`），因此本地按文件直接运行测试文件。

### 2026-12-19 — CI（GitHub Actions）

- 推送 `b34d730` 后，工作流 `CI`（run 50504126818）成功：`test (20)`、`test (22)`、`test (24)` 三个 job 均 success。
- 结论：Node 20/22/24 下 `npm install`、`npm run build`、`npm test` 通过；本机沙箱中的 `spawn EPERM` 属本地限制。

### 2026-12-19 — W1 首胜（DSH 全局规则）

- `node dist/cli.js init` → 初始化 `%USERPROFILE%\.tailor`（config/rules/candidates/legacy/reports）。
- `node dist/cli.js import %USERPROFILE%\.codex\AGENTS.md` → 导入 legacy 包 `l-0001`（sha256 记录在本地 store 的 `legacy/l-0001.md` 中）。源文件未改动。
- `node dist/cli.js sync --target dsh --dry-run` → 输出将新增的受管区块，不写文件。
- `node dist/cli.js sync --target dsh` → 新建 `%USERPROFILE%\.dsh\AGENTS.md`，含受管区块（0 条 active 规则 + 1 个 legacy 包 `l-0001`）；该文件此前不存在，因此未生成 `.tailor.bak`。
- `node dist/cli.js sync --target dsh --check` → passed（无漂移）。
- DSH 加载验证：同步后，当前 DSH 会话随后把 `~/.dsh/AGENTS.md` 作为 workspace instructions 注入；其中 legacy 规则的可观察行为生效：回复前缀核验、Obsidian 记忆路由等已触发。新会话按 DSH 文档读取 `~/.dsh/AGENTS.md`。
- 结论：`import → sync → DSH 读取` 首胜链路通过。

### 2026-12-19 — 新规则路径（add → sync → DSH 重新加载）

- `node dist/cli.js add "<示例规则 A：先给结论，再列步骤>" --category workflow` → `Added r-0001 [global] workflow: ...`。
- `node dist/cli.js sync --target dsh --dry-run` → 预览含新规则的受管区块，不写文件。
- `node dist/cli.js sync --target dsh` → `Synced %USERPROFILE%\.dsh\AGENTS.md (1 rule(s), 1 legacy pack(s))`；因为是首次修改已存在的目标文件，生成备份 `%USERPROFILE%\.dsh\AGENTS.md.tailor.bak`。
- `node dist/cli.js sync --target dsh --check` → passed；`node dist/cli.js list` → `r-0001 [global] workflow active`。
- DSH 加载验证：同步后，当前 DSH 会话重新注入 `~/.dsh/AGENTS.md`，受管区块中出现 `### workflow` 下的 `- (r-0001) <示例规则 A：先给结论，再列步骤>`；新规则路径可用（规则文本已脱敏）。
- 结论：`add → sync → DSH 读取` 链路通过；受管区块外的内容保持不变，备份文件可回退。

### 2026-12-19 — 新会话生效验证（W1）

- 用户新开 DSH 会话（`session-76ae70cd…`，标题“明确项目下一步计划”，cwd 为 `<workspace>`）并提问“这个项目下一步做什么？”。
- 新会话的系统注入包含 `~/.dsh/AGENTS.md` 全文（Tailor 受管区块中含 `r-0001` 与 legacy `l-0001`）。
- 助手回复以“老大，结论：……”开头并先给结论、再给依据与步骤，说明 `r-0001` 在新会话生效。另观察到助手提到本机当时 GitHub 代理 `127.0.0.1` 不通、推送前需恢复网络；该会话只读、未改文件。
- 结论：`sync → 新会话自动加载 → 规则生效` 通过。

### 2026-12-20 — T-06 DSH skill 实现与安装（自动检查）

- `npm run build`：通过；`npm test`：15/15 通过（含新增 `test/skill.test.mjs` 4 项：安装/覆盖/默认路径/`candidate → confirm → sync` 协议路径）。
- 推送 `5ce79a4` 后，CI run `50510910590` 成功：`test (20)`、`test (22)`、`test (24)` 三个 job 均 success。
- `node dist/cli.js install-skill` → `Installed Tailor skill at %USERPROFILE%\.agents\skills\tailor`；`install-skill --force` 替换已安装副本并写入 `skill.installed` 事件。
- 技能文件 `skills/tailor/SKILL.md` 已同步当前 CLI 参数（`--source-agent dsh --source-quote`、`--quote --agent dsh`、`--conflicts-with`）、`install-skill` 用法、冲突降级与（T-07 完成后）显式裁决流程，以及 Windows PowerShell 下 `tailor.cmd` 提示。
- `npm link` 后 `tailor.cmd --version` 输出 `0.0.0`、`tailor.cmd --help` 正常；`npm link` 生成的 `tailor.ps1` 在本机 PowerShell 执行策略下被拒绝，因此技能文档提示改用 `tailor.cmd`。同时修复了 CLI 入口判断：通过 junction/symlink 调用时用 realpath 比较 `argv[1]` 与 `import.meta.url`。
- DSH 技能发现与加载：安装后 DSH 会话的技能目录列出 `tailor`（描述包含“记下来”“复盘”触发词）；在该会话调用技能成功，返回内容取自 `%USERPROFILE%\.agents\skills\tailor\SKILL.md`（base directory 为 `%USERPROFILE%\.agents\skills\tailor`）。
- 说明：T-06 的两条人工脚本（①“记下来”→确认→新会话生效；②“复盘”→多条候选→逐条确认/拒绝→sync）尚未在真实 DSH 会话中由用户触发；自动测试覆盖了候选→确认→同步与技能安装路径。

### 2026-12-20 — T-06 人工验收：「复盘」

- 用户发送 `复盘` 后，助手执行 `tailor.cmd --version`（`0.0.0`）与 `tailor.cmd list --json`（当时仅有 `r-0001`）。
- 助手从当前会话提取 3 条候选（均附原话，以下规则文本与原话已脱敏为示例）：`boundary`“<示例规则 B：涉及环境级改动时先说明并取得批准>”、`workflow`“<示例规则 C：按任务复杂度选择推理等级与协作方式>”、`communication`“<示例规则 D：提问时优先使用带选项的小窗口>”
- 通过 `ask_user_question` 逐条询问；用户对 3 条均选择「确认写入」；助手才执行 `tailor add … --source-agent dsh --source-quote …`，生成 `r-0002`、`r-0003`、`r-0004`。
- `tailor sync --target dsh` → `Synced %USERPROFILE%\.dsh\AGENTS.md (4 rule(s), 1 legacy pack(s))`；`tailor sync --target dsh --check` → passed；DSH 会话随后重新注入该文件，受管区块出现 3 条新规则。
- 未验证项：本轮没有冲突、没有事实/记忆请求，因此冲突裁决降级与事实拒绝未实测；「记下来」人工脚本待执行。

### 2026-12-20 — T-07 冲突检测与显式裁决（自动测试 + 临时环境人工演练）

- 自动检查：`npm run build` 通过；`npm test` 20/20 通过（新增 `test/conflict.test.mjs` 5 项：add 冲突未裁决报错、add `--keep-both`、add `--supersede` 停用旧规则并同步排除、candidate `confirm` 的 `--keep-both` / `--supersede` / 混合裁决、跨 scope 与无效目标拒绝）。
- 人工演练环境：DSH 会话内使用 `tailor.cmd`；临时 `TAILOR_HOME=<temp>\t07-manual-01\tailor`、`DSH_HOME=<temp>\t07-manual-01\dsh`，未触碰真实规则库与真实 `~/.dsh/AGENTS.md`。
- 场景一（keep-both）：`init` → `add "<示例规则 A：先给结论，再列步骤>" --category workflow` 得 `r-0001` → `candidate "<示例冲突规则：先列步骤再给结论>" --category workflow --quote "<示例原话 A>" --agent dsh --conflicts-with r-0001` 得 `c-0001` → `confirm c-0001` 无裁决退出 1，报 `Candidate c-0001 has unresolved conflicts (r-0001). Choose --supersede <ids> or --keep-both.` → `confirm c-0001 --keep-both` 得 `r-0002`，`Kept both r-0001 and r-0002.`，`conflict.decided` 事件含 `decision=keep-both`、`candidate_id=c-0001` → `sync --target dsh` 写入 2 条 active 规则，`--check` passed。
- 场景二（supersede）：新建 `c-0002`（`--conflicts-with r-0001`）→ `confirm c-0002 --supersede r-0001` 得 `r-0003`，输出 `Superseded r-0001 with r-0003 (old rule disabled, superseded_by=r-0003).`；`list --all --json` 中 `r-0001` 为 `disabled` 且 `superseded_by=r-0003`，`events.jsonl` 有 `rule.superseded` 与 `conflict.decided(decision=supersede)`；`sync` 后目标只含 `r-0002`/`r-0003`，旧规则被移除，生成 `.tailor.bak`，`--check` passed。
- 技能文件 `skills/tailor/SKILL.md` 已更新：冲突三选一（`--supersede` / `--keep-both` / 保留旧规则）、`--conflicts-with` 用法、跨 scope 视为优先级不传冲突 id；已通过 `tailor install-skill --force` 刷新安装副本。
- 未验证项：技能内 `ask_user_question` 的交互式冲突提问尚未在真实用户会话中触发；语义冲突仍由当前 agent 对照 `tailor list --json` 判断。

### 2026-12-20 — T-08 项目 scope 与项目同步（自动测试 + 真实项目）

- 自动检查：`npm run build` 通过；`npm test` 24/24 通过（新增 `test/project.test.mjs` 4 项，`test/core.test.mjs` 的项目同步期望已更新）。
- 自动测试覆盖：
  - 临时项目：全局规则 + 该项目规则写入受管区块，项目规则在后并带 `## Project rules (higher priority)` 与优先声明；其他项目规则、legacy 内容不进入；区块外手写内容原样保留；项目同步不改动全局目标文件。
  - 目标：`dsh`/`codex` → `<project>/AGENTS.md`；`claude-code` → `<project>/CLAUDE.md`。
  - `--dry-run` 不写文件；`--check` 首次报漂移退出 1、同步后通过；重复同步幂等（`Up to date`）；停用项目规则后再次同步会从区块移除。
  - 路径：正斜杠/尾斜杠与 Windows 大小写变体得到同一结果（`Up to date`）；缺失项目目录、未配对受管标记均报错且不写文件。
  - 全局同步不含任何项目规则；`sync.written` 事件包含 `scope: project`、`project_path`、`global_rules`、`project_rules`。
- 真实项目验收（Tailor 自身）：
  - `tailor.cmd list --json` 确认 `r-0005` 为 project scope，`project_path=<repo>`。
  - `tailor.cmd sync --target dsh --project "<repo>" --dry-run` 预览新区块。
  - 实跑后 `<repo>\AGENTS.md` 原有手写内容保留，末尾追加受管区块：4 条全局规则 + `r-0005`，项目规则位于 `## Project rules (higher priority)` 下；生成备份 `AGENTS.md.tailor.bak`（已被 `.gitignore` 忽略）。
  - `--check` 输出 `Sync check passed`；再次执行输出 `Up to date`；`r-0005` 未进入全局 `%USERPROFILE%\.dsh\AGENTS.md`。
  - 当前 DSH 会话随后收到 `GitHub\tailor\AGENTS.md` 的更新注入，区块含 `r-0001`–`r-0004` 与 `r-0005`，说明项目文件被 DSH 读取。
  - 已运行 `tailor.cmd install-skill --force` 刷新技能，使项目级新规则同步指引进入已安装副本。
- 未验证项：真实 Codex / Claude Code 项目会话；非 Windows 平台的路径大小写/符号链接行为。

### 2026-12-20 — T-09 Codex 与 Claude Code 适配器 + 文件级验证

- 自动检查：`npm run build`、`npm run typecheck` 通过；直接运行全部 6 个测试文件共 29/29 通过（新增 `test/adapters.test.mjs` 5 项；`smoke` 2、`core` 9、`skill` 4、`conflict` 5、`project` 4、`adapters` 5）。
- 夹具覆盖范围：
  - `codex` 全局默认 `~/.codex/AGENTS.md` 与 `CODEX_HOME` 覆盖、`--dry-run` 可读 diff、`--check` 漂移/通过、首次备份 `.tailor.bak`、手写内容保留、幂等、源路径等于目标时跳过 legacy（不重复注入）、未确认候选排除。
  - `claude-code` 全局默认 `~/.claude/CLAUDE.md` 与 `CLAUDE_CONFIG_DIR` 覆盖、保留并注入 Codex legacy、源路径等于自身 `CLAUDE.md` 时跳过对应 legacy、`config.json` 的 `targets.<name>.global_path` 覆盖。
  - 项目级 `codex`（`<project>/AGENTS.md`）与 `claude-code`（`<project>/CLAUDE.md`）均保留手写内容、生成 `.tailor.bak`、隔离其他项目与全局 legacy、支持 `--dry-run` / `--check` 且重复同步幂等。
  - `codex` 与 `claude-code` 遇到未配对受管标记均报错且不改文件、不生成备份。
- 实时环境核验：`Get-Command codex, claude -ErrorAction SilentlyContinue` 无结果（两个 CLI 均不在 PATH）。
- 未验证项：真实 Codex 会话（待订阅 Plus 并安装 CLI 后补测）、真实 Claude Code 会话（待本机安装 CLI 后补测）。

### 2026-12-20 — T-10 `tailor doctor` 与同步校验

- 自动检查：`npm run build`、`npm run typecheck` 通过；直接运行全部 7 个测试文件共 34/34 通过（新增 `test/doctor.test.mjs` 5 项）。
- 覆盖场景：干净已同步数据退出 0 且不修改任何文件；未初始化目录退出 1；损坏 JSON frontmatter、重复 ID、缺失字段、非法枚举、非法 legacy sha256、损坏 `events.jsonl` 行均报 error 并退出 1；重复规范化文本、超长规则（> 300 字符）、未裁决候选冲突报 warning；断链 `superseded_by` 与候选断链冲突报 error；目标缺失/漂移报 warning、未配对标记报 error；受管区块 ≥ 48KB 告警、> 64KB 报错并退出 1；支持人类可读与 `--json` 输出。
- 限制：仅在临时目录测试，未改动真实 `~/.tailor` 或真实目标文件。

### 2026-12-20 — T-11 `tailor report` 规则周报

- 自动检查：`npm run build`、`npm run typecheck` 通过；直接运行全部 8 个测试文件共 37/37 通过（新增 `test/report.test.mjs` 3 项）。
- 覆盖场景：空初始化库可生成可读 Markdown 与 `--json` 并含“不衡量遵守率/违规率”声明；构造 7 天事件窗口与窗外旧事件校验各项活动计数、分类分布、待处理候选、legacy 包与同步目标最近写入（窗外最近写入仍可见，`writes_in_window` 独立计数）；`--out` 写入文件并记录 `report.generated` 事件；非法 `--days`（`0`、`-5`、`abc`、`1.5`）退出 1。
- 已提交合成示例报告：`docs/examples/weekly-report.md`（无个人路径或真实规则库数据）。

### 2026-12-20 — T-12 文档、示例与发布前本地检查

- 已完成 `README.md`、`README.zh-CN.md`、`CONTRIBUTING.md`、issue/PR 模板、`docs/examples/rule-sample.md`、`docs/examples/weekly-report.md`、`docs/examples/demo.ps1`。
- 端到端演示验收：`powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1` 在隔离临时目录运行，退出码 0（`init → add → candidate → confirm → project add → sync → dry-run → doctor passed → report`）。
- 已核对 `LICENSE`（MIT）、`.gitignore`（已忽略 `dist/`、`node_modules/`、`.tailor/`、`*.tailor.bak`、`.backups/`、`.env*`）、`.github/workflows/ci.yml`（存在）与 `skills/tailor/SKILL.md`。
- 用户批准后已执行（2026-12-20）：`package.json` 等版本升至 `0.1.0`、创建 `v0.1.0` tag、`git push`；GitHub Release 页面于 2026-12-21 创建（见下方 v0.1.0 发布记录）。

### 2026-12-20 — T-13 `tailor profile` 个人 AI 说明书

- 自动检查：`npm run build`、`npm run typecheck` 通过；全部 9 个测试文件共 39/39 通过（新增 `test/profile.test.mjs` 2 项）。
- 覆盖场景：按分类输出全局 active 规则与来源统计（correction/manual/quoted）；排除 disabled、candidate 和 project 规则；支持 `--out` 与 `--json`；空库输出正常；声明非完整 memory/fact profile。

### 2026-12-20 — T-14 `tailor card` 通用规则卡导出

- 自动检查：`npm run build`、`npm run typecheck` 通过；全部 10 个测试文件共 41/41 通过（新增 `test/card.test.mjs` 2 项）。
- 覆盖场景：默认仅导出全局 active 规则，不含来源原话、规则 ID、候选、停用规则或其他项目规则；`--project` 附加该项目 active 规则并声明优先；缺失项目目录退出 1；支持 `--out`；空库输出正常。
- 已在 `README.md` / `README.zh-CN.md` 说明“这是 V2 网页集成的雏形，不是集成本身”。

### 2026-12-20 — T-06 人工验收：「记下来」（真实 DSH 会话，示例原话演练）

- 用户确认用示例原话演练，原话：`<示例原话 E：记下来……>`（已脱敏）；先执行 `tailor.cmd --version`（`0.0.0`）与 `tailor.cmd list --json`，确认与既有示例规则无重复、无冲突。
- 助手用 `ask_user_question` 展示候选（文本「<示例规则 E：引用文件时注明完整路径与行号>」、分类 `output`、作用域 `global`、来源原话）并给出「确认写入 / 存为候选稍后定 / 不保存 / 修改文本」；用户选择「确认写入」后才执行写入。
- `tailor.cmd add "<示例规则 E：引用文件时注明完整路径与行号>" --category output --scope global --source-agent dsh --source-quote "<示例原话 E：记下来……>"` → `Added r-0006 [global] output`。
- `tailor.cmd sync --target dsh` → `Synced %USERPROFILE%\.dsh\AGENTS.md (5 rule(s), 1 legacy pack(s))`，生成备份 `%USERPROFILE%\.dsh\AGENTS.md.tailor.bak`；`tailor.cmd sync --target dsh --check` → passed；`tailor.cmd show r-0006 --json` 记录来源原话；DSH 随后重新注入该文件，受管区块 `### output` 出现 `- (r-0006) <示例规则 E：引用文件时注明完整路径与行号>`。
- 结论：未确认不写入、确认后 `add → sync → DSH 加载` 真实链路通过。

### 2026-12-20 — T-07 交互式冲突提问验收（临时环境，supersede）

- 在真实 DSH 会话中用 `ask_user_question` 向用户展示旧规则 `r-0001`「<示例规则 A：先给结论，再列步骤>」与冲突候选「<示例冲突规则：先列步骤再给结论>」，选项为「新规则取代旧规则（--supersede）」「两条都保留（--keep-both）」「保留旧规则（不写入）」「跳过」；用户选择「新规则取代旧规则（--supersede）」。
- 演练环境：`TAILOR_HOME=%TEMP%\tailor-t07-accept-20261220-211105\tailor-home`、`DSH_HOME=%TEMP%\tailor-t07-accept-20261220-211105\dsh-home`，未触碰真实规则库与真实 `%USERPROFILE%\.dsh\AGENTS.md`。
- 命令链：`tailor.cmd init` → `add "<示例规则 A：先给结论，再列步骤>" --category workflow --source-agent dsh --source-quote "<示例原话 A>"`（`r-0001`）→ `candidate "<示例冲突规则：先列步骤再给结论>" --category workflow --quote "<示例原话 B>" --agent dsh --conflicts-with r-0001`（`c-0001`）→ `confirm c-0001 --supersede r-0001`。
- 结果：`Confirmed c-0001 as r-0002 [global] workflow`；`Superseded r-0001 with r-0002 (old rule disabled, superseded_by=r-0002)`；`list --all --json` 中 `r-0001` 为 `disabled`、`superseded_by=r-0002`，`r-0002` 为 `active`；`events.jsonl` 含 `rule.superseded` 与 `conflict.decided`（`decision=supersede`、`conflict_id=r-0001`、`new_rule_id=r-0002`、`candidate_id=c-0001`）。
- `tailor.cmd sync --target dsh` 只写入 `r-0002`（1 rule），`tailor.cmd sync --target dsh --check` → passed。
- 未改变项：真实 `~/.tailor` 与真实 `~/.dsh/AGENTS.md` 在本次演练中未写入。

### 2026-12-20 — v0.1.0 版本升级与发布

- 版本从 `0.0.0` 升至 `0.1.0`：`package.json`、`package-lock.json`（两处）、`src/index.ts`、`src/types.ts`。
- `npm run build`、`npm run typecheck` 通过；直接运行全部 10 个测试文件共 41/41 通过；`docs/examples/demo.ps1` 退出码 0；`node dist/cli.js --version` 与 `tailor.cmd --version` 输出 `0.1.0`。
- 提交与标签：`node scripts/checkpoint.mjs "release: v0.1.0"`（本地 commit + `backup/...` tag + bundle）；创建 annotated tag `v0.1.0`；使用 `git -c http.proxy=http://127.0.0.1:10808 push --follow-tags origin main` 推送（未修改 git 全局代理配置）。
- 隐私清理：公开发布前已把 `docs/ACCEPTANCE.md` 中的个人绝对路径替换为 `%USERPROFILE%` / `<repo>` / `<temp>` / `<workspace>`；本版再次把个人规则文本、来源原话与残留路径脱敏为示例/占位符。
- GitHub Release 页面（2026-12-21 创建）：<https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.1.0>，非 draft、非 prerelease、已设为 Latest；使用本机已存的 GitHub 凭据经 API 创建（本机无 `gh` CLI，未修改 git 全局代理配置）。推送触发的 CI run 9（`50629713043`，head `2dd700a`）状态 `completed`、`conclusion=success`。

### 2026-12-21 — v0.2 成长闭环（T-17–T-21）：自动验证 + 真实会话人工验收

- 自动检查：`npm.cmd run build`、`npm.cmd run typecheck` 通过；`npm.cmd test` 直接运行 13 个测试文件 55/55 通过（新增 `test/correction.test.mjs` 4 项、`test/growth.test.mjs` 4 项、`test/prune.test.mjs` 6 项；旧 41 项不回归）；`docs/examples/demo.ps1` 退出码 0（输出含 Growth 区：Corrections 0、Recurrence rate `no data`、Previous window `no baseline`、Prune Summary 全 0），临时 demo 目录保留在 `%TEMP%\tailor-demo-7a5e07a3`。
- 技能刷新：`tailor.cmd --version` → `0.1.0`；`tailor.cmd install-skill --force` → `Replaced Tailor skill at %USERPROFILE%\.agents\skills\tailor.`。核验安装副本 `%USERPROFILE%\.agents\skills\tailor\SKILL.md` 第 3/27/34/35/77/83/87 行含新描述、“Recording a correction never changes rules.”、两条 `tailor correction ...` 流程、复发规则三选一与 `## Flow D — weekly review ("周报")`；DSH 技能目录随后刷新出新的 `tailor` 描述（含 correction 与周报）。
- 真实会话人工验收（真实 `%USERPROFILE%\.tailor`，未触碰规则文件与同步目标）：
  - `tailor.cmd list --json` → 6 条 active 规则（`r-0001`–`r-0006`；`r-0005` 为 project）。
  - `tailor.cmd correction "这次回复又没有先给结论" --agent dsh --source session` → `Recorded correction (rule: none, agent: dsh, source: session).`（exit 0）——新纠正事件。
  - `tailor.cmd correction "你又没先给结论，直接列步骤了" --rule r-0001 --agent dsh --source session` → `Recorded correction (rule: r-0001, agent: dsh, source: session).`（exit 0）——命中 active 规则 `r-0001` 的复发事件。
  - `tailor.cmd report --days 7`（exit 0）Growth 区输出：`Corrections recorded in window: 2`；`Recurrences (correction matched an active rule id): 1`；`Recurrence rate: 1/2 = 50.0%`；`Previous window: no baseline`；`### Top Recurring Rules` 含 `**r-0001** x1 (active) [global] \`workflow\`: <示例规则 A：先给结论，再列步骤>`；`### Prune Summary` 四桶计数均为 0；并含口径声明（不扫会话日志、不代表遵守率）。
  - `tailor.cmd prune`（exit 0）输出 `Read-only suggestions...` 与阈值（`recurrence >= 2`、`stale candidates > 30 day(s)`、`near-duplicate Jaccard >= 0.75`、`active rules > 50`、`dsh block warning >= 52429 bytes`）；四桶均 `_No suggestions._`（1 次复发低于 ≥2 阈值）；`tailor.cmd prune --json` 结构化输出 `high_recurrence` / `pending_candidates` / `near_duplicates` / `budget` 的 `items` 均为空数组。
  - 只读与边界：`tailor.cmd doctor` exit 0，Store 仍为 6 条规则（6 active、0 disabled）、0 候选、1 legacy、21 条事件（含本次 2 条 correction）；report 的 Sync Targets 最近写入仍为 2026-12-20（验收未触发 sync）；纠正原话只写入本地 `events.jsonl`，未进入同步目标文件。
- 未验证项/限制：复发率只基于显式记录的事件，漏记不进分母、重复记录虚增分母，不扫日志、不是遵守率；`--rule` 必须指向 active 规则；真实 Codex / Claude Code 会话仍待对应 CLI 与真实使用；非 Windows 未人工验收。
- 发布：经用户批准后已执行（2026-12-21）：版本号升至 `0.2.0`、提交、创建并推送 `v0.2.0` tag、创建 GitHub Release 页面；记录见下方“v0.2.0 发布记录”。

### 2026-12-21 — v0.3 只读本地 Web 面板（`tailor ui`）：自动验证 + 真实进程验收

- 自动检查：`npm.cmd run build`、`npm.cmd run typecheck` 通过；`node --test test/ui.test.mjs` 5/5 通过；全量 `node --test test/*.test.mjs` 14 个测试文件 60/60 通过（新增 `test/ui.test.mjs` 5 项，旧 55 项不回归；新增 `src/ui.ts`、`src/ui-page.ts`，`src/cli.ts` 增加 `ui` 命令）；`docs/examples/demo.ps1` 退出码 0（临时目录 `%TEMP%\tailor-demo-fe63debd`）；`git diff --check` 通过。
- 真实进程验收（临时 store，真实 `~/.tailor`、`~/.dsh` 等未触碰）：临时根 `%TEMP%\tailor-ui-accept-426804a764bf497cb880b2bcbdacc05c`（`tailor-home` / `user-home`）。种子数据：`init` → `add r-0001`（workflow）→ `add r-0002`（communication）→ `disable r-0002` → `candidate c-0001`（quote `make it concise`，agent `dsh`，category `output`）→ `correction "brief answers please" --rule r-0001 --json` → `import legacy.md` → `sync --target dsh`（`events.jsonl` 共 8 条事件）。
  - `node dist/cli.js ui --port 0`（在 `<repo>`）→ stdout：`Tailor UI is running at http://127.0.0.1:14072`、`Data home: %TEMP%\tailor-ui-accept-426804a764bf497cb880b2bcbdacc05c\tailor-home`、`Read-only panel; press Ctrl+C to stop.`；stderr 为空。
  - `GET /` → 200 `text/html; charset=utf-8`，44612 字节，含标题“只读仪表盘”，页面无外部脚本标签；提取内联客户端脚本 31814 字节，`node --check` 通过。
  - `GET /api/state` → 200，`version=0.2.0`、`home` 为临时 home、`counts`：`active_rules=1`、`disabled_rules=1`、`candidates=1`、`legacy=1`、`events=8`；`rules=2`、`candidates=1`、`legacy=1`、`report.growth`：`corrections_total=1`、`recurrences=1`、`recurrence_rate=1`、`sync_targets=1`、`doctor.ok=true`、`findings=0`、`profile.totals.active_global_rules=1`。
  - 二次启动复核边界：`GET /nope` → 404；`POST /api/state` → 405 `Allow: GET`；`Host: evil.example` → 400；正常 `GET /api/state` → 200；home 文件哈希前后 6/6 一致（diff=0）；`ui.err.log` 为空。
- 未验证项/限制：无头环境只做 HTTP/JSON/内联脚本语法核验，未在真实浏览器中人工点击走查（本机浏览器无 CDP 调试端口）；页面只读、只绑 `127.0.0.1`、无鉴权/远程访问、无自动刷新；写操作面板、规则包界面、DSH 插件/桌面壳仍属后续范围（见 `docs/PLAN.md` §12.1）。
- 发布：未改版本号（仍 `0.2.0`）、未打 tag、未推送；待用户发布审批。

## 未实测 / 已知限制

- `npm test` 曾在本机沙箱因 `spawn EPERM` 失败（测试断言本身通过）；CI 已用 Node 20/22/24 验证 `npm test` 通过（run 50504126818；v0.1.0 推送后的 run 9 亦通过）；2026-12-21 v0.2 回归中本机 `npm.cmd test` 直接运行 13 文件 55/55 通过。
- 真实 Codex 会话（规则同步目标）：`tailor sync --target codex` 仍仅完成文件级单测，尚未用真实 Codex CLI 会话验证规则同步生效。Codex 桌面版的只读 MCP 面板已实机验证（T-26，见上）。
- 真实 Claude Code 会话：当前环境 `claude` 不在 PATH；`tailor sync --target claude-code` 仅完成文件级单测。
- DSH 当前会话是否“实时热加载”未精确测量；本次观察到同步后当前会话被重新注入该文件，跨会话按 DSH 文档为新会话生效。
- 非 Windows 平台：未做人工验收。
- 已实现：`doctor`、`report`、`profile`、`card`（2026-12-20）；v0.2 成长闭环 T-17–T-21（2026-12-21，已发布 v0.2.0）；v0.3 只读本地 Web 面板 T-22–T-24（`tailor ui`）、只读 DSH 原生侧栏面板 T-25（`dsh-plugin/`）、只读 Codex 原生面板 T-26（`codex-plugin/` + `tailor mcp`，2026-12-21）与只读 Claude Code 原生面板 T-29（`claude-plugin/` + `tailor ui --json`，2026-12-22），待发布审批；T-15 / T-16 属 V2 生态线，待范围决策（尚未开始）。
- 只读 Web 面板的无头验收覆盖 HTTP/JSON/脚本语法与只读边界，未做真实浏览器视觉走查；面板无鉴权，必须保持只监听 `127.0.0.1`。DSH 原生面板与 Codex 原生面板均已做窗口级实机点击验证（见下文）；自动测试不覆盖 DSH / Codex 渲染器本身。
- v0.2 指标局限：纠正复发率依赖 skill/CLI 记录完整度，漏记的纠正不进分母、重复记录会虚增分母，不扫描会话日志、无法估计遗漏率、不代表 AI 遵守率。
- 项目同步的 Codex / Claude Code 目标仅完成文件级单测与临时项目测试；真实会话待对应 CLI 可用后补测。
- T-06「记下来」与 T-07 技能侧交互式冲突提问已于 2026-12-20 补齐（见上）；`tailor install-skill` 已实现，`tailor` 通过 `npm link` 在 PATH 上，PowerShell 下使用 `tailor.cmd`。
- 本机 `npm test`（`node --test`）在 2026-12-21 v0.2 回归中已可直接运行（13 个测试文件 55/55 通过）；此前受限记录保留在上文。

### 2026-12-21 — v0.2.0 发布记录

- 发布提交：`07deae9`（`release: v0.2.0`）；备份 tag `backup/20261221-205856`；bundle `.backups/tailor-20261221-205856.bundle`。
- 版本号：`0.2.0`（`package.json`、`package-lock.json`、`src/index.ts`、`src/types.ts`）；`node dist/cli.js --version` 输出 `0.2.0`。
- 发布前验证：`npm.cmd run build`、`npm.cmd run typecheck` 通过；`node --test test/*.test.mjs` 13 文件 55/55 通过；`docs/examples/demo.ps1` 退出码 0（临时目录 `%TEMP%\tailor-demo-354a6f04`）；`git diff --check` 通过。
- Tag 与推送：`v0.2.0`（annotated）→ `2544a1e1...`，`main` → `07deae9`；push 使用一次性 `git -c http.proxy=http://127.0.0.1:10808 push`，未修改全局 git 代理配置。
- GitHub Release：<https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.2.0>（ID 491215799，非 draft / 非 prerelease / Latest）。
- CI：push 触发 workflow run [50805892777](https://github.com/zzzzzyyyovo318239918-cyber/tailor/actions/runs/50805892777)，状态 completed / success。

### 2026-12-21 — v0.3 DSH 原生侧栏面板入口验收（T-25）

- 范围：新增 `dsh-plugin/`（`dsh-tailor-panel`，bundle patch 条目 `id: tailor-panel`）与 `test/dsh-plugin.test.mjs`；只读、零新增依赖、无前端构建；侧栏 `sidebar.panellist` 注册 `Tailor`（`id: tailor`，`order: 20`），`main` keyed slot 注册 `key: tailor` 原生 React 面板，复用 `dist/ui.js` 的 `buildUiState` 与同一套五标签仪表盘。
- 自动化：`node --test test/dsh-plugin.test.mjs` 5/5 通过（manifest/locale/icon/客户端静态检查、slot 注册与 `webServer.register`、`resolvePluginOptions`、`GET /tailor-dsh/api/state` 与 `/health`、405/404、只读快照、未初始化 home/缺 build 的友好错误）；`npm.cmd run build`、`npm.cmd run typecheck` 通过；全量 `node --test test/*.test.mjs` 15 个文件 65/65 通过。
- 安装：经 DSH 插件管理器 `install_bundle` 安装本地 `dsh-plugin` 目录，返回 `stage: enable`、`enabled: true`、`application: applied`；profile 由插件管理器维护，未手改。`cordis_inspect` 确认 `sidebar.panellist` 有 `{id: 'tailor', order: 20, active: true}`、`main` 有 `{key: 'tailor', active: true}`。
- 实机验收（DSH 桌面窗口，profile `desktop`）：侧栏出现 `Tailor` 入口；点击后 `main` 面板显示「Tailor — Make every AI suit you · 个人 AI 规则层 · 只读仪表盘」、版本 `v0.2.0`、`刷新数据` 按钮以及五个标签「总览 / 规则 / 成长 / 健康 / 说明书」；总览显示生效规则 6、已停用 0、待定候选 0、窗口内纠正 2、复发率 50.0%（1 次复发 / 2 次纠正）、事件总数 21（含 0 条损坏行）；成长快照 `2 / 1 (50.0%)`、上一等长窗口 `无基线`、Top 复发 `r-0001` ×1；健康摘要 `doctor 正常 / 错误 0 / 警告 1`、prune 四桶均为 0；数据与 CLI `list` / `report` / `doctor` 一致。
- 路由与边界：DSH Web 端口 7076 对未鉴权直连请求（如 `/tailor-dsh/api/health`）返回 401，说明宿主鉴权仍生效；面板通过浏览器内同源 `GET /tailor-dsh/api/state` 取数。插件路由仅 GET，未提供任何写接口；自动测试确认 state 只读快照前后 store 文件无变化。
- 已知限制：面板依赖 Tailor 仓库已构建的 `dist/ui.js`，且需插件目录父级为 Tailor 仓库（或用插件配置 `tailorDir` / 环境变量 `TAILOR_DIR` 指定）；DSH 插件依赖 DSH 的 bundle patch 与 `webServer` 服务（当前 DSH 0.3.x）；自动测试不启动 DSH 渲染器，实机验证通过 CUA 截图完成。

### 2026-12-21 — v0.3 Codex 原生面板入口验收（T-26）

- 范围：新增 `src/mcp.ts`（`tailor mcp` stdio MCP server，工具 `tailor.open` / `tailor.refresh`，HTML 资源 `ui://tailor/dashboard/<fingerprint>`，MCP Apps bridge）、`src/cli.ts` 的 `mcp` 命令、`src/ui-page.ts` 的 `window.__tailorLoadState` 钩子；新增 `codex-plugin/`（本地市场 `tailor-local`、插件 `tailor`、`.mcp.json` 启动 `cmd.exe /d /s /c tailor.cmd mcp`、图标、README）与 `test/mcp.test.mjs`。只读边界不变：MCP 只有只读工具与一个 HTML 资源，无写工具、无网络回连、无外部资源/CDN、无新增依赖、无前端构建。
- 自动化：`npm.cmd run build`、`npm.cmd run typecheck` 通过；`node --test test/mcp.test.mjs` 7/7 通过（initialize、tools/list、tools/call + resources/read、只读与错误路径、内嵌状态页面、stdio 传输、CLI 入口）；全量 `node --test test/*.test.mjs` 72/72 通过；`docs/examples/demo.ps1` 退出码 0。
- 安装（经 Codex 插件管理器，不手改 profile/config）：`codex.exe plugin marketplace add "<repo>\codex-plugin" --json` → `marketplaceName: tailor-local`；`codex.exe plugin add tailor@tailor-local --json` → `pluginId: tailor@tailor-local`、`version: 0.2.0`、`installedPath: %USERPROFILE%\.codex\plugins\cache\tailor-local\tailor\0.2.0`、`authPolicy: ON_INSTALL`；`codex mcp list --json` 显示 `tailor` enabled（stdio、`cmd.exe`、`/d /s /c tailor.cmd mcp`）。Codex 桌面版 `26.1215.5372.0`（`OpenAI.Codex_26.1215.5372.0_x64__2p2nqsd0c76g0`）。
- 握手排查：首次在 Codex 侧栏 更多 → Open Tailor 出现 `Open Tailor 响应超时`（The app didn't finish initializing within 5 seconds）。经 `.debug-mcp.log`（临时调试，已删除）确认 `tailor mcp` 正常处理 `initialize` / `tools/list` / `resources/read` / `tools/call`；补上 `ui/initialize` 请求中的 `protocolVersion: "2025-06-18"`、确认 `ui/notifications/initialized` 发送后握手成功。另发现 Codex 按 resource URI 缓存 MCP App HTML，导致移除旧 HTML 后仍显示旧页面；改为 `ui://tailor/dashboard/<sha256(VERSION + UI_PAGE + bridgeScript)[:12]>` 后重建即自动失效旧缓存。
- 实机验收（Codex 桌面版窗口，`Codex` 模式）：侧栏 更多 → **Open Tailor** 打开 `Tailor` 标签页，只读仪表盘显示 `v0.2.0`、生效规则 7、已停用 0、待定候选 0、窗口内纠正 3、复发率 33.3%（1 次复发 / 3 次纠正）、事件总数 24（含 0 条损坏行）、doctor 正常（错误 0 / 警告 1）；数据与 `tailor list` / `report` / `doctor` 一致。点击 `规则` 标签显示 7/7 条规则与搜索/scope/category/state 筛选；点击 `刷新数据` 后数据生成时间由 `2026-12-21 23:33:47` 更新为 `23:34:14`。页面通过 MCP Apps bridge 调 `tailor.refresh` 取数，无直接网络请求。
- 底部适配（2026-12-21 23:49 复核）：Codex 宿主会在全局入口面板底部叠加其聊天输入条；面板在 iframe 内嵌时自动加 `embedded` 类，`.embedded .app` 增加底部安全间距（默认 120px，移动端 112px，可叠加 `--host-safe-bottom` 与 `safe-area-inset-bottom`），页脚不再被输入条遮挡。重新构建后 Codex 按新 `UI_PAGE` 指纹加载新 URI；回到页面底部（End）确认页脚“只读面板 · 不会修改规则……”完整显示在输入条上方。`node --test test/mcp.test.mjs` 7/7、全量 72/72 通过。宿主聊天输入条本身属于 Codex 窗口 UI，跨源 iframe 无法隐藏，只能避让。
- 入口切换为 settings（2026-12-22 00:12 复核）：用户反馈“Tailor 界面仍有聊天输入条”后，确认该输入条是 Codex `global` entrypoint 主界面的固定宿主 UI（`showComposerInFullWidth` 与远程配置 `KXCj` 不对本地插件开放），跨源 iframe 无法隐藏。因此将 `tailor.open` 的 `_meta["openai/ui"].entrypoints` 改为 `[{type:'settings', searchTerms:['tailor','rules','dashboard']}]` 并移除 `global`；重建并重启 Codex 后，“更多”菜单不再出现 Open Tailor。通过 Codex **插件管理 → Tailor → 打开设置**（插件设置页显示 `Open Tailor` 设置项与「打开设置」按钮）进入 settings 界面：仪表盘显示 `v0.2.0`、7 条生效规则、3 次窗口内纠正、33.3% 复发率、24 条事件，五个标签与 `刷新数据` 正常；按 End 滚到底确认页脚“只读面板 · 不会修改规则……”完整显示，页面底部无任何聊天输入条。`node --test test/mcp.test.mjs` 7/7、全量 72/72 通过。
- 已知限制：入口位于 Codex **插件管理 → Tailor → 打开设置**（settings 界面），不是侧栏「更多」固定项；需 `tailor.cmd` 在 PATH 且仓库已 `npm run build`；资源 URI 随构建内容变化，升级后首次打开由 Codex 重新读取；自动测试不启动 Codex 渲染器，实机验证通过 CUA 截图完成；Codex 的 `tailor sync --target codex` 仅完成文件级单测（真实 Codex CLI 会话未测）。

### 2026-12-22 — v0.3 Claude Code 原生面板入口（T-29，离线验证）

- 范围：新增 `tailor ui --json`（`src/cli.ts` 的 `cmdUi` + `src/ui.ts` 的 `buildUiState` 复用：把与 `GET /api/state` 相同的只读 `UiState` 以单个 JSON 文档打印后退出 0，不启动服务、不写文件；要求 store 已初始化；不能与 `--port` 组合；帮助文本与 `test/ui.test.mjs` 同步）；新增 `claude-plugin/`（本地 Claude Code 插件市场 `tailor-local`、插件 `tailor` 0.2.0、`.claude-plugin/marketplace.json`、`plugins/tailor/.claude-plugin/plugin.json` + `icon.png`、`hooks/hooks.json`、`hooks/register.js`、`tests/tailor.test.ts` + 脱敏夹具 `tests/fixtures/state.ts`、`README.md` 与 `claude-plugin/README.md`）。只读边界不变：mods 面板只运行 `tailor ui --json` 并渲染宿主 Pane 元素，无写操作、无网络请求、无遥测、无新增依赖、无前端构建；不改 `~/.claude` 配置或插件缓存。
- 自动化（Tailor）：`npm.cmd run build` 通过；`npm test`（`node --test test/*.test.mjs`）82/82 通过，其中 `test/ui.test.mjs` 覆盖 `ui --json`（输出等于 `buildUiState`、退出码 0、不启动服务、不与 `--port` 组合）。夹具由真实 `ui --json` 输出脱敏生成（用户目录替换为示例占位符、时间固定为示例时间），测试使用 `claude-code/testing` 的 `test` / `expect`、假 `tailor` 进程 stub 与 Pane 绘制树断言，不碰真实 home。
- 自动化（宿主）：Claude Code CLI `2.1.355` 装到临时目录（未装到全局、未改 PATH/系统设置）后，`claude plugin validate claude-plugin/plugins/tailor` 通过（exit 0；hooks 报告为 `session.start`、`command.run{command=tailor}`、`ui.render{component=Pane}`，调用 `$.command.register`、`$.process.run`、`$.ui.invalidate`、`$.ui.open`、`$.ui.resolve`；目录检查无待处理项）；在 `claude-plugin/plugins/tailor` 下 `claude plugin test` 9/9 通过（0 fail，0.47s）：`/tailor` 命令注册、`command.run` 调用 `['tailor','ui','--json']` 并打开 `{id:'tailor-pane',title:'Tailor',focus:true,closeOnEscape:true}`、terminal 与 desktop 两种 surface 下五个标签渲染、规则页搜索/清空与 scope/category/state 过滤、读取失败（exit 1）显示原因并可在重试后恢复、非法 JSON 报错、Windows `tailor` 启动失败回退 `cmd.exe /d /s /c tailor.cmd ui --json`、两条启动路径都失败时提示缺少 Tailor CLI。测试无需 Claude 账号、登录会话或网络。
- 安装路径（写入文档，未安装到全局）：本地市场 `<repo>\claude-plugin` 经 `claude plugin marketplace add` 添加后 `claude plugin install tailor@tailor-local` 安装（或 `/plugin` 菜单），单次试用 `claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"`；会话内输入 `/tailor` 打开只读 Pane，按键 `1`–`5` 切换标签、**刷新数据** 重新运行 `tailor ui --json`、**Esc** 把焦点还给输入框。需要 `tailor` 在 PATH；终端 v2.1.287+、Desktop Code 标签页 v2.1.286+、VS Code 扩展聊天面板 v2.1.299+（不拉取 feature flags 时 v2.1.304+）；`claude -p` / Agent SDK 运行 hooks 但不绘制，Desktop WSL/SSH 会话不显示，`disableAllHooks` / `allowManagedModsOnly` 停用 mod。
- 未验证项：真实登录的 Claude Code 交互会话中的 Pane 视觉渲染——本机没有 Claude 订阅，无法进入可交互会话；以上仅覆盖宿主自带 mods 测试工具链与静态校验，不替代真机视觉验收。真实 `tailor sync --target claude-code` 会话仍仅有文件级夹具。已验证：Tailor 构建与 82/82 测试、宿主 `plugin validate` 与 `plugin test` 9/9。

### 2026-12-22 — T-29 补充：提示符上方可见入口按钮（离线验证）

- 触发：用户反馈“为什么不是像 DSH、Codex 有个进入的按钮”。查 mods 文档与 `claude-code.d.ts` 类型声明：Claude Code 的 mods 没有 DSH 式侧栏条目或 Codex 式 settings entrypoint；入口只有 `/` 命令列表里的自定义命令和 `ui.render` 渲染位。采用最接近的 `{ component: 'AbovePrompt' }`（输入框上方 band 行），按钮 `plain:true` + `hotkey:'7'` 显示为 `7: 打开 Tailor 面板`，旁附 dim 提示 `只读 · 规则 / 成长 / 健康`；`/tailor` 命令与 Pane 内交互不变。
- 实现：`claude-plugin/plugins/tailor/hooks/register.js` 新增 `ui.render{component:'AbovePrompt'}` hook——`e.props.hasSurvey` 时直接 `next(e)` 让出 band；否则渲染入口 `Button`（`key:'open-tailor'`，`onPress` 先运行 `tailor ui --json` 再 `$.ui.open`），把 `await next(e)`（其它 mod 的行）放进不带尺寸/定位/溢出属性的 `Box` 的 children 以兼容 v2.1.323 之前共享 band 的旧宿主；`$.ui.open` 改为内联在 `command.run` 与 `onPress`，不再抽 helper（宿主 mods loader 静态拒绝把 `$` 传给本文件未声明的 helper：`$ is passed to "openPane", which is not a function declared at the top of this file`）。`claude-plugin/plugins/tailor/tests/tailor.test.ts` 新增 `bandProps` helper 与 2 个测试：band 入口按钮在 terminal/desktop 下渲染（label/hotkey `7`/plain/提示文本），`ui.press({key:'open-tailor'})` 触发 `['tailor','ui','--json']` 并打开 `{id:'tailor-pane',focus:true,closeOnEscape:true}` 且随后 Pane 正常渲染；宿主问卷（`hasSurvey:true`）时无入口且保留其它 mod 的行。
- 自动化（宿主）：`claude plugin validate .` 通过（hooks 报告 `session.start`、`command.run{command=tailor}`、`ui.render{component=AbovePrompt}`、`ui.render{component=Pane}`）；`claude plugin test` 11/11 通过（0 fail）。Tailor 侧 `npm.cmd run build`、`npm test` 82/82 通过。
- 未验证：真实登录的 Claude Code 交互会话中 band 入口的视觉渲染与点击/热键（本机无 Claude 订阅，停在离线宿主测试与静态校验）；band 被宿主问卷占用或被用户折叠时不显示入口，`/tailor` 仍可用。未改版本号、未推送。

### 2026-12-22 — T-29 真机验收：Claude Desktop Code 标签页（用户截图）

- 环境：用户 Claude Desktop 自带 Claude Code `2.1.354`，Windows；用户同意后按插件管理流程把本地市场 `<repo>\claude-plugin`（`tailor-local`）与插件 `tailor@tailor-local` 0.2.0 以 user 作用域安装到用户真实 `~/.claude`（`claude plugin marketplace add` + `claude plugin install`；仅备份并追加 `settings.json` 的 `extraKnownMarketplaces` / `enabledPlugins`，原 `env` 未动）。安装前 `~/.claude/settings.json` 备份于 `%TEMP%\tailor-claude-settings-backup-20261222-161158.json`。
- 现象一（安装前）：用户在 Code 标签页输入 `/tailor`，Claude 回复 “`/tailor` isn't installed in this session …”。原因：此前插件只在临时 `CLAUDE_CONFIG_DIR` 测试，从未装入真实配置。
- 真机证据（用户截图，2026-12-22 16:13–16:14）：安装并新开会话后，输入框上方出现 **`7: 打开 Tailor 面板`**（旁注 `只读 · 规则 / 成长 / 健康`）；打开后的 Claude 侧面板渲染了实时 `tailor ui --json` 数据：v0.2.0、数据生成 2026-12-22 16:13:18、生效规则 11（全局 10 · 项目 1）、待定候选 0、窗口内纠正 3、复发率 33.3%、事件总数 30；总览、成长快照、健康摘要、同步目标（codex/dsh）与待定候选均有内容；`/tailor` 命令此前报“未安装”的问题不再出现（命令列表/入口由插件提供）。截图见会话附件 `8d509d43…`（文字版）。
- 结论：文字版 Pane 在真实登录会话中完成视觉与数据验收（不再依赖 Claude 订阅假设，用户用 Desktop 自带 Claude Code）。
- 后续图形化验收见 T-31，旧版缓存的重载结论已被新会话实测取代。

### 2026-12-22 — T-29 补充：Claude Desktop 图形化 Pane（SVG，离线验证）

- 触发：用户看了文字版 Pane 后问“没有更图形化的吗”。
- 实现：新增 `claude-plugin/plugins/tailor/hooks/graphics.js`（纯函数内联 SVG 构建器，无 Node API / 无 I/O / 无外部资源）：总览 5 块（关键指标 KPI 卡、成长快照+健康摘要双栏卡、窗口内活动条、规则分类堆叠条、同步目标注入预算进度条），规则 1 块，成长 3 块，健康 3 块，说明书 1 块；每块带 `alt` 摘要。`register.js` 在宿主提供 `Svg` 且 `e.surface !== 'terminal'` 时使用图形布局（卡片底色、`variant` 标签按钮、行内 `Svg` 元素），终端保持原文字布局；图形下方保留口径说明、prune 建议、doctor findings、说明书正文等宿主 `Text`；规则页搜索/状态/分类过滤后图形随之重绘；总览的「查看成长与周报」「查看健康检查」仍可切页。只读边界不变：数据仍来自一次 `tailor ui --json`，无写操作、无网络、无轮询、无新依赖。
- 自动化（宿主）：Claude Code CLI `2.1.355` 临时配置下 `claude plugin validate claude-plugin/plugins/tailor` 通过；`claude plugin test` 在 `claude-plugin/plugins/tailor` 上运行 **13/13** 通过（新增/更新：terminal 面保持文字断言且无 Svg；desktop 面出现 `Svg` 数量、`alt`、SVG 源码含状态数据（100.0%、生效规则、待定候选、Lead with the conclusion first.、AGENTS.md、医生/四桶/预算/来源等）；desktop 各标签图形与过滤重绘；desktop 标签按钮 `variant`；总览行动按钮切页）。发现宿主 `Svg` 节点会丢弃 `key` prop（`findAll({type:'Svg'})` 的 `alt/source` 可用），测试改为按 `alt` 定位。夹具脱敏未变。
- Windows Desktop 后续已在 T-31 实测。VS Code 面板、非 Windows 平台未真机验证，终端仍为文字布局。

## T-31 Claude Desktop 图形与滚动

- 2026-12-22，Windows Claude Desktop 的 Code 标签页，Claude Code `2.1.354`，desktop dock。旧会话重载仍引用旧缓存。经插件管理器更新至 `0.2.1` 后，新会话执行 `/tailor`，核对新版缓存使用标记与运行模块哈希。面板显示的 `0.2.0` 来自 CLI。
- 实机截图核验了五个标签的图形及页脚。说明书从顶部连续下滚、回顶再分步下滚，两次均越过「输出」到达「边界」「项目」和只读页脚，继续下滚未回弹。总览和规则用滚轮到底，规则末条可见，Home 回顶。健康用 End 到底并用 Home 回顶。成长在当前高度直接显示页脚。
- 规则按 ID 搜索后图表与列表从 11 条同步缩至 1 条，清除筛选恢复 11 条。点击刷新后生成时间更新。原始截图含个人数据，仅现场核对。
- 两份清单通过 `claude plugin validate`，隔离配置下 `claude plugin test` 14/14。新增 30 条同分类规则、不同视口高度与偏移的布局回归。构建通过，仓库测试 82/82。实体触控板、VS Code、其他平台未实测。

## T-32 三端面板交互

- 2026-12-23 Windows，DSH Desktop 0.3.0.0，运行中面板显示 v0.2.0。从侧栏 Tailor 打开，使用现有快照只读检查。总览生效卡跳转到「生效」，已停用卡跳转到「已停用」并正确显示空列表。清除后输入「工具」命中 tooling 分类，再清除恢复全部规则。总览环图、分数和成长页百分比均符合复发次数除以纠正次数，保留一位小数。Shift+Tab 回到标签，左右键、Home 和 End 切页，焦点框可见。逐页滚动总览、规则、成长、健康、说明书，底部提示均完整可见。未调整真实规则，未保存个人画面。此项验证运行中的面板，未重装插件。
- 2026-12-23 Windows，Codex 桌面安装包 26.1215.9514.0。自动化未取得桌面窗口。用户从插件管理 → Tailor → 打开设置实测并确认全部通过，包括生效与停用跳转、中文分类搜索及清除、复发率核对、Tab 与左右键焦点、五页页脚无遮挡。两端启停、语言和刷新复用 T-34。Claude 专项停止，未计入此次回归。

- 2026-12-22 本地构建、类型检查、Node 测试 84/84，Claude 插件校验通过、宿主离线测试 15/15。DSH 用模拟宿主钩子验证总览跳转、中文分类检索、清除和键盘切页。Claude 覆盖 25% 复发弧长、错误图标、筛选切换及既有小面板滚动。
- 使用合成数据和模拟 MCP Apps 父窗口，在 Chrome 的 320、375、620、1100 px 视口核验五页宽度、页脚可达、规则搜索、焦点、刷新失败的快照提示与恢复。窄屏启用减少动效。另检查 Claude 总览 SVG 独立渲染。
- 12 月 22 日的离线测试未安装或重载宿主插件。DSH、Codex 的实机证据见上方 12 月 23 日记录，T-31 仅证明此前 Claude 版本的滚动表现。

## T-30 统一安装与宿主匹配

- 2026-12-23 补记。此前已核对 DSH Desktop 安装链接、完全退出并重开侧栏。本次复核链接指向本地插件，入口交互见 T-32。下列安装记录为早期隔离环境结果，Antigravity 预留状态已由 T-33 取代。

- 2026-12-22，Windows、Node 24。构建、类型检查通过。`test/install-ui.test.mjs` 10/10，Claude 插件校验及离线测试 15/15。全量测试复跑 94/94。一次运行中已有的 profile 测试两次生成跨秒，Markdown 仅时间戳不同，未改断言。
- 真实 npm 包离线安装到含空格和中文的临时路径，工作目录在包外。使用隔离的 Tailor 和各宿主配置执行 `tailor install-ui --dsh-profile web --apply dsh,claude-code,codex`，三端首次均为 installed，第二次均为 existing。交互终端验证默认跳过与逐端授权。商店版 Codex 在 PATH 外也可发现。Claude 用户已启用而当前项目未启用时单独提示。
- DSH Web 配置中的插件链接可加载状态，Claude 所用 `tailor ui --json`、Codex MCP `tailor.open` 和 DSH 读到同一条合成规则。Codex 管理器列出已启用的 Tailor MCP。Antigravity 返回 reserved 并提示 `tailor ui --port 0`，未调用其安装命令。
- 限制：DSH Desktop 要先启动一次并完全退出，空白桌面配置下已验证相应失败提示。未变更真实用户配置，未从三个桌面宿主入口重新验收。Codex 当前依赖 Windows 的 `tailor.cmd`，其他系统不登记该适配。

## T-33 Antigravity App 全页插件

- 2026-12-23 Windows，Node 24，Google 签名的 agy 1.6.2。原临时 CLI 不在 PATH 或标准位置，预览只识别到 App。原 CLI 在工作区隔离目录安装成功，但在用户临时目录的空配置下，列表为空，安装报占用并附带 `mkdir ...\.install-*: Access is denied`，目标仍为空。无宿主进程时也复现。相同 SHA-256 的 CLI 从标准用户位置运行，向同一空目标安装成功。确认与 CLI 运行位置有关，未确定底层拒绝机制，不能据占用提示认定存在文件锁。
- 经批准仅新增标准用户目录 CLI，没有改变 PATH、权限或现有插件。用含空格和中文路径的 `npm pack` 解包产物，显式指定原 CLI 复现拒绝，取消该进程的指定后，即使 PATH 前置原 CLI 也选中标准位置。执行 `install-ui --apply antigravity --json` 首装返回 installed，严格校验通过，登记为 enabled 且含 dashboard。普通 `tailor` 入口复跑返回 existing。隔离副本经管理器禁用后重试返回 failed，仍为禁用。另测同名未登记目录、异版、异常列表和校验失败保护。类型检查、构建及 107/107 测试通过。
- 真实用户目录另验。普通命令预览 ready，原有 v0.2.0 和包 v0.3.0 不同，应用时明确返回版本冲突，原副本文件哈希不变。Windows App 2.42.0 从 Plugins 下的 Tailor 打开，原面板和统计正常。未在真实用户目录移走旧版模拟首装。故障时核对 `--dry-run --json` 中的 CLI 和显式覆盖，使用标准安装位置，仍失败可用 `tailor ui --port 0` 或按[官方目录安装说明](../antigravity-plugin/README.md#troubleshooting-on-windows)处理空目标。

- 2026-12-22，Windows、Node 24。类型检查、构建、仓库测试 98/98 通过。MCP 与安装器定向测试覆盖入口隔离、无图形能力客户端直接请求、只读快照、管理器失败、已禁用与不同版本保护。
- 从 `npm pack` 的归档解出插件及独立运行模块。使用官方 `agy` 1.6.2 和临时用户目录，`agy plugin validate --strict` 通过。初始列表为空，包内 CLI 执行 `install-ui --apply antigravity --json` 首次返回 installed，再次返回 existing。管理器列出已启用的 tailor 和 dashboard 服务。
- 从管理器复制后的目录按插件配置启动 Node stdio 服务，模拟 App 能力协商，核对 global 入口、HTML 资源中的合成规则与刷新后的状态。仅检测到桌面程序时预览提示缺少 agy，不启动桌面程序。
- Windows Antigravity App 2.42.0 实测通过。真实环境中 agy 创建安装临时目录时被拒绝，退出宿主后仍复现。用户批准改用 [Google 官方目录安装](https://antigravity.google/docs/plugins/#manual-plugin-installation)。只新增 Tailor 插件目录，未改权限或宿主配置。官方严格校验通过，管理器列出已启用的 dashboard，统一安装器复查返回 existing。真实环境中 agy 首装失败的原因未确定。
- 带点的工具名在此版本显示 0 个可用工具。调整可见性无效。恢复仅面板可见后改用 `tailor_open` 和 `tailor_refresh`，重载后显示两个可用工具，侧栏出现 Tailor。Codex 仍用带点名称。健康页改为挂载状态标签，实测显示正常与漂移，不再显示 DOM 对象字符串。
- 重启后直接点击左侧 Plugins 下方的独立 Tailor 项。总览数据与 CLI 一致，点击刷新后生成时间更新。验证生效与停用快捷筛选、中文分类搜索、清除还原、键盘切页、总览到成长及健康的快捷跳转。总览、规则、成长、健康、说明书均可滚动到页脚，底部无聊天输入条或遮挡。含个人数据的原始画面仅现场核对。实体触控板及其他平台未测。修复后构建、类型检查、98/98 测试通过。
