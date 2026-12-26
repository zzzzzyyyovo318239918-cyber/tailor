<div align="center">

<img src="antigravity-plugin/assets/tailor.svg" width="64" height="64" alt="Tailor Logo" />

# Tailor

**让每个 AI 都适合你。**

把你已经做过的纠正变成经确认、可审计、可跨工具迁移的个人规则，并辅以隔离的双区动态画像——纯本地、零依赖、不调模型 API。

[![Release](https://img.shields.io/badge/release-v0.4.0-10b981?style=flat-square)](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-0a7c62?style=flat-square)](#数据位置安全边界与已知限制)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [Release](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0) · [产品计划](docs/PLAN.md) · [UI 基线](docs/UI_REQUIREMENTS.md)

<br />

![Tailor v0.4.0 中文总览仪表盘](docs/images/overview-zh.png)

</div>

---

## 为什么是 Tailor？

你对 AI 的要求常常散落在全局 `AGENTS.md`、项目 `CLAUDE.md`、各种 skill 和不透明的平台记忆里。换个会话就忘、每个项目都要重复纠正，出了问题也说不清“这条规则从哪来、为什么和另一条打架”。

- **显式确认，而非暗中写入** — 没有你的确认，任何候选都不会变成生效规则；每条规则保留原话、工具、项目与时间。
- **跨工具可迁移** — 通过标准 `AGENTS.md` / `CLAUDE.md` 受管区块同步，绝不触碰区块外手写内容。
- **纯本地、零依赖** — Node.js + TypeScript，零运行时依赖，不调外部模型 API，不扫描历史会话日志。

## 工作流一览

```mermaid
flowchart LR
  A["会话纠正 / 复盘"] --> B["候选规则\n（保留逐字原话）"]
  B -->|"用户显式确认"| C["生效规则库\n(~/.tailor/)"]
  C -->|"tailor sync"| D["受管区块同步\nAGENTS.md / CLAUDE.md"]
  A -->|"correction.observed"| E["成长报告与瘦身建议\n（只读）"]
  F["隔离双区动态画像\n(~/.tailor-profile/)"] -.->|"仅本地保存（暂不同步）"| G["原生面板\nDSH · Codex · Antigravity"]
  C --> G
```

## 核心功能

### 双语规则管理与跨端启停开关

在 **DSH Desktop**、**Codex Desktop** 和 **Antigravity App** 中管理已确认规则：逐条启停开关、按关键词/范围/分类/状态筛选，并在**简体中文**与 **English** 之间一键切换，规则正文与引用原话保留原文。开关只更新本地 `~/.tailor/` 并记录事件；更新宿主指令文件需另行运行 `tailor sync`。

![Tailor v0.4.0 中文规则页与启停开关](docs/images/rules-zh.png)

### ZHE-12 v3 双区动态画像（v0.4.0 新增）

「说明书」页用四张选填纯文字卡片（`background`、`collaboration`、`cognition`、`boundaries`）区分个人背景与刚性行为规则。每张卡片在隔离目录 `~/.tailor-profile/` 中分为两个相互独立的区域：

- **我的说明（`zone: "user"`）** — 由你亲手填写，AI 永不覆盖。
- **AI 自动画像（`zone: "ai"`）** — 单段客观陈述句，免审核更新；内置三类护栏拦截显式指令、隐性 AI 约束和性格定性标签。你随时可以编辑、清空或从历史记录回退。
- **独立 UTF-8 配额池** — 单区上限 `600 B`，用户池 `1,800 B` + AI 池 `1,800 B`（活跃总顶 `3,600 B`）。

在 `v0.4.0` 中动态画像**仅本地保存、暂未接入 `tailor sync`**（阶段 2 独立画像同步区块契约已于 [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现) 定稿，尚未编码）。

![Tailor v0.4.0 中文双区动态画像](docs/images/profile-zh.png)

### 成长闭环（`correction` / `report` / `prune`）

- `tailor correction` 追加一条显式的 `correction.observed` 事件（命中 active 规则时带 `--rule`），不改规则、不扫日志。
- `tailor report --days 7` 提供 **Growth** 区：统计窗口内纠正总数、复发次数、复发率、上一等长窗口对比和 Top 复发规则。指标严格基于已记录事件，**不是**遵守率。
- `tailor prune [--days 30]` 全程只读，给出四桶复查建议：`high_recurrence`（窗口内复发 ≥ 2）、`pending_candidates`（超过 `--days` 未处理）、`near_duplicates`（归一化相同或字符二元组 Jaccard ≥ 0.75）、`budget`（active > 50 或 DSH 全局注入块 ≥ 64 KB 的 80%）。绝不自动停用、合并或删除规则。

### 同时纳入 v0.4.0

- **ZHE-11 主动复盘底座（冻结内核 + 只读试点）** — L1/L2/L3 机制已实现并冻结，Antigravity 首轮 8/8 只读试点达 `green`；默认关闭，不启用日常会话自动钩子。
- **本地智能调度预览（`tailor schedule`）** — 按关键词推荐档位（`auto` / `low` / `medium` / `high` / `xhigh`），支持可选 `--child` 委派文本与新建/续接校验，无写入、无网络请求。
- **纯文本规则卡（`tailor card`）** — 导出不含来源引用的 active 规则，方便粘贴到网页 AI 对话（V2 集成雏形，不是浏览器扩展）。

## 快速开始

### 安装 v0.4.0

准备 **Node.js 20+** 及 npm，下载 [tailor-0.4.0.tgz](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/download/v0.4.0/tailor-0.4.0.tgz)。若使用 DSH Desktop，请先启动一次并完全退出。

```sh
npm install --global ./tailor-0.4.0.tgz
tailor --version
tailor init
tailor install-ui --dry-run
tailor install-ui
```

确认 `tailor --version` 输出 `0.4.0`，按提示选择要安装的宿主，重开宿主后按下表打开面板。

如需从源码安装，可改用：

```sh
npm ci
npm run build
npm link
```

### 从源码运行与隔离演示

```powershell
# 隔离的端到端演示（不会触碰真实的 ~/.tailor、~/.dsh、~/.codex 或 ~/.claude）
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1

# 常用 CLI 流程
node dist/cli.js init
node dist/cli.js install-skill
node dist/cli.js import "$env:USERPROFILE\.codex\AGENTS.md"
node dist/cli.js sync --target dsh --dry-run
node dist/cli.js sync --target dsh
node dist/cli.js doctor
node dist/cli.js report --days 7
node dist/cli.js ui
```

安装技能后，新开 DSH 会话说 **“记下来：……”**、**“复盘”** 或 **“周报”** 即可使用。示例文件见 [docs/examples/rule-sample.md](docs/examples/rule-sample.md) 和 [docs/examples/weekly-report.md](docs/examples/weekly-report.md)。

## 多端支持矩阵

| 宿主 | 打开入口 | 能力范围 | 同步目标 | 当前状态 |
| --- | --- | --- | --- | --- |
| **DSH Desktop** | 左侧栏 → **Tailor** | 规则开关、双语界面、隔离 v3 画像 | `$DSH_HOME/AGENTS.md` | Windows 已验证 |
| **Codex Desktop** | 插件 → 管理 → Tailor → **打开设置** | 规则开关、双语界面、隔离 v3 画像 | `$CODEX_HOME/AGENTS.md` | Windows 已验证（安装器依赖 Windows `tailor.cmd`） |
| **Antigravity App 2.34+** | 左侧 Plugins → **Tailor** | 规则开关、双语界面、隔离 v3 画像 | 管理共享规则库（无独立同步目标） | Windows App 2.42.0 已验证 |
| **本地 Web（`tailor ui`）** | `http://127.0.0.1:7575` | 只读五标签仪表盘 | — | 自动化 + 真实 HTTP 进程验证 |
| **Claude Code / Desktop** | `7: 打开 Tailor 面板` 或 `/tailor` | 只读面板（富界面 SVG / 终端文字） | `$CLAUDE_CONFIG_DIR/CLAUDE.md`（文件级测试） | 冻结只读 `0.2.1` |

`tailor install-ui --dry-run` 只做探测不写入；非交互授权可用 `tailor install-ui --apply dsh,codex,antigravity --json`。自动探测失败时可设置 `TAILOR_DSH_BIN`、`TAILOR_CODEX_BIN`、`TAILOR_AGY_BIN` 或 `TAILOR_CLAUDE_BIN` 指向可执行文件绝对路径。兜底界面始终为 `tailor ui --port 0`。

<details>
<summary><b>各宿主安装细节与 Windows 排查</b></summary>

- **DSH**（[`dsh-plugin/README.md`](dsh-plugin/README.md)）：先执行 `npm run build`，再通过 DSH 插件管理器安装本地 `dsh-plugin/`（Web 配置加 `--dsh-profile web`）。桌面版需先启动一次并完全退出后再安装。
- **Codex**（[`codex-plugin/README.md`](codex-plugin/README.md)）：确保 `tailor` 在 `PATH` 中，执行 `codex plugin marketplace add "<repo>\codex-plugin"` 与 `codex plugin add tailor@tailor-local --json`。Tailor 仅注册 `settings` 入口，避免宿主在面板底部叠加聊天输入条。
- **Antigravity**（[`antigravity-plugin/README.md`](antigravity-plugin/README.md)）：执行 `tailor install-ui --apply antigravity`。Windows 依次查找 `TAILOR_AGY_BIN`、`%LOCALAPPDATA%\agy\bin\agy.exe`、`PATH`。若创建 `.install-*` 被拒，用 `tailor install-ui --dry-run --json` 核对 CLI 路径并参考[排查说明](antigravity-plugin/README.md#troubleshooting-on-windows)。CLI 与 IDE 不显示图形面板。
- **Claude Code**（[`claude-plugin/README.md`](claude-plugin/README.md)）：冻结于只读 `0.2.1`（已停止新增开发）。可通过 `claude plugin marketplace add "<repo>\claude-plugin"` 与 `claude plugin install tailor@tailor-local` 安装，或用 `claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"` 单会话试用。

</details>

## 常用 CLI 速查

| 分类 | 命令 |
| --- | --- |
| **规则与确认** | `init [--git]` · `add` · `candidate` · `candidates` · `confirm <id>` · `reject <id>` · `list [--all] [--json]` · `show <id>` · `enable <id>` · `disable <id>`（支持 `--conflicts-with`、`--supersede`、`--keep-both`） |
| **同步与校验** | `import <file>` · `sync --target dsh\|codex\|claude-code [--project <dir>] [--dry-run] [--check]` · `doctor [--target] [--project] [--json]` |
| **成长与导出** | `correction "<原话>" [--rule <id>] [--agent manual\|dsh] [--project <dir>] [--source session\|retro]` · `report [--days 7] [--out] [--json]` · `prune [--days 30] [--json]` · `profile [--out] [--json]` · `card [--project] [--out]` |
| **界面、画像与安装** | `ui [--port <n>] [--json]` · `mcp` · `user-profile ...` · `install-ui [--dry-run] [--apply <hosts>] [--json]` · `install-skill [--force]` |
| **预览工具** | `schedule "<任务>" [--effort <level>] [--child "<子任务>"] [--child-effort <level>] [--project <dir> \| --thread <uuid>] [--json]` |

完整参数说明请运行 `tailor --help`。

## 数据位置、安全边界与已知限制

### 本地目录与同步目标

- **规则库**：`~/.tailor/`（`rules/`、`candidates/`、`legacy/`、`reports/`、`events.jsonl`、`config.json`），可用 `TAILOR_HOME` 或 `--home` 覆盖。
- **动态画像库**：`~/.tailor-profile/`（与 `~/.tailor/` 严格隔离）。
- **全局同步目标**：`$DSH_HOME/AGENTS.md`（默认 `~/.dsh/AGENTS.md`）、`$CODEX_HOME/AGENTS.md`（默认 `~/.codex/AGENTS.md`）、`$CLAUDE_CONFIG_DIR/CLAUDE.md`（默认 `~/.claude/CLAUDE.md`）。
- **项目级同步**：`tailor sync --project <dir>` 写入 `<dir>/AGENTS.md`（`dsh` / `codex`）或 `<dir>/CLAUDE.md`（`claude-code`），包含全局 active 规则 + 该项目 active 规则（位于 `## Project rules (higher priority)` 下）；全局 legacy 包不复制进项目文件。
- **DSH 技能**：`tailor install-skill` 安装至 `$DSH_AGENTS_HOME/skills/tailor`（默认 `~/.agents/skills/tailor`）。

### 安全边界

- **拒绝静默入库** — 候选规则与生效规则物理隔离，未确认绝不生效；冲突必须显式选择 `--supersede` 或 `--keep-both`。
- **受管区块保护** — `tailor sync` 只修改成对的 `tailor:begin` / `tailor:end` HTML 注释区块，标记不成对直接拒写，首次改动已有文件前备份 `<file>.tailor.bak`。
- **只读本地 Web** — `tailor ui` 仅绑 `127.0.0.1`、无写接口、非本机 `Host` 返回 `400`、非 `GET` 返回 `405`，附带严格 CSP 与 `no-store`，无外部资源、无 `innerHTML`。
- **零运行时依赖、零模型 API 调用** — 全部逻辑本地运行于 Node.js 20+。

### 当前范围与已知限制（`v0.4.0`）

- **`v0.4.0` 暂不包含**：动态画像同步区块（阶段 2 契约已定稿待编码）、ZHE-11 日常会话自动钩子与真实试用、其他面板写操作（确认候选、编辑/删除规则、触发 `sync`）、登录鉴权或远程访问、自动刷新轮询、规则包/市场界面、桌面壳、云同步与团队功能。
- **ZHE-11 状态**：L1/L2/L3 已冻结，Antigravity 首轮 8/8 只读试点达 `green`；提取偏差校准协议已同步宿主技能目录，但新会话 3–5 轮靶向复测尚待执行。
- **Claude Code / Desktop**：冻结于只读 `0.2.1` 且不纳入后续 UI 验收；Codex 与 Claude Code 指令同步有文件级测试，加载时机由各宿主控制。
- **Growth 统计口径**：仅基于显式记录的 `correction.observed` 事件；漏记不影响分母、重复记录会虚增分母，复发率为零不等于完全遵守。
- **平台覆盖**：桌面 UI 实机验收在 Windows 完成，CI 覆盖 Linux 上的 Node 20 / 22 / 24。

## 和其他规则同步工具有什么不同？

[Rulesync](https://rulesync.dyoshikawa.com/guide/configuration.html) 和 [Ruler](https://www.npmjs.com/package/@intellectronica/ruler) 负责分发你已经写好的规则；Tailor 补的是它们跳过的一层：**规则从哪来、谁批准、冲突怎么办、纠正是否还在复发。** [TellOnce](https://arxiv.org/abs/2606.13174) 等研究证明“纠正 → 持久、有作用域的行为规则”有效，Tailor 把它做成了日常可用的本地跨 agent 工作流。

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 仓库约束、安全护栏与多模型检查点协议 |
| [docs/PLAN.md](docs/PLAN.md) | 产品计划、数据模型与架构决策 |
| [docs/ISSUES.md](docs/ISSUES.md) | 工作队列、已完成里程碑与冻结/后置项 |
| [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md) | ZHE-12 v3 双区画像契约与阶段 2 同步区块规范 |
| [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md) | 跨端 UI 需求基线（`v1.7`） |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | 自动化回归与实机验收记录 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献说明 |

## 开发

```powershell
npm install
npm run typecheck
npm run build
npm test
```

多个 AI 模型共同修改本仓库时，每次完整改动后执行检查点：

```powershell
node scripts/checkpoint.mjs "这次改动的一句话说明"
```

它会创建本地提交、`backup/<时间戳>` 注释标签以及 `.backups/` 下的完整 `git bundle`（已被 git 忽略），不会自动推送。

## 许可证

[MIT](LICENSE)
