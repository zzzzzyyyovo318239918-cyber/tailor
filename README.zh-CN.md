# Tailor

> **让每个 AI 都适合你。**
> Tailor 把你已经做过的纠正，变成经你确认、可审计、可迁移的规则，让任何 AI agent 都能按适合你的方式工作。

**状态：v0.1 核心闭环已完成（待批准推送与发布 tag，另余少量真实会话人工补测）。** 本地规则库、候选/确认流、legacy 导入、受管区块同步（`dsh`、`codex`、`claude-code` 全局与项目目标）、冲突裁决、`doctor`、`report` 和 DSH 技能已实现并通过测试。
先读 [docs/PLAN.md](docs/PLAN.md)（初始计划）、[docs/ISSUES.md](docs/ISSUES.md)（首批 issues）和 [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)（验收记录）。English: [README.md](README.md)。

## 问题

你对 AI 的要求散落各处：一个工具的全局 `AGENTS.md`、另一个项目里的 `CLAUDE.md`、某个 skill、某条记忆。每个项目都要重复纠正，换个会话就忘，出了错也说不清“这条规则从哪来、为什么它和另一条打架”。

平台的自动记忆是另一种问题：它替你决定记什么、不透明、只在一个产品里有效。

## 思路

**纠正，是你给 agent 的最高信号输入。** Tailor 帮你把它留下来：

1. 你在会话里纠正 agent（或者说 **“记下来”** / **“复盘”**）。
2. DSH 的 **Tailor 技能**提出候选规则，并引用你的原话。
3. **你确认**——没有你的点头，不会变成生效规则。
4. `tailor sync` 把受管区块写进各 agent 本来就会读的标准 `AGENTS.md` / `CLAUDE.md`。
5. `tailor report` 给你一份规则周报。

每条规则都带着来源：原话、工具、项目、时间。冲突会提示你裁决；停用一条规则只需要一条命令。

这不是“AI 学习你”，而是一层本地、可检查的规则，让任何 AI **适合你**——换工具、换模型也能带走。

## 快速开始

```powershell
npm install
npm run build
node dist/cli.js init
node dist/cli.js install-skill
node dist/cli.js import "$env:USERPROFILE\.codex\AGENTS.md"
node dist/cli.js sync --target dsh --dry-run
node dist/cli.js sync --target dsh
node dist/cli.js doctor
node dist/cli.js report --days 7
```

也可以运行隔离的临时目录演示（不会触碰真实的 `~/.tailor`、`~/.dsh`、`~/.codex` 或 `~/.claude`）：

```powershell
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1
```

示例文件：[docs/examples/rule-sample.md](docs/examples/rule-sample.md) 和 [docs/examples/weekly-report.md](docs/examples/weekly-report.md)。

现已可用：`init`、`install-skill`、`import`、`add`、`candidate` / `candidates`、`confirm` / `reject`、`list`、`show`、`disable` / `enable`、显式冲突裁决（`--conflicts-with` 配合 `--supersede` / `--keep-both`）、`dsh` / `codex` / `claude-code` 全局与项目目标的 `sync`（支持 `--dry-run` / `--check`）、`doctor`（`--target`、`--project`、`--json`）、`report`（`--days`、`--out`、`--json`）、`profile`（`--out`、`--json`）和 `card`（`--project`、`--out`）。安装技能后，新开 DSH 会话说 **“记下来：……”** 或 **“复盘”** 即可使用。

`tailor card` 输出不含来源引用的纯文本规则卡，可直接粘贴到网页 AI 对话中；这是 V2 网页集成的雏形，不是集成本身。

### 已知限制 / 未实测项

- 真实 Codex 会话未测（开发环境 PATH 无 `codex`；文件级夹具已通过）。
- 真实 Claude Code 会话未测（开发环境 PATH 无 `claude`；文件级夹具已通过）。
- 非 Windows 平台未做人工验收（CI 覆盖 Node 20/22/24）。
- 待补真实 DSH 会话人工脚本：T-06「记下来」与 T-07 交互式冲突提问（详见 [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)）。

### 全局规则装在哪

- Tailor 自己的数据在 `~/.tailor/`（`rules/`、`candidates/`、`legacy/`、`reports/`、`events.jsonl`、`config.json`）；可用 `TAILOR_HOME` 或 `--home` 覆盖。
- `tailor sync --target dsh` 写入 `$DSH_HOME/AGENTS.md`（默认 `~/.dsh/AGENTS.md`）。
- `--target codex` 写入 `$CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`）；`--target claude-code` 写入 `~/.claude/CLAUDE.md`（或 `$CLAUDE_CONFIG_DIR/CLAUDE.md`）。
- Tailor 只改自己的 `<!-- tailor:begin ... -->` / `<!-- tailor:end -->` 受管区块；首次改已有文件前会备份为 `<file>.tailor.bak`。不碰区块外内容，不同步候选或已停用规则；若 legacy 的来源文件就是目标文件则跳过该包。
- 新的 DSH 会话会读取 `~/.dsh/AGENTS.md`；当前会话能否立即读到取决于 DSH 的刷新时机。
- `tailor install-skill` 会把 DSH 技能复制到 `$DSH_AGENTS_HOME/skills/tailor`（默认 `~/.agents/skills/tailor`）；新的 DSH 会话会从那里发现它。用 `--force` 可替换旧安装。

### 项目级规则

```powershell
tailor add "本项目的提交信息用中文。" --scope project --project "D:\path\to\repo" --category project
tailor sync --target dsh --project "D:\path\to\repo"
```

- `tailor sync --project <dir>` 会写 `<dir>/AGENTS.md`（`dsh` / `codex`）或 `<dir>/CLAUDE.md`（`claude-code`）。受管区块包含全局 active 规则 + 该项目的 active 规则；项目规则排在最后，位于 `## Project rules (higher priority)` 下。
- `--dry-run` / `--check` 与全局同步一致；重复同步幂等，区块外内容保留，且不会改动全局目标文件。
- 项目规则不会进入全局文件。全局 legacy 包仍只保留在全局目标中，项目区块只包含规则。
- 项目路径会解析为绝对路径；匹配时兼容斜杠差异，Windows 下忽略大小写。

## v0.1 会包含

- 本地纯文本规则库（`~/.tailor/`），可选 git；不联网、不要账号、不调用模型 API。
- DSH 技能：**记下来**（即时捕获）与 **复盘**（收尾补漏），逐条确认。
- legacy 导入：第一天就能把现有 `~/.codex/AGENTS.md` 整包挂给 DSH。
- 通过受管区块同步到 `AGENTS.md` / `CLAUDE.md`（先 `dsh`；`codex` / `claude-code` 先做文件级验证）。
- 显式冲突裁决（`--supersede` / `--keep-both`）、证据溯源、禁用/启用、`doctor`。
- Markdown 规则周报。

## 路线图：规则包与社区

Tailor 越用越顺手，但刚下载时规则库是空的——这是冷启动问题。MVP 之后的**第一优先**是 **Tailor Pack（规则包）**：把一套已经培养好的规则（manifest + 规则 + 来源）版本化、可分享；你可以下载别人的“AI 适配层”，先看清它会改什么，确认后再装，然后按自己的纠正改成自己的版本。市场 v0 先走 Git 仓库索引（无后端、无账号），再考虑托管市场；核心 CLI 与包格式保持 MIT，包只是可读、可 fork、可停用的纯文本。

本地 pack 导出/导入与内置 starter packs 已记录为 [docs/ISSUES.md](docs/ISSUES.md) 的 T-15/T-16，排在 4 周 v0.1 之后，不进 MVP。

## v0.1 不做

长期记忆/事实卡、技能/工作流生成、规则包/社区市场、任何 UI、网页聊天/浏览器扩展、自动会话扫描、云同步、团队功能、付费模型 API。这些以后再做，顺序见计划，而且必须等规则闭环先跑通。

## 和规则同步工具有什么不同？

[Rulesync](https://rulesync.dyoshikawa.com/guide/configuration.html) 和 [Ruler](https://www.npmjs.com/package/@intellectronica/ruler) 负责分发你已经写好的规则。Tailor 补的是它们没做的部分：**规则从哪来、是否可信、谁批准、冲突怎么办。** [TellOnce](https://arxiv.org/abs/2606.13174) 这类研究证明“纠正 → 持久、有作用域、可修订的行为规则”有效；Tailor 想把它做成日常可用的本地跨 agent 工具。

## 开发

```powershell
npm install
npm run build
npm test
node dist/cli.js --help
```

多个 AI 模型共同修改本仓库时，每次完整改动后做一次检查点：

```powershell
node scripts/checkpoint.mjs "这次改动的一句话说明"
```

`npm run checkpoint -- "一句话说明"` 是等价别名。它会生成一个本地提交、一个 `backup/<时间戳>` 注释标签，以及 `.backups/` 下的完整 `git bundle`（该目录已被 git 忽略）。它不会推送；推送仍需先获批准。完整协议见 [AGENTS.md](AGENTS.md)。

需要 Node.js >= 20、TypeScript，运行时零依赖。开发约束见 [AGENTS.md](AGENTS.md)，贡献说明见 [CONTRIBUTING.md](CONTRIBUTING.md)，设计见 [docs/PLAN.md](docs/PLAN.md)，任务见 [docs/ISSUES.md](docs/ISSUES.md)。

## 许可证

[MIT](LICENSE)
