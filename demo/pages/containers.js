import { createDiagram, defineNodeComponent } from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'containers', title: '嵌套容器与弹性排版' })
const el = id => document.getElementById(id)

const gateway = defineNodeComponent({
  name: 'gateway',
  measure: 'height',
  mount(host, initial) {
    const root = document.createElement('div')
    root.className = 'gateway'
    const toggle = document.createElement('button')
    const detail = document.createElement('div')
    root.append(toggle, '网关', detail)
    host.appendChild(root)
    function update(props) {
      toggle.textContent = props.data.open ? '收起' : '展开'
      toggle.onclick = () => props.update({ open: !props.data.open })
      detail.textContent = props.data.open ? '在线实例 12 个，平均响应时间 32 ms，最近一小时无告警。' : ''
    }
    update(initial)
    return { update, destroy() { root.remove() } }
  }
})

const nodes = ['网关', '订单', '库存', '缓存', '数据库'].map((text, i) => ({
  id: String(i), text, x: 0, y: 0, width: 152, height: 56,
  fill: i < 3 ? '#0369a1' : '#0f766e',
  ...(i === 0 ? { component: 'gateway', data: { open: false } } : {})
}))
const graph = createDiagram({
  container: '#stage', grid: true, components: [gateway],
  data: {
    nodes,
    groups: [
      {
        id: 'system', label: '订单系统', nodes: [], padding: 20,
        bounds: { x: 40, y: 52, width: 1, height: 1 },
        container: { direction: 'column', gap: 24, align: 'center' }
      },
      {
        id: 'services', parent: 'system', label: '服务层', nodes: ['0', '1', '2'],
        container: {
          direction: 'row', extent: 560, wrap: true, gap: 16,
          lineGap: 24, align: 'center', justify: 'space-between'
        }
      },
      {
        id: 'storage', parent: 'system', label: '数据层', nodes: ['3', '4'],
        container: { minWidth: 370, justify: 'center' }
      }
    ],
    links: [
      { id: 'cache', from: '0', to: '3' },
      { id: 'db', from: '2', to: '4' }
    ]
  }
})

const services = () => graph.group('services')
const system = () => graph.group('system')
const fields = ['direction', 'extent', 'gap', 'justify', 'align']
function sync() {
  const layout = services().container
  for (const key of fields) el(key).value = layout[key]
  el('wrap').checked = layout.wrap
  el('collapse').textContent = system().collapsed ? '展开系统' : '折叠系统'
  const { width, height } = system().bounds
  el('metrics').textContent = `外框 ${width} × ${height}　主轴 ${layout.extent}　间距 ${layout.gap}　网关高度 ${graph.node('0').height}　数据层 Y ${graph.node('3').y}`
}

for (const key of [...fields, 'wrap']) {
  el(key).onchange = ({ target }) => {
    const value = key === 'wrap' ? target.checked
      : target.type === 'range' ? target.valueAsNumber : target.value
    graph.setContainerLayout('services', { ...services().container, [key]: value })
    graph.fit()
  }
}
el('reverse').onclick = () => graph.reorderContainer('services', [...services().nodes].reverse())
el('collapse').onclick = () => graph.setGroupCollapsed('system', !system().collapsed)
el('undo').onclick = () => graph.undo()
el('redo').onclick = () => graph.redo()
el('fit').onclick = () => graph.fit()
graph.on('render:after', sync)
graph.fit()
sync()
