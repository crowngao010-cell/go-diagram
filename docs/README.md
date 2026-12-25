# go-diagram 插件文档站

`docs/` 是插件机制的**可交互文档**：既有按章节组织的 API 文档，也有能真正 `installPlugin()` 安装 / 卸载的插件示例。全部为静态资源，由仓库根目录的 Vite dev server 直接服务。

[v2.0 候选版技术指南](v2.0.md) · [验收记录](roadmap-v2.0.md) · [监控与编排](../pages/production.html)

## 目录结构

| 文件 | 作用 |
|---|---|
| `index.html` | 文档站入口（侧栏导航 + 内容区 + 本页目录） |
| `playground.html` | 插件示例（画布 + 插件卡片 + 注册表统计 + 事件日志） |
| `docs.css` | 文档站共享样式（浅色默认 / 深色切换、排版、代码块、插件示例） |
| `content.js` | 文档内容源：7 章 blocks 数据 + `sectionText()` 搜索文本抽取 |
| `app.js` | 文档站逻辑：hash 路由、分组导航、全文搜索、代码高亮 / 复制、主题、查看源码 |
| `playground.js` | 插件示例逻辑：动态 `import()` 插件 → 安装 → `demo.apply()` → 卸载时 `demo.revert()` + dispose |
| `plugins/*.js` | 4 个可安装示例插件（ESM，默认导出 plugin，另导出 demo 元数据） |

## 运行

```bash
yarn dev                        # 启动 Vite（默认 http://127.0.0.1:5173）
# 打开 /docs/index.html 与 /docs/playground.html

node scripts/run-tests.mjs      # 全量用例，含 tests/docsPlugins.test.ts
node scripts/smoke-docs.mjs     # Chrome CDP 端到端校验（需带 --remote-debugging-port=9222 的 Chrome）
```

文档站与示例库共用 `go-diagram:demo:theme` 这个 localStorage key，主题选择三处一致；「查看源码」复用 `demo/source.js` 的 `installSourceViewer()`，弹窗只展示当前组件示例的专属源码 `PAGE_SOURCES.docs` / `PAGE_SOURCES.playground`（`exampleFiles()`，不含通用框架与页面 HTML 骨架）；完整清单 `sourceFiles()` 仍供构建产物拷贝 `sources/`。源码清单按 **JavaScript / TypeScript** 两类分组（另有「样式与资源」），面板顶部可切换语言，样式由 `demo/source.css` 统一注入；`docs/` 下的 `.js` 与 `scripts/*.mjs` 属 JavaScript 一侧，`src/`、`tests/` 下的 `.ts` 属 TypeScript 一侧。

## 文档章节

`content.js` 的 `SECTIONS` 是纯数据，每章包含 `id / group / title / lead / blocks[]`。block 支持：

| type | 字段 | 说明 |
|---|---|---|
| `h` | `text` | 二级标题，自动生成 TOC 锚点 |
| `p` | `text` | 段落 |
| `list` | `items[]` | 无序列表 |
| `code` | `lang`, `code` | 代码块（行号 + 语法高亮 + 复制） |
| `table` | `head[]`, `rows[][]` | 表格 |
| `note` | `text`, `warn?` | 提示框（warn 为警示样式） |
| `examples` | `items[]` | 功能点 → 组件示例卡片：每项含 `tag / title / href / desc / apis / code`，由 `app.js` 的 `examplesHtml()` 渲染为卡片网格并纳入搜索 |
| `html` | `html` | 原生片段（如架构示意图） |

段落 / 列表 / 表格 / 提示支持 `` `反引号` `` 行内代码、`**加粗**` 与 `[文字](链接)`。新增章节：往 `SECTIONS` 追加一项、在 `GROUPS` 里挂到对应分组即可，路由、导航、搜索与 TOC 会自动生效。`Diagram API 详解` 一章用 `examples` 把示例库首页的 16 个功能点逐一配上关键 API 与组件示例片段。

## 示例插件

`plugins/` 下每个模块都是独立可安装的 ESM 插件：

| 模块 | 注册表 | 注入定义 |
|---|---|---|
| `neon-theme.js` | `themes` + `animations` | 霓虹主题、发光流动动画 |
| `shape-pack.js` | `icons` + `nodePresets` + `lineStyles` | 2 个 SVG 图标、2 个节点模板、双虚线线型 |
| `layout-pack.js` | `layouts` + `routers` | 错落瀑布布局、正交折线路由 |
| `tool-pack.js` | `tools` + `renderers` | 坐标探查工具、紧凑组合渲染器 |

约定：

```js
import { createPlugin, themes } from '../../src/index.ts'

export const plugin = createPlugin({
  name: 'my-plugin', version: '1.0.0', description: '...',
  install({ registries }) {
    themes.register({ ...themes.active, name: 'my-theme', label: '我的主题', builtin: false })
    return () => { registries.themes.unregister('my-theme') }  // 精确卸载
  }
})
export default plugin
export const demo = {
  registrations: ['my-theme'],
  apply(diagram) { diagram.setTheme('my-theme') },
  revert(diagram) { diagram.setTheme('light') }
}
```

- `install()` 里完成所有注册，返回卸载函数；只 `unregister()` 自己注册的名字，不要 `clearCustom()`。
- `demo.apply()` 负责把效果应用到画布，`demo.revert()` 负责先切回内置名字，插件示例会在 dispose 前调用它。
- 新增插件后：在 `playground.js` 的 `PLUGINS` 数组登记，并在 `demo/source.js` 的 `PAGE_SOURCES.docs` / `playground` 中补上源码路径（查看源码面板与 `tests/demoSource.test.ts` 会校验文件存在）。
- 插件若需要与宿主通信，用 `window.dispatchEvent(new CustomEvent('go-diagram:plugin-event', { detail }))`，插件示例会写进日志；不要反过来 import 示例库代码。

## 验证覆盖

- `tests/docsPlugins.test.ts`：4 个插件逐个 / 全部安装后的注册表增量、定义内容、布局与路由真实可执行，以及卸载回滚与 dispose 幂等。
- `tests/demoSource.test.ts`：docs / playground 源码清单无重复、文件真实存在、入口 HTML 与安装入口已接入。
- `scripts/smoke-docs.mjs`：浏览器内验证文档站章节切换、搜索、代码高亮、查看源码（含 JavaScript / TypeScript 分类筛选、角标与语言徽标、键盘跨组切换），以及插件示例安装 / 卸载 / 注册表统计 / 工具事件 / 零运行时异常；另含 3 条左侧菜单断言（分组 / 图标 / 当前位置指示、折叠与状态持久化、当前章节所在分组自动展开），共 28 项。

## 左侧导航

侧栏由 `app.js` 的 `renderSidebar()` 按 `GROUPS` 生成：顶部品牌区显示版本与章节数，每个分组是可折叠的 `<section class="nav-group">`（`<button class="nav-group-head">` 带章节计数与箭头），链接为 `.nav-link`，图标通过 `data-icon` + CSS 伪元素绘制，因此链接文本保持纯净；当前章节带 `.active`、`aria-current="page"` 与左侧指示条。

折叠状态存于 `localStorage` 的 `go-diagram:docs:nav-collapsed`，用事件委托绑定在 `#docSidebar` 上，章节重渲染不会丢失监听；切到某分组内章节时该分组会自动展开。窄屏（≤900px）下顶栏 `#navToggle` 可切换 `body.nav-hidden` 收起侧栏，分组标题 `position: sticky` 吸顶。
