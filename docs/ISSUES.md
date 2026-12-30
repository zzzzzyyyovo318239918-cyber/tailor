# Tailor 工作队列

## 当前规划

2026-12-30 更新（分支 `feat/slim-and-growth-loop`）：启动「**瘦身清理 + 打通跨端成长闭环**」端到端重构（UI 基线升至 **v1.9**）：
1. **Phase 1 瘦身清理**：移除 5 类无助于日常成长的休眠/包袱模块——`schedule`/`dispatch`、L1 `closeout` + L3 `trial-*`、L2 `learning-*`/`pilot`/`reflect`（保留 `REFLECT.md` 的两步预检与四向分流规则进 `SKILL.md`）、已停更的 `claude-plugin/`（保留 `tailor sync --target claude-code` 同步 `CLAUDE.md` 能力）、以及撞名旧命令 `tailor profile` 与 `UiState.profile` 字段；冻结 UI 图表复杂度。
2. **Phase 2 跨主力三端对等同步**：扩展 `SourceAgent`（`manual|dsh|codex|antigravity|claude-code`）；新增 `antigravity` 同步目标（`~/.gemini/config/GEMINI.md`、`AGY_CONFIG_DIR`、`24,000` UTF-8 字节预算）；新增 `tailor sync --all`（默认 `['dsh', 'codex', 'antigravity']`，可由 `config.json` `sync_targets` 自定义）及 `--set-profile-sync` 持久化画像同步开关。
3. **Phase 3 三端原生面板升级（UI v1.9）**：新增受控写网关 `src/panel-candidate.ts`（确认含冲突必选裁决 / 驳回）与 `src/panel-sync.ts`（显式一键同步全局宿主），`UiState` 投影同步漂移 `needsSync`，规则高复发/漏执行 ≥ 2 次显示机械护栏提醒；Web `tailor ui` 保持严格只读（POST → 405）。
4. **Phase 4 ZHE-11 轻量收尾四向分流**：`RuleSource.kind` 与 `CorrectionSource` 扩展 `self-review`（脱敏返工/漏执行摘要、拦截密钥与敏感原话标签、禁止 AI 自动 `add`），升级 `skills/tailor/SKILL.md` 联动 `PROFILE.md`。
5. **Phase 5 全量验证与本地收口**：全套单测、真实子进程端到端验证、独立只读安全审查、文档对齐、刷新本机技能目录并本地合入 `main`（不 push）。

历史记录（2026-12-29）：Linear「成长性 AI」里程碑下 ZHE-11 与 ZHE-12 均已标记为 `Done`；`v0.4.0` 已发布；ZHE-12 阶段 2a（`751141b`/`51e8820`）与阶段 2b（`e9ac49f`/`2ad05e6`）已完成实现与 DSH/Codex 实机验收并清理还原；ZHE-11 Antigravity 二轮 5/5 归档收口。

| 顺序 | Linear | 工作范围 | 优先级 |
|---|---|---|---|
| 1 | ZHE-11 | AI 主动复盘与自主补充规则。[L1 已结项](ACCEPTANCE.md#l1-结项)，[L2 已冻结](LEARNING.md#任务三验收与冻结)，[L3-01 至 L3-05](TRIAL.md#l3-05-评估与审计验收)已通过合成验收并冻结。Antigravity [首轮只读试点](ACCEPTANCE.md#zhe-11-最小真实只读观察88-实机验收)（8/8）与[二轮校准复测](ACCEPTANCE.md#zhe-11-二轮校准靶向复测55-antigravity-实机验收)（5/5，`~/.tailor-pilot-r2`，`readiness=green`、有效认可率 92.3%、误报率 7.7%、漏识别率 0.0%、`R0/R1` 占 10/17）均已归档；[四向分流与机械护栏校准](PILOT.md#四向痛点分流与机械护栏校准2026-12-29)（强制两步规则预检、协作误标反例、`prune` 机械护栏建议与 DSH 操作卡）已完成且本机技能目录已同步（4/4 SHA-256 一致），**按 2026-12-29 用户决定跳过 DSH 5/5 集中试点收口（以 Antigravity 两轮 13/13 `green` 收口，DSH 实机样本保持未验证边界，操作卡保留按需使用）** | Urgent |
| 2 | ZHE-12 | [v3 双区动态画像](DYNAMIC_PROFILE.md)按 [UI v1.7](UI_REQUIREMENTS.md)完成实现、245/245 隔离回归与 DSH/Codex/Antigravity 三端实机验收（Claude Desktop 专项停更）；**阶段 2 独立画像同步区块（契约见[画像契约 §7](DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿2a--2b-均已验收)）已完成实现与 DSH/Codex 实机验收并清理还原**：阶段 2a（`zone: "user"`，`751141b`/`51e8820`，267/267，[验收](ACCEPTANCE.md#zhe-12-阶段-2a我的说明独立画像同步区块实机与回归验收)）与阶段 2b（`zone: "ai"`，`e9ac49f`/`2ad05e6`，276/276，[验收](ACCEPTANCE.md#zhe-12-阶段-2bai-自动画像独立低权重软语境同步区块实机与回归验收)），尚未合入 `main` 或推送远端，见[当前任务](context/NOW.md) | High |

- **已取消**：ZHE-6 / T-28 真实投递与执行回执评估。已交付的 T-27 本地预览不受影响。
- **已完成审查修复（2026-12-26）**：[历史审查记录](context/history/2026-12.md#2026-12-25--提交-9c92132-独立只读复查)中 4 项指定遗留项（DSH GET 路由 Host/回环校验、`install-ui` 补齐 `panel-rule.js`/`panel-profile.js`、`report.growth.prune` 与 `prune` 窗口口径对齐并转发 `env`/`cwd`、清理 `src/types.ts` 过期 `VERSION`）已修复并通过 **249/249** 回归，详见[当前任务](context/NOW.md#代码审查遗留项修复2026-12-26)。
- **冻结后置**（不纳入当前主线）：ZHE-5 / T-15（规则包）、ZHE-9 / T-16（Git 注册表与托管市场）、完整编辑与同步面板、Tauri/Electron 桌面壳、T-30 统一安装器后续扩展；见[冻结后置项](#冻结后置项不纳入当前主线)。
- **低优观察（ZHE-8）**：显式事实卡/长期记忆（与 ZHE-12 重叠待合并评估）、技能/工作流沉淀与复用、遵守度自动统计；见[低优观察项](#低优观察项)。

### L3 开发队列

2026-12-24 [方案定稿](TRIAL.md)。L3-01 至 L3-05 已完成并通过合成验收，L3 机制已冻结。每项对应[同编号固定验收标准](TRIAL.md#固定验收标准)，不再重复规划或追加实验。

| 顺序 | 交付内容 |
|---|---|
| L3-01 | [试用资格与授权已验收](TRIAL.md#l3-01-资格与授权验收)。检查候选、分级权限、项目范围及拒绝原因。 |
| L3-02 | [试用计划与前瞻基线已验收](TRIAL.md#l3-02-试用计划与前瞻基线验收)。固定匹配条件、指标、来源去重、机会分母及观察期限。 |
| L3-03 | [临时应用与退出已验收](TRIAL.md#l3-03-临时应用与退出验收)。验证限次、到期、告知、暂停、撤回、异常恢复及迟到隔离。 |
| L3-04 | [效果对照与独立裁决已验收](TRIAL.md#l3-04-效果对照与独立裁决验收)。按独立证据确定性裁决，检查反证、负担转移及否决条件。 |
| L3-05 | [评估与审计已验收](TRIAL.md#l3-05-评估与审计验收)。输出可复核报告，完成隔离合成验收和回归并冻结。 |

### ZHE-11 本地任务

2026-12-23 [L1 范围冻结](PLAN.md#l1-冻结范围)。下列条目仅保留验收依据。停止追加实验，日常宿主自动接入未授权。2026-12-24 [L2 集中验收](LEARNING.md#任务三验收与冻结)通过并冻结。以上结论仅适用于本地原型。

以下四项已完成[本地隔离验收](ACCEPTANCE.md#zhe-11-l1)，不含宿主自动触发和真实用户数据。

| 任务 | 依赖 | 验收 | 回退 |
|---|---|---|---|
| P0 设计归档 | [产品计划](PLAN.md#zhe-11) | [设计](REFLECTION.md)明确双来源、风险、状态、验证和独立画像边界 | 保留现行纠正契约，停止后续接入 |
| P1.1 纯判断模块 | P0 | 同一输入可复现，无纠正可识别负担，缺能力、授权或有反证时保守处理 | 移除预览调用，无存储迁移 |
| P1.2 CLI 与宿主收尾协议 | P1.1 | 无需初始化，结构化输入输出，错误不回显原文，原流程独立 | 停止调用，保留已有流程 |
| P1.3 隔离验收 | P1.1、P1.2 | 20 个合成场景、反例、无写入、类型检查、构建与全套回归 | 失败时停用入口，保留失败用例 |

P1 补充验收依赖 P1.2，已通过[Codex CLI 单轮合成触发与关闭](ACCEPTANCE.md#codex-cli-合成收尾)。停止驱动器即可退出，未部署宿主钩子。L2 数据与撤回边界见定稿，实际试用须另行授权。ZHE-12 非前置。

L1 [独立模型提取与答复隔离](ACCEPTANCE.md#l1-独立模型提取与答复隔离)通过。仅在合成驱动器中传入独立结果，关闭时不读取。未启用实时采集。

L1 [同一模型多轮提取](ACCEPTANCE.md#l1-同一模型多轮提取)完成合成对照，任务结束单次复盘、反证与中途关闭通过。答复存在额外等待，未达到无延迟。停止驱动器即退出。

L1 [答复后异步提取](ACCEPTANCE.md#l1-答复后异步提取)完成同题三路对照。任务级提取降低了样本中的交付等待，后台仍占用同一会话。仅合成驱动器可用，默认关闭。

L1 [新任务优先](ACCEPTANCE.md#l1-新任务优先)通过取消、去重与迟到隔离验证。同会话仍有串行等待，独立会话仅完成预热条件下的小样本验证。未确认日常宿主可抢占或提供独立执行资源。

## 历史里程碑与验收约定

> v0.3.0 已发布。以下日期记录描述各阶段当时的状态。
> 标签约定：`area:core` / `area:cli` / `area:dsh` / `area:export` / `area:report` / `area:docs`；`priority:P0`（闭环必需）/ `priority:P1`（4 周目标）/ `priority:P2`（可选）；`size:S`（≤ 2h）/ `size:M`（2–5h）。
> 所有 issue 的验收都要求：不碰真实 home 的自动化测试（临时 `TAILOR_HOME`、临时 target 目录）、`npm run build`、`npm test` 通过、相关文档更新。
> 2026-12-21：v0.2 成长闭环契约已定稿（`docs/PLAN.md` §11），T-17–T-21 已完成并自验收（见 M5 与 `docs/ACCEPTANCE.md`）；T-15/T-16 后置；v0.2.0 已发布。
> 2026-12-21：v0.3 只读本地 Web 面板（`tailor ui`）已实现并自验收（M6 T-22–T-24，见 `docs/ACCEPTANCE.md`）；未改版本号，待发布审批。
> 2026-12-21：v0.3 只读面板扩展完成 DSH 原生面板（T-25，M7）与 Codex 原生面板（T-26，M8，`tailor mcp` + `codex-plugin/`）；均未改版本号，待发布审批。
> 2026-12-22：v0.3 只读面板扩展新增 Claude Code 原生面板（T-29，M10，`claude-plugin/` + `tailor ui --json`）；未改版本号，待发布审批；真实登录会话中的视觉验收待有 Claude 订阅/登录会话时补测。
> 2026-12-22：UI 需求基线 v1.1（`docs/UI_REQUIREMENTS.md`、`docs/PLAN.md` §12.8）。T-30 统一安装与宿主 UI 自动匹配通过隔离安装测试，T-31 Claude Desktop 面板滚动/图形视觉收尾通过 Windows 实机验收。

## 里程碑 M1 — 内核与首胜（W1）

### T-01 — 完成工具链与 CLI 骨架
- 状态：完成（2026-12-19）。本地 `npm run build` 与测试通过；`npm test`（`node --test`）在本机沙箱受子进程限制，CI（Node 20/22/24，run 50504126818）验证通过；smoke 使用进程内 `main()` 调用，另以 `node dist/cli.js --version` 人工验证。
- 标签：`area:core, area:cli, priority:P0, size:S`
- 依赖：无
- 目标：仓库可构建、可测试、可运行 `tailor --help/--version`。
- 范围：完善 `package.json` / `tsconfig.json` / `src/cli.ts`；`npm install`、`npm run build`、`npm test` 可用；CI（Node 20/22/24）跑通；加一个 smoke test（调用 `dist/cli.js --version`）；生成并提交 `package-lock.json`。
- 验收：干净克隆后按 README 执行三条命令通过；CI 绿。

### T-02 — 规则 / 候选 / legacy 存储与 schema
- 状态：完成（2026-12-19）。
- 标签：`area:core, priority:P0, size:M`
- 依赖：T-01
- 目标：`~/.tailor` 数据模型落地，纯 Node、运行时零依赖。
- 范围：`TAILOR_HOME`（默认 `~/.tailor`）；`rules/r-*.md`、`candidates/c-*.md`、`legacy/l-*.md` 的 frontmatter（每值 JSON）解析/序列化；`config.json`；`events.jsonl` 追加；ID 分配（`r-` / `c-` / `l-`）；原子写；`scope`（global / project + project_path）、`category`、`state` 校验；读/写/列举模块与单测（含坏文件、重复 ID、非法分类）。
- 验收：临时 home 下可创建/读取/更新三种文件；非法输入给出清晰错误；`events.jsonl` 可逐行解析；单测覆盖边界。

### T-03 — 基础 CLI：init / add / list / show / disable / enable / import
- 状态：完成（2026-12-19）。
- 标签：`area:cli, priority:P0, size:M`
- 依赖：T-02
- 目标：手动管理规则与导入 legacy 可用。
- 范围：
  - `tailor init [--git]`：建目录、配置、打印路径与下一步；不写任何 target 文件。
  - `tailor add`：支持 `--category`、`--scope`、`--project`、`--source-agent manual|dsh`、`--source-quote`；`--source-agent dsh` 时必填 quote；`--supersede <id>` / `--keep-both` 留给 T-07；重复规则拒绝并提示。
  - `tailor list [--all] [--json] [--scope] [--category]`、`tailor show <id>`（含来源原话与状态）。
  - `tailor disable/enable <id>`（写事件）。
  - `tailor import <file> [--scope] [--project]`：存 legacy 包，记录 source_path、sha256、imported_at；同内容重复导入 no-op；不改源文件。
- 验收：以上命令各有单测；`list --json` 可被脚本解析；`show` 打印原话；重复导入不产生重复包。

### T-04 — 候选与确认流（不自动入库）
- 状态：完成（2026-12-19）。
- 标签：`area:core, area:cli, priority:P0, size:M`
- 依赖：T-02
- 目标：候选规则与生效规则物理分离；只有显式确认才变成 active。
- 范围：`tailor candidate`（写 `candidates/`，要求 `--quote`；`--conflicts-with` 预留）；`tailor candidates`；`tailor confirm <id>`（生成 r-id、移入 `rules/`、写 active、记录 `confirmed_at` 与 `source`；删候选文件或改为已确认标记——二选一并在文档写明）；`tailor reject <id>`（删除候选并记事件，事件保留文本与来源摘要）；确认/拒绝的审计事件。确保 `sync` 永不读取 `candidates/`。
- 验收：单测覆盖 candidate → confirm / reject；未确认候选不出现在 `list`（默认）与同步输出；`show` 能看到候选；事件记录完整。

### T-05 — DSH 全局同步（受管区块）+ 首胜验收
- 状态：完成（2026-12-19，DSH 首胜已记录于 `docs/ACCEPTANCE.md`）。
- 标签：`area:export, area:dsh, priority:P0, size:M`
- 依赖：T-03
- 目标：legacy 规则与 active 全局规则可安全写入 DSH 全局 AGENTS.md。
- 范围：target 解析（`DSH_HOME` / 默认 `~/.dsh`；`--home`/`TAILOR_HOME` 与 target override）；受管区块替换/追加；手写内容保留；区块标记不成对时报错拒绝；已有文件首次写入前备份 `<file>.tailor.bak`；`--dry-run` diff；`--check` 检测漂移/缺失/未配对；写入事件；只包含 `state=active` 的规则与 legacy 包；源文件跳过（若 source_path 等于 target 路径）；幂等。
- 验收：
  - 临时 home 单测：无文件创建、已有内容保留、二次 sync 字节一致、dry-run 不写、check 退出码正确、未配对标记报错。
  - 人工验收记录到 `docs/ACCEPTANCE.md`：`tailor import ~/.codex/AGENTS.md` → `tailor sync --target dsh` → 新开 DSH 会话确认 legacy 规则被读到（至少 1 条可观察行为）。

## 里程碑 M2 — 捕获闭环（W2）

### T-06 — DSH skill：记下来 / 复盘
- 状态：完成（2026-12-20）；自动测试、技能安装、DSH 技能发现与「复盘」人工脚本（r-0002/3/4 已确认、写入并同步）通过；「记下来」人工脚本已于 2026-12-20 在真实 DSH 会话完成（示例原话演练，写入 r-0006 并同步），记录在 `docs/ACCEPTANCE.md`。
- 标签：`area:dsh, priority:P0, size:M`
- 依赖：T-04、T-05
- 目标：把 `skills/tailor/SKILL.md` 落地为可用技能，完成“对话内提候选→确认→写入→同步”。
- 范围：完成 `skills/tailor/SKILL.md`（按 `docs/PLAN.md` §5.2 的流程与硬约束）；`tailor install-skill` 复制到 DSH 用户技能目录（`<agentsHome>/skills/tailor/` 或 `<dshHome>/skills/tailor/`，以当前 DSH 文档验证）；触发词“记下来：…”“复盘”；`ask_user_question` 逐条确认；冲突处理（依赖 T-07）；只调用 CLI、不直接改目标文件；`tailor` 不在 PATH 时的提示。
- 验收：
  - 在 DSH 中完成两条人工脚本：①“记下来” → 确认 → 新会话生效；②“复盘” → 多条候选 → 逐条确认/拒绝 → sync。
  - 未确认绝不出现 active/同步结果；事实类请求被礼貌拒绝并指向 V2。
  - 把人工脚本与结果写入 `docs/ACCEPTANCE.md`。

### T-07 — 冲突检测与显式裁决
- 状态：完成（2026-12-20）；自动测试 `test/conflict.test.mjs` 5 项通过；在 DSH 会话中用临时 `TAILOR_HOME`/`DSH_HOME` 人工演练了 `--keep-both` 与 `--supersede`（旧规则 disabled + 事件 + sync 不含旧规则）；2026-12-20 已用 `ask_user_question` 完成真实用户会话中的交互式冲突提问（用户选择 `--supersede`，临时环境，不碰真实规则库），记录在 `docs/ACCEPTANCE.md`；技能文档已同步冲突裁决流程。
- 标签：`area:core, area:cli, area:dsh, priority:P0, size:M`
- 依赖：T-04、T-06
- 目标：不静默覆盖；冲突由用户裁决并留痕。
- 范围：
  - CLI：同 scope 规范化重复拒绝；候选/`add` 带冲突标记时默认报错；`confirm/add --supersede <ids>` 将旧规则置 `disabled` 并写 `superseded_by`；`--keep-both` 记录冲突裁决事件；跨 scope 的优先级不作为错误（项目 > 全局，写入文档与注入块注释）。
  - 技能：候选阶段对照 `tailor list --json` 标出冲突 id；用 `ask_user_question` 让用户选“新取代旧 / 都保留 / 旧保留”；按结果调用 CLI。
  - 文档：明确“语义冲突由当前 agent 识别，CLI 不做关键词猜测”，避免过度承诺。
- 验收：单测覆盖重复、冲突无裁决报错、supersede、keep-both、事件与旧规则 disabled；人工脚本在 DSH 中验证一次冲突裁决。

## 里程碑 M3 — 跨项目 / 跨 agent（W3）

### T-08 — 项目 scope 与项目同步
- 状态：实现完成（2026-12-20）；自动测试 `test/project.test.mjs` 4 项 + 全量 24 项通过；已在 Tailor 仓库实测 `r-0005` 写入项目 `AGENTS.md`（4 条全局规则 + 1 条项目规则、项目优先声明、幂等、`--check` 通过、未进入全局文件）；Codex/Claude Code 项目目标仅文件级单测，真实会话待补测。
- 标签：`area:core, area:export, priority:P1, size:M`
- 依赖：T-05
- 目标：项目级规则只作用于该项目，并写入项目目标文件。
- 范围：`--scope project --project <dir>` 的规则存储（`project_path` 规范化、大小写/斜杠处理）；`tailor sync --project <dir>` 生成/更新 `<project>/AGENTS.md`（dsh/codex）与 `CLAUDE.md`（claude-code）受管区块；注入块包含全局规则 + 该项目规则（项目规则在后并注明优先）；`--dry-run`/`--check`；不把项目规则泄漏进全局文件；不碰无受管区块之外的内容；测试用临时项目目录。
- 验收：单测 + 临时项目验收：全局规则进入新项目；项目规则只进入该项目；项目规则优先声明存在；重复同步幂等。

### T-09 — Codex 与 Claude Code 适配器 + 文件级验证
- 状态：完成（2026-12-20，文件级验证）。新增 `test/adapters.test.mjs`（5 项），全量 29/29 通过；实时核验当前环境 PATH 无 `codex` / `claude`，真实会话待安装/订阅后补测（已记录于 `docs/ACCEPTANCE.md`、`README.md`、`README.zh-CN.md` 与 `docs/PLAN.md`）。
- 标签：`area:export, priority:P1, size:M`
- 依赖：T-08
- 目标：同一套规则可产出 Codex / Claude Code 可读的标准文件，但无需真实会话即可验证。
- 范围：
  - target 路径：`codex` 全局 `$CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`）、项目 `AGENTS.md`；`claude-code` 全局 `~/.claude/CLAUDE.md`（`CLAUDE_CONFIG_DIR` 可覆盖）、项目 `CLAUDE.md`。
  - 当 legacy 的 `source_path` 等于目标文件时跳过该 legacy 包（避免 Codex 自己文件重复）；对 Claude Code 则照常包含。
  - `tailor sync --target codex --dry-run` / `--target claude-code --dry-run`；`--check`；测试夹具（临时目录模拟 home 与项目）。
  - 文档明确：真实 Codex 会话验收等订阅 Plus 后补测；Claude Code 需先确认当前环境 CLI 可调用。
- 验收：夹具测试覆盖全局/项目、幂等、legacy 跳过、受管区块不破坏外部内容；`--dry-run` 输出可读 diff；README/PLAN 写明未实测项。

### T-10 — doctor 与同步校验
- 状态：完成（2026-12-20）。新增 `src/doctor.ts` 与 `test/doctor.test.mjs`（5 项），全量 34/34 通过；只读报告、不修改数据或目标文件，覆盖损坏 JSON、重复 ID、必填字段、非法枚举、重复文本、未裁决冲突、断链引用、坏事件行、目标缺失/漂移/未配对标记、超长规则告警及 64KB 预算告警/超限。
- 标签：`area:core, area:cli, priority:P1, size:S`
- 依赖：T-05、T-08、T-09
- 目标：一条命令发现数据/同步问题。
- 范围：`tailor doctor` 检查：规则/候选/legacy JSON 可解析、ID 唯一、必填字段、非法枚举、重复文本、候选冲突未裁决、事件行可解析、target 区块配对/漂移/缺失、注入块大小相对 64KB 预算的告警、超长规则告警；输出人类可读并可 `--json`；退出码非 0 表示有问题（至少严重错误）。
- 验收：单测覆盖每类问题的报告；干净数据 `doctor` 退出 0；不修数据、只报告。

## 里程碑 M4 — 报告与发布（W4）

### T-11 — 规则周报
- 状态：完成（2026-12-20）。新增 `src/report.ts`、`test/report.test.mjs`（3 项）与示例 `docs/examples/weekly-report.md`，全量 37/37 通过；支持 `--days`、`--out`、`--json`，明确声明仅统计规则库活动、不声称遵守率/违规率。
- 标签：`area:report, priority:P1, size:S/M`
- 依赖：T-04、T-05
- 目标：`tailor report --days 7` 输出 Markdown（可 `--out`），总结规则活动。
- 范围：统计周期内新增/确认/停用/取代规则、候选待处理、分类分布、legacy 包、同步目标/最近写入；读取 `events.jsonl` 与规则文件；不声称“遵守率/违规率”；`--json` 输出结构化版本；样例报告提交到 `docs/examples/`。
- 验收：单测构造 7 天事件窗口 + 规则文件，校验报告数字；报告可读；空数据也能生成。

### T-12 — 文档、示例与 v0.1.0 发布
- 状态：完成（2026-12-20）；已更新 `README.md` / `README.zh-CN.md`，新增 `CONTRIBUTING.md`、`.github/ISSUE_TEMPLATE/`、`.github/pull_request_template.md`、`docs/examples/rule-sample.md`、`docs/examples/weekly-report.md`、`docs/examples/demo.ps1`（隔离临时目录端到端实测通过）；已检查 `LICENSE`、`.gitignore`、`ci.yml` 与 `skills/tailor/SKILL.md`；版本号已升至 `0.1.0`，已创建 `v0.1.0` tag、推送并创建 GitHub Release 页面（2026-12-20 / 2026-12-21，CI run 9 通过）。
- 标签：`area:docs, priority:P0, size:M`
- 依赖：T-01–T-11
- 目标：新用户能按 README 复现；仓库可公开。
- 范围：完成 README.md（EN）与 README.zh-CN.md；Quickstart（安装、init、import、sync、DSH 首胜、技能安装）；`docs/ACCEPTANCE.md` 记录已做/未做验收；`CONTRIBUTING.md`；issue/PR 模板；`skills/tailor/SKILL.md` 最终版；样例规则、样例报告、演示脚本；检查 LICENSE、`.gitignore`、CI；创建 GitHub 仓库并推送（需要用户提供凭证/手动操作）；打 `v0.1.0` tag（预发布可用 `v0.1.0-alpha`）。
- 验收：从干净克隆执行 README 步骤成功；所有 issue 勾选；验收清单与已知限制公开写清；GitHub 仓库可见。

### T-13 —（stretch，可不做）`tailor profile` 个人 AI 说明书
- 状态：完成（2026-12-20）。新增 `src/profile.ts` 与 `test/profile.test.mjs`（2 项），全量 39/39 通过；支持 `--out` / `--json`，按分类汇总全局 active 规则与来源计数，排除候选/停用/项目规则，并声明不代表完整记忆。
- 标签：`area:report, priority:P2, size:S`
- 依赖：T-03、T-11
- 目标：按分类输出可读的“个人 AI 说明书” Markdown（active 规则 + 来源数量），为 V2 UI 备数据；不做 UI，不声称是完整 memory。
- 验收：`tailor profile [--out]` 输出按分类分组的规则摘要；不包含候选/停用；单测。

### T-14 —（stretch，可选）通用规则卡导出
- 状态：完成（2026-12-20）。新增 `src/card.ts` 与 `test/card.test.mjs`（2 项），全量 41/41 通过；支持 `--project` / `--out`，仅输出 active 规则（不含来源引用、候选与停用）；已在 `README.md` / `README.zh-CN.md` 注明“这是 V2 网页集成的雏形，不是集成本身”。
- 标签：`area:report, priority:P2, size:S`
- 依赖：T-03
- 目标：顺手照顾“全部 AI 使用”的 B 目标：把 active 全局规则输出成一段可粘贴到 ChatGPT / Claude / 豆包 / Kimi 的纯文本规则卡。
- 判定：满足 §0 的“好实现”标准（无 API、无新数据模型、无 UI、纯文本）；W4 没时间就不做，不阻塞发布。
- 范围：`tailor card [--project <dir>] [--out <file>]` 或等价命令；只用 `state=active` 规则（全局 + 可选项目）；Markdown 输出，不含来源引用；不包含候选/停用；测试。
- 验收：输出可读、可复制；单测覆盖 active/候选/停用过滤；README 或 PLAN 提及“这是 V2 网页集成的雏形，不是集成本身”。

## 里程碑 M5 — 成长闭环（v0.2，2026-12-21 起）

> 契约见 `docs/PLAN.md` §11；总顺序：T-17 → T-18 → T-19 → T-20 → T-21。边界：不扫会话日志、不调模型 API、不自动停用/合并/删除、规则文件不存统计；`correction.observed` 事件仅由会话内显式调用写入。

### T-17 — 纠正/复发事件与 `tailor correction`
- 状态：完成（2026-12-21）。`events.jsonl` 新增 `correction.observed`；`recordCorrection` 校验 `quote` 非空、`agent`（manual|dsh）、`source`（session|retro）、`project` 归一化，`--rule` 必须指向存在且 active 的规则（不存在/已停用/候选 id 均拒绝）；`appendEvent` 强制当前 `at` 且调用方不可覆盖；CLI 支持位置参数或 `--quote`、`--rule`、`--agent`、`--project`、`--source`、`--json`；`test/correction.test.mjs` 4 项通过；真实验收写入 2 条事件见 ACCEPTANCE（2026-12-21）。
- 标签：`area:core, area:cli, priority:P0, size:S`
- 依赖：T-02、T-04
- 目标：把“用户纠正”和“规则复发”落成可统计的本地事件。
- 范围：`events.jsonl` 新增 `correction.observed`；写入校验（`quote` 去首尾空白后必填；`agent` 仅 `manual|dsh`，默认 `manual`；`project` 规范化绝对路径或 null；`source` 仅 `session|retro`，默认 `session`；`--rule` 必须指向存在且 `state=active` 的规则，否则拒绝）；`tailor correction "<原话>" [--rule <id>] [--agent manual|dsh] [--project <dir>] [--source session|retro] [--json]`；只追加事件，不改规则、不 sync、不写其他事件；`--json` 输出写入的事件；更新 `--help` 与 README 命令列表；新增 `test/correction.test.mjs`（临时 home）。
- 验收：成功写入与 `--json` 输出正确；缺 `quote`、`rule_id` 不存在、规则 `disabled`、`rule_id` 指向候选时均被拒绝并给出清晰错误；`project` 归一化；既有事件与测试不回归；不产生任何规则文件改动。

### T-18 — 成长报告（report Growth 区）
- 状态：完成（2026-12-21）。`buildReport().growth` 含 `scope_note`、窗口内纠正数/复发数/复发率、上一等长窗口、Top Recurring（≤10，含规则当前状态）、prune 四桶计数摘要；`formatReportMarkdown` 新增 `## Growth` 节（无数据写 `no data` / `no baseline`）；`--json` 增加 `growth`；损坏事件行计入 `invalid_events` 且不计入统计；`test/growth.test.mjs` 4 项通过；真实会话复发率 1/2 = 50.0% 见 ACCEPTANCE（2026-12-21）。
- 标签：`area:report, priority:P0, size:S/M`
- 依赖：T-11、T-17
- 目标：让“纠正复发率下降”可度量。
- 范围：`buildReport` 新增 `growth`：窗口内 `corrections_total`、`recurrences`、`recurrence_rate`（分母 0 → `null` / `no data`）、`previous_window`（前一等长相邻窗口的 `corrections_total`、`recurrences`、`recurrence_rate`；无数据 → `no baseline`）、`top_recurring`（≤ 10：`rule_id`、次数、规则摘要与当前状态；规则之后被停用仍展示并标注状态）、`prune` 四桶计数摘要；`formatReportMarkdown` 新增 "Growth" 节；口径声明写入 Markdown 与 `--json`（仅基于会话内事件、不扫日志、不代表遵守率）；`--json` 增加 `growth`；既有报告字段兼容；空数据可读、不除零、不报错；新增 `test/growth.test.mjs`（窗口边界、复发率、上一窗口、无数据、规则停用后展示、损坏事件行不计入）。
- 验收：数字与手算一致；`no data` / `no baseline` 明确；报告声明不声称遵守率；既有 report 测试不回归。

### T-19 — 只读瘦身建议 `tailor prune`
- 状态：完成（2026-12-21）。新增 `src/prune.ts` 与 `tailor prune [--days 30] [--json]`；四桶 `high_recurrence`（≥2）、`pending_candidates`（>days）、`near_duplicates`（同 scope/category 归一化相同或去空白标点字符二元组 Jaccard ≥0.75）、`budget`（active >50 或 DSH 全局注入块 ≥64KB 的 80%=52429 bytes）；阈值写入输出；只读不写事件/不改规则；`test/prune.test.mjs` 6 项通过（含只读哈希断言、空库、阈值边界、--days 过滤与非法参数）。
- 标签：`area:cli, area:report, priority:P1, size:M`
- 依赖：T-02、T-17
- 目标：给规则库复查/瘦身建议，防止只增不减或规则失效。
- 范围：新增 `src/prune.ts` 与 `tailor prune [--days 30] [--json]`；四桶：`high_recurrence`（窗口内复发 ≥ 2 的 active 规则，附次数与最近原话）、`pending_candidates`（候选创建/更新超过 days 天未处理，附等待天数）、`near_duplicates`（同 scope/category 的 active 规则对：归一化后相同，或去空白标点后字符二元组 Jaccard ≥ 0.75，输出 pair、相似度与阈值）、`budget`（active 总数 > 50，或 dsh 全局注入块 ≥ 64KB 的 80%，提示当前值与阈值）；每桶给建议动作（改写/拆细/停用、确认或拒绝、合并/保留其一、复查瘦身）；只读（不写事件、不改规则、不 sync），退出码 0；`--json` 结构化；新增 `test/prune.test.mjs`（每桶构造、空库无建议、阈值边界、`--days` 过滤、只读断言：运行前后 rules/candidates/events 哈希不变）。
- 验收：四桶各自可触发且无建议时输出明确为空；任何输入下规则库字节不变；“零复发/长期未复发”不产生停用建议（文档与测试都体现）。

### T-20 — skill 低摩擦捕获与复盘/周报流程
- 状态：完成（2026-12-21）。`skills/tailor/SKILL.md` 新增“Recording corrections (v0.2 growth loop)”、Flow A 先记事件、Flow B 复盘加 Growth 与三选一、`## Flow D — weekly review ("周报")`、prune 只读与复发率非遵守率说明；`test/skill.test.mjs` 断言新流程文本并保留 v0.1 确认闸门；已用 `tailor install-skill --force` 刷新 `%USERPROFILE%\.agents\skills\tailor\SKILL.md`（安装副本核验与技能目录刷新见 ACCEPTANCE 2026-12-21）。
- 标签：`area:dsh, area:docs, priority:P0, size:S/M`
- 依赖：T-17、T-18（建议 T-19 完成）
- 目标：纠正记录不依赖用户说“记下来”，并串起“记录 → 复发 → 周报 → 复查”。
- 范围：更新 `skills/tailor/SKILL.md`：①任何明确纠正先记录：对照 `tailor list --json`，命中 active 规则带 `--rule <id>`，否则不带，再进入候选/确认流程；②一次纠正只记一次，复盘跳过本轮已记原话；不扫会话日志、不自行推断纠正；③记录不弹窗打断，原话逐字，密钥/隐私不入事件与规则；④复盘/周报指引：先 `tailor report --days 7` 看 Growth，对复发规则逐条用 `ask_user_question` 选改写/停用/保留，再 `tailor prune` 展示建议，均由用户显式选择后执行；⑤v0.1 硬约束与确认闸门不变；更新 `tailor install-skill` 安装内容与 skill 测试（校验新流程文本）；README 技能触发说明同步。
- 验收：重新安装后（临时 env 或 `~/.agents/skills/tailor/SKILL.md`）包含新流程；skill 测试通过；人工验收留到 T-21。

### T-21 — v0.2 文档、验收与发布准备
- 状态：完成（2026-12-21，已发布 v0.2.0）。`README.md` / `README.zh-CN.md` 更新 correction/prune/Growth/口径与限制；`docs/PLAN.md` 状态与 §11 偏差回填（`--quote` 备选、`at` 强制）；`docs/examples/weekly-report.md` 新增 Growth 节；`docs/ACCEPTANCE.md` 新增 v0.2 自动验证与真实会话人工验收记录；`npm.cmd run build`、`npm.cmd run typecheck`、`npm.cmd test`（13 文件 55/55）、`docs/examples/demo.ps1`（退出码 0）通过。版本号已升至 `0.2.0`，已创建 `v0.2.0` tag、推送并创建 GitHub Release 页面（2026-12-21）。
- 标签：`area:docs, priority:P1, size:S/M`
- 依赖：T-17–T-20
- 目标：v0.2 可公开验收并按 v0.1 流程发布。
- 范围：更新 `README.md` / `README.zh-CN.md`（`correction` / `prune` 用法、Growth 报告、口径与局限、skill 新行为）；核对 `docs/PLAN.md` §11 契约与实现一致（偏差回填）；`docs/ACCEPTANCE.md` 新增 v0.2 人工验收记录（真实会话：新纠正事件 → 命中 active 规则的复发事件 → `tailor report --days 7` 复发率 1/2 → `tailor prune` 只读建议；记录原始命令与输出）；更新 `docs/examples/` 报告样例含 Growth 区；版本号与 tag/Release 按 v0.1 流程经用户批准（候选 0.2.0）；已知限制写清（依赖记录完整度、漏记/重复记录影响分母、不扫日志、不测遵守度、Codex/Claude Code 沿用未实测）。
- 验收：`npm run build`、`npm run typecheck`、`npm test` 全通过；README 可复现新命令；人工验收记录可追溯；发布动作经用户确认。

## 里程碑 M6 — 只读本地 Web 面板（v0.3）

> 2026-12-21 决定（见 `docs/PLAN.md` §0 / §12）：启动 UI 工作，首版为本地只读 Web 面板；不改规则库、不引入依赖、不做写操作。

### T-22 — `tailor ui` 只读服务端与状态投影
- 状态：完成（2026-12-21）。新增 `src/ui.ts`（`buildUiState`、`createUiHandler`、`startUiServer`）与 `src/cli.ts` 的 `ui` 命令/帮助；只绑 `127.0.0.1`（默认 `7575`，`--port 0` 自动端口），Host 校验、只读 GET 路由（`/`、`/api/state`、`/favicon.ico`）、安全头与 CSP；状态复用 `buildReport` / `buildPruneReport` / `runDoctor` / `buildProfile`，零依赖、无写路径；`test/ui.test.mjs` 覆盖命令行、投影、HTTP 边界、只读与未初始化失败。`npm run build`、`npm run typecheck` 通过。
- 标签：`area:cli, area:core, priority:P1, size:M`
- 依赖：T-17–T-19
- 目标：一条命令在本地查看规则库、成长、健康与说明书，全程只读。
- 范围：`ui` 子命令参数校验与未初始化提示；HTTP 服务（127.0.0.1、Host 校验、GET-only、404/405/204/安全头）；`/api/state` 投影（rules / candidates / legacy / report / prune / doctor / profile / counts）；启动失败错误退出。
- 验收：自动测试覆盖服务端/投影/只读/失败路径；真实入口 `node dist/cli.js ui --port 0` 返回 200；临时 home 文件哈希前后一致。

### T-23 — 单文件只读仪表盘页面
- 状态：完成（2026-12-21）。`src/ui-page.ts` 输出内联 HTML/CSS/JS（约 44KB）：总览、规则、成长、健康、个人 AI 说明书五个标签页；规则搜索与 scope/category/state 过滤；成长口径、Top recurring、活动网格、高复发与候选积压建议；健康 findings/targets、近似重复、预算、legacy 详情；全部动态文本用 DOM `textContent`，无外部资源/CDN/`innerHTML`；深色与响应式。
- 标签：`area:cli, priority:P1, size:M`
- 依赖：T-22
- 目标：不新增前端构建和依赖，用一页只读界面看清当前状态。
- 范围：内联页面资源与只读 fetch；`/api/state` 渲染；空状态与错误态；安全渲染（无 `innerHTML`）。
- 验收：页面无外部脚本/样式请求；客户端脚本通过 `node --check`；无头环境以 HTTP + 状态 JSON 核验，不替代浏览器视觉验收。

### T-24 — v0.3 文档与验收记录
- 状态：完成（2026-12-21，待发布审批）。更新 `AGENTS.md` 范围护栏（允许只读 Web 面板，写操作 UI 仍需评审）、`docs/PLAN.md`（新增 §12 只读 Web 面板，V2+ 路线图顺延为 §13，决策快照补行）、`docs/ISSUES.md`（M6 T-22–T-24）、`docs/ACCEPTANCE.md`（v0.3 自动与真实进程验收记录）、`README.md` / `README.zh-CN.md`（`tailor ui` 用法与限制）；未改版本号、未发布。
- 标签：`area:docs, priority:P1, size:S`
- 依赖：T-22、T-23
- 目标：v0.3 只读面板可追溯验收，并明确写操作 UI 的边界。
- 范围：文档同步与验收证据；不包含版本号/tag/Release（待用户批准）。
- 验收：`npm run build`、`npm run typecheck`、全量测试与真实进程验收通过；文档与实现一致。

### T-25 — DSH 原生侧栏面板入口（只读）
- 状态：完成（2026-12-21，待发布审批）。新增 `dsh-plugin/`（`dsh-tailor-panel`：`package.json`、`cordis.patch.yml`、`icon.svg`、`locale/en.json`、`locale/zh.json`、`index.js`、`host.js`、`client.js`、README）与 `test/dsh-plugin.test.mjs`；侧栏 `sidebar.panellist` 注册 `Tailor` 入口、`main` keyed slot 注册原生 React 面板，复用 `dist/ui.js` 的 `buildUiState` 与同一套五标签仪表盘；宿主 `webServer` 提供只读同源路由 `GET /tailor-dsh/api/state` 与 `/health`（GET-only、无写接口、无外部资源、零新增依赖）。已通过 DSH 插件管理器安装到 desktop profile，并在 DSH 窗口实机点击验证：侧栏 `Tailor` 入口可打开只读仪表盘，显示真实 store 的 6 条生效规则、21 条事件、复发率 50%；`node --test test/dsh-plugin.test.mjs` 5/5 通过，全部 65 项测试通过。
- 标签：`area:cli, area:ui, priority:P1, size:M`
- 依赖：T-22、T-23
- 目标：让用户在 DSH 里通过侧栏按钮直接进入 Tailor 只读仪表盘，不再手动启动本地 Web 服务。
- 范围：DSH bundle patch 与插件清单；宿主插件（`webServer` 同源只读路由、Tailor home/仓库定位、错误处理）；客户端插件（slots 注册、React 面板与五个标签页、主题 token、响应式）；测试与 README；不包含写操作、桌面壳、自动安装 profile。
- 验收：单元/集成测试覆盖 manifest、slot 注册、只读路由与错误路径；实机在 DSH 桌面窗口中打开面板并核对数据与 CLI 一致；不手改 profile。

## 里程碑 M7 — DSH 原生面板入口（v0.3 扩展，2026-12-21）

> 2026-12-21 用户确认：采用「侧栏入口 + DSH 内原生面板」，作为只读 UI 的另一个入口；不改变只读边界与零依赖约束。实现与验收见 M6 的 T-25。

## 里程碑 M8 — Codex 原生面板入口（v0.3 扩展，2026-12-21）

> 2026-12-21 用户确认：在 Codex 桌面版安装 Tailor，并提供适配的只读 UI。实现与验收见 T-26。

### T-26 — Codex 原生面板入口（MCP Apps，只读）
- 状态：完成（2026-12-21，待发布审批；2026-12-22 入口调整）。新增 `src/mcp.ts`（`tailor mcp` stdio MCP server：`tailor.open` / `tailor.refresh`、`ui://tailor/dashboard/<fingerprint>` 资源、MCP Apps bridge）、`src/cli.ts` 的 `mcp` 命令、`src/ui-page.ts` 的 `window.__tailorLoadState` 钩子；新增 `codex-plugin/`（本地市场 `tailor-local` + 插件 `tailor` + `.mcp.json` + 图标 + README）与 `test/mcp.test.mjs`；修复 MCP Apps 握手（`ui/initialize` + `protocolVersion` + `ui/notifications/initialized`），并用资源 URI 模板指纹避免 Codex 按 URI 缓存旧 HTML。已安装到本机 Codex 桌面版 `26.1215.5372.0`，通过侧栏 更多 → Open Tailor 实机打开只读仪表盘，验证标签切换与 刷新数据；`node --test test/mcp.test.mjs` 7/7，全量 72/72。2026-12-22 用户反馈全局入口带宿主聊天输入条，改为 MCP Apps `settings` entrypoint（`{type:'settings', searchTerms:['tailor','rules','dashboard']}`）并移除 `global` entrypoint：插件管理 → Tailor → 打开设置可打开无聊天输入条的只读仪表盘，页脚完整显示；`node --test test/mcp.test.mjs` 7/7，全量 72/72。
- 标签：`area:cli, area:ui, area:integration, priority:P1, size:M`
- 依赖：T-22、T-23
- 目标：让用户在 Codex 桌面版里通过侧栏入口直接进入 Tailor 只读仪表盘，不手动启动本地 Web 服务。
- 范围：`src/mcp.ts`、`src/cli.ts` 的 `mcp`、`src/ui-page.ts` 的只读加载钩子、`codex-plugin/`、`test/mcp.test.mjs`、README/PLAN/ACCEPTANCE；不包含写操作、自动启动 `tailor ui`、新依赖、桌面壳。
- 验收：MCP 协议与只读边界测试通过；Codex 插件可安装/发现；实机打开面板并核对数据与 CLI 一致；标签与刷新可用。

## 里程碑 M9 — 智能调度预览

### T-27 — 本地选档、会话路由与模拟投递
- 状态：本地实现及自动化验收完成（2026-12-22），见 [调度契约](PLAN.md#126-智能调度的本地预览m9t-27独立于只读面板) 和 [阶段记录](context/history/2026-12.md)。
- 标签：`area:core, area:cli, priority:P1, size:M`
- 目标：让用户在发起任务前看清推荐依据、手选档位和投递限制。
- 范围：零运行时依赖的 `tailor schedule`、可注入客户端的适配层与测试。保留现有只读面板（Web、DSH、Codex、Claude Code）和 Codex settings 入口。
- 验收：中英文四档推荐，主任务与可选子任务独立覆盖，新建和续接校验，预览无写入。模拟验证参数、重复操作、失败与未知回执，入队不算执行，不自动重试。

## 里程碑 M10 — Claude Code 原生面板入口（v0.3 扩展，2026-12-22）

### T-29 — Claude Code 原生面板入口（mods，只读）
- 状态：实现与离线验证完成（2026-12-22，待发布审批）；真实 Claude Desktop Code 标签页已由用户验证文字版入口与 Pane（截图），图形化后续验证见 T-31。新增 `tailor ui --json`（`src/cli.ts` 的 `cmdUi`：把与 `GET /api/state` 相同的 `UiState` 作为单个 JSON 文档输出后退出，不启动服务、不写文件，不能与 `--port` 组合；`test/ui.test.mjs` 覆盖）；新增 `claude-plugin/`（本地市场 `tailor-local`、插件 `tailor` 0.2.0、`hooks/hooks.json`、`hooks/register.js`、`hooks/graphics.js`、`tests/tailor.test.ts` + 脱敏夹具、`icon.png`、README）。mods 模块在 `session.start` 注册 `/tailor`，在 `ui.render{component:"AbovePrompt"}` 中于输入框上方 band 绘制可见入口按钮 **`7: 打开 Tailor 面板`**（空输入框按 `7` 或点击；宿主问卷占用 band 时隐藏），`command.run` 与入口按钮的 `onPress` 都运行 `tailor ui --json`（Windows 回退 `cmd.exe /d /s /c tailor.cmd ui --json`）并 `$.ui.open` 打开 Pane，`ui.render{component:"Pane"}` 在 Desktop / VS Code（宿主提供 `Svg` 且 `e.surface !== 'terminal'`）用内联 SVG 绘制图形化仪表盘（5 个标签页共 13 块图形，带 `alt` 摘要），终端回退为 `Box`/`Text` 文字行布局；五个标签、规则搜索/过滤、刷新数据与错误重试；只读，不轮询、不写文件、不联网。`claude plugin validate claude-plugin/plugins/tailor` 通过；`claude plugin test`（Claude Code CLI `2.1.355`，临时目录验证）13/13 通过；`npm.cmd run build`、`npm test` 82/82 通过。`claude -p` / Agent SDK / Desktop WSL/SSH 会话不绘制。
- 标签：`area:cli, area:ui, area:integration, priority:P1, size:M`
- 依赖：T-22、T-23
- 目标：让 Claude Code 用户在会话内通过输入框上方的 `7: 打开 Tailor 面板` 入口按钮（或 `/tailor`）打开同一套只读 Tailor 仪表盘，不手动启动本地 Web 服务，不需要重新实现数据与 UI 口径。
- 范围：`src/cli.ts` 的 `ui --json`、`test/ui.test.mjs`、`claude-plugin/`、README/PLAN/ACCEPTANCE/NOW；不包含写操作、自动刷新轮询、新依赖、前端构建、桌面壳。
- 验收：`claude plugin validate` 通过；`claude plugin test` 13/13；`npm test` 82/82；真实 Claude Desktop Code 标签页内通过 `7: 打开 Tailor 面板` 或 `/tailor` 打开文字版面板并核对数据（2026-12-22 用户截图已确认）；图形化验收见 T-31。

## 里程碑 M11 — UI 需求基线落地（2026-12-22 起）

### T-30 — 统一安装与宿主 UI 自动匹配
- 状态：已实现，隔离安装通过，桌面实机验收待补。见 [UI 需求基线](UI_REQUIREMENTS.md) UI-R-11 v1.1 与 [验收记录](ACCEPTANCE.md#t-30-统一安装与宿主匹配)。后续扩展（升级/卸载、非 Windows Codex 启动器与新增原生宿主）已冻结后置（2026-12-25）。
- 标签：`area:cli, area:ui, area:integration, priority:P1, size:L`
- 依赖：T-25、T-26、T-29
- 目标：用户只安装一份 Tailor 后，可探测已安装的受支持 agent，并加载与之匹配的只读 UI；无扩展点、未安装或失败时回退 `tailor ui` 通用面板并说明原因。
- 范围：`tailor install-ui` 统一探测、逐端授权、调用官方管理器、复查登记并提示生效条件。首批 DSH、Claude Code、Codex，Antigravity 后续接入见 T-33。升级、卸载与新增原生宿主另议。
- 验收：同一安装包，至少一个真实宿主端到端匹配与一个回退路径，重复执行幂等，失败给出可行动原因，未验证宿主不得写成已支持。

### T-31 — Claude Desktop 面板体验收尾：长页滚动与图形视觉（Windows 实机通过）
- 状态（2026-12-22） Windows Claude Desktop 新会话已验证五页图形与页脚，滚轮可越过「输出」到达「边界」和「项目」。实体触控板未单独验证。见[T-31 验收](ACCEPTANCE.md#t-31-claude-desktop-图形与滚动)。按本次授权未提交，未推送。
- 标签：`area:ui, area:integration, priority:P1, size:M`
- 依赖：T-29
- 目标：满足 [UI 需求基线](UI_REQUIREMENTS.md) UI-R-04（长页面滚动到底）与 UI-R-07（图形化富界面真机确认）。
- 范围：验证/完善 Claude Desktop（Code 标签页）图形化面板的滚动窗口实现，覆盖五标签「说明书」页的完整滚动；重载插件后确认图形化真实视觉；记录真机证据；不改只读边界、不加依赖、不改其他宿主行为。
- 验收：真实 Claude Desktop Code 标签页 `/reload-plugins` 或新开会话后打开面板，五标签可切换、图形化正常、「说明书」页可连续滚到底（原卡住位置之后的内容与页脚可见）；`claude plugin validate`、`claude plugin test` 与 Tailor 既有测试通过；证据写入 `docs/ACCEPTANCE.md`，状态更新 `docs/context/NOW.md`，变更做本地 checkpoint（未 push）。

### T-32 — 三端只读面板的总览与规则检索

- 状态：已完成本地实现与离线回归。DSH 侧栏和 Codex 设置页交互实测通过，Claude 专项停止。沿用 UI-R-03～10，保留五个标签和单一 UiState。
- 设计参考：按 [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) 的焦点、对比度与反馈规则组织信息，参考 [Magic UI Bento Grid](https://magicui.design/docs/components/bento-grid) 分组指标，按 [Motion](https://motion.dev/docs/react-accessibility) 的减少动效原则实现原生 CSS 过渡。Claude 使用宿主按钮与静态 SVG，终端保留文字。
- 验收：从总览分别打开生效与停用规则，按中文分类搜索并清除筛选，刷新后核对数据与复发比例，逐页验证滚动和焦点。结果见 [T-32 验收](ACCEPTANCE.md#t-32-三端面板交互)。

### T-33 — Antigravity App 全页只读插件

- 已通过[隔离首装、重复运行与 Windows App 2.42.0 实测](ACCEPTANCE.md#t-33-antigravity-app-全页插件)。Windows 优先选用标准位置的 agy，显式指定仍优先。原有异版副本受保护。
- 范围见 [计划 §12.9](PLAN.md#129-antigravity-app-只读插件t-33) 和 UI-R-11 v1.2。复用五页与刷新，隔离 Codex 入口，接入统一安装。
- 验收包括严格校验、本地包安装与复查、重复安装、无图形能力时的隐私保护、缺少管理器时的回退。实机另验 Plugins → Tailor、数据、筛选、刷新和五页滚动。

### T-34 — DSH、Codex、Antigravity 规则开关和双语面板

- 既有和新增规则均可启停，校验旧快照、重复请求和失败处理，刷新后显示持久状态。候选和同步目标保持原样。
- 五页支持简体中文和 English，保留个人内容。三端分别从原生入口核验开关、键盘操作、语言和滚动。

### T-35 — 四端五页图形与画像历史对比（UI v1.8）

- 按[用户确认的范围](PLAN.md#128-ui-需求基线2026-12-22-定稿)补齐 Web、Codex、Antigravity 和 DSH 的内联 SVG 与同区相邻版本对比。
- 待四端实机核验分类跳转、筛选重绘、双池配额、对比与原文切换、三端回退草稿、双语与主题、窄屏滚动到底。Web 保持只读。

## 冻结后置项（不纳入当前主线）

> 2026-12-25 决策：以下四类与「成长性 AI」核心主线非强耦合的项目均冻结后置，不排期、不开发。

### T-15 —（冻结后置）Tailor Pack 导出/导入 + starter packs
- 标签：`area:ecosystem, priority:P2, size:M`
- 依赖：T-02、T-04、T-05
- 目标：把规则做成可版本化分享的“规则包”，解决新用户空规则库的冷启动。
- 范围：`pack.json`（name/version/author/license/targets/minTailorVersion/tags）+ `rules/*.md` + README；`tailor pack export <dir>`、`tailor pack import <dir|file>`；导入先展示将新增/冲突的规则，确认后才写入规则库；保留 `source.pack`（repo/commit/author/license）；starter packs 目录（可安装、可禁用、可 fork）；校验路径穿越/超长/密钥/可执行内容；不自动激活未确认规则、不自动 sync。
- 验收：export→import round-trip；冲突/重复/坏包测试；未确认不生效；starter pack 可安装并停用；测试用临时 home。
- 备注：这是“下载别人培养好的 AI”的载体；下载的是规则/适配层，不是模型。

### T-16 —（冻结后置）社区市场 v0（Git-based registry）
- 标签：`area:ecosystem, priority:P2, size:L`
- 依赖：T-15
- 目标：用最低成本让用户发现、安装、分享规则包，形成生态。
- 范围：注册表仓库（如 `tailor-packs`）的索引格式；`tailor pack search <query>` / `tailor pack install <name>`；显示 author/version/来源/校验和；安装前预览 + 确认；举报/下架流程；不建账号/后端、不存 token；LICENSE 与归属；恶意指令与冲突审查。
- 验收：本地 fixture registry 可 search/install；无效/被篡改包拒绝；无 registry 时核心功能离线正常；文档写清审核与安全限制。
- 备注：v0 是 Git PR 审核的注册表；托管网页市场与评分同样冻结后置，不纳入当前主线。

- **完整编辑与同步面板、Tauri/Electron 桌面壳（冻结后置）**：保留 [UI 基线 v1.7](UI_REQUIREMENTS.md) 中已批准的 T-34 规则开关和 ZHE-12 隔离画像设置。Web 和 Claude Code 保持只读。
- **T-30 统一安装器后续扩展（冻结后置）**：升级、卸载、非 Windows Codex 启动器及新增宿主适配。

---

## 低优观察项

- **显式事实卡 / 长期记忆**（含 Obsidian 可选导出）：与 [ZHE-12 动态用户画像](PLAN.md#zhe-12) 高度重叠，后续与 ZHE-12 合并评估，不另起炉灶。
- **技能 / 工作流沉淀与复用**：把反复成功的流程沉淀为可复用 skill（复用 DSH skills 生态）；待 ZHE-11 在日常任务中的减负效果得到验证后再评估。
- **遵守度自动统计**：需扫描会话日志，与不扫历史日志 / 0 元约束冲突；优先观察 ZHE-11 独立基线验证效果。
