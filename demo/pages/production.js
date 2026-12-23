import { createModel, previewMigration } from '/src/core.ts'
import { GridLayout } from '/src/layouts.ts'
import { createDiagram, defineNodeComponent } from '/src/svg.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'production', title: '服务监控与编排' })
const el = id => document.getElementById(id)
const report = text => { el('message').textContent = text }
let graph, timer, preview
let tick = 0
let duration = 0
let edits = 0
let startFrame = 0
let frameTime = 0

const service = defineNodeComponent({
  name: 'service',
  measure: 'height',
  mount(host, initial) {
    const root = document.createElement('div')
    root.className = 'service'
    const toggle = document.createElement('button')
    const input = document.createElement('input')
    input.setAttribute('aria-label', '服务名')
    root.append(toggle, input)
    host.append(root)
    function update(props) {
      input.hidden = !props.data.open
      input.value = props.data.name
      input.onchange = () => props.update({ name: input.value })
      toggle.textContent = props.data.name + (props.data.open ? ' −' : ' +')
      toggle.onclick = () => props.update({ open: !props.data.open })
    }
    update(initial)
    return { update, destroy: () => root.remove() }
  }
})

function topology() {
  const nodes = Array.from({ length: 1000 }, (_, i) => ({
    id: String(i), x: 0, y: 0, width: 152, height: 60,
    text: '服务 ' + i, fill: '#0f766e', data: { cpu: 0 },
    ...(i ? {} : { component: 'service', data: { name: '网关', open: false, cpu: 0 } })
  }))
  const links = Array.from({ length: 1500 }, (_, i) => ({
    id: 'l' + i, from: String(i % 1000), to: String((i + (i < 1000 ? 1 : 40)) % 1000)
  }))
  const model = createModel({ nodes, links })
  model.applyLayout(new GridLayout(), { columns: 40 })
  return model.data
}

function workflow() {
  return {
    nodes: [
      { id: 'a', x: 0, y: 0, width: 180, height: 56, component: 'service',
        data: { name: '订单接入', open: false }, text: '订单接入',
        ports: [{ id: 'out', direction: 'out', position: 'right' }] },
      { id: 'b', x: 0, y: 0, text: '库存校验', width: 150, height: 60,
        ports: [{ id: 'in', direction: 'in', position: 'left' }] }
    ],
    groups: [
      { id: 'system', label: '订单编排', nodes: [], container: {}, bounds: { x: 40, y: 60, width: 1, height: 1 } },
      { id: 'stage', parent: 'system', label: '接入阶段', nodes: [], container: {} },
      { id: 'tasks', parent: 'stage', label: '处理任务', nodes: ['a', 'b'], container: { gap: 110 } }
    ],
    links: [{ id: 'edge', from: 'a', to: 'b', fromPort: 'out', toPort: 'in', arrow: 'end' }]
  }
}

function stats() {
  const s = graph.renderStats
  el('metrics').textContent = [
    graph.data.nodes.length + ' 节点', graph.data.links.length + ' 连线',
    '可见 ' + s.drawnNodes, '新建 ' + s.createdNodes,
    '重排 ' + graph.viewModel.reflowedContainers.length,
    '到下一帧 ' + frameTime.toFixed(1) + ' ms', '推送 ' + tick, '提交 ' + duration.toFixed(1) + ' ms', '非推送变更 ' + edits
  ].join('　')
}

function stop() {
  clearInterval(timer)
  timer = undefined
  el('run').textContent = '开始推送'
}

function open(live) {
  stop()
  graph?.destroy()
  tick = duration = edits = frameTime = 0
  cancelAnimationFrame(startFrame)
  preview = undefined
  el('snapshot').hidden = true
  el('stage').hidden = false
  el('canvas').textContent = 'Canvas 静态预览'
  el('title').textContent = live ? '服务监控拓扑' : '订单编排设计'
  el('live').hidden = !live
  el('editor').hidden = el('json').hidden = live
  el('load').disabled = true
  graph = createDiagram({
    container: '#stage', grid: true, autoPorts: true,
    data: live ? topology() : workflow(), components: [service]
  })
  graph.on('render:after', stats)
  graph.observeChanges('monitor', () => edits++)
  graph.on('fields:conflict', e => report('拒绝过期写入，冲突字段 ' + e.conflicts.join()))
  if (live) graph.resetView()
  else {
    graph.fit()
    const old = workflow()
    old.nodes[1].label = old.nodes[1].text
    delete old.nodes[1].text
    el('json').value = JSON.stringify(old, null, 2)
  }
  stats()
  report(live ? '开始推送后可拖动服务，点击撤销检查状态是否保留。' : '展开订单接入修改名称。下方已准备一份含旧字段的 JSON。')
}

function push() {
  const start = performance.now()
  const updated = Array.from({ length: 10 }, (_, i) => {
    const id = String(i + 1)
    const cpu = (tick * 7 + i * 13) % 100
    return { id, data: { cpu }, fill: cpu > 80 ? '#b45309' : '#0f766e', text: '服务 ' + id + ' · ' + cpu + '%' }
  })
  graph.batch(() => {
    for (const { id, ...changes } of updated) graph.updateNode(id, changes)
  }, { source: 'monitor', history: false })
  tick++
  duration = performance.now() - start
  cancelAnimationFrame(startFrame)
  startFrame = requestAnimationFrame(() => { frameTime = performance.now() - start })
}

el('run').onclick = () => {
  if (timer) return stop()
  timer = setInterval(push, 100)
  el('run').textContent = '暂停推送'
}
el('fault').onclick = () => {
  const name = graph.node('0').data.name === '故障' ? '网关' : '故障'
  graph.commitFields('0', { name }, graph.store.revision.value, 'monitor')
}
el('conflict').onclick = () => {
  const base = graph.store.revision.value
  el('fault').click()
  graph.commitFields('0', { name: '旧状态' }, base, 'monitor')
}
el('canvas').onclick = () => {
  stop()
  const canvas = el('snapshot')
  const stage = el('stage')
  const show = canvas.hidden
  if (show) {
    canvas.width = stage.clientWidth
    canvas.height = stage.clientHeight
    const ctx = canvas.getContext('2d')
    const start = performance.now()
    const bounds = graph.worldBounds()
    const scale = Math.min(canvas.width / bounds.width, canvas.height / bounds.height)
    ctx.scale(scale, scale)
    ctx.translate(-bounds.x, -bounds.y)
    ctx.strokeStyle = '#94a3b8'
    for (const link of graph.data.links) {
      const a = graph.nodes.get(link.from)
      const b = graph.nodes.get(link.to)
      ctx.beginPath()
      ctx.moveTo(a.x + 76, a.y + 30)
      ctx.lineTo(b.x + 76, b.y + 30)
      ctx.stroke()
    }
    for (const n of graph.data.nodes) {
      ctx.fillStyle = n.fill
      ctx.fillRect(n.x, n.y, n.width, n.height)
    }
    report('静态全图绘制指令耗时 ' + (performance.now() - start).toFixed(1) + ' ms。仅显示矩形和直线，切回 SVG 后可编辑。')
  } else report('已返回 SVG 交互视图。')
  canvas.hidden = !show
  stage.hidden = show
  el('canvas').textContent = show ? '返回 SVG' : 'Canvas 静态预览'
}
el('save').onclick = () => {
  el('json').value = graph.toJSON()
  el('load').disabled = true
  report('已保存到文本框，可修改后预检。')
}
el('json').oninput = () => { el('load').disabled = true }
el('preview').onclick = () => {
  preview = previewMigration(el('json').value)
  el('load').disabled = !preview.ok
  report(preview.ok ? '预检通过 ' + preview.notes.join('，') :
    preview.issues.map(i => i.path + ' ' + i.message + ' ' + i.suggestion).join('；'))
}
el('load').onclick = () => {
  graph.load(preview.payload.data)
  graph.fit()
  el('load').disabled = true
  report('已加载预检数据。')
}
el('collapse').onclick = () => {
  if (graph.data.groups?.some(g => g.id === 'stage')) {
    graph.setGroupCollapsed('stage', !graph.group('stage').collapsed)
  } else report('当前图没有接入阶段组合。')
}
el('bend').onclick = () => {
  const edge = graph.links.get('edge')
  if (!edge) return report('当前图没有示例连线。')
  graph.updateLink('edge', { points: edge.points?.length ? [] : [{ x: 325, y: 116 }] })
}
el('invalid').onclick = () => {
  const link = graph.resolveLink({ id: 'test', from: 'b', to: 'a', fromPort: 'in', toPort: 'out' })
  report(link ? '可以连接' : '端口方向不匹配，拒绝连接。')
}
el('undo').onclick = () => graph.undo()
el('redo').onclick = () => graph.redo()
el('fit').onclick = () => graph.fit()
el('monitor').onclick = () => open(true)
el('flow').onclick = () => open(false)
open(location.hash !== '#flow')
