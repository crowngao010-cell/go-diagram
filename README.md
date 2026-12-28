<div align="center">

# go-diagram

**基于 TypeScript、MVVM 和 SVG 的可扩展交互式图编辑器基础库**

不依赖任何运行时框架 · 数据与视图分离 · 布局算法可插拔 · 10 套统一注册表

[项目定位](PROJECT_POSITIONING.md) · [npm 包](https://www.npmjs.com/package/go-diagram) · [版本导航](#版本导航) · [示例库](#示例库按功能分类) · [目录](#目录)

</div>

| 版本 | 技术栈 | 测试 | 运行时依赖 | 默认主题 |
|:---:|:---:|:---:|:---:|:---:|
| **v2.0.0-rc.1** | TypeScript · SVG | **306 / 306 PASS** | **0** | 浅色（可切换） |

## 版本导航

| 版本 | 技术文档 | 演示示例 | 升级日志 |
|:---:|:---|:---|:---:|
| **v2.0 RC** | [模块与迁移](docs/v2.0.md) | [监控与编排](pages/production.html) | [2.0.0-rc.1](upgrades/2.0.0-rc.1.md) |
| **v2.0** | [稳定 API](docs/v2.0.md) | [监控与编排](pages/production.html) | [2.0.0](upgrades/2.0.0.md) |
| **v2.1** | [开发者工具规划](docs/roadmap-v2.0.md) | — | [2.1.0](upgrades/2.1.0.md) |
| **v1.9** | [嵌套容器](docs/v1.9.md) | [弹性排版](pages/containers.html) | [v1.9.0](upgrades/1.9.0.md) |
| **v1.8** | [智能连线与端口](docs/v1.8.md) | [路由与路径编辑](pages/routing.html) | [v1.8.0](upgrades/1.8.0.md) |
| **v1.7** | [精准排版](docs/v1.7.md) | [吸附与批量编辑](pages/editing.html) | [v1.7.0](upgrades/1.7.0.md) |
| **v1.6** | [大图与组件测量](docs/v1.6.md) | [万节点平移](pages/scale.html) | [v1.6.0](upgrades/1.6.0.md) |
| **v1.5** | [组件节点](docs/v1.5.md) | [混合组件节点](pages/components.html) | [v1.5.0](upgrades/1.5.0.md) |
| **v1.4** | [业务数据与声明式视图](docs/v1.4.md) | [服务监控与编辑](pages/business.html) | [v1.4.0](upgrades/1.4.0.md) |
| **v1.3** | [响应式运行时](docs/v1.3.md) | [响应式双画布](pages/runtime.html) | [v1.3.0](upgrades/1.3.0.md) |

> [!NOTE]
> **v1.0 已完成**：工程化地基（schema 校验 / 增量历史 / 测试体系）、渲染与规模化（增量渲染 / 视口裁剪 / 连线路由 / 主题）、交互与可达性（PointerEvent / 对齐 / 键盘 / 导出增强）、生态与插件化（统一 `Registry<T>` / 插件机制 / 渲染器与工具注册 / React · Vue 适配）。

> [!TIP]
> **本轮新增**：组合展开 / 收起、同心圆布局、按功能拆分的多页面示例库、悬浮视图工具栏（放大 / 缩小 / 恢复 / 全屏）、Overview 鹰眼小窗口、深浅主题（默认浅色）、预置节点拖放编排流程、500 节点性能基准与交互自检；每个演示页都具备保存 / 加载 / 恢复默认基础功能。详见 [示例库](#示例库按功能分类) 与 [500 节点性能基准](#500-节点性能基准)。

## 目录

|  |  |
|---|---|
| [当前能力](#当前能力) | [架构一瞥](#架构一瞥) |
| [快速开始](#快速开始) | [API 示例](#api-示例) |
| [连线线型](#连线线型) | [连线标签避让](#连线标签避让) |
| [自定义布局](#自定义布局) | [第三方节点图标库](#第三方节点图标库) |
| [节点组合](#节点组合) | [远程加载与数据保存](#远程加载与数据保存) |
| [目录结构](#目录结构) | [功能规划（路线图）](#功能规划路线图) |
| [示例库（按功能分类）](#示例库按功能分类) | [插件文档站](#插件文档站) |
| [视图工具栏与 Overview](#视图工具栏与-overview) | [同心圆布局](#同心圆布局) |
| [500 节点性能基准](#500-节点性能基准) | [当前已知限制](#当前已知限制) |
| [示例库部署](#示例库部署) |  |

## 特性速览

| 维度 | 能力 |
|---|---|
| 渲染 | 增量 DOM diff · 视口裁剪 · 画布背景网格 · 6 种布局 · 11 种线型 · 5 种路由 |
| 节点 | 10 种形状 + 自定义 path · 9 类内容项 · 35 内置图标 + Iconify / iconfont |
| 动画 | 21 种内置动画 · 连线数据流动 · 布局过渡 · 增删入场 / 出场 |
| 编辑 | 框选 / 多选 · 建连校验 · 复制粘贴 · 撤销重做 · 参考线吸附 · 键盘 / ARIA |
| 组合 | 嵌套组合 · 展开 / 收起 · 组内约束与布局 · 连线重映射 |
| 生态 | 10 套 `Registry<T>` · `installPlugin()` · React / Vue 适配 · 插件文档站与插件示例 |
| 工程 | schema 校验与迁移 · 增量历史 · 306 条用例 · 500 节点基准 · SVG / PNG / PDF 导出 |

## 当前能力

### 数据与模型

- **数据层**：`DiagramViewModel` 管理节点、连线、组合、节点/连线双选中集与变更事件，提供增删改查、事务化快照 `undo`/`redo`（一次拖拽手势只入一条历史）、剪贴板、建连校验、`load` 与 JSON 导出
- **事件层**：`EventBus` 提供泛型事件订阅（返回取消订阅函数）；派发时复制监听器集合，避免回调中增删订阅影响本次派发

### 表现力

- **图标库与第三方图标源**：独立 `src/icon`，内置 35 个描边风格矢量图标，无第三方依赖、离线可用；`IconDef` 支持 `paths` / `body`（任意第三方 SVG 片段）/ `symbol`（iconfont `<use>`）/ `char` + `fontFamily`（字体图标）/ `url` 五种形态。`iconSources` 注册表默认内置 **Iconify**（[icones.js.org](https://icones.js.org/) 同一套数据集，[api.iconify.design](https://api.iconify.design) 按 `prefix:name` 拉取），可注册 **iconfont**（symbol / font-class）、自定义 SVG、URL 源并按名称加载；`icons.register()` / `registerMany()` / `unregister()` / `sources()` / `svgMarkup()` 提供注册、统计与导出能力，**节点模板库** `nodePresets` 可把第三方图标打包成可复用节点（详见 [第三方节点图标库](#第三方节点图标库)）
- **节点形状**：`rect` / `rounded` / `circle` / `ellipse` / `diamond` / `hexagon` / `parallelogram` / `stadium` / `triangle` 及 `custom` + `shapePath` 自定义路径；连线端点按形状边界求交（解析解 + 二分近似），选中虚线框按同一形状同心外扩；**文字与内容按同一形状裁剪在节点轮廓内**（与所在节点同层级，不会溢出覆盖相邻节点），过长标题自动按可用宽度压缩字形
- **复杂内容节点**：`contents` 支持 text / icon / image / progress / badge / button / divider / slider / spacer 组合，横竖排布、自定义内边距与间距；按钮与进度条可带 `action`，通过 `onNodeAction()` 监听交互，演示页的「部署」按钮点击后进度实时增长
- **自定义连线**：颜色 / 粗细 / 双向箭头；文字标签（简写字符串或含位置、颜色、背景的完整配置），端点按节点形状裁剪，标签自动避开节点与其他标签（详见 [连线标签避让](#连线标签避让)）。**线型库**：11 种内置线型 —— 实线 / 虚线 / 点线 / 点划线 / 长虚线 / 双实线 / 双虚线 / 双点线 / 双点划线 / 三实线 / 铁轨线；每条线型由 1~N 条沿法向偏移的描边构成，`lineStyles.register()` 可自定义（详见 [连线线型](#连线线型)）
- **动画库**：可扩展注册表，内置 21 种动画——连线 `flow`/`march`/`neon`/`comet`/`dash`/`energy`/`glow`，节点 `pulse`/`blink`/`shake`/`float`/`swing`/`scale`/`fade`/`spin`，出入场 `pop-in`/`fade-in`/`slide-in`/`pop-out`/`fade-out`/`slide-out`；`animations.register()` 可扩展，跨 SVG 重绘保持相位连续
- **动画过渡**：仅布局切换时节点位置用 Web Animations 平滑过渡（`setTransitionDuration()` 配置，默认 450ms）；拖拽与 API 改坐标均即时生效、不触发过渡，避免跟手滞后。`addNodeAnimated()` 带入场动画追加节点，`removeNodeAnimated()` 播出退动画后再从数据删除

### 编辑与交互

- **编辑闭环**：节点拖拽（整批一次历史）、选中节点后拖动四向锚点建连（自动校验自环/重复边）、点击透明命中区选中连线、`Shift` + 拖拽空白框选、`Shift` 叠加选择、`Ctrl+A` 全选、`Ctrl+C/V/X` 复制粘贴剪切（自动重映射 id 与端点）、`Delete` 删除选中项（连带关联连线）、右键上下文菜单（`registerContextMenu()` 扩展，内置「组合选中节点 / 解散所在组合」）
- **节点组合**：`groups` 把若干节点包成带虚线外框的容器；拖动外框或标题时成员与边界同步位移，组内节点仍可单独拖动但会被钳制在外框内（`contain:false` 可关闭）；支持 `parent` 嵌套组合、`collapsed` **展开 / 收起**（`setGroupCollapsed()` / `toggleGroup()`，收起后组合缩为居中的紧凑卡片、连线自动重映射，展开恢复原外框与成员）、整组复制 / 删除 / 组内布局（详见 [节点组合](#节点组合)）
- **远程数据与保存**：`loadFromURL()` 通过 fetch 请求 JSON 并归一化三种载荷格式；`save()` / `restore()` 用 localStorage 保存恢复完整现场，`downloadJSON()` 导出快照文件，快照含节点、连线、组合、坐标、缩放、平移、布局名与时间戳（详见 [远程加载与数据保存](#远程加载与数据保存)）
- **视图变换**：左键直接拖拽空白平移画布（单击空白清空选择，中键或空格 + 左键同样平移）、以光标为中心的滚轮缩放（0.05x~3x）、`Ctrl+Z`/`Ctrl+Y` 撤销重做，以及 `fit()`、`setView()`、`view`、`toJSON()`、`toSVG()`、`destroy()`；忽略输入框内键盘事件，支持多实例共存

### 工程与生态

- **v0.5 工程地基**：`validateDiagram()` / `assertValidDiagram()` / `migratePayload()` 统一校验与旧字段迁移；`History` 用实体级增量补丁替代全量快照（手势级 `pending` 语义）；`tests/` 下 306 条用例含 DOM mock 与 `scripts/run-tests.mjs` 一键 runner
- **v0.6 渲染与规模化**：`DiagramRenderer` 增量渲染（按 id + signature diff 复用 DOM）、视口裁剪与 `RenderStats`、`routers` 4 种连线路由、4 款主题 token、`textWrap` 三模式与复杂内容自适应
- **v0.7 交互与可达性**：PointerEvent 统一鼠标/触屏与双指缩放（已修复原型 getter 丢坐标问题）、网格吸附与参考线、包围盒相交框选、键盘方向键 / 焦点环 / ARIA、SVG·PNG·PDF 导出增强
- **v1.0 生态**：统一 `Registry<T>` 基类覆盖 10 套注册表、`installPlugin()` / `createPlugin()` 插件机制、`renderers` / `tools` 自定义渲染器与工具、`createAdapter()` / `createReactComponent()` / `createVueComponent()` 框架适配
- **插件文档站（本轮）**：`docs/index.html` 提供 7 章插件文档（核心 API、10 套注册表速查、完整插件实战、配方、最佳实践）与全文搜索 / 代码高亮，`docs/playground.html` 插件示例可动态安装 / 卸载 4 个示例插件并实时查看注册表统计（详见 [插件文档站](#插件文档站)）
- **视图辅助（本轮）**：`zoomBy()` / `resetView()` / `onViewChange()` / `clientToWorld()` / `worldBounds()`，以及独立 `Overview` 鹰眼组件（缩略图 + 视口框 + 点击定位）

### 布局与演示

- **布局层**：6 种内置可插拔布局（新增 `ConcentricLayout` 同心圆） —— `GridLayout`、`CircularLayout`、`TreeLayout`、`LayeredDigraphLayout`、`ForceDirectedLayout`；分层算法无递归，支持 DAG 与反馈环，`direction` 可切换横向/纵向；`GridLayout` 按列最大宽度 / 行最大高度统一网格并在单元格内居中，节点尺寸不一也不会重叠，可用 `columns` 指定列数。**自定义布局**：`layouts` 注册表支持函数 / Layout 对象 / `registerAs` 三种方式注册，`diagram.layout('名称')` 或 `applyLayout()` 按名称应用（详见 [自定义布局](#自定义布局)）
- **示例库（本轮）**：`index.html` 为分类导航首页，`pages/*.html` 按功能拆成 7 个独立展示页，共享 `demo/kit.js` 提供的**保存 / 加载 / 恢复默认**、**视图工具栏**（放大 / 缩小 / 恢复 / 全屏 / 网格开关）、**画布背景网格**、**Overview 鹰眼**、**深浅主题（默认浅色，持久化）**与**查看源码**（按 JavaScript / TypeScript 两类分组浏览相关模块原始代码）；`dnd` 页支持左侧**预置节点拖放**创建节点与自动建连，`bench` 页加载 **500 节点基准数据**并实测耗时与交互自检（详见 [示例库](#示例库按功能分类)）
- **原单页演示**：混合形状节点的研发部署流程图（含两个带进度条 / 徽章 / 可点击「部署」按钮的复杂服务器节点，以及一个内联 SVG 自定义图片节点），内置两个组合（研发阶段 / 服务集群），可切换 8 种布局（含螺旋 / 蛇形 / 深度同心圆三种自定义示例）、11 种连线线型、方向、连线动画、节点动画、入场/出场动画，并演示追加/删除节点；首屏默认加载 `public/data/iconify.json`（`yarn icons:sync` 同步自 icones.js.org）并把节点图标替换为 Iconify 图标，工具栏可切换 Iconify / 内置 / iconfont 三种图标源、跳转 icones.js.org 挑选图标、按名称在线加载任意图标、用节点模板生成图标节点；「远程加载 JSON / 保存数据 / 恢复保存 / 导出 JSON」四个按钮演示数据闭环，远程数据为 `public/data/testcase-flow.json`（9 节点 / 10 连线 / 3 组合 / 5 条模拟测试用例）；支持 `?layout=grid` 等查询参数直接指定初始布局

---

## 架构一瞥

```mermaid
flowchart TB
  P["演示与文档层<br/>pages/*.html · demo/ · docs/"] --> F["门面 Diagram"]
  F --> VM["DiagramViewModel<br/>选中 / 事务 / 组合 / 历史"]
  VM --> H["History · schema · persistence"]
  VM --> M["模型 NodeData / LinkData / GroupData"]
  F --> R["Registry&lt;T&gt; × 10<br/>installPlugin / createPlugin"]
  R --> L["layouts · routers · lineStyles<br/>animations · icons · themes"]
  F --> DR["DiagramRenderer<br/>增量 diff · 视口裁剪"]
  DR --> NR["nodeRenderer · linkRenderer · groupRenderer"]
  DR --> OV["Overview 鹰眼"]
  M --> DR
  L --> DR
```

自上而下：演示与文档层经 `Diagram` 门面进入 ViewModel（数据与历史）与 10 套注册表（算法与资源），最终由 `DiagramRenderer` 增量绘制 SVG。模型、注册表、渲染层彼此解耦，任何一层都能通过插件替换。

---

## v1.2 交互编辑

运行 npm run dev，打开 [连接与变换](pages/editor.html)，可查看完整示例和源码。开发与构建使用 Node 18.20 或更高版本。

- 布局过渡采用同一帧的节点位置计算端点和组合边界。setTransitionDuration(0) 关闭过渡。超过 1000 个节点时直接显示布局结果。
- NodeData.ports 支持 id、position（left/right/top/bottom）、offset（0 到 1）、direction（in/out/both）、type、color 和 maxConnections。LinkData.fromPort/toPort 引用节点内部端口 ID。已有无端口数据仍支持节点锚点。
- 拖动端口建连，选中连线后拖动端点重连。双击线段插入世界坐标拐点，拖动修改，Alt 点击移除。points 非空时采用手动折线。bridge 为 true 时在直线、折线交叉处绘制跨线桥。
- 双击节点或 Shift 双击线段编辑文字。Shift 多选后拖方柄缩放、圆柄旋转。Shift 等比或按 15° 吸附，Alt 中心缩放，Esc 取消。新手势需要 Pointer Events。
- 快捷键在画布聚焦时启用。register 返回解绑函数。

```ts
diagram.setConnectionValidator(({ source, target }) => source.id !== target.id)
diagram.updateLink('edge', { fromPort: 'out', toPort: 'in', bridge: true })
diagram.updateSelection({ fill: '#1260aa' })
const off = diagram.shortcuts.register('Ctrl+D', () => {
  diagram.copy()
  diagram.paste()
})
// 组件卸载时调用 off() 和 diagram.destroy()
```

## 快速开始

发布后使用 `npm install go-diagram`。本地在项目目录执行 `npm pack`，在消费项目中执行 `npm install /path/to/go-diagram-2.0.0-rc.1.tgz`。

```ts
import { Diagram } from 'go-diagram'

new Diagram('#diagram', {
  nodes: [{ id: 'start', text: '开始', x: 40, y: 40 }],
  links: []
})
```

容器需有明确宽高。CommonJS 使用 `require('go-diagram')`。浏览器可用普通 script 加载 `dist/go-diagram.umd.js`，通过 `GoDiagram.Diagram` 创建实例。运行环境需支持 structuredClone。

维护者登录 npm 官方仓库后，在项目目录执行 `npm publish`。发布前自动运行类型检查、单元测试与构建。

### 本地开发

```bash
yarn install
yarn dev
```

浏览器打开 Vite 输出的地址，首页 `index.html` 是 7 个分类演示页的导航入口。

| 命令 | 作用 |
|---|---|
| `yarn build` | 生成 ESM、CommonJS、UMD 和类型声明，输出到 `dist/` |
| `yarn test` | `tsc --noEmit` 类型检查 |
| `yarn test:unit` | 全量单元 / 渲染 / 交互断言（306 条，输出 PASS / FAIL 计数） |
| `yarn bench` | 500 节点性能基准（渲染 / 布局 / 历史 / 交互 / 快照 / Overview） |
| `yarn gen:data` | 重新生成 100 / 500 / 1000 / 5000 节点基准数据 |
| `yarn smoke:docs` | Chrome CDP 端到端校验插件文档站（需 9222 调试端口） |
| `yarn icons:sync` | 从 icones.js.org / Iconify 同步默认图标集到 `public/data/iconify.json` |
| `yarn build:pages` | 构建示例库静态产物到 `dist-pages/`（`DEMO_BASE` 控制挂载路径） |
| `yarn serve:pages` | 零依赖静态服务器托管 `dist-pages/`，用于服务端部署或本地验收 |
| `yarn pack:demo` | 一键打包出 `release/go-diagram-demo/` 与同名 zip，自包含、可直接静态部署 |

## 示例库部署

示例库是纯静态站点，无需后端进程或数据库。构建一次产物交给 Nginx / 任意静态服务器即可：

```bash
DEMO_BASE=root npm run build:pages   # 部署到域名根路径
npm run build:pages                   # 默认 /go-diagram/ 子路径（GitHub Pages 同款）
npm run serve:pages -- --port 8080    # 本地验收或轻量服务端托管
```

`DEMO_BASE` 必须与服务器挂载路径一致，否则首页能打开但脚本、数据和「查看源码」会 404（直接在 `dist-pages` 里跑 live-server 看到空白页就是这个原因：默认产物带 `/go-diagram/` 前缀，改用上面的 `DEMO_BASE=root` 重建即可）。想直接拿到一个可上传的文件夹，执行 `npm run pack:demo`，产出 `release/go-diagram-demo/`（已按根路径构建，附 `DEPLOY.md`）与同名 zip。`deploy/` 下提供 `nginx.conf`、`nginx.subpath.conf`、`Dockerfile`、`docker-compose.yml`，完整的三种部署方式、CI 发布、验收清单与常见坑见 **[deploy/README.md](deploy/README.md)**。接入百度统计只需在项目根 `.env.local` 填 `BAIDU_TONGJI_ID`（模板 `.env.example`），构建时会自动注入所有页面，详见 [部署指南第 10 节](deploy/README.md)。

## API 示例

```ts
import { Diagram, LayeredDigraphLayout, animations, icons, layouts, lineStyles } from './src'

const diagram = new Diagram('#diagram', {
  nodes: [
    {
      id: 'start', x: 80, y: 100, width: 140, height: 60, text: '开始',
      shape: 'hexagon', icon: { name: 'rocket', size: 20, color: '#fff' },
      gradient: ['#6366f1', '#4338ca'], shadow: true,
      textStyle: { fontSize: 13, fontWeight: 'bold' }
    },
    {
      id: 'server', x: 320, y: 90, width: 190, height: 120, shape: 'rounded',
      fill: '#1e293b', stroke: '#38bdf8', shadow: true,
      contentDirection: 'column', contentPadding: 12, contentGap: 5,
      contents: [
        { type: 'text', value: '应用服务器', fontSize: 14, fontWeight: 'bold', color: '#e2e8f0' },
        { type: 'progress', progress: 72, max: 100, size: 8, color: '#38bdf8' },
        { type: 'badge', value: '运行中', background: '#0ea5e9', color: '#fff' },
        { type: 'button', value: '部署', action: 'deploy', background: '#0ea5e9' }
      ]
    }
  ],
  links: [{
    id: 'link-1', from: 'start', to: 'server', arrow: 'end',
    label: { text: '数据', background: '#fff', position: 0.5 },
    animation: 'neon', animationColor: '#a78bfa',
    lineType: 'double-dashed'   // 双虚线；也支持 solid / dashed / dotted / double / triple …
  }]
})

// 注册自定义图标 / 动画
icons.register({ name: 'my-icon', paths: ['M2 2L22 22'] })
animations.register({ name: 'wobble', duration: 2, target: 'node', css: '...' })

// 监听内容项交互（按钮 / 进度条点击）
diagram.onNodeAction(event => {
  if (event.action === 'deploy') console.log('部署节点', event.nodeId)
})

// 注册自定义动画（css 需含 @keyframes 与 .go-anim-<name> 类规则）
animations.register({
  name: 'wobble', duration: 2, target: 'node',
  css: '@keyframes go-wobble{...} .go-anim-wobble{animation:go-wobble 2s infinite}'
})

diagram.viewModel.on('nodeMoved', node => console.log(node))

import { arrangeSpiral } from "./src"

// 注册自定义布局，之后按名称应用（内置布局也走同一入口）
layouts.register({
  name: 'spiral', label: '螺旋',
  arrange: arrangeSpiral
})
diagram.layout('spiral', { spacing: 45 })      // 按名称应用自定义布局
diagram.applyLayout('layered', { spacing: 45 }) // 语义化别名，等价写法

diagram.setTransitionDuration(450)   // 布局切换时节点位置平滑过渡
diagram.layout(new LayeredDigraphLayout(), { spacing: 45, direction: 'horizontal' })
diagram.addNodeAnimated({ id: 'extra', x: 500, y: 100, text: '新节点', shape: 'stadium' }, 'pop-in')
diagram.removeNodeAnimated('extra', 'pop-out')  // 播完出场动画再从数据删除
diagram.fit()
diagram.toSVG()

// 编辑操作（鼠标交互在演示页中直接可用，这里展示等价 API）
diagram.selectAll()
diagram.copy()
diagram.paste()                       // 新 id 与端点自动重映射
diagram.viewModel.selectNode('start') // 或 selectLink('link-1')
diagram.viewModel.removeSelected()

// 右键菜单扩展：target 含 nodeId / linkId，selection 含当前选中集
const unregister = diagram.registerContextMenu((target, selection) => [
  { label: '我的操作', disabled: !target.nodeId, action: () => console.log(target.nodeId) }
])

// 事务：批量坐标修改只产生一条撤销记录
diagram.viewModel.beginTransaction()
diagram.viewModel.moveNode('start', 100, 120)
diagram.viewModel.moveNode('end', 340, 120)
diagram.viewModel.endTransaction()

// 节点组合：虚线外框 + 整组拖动 + 组内约束
diagram.addGroup({ id: 'cluster', label: '服务集群', nodes: ['server', 'extra'], padding: 20 })
diagram.getGroupBounds('cluster')                  // 外框边界（由成员包围盒 + padding 推导）
diagram.viewModel.translateGroup('cluster', { x: 40, y: 0 }) // 等价拖动外框
diagram.groupSelected('临时组合')                  // 把选中节点打包成组
diagram.ungroup('cluster')

// 远程加载 / 保存 / 恢复
const payload = await diagram.loadFromURL('/data/testcase-flow.json', { layout: 'layered' })
console.log(payload.meta?.cases)                   // 业务字段原样保留在 meta
diagram.save()                                    // 写入 localStorage，返回完整快照
diagram.restore()                                 // 恢复数据 + 缩放平移，不重新布局
diagram.downloadJSON('snapshot.json')              // 下载快照文件
diagram.view                                      // { scale, offset, layout? }

unregister()
// 组件卸载时解绑所有监听并移除 DOM
diagram.destroy()
```

## 连线线型

线型通过 `lineStyles` 注册表管理，11 种内置线型已预注册。每条线型由 1~N 条**沿连线法向偏移的描边**构成，因此双线 / 三线无需特殊渲染路径：

| 线型名 | 说明 | 描边数 |
|---|---|---|
| `solid` | 实线 | 1 |
| `dashed` | 虚线 | 1 |
| `dotted` | 圆点线 | 1 |
| `dash-dot` | 点划线 | 1 |
| `long-dash` | 长虚线 | 1 |
| `double` | 双实线 | 2 |
| `double-dashed` | 双虚线 | 2 |
| `double-dotted` | 双点线 | 2 |
| `double-dash-dot` | 双点划线 | 2 |
| `triple` | 三实线 | 3 |
| `railroad` | 铁轨线（一粗一细） | 2 |

```ts
import { lineStyles } from './src'

// 在连线上指定线型名（不填默认 solid；旧的 dashed: true 仍兼容）
diagram.addLink({ id: 'l1', from: 'a', to: 'b', lineType: 'double-dashed' })

// 自定义线型：多条描边各自可配 dasharray、offset、widthScale、linecap
lineStyles.register({
  name: 'railway-track', label: '铁轨',
  strokes: [
    { offset: -4, dasharray: '8 4' },
    { offset: 4, dasharray: '8 4' }
  ]
})
diagram.addLink({ id: 'l2', from: 'b', to: 'c', lineType: 'railway-track' })
```

描边字段：`dasharray`（省略为实线）、`offset`（法向像素偏移，正负决定方向）、`widthScale`（相对 `strokeWidth` 的倍数）、`linecap`（`butt` / `round` / `square`）。注册表 API：`register` / `get` / `has` / `list` / `resolve(name)`（未知名回退实线）/ `unregister`（内置不可注销）。

### 连线绘制层级

单条连线自下而上依次绘制：**线型描边 → 数据流动效果 → 箭头 → 透明命中区 → 连线文字标签**。箭头挂在与主描边同方向、同线宽的独立透明承载线上，只画一次（多线线型不会出现多个箭头），并且位于流动效果之上，因此流动光点不会穿过、盖住箭头；承载线的描边宽度与主线一致，箭头尺寸不随线型变化。

## 连线标签避让

连线文字默认画在 `position`（0~1，默认 0.5）处，并绘制在节点之上。若该位置与节点或已放置的其他标签相交，标签会自动沿连线由近及远寻找空位，必要时整体沿法向做小幅偏移——因此**既不会被节点盖住，也不会压在节点上**，标签之间也不会互相叠压。

```ts
// 默认：自动避让
diagram.addLink({ id: 'l1', from: 'a', to: 'b', label: '评审通过' })

// 明确要求固定在连线中点，不做避让
diagram.addLink({ id: 'l2', from: 'b', to: 'c', label: { text: '固定', position: 0.5, avoidNodes: false } })
```

`LinkLabel` 字段：`text` / `color` / `background` / `fontFamily` / `fontSize` / `padding` / `position` / `avoidNodes`。避让使用节点包围盒（对圆形、菱形等是保守近似），与节点保持 4px 安全距离；极端拥挤导致整条连线都找不到空位时，退回 `position` 默认位置以保证标签仍可读。

## 自定义布局

布局通过 `layouts` 注册表管理，6 种内置布局（含同心圆）在模块加载时已预注册。自定义布局有三种定义方式：

1. **纯函数**（最简）：`(data, options) => Map<节点id, Point>`
2. **Layout 对象**：任何实现 `arrange(data, options)` 的对象或 `Layout` 实例，便于复用图分析逻辑
3. **便捷注册** `registerAs(name, source, meta?)`：省去写完整定义

```ts
import { layouts, arrangeSpiral, GridLayout } from './src'

// 方式一：纯函数
layouts.register({
  name: 'spiral', label: '螺旋', description: '沿螺旋线排布',
  arrange: arrangeSpiral
})

// 方式二：Layout 对象（也可传 new GridLayout() 等实例）
layouts.register({ name: 'my-grid', label: '我的网格', arrange: new GridLayout() })

// 方式三：便捷注册
layouts.registerAs('row', data => new Map(data.nodes.map((n, i) => [n.id, { x: i * 150, y: 0 }])), { label: '单行' })

// 按名称应用：内置与自定义布局走同一入口，名称不存在会抛出含可用列表的错误
diagram.layout('spiral', { spacing: 48 })
diagram.applyLayout('row', { spacing: 20 })   // 语义化别名
```

注册表 API：`layouts.get(name)` / `has(name)` / `list()` / `arrange(name, data, options)` / `asLayout(name)` / `unregister(name)` / `register(input)` / `registerAs(name, source, meta?)`。同名注册会覆盖（可用来替换内置布局的实现），内置布局不可注销、自定义布局可注销。`arrange` 可读取 `data.nodes`（含坐标、尺寸、形状）与 `data.links`，以及 `options`（`spacing` / `direction` / `columns` / `maxExtent` / `iterations`）；返回的坐标 Map 中缺失的节点保持原位。每个 `layout()` 调用会正常进入撤销历史并享受位置过渡动画。

演示页的「自定义布局」按钮组展示了这三种注册方式的实际效果（螺旋、蛇形折返、按拓扑深度排布的同心圆）。

### 网格布局选项

`GridLayout`（注册名 `grid`）适合把尺寸差异很大的节点整齐排布：

```ts
diagram.layout('grid', { spacing: 60, columns: 4 })                  // 固定 4 列
diagram.layout('grid', { spacing: 60 })                               // 自动列数：按节点数与平均宽高比估算，整体接近方形
diagram.layout('grid', { spacing: 60, columns: 4, direction: 'vertical' }) // 列优先填充
```

- `spacing`：列间距与行间距（默认 40），保证任意两节点之间至少有这么多留白
- `columns`：列数；不传时自动估算
- `direction`：`horizontal`（默认，行优先）或 `vertical`（列优先）

列宽取该列最大节点宽度、行高取该行最大节点高度，节点在单元格内居中，因此同列 / 同行自动对齐，复杂内容节点与圆形、菱形混排也不会相互遮挡。

## 第三方节点图标库

节点图标不再局限于内置 35 个自绘图标：`IconDef` 现在支持五种渲染形态，按 `body > symbol > url > char > paths` 优先级生效。

| 形态 | 字段 | 典型来源 | 渲染方式 |
|---|---|---|---|
| SVG 片段 | `body` + `viewBox` | Iconify / icones.js.org、任意 SVG 图标库 | 解析后实例化为原生 SVG 元素，`currentColor` 替换为节点图标色 |
| symbol 引用 | `symbol` | 阿里 iconfont 的 `symbol` 引用方式 | `<use href="#id">`，定义由 `icons.registerSymbol()` 每帧写入 `<defs>` |
| 图片 URL | `url` | 第三方图片图标 | `<image>` |
| 字体图标 | `char` + `fontFamily` | iconfont `font-class` / Unicode 方式 | `<text>` + 字体族 |
| 路径集合 | `paths`（原内置形态） | 自绘 / `icons.register()` | `<path>` 描边或填充 |

### 默认源：Iconify（icones.js.org）

`iconSources` 注册表在构造时即注册内置 `iconify` 源（不可注销），浏览站为 https://icones.js.org/，数据 API 为 https://api.iconify.design，与 icones.js.org 展示的是同一套开源图标数据集。图标名统一用 `prefix:name`（如 `mdi:github`、`logos:vitejs`、`carbon:deploy`），注册进 `icons` 后节点直接写 `icon: { name: 'mdi:github' }` 即可。

```ts
import { iconSources, registerIconifyJSON, loadIconify, icons, nodePresets } from './src'

// 1) 在线按名称加载（自动按 prefix 分组请求 /{prefix}.json?icons=a,b 并注册）
await iconSources.load(['mdi:github', 'logos:vitejs'])          // 默认源 iconify
await loadIconify('mdi:home', { defaultPrefix: 'mdi' })          // 便捷函数

// 2) 离线 / 本地数据集：直接注册 Iconify JSON（集合对象、数组、{collections} 或字典均可）
const payload = await (await fetch('/data/iconify.json')).json()
registerIconifyJSON(payload)

// 3) 图标来源统计
icons.sources()   // { builtin: 35, iconify: 18, iconfont: 5, custom: 1, total: 59, providers: [...] }

// 4) 节点模板库：把第三方图标 + 形状打包成可复用节点
nodePresets.register({
  name: 'iconify-node', label: 'Iconify 节点', source: 'iconify', icon: 'mdi:github',
  make: (id, x, y) => ({ id, x, y, width: 148, height: 70, text: 'Iconify', icon: { name: 'mdi:github', size: 20 } })
})
diagram.addNodeAnimated(nodePresets.create('iconify-node', 'n1', 100, 100), 'pop-in')
```

`package.json` 中的 `iconSources` 是默认配置（新增，非运行时必需）：`iconify.browse` / `api` / `output` / `defaultPrefix` / `sets`（3 个集合共 18 个图标）、`iconfont.browse` / `viewBox`。`yarn icons:sync` 执行 `scripts/sync-icons.mjs`，用 Node 内置 fetch 按 `sets` 拉取 Iconify JSON 写入 `public/data/iconify.json`（可追加 `yarn icons:sync mdi:home`），演示页首屏从该本地文件加载，**离线也能显示第三方图标**；不新增任何 npm 运行时依赖。

### iconfont 与自定义源

```ts
// iconfont：symbol 方式（内联 SVG 片段自动注册为 <symbol>）+ font-class 字符方式
iconSources.registerIconfont({
  name: 'iconfont', prefix: 'iconfont:', symbolPrefix: 'icon-', viewBox: '0 0 1024 1024',
  symbols: { cloud: '<path d="..."/>', db: 'icon-db' },  // 也可直接引用外部 symbol id
  chars: { check: '\u2713' }, fontFamily: 'iconfont'
})
await iconSources.load(['iconfont:cloud', 'iconfont:check'], 'iconfont')
diagram.updateNode('a', { icon: { name: 'iconfont:cloud', size: 20 } })

// 任意第三方 SVG 源码 / 图片 URL
iconSources.registerSVG('svg:star', '<svg viewBox="0 0 24 24"><path d="..."/></svg>')
iconSources.registerURL('url:logo', 'https://example.com/logo.png')

// 自定义源：实现 resolve(names, context) 后注册，再按名称 load
iconSources.register({ name: 'my-lib', source: 'custom', resolve: names => names.map(...) })
iconSources.setDefault('my-lib')
```

`IconSourceLibrary` API：`default` / `setDefault()`、`register()` / `unregister()`（内置 `iconify` 不可注销）、`get()` / `has()` / `list()`、`load(names, provider?, context?)`、`registerIconfont()` / `registerSVG()` / `registerURL()`。纯函数 `parseIconifyCollections()` / `iconifyCollectionToOptions()` / `parseIconifyJSON()` 便于单独测试；`IconLibrary` 的 `renderIconDefs()` 由 `DiagramRenderer` 每帧调用，把注册的 `<symbol>` 定义写进 `<defs>`。

> 注意：第三方 `body` 中若含 `id` 引用的 `mask` / `clipPath`，多个图标同时使用可能产生 id 冲突；在线加载与 iconfont 字体方式依赖网络或外部字体，内置图标与本地 `iconify.json` 始终可离线兜底。

## 节点组合

`DiagramData.groups` 为可选的 `GroupData[]`，旧数据（只有 `nodes` / `links`）可直接加载，不影响任何既有行为。

```ts
type GroupData = {
  id: string
  nodes: string[]          // 成员节点 id
  label?: string           // 外框左上角标题
  padding?: number         // 外框相对成员包围盒的内边距，默认 18
  contain?: boolean        // 是否把成员限制在外框内，默认 true
  fill?: string; stroke?: string; strokeWidth?: number; dasharray?: string; labelColor?: string
  bounds?: Bounds          // 边界，通常由库自动计算并持久化
}
```

- **外框**：虚线矩形 + 标题，画在连线 / 节点之下作为容器底衬；边框上有一圈透明命中条（`data-group-handle`），内部区域不拦截指针，画布平移与框选照常可用。
- **右上角快捷按钮**：`renderGroupSwitch()` 在组合右上角画 `−` / 折叠卡片右上角画 `+`，单击即 `toggleGroup()`（`data-group-switch`，不参与整组拖动）；按钮用 `scale(1/scale)` 抵消画布缩放，始终保持 20 / 18 屏幕像素，缩放后仍清晰可点。
- **整组拖动**：拖动虚线边框或标题时，成员节点与 `bounds` 同步平移，一次手势只入一条历史；组外节点不受影响。
- **组内拖动**：成员可以单独选中拖动，坐标会被钳制在 `bounds` 内（`contain: false` 关闭约束）；`moveNode()` / `translateNodes()` 同样受约束。
- **自动贴合**：加载、增删节点、撤销重做、布局应用后，外框会重新贴合成员位置；`applyLayout()` 后必然重算，避免约束边界指向旧位置。
- **折叠 / 展开**：`setGroupCollapsed()` / `toggleGroup()` 切换 `collapsed`；收起时 `visibleGraph()` 把成员替换成一张**紧凑卡片**（`collapsedNode()`，宽度按标题自适应 108–240、高度 48，居中于原 `bounds` 中心），显示 `▸ 标签 · 成员数`，连线端点自动重映射。卡片带 `data-group-toggle` / `data-group-handle`，可双击展开、拖动平移整组；`bounds` 与成员数据始终不改写，展开时虚线外框、成员与原始连线原样恢复。折叠状态随快照保存。
- **API**：`diagram.groups`、`getGroupBounds(id)`、`addGroup(group)`、`removeGroup(id)` / `ungroup(id)`、`groupSelected(label?)`、`viewModel.createGroup(nodeIds, options)`、`viewModel.translateGroup(id, delta)`、`viewModel.groupOf(nodeId)`；右键菜单内置「组合选中节点 / 解散所在组合」。

## 远程加载与数据保存

`public/data/testcase-flow.json` 是模拟测试用例数据：9 节点 / 10 连线 / 3 组合 / 5 条用例清单，由 Vite 以 `/data/testcase-flow.json` 提供，演示页点击「远程加载 JSON」即通过 `fetch` 请求后加载。

`loadFromURL()` 经 `parseDiagramPayload()` 归一化三种格式：

1. 直接 `DiagramData`（`{ nodes, links, groups? }`）
2. 业务包裹：`{ diagram: {...}, layout, layoutOptions, view, ...业务字段 }`（`data:` 键亦可）
3. 完整快照：`{ version, savedAt, view, data }`

非图字段（如 `cases` / `name`）原样收进返回的 `payload.meta`，方便业务侧读取。加载流程为 `load → setView（可选）→ layout（可选）→ fit（可选）`，可用 `LoadOptions` 的 `layout` / `layoutOptions` / `applyView` / `fit` / `signal` 控制；HTTP 非 2xx 或缺少 `nodes` 会抛错。

**保存**采用完整快照 `DiagramSnapshot`：`version` / `savedAt` / `name?` / `view { scale, offset, layout? }` / `data { nodes, links, groups }`，即节点数据、位置、组合边界、缩放平移与布局名一次保全。

| API | 说明 |
|---|---|
| `toSnapshot(name?)` | 生成完整快照对象 |
| `save(key?)` | 写入 `localStorage`（默认 `go-diagram:snapshot`），返回快照 |
| `hasSavedData(key?)` | 是否存在已保存数据 |
| `restore(key?)` | 恢复数据 + 视图；**不重新布局、不 fit**，位置与缩放原样还原 |
| `downloadJSON(filename?)` | 下载快照 JSON 文件 |
| `view` / `setView(partial)` | 读写缩放、平移、布局名 |
| `parseDiagramPayload(input)` | 归一化任意 JSON 载荷，纯函数可单测 |

`save()` 在存储不可用（隐私模式等）时静默忽略，仍可用 `downloadJSON()` 导出文件；`restore()` 解析失败返回 `false` 且不改动当前画布。

---

## 目录结构

按职责拆分，每个文件保持较小规模：

```
src/
├── model/
│   ├── base.ts                 基础类型（Point / AnimationName / DiagramData / 默认节点尺寸）
│   ├── shape.ts                节点形状类型与内置形状
│   ├── content.ts              内容项类型（NodeContent / ContentDirection）
│   ├── node.ts                 节点类型（NodeData / TextStyle / NodeIcon）
│   ├── link.ts                 连线类型（LinkData / LinkLabel）
│   ├── group.ts                组合类型、边界计算与组内坐标钳制
│   ├── nodePreset.ts           节点模板库（第三方图标 + 形状打包成节点）
│   └── types.ts                聚合导出
├── core/
│   ├── EventBus.ts             泛型事件总线
│   ├── DiagramViewModel.ts     状态、选中、组合、历史、布局应用
│   ├── interactions.ts         PointerEvent / mouse 事件绑定与交互状态机
│   ├── history.ts              实体级增量历史（手势级 pending 语义与统计）
│   ├── schema.ts               DiagramData 校验、错误定位与旧版本迁移
│   ├── alignment.ts            网格吸附 / 参考线 / 包围盒相交 / 对齐分布
│   ├── exporter.ts             SVG / PNG / PDF 导出与下载
│   ├── Registry.ts             统一注册表基类（内置项保护）
│   └── registries.ts           注册表集合、installPlugin / createPlugin
│   ├── contextMenu.ts          右键菜单与扩展点
│   ├── persistence.ts          快照结构与远程 JSON 载荷归一化
│   └── Diagram.ts              对外门面、组合 / 视图 / 保存 / 远程加载 API
├── view/
│   ├── geometry.ts             SVG 常量、边界求交、文字宽度等几何工具
│   ├── shape.ts                形状路径生成与按形状边界求交
│   ├── contentRenderer.ts      复杂内容项渲染（进度 / 徽章 / 按钮交互）
│   ├── styling.ts              文字样式与动画延迟
│   ├── groupRenderer.ts        组合虚线外框、标题与边框拖动命中条
│   ├── nodeRenderer.ts         节点 / 图标库 / 形状 / 内容裁剪 / 选中态 / 锚点
│   ├── linkRenderer.ts         连线 / 流动线 / 标签 / 点击命中区
│   ├── DiagramRenderer.ts      增量渲染、图层、视口裁剪、覆盖层与 RenderStats
│   ├── overview.ts             Overview 鹰眼小窗口组件
│   ├── grid.ts                 画布背景网格配置、缩放 LOD 与 CSS 背景层绘制
│   ├── registry.ts             自定义渲染器 / 交互工具注册表
│   └── textLayout.ts            文本换行与省略号
├── icon/
│   ├── types.ts                图标定义类型（5 种渲染形态）
│   ├── builtins.ts             35 个内置矢量图标
│   ├── IconLibrary.ts          图标注册表、SVG 片段解析、symbol 定义输出
│   ├── icons.ts                全局 icons 单例
│   ├── providers.ts            Iconify / iconfont / SVG / URL 源与 iconSources 注册表
│   └── Icon.ts                 聚合导出
├── layout/
│   ├── types.ts                Layout 接口与选项
│   ├── layered.ts              分层引擎 / Tree / LayeredDigraph
│   ├── simple.ts               Grid / Circular
│   ├── force.ts                ForceDirected
│   ├── concentric.ts           同心圆（多环）布局
│   ├── registry.ts             布局注册表 / 自定义布局类型 / 全局 layouts
│   └── Layout.ts               聚合导出
├── animation/
│   ├── types.ts                动画类型定义
│   ├── AnimationLibrary.ts     可扩展注册表
│   ├── builtins.ts             内置动画
│   └── Animation.ts            导出全局注册表
├── lineStyle/
│   ├── types.ts                线型 / 描边定义
│   ├── LineStyleLibrary.ts     可扩展注册表与回退逻辑
│   ├── builtins.ts             11 种内置线型
│   └── LineStyle.ts            导出全局注册表
├── theme/                      主题 token、4 款内置主题与 themes 注册表
├── route/                      连线路由（straight / orthogonal / bezier / avoid / smart）
├── adapters/framework.ts       React / Vue 注入式适配封装
└── index.ts                    统一导出
index.html                      示例库导航首页
pages/*.html                    7 个按功能分类的演示页
demo/                           示例库共享样式、数据、预置节点、源码查看器（source.js + source.css）与各页脚本
docs/                           插件文档站（7 章文档 + 插件示例 + 4 个示例插件）
tests/                          306 条用例、DOM mock、测试数据与 500 节点基准脚本
scripts/sync-icons.mjs          同步 icones.js.org 图标集到 public/data（yarn icons:sync）
scripts/gen-test-data.mjs       确定性生成 100/500/1000/5000 节点基准数据
scripts/run-tests.mjs           esbuild 打包测试入口后由 Node 执行
scripts/smoke-pages.mjs         Chrome CDP 逐页校验示例库与交互自检
scripts/smoke-docs.mjs          Chrome CDP 校验文档站与插件示例
public/data/*.json              图标集、模拟用例、架构流程与基准数据
package.json                    scripts 与 iconSources 默认配置
```

---

## 功能规划（路线图）

以下是按优先级排列的演进方向，版本号为规划目标，非承诺时间。已完成的项标记为 `[x]`，未开始的标记为 `[ ]`。

> **下一版本**：[v2.0 内核模块化与 API 稳定](docs/roadmap-v2.0.md)（候选版验收中）。以下保留早期路线图，已交付能力请查阅版本导航。

> **规划原则**：功能面已基本铺齐（表现力 / 编辑闭环 / 组合 / 数据闭环 / 第三方图标源），瓶颈从「能不能做」转为「能不能规模化、能不能被别人集成」。因此顺序是 **工程地基 → 渲染与规模化 → 交互精细化 → 生态**；每条给出可验证的验收标准，按依赖顺序落地，避免在没有回归保护的情况下继续堆功能。
>
> **v1.1 的判断**：v1.0 之后能力面不再是瓶颈，剩下的是「别人敢不敢把它接进生产」——没有可复现的浏览器回归、没有发布产物校验、大图只有 500 节点门槛、问题只能靠状态栏肉眼排查。因此下一版本**不新增表现力**，聚焦 **质量 / 规模上限 / 可诊断性**，按 A → E 的依赖顺序落地。

| 阶段 | 主题 | 解决的核心问题 | 前置 |
|---|---|---|---|
| v0.5 | 工程化地基 | 无自动化测试、无 schema 校验、版本号与产物不规范，后续改动缺回归保护 | — |
| v0.6 | 渲染与规模化 | 全量重建 SVG + 全量快照撤销，大图性能与表现力上限 | v0.5 测试与基准 |
| v0.7 | 交互与可达性 | 仅鼠标事件、组合不可嵌套、无吸附与键盘导航 | v0.6 增量渲染 |
| v1.0 | 生态与插件化 | 多套独立注册表、无框架封装、无文档站 | v0.5 发布产物 |
| **v1.1** | **生产可用性与交付闭环** | 无发布产物校验 / CI、冒烟只打印不断言、大图无 1000+ 门槛、诊断靠肉眼 | **v1.0 插件与文档生态** |

### v0.2 — 稳定性与基础体验（已完成）

- [x] 实现真正的 `LayeredDigraphLayout`：拓扑分层 + 重心法减少交叉 + 汇聚节点支持
- [x] `Diagram.destroy()` 解绑全部监听，支持多实例共存
- [x] 连线端点按节点边界裁剪；滚轮以鼠标位置为中心缩放；`fit()` 自适应
- [x] 分层引擎支持 DAG / 环路（无递归）

### 自定义样式与动画（已完成）

- [x] 节点文字图标 / 图片图标 / 渐变 / 背景图 / 阴影 / 字体样式
- [x] 连线文字标签（位置 / 颜色 / 背景可配，自动避开节点与其他标签）
- [x] 可扩展动画库，内置 5 种动画，含连线数据流动效果
- [x] 按职责拆分源码模块，避免单文件过大（最大 126 行）

### v0.3 — 编辑闭环（已完成）

> 本阶段修复了「连线不可交互」与「拖拽撤销退化」两个硬伤，并按依赖顺序落地：撤销修复 → 选中模型 → 建连删连 → 批量操作 → 右键菜单。

- [x] **修复撤销退化**：ViewModel 事务机制，快照延迟到首次实际修改，一次拖拽手势只入一条历史；空手势不污染历史
- [x] **统一选中模型**：`selectedNodes` / `selectedLinks` 双集合，连线透明粗命中区（`data-link-id`），`selectionChanged` 携带 `{ nodes, links }`，节点与连线选中态高亮
- [x] **建连与删连**：选中节点显示四向锚点，拖拽拉出预览线，落点校验（禁止自环 / 重复边 / 缺失端点），`Delete` 同时删除选中节点与连线并连带清理关联边，可撤销
- [x] **批量操作**：`Shift` + 拖拽空白框选（rubber band）、多选整体平移、`Ctrl+A` 全选、`Ctrl+C/V/X` 复制粘贴剪切（新 id 与端点自动重映射），左键拖空白平移画布
- [x] **右键上下文菜单**：删除 / 复制 / 剪切 / 粘贴 / 全选 / 撤销 / 重做默认项，`registerContextMenu()` 供业务扩展

### v0.4 — 表现力进阶（已完成）

- [x] 内置矢量图标库（35 图标，可扩展、离线可用），节点图标可引用库内图标名
- [x] 形状系统：矩形 / 圆角 / 圆 / 椭圆 / 菱形 / 六边形 / 平行四边形 / 胶囊 / 三角形 / 自定义 path，连线按形状边界裁剪
- [x] 复杂内容节点：文本 / 图标 / 进度条 / 徽章 / 按钮 / 分隔线等可组合，`onNodeAction()` 支持按钮交互，尺寸可自定义
- [x] 动画库扩充到 21 种（连线 7 / 节点 8 / 出入场 6）
- [x] 布局切换的位置过渡动画（`setTransitionDuration()`）
- [x] 增删节点动画（`addNodeAnimated()` / `removeNodeAnimated()`）
- [x] 自定义布局注册表：函数 / 对象 / 便捷注册三种方式，`layout(name)` 按名称应用，演示页含 3 个示例
- [x] 连线线型库：11 种内置线型（含双实线 / 双虚线 / 三线），`lineStyles.register()` 可扩展
- [x] 第三方图标源：默认接入 icones.js.org / Iconify，支持 iconfont（symbol / font-class）、任意 SVG 与 URL 源；`iconSources` 注册表、`icons.sources()` 来源统计、`yarn icons:sync` 离线图标集
- [x] 节点模板库 `nodePresets`：把第三方图标与形状打包成可复用节点，演示页可一键生成

### v0.5 — 工程化地基（已完成）

- [x] **测试体系**：`tests/harness.ts` 轻量断言 + DOM mock，`scripts/run-tests.mjs` 用 esbuild 打包后 Node 执行；306 条用例覆盖 schema / 增量历史 / ViewModel / 布局 / 注册表 / 主题 / 路由 / 增量渲染 / 组合 / 交互 / 导出 / 适配 / 持久化 / 数据集 / 视图工具
- [x] **schema 校验与版本迁移**：`validateDiagram()` / `diagramErrors()` / `assertValidDiagram()`、`validateSnapshot()`、`migratePayload()`；`load` / `restore` / `loadFromURL` 统一走校验，脏数据被拒绝且不改动当前画布
- [x] **撤销重做增量历史**：`History` 按实体 id 序列化并计算 diff 补丁，支持手势级 pending、undo / redo / reset 与 `HistoryStats` 内存统计
- [x] **版本与发布准备**：`package.json` 版本、`types` / `files` 字段与完整脚本集

### v0.6 — 渲染与规模化（已完成）

- [x] **增量渲染**：`DiagramRenderer` 常驻 defs / 图层，按 id + signature diff 复用 DOM，`RenderStats` 暴露复用与创建数
- [x] **视口裁剪与性能基准**：`viewportBounds()` + `setCulling()`；100 / 500 / 1000 / 5000 节点确定性数据，`tests/bench.ts` 实测 500 节点各路径耗时
- [x] **连线路由**：`routers` 注册表与 straight / orthogonal / bezier / avoid / smart；线型、箭头、标签避让、流动动画全部沿路径点序列工作
- [x] **文本换行与内容自适应**：`textWrap: compress | wrap | ellipsis`、`<tspan>` 多行、`autoSizeNodes()` 按内容总高增高
- [x] **主题系统**：`Theme` token + `themes` 注册表（light / dark / high-contrast / ocean），SVG 属性与 CSS 变量双通道，导出保留当前主题

### v0.7 — 交互与可达性（已完成）

- [x] **组合增强**：`parent` 嵌套组合、`collapsed` 折叠 / 展开、边界交集约束、整组复制 / 删除 / 布局、`visibleGraph()` 连线重映射
- [x] **PointerEvent 统一**：鼠标 / 触屏共用状态机，双指缩放走 `zoomAt()`；归一化显式取出 `clientX/clientY/shiftKey`，避免原型 getter 丢失导致坐标 NaN
- [x] **对齐辅助**：网格吸附、参考线、包围盒相交框选、`alignNodes()` / `distributeNodes()`
- [x] **锚点与可访问性**：自定义锚点、键盘方向键移动与 Home 聚焦、焦点环、`role` / `aria-label` / `tabindex`、高对比度主题
- [x] **导出增强**：`exportSVG()` 选项（背景 / 网格 / XML 声明）、PNG 光栅化、无依赖单页 PDF、`download*()` 系列

### v1.0 — 生态与插件化（已完成）

- [x] **统一注册表基类**：`Registry<T>` 覆盖 animations / icons / layouts / lineStyles / iconSources / nodePresets / themes / routers / renderers / tools 十套注册表，统一内置项保护
- [x] **插件机制**：`registryMap()` / `installPlugin()` / `createPlugin()`，插件可注入任意注册表并返回卸载函数
- [x] **自定义渲染器与交互工具**：`renderers` / `tools` 注册表，`useRenderer()` / `registerTool()` / `setTool()`
- [x] **React / Vue 适配封装**：`createAdapter()` / `createReactComponent(React)` / `createVueComponent(Vue)`，不引入 npm 依赖
- [x] **文档与示例集**：本 README、`demo/` 多页面示例库、`docs/` 插件文档站与插件示例、7 类可交互示例与 `public/data` 数据集

### 本轮新增：视图工具、同心圆、拖放编排、插件文档与 500 节点基准

- [x] **组合展开 / 收起**：`setGroupCollapsed()` / `toggleGroup()` / `visibleGraph()`，双击组合标题或折叠卡片、右键菜单与演示页按钮三种入口；收起时缩为紧凑卡片并居中，展开恢复原外框与成员；折叠状态随快照保存
- [x] **同心圆布局**：`ConcentricLayout`（注册名 `concentric`），`ringBy: depth | degree | group | even`、`spacing` / `maxPerRing` / `startAngle` / `center` / `sort`；环半径按节点数与尺寸自适应，相邻环错开半步；附 6 条单元测试与演示案例数据
- [x] **多页面示例库**：`index.html` 导航 + `pages/{layouts,nodes,links,groups,dnd,data,bench}.html`，每页共享保存 / 加载 / 恢复默认、视图工具栏、Overview、深浅主题
- [x] **视图工具栏**：悬浮胶囊（全屏 / 放大 / 缩小 / 恢复 / 网格开关），基于 `zoomBy()` / `fit()` / `requestFullscreen()` / `setGrid()`，见 [视图工具栏与 Overview](#视图工具栏与-overview)
- [x] **画布背景网格**：`src/view/grid.ts` + `Diagram.setGrid()`，CSS 背景层随平移缩放同步、按 2 的幂做密度 LOD，主题 token 提供默认值，导出 SVG / PNG / PDF 保持一致，详见 [画布背景网格](#画布背景网格)
- [x] **Overview 鹰眼**：`src/view/overview.ts` 独立组件，缩略节点 + 视口框 + 点击 / 拖动定位，`onViewChange()` 驱动一帧合并刷新
- [x] **深浅主题**：默认浅色，`localStorage` 持久化，切换不改动数据
- [x] **预置节点拖放编排**：`demo/presets.js` 7 种预置节点，HTML5 拖放创建节点、拖到已有节点自动建连
- [x] **查看源码**：`demo/source.js` 按页列出 8–16 个相关源码文件，按 **JavaScript / TypeScript** 两类分组与筛选（第三类为样式与资源），`?raw` 读取原文、行号 + 语法高亮（TS 专属关键字）+ 复制 + 新窗口打开，10 个页面均已接入（66 个不同文件全部验证可读）
- [x] **插件文档站**：`docs/` 下 7 章插件文档（概览 / 快速开始 / 核心 API / 注册表速查 / 完整插件 / 配方 / 最佳实践）、`docs/playground.html` 插件示例与 4 个可动态安装的示例插件，见 [插件文档站](#插件文档站)
- [x] **500 节点基准**：`public/data/bench-500.json`（500 节点 / 549 连线 / 7 组合 / 6 条用例）、`tests/bench.ts` 10 项耗时阈值与交互手势自检，见 [500 节点性能基准](#500-节点性能基准)

### v1.1 — 生产可用性与交付闭环（规划中）

> 下一版本不再堆新表现力，而是把「能跑的库」变成「敢接进生产的库」。A → E 为依赖顺序：**先有可信的回归与产物，再谈规模上限和诊断**，否则优化无法被证明有效。每项都写成可验证的验收标准。

**A. 发布与 CI 交付**（前置：全部）

- [ ] **发布产物自检**：`yarn build` 后断言 `dist/index.d.ts` 与 `package.json` 的 `types` / `files` 一致；`npm pack --dry-run` 校验包内文件清单与体积上限，不允许 `demo/` `docs/` `tests/` 混入
- [ ] **一条命令全量回归**：新增 `yarn verify` 串联 `tsc --noEmit` → `test:unit` → `bench` → `smoke:docs` → `smoke-pages`，任一失败非零退出；配套 CI 在干净环境（无 5173 / 9222 依赖注入差异）跑通
- [ ] **API 冻结与变更记录**：`src/index.ts` 导出名集合做快照断言，防止无意 breaking；`CHANGELOG.md` 从 v1.0 起记录每个版本的新增 / 修复 / 迁移说明

**B. 真实浏览器回归**（前置：A）

- [ ] **冒烟升级为断言式 E2E**：`scripts/smoke-pages.mjs` / `smoke-docs.mjs` 从「打印状态」改为「统一 PASS / FAIL 计数 + 非零退出」，覆盖 7 个演示页、文档站 7 章、插件示例装卸、3 种主题与窄屏尺寸矩阵
- [ ] **视觉回归基线**：关键页面截图基线 + 像素差异阈值，覆盖浅色 / 深色 / 高对比度、默认 Tree 布局与折叠卡片，拦截「样式改动误伤别的页面」
- [ ] **零异常与资源回收**：每次导航断言 `window.__gdErrors` 为空；`Diagram.destroy()` 后事件监听、`Overview` 的 rAF 与视图监听全部清理，多实例切换无残留

**C. 可观测性与诊断**（前置：B，诊断结论才有回归保障）

- [ ] **`diagram.stats()`**：一处汇总 `renderStats` / `historyStats` / `view` / 十套注册表规模 / 当前布局与主题，供示例库诊断面板与业务埋点复用
- [ ] **事件流追踪**：`EventBus` 增加可选 trace 开关，按序记录 `changed` / `selectionChanged` / 视图变化与手势边界，定位「一次手势多条历史」「渲染抖动」类问题
- [ ] **慢帧与错误定位**：`RenderStats` 增 `lastRenderMs` 与超阈值告警；`assertValidDiagram()` 报错带字段路径和节点 id，脏数据不再只给一句「格式异常」

**D. 规模化上限**（前置：C，用指标证明优化）

- [ ] **1000 / 5000 节点门槛**：`tests/bench.ts` 补两档阈值（首帧 / 裁剪重绘 / 布局 / 增量历史），`public/data/bench-1000.json` / `bench-5000.json` 纳入回归，复现当前 500 节点的 10 项口径
- [ ] **布局计算不阻塞主线程**：`arrange` 已返回纯 `Map`，把它抽象为可 Worker 化的接口；迭代式布局（`force` / `concentric`）在 Worker 中算完再一次性 `applyLayout()`
- [ ] **O(1) 历史统计**：`HistoryStats` 改为缓存增量维护，消除手势中 `historySize` 实时 diff 的 O(n) 读取（[当前已知限制](#当前已知限制) 之一）
- [ ] **大图 LOD 与 Overview 节流**：缩略图按缩放级别聚合渲染，`onViewChange` 的 rAF 合并刷新补节流与缩略节点上限

**E. 保真与互操作**（前置：A，独立于性能线）

- [ ] **动画导出保真**：`exportSVG()` 把 CSS keyframes 内联为 `<style>` 或转 SMIL，静态 SVG 打开后仍能看到流动 / 出入场动画；PNG / PDF 保持「当前帧」语义
- [ ] **精确求交与图标 id 隔离**：自定义 path 凹形边界求交从包围盒近似升级为路径采样；第三方图标 `body` 内的 `id` 加命名空间前缀，消除多图标 `mask` / `clipPath` 冲突
- [ ] **SVG 往返边界**：实现 `importSVG()` 解析常见图形 / 文本为节点与连线，或明确定义「仅导出、不导入」的边界并补测试，不留模糊承诺

**验收门槛**：`yarn verify` 在干净环境全绿；1000 / 5000 节点各路径耗时在阈值内且交互手势自检仍 PASS；视觉基线差异为零或经人工确认；`npm pack --dry-run` 产物清单与 `types` 一致；上述 3 条结构性限制（动画导出、凹形求交、图标 id）从「当前已知限制」中移除。

**后续候选（不承诺版本）**

| 方向 | 说明 | 依赖 |
|---|---|---|
| 协同编辑与实时同步 | 基于 `History` 增量补丁设计 CRDT / OT 同步协议，是 v1.1 的 `diagram.stats()` 与事件流追踪的自然延伸 | v1.1 C / D |
| 插件版本与依赖声明 | `createPlugin()` 补 `version` / `requires` / 冲突检测，插件示例支持远程插件源 | v1.0 插件机制 + v1.1 A |
| 服务端渲染 / 无 DOM 输出 | 纯字符串 SVG 渲染器，供 Node 侧生成静态图 | v1.1 C |
| 编辑精细化 | 连线端点拖拽重连、键盘建连、搜索定位、对齐 UI 面板 | v1.1 B |

---

## 示例库（按功能分类）

| 页面 | 内容 |
|---|---|
| `/pages/layouts.html` | 默认 **Tree** 布局；6 种内置布局（含同心圆）、3 种自定义布局、4 种分环策略与同心圆测试案例；自适应视图避开视图工具栏与 Overview |
| `/pages/nodes.html` | 形状画廊、复杂内容 / 图片节点、文本换行、第三方图标源、增删动画 |
| `/pages/links.html` | 11 种线型、5 种路由、动画库、标签 / 箭头切换 |
| `/pages/groups.html` | 展开 / 收起全部、嵌套组合案例、组合创建 / 解散 / 组内布局 / 复制 / 删除 |
| `/pages/dnd.html` | 左侧预置节点面板，拖放创建节点与自动建连，配置完整流程 |
| `/pages/data.html` | 远程加载三种 JSON、快照保存 / 恢复 / 清除、导出 JSON / SVG / PNG / PDF |
| `/pages/bench.html` | 100/500/1000/5000 基准切换、20 次重绘 / 布局 / 增量历史计时与交互流程自检 |

每页顶部都有 **保存数据 / 加载数据 / 恢复默认**（按页面隔离的 localStorage key）、**查看源码** 与浅色 / 深色主题切换；画布左上角是视图工具栏（含**网格显示开关**，状态持久化），右下角是 Overview 鹰眼。浅色主题默认显示淡灰网格，见 [画布背景网格](#画布背景网格)。导航栏与首页均可进入 [插件文档站](#插件文档站)。

### 查看源码

点击任意演示页（含首页、文档站、插件示例）顶栏的「查看源码」，会弹出源码面板：左侧**只列出当前组件示例涉及的 4–12 个源码文件**（`PAGE_SOURCES[page]`，不含通用框架 `demo/kit.js` / `demo/data.js` / `src/view/grid.ts` / `demo/demo.css` 与页面 HTML 骨架），右侧显示带行号与语法高亮的原始代码，并支持**复制源码**、**新窗口打开**、↑/↓ 切换文件、Esc / 点击遮罩关闭。

**源码分为两种语言**：面板顶部「全部 / JavaScript / TypeScript」可切换，左侧清单按语言分组，每个文件带 `JS` / `TS` 角标，路径栏显示语言徽标与行数：

| 分类 | 文件来源 | 典型内容 |
|---|---|---|
| **JavaScript** | `.js` / `.mjs`（`demo/`、`docs/`、`scripts/`） | 页面脚本、演示数据、示例插件、文档站逻辑、工程脚本 |
| **TypeScript** | `.ts` / `.tsx`（`src/`、`tests/`） | 核心模块、注册表、渲染器、布局、性能基准与测试用例 |
| 样式与资源 | `.css` / `.json` / `.md`（仅「全部」视图） | 文档站样式、示例数据、项目文档 |

`langOf()` 按扩展名判定语言；弹窗使用 `exampleFiles(page, lang)` / `exampleStats(page)` / `exampleGroups(page, lang)` 只取当前组件示例的专属源码，`sourceFiles(page, lang)` / `sourceStats(page)` / `sourceGroups(page, lang)` 保留完整清单供构建产物拷贝 `sources/`；`highlightLines(source, lang)` 在 TypeScript 模式下额外高亮 `override` / `asserts` / `global` 等 TS 专属关键字。面板样式独立在 `demo/source.css`（含两类语言配色、深浅主题），由查看器统一注入，示例库与文档站共用。

源码通过 Vite dev server 的 `?raw` 读取（自动剔除 inline sourceMappingURL 与 `export default` 包装），因此展示的是未经转换的原始文件；HTML / JSON / Markdown 直接取静态原文。文件清单定义在 `demo/source.js` 的 `PAGE_SOURCES`，查看器由 `installSourceViewer()` 统一安装并挂到演示页 `api.sourceViewer`（`open()` / `close()` / `setLang()` / `groups()` / `activeFile` / `activeLang`）。面板打开时会吞掉键盘事件，避免画布的 window 级监听（撤销 / 方向键移动 / 删除）被误触发。

## 插件文档站

`docs/` 是插件机制的**可交互文档**，由 Vite 直接服务，与示例库共用主题与「查看源码」能力。

| 入口 | 内容 |
|---|---|
| `/docs/index.html` | 7 章文档：插件体系概览、快速开始、核心 API、10 套注册表速查、完整插件实战、常见配方、最佳实践与迁移；含 hash 路由、分组导航、全文搜索、代码块行号 / 语法高亮 / 复制。其中「Diagram API 详解」按 12 个小节讲解创建 / 节点 / 选择 / 视口 / 布局 / 事件 / 交互命令 / 主题渲染 / 快照导出 / 框架适配，并把示例库首页的 **16 个功能点**逐一列出，每个都配关键 API 与可运行的组件示例片段 |
| `/docs/playground.html` | 插件示例：4 个示例插件可一键安装 / 卸载，实时显示 10 套注册表的条目数变化、画布效果与事件日志 |

`docs/plugins/` 下 4 个示例插件都是独立 ESM 模块（默认导出 `createPlugin()` 结果，另导出 `demo.apply/revert`）：

| 插件 | 注入的注册表 | 效果 |
|---|---|---|
| `neon-theme.js` | `themes` + `animations` | 霓虹深色主题与发光数据流动画 |
| `shape-pack.js` | `icons` + `nodePresets` + `lineStyles` | 2 个 SVG 图标、2 个节点模板、双虚线线型 |
| `layout-pack.js` | `layouts` + `routers` | 错落瀑布布局与正交折线路由 |
| `tool-pack.js` | `tools` + `renderers` | 坐标探查工具与紧凑组合渲染器 |

插件示例通过 `import()` 动态加载插件 → `installPlugin()` 安装 → `demo.apply(diagram)` 应用；卸载时先 `demo.revert(diagram)` 切回内置名字，再调用 `installPlugin()` 返回的 dispose，注册表统计精确回到基线。文档内容源是 `docs/content.js` 的纯数据 blocks，新增章节只需追加一项并挂到 `GROUPS`；`examples` 类型的 block 会由 `docs/app.js` 渲染成「功能点 → 组件示例」卡片网格（标题、关键 API、高亮代码片段、示例页入口），并自动纳入全文搜索索引；扩展方式见 `docs/README.md`。

左侧导航按 `GROUPS` 分组：含品牌区、章节计数、几何图标与当前位置指示条，点击分组标题可折叠（状态持久化），切到分组内章节时自动展开；窄屏下顶栏「菜单」按钮可收起侧栏。

```bash
yarn smoke:docs    # 浏览器端到端：章节切换 / 搜索 / 查看源码 / 4 插件安装卸载 / 工具事件 / 零异常
```

校验覆盖：`tests/docsPlugins.test.ts`（4 个插件逐个与全部安装的定义增量、布局/路由真实可执行、卸载回滚与 dispose 幂等）、`tests/demoSource.test.ts`（docs / playground 源码清单与入口接入）、`scripts/smoke-docs.mjs`（28 项浏览器断言）。

## 视图工具栏与 Overview

```ts
diagram.zoomBy(1.2)                 // 以画布中心为锚点放大
diagram.zoomBy(1 / 1.2)             // 缩小
diagram.fit()                       // 恢复（适应画布）
diagram.resetView()                 // 恢复 1:1 与原点
diagram.onViewChange(view => {...}) // { scale, offset, layout?, width, height }
diagram.clientToWorld(clientX, clientY) // 屏幕 → 世界坐标（拖放创建节点）
diagram.worldBounds()               // 全图包围盒

import { Overview } from './src'
const overview = new Overview(diagram, document.getElementById('minimap'), { interactive: true })
overview.refresh(); overview.destroy()
```

`Overview` 使用 `requestAnimationFrame` 合并刷新，节点按世界包围盒等比缩放绘制；点击或拖动缩略图会把主画布视口中心定位到该处。

### 画布背景网格

```ts
diagram.setGrid(false)                              // 隐藏网格（布尔值等价于只改 enabled）
diagram.setGrid(true)                               // 显示网格
diagram.setGrid({ enabled: true, size: 24, color: '#dbeafe', minScreenStep: 16 })
diagram.grid                                        // 当前生效的解析结果（含主题默认值）
diagram.setGrid({})                                 // 清除实例覆盖，重新跟随主题
```

| 配置 | 说明 |
|---|---|
| `enabled` | 是否显示；省略时取主题的 `canvas.grid` |
| `size` | 世界坐标格距，默认取 `canvas.gridSize`（20），限制在 4–200 |
| `color` | 网格线颜色，默认取 `canvas.gridColor` |
| `minScreenStep` / `maxScreenStep` | 屏幕格距下限 / 上限（默认 14 / 72），缩放过密时按 2 倍合并、过疏时按 2 倍细分 |

网格绘制在 SVG 根节点的 CSS 背景层（`linear-gradient` × 2），`background-size` 与 `background-position` 每帧跟随 `scale` / `offset` 更新，因此**与世界坐标同相位**、不进入 SVG 子元素树、不拦截指针、不增加增量渲染的 diff 负担。倍率始终是 2 的整数次幂，网格线不会与吸附网格错相。

主题 token 提供默认（`light` / `dark` / `ocean` 默认开启，`high-contrast` 默认关闭），实例覆盖一旦设置即优先；`defs` 中常驻 `go-diagram-grid` pattern，`toSVG()` / `exportPNG()` / `exportPDF()` 按当前网格开关注入 `data-export-grid` 图层，导出的静态图与画布观感一致。示例库视图工具栏的网格按钮把选择写入 `go-diagram:demo:grid` 持久化。

## 同心圆布局

```ts
diagram.layout('concentric', { ringBy: 'depth', spacing: 200 })
diagram.layout('concentric', { ringBy: 'degree', spacing: 180, sort: 'degree' })
diagram.layout('concentric', { ringBy: 'group', maxPerRing: 8, startAngle: -Math.PI / 2 })
```

| 选项 | 说明 |
|---|---|
| `ringBy` | `depth` 拓扑最长路径深度 / `degree` 连接度数（高连接度更靠内）/ `group` 组合归属 / `even` 均匀分环 |
| `spacing` | 环间最小间距，默认 160 |
| `maxPerRing` | `even` 模式每环节点数，默认 `sqrt(n)` |
| `startAngle` / `clockwise` / `center` / `sort` | 起始角、方向、圆心与排序（`index` / `id` / `degree`） |

## 500 节点性能基准

`scripts/gen-test-data.mjs` 用确定性伪随机生成 `bench-100 / 500 / 1000 / 5000.json`；`node scripts/run-tests.mjs tests/bench.ts`（或 `yarn bench`）在 DOM mock 下测量 10 项耗时并设置退化阈值。

500 节点实测（Node 22 / DOM mock，数值随机器略有波动）：

| 项目 | 耗时 |
|---|---|
| 首帧渲染（视口裁剪，绘制 42/500 节点） | 2.1 ms |
| 全图重绘（关闭裁剪） | 22.3 ms |
| 裁剪后重绘 | 3.0 ms |
| 移动单节点增量重绘（只重建 1 个 DOM） | 5.2 ms |
| Grid / 同心圆 / Tree 布局 | 0.8 / 1.4 / 2.9 ms |
| 50 次增量历史手势 | 90.4 ms（历史 51 条 / 10089 B） |
| 30 帧拖拽交互手势 | 4.1 ms |
| 完整快照序列化 / Overview 重绘 | 3.4 / 1.8 ms |

结论：瓶颈已被增量渲染 + 视口裁剪 + 增量历史消化，无需额外优化；基准同时断言「拖拽坐标正确」与「一次手势一条历史」，确保交互流程没有被性能优化破坏。

## 当前已知限制

> 路线图中的 v0.5 → v1.0 已全部落地；下列结构性限制中，动画导出保真、凹形求交与图标 id 冲突已列入 [v1.1 E 组](#v11--生产可用性与交付闭环规划中) 验收，其余为长期演进方向。

- CSS keyframes 驱动的动画在导出静态 SVG 时不会保留（PNG / PDF 导出保留当前帧视觉）
- 自定义 path 形状的边界求交使用包围盒近似，凹形可能不准；带 `transform` 常驻动画的节点建连锚点按静态坐标计算，可能差几像素
- 组合外框为矩形包围盒容器；边框与连线命中区交叉处点击可能由连线优先捕获
- 第三方图标 `body` 内若含 `id` 引用的 `mask` / `clipPath`，多图标同用时可能 id 冲突；在线 Iconify 加载与 iconfont 字体图标依赖网络，内置图标与本地 `iconify.json` 可离线兜底
- `History.historySize` 在手势进行中会按需计算一次实时 diff（仅右键菜单等低频读取使用），超大图下该读取为 O(n)
- 尚无协同编辑与实时同步（远期）

---

<div align="center">

[返回顶部](#go-diagram) · [特性速览](#特性速览) · [插件文档站](#插件文档站) · [示例库](#示例库按功能分类)

</div>

