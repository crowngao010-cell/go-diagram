import { suite, test, ok, eq, near, throws } from './harness'
import { DiagramViewModel, layoutFrame, portPoint, Shortcuts, transformNodes } from '../src/index'
import { linkRoute } from '../src/view/linkRenderer'
import { bridgePath } from '../src/view/bridges'
import { nodeCenter } from '../src/view/geometry'
import type { DiagramData } from '../src/index'

const data: DiagramData = {
  nodes: [
    { id: 'a', x: 0, y: 0, ports: [{ id: 'out', position: 'right', direction: 'out' }] },
    { id: 'b', x: 300, y: 0, ports: [{ id: 'in', position: 'left', direction: 'in', maxConnections: 1 }] },
    { id: 'c', x: 500, y: 0 }
  ],
  links: [],
  groups: [{ id: 'g', nodes: ['a','b'], padding: 10 }]
}
const edge = { id: 'edge', from: 'a', to: 'b', fromPort: 'out', toPort: 'in' }

suite('编辑器', () => {
  test('端口连接限额与重连撤销', () => {
    const vm = new DiagramViewModel(data)
    vm.addLink(edge)
    throws(() => vm.addLink({ ...edge, id: 'two', from: 'c', fromPort: undefined }))
    vm.updateLink('edge', { from: 'c', fromPort: undefined })
    eq(vm.getLink('edge')?.from, 'c')
    vm.undo()
    eq(vm.getLink('edge')?.fromPort, 'out')
    vm.validator = () => false
    throws(() => vm.updateLink('edge', { to: 'c', toPort: undefined }))
  })
  test('端口方向及缺失引用', () => {
    const vm = new DiagramViewModel(data)
    ok(!vm.canConnect({ id: 'x', from: 'b', fromPort: 'in', to: 'c' }))
    ok(!vm.canConnect({ ...edge, toPort: 'bad' }))
  })
  test('布局中间帧共享节点、端口和组合边界', () => {
    const frame = layoutFrame(data, new Map([['a',{ x: 100, y: 200 }]]), 0.5)
    const [a,b] = frame.nodes
    const path = linkRoute(edge, a, b, nodeCenter(a), nodeCenter(b), [])
    near(path.points[0].x, 190)
    near(path.points[0].y, 130)
    near(frame.groups![0].bounds!.x, 40)
    near(frame.groups![0].bounds!.height, 180)
    near(data.nodes[0].x, 0)
  })
  test('选区变换一次撤销，端口随旋转移动', () => {
    const vm = new DiagramViewModel(data)
    const [a,b] = vm.data.nodes
    vm.updateNodes(transformNodes([a,b], a, 'se', {x:0,y:0}, {x:140,y:60}))
    eq(b.width, 280)
    vm.undo()
    eq(vm.getNode('b')?.x, 300)
    near(portPoint({ ...data.nodes[0], angle: 90 }, a.ports![0]).y, 100)
  })
  test('自定义快捷键可卸载', () => {
    const keys = new Shortcuts()
    let count = 0
    const off = keys.register('Ctrl+D', () => count++)
    const input = { metaKey: true, key: 'd' } as KeyboardEvent
    keys.run(input)
    off()
    keys.run(input)
    eq(count, 1)
  })
  test('跨线桥只在内部交叉生成', () => {
    const path = bridgePath([{x:0,y:0},{x:100,y:0}], [[{x:50,y:-10},{x:50,y:20}]])
    ok(path.includes(' A 6 6'))
  })
})
