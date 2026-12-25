// 示例库通用框架：导航、基础功能（保存 / 加载 / 恢复默认）、视图工具栏、Overview、主题、拖放面板
import { Diagram, Overview, themes } from '/src/index.ts'
import { palettes, findPreset } from './presets.js'
import { installSourceViewer } from './source.js'

export const PAGES = [
  { id: 'layouts', label: '布局', desc: '内置布局、自定义布局与同心圆分环' },
  { id: 'nodes', label: '节点', desc: '形状、复杂内容、图标与增删动画' },
  { id: 'links', label: '连线', desc: '线型、路由、动画与标签避让' },
  { id: 'groups', label: '组合', desc: '展开 / 收起、嵌套组合与组内约束' },
  { id: 'dnd', label: '拖放编排', desc: '拖放预置节点配置流程' },
  { id: 'data', label: '数据', desc: '远程加载、保存恢复与导出' },
  { id: 'bench', label: '性能', desc: '500 节点基准与性能测试' }
]

const THEME_KEY = 'go-diagram:demo:theme'
const GRID_KEY = 'go-diagram:demo:grid'
const icon = (path) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
const ICONS = {
  fullscreen: icon('<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  plus: icon('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  minus: icon('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),
  reset: icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  grid: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>')
}

/**
 * 创建一个分类演示页。
 * config: { page, title, subtitle, toolbar, data, layout, layoutOptions, palette,
 *           overview, hint, onReady(api), init(api), theme }
 */
export function createDemoPage(config) {
  const current = config.page
  const nav = PAGES.map(p => `<a href="${import.meta.env.BASE_URL}pages/${p.id}.html" class="${p.id === current ? 'active' : ''}">${p.label}</a>`).join('')
  const paletteHtml = config.palette ? `
    <div class="palette">
      <h3>预置节点 · 拖放到画布</h3>
      ${palettes.map(p => `<div class="preset" draggable="true" data-preset="${p.name}" title="拖到画布创建节点；拖到已有节点上自动建连">
        <span class="swatch" style="background:${p.color}"></span><span>${p.label}</span></div>`).join('')}
      <p class="hint">拖动组件到画布空白处创建节点；拖到已有节点上会自动建立连线。画布内可继续拖动 / 框选 / 右键菜单编辑。</p>
    </div>` : ''

  document.body.innerHTML = `
    <div class="topbar">
      <a class="back-link" href="${import.meta.env.BASE_URL}index.html" title="返回示例库首页">← 返回</a>
      <span class="brand">go-diagram <small>${config.title}</small></span>
      <span class="nav">${nav}<a href="${import.meta.env.BASE_URL}docs/index.html">插件文档</a></span>
      <span class="spacer"></span>
      <label>主题 <select id="themeSelect">
        <option value="light">浅色</option><option value="dark">深色</option>
        <option value="high-contrast">高对比度</option><option value="ocean">海洋</option>
      </select></label>
      <span class="base-actions">
        <button id="viewSource" title="查看当前组件示例涉及的源码">查看源码</button>
        <button id="saveData" class="primary">保存数据</button>
        <button id="loadData">加载数据</button>
        <button id="resetDefault">恢复默认</button>
      </span>
    </div>
    <div class="toolbar" id="pageToolbar">${config.toolbar ?? ''}</div>
    <div class="status" id="status">初始化中…</div>
    <div class="workspace">
      ${paletteHtml}
      <div class="stage" id="stage">
        <div id="diagram"></div>
        <div class="view-toolbar" aria-label="视图工具栏">
          <button data-view="fullscreen" title="全屏">${ICONS.fullscreen}</button>
          <span class="sep"></span>
          <button data-view="zoomIn" title="放大">${ICONS.plus}</button>
          <button data-view="zoomOut" title="缩小">${ICONS.minus}</button>
          <button data-view="reset" title="恢复（适应画布）">${ICONS.reset}</button>
          <span class="sep"></span>
          <button data-view="grid" title="显示 / 隐藏画布网格">${ICONS.grid}</button>
        </div>
        <div class="overview" id="overview">
          <div class="overview-title"><span>Overview 鹰眼</span><button id="overviewToggle" title="收起 / 展开">−</button></div>
          <div class="overview-body" id="overviewBody"></div>
        </div>
      </div>
    </div>`

  const el = id => document.getElementById(id)
  const stage = el('stage')
  const statusEl = el('status')
  const storageKey = `go-diagram:demo:${current}`
  const diagram = new Diagram('#diagram', config.data())
  // 便于在控制台 / 自动化里检查当前页实例（只读用途）
  window.__gdDiagram = diagram
  let overview = null
  let seq = 0
  let themeName = config.theme ?? 'light'
  // null 表示尚未手动切换，网格跟随主题 token
  let gridOverride = null
  try { const saved = localStorage.getItem(GRID_KEY); if (saved !== null) gridOverride = saved === '1' } catch { /* 隐私模式 */ }

  // ---- 画布背景网格：CSS 背景层，跟随平移 / 缩放，可手动开关并持久化 ----
  function syncGridButton() {
    document.querySelector('[data-view="grid"]')?.classList.toggle('active', diagram.grid.enabled)
  }
  function setGrid(config, persist = true) {
    gridOverride = typeof config === 'boolean' ? config : (config.enabled ?? null)
    diagram.setGrid(config)
    if (persist && gridOverride !== null) {
      try { localStorage.setItem(GRID_KEY, gridOverride ? '1' : '0') } catch { /* 隐私模式 */ }
    }
    syncGridButton()
    updateStatus()
  }
  if (gridOverride !== null) setGrid({ enabled: gridOverride }, false)
  else syncGridButton()

  // ---- 深浅主题：默认浅色，选择持久化 ----
  const applyTheme = (name, persist = true) => {
    if (!themes.has(name)) name = 'light'
    themeName = name
    diagram.setTheme(name)
    document.documentElement.dataset.theme = name === 'light' || name === 'ocean' ? 'light' : 'dark'
    el('themeSelect').value = name
    if (persist) try { localStorage.setItem(THEME_KEY, name) } catch { /* 隐私模式 */ }
    syncGridButton()
    updateStatus()
  }
  try { themeName = localStorage.getItem(THEME_KEY) || config.theme || 'light' } catch { /* noop */ }
  applyTheme(themeName, false)
  el('themeSelect').addEventListener('change', event => applyTheme(event.target.value))

  // ---- 状态栏 ----
  const setStatus = text => { statusEl.textContent = text }
  function updateStatus(extra = '') {
    const s = diagram.selection
    const r = diagram.renderStats
    const h = diagram.historyStats
    statusEl.textContent =
      `${diagram.data.nodes.length} 节点 · ${diagram.data.links.length} 连线 · ${diagram.groups.length} 组合` +
      ` · 选中 ${s.nodes.length + s.links.length} · 缩放 ${diagram.view.scale.toFixed(2)}` +
      ` · 绘制 ${r.drawnNodes}/${r.totalNodes} 节点${r.culling ? '（视口裁剪）' : ''}` +
      ` · 历史 ${diagram.historySize} 条 / ${h.bytes}B · 主题 ${diagram.currentTheme}` +
      ` · 网格 ${diagram.grid.enabled ? '开' : '关'}` +
      (config.hint ? ` · ${config.hint}` : '') + (extra ? ` · ${extra}` : '')
  }
  diagram.viewModel.on('changed', () => updateStatus())
  diagram.viewModel.on('selectionChanged', () => updateStatus())
  diagram.onViewChange(() => updateStatus())

  // ---- 视图工具栏：放大 / 缩小 / 恢复 / 全屏 ----
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    const action = button.dataset.view
    if (action === 'zoomIn') diagram.zoomBy(1.2)
    else if (action === 'zoomOut') diagram.zoomBy(1 / 1.2)
    else if (action === 'reset') diagram.fit()
    else if (action === 'grid') setGrid(!diagram.grid.enabled)
    else if (action === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen?.()
      else stage.requestFullscreen?.()
    }
    updateStatus()
  }))
  document.addEventListener('fullscreenchange', () => setTimeout(() => overview?.refresh(), 60))
  window.addEventListener('resize', () => overview?.refresh())

  // ---- 源码查看器：每页可查看本页脚本、相关模块与通用框架源码 ----
  const sourceViewer = installSourceViewer({ page: current, title: config.title })

  // ---- Overview 小窗口 ----
  if (config.overview !== false) {
    overview = new Overview(diagram, el('overviewBody'), { interactive: true })
    el('overviewToggle').addEventListener('click', () => {
      const panel = el('overview')
      panel.classList.toggle('collapsed')
      el('overviewToggle').textContent = panel.classList.contains('collapsed') ? '+' : '−'
      setTimeout(() => overview.refresh(), 30)
    })
  } else {
    el('overview').style.display = 'none'
  }

  // ---- 每页必备基础功能：保存数据 / 加载数据 / 恢复默认 ----
  el('saveData').addEventListener('click', () => {
    const snap = diagram.save(storageKey)
    setStatus(`已保存「${config.title}」快照：${snap.data.nodes.length} 节点 / ${snap.data.links.length} 连线 / ${(snap.data.groups ?? []).length} 组合 · 缩放 ${snap.view.scale.toFixed(2)} · ${snap.savedAt}`)
  })
  el('loadData').addEventListener('click', () => {
    if (!diagram.hasSavedData(storageKey)) { setStatus('暂无保存数据，请先点击「保存数据」'); return }
    if (diagram.restore(storageKey)) setStatus(`已加载保存的现场：${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线 / ${diagram.groups.length} 组合 · 缩放 ${diagram.view.scale.toFixed(2)}`)
    else setStatus('加载失败：快照格式异常')
    updateStatus()
    overview?.refresh()
  })
  const loadDefault = () => {
    diagram.load(config.data())
    if (config.layout) diagram.layout(config.layout, config.layoutOptions ?? {}, false)
    diagram.fit()
    updateStatus()
    overview?.refresh()
  }
  el('resetDefault').addEventListener('click', () => {
    loadDefault()
    setStatus(`已恢复默认演示数据（${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线）；主题保持「${diagram.currentTheme}」`)
  })

  // ---- 组合展开 / 收起：右键菜单通用扩展 ----
  diagram.registerContextMenu((target) => {
    const items = []
    const group = target.nodeId ? diagram.groups.find(g => g.nodes.includes(target.nodeId)) : undefined
    if (group) {
      items.push({ separator: true })
      items.push({
        label: group.collapsed ? `展开组合「${group.label ?? group.id}」` : `收起组合「${group.label ?? group.id}」`,
        action: () => { diagram.toggleGroup(group.id); updateStatus(); overview?.refresh() }
      })
    }
    if (diagram.groups.some(g => g.collapsed)) items.push({ label: '展开全部组合', action: () => {
      diagram.groups.forEach(g => diagram.setGroupCollapsed(g.id, false)); updateStatus()
    } })
    return items
  })

  // ---- 拖放预置节点 ----
  if (config.palette) {
    document.querySelectorAll('.preset').forEach(item => {
      item.addEventListener('dragstart', event => {
        event.dataTransfer.setData('text/go-diagram-preset', item.dataset.preset)
        event.dataTransfer.effectAllowed = 'copy'
      })
    })
    stage.addEventListener('dragover', event => { event.preventDefault(); stage.classList.add('drop-active') })
    stage.addEventListener('dragleave', () => stage.classList.remove('drop-active'))
    stage.addEventListener('drop', event => {
      event.preventDefault()
      stage.classList.remove('drop-active')
      const name = event.dataTransfer.getData('text/go-diagram-preset')
      const preset = findPreset(name)
      if (!preset) return
      const world = diagram.clientToWorld(event.clientX, event.clientY)
      const id = `drop-${++seq}`
      const sample = preset.make(id, 0, 0)
      const node = preset.make(id, world.x - (sample.width ?? 140) / 2, world.y - (sample.height ?? 60) / 2)
      diagram.addNodeAnimated(node, 'pop-in')
      // 拖到已有节点上：自动建立一条连线（配置流程）
      const targetId = event.target?.closest?.('[data-node-id]')?.getAttribute('data-node-id')
      if (targetId && diagram.viewModel.canLink(targetId, id)) {
        diagram.addLink({ id: `drop-link-${seq}`, from: targetId, to: id, arrow: 'end', animation: 'flow' })
        setStatus(`已从「${preset.label}」创建节点并连到 ${targetId}；继续拖放即可编排完整流程`)
      } else {
        setStatus(`已从「${preset.label}」创建节点 ${id}（世界坐标 ${Math.round(node.x)}, ${Math.round(node.y)}）`)
      }
      updateStatus()
      overview?.refresh()
    })
  }

  const api = {
    diagram, overview, sourceViewer, el, setStatus, updateStatus, loadDefault, applyTheme, setGrid,
    get theme() { return themeName },
    nextId: prefix => `${prefix}-${++seq}`,
    storageKey
  }

  const finish = () => {
    // init 阶段会注册第三方图标 / 节点模板并替换共享数据里的图标名，
    // 因此初始化完成后重新加载默认数据，保证首屏就显示 Iconify 图标。
    loadDefault()
    config.onReady?.(api)
    updateStatus()
    overview?.refresh()
  }
  if (config.init) Promise.resolve(config.init(api)).catch(error => setStatus(`初始化失败：${error.message}`)).then(finish)
  else finish()
  return api
}
