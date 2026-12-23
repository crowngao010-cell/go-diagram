import { createDiagram, type DiagramData } from '../src'
import { suite, test, ok, eq, throws } from './harness'

function data(): DiagramData {
  return {
    nodes: ['a', 'b', 'c', 'outside'].map((id, i) =>
      ({ id, x: 0, y: 0, width: 100, height: 40 + i * 10 })),
    groups: [
      { id: 'outer', nodes: [], padding: 10, bounds: { x: 50, y: 40, width: 1, height: 1 },
        container: { direction: 'column', gap: 20 } },
      { id: 'top', parent: 'outer', nodes: ['a', 'b'], padding: 10,
        container: { gap: 10, align: 'center' } },
      { id: 'bottom', parent: 'outer', nodes: ['c'], padding: 10, container: {} }
    ],
    links: [{ id: 'out', from: 'a', to: 'outside' }, { id: 'in', from: 'a', to: 'b' }]
  }
}

suite('声明式容器', () => {
  test('嵌套自适应与交叉轴居中', () => {
    const d = createDiagram({ data: data() })
    eq(d.node('a').x, 70)
    eq(d.node('b').x, 180)
    eq(d.node('a').y, 65)
    eq(d.node('c').y, 150)
    eq(d.group('outer').bounds?.width, 250)
    eq(d.group('outer').bounds?.height, 190)
    eq(d.historySize, 0)
  })
  test('组件尺寸变化传播至父级和兄弟，单步撤销', () => {
    const d = createDiagram({ data: data() })
    d.updateNode('a', { height: 90 })
    eq(d.node('c').y, 190)
    eq(d.group('outer').bounds?.height, 230)
    d.undo()
    eq(d.node('c').y, 150)
    d.redo()
    eq(d.node('c').y, 190)
  })
  test('换行、主轴分配和最小尺寸', () => {
    const d = createDiagram({ data: data() })
    d.setContainerLayout('top', { extent: 180, wrap: true, gap: 10, lineGap: 8, minWidth: 220 })
    eq(d.node('b').y, 108)
    eq(d.group('top').bounds?.width, 220)
    d.setContainerLayout('top', { extent: 300, justify: 'space-between' })
    eq(d.node('b').x, 270)
  })
  test('排序命令和无效输入', () => {
    const d = createDiagram({ data: data() })
    throws(() => d.reorderContainer('top', ['a', 'a']))
    throws(() => d.setContainerLayout('top', { wrap: true }))
    eq(d.historySize, 0)
    ok(d.reorderContainer('top', ['b', 'a']))
    eq(d.node('b').x, 70)
    d.undo()
    eq(d.node('b').x, 180)
  })
  test('父级折叠、隐藏与连线映射', () => {
    const d = createDiagram({ data: data() })
    d.setGroupCollapsed('outer', true)
    const graph = d.viewModel.getVisibleGraph()
    eq(graph.nodes.length, 2)
    eq(graph.links.length, 1)
    eq(graph.links[0].from, 'outer')
    d.setGroupCollapsed('outer', false)
    d.group('outer').hidden = true
    eq(d.viewModel.getVisibleGraph().nodes.length, 1)
  })
  test('根容器拖动、子项定位与锁定继承', () => {
    const d = createDiagram({ data: data() })
    d.viewModel.moveNode('a', 100, 110)
    eq(d.node('a').x, 70)
    d.viewModel.translateGroup('outer', { x: 25, y: 30 })
    eq(d.node('a').x, 95)
    d.group('outer').locked = true
    ok(!d.reorderContainer('top', ['b', 'a']))
    d.updateNode('a', { height: 200 })
    eq(d.node('a').height, 40)
  })
  test('重复归属和非法配置被拒绝', () => {
    const input = data()
    input.groups![2].nodes.push('a')
    throws(() => createDiagram({ data: input }))
    const d = createDiagram({ data: data() })
    throws(() => d.setContainerLayout('top', { gap: -1 }))
    eq(d.group('top').container?.gap, 10)
  })
  test('序列化和空容器保留', () => {
    const d = createDiagram({ data: data() })
    d.removeNode('c')
    const restored = createDiagram({ data: JSON.parse(d.toJSON()) })
    eq(restored.group('bottom').nodes.length, 0)
    eq(restored.node('b').x, 180)
    const empty = createDiagram({ data: {
      nodes: [], links: [], groups: [{ id: 'empty', nodes: [], container: {} }]
    } })
    const x = empty.group('empty').bounds!.x
    empty.viewModel.translateGroup('empty', { x: 30, y: 0 })
    eq(empty.group('empty').bounds!.x, x + 30)
  })
})