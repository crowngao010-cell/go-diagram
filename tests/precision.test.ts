import { createDiagram, DEFAULT_ALIGNMENT } from '../src'
import { createSnapSession } from '../src/editing/snap'
import { suite, test, eq, ok, throws } from './harness'

const data = () => ({
  nodes: [
    { id: 'a', x: 10, y: 10, width: 100, height: 50 },
    { id: 'b', x: 200, y: 110, width: 60, height: 60 },
    { id: 'c', x: 410, y: 50, width: 80, height: 40 }
  ], links: []
})
function selected() {
  const d = createDiagram({ data: data() })
  d.selectAll()
  return d
}

suite('精准排版', () => {
  test('锁定参照与单步撤销', () => {
    const d = selected()
    d.lockNode('a')
    const before = d.historySize
    ok(d.alignSelection('top', { reference: 'a' }).ok)
    eq(d.node('b').y, 10)
    eq(d.historySize, before + 1)
    d.undo()
    eq(d.node('b').y, 110)
    d.redo()
    eq(d.node('c').y, 10)
  })
  test('统一尺寸、重复命令和失效参照', () => {
    const d = selected()
    const command = { type: 'size', mode: 'both', reference: 'b' } as const
    ok(d.commands.check(command).ok)
    eq(d.historySize, 0)
    eq(d.commands.run(command).changed.length, 2)
    eq(d.node('a').width, 60)
    eq(d.node('c').height, 60)
    ok(!d.commands.run(command).ok)
    ok(!d.alignSelection('left', { reference: 'missing' }).ok)
    eq(d.historySize, 1)
  })
  test('固定间距与等中心距', () => {
    const d = selected()
    ok(!d.distributeSelection('x', { mode: 'gap', gap: -5 }).ok)
    ok(d.distributeSelection('x', { mode: 'gap', gap: 32 }).ok)
    eq(d.node('b').x, 142)
    eq(d.node('c').x, 234)
    d.undo()
    d.distributeSelection('x', { mode: 'centers' })
    eq(d.node('b').x, 225)
    eq(d.node('c').x, 410)
  })
  test('锁定和只读整笔拒绝', () => {
    const d = selected()
    d.lockNode('c')
    ok(!d.alignSelection('left', { reference: 'a' }).ok)
    eq(d.node('b').x, 200)
    d.setReadOnly(true)
    ok(!d.matchSelectionSize('width', { reference: 'c' }).ok)
  })
  test('按旋转后的边界对齐', () => {
    const d = selected()
    d.updateNode('a', { angle: 90 })
    d.alignSelection('left', { reference: 'a' })
    ok(Math.abs(d.node('b').x - 35) < 1e-6)
  })
  test('自动高度保护', () => {
    const graph = data()
    Object.assign(graph.nodes[2], { component: 'card' })
    const d = createDiagram({ data: graph, components: [{
      name: 'card', measure: 'height', mount() { throw Error('not mounted') }
    }] })
    d.selectAll()
    ok(!d.matchSelectionSize('height', { reference: 'a' }).ok)
    eq(d.node('b').height, 60)
  })
  test('多选按整体吸附，缩放与绕过', () => {
    const [a, b, c] = data().nodes
    const snap = createSnapSession([a, b], [c])
    for (const scale of [0.5, 1, 2]) {
      const raw = { x: 150 - 5 / scale, y: 0 }
      eq(snap(raw, DEFAULT_ALIGNMENT, scale).target.x, 150)
      eq(snap(raw, DEFAULT_ALIGNMENT, scale, true).target.x, raw.x)
    }
    throws(() => selected().setAlignment({ snapDistancePx: -1 }))
  })
  test('两个实例的排版配置和命令互相隔离', () => {
    const a = selected()
    const b = selected()
    a.setAlignment({ snapToNodes: true, snapDistancePx: 12 })
    a.matchSelectionSize('both', { reference: 'a' })
    eq(b.node('b').width, 60)
    ok(!b.alignment.snapToNodes)
    eq(b.historySize, 0)
    a.destroy()
    ok(b.alignSelection('top', { reference: 'a' }).ok)
  })
  test('等距吸附与标注', () => {
    const boxes = [0, 140, 315].map((x, id) => ({ id: String(id), x, y: 0, width: 100, height: 50 }))
    const snap = createSnapSession(boxes.slice(2), boxes.slice(0, 2))
    const result = snap({ x: -31, y: 0 }, { ...DEFAULT_ALIGNMENT, showSpacing: true }, 1)
    eq(result.target.x, -35)
    eq(result.guides.filter(g => g.distance === 40).length, 2)
  })
  test('取消手势保留重做栈', () => {
    const d = selected()
    d.node('a').x = 100
    d.undo()
    d.viewModel.beginGesture()
    d.viewModel.translateNodes({ x: 15, y: 20 })
    d.viewModel.cancelGesture()
    eq(d.node('a').x, 10)
    eq(d.historySize, 0)
    d.redo()
    eq(d.node('a').x, 100)
  })
  test('组合约束不产生部分写入', () => {
    const d = createDiagram({ data: { ...data(), groups: [{
      id: 'g', nodes: ['c'], bounds: { x: 400, y: 0, width: 140, height: 120 }
    }] } })
    d.selectAll()
    ok(!d.alignSelection('left', { reference: 'a' }).ok)
    eq(d.node('b').x, 200)
    eq(d.historySize, 0)
  })
})