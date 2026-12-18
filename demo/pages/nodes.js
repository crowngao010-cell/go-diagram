// 节点页：形状、复杂内容、图片节点、文本换行、第三方图标、增删动画
import { icons, iconSources, nodePresets, animations, lineStyles, ICONIFY_BROWSE_URL } from '/src/index.ts'
import { createDemoPage } from '../kit.js'
import { snapshot, baseNodes, assignIcons, initIcons, iconStats, shapeNode, makeImageNode, makeServerNode } from '../data.js'

const SHAPES = ['rect', 'rounded', 'circle', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'stadium', 'triangle', 'custom']
const COLORS = ['#6366f1', '#06b6d4', '#0891b2', '#ea580c', '#ca8a04', '#059669', '#7c3aed', '#e11d48', '#0f766e', '#4338ca']

const shapeGallery = () => ({
  nodes: SHAPES.map((shape, i) => shapeNode(`shape-${shape}`, (i % 5) * 240, Math.floor(i / 5) * 180, `形状 ${shape}`, shape, COLORS[i], { width: 150, height: 90 })),
  links: SHAPES.slice(1).map((shape, i) => ({ id: `sl${i}`, from: `shape-${SHAPES[i]}`, to: `shape-${shape}`, arrow: 'end', animation: 'flow' })),
  groups: []
})
const contentCase = () => ({
  nodes: [
    makeServerNode('s1', 80, 80, '应用服务 A', 72, '运行中'),
    makeServerNode('s2', 360, 80, '应用服务 B', 45, '部署中'),
    makeServerNode('s3', 640, 80, '应用服务 C', 90, '健康'),
    makeImageNode('img', 260, 320, '自定义图片节点'),
    shapeNode('wrap', 560, 320, '这是一段很长很长的标题文字用于演示自动换行效果', 'rounded', '#4338ca', { width: 220, height: 110, textWrap: 'wrap' }),
    shapeNode('ellipsis', 860, 320, '这是一段很长很长的标题文字用于演示省略号', 'rounded', '#0f766e', { width: 220, height: 90, textWrap: 'ellipsis' })
  ],
  links: [
    { id: 'c1', from: 's1', to: 's2', arrow: 'end', label: '同步' },
    { id: 'c2', from: 's2', to: 's3', arrow: 'end', label: '复制' },
    { id: 'c3', from: 'img', to: 'wrap', arrow: 'end', animation: 'flow' }
  ],
  groups: [{ id: 'servers', label: '服务集群', nodes: ['s1', 's2', 's3'], padding: 20 }]
})

const toolbar = `
  <span class="group-title">节点案例</span>
  <button id="caseShapes" class="primary">形状画廊</button>
  <button id="caseContent">复杂内容 / 图片</button>
  <button id="caseFlow">流程节点</button>
  <span class="divider"></span><span class="group-title">增删（带动画）</span>
  <button id="addNode">+ 追加节点</button><button id="removeNode" class="danger">− 删除选中</button>
  <select id="enterAnim"><option value="pop-in">弹入</option><option value="fade-in">淡入</option><option value="slide-in">滑入</option></select>
  <select id="exitAnim"><option value="pop-out">弹出消失</option><option value="fade-out">淡出</option><option value="slide-out">滑出</option></select>
  <span class="divider"></span><span class="group-title">节点动画</span>
  <select id="nodeAnimation"><option value="preset">演示预设</option><option value="none">无</option>${animations.list().filter(a => a.target === 'node' || a.target === 'both').map(a => `<option value="${a.name}">${a.label ?? a.name}</option>`).join('')}</select>
  <span class="divider"></span><span class="group-title">第三方图标库</span>
  <select id="iconSet"><option value="iconify">Iconify（icones.js.org）</option><option value="builtin">内置图标</option><option value="iconfont">iconfont 示例</option></select>
  <a href="${ICONIFY_BROWSE_URL}" target="_blank" rel="noopener" style="color:var(--accent);font-size:12px">挑选图标 ↗</a>
  <input id="iconName" type="text" placeholder="mdi:home" value="mdi:home" style="width:120px">
  <button id="loadIcon">按名称加载</button><button id="presetNode">生成模板节点</button>`

createDemoPage({
  page: 'nodes', title: '节点与形状', layout: 'grid', layoutOptions: { spacing: 60, columns: 4 },
  hint: `图标库 / 节点模板 / 增删动画`,
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    let seq = 0
    const loadCase = (data, label) => {
      diagram.load(data)
      diagram.layout('grid', { spacing: 60, columns: 4 }, false)
      diagram.fit()
      setStatus(`已加载案例「${label}」：${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线`)
    }
    el('caseShapes').addEventListener('click', () => loadCase(shapeGallery(), '形状画廊'))
    el('caseContent').addEventListener('click', () => loadCase(contentCase(), '复杂内容 / 图片 / 文本换行'))
    el('caseFlow').addEventListener('click', () => loadCase(snapshot(), '流程节点'))
    el('addNode').addEventListener('click', () => {
      const id = `dyn-${++seq}`
      const last = diagram.data.nodes[diagram.data.nodes.length - 1]
      diagram.addNodeAnimated({
        id, x: last ? last.x + 180 : 60, y: last ? last.y + 90 : 120,
        width: 130, height: 66, text: `动态节点 ${seq}`, shape: 'hexagon',
        fill: '#0ea5e9', icon: { name: 'zap', size: 18, color: '#fff' }, enterAnimation: el('enterAnim').value
      }, el('enterAnim').value)
    })
    el('removeNode').addEventListener('click', () => {
      const ids = diagram.selection.nodes
      if (!ids.length) { setStatus('请先选中一个节点'); return }
      ids.forEach(id => diagram.removeNodeAnimated(id, el('exitAnim').value))
    })
    el('nodeAnimation').addEventListener('change', () => {
      const value = el('nodeAnimation').value
      if (value === 'preset') return
      diagram.data.nodes.forEach(node => diagram.updateNode(node.id, { animation: value === 'none' ? undefined : value }))
    })
    el('iconSet').addEventListener('change', () => {
      assignIcons(el('iconSet').value)
      api.loadDefault()
      setStatus(`已切换图标源：${iconSources.get(el('iconSet').value)?.label ?? el('iconSet').value} · Iconify ${iconStats.iconify} / iconfont ${iconStats.iconfont}`)
    })
    el('loadIcon').addEventListener('click', async () => {
      const name = el('iconName').value.trim()
      if (!name) { setStatus('请输入图标名，例如 mdi:home'); return }
      try {
        const defs = await iconSources.load(name, 'iconify')
        if (!defs.length) throw new Error('Iconify 中未找到该图标')
        const nodeId = diagram.selection.nodes[0] ?? diagram.data.nodes[diagram.data.nodes.length - 1]?.id
        const node = nodeId ? diagram.data.nodes.find(n => n.id === nodeId) : undefined
        if (node) diagram.updateNode(node.id, { icon: { ...(node.icon ?? {}), name: defs[0].name, size: node.icon?.size ?? 18, color: node.icon?.color ?? '#fff' } })
        setStatus(`已加载 ${defs[0].name}（来自 ${ICONIFY_BROWSE_URL}）`)
      } catch (error) { setStatus(`加载图标失败：${error.message}`) }
    })
    el('presetNode').addEventListener('click', () => {
      const presets = nodePresets.list()
      if (!presets.length) return
      const preset = presets[seq++ % presets.length]
      const last = diagram.data.nodes[diagram.data.nodes.length - 1]
      diagram.addNodeAnimated(nodePresets.create(preset.name, `preset-${++seq}`, last ? last.x + 180 : 60, last ? last.y + 90 : 120,
        { text: `${preset.label} ${seq}`, enterAnimation: el('enterAnim').value }), el('enterAnim').value)
      setStatus(`已用节点模板「${preset.name}」生成节点`)
    })
    diagram.onNodeAction(event => {
      if (event.action !== 'deploy') return
      const node = diagram.data.nodes.find(n => n.id === event.nodeId)
      const bar = node?.contents?.find(c => c.type === 'progress')
      if (node && bar) {
        diagram.updateNode(node.id, { contents: node.contents.map(c => c === bar ? { ...c, progress: Math.min(100, (bar.progress ?? 0) + 20) } : c) })
        setStatus(`已部署「${node.text ?? node.id}」：进度提升到 ${Math.min(100, (bar.progress ?? 0) + 20)}%`)
      }
    })
    void baseNodes
  }
})
