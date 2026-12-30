<div align="center">

<img src="antigravity-plugin/assets/tailor.svg" width="64" height="64" alt="Tailor Logo" />

# Tailor

**让每个 AI 都适合你。**

把你确认过的纠正与 AI 自查候选变成可审计、可跨端迁移的个人规则，并辅以隔离的双区动态画像——纯本地、零依赖、不调模型 API。

[![Release](https://img.shields.io/badge/release-v0.4.0-10b981?style=flat-square)](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/runtime%20deps-0-0a7c62?style=flat-square)](#数据位置安全边界与已知限制)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [Release](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/tag/v0.4.0) · [产品计划](docs/PLAN.md) · [UI 基线](docs/UI_REQUIREMENTS.md)

<br />

![Tailor 中文总览仪表盘](docs/images/overview-zh.png)

</div>

---

## 为什么是 Tailor？

你对 AI 的要求常常散落在全局 `AGENTS.md` / `GEMINI.md` / `CLAUDE.md`、各种 skill 和不透明的平台记忆里。换个会话就忘、每个项目都要重复纠正，出了问题也说不清“这条规则从哪来、为什么和另一条打架”。

- **显式确认，而非暗中写入** — 没有你的确认，任何候选都不会变成生效规则；每条规则保留来源类型（`correction` / `manual` / `self-review`）、宿主、项目与时间。
- **主力三端对等同步** — 一条 `tailor sync --all` 依次同步 DSH（`AGENTS.md`）、Codex（`AGENTS.md`）和 Antigravity（`GEMINI.md`，24,000 字节预算），另支持 Claude Code（`CLAUDE.md`），绝不触碰受管区块外手写内容。
- **纯本地、零依赖** — Node.js + TypeScript，零运行时依赖，不调外部模型 API，不扫描历史会话日志。

## 工作流一览

```mermaid
flowchart LR
  A["显式纠正 / 实质性任务静默四向分流"] --> B["待定候选池\n（用户纠正或 AI 自查）"]
  B -->|"CLI 或原生面板一键确认"| C["生效规则库\n(~/.tailor/)"]
  C -->|"tailor sync --all / 面板一键同步"| D["受管区块同步\nDSH · Codex · Antigravity · Claude Code"]
  A -->|"correction.observed\n（用户纠正 / AI 自查漏执行）"| E["成长报告与瘦身建议\n（只读）"]
  F["隔离双区动态画像\n(~/.tailor-profile/)"] -->|"可选 --set-profile-sync\n（独立画像受管区块）"| D
  C --> G["三端原生控制台（UI v1.9）\nDSH · Codex · Antigravity"]
  F --> G
```

## 核心功能

### 三端原生「拍板 + 一键生效」控制台（UI v1.9）

在 **DSH Desktop**、**Codex Desktop** 和 **Antigravity App** 中打开 Tailor 原生面板：
- **规则启停开关与双语界面** — 逐条启停已确认规则，支持**简体中文**与 **English** 切换。
- **候选一键确认 / 驳回** — 总览与规则页直接确认或驳回待定候选；存在冲突时强制显式选择「取代旧规则并启用」或「两者均保留并启用」。
- **一键同步到宿主** — 顶部自动显示未同步漂移目标（`needsSync`），显式点击「一键同步到宿主」即可写入全局受管区块。
- **机械护栏提醒** — 窗口内复发或漏执行 ≥ 2 次的规则会显示醒目标签，提醒精简或下沉为脚本/lint/hook。
- **本地 Web 面板（`tailor ui`）** 始终保持**严格只读**（仅 `GET`，所有写请求返回 `405`）。

![Tailor 中文规则页与启停开关](docs/images/rules-zh.png)

### ZHE-12 v3 双区动态画像与可选独立同步区块

「说明书」页用四张选填纯文字卡片（`background`、`collaboration`、`cognition`、`boundaries`）在隔离目录 `~/.tailor-profile/` 中记录工作语境：

- **我的说明（`zone: "user"`）** — 由你亲手填写，AI 永不覆盖。
- **AI 自动画像（`zone: "ai"`）** — 单段客观陈述句，免审核更新；内置三类护栏拦截显式指令、隐性 AI 约束和性格定性标签，支持相邻版本对比、随时编辑、清空或从历史记录回退。
- **独立 UTF-8 配额池** — 单区上限 `600 B`，用户池 `1,800 B` + AI 池 `1,800 B`（活跃总顶 `3,600 B`）。
- **独立画像同步开关** — 默认关闭；可通过 `tailor sync --set-profile-sync user,ai` 持久化开启（或单次传 `--with-profile` / `--with-ai-profile`，用 `--remove-profile` / `--remove-ai-profile` 幂等清理），写入独立的 `tailor-profile` / `tailor-profile-ai` 全局受管区块，绝不泄漏 `history` 或 `basis`。

![Tailor 中文双区动态画像](docs/images/profile-zh.png)

### 成长闭环与静默四向收尾分流

- **`tailor correction`** 记录用户显式纠正（`session` / `retro`）或 AI 自查识别的已有规则漏执行（`--source self-review --rule <id>`，内置凭据与敏感原话标签拦截）。
- **`tailor candidate --source-kind self-review`** 允许宿主在发生可避免同因返工时静默攒入候选池（绝不自动 `add` 为生效规则），用户可在面板一键拍板。
- **`tailor report --days 7`** 在 **Growth** 区拆解用户显式纠正与 AI 自查漏执行，对比上一等长窗口复发率（口径严格基于已记录事件，不是遵守率）。
- **`tailor prune [--days 30]`** 全程只读，输出高复发、候选积压、近似重复和预算提醒（同时覆盖 DSH 64 KB 与 Antigravity 24,000 B 上限）。
- **`tailor card`** 导出不含来源引用的 active 规则纯文本卡，便于粘贴到网页 AI 对话。

## 快速开始

```sh
npm ci
npm run build
npm link

tailor --version
tailor init
tailor install-skill --force
tailor install-ui --dry-run
tailor install-ui
```

### 从源码运行与隔离演示

```powershell
# 隔离的端到端演示（不会触碰真实的 ~/.tailor、~/.tailor-profile 或宿主配置文件）
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1

# 常用 CLI 流程
node dist/cli.js init
node dist/cli.js install-skill --force
node dist/cli.js sync --set-profile-sync user,ai
node dist/cli.js sync --all --dry-run
node dist/cli.js sync --all
node dist/cli.js doctor
node dist/cli.js report --days 7
node dist/cli.js ui
```

刷新技能后，新开 DSH / Codex / Antigravity 会话说 **“记下来：……”**、**“复盘”** 或 **“周报”** 即可使用。

## 多端支持矩阵

| 宿主 | 打开入口 | 面板能力（UI v1.9） | 同步目标与预算 |
| --- | --- | --- | --- |
| **DSH Desktop** | 左侧栏 → **Tailor** | 规则开关、候选确认/驳回、双区画像、一键同步、双语界面 | `$DSH_HOME/AGENTS.md`（64 KiB） |
| **Codex Desktop** | 插件 → 管理 → Tailor → **打开设置** | 规则开关、候选确认/驳回、双区画像、一键同步、双语界面 | `$CODEX_HOME/AGENTS.md`（64 KiB） |
| **Antigravity App 2.34+** | 左侧 Plugins → **Tailor** | 规则开关、候选确认/驳回、双区画像、一键同步、双语界面 | `~/.gemini/config/GEMINI.md` / `$AGY_CONFIG_DIR/GEMINI.md`（24,000 B） |
| **本地 Web（`tailor ui`）** | `http://127.0.0.1:7575` | 严格只读五标签仪表盘（仅 `GET`，写请求 `405`） | — |
| **Claude Code（CLI 同步）** | — *（面板插件已退役）* | 仅 CLI 标准文件同步 | `$CLAUDE_CONFIG_DIR/CLAUDE.md`（64 KiB） |

`tailor install-ui --dry-run` 只做探测不写入；非交互授权可用 `tailor install-ui --apply dsh,codex,antigravity --json`。自动探测失败时可设置 `TAILOR_DSH_BIN`、`TAILOR_CODEX_BIN` 或 `TAILOR_AGY_BIN` 指向可执行文件绝对路径。兜底界面始终为 `tailor ui --port 0`。

## 常用 CLI 速查

| 分类 | 命令 |
| --- | --- |
| **规则与候选** | `init [--git]` · `add` · `candidate [--source-kind correction\|self-review] (--quote \| --basis)` · `candidates` · `confirm <id>` · `reject <id>` · `list [--all] [--json]` · `show <id>` · `enable <id>` · `disable <id>`（支持 `--conflicts-with`、`--supersede`、`--keep-both`） |
| **三端同步与校验** | `import <file>` · `sync [--target dsh\|codex\|antigravity\|claude-code \| --all] [--project <dir>] [--dry-run] [--check] [--with-profile\|--no-profile\|--remove-profile] [--with-ai-profile\|--no-ai-profile\|--remove-ai-profile]` · `sync --set-profile-sync user,ai\|user\|ai\|none` · `doctor [--target] [--project] [--json]` |
| **成长与导出** | `correction "<原话>" [--rule <id>] [--agent manual\|dsh\|codex\|antigravity\|claude-code] [--project <dir>] [--source session\|retro\|self-review]` · `report [--days 7] [--out] [--json]` · `prune [--days 30] [--json]` · `card [--project] [--out]` |
| **界面、画像与安装** | `ui [--port <n>] [--json]` · `mcp` · `user-profile status\|snapshot\|list\|ai-update\|user-save\|user-clear\|ai-save\|ai-clear\|ack-nudge` · `install-ui [--dry-run] [--apply <hosts>] [--json]` · `install-skill [--force]` |

完整参数说明请运行 `tailor --help`。

## 数据位置、安全边界与已知限制

### 本地目录与同步目标

- **规则库**：`~/.tailor/`（`rules/`、`candidates/`、`legacy/`、`reports/`、`events.jsonl`、`config.json`），可用 `TAILOR_HOME` 或 `--home` 覆盖。
- **动态画像库**：`~/.tailor-profile/`（与 `~/.tailor/` 严格隔离），可用 `TAILOR_PROFILE_HOME` 或 `--profile-home` 覆盖。
- **全局同步目标**：`$DSH_HOME/AGENTS.md`、`$CODEX_HOME/AGENTS.md`、`$AGY_CONFIG_DIR/GEMINI.md`（默认 `~/.gemini/config/GEMINI.md`）、`$CLAUDE_CONFIG_DIR/CLAUDE.md`。
- **项目级同步**：`tailor sync --project <dir>` 写入 `<dir>/AGENTS.md`（`dsh` / `codex` / `antigravity`）或 `<dir>/CLAUDE.md`（`claude-code`），包含全局 active 规则 + 该项目 active 规则（位于 `## Project rules (higher priority)` 下）。
- **技能目录**：`tailor install-skill --force` 仅同步 `SKILL.md` 与 `PROFILE.md` 至 `$DSH_AGENTS_HOME/skills/tailor`（默认 `~/.agents/skills/tailor`）。

### 安全边界

- **拒绝静默入库** — 候选规则与生效规则物理隔离，未确认绝不生效；冲突必须显式选择 `supersede` 或 `keep-both`。
- **受管区块保护** — `tailor sync` 只修改成对受管区块（`tailor` / `tailor-profile` / `tailor-profile-ai`），拒绝规则或画像正文注入保留标记，标记不成对或嵌套直接拒写，首次改动已有文件前备份 `<file>.tailor.bak`。
- **受控面板通道** — DSH 强制校验回环 + `Host` + `Origin` + `X-Tailor-Session` + `X-Tailor-Panel`；MCP 强制校验每会话随机 `capability` 与 app-only 可见性；Web `tailor ui` 仅绑 `127.0.0.1`、严格 `GET`-only（写请求 `405`）、无外部资源、无 `innerHTML`。
- **零运行时依赖、零模型 API 调用** — 全部逻辑本地运行于 Node.js 20+。

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 仓库约束、安全护栏与多模型检查点协议 |
| [docs/PLAN.md](docs/PLAN.md) | 产品计划、数据模型与架构决策 |
| [docs/ISSUES.md](docs/ISSUES.md) | 工作队列、已完成里程碑与冻结/后置项 |
| [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md) | ZHE-12 v3 双区画像契约与阶段 2 同步区块规范 |
| [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md) | 跨端 UI 需求基线（`v1.9`） |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | 自动化回归、真实进程 E2E 与实机验收记录 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献说明 |

## 开发

```powershell
npm install
npm run typecheck
npm run build
npm test
```

## 许可证

[MIT](LICENSE)
