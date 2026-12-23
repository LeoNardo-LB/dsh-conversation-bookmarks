# 对话收藏（dsh-conversation-bookmarks）

DeepSeek Harness 插件：收藏某一条 AI 回复（连同它对应的提问），添加备注，并快速定位回那一轮对话。

## 功能

- **回复操作行**：每条最终回复的操作行多一个书签按钮。点一下收藏，并弹出备注输入框（Enter 保存，Esc 关闭但保留收藏）；再点一次取消收藏（有备注会先确认）。
- **标题栏书签图标**：弹出「当前会话的收藏」列表气泡。每行显示备注 / 回答摘录 / 时间，`→` 定位到那一轮，卡片图标打开详情；右上角图钉「钉在最前」：点外面不关闭，切换会话也不关闭。
- **详情卡片**：左侧是提问 + 回答全文（Markdown 渲染），右侧是备注（textarea，直接编辑，失焦或 Ctrl/Cmd+Enter 保存）。中间分隔条可拖、可吸附到最左/最右（双击复位），卡片可拖标题栏移动、八向拉伸、Esc 或 × 关闭。一次只开一张。
- **每会话独立的卡片状态**：切到另一个会话时旧卡片收起；如果那个会话之前开着卡片，会按原样恢复（哪条收藏、位置、大小、分隔比例）。状态持久化在 localStorage。
- **左侧栏「对话收藏」**：跨会话的收藏总页，按会话分组（当前会话置顶），支持定位、看详情、编辑备注、删除。

## 安装

需要 DSH `0.3.0-rc.4` 或同一 0.3 系列。

```bash
dsh plugin --profile desktop add github:LeoNardo-LB/dsh-conversation-bookmarks
```

也可以在 DSH 的插件管理里把本目录作为本地插件安装。安装后如未加载，在插件页开关一次或重启宿主。

## 数据与原理

- 收藏记录（sessionId、两条消息的 messageId/seq、turn、摘录、备注、创建时间）存在 Host 的 user-settings 文档里（profile `cordis.patch.yml` 的 `conversation-bookmarks` 行 `config.items`），不进会话日志。
- 卡片全文通过插件自己的 Host RPC（`/conversation-bookmarks`）调用 `ctx.sessionQuery.readEvent` 读取，不依赖已加载的 Chat 窗口，也不翻 Chat 的历史页。
- 定位复用 Chat 轮次导航自己的按钮（`跳转到第 N 轮` / `加载并跳转到第 N 轮`）：先 `uiWorkspace.openSession(sessionId)`，找到该轮按钮后点击。找不到时才退回 `data-chat-turn` 行 + `scrollIntoView` + `loadThrough`。
- 卡片位置/大小/分隔比例按 sessionId 存在 localStorage `dsh.bookmarks.cards.v1`。

## 已知限制

- 「钉在最前」和卡片拖拽都在 DSH 窗口内部（`shell.overlay`）；没有、也不会创建操作系统级置顶窗口。
- 定位依赖轮次导航按钮的 aria-label 文案（含「轮」/「turn」）。文案变了会退化到行兜底。
- 只存引用 + 摘录，不存全文副本：消息不存在或会话被删后会显示「原会话已不可用」。
- 跨会话定位依赖 Chat 视图的加载；只在「对话」视图下可用。

## 开发 / 测试

- `index.js`：Host 侧（RPC 读取 + Config schema）。
- `client.js`：浏览器侧（所有 slot 界面）。
- `test/*.test.cjs`：jsdom + React 的回归测试（resize、pin、tooltip、每会话卡片状态等）。在装有 react@18、react-dom@18、jsdom@24 的目录里运行，例如：

```bash
node test/resize.test.cjs /absolute/path/to/client.js
```

## License

MIT
