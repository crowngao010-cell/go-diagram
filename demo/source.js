// 示例库源码查看器：按页面列出相关源码文件，通过 Vite ?raw 读取原文，带行号 / 高亮 / 复制 / 新窗口打开
// 源码分两种语言：JavaScript（demo/ 与 docs/ 脚本、示例插件）与 TypeScript（src/ 核心模块、tests/ 用例）
// 其余 CSS / HTML / JSON / Markdown 归为「样式与资源」，仅在「全部」视图里出现
// 文件项：{ path: 站点根相对路径, label: 分类标签, note?: 说明, lang: javascript | typescript | asset }

const COMMON = [
  { path: 'demo/kit.js', label: '通用框架', note: '导航、基础功能、视图工具栏（含网格开关）、Overview、主题、右键菜单' },
  { path: 'demo/data.js', label: '演示数据', note: '共享演示数据与图标初始化' },
  { path: 'src/view/grid.ts', label: '画布网格', note: '背景网格配置、缩放 LOD 与 CSS 背景层绘制' },
  { path: 'demo/demo.css', label: '样式', note: '示例库共享样式与深浅主题变量' }
]

/** 两种源码语言 + 一类静态资源；short 用于文件列表角标。 */
export const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', short: 'JS', note: '示例库 / 文档站脚本、示例插件、工程脚本' },
  { id: 'typescript', label: 'TypeScript', short: 'TS', note: 'src 核心模块与 tests 用例' },
  { id: 'asset', label: '样式与资源', short: '··', note: 'CSS / HTML / JSON / Markdown 静态文件' }
]

const EXT_LANG = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript'
}

/** 由扩展名判定语言；未识别的扩展名归为 asset。 */
export function langOf(path) {
  const ext = String(path).split('.').pop().toLowerCase()
  return EXT_LANG[ext] ?? 'asset'
}

export function langMeta(id) {
  return LANGUAGES.find(lang => lang.id === id) ?? LANGUAGES[LANGUAGES.length - 1]
}

const withLang = file => ({ ...file, lang: langOf(file.path) })

/** 各页面专属源码（页面脚本 + 与之相关的运行时模块 / 测试脚本）。 */
export const PAGE_SOURCES = {
  hub: [
    { path: 'demo/source.js', label: '源码查看器', note: '按页列出源码、Vite ?raw 读取、行号与语法高亮' },
    { path: 'demo/home.js', label: '首页交互', note: '示例预览和搜索' },
    { path: 'demo/home.css', label: '首页样式', note: '响应式布局和配色' },
    { path: 'src/index.ts', label: '库入口', note: 'TypeScript API 与类型统一出口（TS 一侧的代表文件）' },
    { path: 'demo/presets.js', label: '预置节点库', note: '7 种可拖放预置节点模板' },
    { path: 'scripts/smoke-pages.mjs', label: '冒烟检查', note: 'Chrome CDP 逐页端到端校验' },
    { path: 'README.md', label: '项目文档', note: '能力列表、路线图与使用说明' }
  ],
  docs: [
    { path: 'src/core/registries.ts', label: '插件机制', note: 'registryMap / installPlugin / createPlugin / PluginContext' },
    { path: 'src/core/Registry.ts', label: '注册表基类', note: 'Registry<T> 统一契约、内置项保护与 clearCustom' },
    { path: 'docs/content.js', label: '文档内容源', note: '7 章文档数据、搜索文本抽取' },
    { path: 'docs/app.js', label: '文档站逻辑', note: 'hash 路由、搜索、代码高亮、主题' },
    { path: 'docs/playground.js', label: '插件示例逻辑', note: '动态安装 / 卸载示例插件与注册表统计' },
    { path: 'docs/plugins/neon-theme.js', label: '示例插件 · 主题', note: '注册主题与发光流动动画' },
    { path: 'docs/plugins/shape-pack.js', label: '示例插件 · 形状', note: '注册图标、节点模板与线型' },
    { path: 'docs/plugins/layout-pack.js', label: '示例插件 · 布局', note: '注册自定义布局与折线路由' },
    { path: 'docs/plugins/tool-pack.js', label: '示例插件 · 工具', note: '注册交互工具与组合渲染器' },
    { path: 'docs/docs.css', label: '文档站样式', note: '排版、代码块、侧栏与插件示例样式' },
    { path: 'docs/README.md', label: 'docs 说明', note: '文档站结构与扩展方式' },
    { path: 'tests/docsPlugins.test.ts', label: '插件测试', note: '示例插件安装 / 卸载与注册表效果断言' }
  ],
  playground: [
    { path: 'docs/playground.js', label: '插件示例逻辑', note: '动态安装 / 卸载示例插件与注册表统计' },
    { path: 'docs/plugins/neon-theme.js', label: '示例插件 · 主题', note: '注册主题与发光流动动画' },
    { path: 'docs/plugins/shape-pack.js', label: '示例插件 · 形状', note: '注册图标、节点模板与线型' },
    { path: 'docs/plugins/layout-pack.js', label: '示例插件 · 布局', note: '注册自定义布局与折线路由' },
    { path: 'docs/plugins/tool-pack.js', label: '示例插件 · 工具', note: '注册交互工具与组合渲染器' },
    { path: 'src/core/registries.ts', label: '插件机制', note: 'registryMap / installPlugin / createPlugin' },
    { path: 'src/view/registry.ts', label: '渲染器与工具注册表', note: 'RendererDef / Tool / ToolContext' }
  ],
  layouts: [
    { path: 'demo/pages/layouts.js', label: '页面逻辑', note: '布局切换、自定义布局、同心圆分环选项与测试案例' },
    { path: 'src/layout/spiral.ts', label: '螺旋布局', note: '按节点尺寸和组合外框避让' },
    { path: 'src/layout/concentric.ts', label: '同心圆布局', note: 'depth / degree / group / even 四种分环策略' },
    { path: 'src/layout/registry.ts', label: '布局注册表', note: '6 种内置布局与自定义布局注册' },
    { path: 'src/layout/simple.ts', label: '基础布局', note: 'Grid / Circular / Tree' },
    { path: 'src/layout/Layout.ts', label: '布局导出', note: '布局模块统一出口' }
  ],
  production: [
    { path: 'demo/pages/production.js', label: '生产场景', note: '监控与编排' },
    { path: 'src/core.ts', label: '模型入口', note: '无 DOM 模型' },
    { path: 'src/core/persistence.ts', label: '预检', note: '迁移前校验' },
    { path: 'src/core/Diagram.ts', label: '字段提交', note: '变更订阅与冲突' },
    { path: 'src/model/container.ts', label: '容器缓存', note: '排版复用' },
    { path: 'tests/maturity.test.ts', label: '回归测试', note: 'v2.0' }
  ],
  containers: [
    { path: 'demo/pages/containers.js', label: '容器演示', note: '排版与交互' },
    { path: 'src/model/container.ts', label: '容器布局', note: '测量与排列' },
    { path: 'src/model/group.ts', label: '组合', note: '成员与边界' },
    { path: 'src/model/visible.ts', label: '可见图', note: '折叠与映射' },
    { path: 'src/core/DiagramViewModel.ts', label: '视图模型', note: '成员约束' },
    { path: 'tests/containers.test.ts', label: '测试', note: '布局回归' }
  ],
  routing: [
    { path: 'demo/pages/routing.js', label: '路由演示', note: 'v1.8 · demo/pages/routing.js' },
    { path: 'src/route/smart.ts', label: '智能路由', note: 'v1.8 · src/route/smart.ts' },
    { path: 'src/model/connections.ts', label: '端口匹配', note: 'v1.8 · src/model/connections.ts' },
    { path: 'src/model/ports.ts', label: '连接校验', note: 'v1.8 · src/model/ports.ts' },
    { path: 'src/view/linkRenderer.ts', label: '连线渲染', note: 'v1.8 · src/view/linkRenderer.ts' },
    { path: 'src/core/editing.ts', label: '折点编辑', note: 'v1.8 · src/core/editing.ts' },
  ],
  editing: [
    { path: 'demo/pages/editing.js', label: '排版示例', note: 'v1.7 · demo/pages/editing.js' },
    { path: 'src/editing/commands.ts', label: '排版命令', note: 'v1.7 · src/editing/commands.ts' },
    { path: 'src/editing/snap.ts', label: '吸附计算', note: 'v1.7 · src/editing/snap.ts' },
    { path: 'src/core/interactions.ts', label: '拖动交互', note: 'v1.7 · src/core/interactions.ts' },
    { path: 'src/core/alignment.ts', label: '对齐规则', note: 'v1.7 · src/core/alignment.ts' },
    { path: 'tests/bench-snap.ts', label: '吸附基准', note: 'v1.7 · tests/bench-snap.ts' },
  ],
  scale: [
    { path: 'demo/pages/scale.js', label: '万节点与测量', note: 'v1.6 · demo/pages/scale.js' },
    { path: 'src/view/spatial.ts', label: '空间索引', note: 'v1.6 · src/view/spatial.ts' },
    { path: 'src/view/scene.ts', label: '几何缓存', note: 'v1.6 · src/view/scene.ts' },
    { path: 'src/view/components.ts', label: '组件测量', note: 'v1.6 · src/view/components.ts' },
    { path: 'src/view/DiagramRenderer.ts', label: '视口裁剪', note: 'v1.6 · src/view/DiagramRenderer.ts' },
    { path: 'tests/bench-pan.ts', label: '平移基准', note: 'v1.6 · tests/bench-pan.ts' },
  ],
  components: [
    { path: 'demo/pages/components.js', label: '混合组件', note: 'v1.5 · demo/pages/components.js' },
    { path: 'src/view/components.ts', label: '组件生命周期', note: 'v1.5 · src/view/components.ts' },
    { path: 'src/adapters/components.ts', label: '框架桥接', note: 'v1.5 · src/adapters/components.ts' },
    { path: 'src/adapters/framework.ts', label: '宿主适配', note: 'v1.5 · src/adapters/framework.ts' },
    { path: 'src/view/DiagramRenderer.ts', label: '渲染帧', note: 'v1.5 · src/view/DiagramRenderer.ts' },
  ],
  business: [
    { path: 'demo/pages/business.js', label: '监控拓扑', note: 'v1.4 · demo/pages/business.js' },
    { path: 'demo/pages/hosts.js', label: '框架回传', note: 'v1.4 · demo/pages/hosts.js' },
    { path: 'src/runtime/views.ts', label: '声明式视图', note: 'v1.4 · src/runtime/views.ts' },
    { path: 'src/runtime/changes.ts', label: '字段变更', note: 'v1.4 · src/runtime/changes.ts' },
    { path: 'src/runtime/inspector.ts', label: '属性草稿', note: 'v1.4 · src/runtime/inspector.ts' },
    { path: 'src/adapters/framework.ts', label: '宿主适配', note: 'v1.4 · src/adapters/framework.ts' },
    { path: 'src/core/history.ts', label: '历史回放', note: 'v1.4 · src/core/history.ts' },
  ],
  runtime: [
    { path: 'demo/pages/runtime.js', label: '运行时演示', note: 'v1.3 · demo/pages/runtime.js' },
    { path: 'src/reactivity/index.ts', label: '响应式', note: 'v1.3 · src/reactivity/index.ts' },
    { path: 'src/runtime/api.ts', label: '组合函数', note: 'v1.3 · src/runtime/api.ts' },
    { path: 'src/runtime/context.ts', label: '实例上下文', note: 'v1.3 · src/runtime/context.ts' },
    { path: 'src/runtime/store.ts', label: '图数据', note: 'v1.3 · src/runtime/store.ts' },
  ],
  editor: [
    { path: 'demo/pages/editor.js', label: '编辑示例', note: '端口与快捷键' },
    { path: 'src/core/editing.ts', label: '手势', note: '节点变换与重连' },
    { path: 'src/model/ports.ts', label: '端口', note: '坐标和连接规则' },
    { path: 'src/view/bridges.ts', label: '跨线桥', note: '线段相交与弧线' }
  ],
  nodes: [
    { path: 'demo/pages/nodes.js', label: '页面逻辑', note: '形状画廊、复杂内容、图标源与增删动画' },
    { path: 'src/view/nodeRenderer.ts', label: '节点渲染器', note: '形状、裁剪、文本换行、选中 halo、锚点与 ARIA' },
    { path: 'src/view/contentRenderer.ts', label: '内容渲染器', note: '文本 / 图标 / 进度条 / 徽章 / 按钮等复杂内容项' },
    { path: 'src/view/textLayout.ts', label: '文本排版', note: 'wrapText / ellipsize / resolveWrapMode' },
    { path: 'src/model/node.ts', label: '节点模型', note: 'NodeData 全部字段定义' },
    { path: 'src/icon/Icon.ts', label: '图标库', note: '内置图标与第三方图标源' }
  ],
  links: [
    { path: 'demo/pages/links.js', label: '页面逻辑', note: '线型 / 路由 / 动画 / 标签 / 箭头切换' },
    { path: 'src/view/linkRenderer.ts', label: '连线渲染器', note: '线型描边、流动效果、箭头层级、标签避让' },
    { path: 'src/route/Route.ts', label: '路由工具', note: 'routeToPath / routePointAt / offsetRoute' },
    { path: 'src/route/builtins.ts', label: '路由实现', note: 'straight / orthogonal / bezier / avoid' },
    { path: 'src/lineStyle/LineStyleLibrary.ts', label: '线型注册表', note: '11 种内置线型' },
    { path: 'src/animation/AnimationLibrary.ts', label: '动画注册表', note: '21 种内置动画与流动效果' }
  ],
  groups: [
    { path: 'demo/pages/groups.js', label: '页面逻辑', note: '展开 / 收起全部、组合 chips、嵌套组合、组内布局' },
    { path: 'src/model/group.ts', label: '组合几何', note: '边界计算、嵌套链、成员约束、折叠折叠链' },
    { path: 'src/model/visible.ts', label: '可见图计算', note: '折叠后成员与连线重映射' },
    { path: 'src/view/groupRenderer.ts', label: '组合渲染器', note: '虚线外框、拖动把手与折叠标题' }
  ],
  dnd: [
    { path: 'demo/pages/dnd.js', label: '页面逻辑', note: '拖放编排流程与连线配置' },
    { path: 'demo/presets.js', label: '预置节点库', note: '7 种可拖放预置节点模板' },
    { path: 'src/core/Diagram.ts', label: 'Diagram 门面', note: 'clientToWorld / addNodeAnimated / addLink / 视图 API' },
    { path: 'src/core/interactions.ts', label: '交互状态机', note: 'PointerEvent、拖拽、框选、键盘与自定义工具' }
  ],
  data: [
    { path: 'demo/pages/data.js', label: '页面逻辑', note: '远程加载、快照保存 / 恢复、多格式导出' },
    { path: 'src/core/persistence.ts', label: '持久化', note: '快照 / 载荷解析与归一化' },
    { path: 'src/core/schema.ts', label: 'schema 校验', note: 'DiagramData 校验与旧版本迁移' },
    { path: 'src/core/exporter.ts', label: '导出器', note: 'SVG / PNG / PDF 与下载' },
    { path: 'public/data/testcase-flow.json', label: '模拟数据', note: '远程加载用的测试用例 JSON' }
  ],
  bench: [
    { path: 'demo/pages/bench.js', label: '页面逻辑', note: '基准切换、批量计时与交互自检' },
    { path: 'tests/bench.ts', label: '性能基准', note: '10 项耗时阈值与 500 节点交互手势自检' },
    { path: 'scripts/gen-test-data.mjs', label: '数据生成器', note: '确定性生成 100/500/1000/5000 节点数据' },
    { path: 'src/view/DiagramRenderer.ts', label: '增量渲染器', note: 'DOM diff 复用、视口裁剪与 RenderStats' },
    { path: 'src/core/history.ts', label: '增量历史', note: '实体级补丁与手势级 pending 语义' },
    { path: 'src/view/overview.ts', label: 'Overview', note: '鹰眼缩略图与视口定位' }
  ]
}

/** 页面入口 HTML 映射；未列出的按 pages/<id>.html 推导。 */
const HTML_ENTRY = { hub: 'index.html', docs: 'docs/index.html', playground: 'docs/playground.html' }

/** 某个页面的完整文件清单：页面脚本 → 相关源码 → 通用框架 → 页面 HTML 骨架；lang='all' 可按语言过滤。 */
export function sourceFiles(page, lang = 'all') {
  const files = [
    ...(PAGE_SOURCES[page] ?? []),
    ...COMMON,
    { path: HTML_ENTRY[page] ?? `pages/${page}.html`, label: '页面 HTML', note: '页面入口骨架（引入样式与页面脚本）' }
  ].map(withLang)
  return lang === 'all' ? files : files.filter(file => file.lang === lang)
}

/** 页面源码的两类语言数量统计，用于头部与筛选按钮。 */
export function sourceStats(page) {
  const stats = { all: 0, javascript: 0, typescript: 0, asset: 0 }
  for (const file of sourceFiles(page)) { stats.all++; stats[file.lang]++ }
  return stats
}

/** 按语言分组的清单（过滤后为空的组不会出现），供 UI 与测试共用。 */
export function sourceGroups(page, lang = 'all') {
  const files = sourceFiles(page, lang)
  return LANGUAGES
    .map(meta => ({ ...meta, files: files.filter(file => file.lang === meta.id) }))
    .filter(group => group.files.length > 0)
}

/**
 * 当前组件示例的专属源码：只取 PAGE_SOURCES[page]，
 * 不含通用框架（kit / data / grid / 共享样式）与页面 HTML 骨架。
 * 源码查看器弹窗只展示这一份清单；sourceFiles() 仍保留完整清单供构建产物与测试使用。
 */
export function exampleFiles(page, lang = 'all') {
  const files = (PAGE_SOURCES[page] ?? []).map(withLang)
  return lang === 'all' ? files : files.filter(file => file.lang === lang)
}

/** 当前组件示例的源码语言数量统计。 */
export function exampleStats(page) {
  const stats = { all: 0, javascript: 0, typescript: 0, asset: 0 }
  for (const file of exampleFiles(page)) { stats.all++; stats[file.lang]++ }
  return stats
}

/** 当前组件示例的源码按语言分组（空组不出现）。 */
export function exampleGroups(page, lang = 'all') {
  const files = exampleFiles(page, lang)
  return LANGUAGES
    .map(meta => ({ ...meta, files: files.filter(file => file.lang === meta.id) }))
    .filter(group => group.files.length > 0)
}

const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'of', 'in', 'new',
  'class', 'extends', 'export', 'import', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally',
  'throw', 'typeof', 'instanceof', 'interface', 'type', 'as', 'void', 'null', 'undefined', 'true',
  'false', 'this', 'super', 'switch', 'case', 'break', 'continue', 'delete', 'yield', 'static',
  'get', 'set', 'public', 'private', 'protected', 'readonly', 'enum', 'implements', 'declare',
  'namespace', 'satisfies', 'abstract', 'is', 'keyof', 'infer', 'never', 'unknown', 'any', 'string',
  'number', 'boolean', 'object', 'symbol', 'bigint'
])

/** TypeScript 专属关键字（在 JS 关键字表之外补充），仅当 lang='typescript' 时着色。 */
const TS_KEYWORDS = new Set([
  'override', 'asserts', 'unique', 'out', 'in', 'global', 'using', 'accessor', 'abstract',
  'declare', 'implements', 'namespace', 'enum', 'readonly', 'satisfies', 'infer', 'keyof'
])

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 逐行轻量高亮：用块注释状态保证跨行注释着色，且每行 HTML 自闭合，便于加行号；lang 影响 TS 关键字集合。 */
export function highlightLines(source, lang = 'javascript') {
  const state = { inBlock: false }
  return source.split('\n').map(line => {
    let out = '', i = 0
    const push = (text, cls) => { out += cls ? `<span class="${cls}">${escapeHtml(text)}</span>` : escapeHtml(text) }
    while (i < line.length) {
      if (state.inBlock) {
        const end = line.indexOf('*/', i)
        if (end === -1) { push(line.slice(i), 'tok-comment'); i = line.length }
        else { push(line.slice(i, end + 2), 'tok-comment'); i = end + 2; state.inBlock = false }
        continue
      }
      const rest = line.slice(i)
      let m = /^\/\/[^\n]*|^\/\*/.exec(rest)
      if (m) {
        if (m[0] === '/*') {
          const end = line.indexOf('*/', i + 2)
          if (end === -1) { push(line.slice(i), 'tok-comment'); state.inBlock = true; i = line.length }
          else { push(line.slice(i, end + 2), 'tok-comment'); i = end + 2 }
        } else { push(m[0], 'tok-comment'); i = line.length }
        continue
      }
      m = /^(?:'(?:\\.|[^'\\])*'?|"(?:\\.|[^"\\])*"?|`(?:\\.|[^`\\])*`?)/.exec(rest)
      if (m) { push(m[0], 'tok-string'); i += m[0].length; continue }
      m = /^(?:#[0-9a-fA-F]{3,8}\b|0x[0-9a-fA-F]+\b|\d+(?:\.\d+)?(?:e[+-]?\d+)?)/.exec(rest)
      if (m) { push(m[0], 'tok-number'); i += m[0].length; continue }
      m = /^[A-Za-z_$@][\w$-]*/.exec(rest)
      if (m) {
        const word = m[0]
        let cls = ''
        if (KEYWORDS.has(word) || (lang === 'typescript' && TS_KEYWORDS.has(word))) cls = 'tok-keyword'
        else if (word.startsWith('@')) cls = 'tok-literal'
        else if (/^[A-Z]/.test(word)) cls = 'tok-type'
        else if (line[i + word.length] === '(') cls = 'tok-fn'
        push(word, cls); i += word.length; continue
      }
      push(line[i], ''); i++
    }
    return out
  })
}

/** 读取原文：Vite dev server 的 ?raw 返回 `export default "<json string>"`；HTML/JSON 直接取纯文本。 */
function sourceURL(path) {
  return import.meta.env.PROD ? import.meta.env.BASE_URL + 'sources/' + path + '.txt' : '/' + path
}

async function fetchSource(path) {
  const plain = sourceURL(path)
  if (import.meta.env.PROD || !/\.(js|ts|mjs|css)$/.test(path)) {
    const response = await fetch(plain)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.text()
  }
  const response = await fetch(`${plain}?raw`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const body = await response.text()
  const prefix = 'export default '
  if (body.startsWith(prefix)) {
    // Vite 会在 raw 模块尾部追加 `;` 与 inline sourceMappingURL 注释，需剔除后再解析 JSON 字符串字面量
    let literal = body.slice(prefix.length)
    const mapAt = literal.lastIndexOf('//# sourceMappingURL')
    if (mapAt !== -1) literal = literal.slice(0, mapAt)
    literal = literal.trim().replace(/;\s*$/, '')
    try { return JSON.parse(literal) } catch { /* 降级按原样展示 */ }
  }
  return body
}

/**
 * 安装源码查看器。需在 createDemoPage 生成 DOM 之后调用。
 * 弹窗只展示当前组件示例专属源码（exampleFiles），不含通用框架与页面 HTML 骨架；
 * 按 JavaScript / TypeScript 两类分组，顶部可切换语言；样式与资源仅在「全部」视图出现。
 */
export function installSourceViewer({ page, title }) {
  const files = exampleFiles(page)
  const stats = exampleStats(page)
  const cache = new Map()
  const FILTERS = [
    { id: 'all', label: '全部', count: stats.all },
    { id: 'javascript', label: 'JavaScript', count: stats.javascript },
    { id: 'typescript', label: 'TypeScript', count: stats.typescript }
  ]
  let lang = 'all'
  let activePath = files[0].path

  // 面板样式统一由 demo/source.css 提供；动态补 link 兜底，保证首页 / 演示页 / 文档站一致
  if (!document.querySelector('link[data-source-viewer]')) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = import.meta.env.BASE_URL + 'demo/source.css'
    link.dataset.sourceViewer = '1'
    document.head.appendChild(link)
  }

  const overlay = document.createElement('div')
  overlay.className = 'source-overlay'
  overlay.id = 'sourceOverlay'
  overlay.hidden = true
  overlay.innerHTML = `
    <div class="source-panel" role="dialog" aria-modal="true" aria-label="查看源码">
      <div class="source-head">
        <div class="source-head-title"><strong>查看源码</strong><span class="source-head-sub">${escapeHtml(title)} · 当前示例 ${stats.all} 个文件 · JS ${stats.javascript} / TS ${stats.typescript}</span></div>
        <div class="source-langs" id="sourceLangs" role="group" aria-label="源码语言筛选">
          ${FILTERS.map(item => `<button class="source-lang ${item.id === 'all' ? 'active' : ''}" data-lang="${item.id}" title="只看 ${item.label} 源码">${item.label}<span>${item.count}</span></button>`).join('')}
        </div>
        <div class="source-head-actions">
          <button id="sourceCopy">复制源码</button>
          <button id="sourceOpen">新窗口打开</button>
          <button id="sourceClose" class="source-close" title="关闭（Esc）">✕</button>
        </div>
      </div>
      <div class="source-main">
        <div class="source-files" id="sourceFiles"></div>
        <div class="source-view">
          <div class="source-path" id="sourcePath"></div>
          <pre class="source-code" id="sourceCode"><code></code></pre>
        </div>
      </div>
      <div class="source-foot" id="sourceFoot"></div>
    </div>`
  document.body.appendChild(overlay)

  const el = id => overlay.querySelector(`#${id}`)
  const fileList = el('sourceFiles')
  const codeEl = el('sourceCode').querySelector('code')
  const pathEl = el('sourcePath')
  const footEl = el('sourceFoot')

  const visible = () => lang === 'all' ? files : files.filter(file => file.lang === lang)
  const activeFile = () => visible().find(file => file.path === activePath) ?? visible()[0]

  const markActive = () => fileList.querySelectorAll('.source-file').forEach(button =>
    button.classList.toggle('active', button.dataset.path === activePath))

  /** 按语言分组渲染左侧清单，每个文件带 JS / TS / ·· 角标。 */
  const renderFiles = () => {
    fileList.innerHTML = exampleGroups(page, lang).map(group => `
      <div class="source-group">
        <div class="source-group-title" title="${escapeHtml(group.note)}">
          <span class="source-group-dot lang-${group.id}"></span>${escapeHtml(group.label)}<span class="source-group-count">${group.files.length}</span>
        </div>
        ${group.files.map(file => `
          <button class="source-file" data-path="${escapeHtml(file.path)}" title="${escapeHtml(file.note ?? '')}">
            <span class="source-file-top">
              <span class="source-file-label">${escapeHtml(file.label)}</span>
              <span class="source-file-lang lang-${file.lang}">${langMeta(file.lang).short}</span>
            </span>
            <span class="source-file-path">${escapeHtml(file.path)}</span>
          </button>`).join('')}
      </div>`).join('')
    markActive()
  }

  const render = () => {
    const file = activeFile()
    activePath = file.path
    const meta = langMeta(file.lang)
    pathEl.innerHTML = `<span class="source-lang-badge lang-${file.lang}">${escapeHtml(meta.label)}</span>` +
      `<span class="source-path-text">/${escapeHtml(file.path)}</span><span class="source-line-count" id="sourceLineCount"></span>`
    footEl.textContent = `${file.label} · ${meta.label}${file.note ? ' · ' + file.note : ''}`
    markActive()
    const source = cache.get(file.path)
    if (source === undefined) {
      codeEl.innerHTML = '<div class="src-loading">正在读取源码…</div>'
      return
    }
    const lines = highlightLines(source, file.lang)
    codeEl.innerHTML = lines.map((line, index) =>
      `<div class="src-line"><span class="src-no">${index + 1}</span><span class="src-text">${line || ' '}</span></div>`).join('')
    el('sourceLineCount').textContent = `${lines.length} 行`
    el('sourceCode').scrollTop = 0
    fileList.querySelector('.source-file.active')?.scrollIntoView({ block: 'nearest' })
  }

  const select = async path => {
    activePath = path
    render()
    const file = activeFile()
    if (cache.has(file.path)) return
    try {
      const source = await fetchSource(file.path)
      cache.set(file.path, source)
    } catch (error) {
      cache.set(file.path, `// 读取失败：/${file.path}\n// ${error.message}`)
    }
    if (activePath === path) render()
  }

  /** 切换语言：重建分组清单，若当前文件被过滤掉则自动选中该语言第一个文件。 */
  const setLang = next => {
    if (!FILTERS.some(item => item.id === next)) return
    lang = next
    el('sourceLangs').querySelectorAll('.source-lang').forEach(button =>
      button.classList.toggle('active', button.dataset.lang === lang))
    renderFiles()
    const list = visible()
    if (!list.some(file => file.path === activePath)) activePath = list[0].path
    select(activePath)
  }

  fileList.addEventListener('click', event => {
    const button = event.target.closest('.source-file')
    if (button) select(button.dataset.path)
  })
  el('sourceLangs').addEventListener('click', event => {
    const button = event.target.closest('.source-lang')
    if (button) setLang(button.dataset.lang)
  })

  const open = () => {
    overlay.hidden = false
    select(activePath)
    el('sourceClose').focus()
  }
  const close = () => { overlay.hidden = true }
  const isOpen = () => !overlay.hidden

  document.getElementById('viewSource')?.addEventListener('click', open)
  el('sourceClose').addEventListener('click', close)
  overlay.addEventListener('mousedown', event => { if (event.target === overlay) close() })
  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); return true } catch { /* 无剪贴板权限则降级 */ }
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch { return false }
  }
  el('sourceCopy').addEventListener('click', async () => {
    const file = activeFile()
    const source = cache.get(file.path)
    if (source === undefined) return
    footEl.textContent = (await copyText(source))
      ? `已复制 /${file.path}（${source.split('\n').length} 行 · ${langMeta(file.lang).label}）`
      : '复制失败：浏览器未授权剪贴板，请手动选中代码复制'
  })
  el('sourceOpen').addEventListener('click', () => window.open(sourceURL(activeFile().path), '_blank', 'noopener'))
  document.addEventListener('keydown', event => {
    if (!isOpen()) return
    // 面板打开时吞掉按键，避免画布的 window 级监听（撤销 / 方向键移动 / 删除）误触发
    event.stopPropagation()
    if (event.key === 'Escape') close()
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const list = visible()
      const index = list.findIndex(file => file.path === activePath)
      const next = event.key === 'ArrowDown' ? Math.min(list.length - 1, index + 1) : Math.max(0, index - 1)
      select(list[next].path)
    }
  })

  renderFiles()
  render()

  return {
    open, close, isOpen, files, stats, setLang,
    groups: () => exampleGroups(page, lang),
    get lang() { return lang },
    get activeFile() { return activeFile().path },
    get activeLang() { return activeFile().lang }
  }
}
