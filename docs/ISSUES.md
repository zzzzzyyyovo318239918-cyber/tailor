# Tailor — 首批 issues

> 仓库已创建并推送到 GitHub（`https://github.com/zzzzzyyyovo318239918-cyber/tailor`）；issues 先保存在这里，后续用 `gh issue create` 或 GitHub 网页逐条录入。
> 标签约定：`area:core` / `area:cli` / `area:dsh` / `area:export` / `area:report` / `area:docs`；`priority:P0`（闭环必需）/ `priority:P1`（4 周目标）/ `priority:P2`（可选）；`size:S`（≤ 2h）/ `size:M`（2–5h）。
> 所有 issue 的验收都要求：不碰真实 home 的自动化测试（临时 `TAILOR_HOME`、临时 target 目录）、`npm run build`、`npm test` 通过、相关文档更新。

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

## V2 生态线（P2，MVP 后第一优先）

### T-15 —（V2）Tailor Pack 导出/导入 + starter packs
- 标签：`area:ecosystem, priority:P2, size:M`
- 依赖：T-02、T-04、T-05
- 目标：把规则做成可版本化分享的“规则包”，解决新用户空规则库的冷启动。
- 范围：`pack.json`（name/version/author/license/targets/minTailorVersion/tags）+ `rules/*.md` + README；`tailor pack export <dir>`、`tailor pack import <dir|file>`；导入先展示将新增/冲突的规则，确认后才写入规则库；保留 `source.pack`（repo/commit/author/license）；starter packs 目录（可安装、可禁用、可 fork）；校验路径穿越/超长/密钥/可执行内容；不自动激活未确认规则、不自动 sync。
- 验收：export→import round-trip；冲突/重复/坏包测试；未确认不生效；starter pack 可安装并停用；测试用临时 home。
- 备注：这是“下载别人培养好的 AI”的载体；下载的是规则/适配层，不是模型。

### T-16 —（V2）社区市场 v0（Git-based registry）
- 标签：`area:ecosystem, priority:P2, size:L`
- 依赖：T-15
- 目标：用最低成本让用户发现、安装、分享规则包，形成生态。
- 范围：注册表仓库（如 `tailor-packs`）的索引格式；`tailor pack search <query>` / `tailor pack install <name>`；显示 author/version/来源/校验和；安装前预览 + 确认；举报/下架流程；不建账号/后端、不存 token；LICENSE 与归属；恶意指令与冲突审查。
- 验收：本地 fixture registry 可 search/install；无效/被篡改包拒绝；无 registry 时核心功能离线正常；文档写清审核与安全限制。
- 备注：v0 是 Git PR 审核的注册表；托管网页市场与评分作为更晚的 V3，不阻塞。

---

## 不在首批 issue 里的（V2 backlog）

- 显式事实卡 / 长期记忆（必须确认 + 来源 + 时间；可复习/过期；Obsidian 可选导出）
- 技能/工作流沉淀与复用（复用 DSH skills 生态）
- 只读“个人 AI 说明书”静态页 → 本地 Web 面板
- 网页 AI 一键规则卡 → 浏览器扩展；ComfyUI 规则注入
- 多设备同步；遵守度/纠正频次统计（会话扫描）
- 托管网页市场（浏览/评分/更新提醒/审核，在 v0 registry 之后）
- 自动复盘/后台触发（在 DSH 能力允许且不增加 API 成本的前提下）
