import { createDiagram, defineNodeComponent } from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'scale', title: '万节点与组件测量' })
const el = id => document.getElementById(id)
const report = value => { el('result').textContent = value }
let graph
let run = 0

const card = defineNodeComponent({
  name: 'service',
  minZoom: 0.75,
  measure: 'height',
  mount(host, initial) {
    const root = document.createElement('div')
    root.className = 'service-card'
    const title = document.createElement('strong')
    const detail = document.createElement('div')
    const toggle = document.createElement('button')
    root.append(toggle, title, detail)
    host.appendChild(root)
    function update(props) {
      title.textContent = '服务 ' + props.id
      toggle.disabled = !props.editable
      toggle.textContent = props.data.open ? '收起' : '展开'
      toggle.onclick = () => props.update({ open: !props.data.open })
      detail.textContent = props.data.open ? '监控正常，当前有 12 个实例，平均响应耗时 32 ms。' : ''
    }
    update(initial)
    return { update, destroy() { root.remove() } }
  }
})

function stats() {
  const s = graph.renderStats
  el('drawn').textContent = s.drawnNodes + ' / ' + s.totalNodes
  el('mounted').textContent = s.mountedComponents
  el('method').textContent = s.indexed ? '空间索引' : '逐项扫描'
  el('cache').textContent = s.sceneReused ? '复用' : '重建'
  el('height').textContent = graph.nodes.get('0').height + ' px'
}

function open(large) {
  run++
  graph?.destroy()
  const nodes = Array.from({ length: large ? 10000 : 12 }, (_, i) => {
    const cols = large ? 100 : 4
    return {
      id: String(i), text: '服务 ' + i,
      x: 35 + i % cols * 245, y: 40 + Math.floor(i / cols) * 146,
      width: 188, height: 64, fill: '#155e75',
      ...(large ? {} : { component: 'service', data: { open: false } })
    }
  })
  const links = large ? [] : nodes.slice(1).filter(n => Number(n.id) % 4).map(n => ({
    id: 'edge-' + n.id, from: String(Number(n.id) - 1), to: n.id, arrow: 'end'
  }))
  graph = createDiagram({
    container: '#stage', grid: true, components: [card], data: { nodes, links },
    viewport: { spatialIndex: el('index').checked, overscan: Number(el('buffer').value) }
  })
  graph.on('render:after', stats)
  graph.resetView()
  stats()
  el('benchmark').disabled = !large
  report(large ? '拖动画布或测量平移，再关闭空间索引对比。指标为同步调用耗时，不包含浏览器合成。'
    : '展开首卡观察高度和连线变化。缩小至 50% 时切换为 SVG，复位后恢复组件。')
}

el('large').onclick = () => open(true)
el('small').onclick = () => open(false)
el('index').onchange = event => {
  graph.setSpatialIndex(event.target.checked)
  graph.setView(graph.view)
}
el('buffer').onchange = event => graph.setOverscan(Number(event.target.value))
el('pan').onclick = () => graph.setView({
  offset: { x: graph.view.offset.x - 400, y: graph.view.offset.y }
})
el('zoom').onclick = () => graph.setView({ scale: graph.scaleValue === 1 ? 0.5 : 1 })
el('reset').onclick = () => graph.resetView()
el('benchmark').onclick = async () => {
  const current = ++run
  const samples = []
  graph.resetView()
  for (let i = 1; i <= 60; i++) {
    await new Promise(resolve => requestAnimationFrame(resolve))
    if (current !== run) return
    const start = performance.now()
    graph.setView({ offset: { x: -i * 64, y: -i * 32 } })
    samples.push(performance.now() - start)
    report('测量中 ' + i + ' / 60')
  }
  samples.sort((a, b) => a - b)
  report('60 次平移 · P50 ' + samples[29].toFixed(2) + ' ms · P95 ' + samples[56].toFixed(2) + ' ms')
}
open(true)
window.addEventListener('pagehide', event => {
  if (!event.persisted) { run++; graph.destroy() }
})