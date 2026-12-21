# dsh-tailor-panel — DSH 原生 Tailor 只读面板

在 DeepSeek Harness 的侧栏里增加一个 **Tailor** 入口，点击后直接打开 Tailor 的只读仪表盘（总览 / 规则 / 成长 / 健康 / 个人 AI 说明书），不再需要手动启动 `tailor ui`。

## 要求

- DeepSeek Harness 0.3.x（使用 `webServer` 服务、`sidebar.panellist` 与 `main` keyed slot，以及 bundle patch 安装机制）。
- Tailor 仓库已执行 `npm run build`，存在 `dist/ui.js`（本插件复用 `buildUiState`，不重复计算任何指标）。
- 真实数据来自 `~/.tailor`（或 `TAILOR_HOME`）；未初始化时面板会显示友好错误。

## 安装

1. 在 Tailor 仓库根目录执行：

   ```powershell
   npm run build
   ```

2. 在 DeepSeek Harness 的插件管理器中安装本地插件目录 `dsh-plugin/`（bundle 名 `dsh-tailor-panel`）。
3. 侧栏出现 **Tailor** 入口，点击即可打开面板；刷新按钮会重新读取状态。

本插件只通过 DSH 插件管理器安装/更新/卸载，不手改 profile 文件。

## 行为与边界

- 只读：宿主插件只注册 `GET /tailor-dsh/api/state` 与 `GET /tailor-dsh/api/health`，没有写接口；非 GET 返回 405，未知路径 404。
- 数据定位：插件优先读取配置 `tailorDir` 或环境变量 `TAILOR_DIR`（Tailor 仓库根目录），否则使用插件目录的父级目录；`home` 使用配置 `home`、`TAILOR_HOME` 或 `~/.tailor`。
- 客户端通过 React 渲染动态文本（不使用 `innerHTML`）；无外部资源/CDN、无前端构建、无新增依赖；使用 DSH 主题 token，随深色/浅色主题切换。
- 保留 Tailor 的只读边界：不提供确认候选、启停/编辑/删除规则、触发 `sync` 等写操作；任何写能力都需要另行范围评审。
- 插件响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`。

## 测试

在 Tailor 仓库根目录：

```powershell
node --test test/dsh-plugin.test.mjs
```

测试使用临时目录和模拟 `ctx`/`webServer`，不会读写真实的 `~/.tailor` 或 DSH profile。
