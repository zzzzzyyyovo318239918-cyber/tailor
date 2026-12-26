# Tailor

> **让每个 AI 都适合你。**
> Tailor 把你已经做过的纠正，变成经你确认、可审计、可迁移的规则，让任何 AI agent 都能按适合你的方式工作。

**v0.4.0（发布准备中 / 候选发布）** 在 v0.3.0 的 DSH、Codex、Antigravity App 双语规则开关基础上，新增 **ZHE-12 v3 双区动态画像**（「我的说明」+「AI 自动画像」，独立隔离于 `~/.tailor-profile/`，暂未接入 `tailor sync`）以及 **ZHE-11 主动复盘冻结内核与隔离只读试点**（L1/L2/L3 冻结，Antigravity 首轮 8/8 试点达 `green`）。通过 **Language** 在简体中文与 English 之间切换，规则正文、引用原话与画像说明保留原文。

![Tailor 中文规则页与启停开关](docs/images/rules-zh.png)

先读 [docs/PLAN.md](docs/PLAN.md)（初始计划）、[docs/ISSUES.md](docs/ISSUES.md)（首批 issues）、[docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)（验收记录）和 [docs/UI_REQUIREMENTS.md](docs/UI_REQUIREMENTS.md)（UI 需求基线）。English: [README.md](README.md)。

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
6. 每次明确纠正都会在本地记成一条事件，报告的 Growth 区因此能看出规则是否还在被反复纠正（复发），`tailor prune` 也会给出复查建议——但它自己绝不改规则。

每条规则都带着来源：原话、工具、项目、时间。冲突会提示你裁决；停用一条规则只需要一条命令。

这不是“AI 学习你”，而是一层本地、可检查的规则，让任何 AI **适合你**——换工具、换模型也能带走。

## 快速开始

### 安装 v0.4.0（候选发布）

准备 Node.js 20 或更高版本及 npm；在 `v0.4.0` Release 正式发布后下载 [tailor-0.4.0.tgz](https://github.com/zzzzzyyyovo318239918-cyber/tailor/releases/download/v0.4.0/tailor-0.4.0.tgz)（或按下文从源码安装）。如果使用 DSH Desktop，请先启动一次并完全退出。在下载目录打开终端，执行以下命令。

```sh
npm install --global ./tailor-0.4.0.tgz
tailor --version
tailor init
tailor install-ui --dry-run
tailor install-ui
```

版本号应为 `0.4.0`。按提示选择要安装的宿主，重开宿主后按下表进入面板。若从源码安装，依次执行 `npm ci`、`npm run build` 和 `npm link` 来替代第一条命令，并保留源码目录。

**试用开关** 在「规则」页切换一条规则，再刷新确认状态。开关更新本地规则库并记录事件。更新宿主指令文件前，先用 `tailor sync --target codex --dry-run` 预览，确认后去掉 `--dry-run`。DSH 用户将目标改为 `dsh`。Antigravity App 可管理共享规则库，当前没有独立的同步目标。

| 检测到的宿主 | 确认后从哪里打开 |
|---|---|
| DSH | 首次启动桌面版后完全退出再安装，重新打开后点侧栏 **Tailor**。使用 Web 配置时加 `--dsh-profile web` |
| Claude Code | 新开会话，点输入框上方的 **7** 或输入 `/tailor`。富界面显示图表，终端自动显示文字 |
| Codex 桌面版 | 插件 → 管理 → Tailor → 打开设置，必要时重启。当前 MCP 启动器依赖 Windows 的 `tailor.cmd` |
| Antigravity App 2.34+ | 直接点左侧 Plugins 下方的 **Tailor**。用 `tailor install-ui --apply antigravity` 单独安装，需 `agy` 或指定 `TAILOR_AGY_BIN`。CLI 和 IDE 不显示图形面板。[插件说明](antigravity-plugin/README.md) · Windows 2.42.0 官方目录安装后实测通过 |

- `tailor install-ui --dry-run` 只检查可执行文件和随包资源。交互终端按宿主询问，按回车跳过。单独使用 `--json` 或重定向输入时只预览。
- 自动化可用 `tailor install-ui --apply dsh,codex,antigravity --json` 明确授权列表中的宿主。它会通过官方管理器登记本地插件，复查结果，跳过已有项。任一指定宿主不可用时退出码为 1，其他宿主继续。不会升级、卸载或覆盖不同来源。安装登记成功后还需从宿主实际打开验证。
- 找不到命令时，可用 `TAILOR_DSH_BIN`、`TAILOR_CLAUDE_BIN`、`TAILOR_CODEX_BIN` 指定各自 CLI 的绝对路径。失败时可先用 `tailor ui --port 0`。规则同步和 `install-skill` 仍独立运行。

### 从源码运行 CLI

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
node dist/cli.js prune
node dist/cli.js ui
```

也可以运行隔离的临时目录演示（不会触碰真实的 `~/.tailor`、`~/.dsh`、`~/.codex` 或 `~/.claude`）：

```powershell
powershell -ExecutionPolicy Bypass -File docs\examples\demo.ps1
```

示例文件：[docs/examples/rule-sample.md](docs/examples/rule-sample.md) 和 [docs/examples/weekly-report.md](docs/examples/weekly-report.md)。

现已可用：`init`、`install-skill`、`import`、`add`、`candidate` / `candidates`、`confirm` / `reject`、`list`、`show`、`disable` / `enable`、显式冲突裁决（`--conflicts-with` 配合 `--supersede` / `--keep-both`）、`dsh` / `codex` / `claude-code` 全局与项目目标的 `sync`（支持 `--dry-run` / `--check`）、`doctor`（`--target`、`--project`、`--json`）、`report`（`--days`、`--out`、`--json`）、`profile`（`--out`、`--json`）、`card`（`--project`、`--out`）、`correction`（`--rule`、`--agent`、`--project`、`--source`、`--json`）、`prune`（`--days`、`--json`）、`ui`（`--port`、`--json`）和 `mcp`（Codex 插件用的 stdio MCP server）；原生面板分别位于 `dsh-plugin/`、`codex-plugin/`、`antigravity-plugin/` 与 `claude-plugin/`。安装技能后，新开 DSH 会话说 **“记下来：……”**、**“复盘”** 或 **“周报”** 即可使用。

`tailor card` 输出不含来源引用的纯文本规则卡，可直接粘贴到网页 AI 对话中；这是 V2 网页集成的雏形，不是集成本身。

### 智能调度本地预览

```sh
node dist/cli.js schedule "跨模块重构配置加载" --effort medium --child "排查并发问题" --child-effort high
node dist/cli.js schedule "修正标题错别字" --project . --json
```

构建后即可预览，无需 `init`。默认在当前目录规划新会话，也可用 `--thread <uuid>` 代替 `--project` 预览续接。主任务和子任务分别按关键词给出建议和依据，档位可选 `auto`（默认）、`low`、`medium`、`high`、`xhigh`。续接只支持文本，原会话档位保持不变。只有 `--child` 会附加委派请求。命令会在本地显示完整消息，不保存、不发送、不启动任务。

### 成长闭环（v0.2）

```powershell
tailor correction "You skipped the steps again" --agent dsh                 # 新纠正事件
tailor correction "You skipped the steps again" --rule r-0001 --agent dsh  # 命中 active 规则的复发事件
tailor report --days 7                                                     # Growth 区 + 上一窗口
tailor prune                                                               # 只读复查建议
```

- `tailor correction "<原话>" [--rule <rule-id>] [--agent manual|dsh] [--project <dir>] [--source session|retro] [--json]` 向 `~/.tailor/events.jsonl` 追加一条 `correction.observed` 事件；不改规则、候选或同步目标。`--rule` 必须指向存在且 **active** 的规则；不存在的、已停用的规则或候选 id 都会被拒绝。
- `tailor report --days 7` 增加 **Growth** 区：窗口内纠正总数、复发数（带 `rule_id` 的事件）、复发率、前一等长窗口、Top 复发规则及其当前状态，以及 prune 四桶计数摘要。复发率只基于已记录事件：漏记的纠正不进分母，重复记录会虚增分母；不扫描会话日志，**不是**遵守率。
- `tailor prune [--days 30] [--json]` 只读、退出码 0，分四桶：`high_recurrence`（窗口内复发 ≥ 2 的 active 规则，附最近原话）、`pending_candidates`（超过 `--days` 未处理的候选）、`near_duplicates`（同 scope、同 category 的 active 规则对：归一化后相同或去空白标点后的字符二元组 Jaccard ≥ 0.75）、`budget`（active 规则 > 50，或 DSH 全局注入块达到 64KB 预算的 80%）。它不自动停用/合并/删除规则、不写事件；零复发或长期未复发的规则不会被建议淘汰。
- DSH 技能会先记录明确纠正（每条只记一次、静默、逐字、不含密钥/隐私），再走不变的确认闸门；“复盘”和“周报”会展示 Growth 报告与 prune 建议，并对每条复发规则用 `ask_user_question` 让你选择改写/停用/保留。

### 只读本地 Web 面板（v0.3）

```powershell
tailor ui            # 打开 http://127.0.0.1:7575
tailor ui --port 0   # 自动选空闲端口并打印 URL
```

- `tailor ui [--port <n>]` 启动只绑定 `127.0.0.1` 的本地**只读**仪表盘（默认端口 `7575`，`--port 0` 自动选空闲端口并打印 URL）；`tailor ui --json` 只把同一份 `UiState` JSON 打印一次后退出，不启动服务（Claude Code 面板读取的就是它）。由 CLI 进程直接提供单个内联 HTML/CSS/JS 页面（`src/ui-page.ts`）与 `GET /api/state`（`src/ui.ts`）；没有写接口、没有鉴权、不允许远程绑定、不增加依赖、不加载外部资源/CDN，页面不使用 `innerHTML`。
- 页面包含五个标签页：总览、规则（搜索与 scope/category/state 过滤）、成长（窗口、复发率、Top 复发规则、prune 四桶与口径说明）、健康（doctor findings/targets、区块预算、近似重复、pending 候选、legacy 包）、个人 AI 说明书（active 全局规则按分类）。数据全部来自 CLI 同一套 `buildReport` / `buildPruneReport` / `runDoctor` / `buildProfile`，每次加载页面读一次快照。
- 非本机 `Host` 请求返回 400，非 GET 返回 405（`Allow: GET`）；响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer` 与严格 CSP。Ctrl+C 停止。

### DSH 原生侧栏面板（v0.3）

同一套仪表盘也可以直接在 DeepSeek Harness 里通过侧栏入口打开（插件包 `dsh-tailor-panel`，位于 [`dsh-plugin/`](dsh-plugin/README.md)）：

1. 先构建 Tailor：`npm run build`（插件读取 `dist/ui.js`）。
2. 在 DSH 插件管理器里安装本地 `dsh-plugin/` 目录，然后点击 DSH 侧栏的 **Tailor** 入口。
3. DSH、Codex 和 Antigravity 均支持 **Language** 切换简体中文与 English。「规则」页的开关保存到本地规则库并记录事件，更新目标文件需另行运行 `tailor sync`。「说明书」页另提供隔离的 ZHE-12 v3 双区动态画像（`~/.tailor-profile/`），当前暂未接入 `tailor sync`。

### Codex 原生面板（v0.3）

同一套仪表盘也可以通过本地插件在 OpenAI Codex 桌面版里打开（见 [`codex-plugin/README.md`](codex-plugin/README.md)）：

1. 先构建 Tailor，并确保 `tailor` 在 PATH 上（例如 `npm run build` + `npm link`）；插件会启动 `tailor.cmd mcp`（或 `tailor mcp`）。
2. 通过 Codex 安装本地市场与插件：

   ```powershell
   codex plugin marketplace add "<repo>\codex-plugin"
   codex plugin add tailor@tailor-local --json
   ```

   如果 `codex` 不在 PATH 上，请使用桌面版自带的 `codex.exe`（位于其 `app\resources\` 目录）。
3. 若插件未出现，重启一次 Codex 桌面版；然后进入 Codex **插件 → 管理 → Tailor → 打开设置** 打开仪表盘。面板显示在设置界面中，没有聊天输入条，内容与 Web 面板一致（总览 / 规则 / 成长 / 健康 / 说明书）。Tailor 不注册 `global` 入口：Codex 会给全局入口叠加无法由插件隐藏的聊天输入条。
4. 页面通过 MCP Apps 与 Codex 通信。仅 `tailor.setRule`（规则开关，`~/.tailor/`）与 `tailor.setProfile`（隔离的 ZHE-12 v3 双区用户画像操作，`~/.tailor-profile/`）可以更改本地状态。

### Claude Code 原生面板（v0.3，冻结只读存量）

Claude Code / Claude Desktop 原生面板专项已停止新增开发，保留只读 `0.2.1` 存量，不纳入后续 UI 实机验收。

同一套只读仪表盘也可以通过本地插件在 Claude Code 里作为原生面板打开（见 [`claude-plugin/README.md`](claude-plugin/README.md)）：

1. 先构建 Tailor，并确保 `tailor` 在 PATH 上（`npm run build` + `npm link`）；面板会运行 `tailor ui --json`。
2. 添加本地市场并安装插件：

   ```powershell
   claude plugin marketplace add "<repo>\claude-plugin"
   claude plugin install tailor@tailor-local
   ```

   只想临时试一次、不安装：`claude --plugin-dir "<repo>\claude-plugin\plugins\tailor"`。
3. 新开会话（或运行 `/reload-plugins`）后，输入框上方一行会显示 **`7: 打开 Tailor 面板`** —— 空输入框按 `7`（或点击按钮；Desktop、VS Code 聊天面板与全屏终端均可点击），也可以像以前一样在命令列表里输入 `/tailor`。打开后按键 `1`–`5` 切换标签（总览 / 规则 / 成长 / 健康 / 说明书），**刷新数据** 重新读取状态，**Esc** 把焦点还给输入框。Claude Code 的 mods 不能注册 DSH 那样的侧栏条目或 Codex 那样的设置入口，所以用提示符上方这一行作为可见入口（宿主问卷占用该行时会隐藏，`/tailor` 始终可用）。
4. 需要带 mods 的 Claude Code：终端 v2.1.287+、Claude Desktop 的 Code 标签页 v2.1.286+、VS Code 扩展聊天面板 v2.1.299+（不拉取 feature flags 的会话例如 Bedrock 需 v2.1.304+）。hooks 在任何模型提供方（Claude 订阅、API key、Bedrock、Vertex、Foundry）下都会运行，但只有上述界面会绘制面板；`claude -p`、Agent SDK 以及 Desktop 的 WSL/SSH 会话不会显示。面板只读、自身不发网络请求、使用宿主自带的 Pane 元素，不新增依赖、无前端构建。Claude Desktop 与 VS Code 聊天面板中面板为**图形化仪表盘**（内联 SVG：关键指标卡、复发率环图、分类/活动图、Top 复发规则排名、健康卡、注入预算进度条、来源构成，每块带 `alt` 摘要），终端保持文字行布局。

### v0.4 不做

动态画像接入 `tailor sync`（阶段 2 独立画像同步区块契约已于 [docs/DYNAMIC_PROFILE.md](docs/DYNAMIC_PROFILE.md#7-阶段-2--独立画像同步区块契约2026-12-26-评审定稿尚未实现) 定稿，尚未编码）、ZHE-11 日常会话自动接入与真实试用（仍限隔离只读试点）、其他面板写操作（确认候选、编辑/删除规则、触发 `sync`）、登录鉴权或远程访问、自动刷新轮询、规则包/市场界面、桌面壳、网页聊天/浏览器扩展、技能/工作流生成、规则包/社区市场、自动会话扫描、云同步、团队功能、付费模型 API 调用。仍然零运行时依赖、不调模型 API。

### 已知限制

- Windows 上已验证 DSH、Codex、Antigravity App 的规则开关、中英文切换与隔离 ZHE-12 v3 双区动态画像（`~/.tailor-profile/`）；动态画像**尚未**接入 `tailor sync`。Windows 上显式指定的 `TAILOR_AGY_BIN` 优先，其次查找 `%LOCALAPPDATA%\agy\bin\agy.exe`，最后查 PATH。若创建 `.install-*` 被拒，用 `tailor install-ui --dry-run --json` 核对 CLI 路径，改用正式安装的 CLI 后重试。[排查与回退](antigravity-plugin/README.md#troubleshooting-on-windows)
- ZHE-11 主动复盘内核保持 L1/L2/L3 冻结，Antigravity 首轮 8/8 只读试点达 `green`；校准协议已同步至宿主技能目录，但新会话 3–5 轮靶向复测尚待执行，日常自动接入未授权。
- Claude Code / Claude Desktop 面板保留只读 `0.2.1` 存量，已停止新增开发且不纳入后续 UI 验收。Codex 与 Claude Code 的指令文件同步有文件级测试，具体会话的加载行为取决于宿主。
- 非 Windows 平台未做人工验收（CI 覆盖 Node 20/22/24）。
- Growth 指标依赖纠正记录的完整度：漏记的纠正不进分母，重复记录会虚增分母；复发率为零或没有变化也可能只是记录不全，不等于完全遵守。
- 只读 Web 面板（`tailor ui`）目前由自动化测试和真实进程 HTTP 检查核验；无头环境未做人工浏览器点击走查。它保持严格只读、无鉴权，必须只监听 `127.0.0.1`。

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

## 规则包与社区计划

后续计划支持导入、导出可追溯的纯文本规则包，安装前预览变更并确认。首个社区索引计划使用 Git。详见 [T-15 和 T-16](docs/ISSUES.md)。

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
