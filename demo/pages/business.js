import { createDiagram, defineNodeView, defineLinkView, useInspector } from '/src/index.ts'
import { installSourceViewer } from '../source.js'
import { installHosts } from './hosts.js'

installSourceViewer({ page: 'business', title: '服务监控与编辑' })
const el = id => document.getElementById(id)
const message = text => { el('message').textContent = text }
let titles = 0
let loads = 0
let updates = 0
const service = defineNodeView({
  name: 'service',
  text: data => { titles++; return data.name },
  progress: data => { loads++; return data.cpu },
  fill: data => data.cpu >= data.limit ? '#be123c' : '#047857'
})
const line = defineLinkView({
  name: 'traffic',
  stroke: data => data.rate > 70 ? '#e11d48' : '#0284c7',
  strokeWidth: data => 1 + data.rate / 18,
  text: data => data.rate + ' Mbps'
})
const nodes = ['入口网关', '应用服务', '数据库'].map((name, i) => ({
  id: 's' + i, x: 38 + i * 235, y: i === 1 ? 185 : 60,
  width: 156, height: 88, textColor: 'white', view: 'service',
  data: { name, cpu: 25 + 14 * i, limit: 80 }
}))
const graph = createDiagram({
  container: '#stage', views: [service, line], grid: true, viewport: { autoFit: true },
  data: {
    nodes,
    links: [0, 1].map(i => ({
      id: 'l' + i, from: 's' + i, to: 's' + (i + 1),
      view: 'traffic', arrow: 'end', data: { rate: 30 }
    }))
  }
})
const form = useInspector(graph, draft => {
  if (!draft.name.trim()) return '服务名称不能为空'
  if (!(draft.limit >= 1 && draft.limit <= 100)) return '阈值应在 1 到 100 之间'
})
const target = el('target')
function select(id) {
  if (!graph.nodes.has(id)) return
  form.select(id)
  target.value = id
  el('name').value = form.value.name
  el('limit').value = form.value.limit
  message(graph.node(id).locked ? '已锁定' : '草稿就绪')
}
function refresh() {
  const id = target.value
  target.replaceChildren(...graph.nodes.all().map(n => new Option(n.data.name, n.id)))
  target.value = id
  el('stats').textContent = '标题计算 ' + titles + ' 次 · 进度计算 ' + loads +
    ' 次 · 整图通知 ' + updates + ' 次 · 网关 CPU ' + graph.nodes.get('s0')?.data.cpu + '%'
}
graph.on('changeset:committed', change => {
  updates++
  el('changes').textContent = JSON.stringify(change, null, 2)
})
graph.on('render:after', refresh)
graph.on('node:click', node => select(node.id))
graph.on('node:beforeDelete', event => event.preventDefault())
graph.on('history:conflict', paths => message('已跳过冲突字段 ' + paths.join()))
target.onchange = () => select(target.value)
el('save').onclick = () => {
  try {
    form.set('name', el('name').value)
    form.set('limit', Number(el('limit').value))
    form.commit()
    select(target.value)
    message('已提交')
  } catch (error) { message(error.message) }
}
el('cancel').onclick = () => select(target.value)
el('lock').onclick = () => {
  if (graph.node(target.value).locked) graph.unlockNode(target.value)
  else graph.lockNode(target.value)
  message(graph.node(target.value).locked ? '已锁定' : '已解锁')
}
const push = (kind, id, fields) => graph.updateFields(kind, id, fields, {
  history: false, source: 'monitor'
})
el('alarm').onclick = () => push('node', 's0', { cpu: 96 })
el('normal').onclick = () => push('node', 's0', { cpu: 24 })
el('flow').onclick = () => push('link', 'l0', { rate: graph.link('l0').data.rate > 70 ? 30 : 92 })
el('undo').onclick = () => graph.undo()
el('redo').onclick = () => graph.redo()
el('fit').onclick = () => graph.fit()
let timer
el('live').onclick = () => {
  if (timer) {
    clearInterval(timer)
    timer = undefined
  } else timer = setInterval(() => push('node', 's0', { cpu: Math.floor(Math.random() * 101) }), 1000)
  el('live').textContent = timer ? '暂停模拟推送' : '开始模拟推送'
}
refresh()
select('s0')
const dispose = installHosts(el)
window.addEventListener('pagehide', event => {
  if (event.persisted) return
  clearInterval(timer)
  dispose()
  graph.destroy()
})