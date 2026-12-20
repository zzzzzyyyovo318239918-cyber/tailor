# Tailor — 初始计划

> 状态：v0.2 · 2026-12-19 · 由 DSH grilling（7 轮）+ 后续补充产出
> 阶段：计划与仓库骨架；尚无可用功能。
> 一句话：**Tailor 把你的纠正变成经你确认、可审计、可迁移的个人规则，让每个 AI agent 都按适合你的方式工作。**
> 定位：不是“学习你”，而是“适合你”。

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
| 非 MVP | 长期记忆/事实、技能/工作流生成、规则包导出/导入与社区市场、UI、网页聊天/浏览器扩展、自动扫会话、云、模型 API | 第 5–7 轮、后续补充 |
| 冷启动/生态 | MVP 用 legacy 导入与 starter pack 起步；规则包（Tailor Pack）与社区市场列为 V2 第一优先（见 §2.1、§11） | 后续补充 |
| 防误判 | 人工确认、证据溯源、显式冲突裁决；规则与事实分离；不静默覆盖 | 第 6 轮 |
| 数据 | 本地文件夹（默认 `~/.tailor/`）+ 可选 git；不依赖 Obsidian | 第 6 轮 |
| 验收 | 1 为主（纠错→入库→跨工具生效）、4 顺带（规则周报）；跨 agent 以 DSH 端到端 + Codex/Claude Code 文件级验证 | 第 5、7 轮 |
| 节奏/预算 | 4 周、5–10 小时/周；0 元；不额外调用模型 API | 第 1、5 轮 |
| 命名 | 工作名 **Tailor**；仓库 `tailor`；CLI `tailor` | 第 7 轮 |
| 技术 | Node.js + TypeScript；运行时零依赖；测试用 `node:test`；MIT | 本计划建议 |
| 成长方向（2026-12-20） | v0.2 核心指标 = 纠正复发率下降；反馈数据来自会话内写本地事件（不扫会话日志、不调外部模型）；先做复发追踪/淘汰瘦身/低摩擦捕获，再做规则包/市场 | 2026-12-20 方向评估 |
| 封版（2026-12-20） | 保留 v0.1 规则闭环作为成长骨架，先封 v0.1.0 稳定底座；T-15/T-16 属 V2 生态线，待范围决策 | 2026-12-20 |

> 说明：第 6 轮你给“可视化”的补充是“UI 很重要，但先功能、后 UI”；第 7 轮确认 MVP 不做 UI。因此“分类 / 可读 / 报告”在 MVP 通过 CLI 输出与 Markdown 报告体现，可视化界面进入 V2。
>
> 关于“B（全部 AI 使用）中好实现的也同步进行”：**“好实现”的判定标准**是 ① 不依赖平台 API 或登录，② 不引入新数据模型/后端，③ 不改变主线交付，④ 纯文本输出即可复用。按此标准，MVP 期间最多顺手做“可复制的通用规则卡”（T-14，P2/stretch）；网页聊天/浏览器扩展必须进 V2，不在 MVP 偷跑。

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
- 事件：`{ "at": "...", "type": "rule.added", ... }`，类型包括 `init`、`legacy.imported`、`candidate.created`、`rule.added`、`rule.confirmed`、`candidate.rejected`、`rule.disabled`、`rule.enabled`、`rule.superseded`、`conflict.decided`、`sync.written`、`sync.skipped`、`report.generated`、`skill.installed`。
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
tailor doctor
tailor --help | --version
```

- 规则文本默认用用户语言；CLI 消息与报告标题用英文（开源默认），文档中英文；skill 跟用户语言对话。
- 所有命令支持 `--home <dir>` 或 `TAILOR_HOME` 环境变量；测试必须使用临时目录，绝不触碰真实 home。
- `--json` 用于 skill/未来 UI；MVP 至少 `list`、`show`、`report` 提供 `--json`。
- `add` 是显式写入（手动或已确认的 skill 调用）；`candidate` 只写 `candidates/`；`confirm` 才把候选变成 active。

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
- UI（先只读“个人 AI 说明书”页，再本地 Web 面板；V2）
- 网页 AI 一键规则卡 / 浏览器扩展（V2；先在 agent 侧跑通）
- 自动扫描 DSH 会话日志提取候选（MVP 由 skill 在对话中完成；不额外调模型 API）
- 云同步、账号、团队协作、App、Obsidian 写入（V2 可选适配）
- 规则包（Tailor Pack）导出/导入、starter packs、社区市场 v0（V2 第一优先，见 §2.1、§11）；遵守度自动统计（更晚）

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

## 11. V2+ 路线图（按价值与依赖排序）

1. **V2.1 规则包（Tailor Pack）**：pack 格式、`tailor pack export/import`、内置 starter packs；解决空规则库冷启动，让“下载别人培养好的 AI 适配层”成为可能。
2. **V2.2 社区市场 v0**：Git-based registry（PR 提交 + 索引 + `tailor pack search/install`），无后端、0 元；之后评估托管网页市场（浏览、评分、更新、审核）。
3. **V2.3 显式事实卡（长期记忆）**：事实/偏好必须你确认、带来源与时间；可复查、可过期；与规则分库；可选 Obsidian 导出，但不强制。
4. **V2.4 技能/工作流**：把反复成功的工作流沉淀为可复用 skill/流程；仍走确认与来源；先复用现有 DSH skills 生态。
5. **V2.5 UI**：先只读“个人 AI 说明书 / 成长报告”静态页；再本地 Web 面板（确认候选、启停规则、看统计与来源、管理已装规则包）。
6. **V2.6 网页 AI 与其他工具**：先做可复制“个人规则卡”（ChatGPT/Claude/豆包/Kimi，T-14 是它在 MVP 的 P2 雏形），再做浏览器扩展；ComfyUI 规则注入；仍坚持本地优先。
7. **更晚**：跨设备同步、遵守度/纠正频次统计（需要会话扫描，另行评估隐私与 0 元）、团队/多人共享。

长期画面：**你拥有一个随工作成长的个人 AI 适配层；换 agent、换模型、换电脑，规则都跟着你走。** 并且你可以从社区拿到别人已经培养好的规则包作为起点，再把它改成属于自己的版本——个人层与社区生态互相喂养。

## 12. 待确认 / 后续决策（不阻塞 W1）

> 2026-12-20 已确认：v0.2 核心指标为“纠正复发率下降”；反馈数据仅来自会话内写本地事件（不扫描会话日志、不调外部模型）；v0.1.0 先封版，成长闭环在 v0.2 实现（见 §0 决策快照）。

- npm 包名 / GitHub 仓库名最终确定（暂用 `tailor`；发布前查重）。
- MIT 版权署名方式（暂用 “Tailor contributors”）。
- Codex / Claude Code 真实安装形态与测试时机（当前环境 CLI 不在 PATH；订阅/安装后补测）。
- 规则包格式与社区市场审核策略（进入 V2 前定；MVP 不实现）。
- DSH 目标选 `$DSH_HOME/AGENTS.md` 还是同时兼容 `~/.agents/AGENTS.md`（MVP 选前者；验证后可加）。
- “记下来”是否需要同时支持事实（MVP 只规则；V2 事实卡）。
- 是否接入 Obsidian（V2 可选；MVP 数据自包含）。
- 规则语言：MVP 默认用户原语言（中文）；开源后是否需要英文模板（文档先双语）。

## 13. 参考

- Rulesync: <https://rulesync.dyoshikawa.com/guide/configuration.html>
- Ruler: <https://www.npmjs.com/package/@intellectronica/ruler>
- TellOnce (arXiv:2606.13174): <https://arxiv.org/abs/2606.13174>
- DSH 技能发现（本地安装）：`<DSH_INSTALL_DIR>/docs/subsystems/skills.md`
- DSH 指令加载：`<DSH_INSTALL_DIR>/node_modules/@deepseek-ai/dsh-agent-instructions/README.md`

---

*本计划是起点，不是契约；每个里程碑结束时根据验收结果修正，再决定是否订阅 Plus 进入 Codex。*
