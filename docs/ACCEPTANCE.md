# Tailor — 验收记录

> 每次人工验收 / DSH 实测后追加一条；写清日期、环境、命令、结果、未验证项。
> 当前阶段：W1（T-01–T-05）与 T-06 已实现，DSH 首胜已实测；T-06 的两条人工脚本待执行。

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

- `node dist/cli.js add "回答先给结论，再给步骤" --category workflow` → `Added r-0001 [global] workflow: ...`。
- `node dist/cli.js sync --target dsh --dry-run` → 预览含新规则的受管区块，不写文件。
- `node dist/cli.js sync --target dsh` → `Synced %USERPROFILE%\.dsh\AGENTS.md (1 rule(s), 1 legacy pack(s))`；因为是首次修改已存在的目标文件，生成备份 `%USERPROFILE%\.dsh\AGENTS.md.tailor.bak`。
- `node dist/cli.js sync --target dsh --check` → passed；`node dist/cli.js list` → `r-0001 [global] workflow active`。
- DSH 加载验证：同步后，当前 DSH 会话重新注入 `~/.dsh/AGENTS.md`，受管区块中出现 `### workflow` 下的 `- (r-0001) 回答先给结论，再给步骤`；新规则路径可用。
- 结论：`add → sync → DSH 读取` 链路通过；受管区块外的内容保持不变，备份文件可回退。

### 2026-12-20 — T-06 DSH skill 实现与安装（自动检查）

- `npm run build`：通过；`npm test`：15/15 通过（含新增 `test/skill.test.mjs` 4 项：安装/覆盖/默认路径/`candidate → confirm → sync` 协议路径）。
- `node dist/cli.js install-skill` → `Installed Tailor skill at %USERPROFILE%\.agents\skills\tailor`；`install-skill --force` 替换已安装副本并写入 `skill.installed` 事件。
- 技能文件 `skills/tailor/SKILL.md` 已同步当前 CLI 参数（`--source-agent dsh --source-quote`、`--quote --agent dsh`、`--conflicts-with`）、`install-skill` 用法、T-07 未启用时的冲突降级（存候选、不覆盖）以及 Windows PowerShell 下 `tailor.cmd` 提示。
- `npm link` 后 `tailor.cmd --version` 输出 `0.0.0`、`tailor.cmd --help` 正常；`npm link` 生成的 `tailor.ps1` 在本机 PowerShell 执行策略下被拒绝，因此技能文档提示改用 `tailor.cmd`。同时修复了 CLI 入口判断：通过 junction/symlink 调用时用 realpath 比较 `argv[1]` 与 `import.meta.url`。
- DSH 技能发现与加载：安装后 DSH 会话的技能目录列出 `tailor`（描述包含“记下来”“复盘”触发词）；在该会话调用技能成功，返回内容取自 `%USERPROFILE%\.agents\skills\tailor\SKILL.md`（base directory 为 `C:\Users\zzy\.agents\skills\tailor`）。
- 说明：T-06 的两条人工脚本（①“记下来”→确认→新会话生效；②“复盘”→多条候选→逐条确认/拒绝→sync）尚未在真实 DSH 会话中由用户触发；自动测试覆盖了候选→确认→同步与技能安装路径。

## 未实测 / 已知限制

- `npm test` 在本机沙箱因 `spawn EPERM` 失败（测试断言本身通过）；CI 已用 Node 20/22/24 验证 `npm test` 通过（run 50504126818）。
- 真实 Codex 会话：当前环境 `codex` 不在 PATH；待订阅 Plus 并安装后补测。`tailor sync --target codex` 目前仅完成文件级单测。
- 真实 Claude Code 会话：当前环境 `claude` 不在 PATH；`tailor sync --target claude-code` 仅完成文件级单测。
- DSH 当前会话是否“实时热加载”未精确测量；本次观察到同步后当前会话被重新注入该文件，跨会话按 DSH 文档为新会话生效。
- 非 Windows 平台：未做人工验收。
- 尚未实现：项目级同步（T-08）、冲突裁决（T-07）、`doctor`、`report`。
- T-06 人工脚本（真实 DSH 会话触发“记下来”/“复盘”）待执行并补记；`tailor install-skill` 已实现，`tailor` 通过 `npm link` 在 PATH 上，PowerShell 下使用 `tailor.cmd`。
