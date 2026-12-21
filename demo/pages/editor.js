import { Diagram } from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'editor', title: '连接与变换' })

function device(id, text, x, y) {
  return {
    id, text, x, y, fill: '#184862', radius: 12,
    ports: [
      { id: 'in', position: 'left', direction: 'in', type: 'data', maxConnections: 1, color: '#059669' },
      { id: 'out', position: 'right', direction: 'out', type: 'data', color: '#0284c7' }
    ]
  }
}

const data = {
  nodes: [
    device('a', '订单服务', 40, 50), device('b', '库存服务', 40, 310),
    device('c', '事件队列', 460, 50), device('d', '审计日志', 460, 310),
    device('e', '数据仓库', 760, 180)
  ],
  links: [
    { id: 'ad', from: 'a', to: 'd', fromPort: 'out', toPort: 'in', arrow: 'end', stroke: '#64748b' },
    { id: 'bc', from: 'b', to: 'c', fromPort: 'out', toPort: 'in', bridge: true, arrow: 'end', stroke: '#0284c7' }
  ],
  groups: [{ id: 'services', label: '业务服务', nodes: ['a', 'b'], padding: 40 }]
}
const diagram = new Diagram('#stage', data)
diagram.setGrid(true)
diagram.setTransitionDuration(900)
diagram.shortcuts.register('Ctrl+D', () => {
  diagram.copy()
  diagram.paste()
})
let grid = false
document.querySelector('#layout').onclick = () => {
  grid = !grid
  diagram.layout(grid ? 'grid' : 'circular', { spacing: grid ? 90 : 260 })
  diagram.fit()
}
document.querySelector('#color').onclick = () => diagram.updateSelection({ fill: '#7c3aed' })
document.querySelector('#undo').onclick = () => diagram.undo()
document.querySelector('#redo').onclick = () => diagram.redo()
document.querySelector('#reset').onclick = () => {
  diagram.load(data)
  diagram.fit()
}
diagram.fit()
