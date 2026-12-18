// 演示站源码查看器：按页面列出相关源码文件，通过 Vite ?raw 读取原文，带行号 / 高亮 / 复制 / 新窗口打开
// 文件项：{ path: 站点根相对路径, label: 分类标签, note?: 说明 }

const COMMON = [
  { path: 'demo/kit.js', label: '通用框架', note: '导航、基础功能、视图工具栏、Overview、主题、右键菜单' },
  { path: 'demo/data.js', label: '演示数据', note: '共享演示数据与图标初始化' },
  { path: 'demo/demo.css', label: '样式', note: '演示站共享样式与深浅主题变量' }
]

/** 各页面专属源码（页面脚本 + 与之相关的运行时模块 / 测试脚本）。 */
export const PAGE_SOURCES = {
  hub: [
    { path: 'demo/source.js', label: '源码查看器', note: '按页列出源码、Vite ?raw 读取、行号与语法高亮' },
    { path: 'demo/presets.js', label: '预置节点库', note: '7 种可拖放预置节点模板' },
    { path: 'scripts/smoke-pages.mjs', label: '冒烟检查', note: 'Chrome CDP 逐页端到端校验' },
    { path: 'README.md', label: '项目文档', note: '能力列表、路线图与使用说明' }
  ],
  layouts: [
    { path: 'demo/pages/layouts.js', label: '页面逻辑', note: '布局切换、自定义布局、同心圆分环选项与测试案例' },
    { path: 'src/layout/concentric.ts', label: '同心圆布局', note: 'depth / degree / group / even 四种分环策略' },
    { path: 'src/layout/registry.ts', label: '布局注册表', note: '6 种内置布局与自定义布局注册' },
    { path: 'src/layout/simple.ts', label: '基础布局', note: 'Grid / Circular / Tree' },
    { path: 'src/layout/Layout.ts', label: '布局导出', note: '布局模块统一出口' }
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

/** 某个页面的完整文件清单：页面脚本 → 相关源码 → 通用框架 → 页面 HTML 骨架。 */
export function sourceFiles(page) {
  return [
    ...(PAGE_SOURCES[page] ?? []),
    ...COMMON,
    { path: page === 'hub' ? 'index.html' : `pages/${page}.html`, label: '页面 HTML', note: '页面入口骨架（引入 demo.css 与页面脚本）' }
  ]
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

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 逐行轻量高亮：用块注释状态保证跨行注释着色，且每行 HTML 自闭合，便于加行号。 */
function highlightLines(source) {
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
        if (KEYWORDS.has(word)) cls = 'tok-keyword'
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
async function fetchSource(path) {
  const plain = `/${path}`
  if (!/\.(js|ts|mjs|css)$/.test(path)) {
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
 * 返回 { open, close, isOpen }，并挂到演示页 api 上。
 */
export function installSourceViewer({ page, title }) {
  const files = sourceFiles(page)
  const cache = new Map()
  let active = 0

  const overlay = document.createElement('div')
  overlay.className = 'source-overlay'
  overlay.id = 'sourceOverlay'
  overlay.hidden = true
  overlay.innerHTML = `
    <div class="source-panel" role="dialog" aria-modal="true" aria-label="查看源码">
      <div class="source-head">
        <div class="source-head-title"><strong>查看源码</strong><span class="source-head-sub">${escapeHtml(title)} · ${files.length} 个文件</span></div>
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

  fileList.innerHTML = files.map((file, index) => `
    <button class="source-file ${index === 0 ? 'active' : ''}" data-index="${index}" title="${escapeHtml(file.note ?? '')}">
      <span class="source-file-label">${escapeHtml(file.label)}</span>
      <span class="source-file-path">${escapeHtml(file.path)}</span>
    </button>`).join('')

  const render = () => {
    const file = files[active]
    pathEl.textContent = `/${file.path}`
    footEl.textContent = file.note ? `${file.label} · ${file.note}` : file.label
    fileList.querySelectorAll('.source-file').forEach(button =>
      button.classList.toggle('active', Number(button.dataset.index) === active))
    const source = cache.get(file.path)
    if (source === undefined) {
      codeEl.innerHTML = '<div class="src-loading">正在读取源码…</div>'
      return
    }
    const lines = highlightLines(source)
    codeEl.innerHTML = lines.map((line, index) =>
      `<div class="src-line"><span class="src-no">${index + 1}</span><span class="src-text">${line || ' '}</span></div>`).join('')
    el('sourceCode').scrollTop = 0
    fileList.querySelectorAll('.source-file')[active]?.scrollIntoView({ block: 'nearest' })
  }

  const select = async index => {
    active = index
    render()
    const file = files[active]
    if (cache.has(file.path)) return
    try {
      const source = await fetchSource(file.path)
      cache.set(file.path, source)
    } catch (error) {
      cache.set(file.path, `// 读取失败：/${file.path}\n// ${error.message}`)
    }
    if (active === index) render()
  }

  fileList.addEventListener('click', event => {
    const button = event.target.closest('.source-file')
    if (button) select(Number(button.dataset.index))
  })

  const open = () => {
    overlay.hidden = false
    select(active)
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
    const source = cache.get(files[active].path)
    if (source === undefined) return
    footEl.textContent = (await copyText(source))
      ? `已复制 /${files[active].path}（${source.split('\n').length} 行）`
      : '复制失败：浏览器未授权剪贴板，请手动选中代码复制'
  })
  el('sourceOpen').addEventListener('click', () => window.open(`/${files[active].path}`, '_blank', 'noopener'))
  document.addEventListener('keydown', event => {
    if (!isOpen()) return
    // 面板打开时吞掉按键，避免画布的 window 级监听（撤销 / 方向键移动 / 删除）误触发
    event.stopPropagation()
    if (event.key === 'Escape') close()
    else if (event.key === 'ArrowDown') { event.preventDefault(); select(Math.min(files.length - 1, active + 1)) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); select(Math.max(0, active - 1)) }
  })

  return { open, close, isOpen, files, get activeFile() { return files[active].path } }
}
