# 对话收藏（dsh-conversation-bookmarks）

DeepSeek Harness 插件：收藏某一条 AI 回复（连同它对应的提问），添加备注，并快速定位回那一轮对话。

![对话收藏插件预览](docs/promo/cover.png)

缩略图模式演示：

![卡片缩小为 60×60 缩略图](docs/promo/thumbnail-demo.gif)

## 功能

- **回复操作行**：每条最终回复的操作行多一个书签按钮。点一下收藏，并弹出备注输入框（Enter 保存，Esc 关闭但保留收藏）；再点一次取消收藏（有备注会先确认）。
- **标题栏书签图标**：弹出「当前会话的收藏」列表气泡。每行显示备注 / 回答摘录 / 时间，`→` 定位到那一轮，卡片图标打开详情；右上角图钉「钉在最前」：点外面不关闭，切换会话也不关闭。未钉住时，点「→」或「查看详情」后列表会收起；钉住时列表保持展开。
- **详情卡片**：左侧是提问 + 回答全文（Markdown 渲染），右侧是备注（textarea，直接编辑，失焦或 Ctrl/Cmd+Enter 保存）。中间分隔条可拖、可吸附到最左/最右（双击复位），卡片可拖标题栏移动、八向拉伸、Esc 或 × 关闭。一次只开一张。默认大小约为 DSH 窗口的 1/3（宽、高各自 1/3），分隔默认正文 78% / 备注 22%。
- **缩略图**：卡片标题栏的缩略图按钮把卡片收成一枚 60×60 的悬浮缩略图，显示我的备注（没备注就显示提问）。在缩略图任意位置按住即可拖动，双击恢复原卡片；文字不可选中/复制。缩略图位置、缩小状态以及原卡片的位置/大小/分隔都分别记住。
- **每会话独立的卡片状态**：切到另一个会话时旧卡片收起；如果那个会话之前开着卡片，会按原样恢复（哪条收藏、位置、大小、分隔比例、缩略图状态）。状态持久化在 localStorage。
- **卡片里的图**：卡片里的 Markdown 围栏走 Chat 自己的 `conversation.chat.markdown.fence` HOC 槽。装了看图插件（如 `dsh-diagram-view`）时，mermaid / echarts / Graphviz 等围栏在卡片里同样渲染成图，并保留该插件提供的预览 / 源码 / 展开 / 画廊按钮；没装时回退成普通代码块。在该卡片里双击图或点 ⤢ 打开看图插件的画廊时，画廊被限定在卡片窗口内（不会盖住主对话），关闭画廊后解除。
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
- 卡片位置/大小/分隔比例、缩略图状态（`mini` / `minX` / `minY`）按 sessionId 存在 localStorage `dsh.bookmarks.cards.v1`；缩略图状态不会改掉原卡片的几何和分隔。
- 图渲染桥接：`BookmarkAction` 本来就在 ChatView 的 React 子树内，用 `useMarkdownDelegate()` 拿到 ChatView 的 `renderSlot('conversation.chat.markdown.fence', ...)` 闭包，再通过 `ReactDOM.createPortal` 把图层渲染进卡片里对应围栏的占位元素。所以注册到这个 fence HOC 槽的图层插件（不只是 mermaid）自动对卡片生效。

## 已知限制

- 「钉在最前」和卡片拖拽都在 DSH 窗口内部（`shell.overlay`）；没有、也不会创建操作系统级置顶窗口。
- 定位依赖轮次导航按钮的 aria-label 文案（含「轮」/「turn」）。文案变了会退化到行兜底。
- 只存引用 + 摘录，不存全文副本：消息不存在或会话被删后会显示「原会话已不可用」。
- 跨会话定位依赖 Chat 视图的加载；只在「对话」视图下可用。
- 图渲染依赖 ChatView 当前挂载着至少一条 AI 回复的 `BookmarkAction` 作为桥接点；没有该挂载点时（如 Chat 视图未显示）围栏只显示源码。
- 卡片内画廊的限定范围是打开时的卡片矩形；画廊打开后再拖动卡片不会跟随更新。

## 开发 / 测试

- `index.js`：Host 侧（RPC 读取 + Config schema）。
- `client.js`：浏览器侧（所有 slot 界面）。
- `test/*.test.cjs`：jsdom + React 的回归测试（resize、pin、tooltip、每会话卡片状态、fence 桥接等）。依赖在 `test/package.json`，`cd test && pnpm install --ignore-scripts` 之后运行：

```bash
cd test
node resize.test.cjs ../client.js
```

## 社区

本项目认可并感谢 [LINUX DO](https://linux.do) 社区。欢迎试用、提 Issue 或 PR。

## License

MIT
