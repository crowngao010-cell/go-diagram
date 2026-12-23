import { createDiagram } from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'editing', title: '精准排版' })
const el = id => document.getElementById(id)
const report = text => { el('result').textContent = text }
const items = [
  ['入口网关', 40, 58, 140, 72, '#0369a1'],
  ['应用服务', 258, 150, 164, 86, '#047857'],
  ['数据库', 515, 88, 116, 60, '#6d28d9'],
  ['位置参照', 80, 315, 170, 76, '#475569']
]
const nodes = items.map(([text, x, y, width, height, fill], i) => ({
  id: 'n' + i, text, x, y, width, height, fill, textColor: 'white'
}))
const first = nodes.slice(0, 3).map(n => n.id)
let graph
const actions = []
const keys = new Map()

function button(parent, title, fn) {
  const b = document.createElement('button')
  b.textContent = title
  b.onclick = fn
  el(parent).appendChild(b)
  return b
}
function command(parent, title, build, key) {
  const run = () => {
    const result = graph.commands.run(build())
    report(result.ok ? title + ' · 修改 ' + result.changed.length + ' 项' : result.reason)
    refresh()
  }
  const b = button(parent, title, run)
  b.onmouseenter = () => { if (b.disabled) report(b.title) }
  actions.push({ b, build })
  if (key) keys.set(key, run)
}
for (const node of nodes) {
  el('reference').add(new Option(node.text, node.id))
  const label = document.createElement('label')
  label.textContent = node.text
  const check = document.createElement('input')
  check.type = 'checkbox'
  check.id = node.id
  check.onchange = () => graph.viewModel.selectNode(node.id, true)
  label.append(check)
  el('members').append(label)
}
const reference = () => el('reference').value
for (const [mode, title] of Object.entries({
  left: '左', right: '右', top: '顶', bottom: '底', centerX: '水平居中', centerY: '垂直居中'
})) {
  command('align', title, () => ({ type: 'align', mode, reference: reference() }), mode === 'top' ? 't' : '')
}
for (const [mode, title] of Object.entries({ width: '等宽', height: '等高', both: '同尺寸' })) {
  command('size', title, () => ({ type: 'size', mode, reference: reference() }), mode === 'width' ? 'w' : '')
}
for (const axis of ['x', 'y']) {
  const name = axis === 'x' ? '水平' : '垂直'
  command('distribute', name + '间距', () => ({
    type: 'distribute', axis, mode: 'gap', gap: el('gap').valueAsNumber
  }), axis === 'x' ? 'g' : '')
  command('distribute', name + '等中心距', () => ({ type: 'distribute', axis, mode: 'centers' }))
}
for (const scale of [0.5, 1, 2]) button('zoom', scale * 100 + '%', () => graph.setView({ scale }))

function refresh() {
  for (const { b, build } of actions) {
    const state = graph.commands.check(build())
    b.disabled = !state.ok
    b.title = state.reason ?? b.textContent
  }
  for (const n of nodes) el(n.id).checked = graph.selection.nodes.includes(n.id)
  el('undo').disabled = !graph.historySize || el('readonly').checked
  el('redo').disabled = !graph.futureSize || el('readonly').checked
  el('stats').textContent = '已选 ' + graph.selection.nodes.length + ' 项 · ' +
    Math.round(graph.scaleValue * 100) + '% · 基准' + (graph.node(reference()).locked ? '已锁定' : '可编辑')
}
function configure() {
  graph.setAlignment({
    enabled: el('grid').checked, gridSize: 20,
    snapToNodes: el('snap').checked, snapDistancePx: Math.max(0, Number(el('distance').value)),
    showGuides: el('guides').checked, showSpacing: el('spacing').checked
  })
  graph.setReadOnly(el('readonly').checked)
  refresh()
}
function reset(equal = false) {
  graph?.destroy()
  for (const id of ['grid', 'readonly']) el(id).checked = false
  for (const id of ['snap', 'guides', 'spacing']) el(id).checked = true
  el('reference').selectedIndex = 0
  el('gap').value = 32
  el('distance').value = 6
  const data = {
    nodes: equal ? nodes.map((n, i) => i === 3 ? n : {
      ...n, x: [40, 220, 432][i], y: 70, width: 140, height: 70
    }) : nodes,
    links: equal ? [] : [{ id: 'a', from: 'n0', to: 'n1' }, { id: 'b', from: 'n1', to: 'n2' }]
  }
  graph = createDiagram({ container: '#stage', data, grid: true })
  graph.viewModel.select(equal ? ['n2'] : first)
  graph.on('render:after', refresh)
  graph.on('node:beforeDelete', event => event.preventDefault())
  configure()
  report(equal ? '向左拖动第三项 32 个单位，观察两个 40 的标注' : '已选中前三项')
}
el('select').onclick = () => graph.viewModel.select(first)
el('lock').onclick = () => {
  if (graph.node(reference()).locked) graph.unlockNode(reference())
  else graph.lockNode(reference())
}
el('undo').onclick = () => graph.undo()
el('redo').onclick = () => graph.redo()
el('equal').onclick = () => reset(true)
el('reset').onclick = () => reset()
for (const id of ['reference', 'gap', 'snap', 'grid', 'guides', 'spacing', 'distance', 'readonly']) {
  el(id).oninput = configure
}
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return
  if (event.target.closest('input, select, textarea, [contenteditable]')) return
  keys.get(event.key.toLowerCase())?.()
})
window.addEventListener('pagehide', event => { if (!event.persisted) graph.destroy() })
reset()