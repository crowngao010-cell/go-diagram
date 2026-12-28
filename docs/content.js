/**
 * 插件文档站内容源（纯数据，便于搜索索引与代码高亮）。
 * block 类型：h 标题 / p 段落 / list 列表 / code 代码块 / table 表格 / note 提示 / html 原生片段
 * 段落、提示、列表项与表格单元格支持 `反引号` 行内代码与 **加粗**。
 */

export const GROUPS = [
  { label: '入门', items: ['overview', 'quickstart'] },
  { label: 'API 参考', items: ['api', 'core-api', 'registries'] },
  { label: '插件实战', items: ['authoring', 'cookbook', 'best-practices'] },
  { label: '插件示例', items: ['playground'] }
]

export const SECTIONS = [
  {
    id: 'core-api', group: 'API 参考', title: 'Diagram API 详解',
    lead: '按功能查阅 Diagram、ViewModel、数据迁移、布局、导出和运行时辅助 API。每个条目均对应当前 v2.0 RC 的公开实现。',
    blocks: [
      { type: 'h', text: '阅读方式' },
      { type: 'p', text: '示例默认使用 TypeScript。参数中的 `?` 表示可选，返回值中的 `void` 表示只产生状态或事件变化。直接修改 `diagram.data` 适合只读观察；业务修改建议使用下方命令，以获得校验、历史和事件支持。' },
      { type: 'h', text: '创建与生命周期' },
      { type: 'table', head: ['API', '签名', '功能'], rows: [
        ['`createDiagram`', '`createDiagram(options?): Diagram`', '校验数据并创建画布实例；可配置容器、组件、权限、历史、视口和插件。'],
        ['`mount`', '`mount(container): this`', '挂载 SVG 和交互监听。已挂载时会先解除旧挂载。'],
        ['`unmount`', '`unmount(): void`', '移除 SVG、组件层、手势、观察器和动画，保留数据与历史。'],
        ['`destroy`', '`destroy(): void`', '释放插件、订阅、组件和所有资源。重复调用安全。'],
        ['`batch`', '`batch(fn, { history?, source? }): T`', '合并一组同步更新，统一提交一次变更。'],
        ['`use` / `unuse`', '`use(plugin): this` / `unuse(name): void`', '安装或卸载实例插件。']
      ] },
      { type: 'code', lang: 'ts', code: `const diagram = createDiagram({
  container: '#diagram',
  data: { nodes: [], links: [] },
  history: { enabled: true, limit: 100 },
  viewport: { zoom: 1, autoFit: true }
})

diagram.batch(() => {
  diagram.addNode({ id: 'api', x: 40, y: 40, text: 'API' })
}, { source: 'editor' })` },
      { type: 'h', text: '节点、连线与组合' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`node(id)` / `link(id)` / `group(id)`', '取得实时代理对象；读取属性会参与响应式更新。'],
        ['`addNode` / `updateNode` / `removeNode`', '新增、修改或删除节点。修改会校验权限并进入历史。'],
        ['`addLink` / `updateLink` / `removeLink`', '管理连线及 route、points、arrow、label 等字段。'],
        ['`addGroup` / `updateGroup` / `removeGroup`', '管理普通组合和 v1.9 容器组合。'],
        ['`connect` / `resolveLink`', '按端口方向和连接校验器创建或预检连线。'],
        ['`setGroupCollapsed` / `translateGroup`', '折叠组合并映射连线，或整体移动组合。']
      ] },
      { type: 'code', lang: 'ts', code: `diagram.addNode({ id: 'db', x: 320, y: 40, text: '数据库' })
diagram.connect({ id: 'query', from: 'api', to: 'db', arrow: 'end' })
diagram.setGroupCollapsed('services', true)
diagram.updateNode('db', { fill: '#0f766e', width: 180 })` },
      { type: 'h', text: '选择、历史与剪贴板' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`selectNode` / `selectLink` / `selectAll`', '修改选择状态，支持 additive 多选。'],
        ['`selection`', '返回当前选择的节点和连线 ID。'],
        ['`undo` / `redo`', '撤销或重做一条历史变更，支持冲突检测。'],
        ['`copy` / `cut` / `paste`', '复制选中数据，粘贴时自动生成不重复 ID。'],
        ['`historySize` / `futureSize` / `historyStats`', '读取历史数量、重做数量和增量存储统计。']
      ] },
      { type: 'code', lang: 'ts', code: `diagram.selectAll()
diagram.copy()
diagram.paste()
diagram.undo()
console.log(diagram.historyStats.bytes)` },
      { type: 'h', text: '视口与坐标' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`fit`', '把图内容适配到当前 SVG 视口。'],
        ['`resetView`', '恢复初始缩放和平移。'],
        ['`zoomBy` / `setView`', '按倍数缩放，或设置 scale 与 offset。'],
        ['`clientToWorld`', '把浏览器屏幕坐标转换为世界坐标。'],
        ['`worldBounds`', '取得节点、组合和连线的世界包围盒。'],
        ['`onViewChange`', '监听视口变化，返回取消订阅函数。']
      ] },
      { type: 'code', lang: 'ts', code: `diagram.fit()
diagram.zoomBy(1.2)
const point = diagram.clientToWorld({ x: event.clientX, y: event.clientY })
const stop = diagram.onViewChange(view => console.log(view.scale, view.offset))` },
      { type: 'h', text: '布局与导出' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`layout` / `applyLayout`', '执行 Tree、Grid、Circular、ForceDirected、Layered 等布局，可启用过渡动画。'],
        ['`setContainerLayout` / `reorderContainer`', '设置 v1.9 容器布局和成员顺序。'],
        ['`toJSON` / `downloadJSON`', '序列化或下载图数据。'],
        ['`toSVG` / `exportPNG` / `exportPDF`', '导出当前画布内容。'],
        ['`load` / `loadFromURL`', '校验后加载数据；失败时保留当前画布。']
      ] },
      { type: 'code', lang: 'ts', code: `diagram.layout('layered', { direction: 'down' })
const svg = diagram.toSVG()
await diagram.loadFromURL('/data/workflow.json', { fit: true })` },
      { type: 'h', text: '事件与外部数据' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`on(event, listener)`', '监听 mounted、data:changed、node:updated、selection:changed、history:undo、render:after 等事件。'],
        ['`watch(read, callback)`', '监听响应式业务字段变化。'],
        ['`observeChanges(source, listener)`', '过滤同 source 的变更，避免外部回写循环。'],
        ['`commitFields`', '按 store.revision 进行乐观字段提交，过期字段触发 fields:conflict。'],
        ['`previewMigration`', '预检旧 JSON 并返回迁移后的独立数据副本。']
      ] },
      { type: 'code', lang: 'ts', code: `const base = diagram.store.revision.value
const stop = diagram.observeChanges('monitor', change => sync(change))
const result = diagram.commitFields('api', { cpu: 42 }, base, 'monitor')
if (!result.ok) console.warn(result.conflicts)
stop()` },
      { type: 'h', text: '交互、命令与编辑辅助' },
      { type: 'table', head: ['API', '签名', '功能'], rows: [
        ['`registerContextMenu`', '`registerContextMenu(provider): () => void`', '追加右键菜单项并返回取消订阅函数；示例库用它挂「展开 / 收起组合」。'],
        ['`registerTool` / `setTool`', '`registerTool(tool): () => void` / `setTool(name?)`', '注册自定义交互工具并设为当前工具，不传名字回到默认交互。'],
        ['`onNodeAction`', '`onNodeAction(listener): () => void`', '订阅复杂内容项（按钮 / 徽章）触发的交互事件。'],
        ['`alignSelection` / `distributeSelection` / `matchSelectionSize`', '`(mode, options?)`', '多选顶对齐、指定间距分布与统一尺寸等精准排版命令。'],
        ['`setAlignment` / `alignment`', '`setAlignment(config)` / `get alignment`', '配置吸附基准、辅助线与间距标注。'],
        ['`transaction` / `beginTransaction` / `batch`', '`transaction(name, fn, record?)` / `batch(fn, options?)`', '把一组修改合并为一次原子事务与一条历史，可指定 source。'],
        ['`setPermissions` / `setReadOnly` / `lockNode`', '`(value)` / `(readOnly)` / `(id)`', '权限、只读与锁定控制；`hideNode` / `showNode` 控制可见性。'],
        ['`setConnectionValidator`', '`setConnectionValidator(validate?)`', '注入连线合法性校验器，`resolveLink` / `connect` 共用。']
      ] },
      { type: 'code', lang: 'ts', code: `const stop = diagram.registerContextMenu(target => [
  { label: '对齐顶部', action: () => diagram.alignSelection('top') }
])
diagram.transaction('批量排版', () => {
  diagram.alignSelection('top')
  diagram.distributeSelection('x', { spacing: 40 })
})
diagram.setAlignment({ snap: true, guides: true })
stop()` },
      { type: 'h', text: '主题、网格、渲染与路由' },
      { type: 'table', head: ['API', '签名', '功能'], rows: [
        ['`setTheme` / `currentTheme`', '`setTheme(name)` / `get currentTheme`', '切换主题并写回 CSS 变量，缺省回退到内置 light。'],
        ['`setRoute` / `currentRoute`', '`setRoute(name)` / `get currentRoute`', '切换全局连线路由（straight / orthogonal / bezier / avoid / smart）。'],
        ['`useRenderer`', '`useRenderer(name)`', '切换组合渲染器；`renderers.register()` 定义同名实现。'],
        ['`setGrid` / `grid`', '`setGrid(config \\| boolean)` / `get grid: ResolvedGrid`', '控制画布背景网格与 LOD 步长，导出时同步生成网格图层。'],
        ['`setCulling` / `setOverscan` / `setSpatialIndex`', '`(enabled)` / `(pixels)` / `(enabled)`', '视口裁剪、缓冲区与空间索引，用于万节点场景。'],
        ['`renderStats` / `invalidate` / `flush` / `nextRender`', '`get renderStats` / `invalidate()` / `flush()` / `nextRender()`', '读取绘制统计、标记脏区、立即刷新或等待下一帧。'],
        ['`setTransitionDuration`', '`setTransitionDuration(ms)`', '设置布局 / 数据变更的过渡动画时长。'],
        ['`renderers` / `tools`', '`renderers.register(def)` / `tools.register(tool)`', '注册表写入入口，详见「注册表速查」一章。']
      ] },
      { type: 'code', lang: 'ts', code: `diagram.setTheme('ocean')
diagram.setRoute('orthogonal')
diagram.setGrid({ enabled: true, size: 24 })
diagram.setCulling(true)
diagram.setOverscan(200)
diagram.setTransitionDuration(240)
console.log(diagram.grid.step, diagram.renderStats.drawnNodes)` },
      { type: 'h', text: '快照、schema 与导出' },
      { type: 'table', head: ['API', '签名', '功能'], rows: [
        ['`save` / `restore` / `hasSavedData`', '`save(key?): DiagramSnapshot` / `restore(key?): boolean`', '把数据 + 视口写入 localStorage 快照并恢复；示例库按页隔离 key。'],
        ['`toSnapshot` / `toJSON` / `downloadJSON`', '`toSnapshot(name?)` / `toJSON()` / `downloadJSON(filename?)`', '生成快照对象、序列化图数据或下载 JSON。'],
        ['`toSVG` / `exportPNG` / `exportPDF` / `downloadSVG`', '`(options?)`', '导出静态图；网格开关会一并写入 `data-export-grid` 图层。'],
        ['`load` / `loadFromURL`', '`load(data)` / `loadFromURL(url, options?): Promise`', '校验后加载数据，失败时保留当前画布；支持 layout / applyView / fit / signal。'],
        ['`validateDiagram` / `migratePayload` / `previewMigration`', '见 `src/core/schema.ts` 与 `src/core/persistence.ts`', '校验、迁移旧版本载荷，预检返回独立副本而不改当前画布。'],
        ['`CURRENT_SCHEMA_VERSION`', '`2`', '当前载荷版本号，迁移目标。']
      ] },
      { type: 'code', lang: 'ts', code: `await diagram.loadFromURL('/data/testcase-flow.json', { fit: true })
const snap = diagram.save('my:workflow')
const svg = diagram.toSVG()
await diagram.exportPNG()
const report = previewMigration(oldJsonText)
if (report.ok) diagram.load(report.data)` },
      { type: 'h', text: '框架组件与运行时适配' },
      { type: 'table', head: ['API', '功能'], rows: [
        ['`defineNodeComponent` / `createVueNode` / `createReactNode`', '把原生 DOM、Vue 或 React 组件挂到节点；框架依赖不进入核心模型。'],
        ['`autoSizeNodes`', '按组件实测尺寸自动调整节点宽高。'],
        ['`use` / `unuse`', '安装或卸载实例级插件（区别于全局 `installPlugin()`）。'],
        ['`context` / `on` / `once` / `watch`', '实例上下文、事件订阅与响应式字段监听。'],
        ['`store` / `viewModel` / `applyPatch`', '图数据存储、视图模型与增量补丁写入。'],
        ['`beginTransaction` / `nextRender`', '配合运行时 API 做批量更新与渲染帧等待。']
      ] },
      { type: 'code', lang: 'ts', code: `const Card = defineNodeComponent({
  mount(el, node) { el.textContent = node.text },
  unmount(el) { el.replaceChildren() }
})
diagram.addNode({ id: 'c1', x: 40, y: 40, text: 'Vue 卡片', component: Card })
diagram.autoSizeNodes()` },
      { type: 'h', text: '示例库功能点 ↔ 组件示例' },
      { type: 'p', text: '下面把[示例库首页](../index.html)的 **16 个功能点**逐一列出：每个功能点标注对应的关键 API，并配一段可直接套用的组件示例代码，点「打开组件示例」即可看到完整可交互页面。' },
      { type: 'examples', items: [
        { tag: 'v2.0 RC', title: '服务监控与编排', href: '../pages/production.html', desc: '查看实时拓扑，模拟字段冲突与旧图迁移。', apis: '`observeChanges` · `commitFields` · `previewMigration`', code: `const base = diagram.store.revision.value
diagram.observeChanges('monitor', change => render(change))
diagram.commitFields('svc-a', { cpu: 42 }, base, 'monitor')` },
        { tag: 'v1.9', title: '嵌套容器', href: '../pages/containers.html', desc: '体验自动换行、成员排序与高度联动。', apis: '`setContainerLayout` · `reorderContainer` · `autoSizeNodes`', code: `diagram.setContainerLayout('rack', { direction: 'row', wrap: true })
diagram.reorderContainer('rack', ['b', 'a'])
diagram.autoSizeNodes()` },
        { tag: 'v1.8', title: '智能连线与端口', href: '../pages/routing.html', desc: '调整端口和折点，观察路径如何绕开障碍。', apis: '`setRoute` · `connect` · `editLinkPath`', code: `diagram.setRoute('smart')
diagram.connect({ id: 'l1', from: 'a', to: 'b', arrow: 'end' })
diagram.editLinkPath('l1', 'simplify')` },
        { tag: 'v1.7', title: '精准排版', href: '../pages/editing.html', desc: '用辅助线对齐多个节点，统一尺寸和间距。', apis: '`setAlignment` · `alignSelection` · `distributeSelection`', code: `diagram.setAlignment({ snap: true, guides: true })
diagram.alignSelection('top')
diagram.distributeSelection('x', { spacing: 40 })` },
        { tag: 'v1.6', title: '万节点与组件测量', href: '../pages/scale.html', desc: '对比视口裁剪、分级缩放和自动测量。', apis: '`setCulling` · `setOverscan` · `setSpatialIndex` · `renderStats`', code: `diagram.setCulling(true)
diagram.setOverscan(200)
diagram.setSpatialIndex(true)
console.log(diagram.renderStats.drawnNodes)` },
        { tag: 'v1.5', title: '混合组件节点', href: '../pages/components.html', desc: '在同一画布编辑原生、Vue 和 React 节点。', apis: '`defineNodeComponent` · `createVueNode` · `createReactNode`', code: `const Card = defineNodeComponent({ mount: (el, n) => { el.textContent = n.text } })
diagram.addNode({ id: 'c1', x: 40, y: 40, text: '组件卡片', component: Card })
diagram.autoSizeNodes()` },
        { tag: 'v1.4', title: '服务监控与编辑', href: '../pages/business.html', desc: '模拟服务告警，观察数据与连线实时更新。', apis: '`transaction` · `onNodeAction` · `updateNode`', code: `diagram.transaction('告警', () => {
  diagram.updateNode('svc-a', { fill: '#dc2626' })
})
diagram.onNodeAction(e => console.log(e.nodeId))` },
        { tag: 'v1.3', title: '响应式双画布', href: '../pages/runtime.html', desc: '在两张画布间同步数据，体验事务回滚。', apis: '`watch` · `batch` · `applyPatch` · `use`', code: `const stop = diagram.watch(() => diagram.data.nodes.length, n => sync(n))
diagram.batch(() => diagram.addNode({ id: 'x', x: 40, y: 40, text: 'X' }), { source: 'runtime' })
stop()` },
        { tag: '编辑', title: '连接与变换', href: '../pages/editor.html', desc: '拖动端口建连，编辑折点、旋转或缩放节点。', apis: '`connect` · `resolveLink` · `setConnectionValidator`', code: `diagram.setConnectionValidator((from, to) => from !== to)
diagram.connect({ id: 'l1', from: 'a', to: 'b', arrow: 'end' })
diagram.getLinkRoute('l1')` },
        { tag: '布局', title: '布局与同心圆', href: '../pages/layouts.html', desc: '切换树形、环形、力导向等布局，试用自定义布局。', apis: '`layout` · `applyLayout` · `layouts.registerAs`', code: `diagram.layout('concentric', { ringBy: 'depth', spacing: 40 })
diagram.fit()` },
        { tag: '节点', title: '节点与形状', href: '../pages/nodes.html', desc: '试用图片、图标、文本换行与自定义节点模板。', apis: '`addNodeAnimated` · `removeNodeAnimated` · `nodePresets.create`', code: `diagram.addNodeAnimated({ id: 'n1', x: 40, y: 40, text: '服务', shape: 'round' }, 'pop-in')
diagram.removeNodeAnimated('n1')` },
        { tag: '连线', title: '连线与线型', href: '../pages/links.html', desc: '调整路由、箭头、动画与标签位置。', apis: '`updateLink` · `lineStyles.register` · `animations.register`', code: `diagram.updateLink('l1', { lineType: 'double', animation: 'flow', label: 'QPS' })
diagram.setRoute('bezier')` },
        { tag: '组合', title: '组合展开 / 收起', href: '../pages/groups.html', desc: '折叠嵌套组合，观察连线重映射与移动约束。', apis: '`setGroupCollapsed` · `toggleGroup` · `layoutGroup`', code: `diagram.setGroupCollapsed('dev', true)
diagram.toggleGroup('dev')
diagram.layoutGroup('dev', 'grid')` },
        { tag: '拖放', title: '拖放编排流程', href: '../pages/dnd.html', desc: '从工具栏拖入节点，自动建连并保存流程。', apis: '`clientToWorld` · `addNodeAnimated` · `addLink`', code: `const p = diagram.clientToWorld(event.clientX, event.clientY)
diagram.addNodeAnimated({ id: 'drop-1', x: p.x, y: p.y, text: '新节点' })
diagram.addLink({ id: 'dl', from: 'a', to: 'drop-1', animation: 'flow' })` },
        { tag: '数据', title: '数据与导出', href: '../pages/data.html', desc: '加载 JSON、恢复快照，导出 SVG、PNG 或 PDF。', apis: '`loadFromURL` · `save` / `restore` · `exportPNG`', code: `await diagram.loadFromURL('/data/testcase-flow.json', { fit: true })
diagram.save('go-diagram:demo:data')
await diagram.exportPNG()` },
        { tag: '性能', title: '500 节点性能', href: '../pages/bench.html', desc: '测量渲染、布局、撤销与拖动性能。', apis: '`batch` · `flush` · `renderStats` · `historyStats`', code: `const t0 = performance.now()
diagram.batch(() => nodes.forEach(n => diagram.addNode(n)))
diagram.flush()
console.log(performance.now() - t0, diagram.renderStats, diagram.historyStats)` }
      ] },
      { type: 'note', text: 'API 参考以当前源码和类型声明为准。需要框架适配时，使用 `defineNodeComponent`、`createVueNode` 或 `createReactNode`，框架依赖不会进入核心模型。' }
    ]
  },
  {
    id: 'overview', group: '入门', title: '插件体系概览',
    lead: 'go-diagram v1.0 把所有可扩展能力收敛到 10 套注册表，插件机制在此基础上提供一次安装、按需注入、可撤销的扩展方式。',
    blocks: [
      { type: 'h', text: '插件是什么' },
      { type: 'p', text: '一个插件就是实现了 `install(context)` 的对象。`installPlugin()` 会把 `registryMap()` 得到的全部注册表以统一契约注入 `PluginContext.registries`，插件在 `install` 里注册动画、图标、布局、线型、主题、路由、渲染器或交互工具，并可返回一个**卸载函数**撤销这些注册。' },
      { type: 'p', text: '插件本身不改变 `Diagram` 的行为——它只是往全局注册表中写入定义；之后 `diagram.layout(\'xxx\')`、`diagram.setTheme(\'xxx\')`、`diagram.setRoute(\'xxx\')`、`diagram.useRenderer(\'xxx\')`、`diagram.setTool(\'xxx\')` 或节点数据中的 `animation` / `lineType` / `icon` 字段才会按名称解析到这些定义。' },
      { type: 'html', html: `<figure class="doc-figure">
        <svg viewBox="0 0 720 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="插件机制架构示意">
          <g fill="none" stroke="#94a3b8" stroke-width="1.5">
            <rect x="16" y="76" width="140" height="60" rx="8"/>
            <rect x="196" y="76" width="150" height="60" rx="8"/>
            <rect x="386" y="18" width="150" height="52" rx="8"/>
            <rect x="386" y="84" width="150" height="52" rx="8"/>
            <rect x="386" y="150" width="150" height="52" rx="8"/>
            <rect x="576" y="76" width="128" height="60" rx="8"/>
            <path d="M156 106 H196 M346 106 H386 M346 106 V44 H386 M346 106 V110 H386 M346 106 V176 H386 M536 44 H556 V106 H576 M536 110 H576 M536 176 H556 V106"/>
          </g>
          <g font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="currentColor">
            <text x="86" y="101">Plugin</text><text x="86" y="119" font-size="10" fill="#64748b">install(context)</text>
            <text x="271" y="101">installPlugin()</text><text x="271" y="119" font-size="10" fill="#64748b">返回 dispose</text>
            <text x="461" y="39">animations / icons</text><text x="461" y="57" font-size="10" fill="#64748b">layouts / lineStyles</text>
            <text x="461" y="105">themes / routers</text><text x="461" y="123" font-size="10" fill="#64748b">renderers / tools</text>
            <text x="461" y="171">iconSources</text><text x="461" y="189" font-size="10" fill="#64748b">nodePresets</text>
            <text x="640" y="101">Diagram</text><text x="640" y="119" font-size="10" fill="#64748b">按名称解析</text>
          </g>
        </svg>
        <figcaption>插件 → installPlugin → 10 套注册表 → Diagram 按名称消费</figcaption>
      </figure>` },
      { type: 'h', text: '能力矩阵' },
      { type: 'table', head: ['注册表', '注入的能力', '消费方式'], rows: [
        ['`animations`', 'CSS 动画与连线数据流动效果', '节点 `animation` / `enterAnimation` / `exitAnimation`，连线 `animation`'],
        ['`icons`', '矢量图标（paths / body / symbol / char / url 五种形态）', '节点 `icon.name`、复杂内容项的 `icon`'],
        ['`layouts`', '布局排列函数', '`diagram.layout(name, options)`'],
        ['`lineStyles`', '单/多描边线型（含双线、双虚线）', '连线 `lineType`'],
        ['`iconSources`', '第三方图标源（Iconify / iconfont / 自定义）', '`iconSources.load(names, provider)`'],
        ['`nodePresets`', '可复用节点模板', '`nodePresets.create(name, id, x, y, overrides)`'],
        ['`themes`', '主题 token 与 CSS 变量', '`diagram.setTheme(name)` / `setTheme()`'],
        ['`routers`', '连线路径生成（直线 / 折线 / 曲线 / 绕行）', '连线 `route`、`diagram.setRoute(name)`'],
        ['`renderers`', '可替换的节点 / 连线 / 组合 / defs 渲染器', '`diagram.useRenderer(name)`'],
        ['`tools`', '自定义交互工具（接管 down/move/up/key）', '`diagram.registerTool(tool)` + `diagram.setTool(name)`']
      ] },
      { type: 'h', text: '三条设计约束' },
      { type: 'list', items: [
        '**全局单例**：10 套注册表都是模块级单例，插件写入对整个应用（含所有 `Diagram` 实例）生效，因此卸载时要精确移除自己注册的名字。',
        '**内置项受保护**：带 `builtin: true` 的条目 `unregister()` 返回 `false`；同名 `define()` 仍可覆盖默认行为（如替换 `grid` 布局实现）。',
        '**读写分离契约**：`PluginContext.registries` 的静态类型是 `RegistryLike<any>`，只声明 `get/has/list/names/size/unregister`；实际运行时是具体注册表（带 `register()`）。TypeScript 下写入建议直接导入具体单例，或用类型断言。'
      ] },
      { type: 'note', text: '想快速看到插件效果，直接打开 [插件示例](playground.html)：4 个示例插件可一键安装 / 卸载，并实时展示注册表数量与画布变化。' }
    ]
  },
  {
    id: 'quickstart', group: '入门', title: '快速开始',
    lead: '五分钟写出第一个插件：注册一个自定义布局，安装、使用、卸载。',
    blocks: [
      { type: 'h', text: '1. 定义插件' },
      { type: 'code', lang: 'ts', code: `import { createPlugin, layouts } from 'go-diagram'
import type { DiagramData, Point } from 'go-diagram'

export const diagonalPlugin = createPlugin({
  name: 'diagonal-layout',
  version: '1.0.0',
  description: '把节点排成一条斜线',
  install({ registries }) {
    // 写入用具体单例的 register()；registries 提供统一查询/注销契约
    layouts.register({
      name: 'diagonal',
      label: '斜线布局',
      arrange: (data: DiagramData): Map<string, Point> =>
        new Map(data.nodes.map((node, i) => [node.id, { x: 80 + i * 160, y: 80 + i * 90 }]))
    })
    // 返回卸载函数，installPlugin 会把它包成 dispose
    return () => { registries.layouts.unregister('diagonal') }
  }
})` },
      { type: 'h', text: '2. 安装与使用' },
      { type: 'code', lang: 'ts', code: `import { Diagram, installPlugin } from 'go-diagram'
import { diagonalPlugin } from './diagonal-plugin'

const uninstall = installPlugin(diagonalPlugin)

const diagram = new Diagram('#diagram', data)
diagram.layout('diagonal')        // 按名称解析到插件注册的布局

// 不再需要时撤销全部注册
uninstall()` },
      { type: 'note', text: '`installPlugin()` 会对 `dispose()` 做 try/catch 包裹，卸载函数抛错不会影响主流程；但 `install()` 自身的异常不会被吞掉，插件应在内部做好校验。' },
      { type: 'h', text: '3. 在示例库里试' },
      { type: 'p', text: '本仓库 `docs/plugins/` 下有 4 个可直接 `import()` 的示例插件，插件示例正是用 `installPlugin()` 动态安装它们：' },
      { type: 'code', lang: 'js', code: `const { default: plugin, demo } = await import('/docs/plugins/neon-theme.js')
const uninstall = installPlugin(plugin)
demo.apply(diagram)      // 示例插件自带的应用效果（切换主题、动画等）
// ...
demo.revert(diagram)
uninstall()` },
      { type: 'p', text: '打开 [插件示例](playground.html) 可以直接点按钮完成同样的流程，并在右侧实时看到 10 套注册表的条目数变化。' }
    ]
  },
  {
    id: 'api', group: 'API 参考', title: '核心 API',
    lead: '插件机制位于 `src/core/registries.ts` 与 `src/core/Registry.ts`，全部从包入口 `src/index.ts` 导出。',
    blocks: [
      { type: 'h', text: 'Diagram 创建与生命周期' },
      { type: 'code', lang: 'ts', code: `import { createDiagram } from 'go-diagram'

const diagram = createDiagram({
  container: '#diagram',
  data: { nodes: [], links: [] },
  viewport: { zoom: 1, autoFit: true },
  history: { enabled: true, limit: 100 }
})

diagram.mount('#diagram')       // 可重复挂载
diagram.batch(() => { /* 合并一次变更 */ })
diagram.unmount()               // 释放 DOM 监听，保留模型
diagram.destroy()               // 释放全部资源，重复调用安全` },
      { type: 'table', head: ['API', '说明'], rows: [
        ['`createDiagram(options)`', '创建图实例并校验初始数据；可选 container、components、plugins、permissions、viewport 和 history'],
        ['`mount(container)` / `unmount()`', '挂载或解除 SVG 视图。unmount 不清除数据和历史'],
        ['`destroy()`', '卸载插件、组件、观察器、动画和事件监听。销毁后再次调用会安全返回'],
        ['`on(event, listener)` / `watch(read, callback)`', '订阅运行时事件或响应式字段；返回取消订阅函数'],
        ['`batch(fn, options)`', '把多次字段更新合并为一次变更。支持 `source` 和 `history: false`']
      ] },
      { type: 'h', text: '节点、连线与视图操作' },
      { type: 'table', head: ['类别', 'API'], rows: [
        ['数据', '`node(id)`、`link(id)`、`group(id)`、`updateNode()`、`updateLink()`、`addNode()`、`removeNode()`'],
        ['连接', '`connect()`、`resolveLink()`、`setConnectionValidator()`、`getLinkRoute()`'],
        ['视图', '`fit()`、`resetView()`、`zoomBy()`、`setView()`、`clientToWorld()`、`worldBounds()`、`onViewChange()`'],
        ['编辑', '`undo()`、`redo()`、`copy()`、`paste()`、`layout()`、`align()`、`distribute()`'],
        ['导出', '`toJSON()`、`toSVG()`、`exportPNG()`、`exportPDF()`、`downloadJSON()`']
      ] },
      { type: 'h', text: 'v2.0 数据迁移与外部更新' },
      { type: 'code', lang: 'ts', code: `import { previewMigration } from 'go-diagram/core'

const report = previewMigration(jsonText)
if (report.ok) diagram.load(report.payload.data)
else console.warn(report.issues)

const base = diagram.store.revision.value
const result = diagram.commitFields('service-a', { cpu: 42 }, base, 'monitor')
const stop = diagram.observeChanges('monitor', change => sync(change))` },
      { type: 'p', text: '`previewMigration` 返回独立副本，不改变当前画布。`commitFields` 检测字段版本冲突，过期写入会返回冲突字段并触发 `fields:conflict`。同一来源的变更不会再次通过 `observeChanges` 回传。' },
      { type: 'h', text: 'Plugin' },
      { type: 'table', head: ['字段', '类型', '说明'], rows: [
        ['`name`', '`string`', '插件唯一名称（必填，用于日志与插件示例展示）'],
        ['`version`', '`string?`', '语义化版本，可选'],
        ['`description`', '`string?`', '插件描述，可选'],
        ['`install`', '`(context: PluginContext) => PluginInstaller`', '安装入口，必填；缺少 `install()` 时 `installPlugin` 抛出 `Invalid plugin: install() is required`']
      ] },
      { type: 'h', text: 'PluginContext / RegistryMap' },
      { type: 'code', lang: 'ts', code: `type PluginContext = { registries: RegistryMap }

type RegistryMap = {
  animations: RegistryLike<any>
  icons: RegistryLike<any>
  layouts: RegistryLike<any>
  lineStyles: RegistryLike<any>
  iconSources: RegistryLike<any>
  nodePresets: RegistryLike<any>
  themes: RegistryLike<any>
  routers: RegistryLike<any>
  renderers: RegistryLike<any>
  tools: RegistryLike<any>
}

type PluginInstaller = void | (() => void)
const createPlugin = (plugin: Plugin): Plugin => plugin   // 仅做类型收窄，无运行时行为` },
      { type: 'h', text: 'installPlugin / registryMap / registryNames' },
      { type: 'table', head: ['函数', '签名', '行为'], rows: [
        ['`installPlugin`', '`(plugin: Plugin) => () => void`', '校验后调用 `plugin.install({ registries: registryMap() })`，把返回值（或空函数）包成 dispose；再次调用 dispose 不会抛错'],
        ['`registryMap`', '`() => RegistryMap`', '返回 10 套全局单例的统一视图（每次调用返回新对象，内部是同一批单例）'],
        ['`registryNames`', '`() => string[]`', '`Object.keys(registryMap())`，固定 10 项'],
        ['`createPlugin`', '`(plugin: Plugin) => Plugin`', '恒等函数，让编辑器给出完整字段提示与类型检查']
      ] },
      { type: 'h', text: 'Registry&lt;T&gt; 基类' },
      { type: 'p', text: '所有注册表继承 `Registry<T extends RegistryItem>`，`RegistryItem` 的最小契约是 `{ name, label?, description?, builtin? }`。' },
      { type: 'table', head: ['成员', '签名', '说明'], rows: [
        ['`define`', '`protected define(item: T): this`', '写入或覆盖一条定义；空名称抛 `Registry item requires a non-empty name`'],
        ['`isProtected`', '`protected isProtected(item): boolean`', '默认判断 `item.builtin === true`，子类可重写（如图标库按 `source === \'builtin\'` 判定）'],
        ['`get` / `has`', '`(name?: string) => T | undefined / boolean`', '按名称查询；部分子类改写默认值语义（如 `iconSources.get()` 落到默认源）'],
        ['`list` / `names` / `size`', '—', '列出全部条目 / 名称 / 数量'],
        ['`unregister`', '`(name: string) => boolean`', '内置项或不存在的名字返回 `false`'],
        ['`clearCustom`', '`() => string[]`', '清空所有非内置条目并返回被移除的名称，适合批量卸载'],
        ['`toMap`', '`() => Map<string, T>`', '导出当前快照副本，便于插件列出可用能力']
      ] },
      { type: 'note', warn: true, text: '**TypeScript 提示**：`RegistryLike<T>` 只暴露读与注销。若在 `.ts` 插件里写 `registries.themes.register(...)` 会报类型错误——请 `import { themes } from \'go-diagram\'` 后写 `themes.register(...)`，或对具体注册表做类型断言。JS 插件不受影响。' }
    ]
  },
  {
    id: 'registries', group: 'API 参考', title: '注册表速查',
    lead: '10 套注册表的条目类型、写入入口、内置数量与默认回退行为。',
    blocks: [
      { type: 'table', head: ['注册表', '条目类型', '写入入口', '内置', '默认 / 回退'], rows: [
        ['`animations`', '`AnimationDef`', '`animations.register(AnimationOptions)`', '21', '`get(\'none\')` 返回 `undefined`；`getStyleSheet()` 汇总 CSS'],
        ['`icons`', '`IconDef`', '`icons.register(IconOptions)` / `registerMany()` / `registerSymbol()`', '内置自绘 + 本地 Iconify 集', '`source === \'builtin\'` 的条目受保护'],
        ['`layouts`', '`LayoutDefinition`', '`layouts.register(LayoutInput)` / `registerAs(name, fn)`', '6', '`arrange(name)` 未注册时抛可用列表'],
        ['`lineStyles`', '`LineStyleDef`', '`lineStyles.register(LineStyleOptions)`', '11', '`resolve(name)` 回退 `solid`'],
        ['`iconSources`', '`IconProvider`', '`iconSources.register(provider)` / `registerIconfont(config)`', '1（iconify）', '`get()/has()` 落到默认源；`load()` 未注册源抛错'],
        ['`nodePresets`', '`NodePreset`', '`nodePresets.register(preset)`', '0', '`create()` 未注册抛错；示例库注册 7 种'],
        ['`themes`', '`Theme`', '`themes.register(ThemeOptions)`', '4', '`active` 回退 `list()[0]`；`setActive` 未注册抛错'],
        ['`routers`', '`RouterDef`', '`routers.register(def)` / `registerAs(name, route)`', '4', '`resolve(name)` 回退 `straight`；`setDefault` 未注册抛错'],
        ['`renderers`', '`RendererDef`', '`renderers.register(def)`', '1（default）', '`use(name)` 未注册抛错；未提供的渲染函数回退内置'],
        ['`tools`', '`Tool`', '`tools.register(tool)`', '0', '`setActive()` 未注册抛错；`active` 可为 `undefined`']
      ] },
      { type: 'h', text: '条目字段要点' },
      { type: 'list', items: [
        '`AnimationDef`：`name / label / description / target / duration / css / flowDash? / color? / builtin?`，CSS 需自带 `@keyframes` 与 `.go-anim-<name>` 规则。',
        '`LineStyleDef`：`strokes: LineStroke[]`，每条描边支持 `dasharray / offset / widthScale / linecap`，`offset` 沿连线法向偏移生成双线。',
        '`LayoutDefinition.arrange`：`(data, options?) => Map<string, Point>`，注册时 `arrange` 可传函数或实现 `arrange` 的 `Layout` 对象。',
        '`RouterDef.route`：`(input: RouteInput) => RouteResult`，结果 `kind` 为 `line | polyline | cubic`，`points` 为路径点序列。',
        '`RendererDef`：`node? / nodeDefs? / link? / group?` 四个可选渲染函数，未提供的自动回退内置实现。',
        '`Tool`：`onDown? / onMove? / onUp? / onKey?`，回调返回 `true` 表示接管该事件；`cursor` 可指定光标。'
      ] },
      { type: 'h', text: '内置项保护规则' },
      { type: 'code', lang: 'ts', code: `animations.unregister('flow')      // false（builtin: true）
lineStyles.unregister('solid')     // false
themes.unregister('light')         // false
routers.unregister('straight')     // false
renderers.unregister('default')    // false
layouts.unregister('grid')         // false

// 但同名注册允许覆盖默认行为
layouts.register({ name: 'grid', label: '业务网格', arrange: myGrid })
// 注意：覆盖后该名字仍不可被 unregister()` },
      { type: 'note', text: '同名覆盖是「有意留的后门」，用于业务替换内置实现；如果只想临时替换，请改用新名字并在卸载时把原定义写回。' }
    ]
  },
  {
    id: 'authoring', group: '插件实战', title: '编写一个完整插件',
    lead: '一个插件同时扩展主题、动画、线型、布局、路由、图标、节点模板与交互工具，并保证可完整卸载。',
    blocks: [
      { type: 'code', lang: 'ts', code: `import {
  createPlugin, installPlugin, themes, animations, lineStyles,
  layouts, routers, icons, nodePresets, tools
} from 'go-diagram'

const OWN = ['aurora-theme', 'aurora-pulse', 'aurora-dash', 'aurora-flow', 'aurora:logo', 'aurora:card']

export const auroraPack = createPlugin({
  name: 'aurora-pack',
  version: '1.2.0',
  description: '极光主题 + 脉动动画 + 自定义线型/布局/路由/图标/模板/工具',
  install({ registries }) {
    // 1) 主题：复制内置主题再改 token，避免漏字段
    themes.register({ ...themes.active, name: 'aurora-theme', label: '极光',
      builtin: false, canvas: { ...themes.active.canvas, background: '#0b1220' } })

    // 2) 动画：CSS 自带 @keyframes 与 .go-anim-aurora-pulse 类
    animations.register({ name: 'aurora-pulse', label: '脉动', target: 'node', duration: 1.6,
      css: '@keyframes gd-aurora { 0%,100% { opacity:1 } 50% { opacity:.55 } } .go-anim-aurora-pulse { animation: gd-aurora 1.6s ease-in-out infinite }' })

    // 3) 线型：双虚线由两条带 offset 的描边叠加
    lineStyles.register({ name: 'aurora-dash', label: '极光双虚线',
      strokes: [{ dasharray: '8 4', offset: -2 }, { dasharray: '8 4', offset: 2 }] })

    // 4) 布局：返回 id -> 坐标
    layouts.registerAs('aurora-flow', (data, options) =>
      new Map(data.nodes.map((n, i) => [n.id, { x: 80 + (i % 4) * 220, y: 80 + Math.floor(i / 4) * 140 }])))

    // 5) 路由：沿路径点序列生成折线
    routers.registerAs('aurora-ortho', input => ({
      kind: 'polyline',
      points: [input.start, { x: input.end.x, y: input.start.y }, input.end]
    }))

    // 6) 图标：body 形态直接吃第三方 SVG 片段
    icons.register({ name: 'aurora:logo', label: '极光', body: '<path d="M2 12h20L12 2z" fill="currentColor"/>', source: 'custom' })

    // 7) 节点模板：引用刚注册的图标
    nodePresets.register({ name: 'aurora:card', label: '极光卡片', source: 'aurora-pack', icon: 'aurora:logo',
      make: (id, x, y) => ({ id, x, y, text: id, shape: 'rounded', icon: { name: 'aurora:logo' } }) })

    // 8) 交互工具：接管点击画布
    tools.register({ name: 'aurora-marker', label: '标记工具', cursor: 'crosshair',
      onDown: ({ point, drag }) => { console.log('mark at', point); return true } })

    // 9) 精确卸载：只移除自己注册的名字
    return () => {
      for (const name of OWN) {
        registries.themes.unregister(name)
        registries.animations.unregister(name)
        registries.lineStyles.unregister(name)
        registries.layouts.unregister(name)
        registries.routers.unregister(name)
        registries.icons.unregister(name)
        registries.nodePresets.unregister(name)
        registries.tools.unregister(name)
      }
    }
  }
})

const uninstall = installPlugin(auroraPack)
// ... 使用 diagram.setTheme('aurora-theme') / layout('aurora-flow') / setRoute('aurora-ortho') ...
uninstall()` },
      { type: 'h', text: '生命周期' },
      { type: 'list', items: [
        '**加载**：插件模块被 `import()`，此时不应产生副作用（注册动作放进 `install`）。',
        '**安装**：`installPlugin()` 校验 `install` 是函数 → `registryMap()` 组装 10 套单例 → 调用 `install(context)` → 保存返回的 dispose。',
        '**运行**：`Diagram` 与渲染器按名称解析定义；定义是全局的，所有 `Diagram` 实例共享。',
        '**卸载**：调用 dispose（被 try/catch 包裹），逐个 `unregister()`；若当前正在使用插件注册的主题/渲染器/工具，需先切回内置名字再卸载。',
        '**重复安装**：再次 `installPlugin()` 会用同名 `define()` 覆盖前一次定义，但前一个 dispose 仍然有效；建议应用侧维护 `Map<name, uninstall>` 去重。'
      ] },
      { type: 'h', text: '命名与错误处理' },
      { type: 'list', items: [
        '用带前缀的名字（`aurora:*` / `mdi:github` 风格）避免与内置或其它插件冲突。',
        '卸载清单与注册清单保持同源（如上面 `OWN` 数组），避免漏掉导致「幽灵定义」。',
        '插件内不要 `clearCustom()`——那会清掉别的插件的条目；只 `unregister` 自己的名字。',
        '`install()` 抛错会冒泡到调用方；插件示例会捕获并写进事件日志。'
      ] }
    ]
  },
  {
    id: 'cookbook', group: '插件实战', title: '常见配方',
    lead: '按能力拆开的最小可用片段，均可直接放进 `install()`。',
    blocks: [
      { type: 'h', text: '注册主题' },
      { type: 'code', lang: 'ts', code: `themes.register({ ...themes.active, name: 'solar', label: '日光', builtin: false,
  canvas: { ...themes.active.canvas, background: '#fff8e1' },
  node: { ...themes.active.node, fill: '#fff3c4', stroke: '#b45309' } })
diagram.setTheme('solar')` },
      { type: 'h', text: '注册带数据流动画的连线效果' },
      { type: 'code', lang: 'ts', code: `animations.register({ name: 'dash-flow', label: '虚线流动', target: 'link', duration: 1.2,
  css: '@keyframes gd-dash { to { stroke-dashoffset: -24 } } .go-anim-dash-flow { animation: gd-dash 1.2s linear infinite }',
  flowDash: '6 6', color: '#38bdf8' })
// 连线数据：{ animation: 'dash-flow' }` },
      { type: 'h', text: '注册双实线 / 双虚线线型' },
      { type: 'code', lang: 'ts', code: `lineStyles.register({ name: 'double', label: '双实线', strokes: [{ offset: -2 }, { offset: 2 }] })
lineStyles.register({ name: 'double-dash', label: '双虚线',
  strokes: [{ dasharray: '8 4', offset: -2 }, { dasharray: '8 4', offset: 2 }] })` },
      { type: 'h', text: '注册自定义布局与同心圆选项' },
      { type: 'code', lang: 'ts', code: `layouts.registerAs('waterfall', (data, options) => {
  const gap = options?.spacing ?? 40
  let y = 60
  const out = new Map()
  for (const [i, n] of data.nodes.entries()) {
    out.set(n.id, { x: 60 + (i % 3) * 220, y })
    if (i % 3 === 2) y += (n.height ?? 60) + gap
  }
  return out
})
diagram.layout('waterfall')` },
      { type: 'h', text: '注册正交 / 贝塞尔路由' },
      { type: 'code', lang: 'ts', code: `routers.registerAs('hv', input => ({ kind: 'polyline',
  points: [input.start, { x: input.end.x, y: input.start.y }, input.end] }))
routers.registerAs('s-curve', input => ({ kind: 'cubic',
  points: [input.start,
    { x: input.start.x + 60, y: input.start.y },
    { x: input.end.x - 60, y: input.end.y }, input.end] }))
diagram.setRoute('hv')` },
      { type: 'h', text: '注册第三方图标源（iconfont）' },
      { type: 'code', lang: 'ts', code: `iconSources.registerIconfont({
  name: 'my-iconfont', prefix: 'if:', symbolPrefix: 'icon-',
  symbols: { home: '<path d="M2 12L12 2l10 10h-3v9H5v-9z"/>' }
})
await iconSources.load(['if:home'], 'my-iconfont')` },
      { type: 'h', text: '注册节点模板' },
      { type: 'code', lang: 'ts', code: `nodePresets.register({ name: 'svc', label: '服务节点', icon: 'mdi:cog',
  make: (id, x, y) => ({ id, x, y, text: id, shape: 'rounded', width: 160, height: 70,
    icon: { name: 'mdi:cog', size: 20 } }) })
const node = nodePresets.create('svc', 'svc-1', 100, 100)` },
      { type: 'h', text: '替换组合渲染器' },
      { type: 'code', lang: 'ts', code: `renderers.register({ name: 'compact-group', label: '紧凑组合',
  // 只覆盖 group，node / link / nodeDefs 自动回退内置实现
  group: (root, group, bounds) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    el.setAttribute('x', String(bounds.x)); el.setAttribute('y', String(bounds.y))
    el.setAttribute('width', String(bounds.width)); el.setAttribute('height', String(bounds.height))
    el.setAttribute('fill', 'none'); el.setAttribute('stroke', '#f59e0b')
    el.setAttribute('stroke-dasharray', '2 6')
    root.appendChild(el)
  } })
diagram.useRenderer('compact-group')
// 卸载前先 diagram.useRenderer('default')` },
      { type: 'h', text: '注册交互工具' },
      { type: 'code', lang: 'ts', code: `tools.register({ name: 'lasso', label: '套索', cursor: 'crosshair',
  onDown: ({ point, drag }) => { console.log('start', point); return true },
  onMove: ({ point, drag }) => { /* 自定义工具即使没有 drag 状态也会收到 onMove */ return true },
  onUp: () => true })
diagram.setTool('lasso')     // diagram.setTool() 回到默认交互` }
    ]
  },
  {
    id: 'best-practices', group: '插件实战', title: '最佳实践与迁移',
    lead: '从直接调用 register 迁移到插件化，以及卸载、类型、示例库集成的注意事项。',
    blocks: [
      { type: 'h', text: '卸载检查清单' },
      { type: 'list', items: [
        '卸载前把正在使用的名字切回内置：`diagram.useRenderer(\'default\')`、`diagram.setTool()`、`diagram.setTheme(\'light\')`、`routers.setDefault(\'straight\')`。',
        '逐个 `unregister()` 自己注册的名字，或用一个数组驱动；不要用 `clearCustom()`。',
        '若插件 `install()` 里注册了 `iconSources` 提供者或 `icons.registerMany()` 批量图标，卸载时同样要逐个移除。',
        '调用 `installPlugin()` 返回的 dispose 是幂等安全的（内部 try/catch），但重复调用无额外效果。'
      ] },
      { type: 'h', text: '从散装 register 迁移' },
      { type: 'code', lang: 'ts', code: `// 之前：模块加载即产生全局副作用
animations.register({ name: 'pulse', ... })
themes.register({ ... })

// 之后：把注册动作搬进 install，返回卸载函数
export default createPlugin({
  name: 'my-pack',
  install({ registries }) {
    animations.register({ name: 'pulse', ... })
    themes.register({ ... })
    return () => {
      registries.animations.unregister('pulse')
      registries.themes.unregister('my-theme')
    }
  }
})` },
      { type: 'h', text: '类型说明' },
      { type: 'p', text: '`RegistryMap` 的值是 `RegistryLike<any>`，这是**插件视角的统一契约**，不是各注册表的完整类型。需要 `register()`、`resolve()`、`setActive()`、`use()` 等专有方法时，请从包入口导入具体单例（如 `import { themes, routers } from \'go-diagram\'`）；`src/index.ts` 导出了全部注册表、条目类型与工具函数。' },
      { type: 'h', text: '与示例库集成' },
      { type: 'list', items: [
        '`demo/kit.js` 的 `createDemoPage()` 返回 `api`，可把 `api.diagram` 传给插件的 `demo.apply()` 做效果演示。',
        '`demo/pages/*.js` 已展示按名称加载布局 / 线型 / 动画 / 图标 / 主题 / 路由；把注册动作替换为 `installPlugin()` 即可得到「插件化」版本。',
        '`docs/plugins/*.js` 每个模块同时导出默认 `plugin` 与 `demo`（`apply` / `revert`），插件示例据此演示安装与卸载。'
      ] },
      { type: 'h', text: '常见问题' },
      { type: 'table', head: ['现象', '原因与处理'], rows: [
        ['`Invalid plugin: install() is required`', '传入对象缺少 `install` 函数，或 `import()` 拿到的是命名空间对象而非默认导出；用 `mod.default`'],
        ['`Unknown layout: "xxx"` / `Unknown theme: "xxx"`', '插件未安装或已卸载，名字拼写不一致；检查 `registries.layouts.names()`'],
        ['卸载后画布仍显示插件效果', '`Diagram` 只按名字解析，已应用的主题 / 渲染器 / 路由需显式切回内置名字再 `render()`'],
        ['`unregister()` 返回 `false`', '名字不存在或带 `builtin: true`；同名覆盖后仍是内置项，改名注册更稳'],
        ['TypeScript 报 `register` 不存在', '`PluginContext.registries` 是 `RegistryLike`；导入具体单例或断言类型']
      ] }
    ]
  },
  {
    id: 'playground', group: '插件示例', title: '插件示例', external: 'playground.html',
    lead: '动态安装 / 卸载 4 个示例插件，实时查看 10 套注册表数量与画布效果。'
  }
]

/** 供搜索使用的纯文本。 */
export function sectionText(section) {
  const parts = [section.title, section.lead]
  for (const block of section.blocks ?? []) {
    if (block.text) parts.push(block.text)
    if (block.code) parts.push(block.code)
    if (block.type === 'examples' && block.items) {
      parts.push(block.items.map(item => [item.tag, item.title, item.desc, item.apis, item.code].join(' ')).join(' '))
    } else if (block.items) parts.push(block.items.join(' '))
    if (block.rows) parts.push(block.rows.map(row => row.join(' ')).join(' '))
    if (block.head) parts.push(block.head.join(' '))
    if (block.html) parts.push(block.html.replace(/<[^>]+>/g, ' '))
  }
  return parts.join('\n').replace(/[`*]/g, '')
}
