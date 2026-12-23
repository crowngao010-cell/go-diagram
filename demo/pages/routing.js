import { createDiagram } from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'routing', title: '智能连线与端口' })
const el = id => document.getElementById(id)
const report = text => { el('message').textContent = text }
const port = (id, position, direction, type = 'data') => ({
  id, position, direction, type, maxConnections: 1,
  color: type === 'data' ? '#10b981' : '#f97316'
})
const nodes = [
  { id: 'a', text: '入口网关', x: 40, y: 180, width: 128, height: 86, fill: '#0369a1',
    ports: [port('primary', 'right', 'out'), port('backup', 'bottom', 'out'), port('video', 'top', 'out', 'media')] },
  { id: 'b', text: '数据仓库', x: 748, y: 180, width: 128, height: 86, fill: '#047857',
    ports: [port('input', 'left', 'in'), port('reserve', 'top', 'in')] },
  { id: 'c', text: '障碍 A', x: 245, y: 60, width: 120, height: 220, fill: '#64748b' },
  { id: 'd', text: '障碍 B', x: 515, y: 158, width: 120, height: 220, fill: '#64748b' }
]
let d
let sequence = 0
const selected = () => d.links.get(d.selection.links[0]) ?? d.data.links[0]
function inspect() {
  const link = selected()
  el('clearanceValue').value = el('clearance').value
  el('penaltyValue').value = el('penalty').value
  if (!link) {
    el('state').value = '尚未连接'
    el('path').textContent = ''
    return
  }
  el('mode').value = link.route ?? d.currentRoute
  el('clearance').value = link.routeOptions?.clearance ?? 12
  el('penalty').value = link.routeOptions?.bendPenalty ?? 24
  el('clearanceValue').value = el('clearance').value
  el('penaltyValue').value = el('penalty').value
  const route = d.getLinkRoute(link.id)
  el('state').value = route.fallback ? '正交回退 · ' + route.fallback :
    link.points?.length ? '手动折点' : '自动路径'
  el('path').textContent = [
    link.id, (link.fromPort ?? link.from) + ' → ' + (link.toPort ?? link.to),
    '中间点 ' + (route.points.length - 2),
    ...route.points.map(p => '(' + Math.round(p.x) + ', ' + Math.round(p.y) + ')')
  ].join('\n')
}
function routing() {
  return { route: el('mode').value, routeOptions: {
    clearance: Number(el('clearance').value), bendPenalty: Number(el('penalty').value)
  } }
}
function connect() {
  const request = { id: 'path-' + ++sequence, from: 'a', to: 'b', arrow: 'end', ...routing() }
  if (!d.resolveLink(request)) return report('没有可用的兼容端口，请清空连线或撤销。')
  const link = d.connect({ ...request, stroke: d.data.links.length ? '#9333ea' : '#0284c7', strokeWidth: 3 })
  d.viewModel.selectLink(link.id)
  report('已连接 ' + link.fromPort + ' → ' + link.toPort)
}
function restart() {
  d?.destroy()
  el('mode').value = 'smart'
  el('clearance').value = 12
  el('penalty').value = 24
  d = createDiagram({ container: '#stage', autoPorts: true, grid: true, data: { nodes, links: [] } })
  d.setRoute('smart')
  d.fit()
  d.on('render:after', inspect)
  connect()
}
for (const id of ['mode', 'clearance', 'penalty']) {
  el(id).onchange = () => {
    const link = selected()
    if (link) d.updateLink(link.id, { ...routing(), points: [] })
    inspect()
  }
}
for (const action of ['freeze', 'simplify', 'reset']) {
  el(action).onclick = () => {
    const link = selected()
    if (!link) return report('请先创建连线')
    const changed = d.editLinkPath(link.id, action)
    d.viewModel.selectLink(link.id)
    report(changed ? '路径已更新' : '无可修改的折点，请检查路径状态')
  }
}
el('connect').onclick = connect
el('clear').onclick = () => {
  d.batch(() => d.links.all().forEach(link => d.removeLink(link.id)))
  report('从绿色端口拖到另一节点内部，体验自动选端口。')
}
el('block').onclick = () => {
  d.batch(() => {
    if (selected()) d.editLinkPath(selected().id, 'reset')
    d.updateNode('c', { x: 169 })
  })
  report('障碍物贴近主端口，尝试撤销或拖开障碍。')
}
el('undo').onclick = () => d.undo()
el('redo').onclick = () => d.redo()
el('fit').onclick = () => d.fit()
el('restart').onclick = restart
window.addEventListener('pagehide', event => { if (!event.persisted) d.destroy() })
restart()