// 布局页：内置 6 种布局（含同心圆）、3 种自定义布局、同心圆分环选项与测试案例
import { layouts, nodeSize, animations } from '/src/index.ts'
import { createDemoPage } from '../kit.js'
import { snapshot, concentricData, initIcons } from '../data.js'

// ---- 自定义布局示例（三种注册方式） ----
layouts.register({
  name: 'spiral', label: '螺旋', description: '自定义：沿阿基米德螺旋线排布',
  arrange: (data, options = {}) => {
    const gap = options.spacing ?? 48
    const cx = 520, cy = 320
    const result = new Map()
    data.nodes.forEach((node, index) => {
      const size = nodeSize(node)
      const angle = index * 0.62
      const radius = 30 + gap * (index + 1) * 0.62
      result.set(node.id, { x: cx + Math.cos(angle) * radius - size.width / 2, y: cy + Math.sin(angle) * radius - size.height / 2 })
    })
    return result
  }
})
layouts.registerAs('snake', (data, options = {}) => {
  const gap = options.spacing ?? 36, cols = 4
  const maxW = Math.max(1, ...data.nodes.map(n => nodeSize(n).width))
  const maxH = Math.max(1, ...data.nodes.map(n => nodeSize(n).height))
  const cellW = maxW + gap, cellH = maxH + gap
  const result = new Map()
  data.nodes.forEach((node, index) => {
    const row = Math.floor(index / cols), colInRow = index % cols
    const col = row % 2 === 0 ? colInRow : cols - 1 - colInRow
    const size = nodeSize(node)
    result.set(node.id, { x: col * cellW + (cellW - size.width) / 2, y: row * cellH + (cellH - size.height) / 2 })
  })
  return result
}, { label: '蛇形', description: '自定义：逐行折返排布' })
layouts.register({
  name: 'radial-depth', label: '深度同心圆', description: '自定义：按拓扑深度排成同心圆',
  arrange: (data, options = {}) => {
    const gap = options.spacing ?? 150
    const indegree = new Map(data.nodes.map(n => [n.id, 0]))
    const depth = new Map(data.nodes.map(n => [n.id, 0]))
    data.links.forEach(l => { if (l.from !== l.to && indegree.has(l.to) && indegree.has(l.from)) indegree.set(l.to, indegree.get(l.to) + 1) })
    const queue = data.nodes.filter(n => indegree.get(n.id) === 0).map(n => n.id)
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]
      data.links.filter(l => l.from === id).forEach(l => {
        if (!indegree.has(l.to)) return
        depth.set(l.to, Math.max(depth.get(l.to), depth.get(id) + 1))
        indegree.set(l.to, indegree.get(l.to) - 1)
        if (indegree.get(l.to) === 0) queue.push(l.to)
      })
    }
    const rings = new Map()
    data.nodes.forEach(node => {
      const level = depth.get(node.id)
      if (!rings.has(level)) rings.set(level, [])
      rings.get(level).push(node)
    })
    const cx = 620, cy = 320, result = new Map()
    for (const [level, nodes] of rings) {
      const radius = level * gap + 70, step = (Math.PI * 2) / Math.max(1, nodes.length)
      nodes.forEach((node, index) => {
        const angle = index * step - Math.PI / 2, size = nodeSize(node)
        result.set(node.id, { x: cx + Math.cos(angle) * radius - size.width / 2, y: cy + Math.sin(angle) * radius - size.height / 2 })
      })
    }
    return result
  }
})

const layoutOptions = {
  tree: { spacing: 40 }, layered: { spacing: 40, iterations: 6 },
  force: { spacing: 170, maxExtent: 1800, iterations: 120 },
  circular: { spacing: 520 }, concentric: { ringBy: 'degree', spacing: 160 },
  grid: { spacing: 60, columns: 4 }, spiral: { spacing: 48 },
  snake: { spacing: 36 }, 'radial-depth': { spacing: 150 }
}

const buttons = [
  ['tree', 'Tree'], ['layered', 'Layered'], ['force', 'Force'],
  ['circular', 'Circular'], ['concentric', '同心圆'], ['grid', 'Grid']
]
const customButtons = [['spiral', '螺旋'], ['snake', '蛇形'], ['radial-depth', '深度同心圆']]

// 首屏与「恢复默认」都使用 Tree 布局
const DEFAULT_LAYOUT = 'tree'

const toolbar = `
  <span class="group-title">内置布局</span>
  ${buttons.map(([v, t]) => `<button data-layout="${v}" class="${v === DEFAULT_LAYOUT ? 'active' : ''}">${t}</button>`).join('')}
  <span class="divider"></span><span class="group-title">自定义布局</span>
  ${customButtons.map(([v, t]) => `<button data-layout="${v}">${t}</button>`).join('')}
  <span class="divider"></span><span class="group-title">同心圆分环</span>
  <select id="ringBy"><option value="degree">连接度数</option><option value="depth">拓扑深度</option><option value="group">组合归属</option><option value="even">均匀分环</option></select>
  <label>环距 <select id="ringGap"><option value="160">160</option><option value="120">120</option><option value="80">80</option><option value="200">200</option></select></label>
  <label>方向 <select id="direction"><option value="horizontal">横向</option><option value="vertical">纵向</option></select></label>
  <label>过渡 <select id="transition"><option value="450">450ms</option><option value="0">关闭</option><option value="900">900ms 慢</option></select></label>
  <span class="divider"></span><span class="group-title">测试案例</span>
  <button id="caseConcentric" class="primary">同心圆案例数据</button>
  <button id="caseFlow">流程演示数据</button>`

createDemoPage({
  page: 'layouts', title: '布局与同心圆', layout: DEFAULT_LAYOUT,
  layoutOptions: { ...layoutOptions[DEFAULT_LAYOUT], direction: 'horizontal' },
  hint: `布局库 ${layouts.list().length} 种 · 动画库 ${animations.list().length} 种 · 默认 Tree`,
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    let current = DEFAULT_LAYOUT
    const options = name => ({
      ...layoutOptions[name],
      direction: el('direction').value,
      ...(name === 'concentric' ? { ringBy: el('ringBy').value, spacing: Number(el('ringGap').value) } : {})
    })
    const setActive = name => document.querySelectorAll('[data-layout]').forEach(b =>
      b.classList.toggle('active', b.dataset.layout === name))
    // 鹰眼小窗口浮在画布右侧，Tree 等横向布局的右端会被遮住；把内容限制在左侧可用区
    const fitVisible = () => {
      diagram.fit()
      const panel = el('overview')
      if (panel.style.display === 'none' || panel.classList.contains('collapsed')) return
      const box = el('diagram').getBoundingClientRect()
      const ov = panel.getBoundingClientRect()
      const pad = 16
      const usableW = ov.left - box.left - pad * 2
      if (usableW < 120) return
      const bounds = diagram.worldBounds()
      // 左上角还有悬浮视图工具栏，内容下移一点避免被它压住
      const toolbar = document.querySelector('.view-toolbar')?.getBoundingClientRect()
      const top = toolbar && toolbar.bottom - box.top + pad > pad ? Math.min(box.height / 3, toolbar.bottom - box.top + pad) : pad
      const usableH = box.height - top - pad
      if (usableH < 60) return
      const scale = Math.min(diagram.view.scale, usableW / bounds.width, usableH / bounds.height)
      if (scale >= diagram.view.scale) return
      diagram.setView({
        scale,
        offset: {
          x: pad + (usableW - bounds.width * scale) / 2 - bounds.x * scale,
          y: top + (usableH - bounds.height * scale) / 2 - bounds.y * scale
        }
      })
    }
    const apply = name => {
      current = name
      diagram.layout(name, options(name))
      fitVisible()
      setActive(name)
      setStatus(`已应用布局「${layouts.get(name)?.label ?? name}」· ${layouts.get(name)?.description ?? ''} · ${diagram.data.nodes.length} 节点`)
      api.updateStatus()
    }
    // 「恢复默认」由通用框架重载数据并应用 config.layout；此处同步按钮高亮、当前布局名与视图，不覆盖状态文案
    el('resetDefault').addEventListener('click', () => {
      current = DEFAULT_LAYOUT
      setActive(DEFAULT_LAYOUT)
      fitVisible()
    })
    fitVisible()
    document.querySelectorAll('[data-layout]').forEach(b => b.addEventListener('click', () => apply(b.dataset.layout)))
    el('ringBy').addEventListener('change', () => apply('concentric'))
    el('ringGap').addEventListener('change', () => apply('concentric'))
    el('direction').addEventListener('change', () => apply(current))
    el('transition').addEventListener('change', () => diagram.setTransitionDuration(Number(el('transition').value)))
    el('caseConcentric').addEventListener('click', () => {
      diagram.load(concentricData()); apply('concentric')
      setStatus('同心圆测试案例：12 节点 / 11 连线 / 2 组合，按拓扑深度分 3 环；切换「同心圆分环」可比较 4 种分环策略')
    })
    el('caseFlow').addEventListener('click', () => { diagram.load(snapshot()); apply(current) })
  }
})
