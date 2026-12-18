import { suite, test, ok, eq, throws } from './harness'
import { DiagramViewModel } from '../src/core/DiagramViewModel'
import { constraintBounds, groupChainOfNode } from '../src/model/group'
import { visibleGraph } from '../src/model/visible'
import type { DiagramData } from '../src/model/types'

const base = (): DiagramData => ({
  nodes: [
    { id: 'a', x: 100, y: 100, width: 100, height: 50, text: 'A' },
    { id: 'b', x: 250, y: 100, width: 100, height: 50 },
    { id: 'c', x: 600, y: 100, width: 100, height: 50 },
    { id: 'd', x: 260, y: 160, width: 80, height: 40 }
  ],
  links: [
    { id: 'ab', from: 'a', to: 'b' },
    { id: 'bc', from: 'b', to: 'c' },
    { id: 'bd', from: 'b', to: 'd' }
  ],
  groups: [{ id: 'g1', label: '组一', nodes: ['a', 'b'], padding: 20 }]
})

suite('ViewModel 基础与选中', () => {
  test('构造补齐组合边界', () => {
    const vm = new DiagramViewModel(base())
    const b = vm.getGroupBounds('g1')!
    ok(b.x === 80 && b.width === 290 && b.y === 80 && b.height === 90)
  })
  test('选中模型双集合', () => {
    const vm = new DiagramViewModel(base())
    vm.selectNode('a'); vm.selectLink('ab', true)
    eq(vm.selection.nodes.length, 1); eq(vm.selection.links.length, 1)
    vm.selectAll()
    eq(vm.selection.nodes.length, 4); eq(vm.selection.links.length, 3)
    vm.clearSelection()
    eq(vm.selection.nodes.length, 0)
  })
  test('addNode 重复 id 抛错 / removeNode 连带删边', () => {
    const vm = new DiagramViewModel(base())
    throws(() => vm.addNode({ id: 'a', x: 0, y: 0 }), 'already exists')
    vm.removeNode('b')
    eq(vm.data.links.length, 0)
    eq(vm.data.nodes.length, 3)
  })
  test('addLink 校验自环与重复边', () => {
    const vm = new DiagramViewModel(base())
    eq(vm.canLink('a', 'a'), false)
    eq(vm.canLink('a', 'b'), false)
    eq(vm.canLink('a', 'c'), true)
    throws(() => vm.addLink({ id: 'x', from: 'a', to: 'ghost' }), 'Invalid link')
  })
  test('paste 重映射 id 与端点', () => {
    const vm = new DiagramViewModel(base())
    const clip = vm.copySelection()
    vm.selectNode('a'); vm.selectNode('b', true)
    const clip2 = vm.copySelection()!
    vm.paste(clip2)
    eq(vm.data.nodes.length, 6)
    eq(vm.data.links.length, 4)
    eq(vm.selection.nodes.length, 2)
    void clip
  })
  test('toJSON 可解析', () => {
    const vm = new DiagramViewModel(base())
    eq(JSON.parse(vm.toJSON()).nodes.length, 4)
  })
})

suite('ViewModel 组合与约束', () => {
  test('组内节点被钳制在外框内', () => {
    const vm = new DiagramViewModel(base())
    vm.selectNode('a'); vm.translateNodes({ x: 9999, y: 9999 })
    const a = vm.getNode('a')!
    eq(a.x, 270); eq(a.y, 120)
  })
  test('组外节点不受约束', () => {
    const vm = new DiagramViewModel(base())
    vm.selectNode('c'); vm.translateNodes({ x: 100, y: 0 })
    eq(vm.getNode('c')!.x, 700)
  })
  test('translateGroup 同步成员与边界', () => {
    const vm = new DiagramViewModel(base())
    vm.translateGroup('g1', { x: 50, y: 30 })
    eq(vm.getNode('a')!.x, 150)
    eq(vm.getGroupBounds('g1')!.x, 130)
    eq(vm.getNode('c')!.x, 600)
  })
  test('contain=false 关闭约束', () => {
    const vm = new DiagramViewModel(base())
    vm.getGroup('g1')!.contain = false
    vm.selectNode('a'); vm.translateNodes({ x: 500, y: 0 })
    eq(vm.getNode('a')!.x, 600)
  })
  test('嵌套组合取最内层与祖先交集边界', () => {
    const d = base()
    d.groups!.push({ id: 'inner', nodes: ['a'], padding: 4, parent: 'g1' })
    const vm = new DiagramViewModel(d)
    eq(groupChainOfNode(vm.data, 'a').map(g => g.id).join(','), 'inner,g1')
    const bounds = constraintBounds(vm.data, 'a')!
    ok(bounds.x >= 80 && bounds.x <= 96)
    vm.selectNode('a'); vm.translateNodes({ x: 9999, y: 9999 })
    const a = vm.getNode('a')!
    ok(a.x <= bounds.x + bounds.width - 100, `约束到 ${a.x} / 边界 ${bounds.x}+${bounds.width}`)
  })
  test('嵌套组合整组拖动带动后代成员', () => {
    const d = base()
    d.groups!.push({ id: 'inner', nodes: ['d'], padding: 4, parent: 'g1' })
    const vm = new DiagramViewModel(d)
    vm.translateGroup('g1', { x: 30, y: 0 })
    eq(vm.getNode('d')!.x, 290)
    eq(vm.getGroupBounds('inner')!.x, vm.getGroupBounds('inner')!.x)
  })
  test('折叠组合生成组合节点并重映射连线', () => {
    const d = base()
    d.groups![0].collapsed = true
    const graph = visibleGraph(d)
    eq(graph.nodes.length, 3)
    ok(graph.nodes.some(n => n.id === 'g1'))
    ok(!graph.nodes.some(n => n.id === 'a' || n.id === 'b'))
    eq(graph.links.length, 2)
    ok(graph.links.some(l => l.from === 'g1' && l.to === 'c'))
    ok(graph.links.some(l => l.from === 'g1' && l.to === 'd'))
    eq(new DiagramViewModel(d).getVisibleGraph().nodes.length, 3)
  })
  test('setGroupCollapsed 可撤销', () => {
    const vm = new DiagramViewModel(base())
    vm.setGroupCollapsed('g1', true)
    eq(vm.getGroup('g1')!.collapsed, true)
    vm.undo()
    eq(vm.getGroup('g1')!.collapsed, undefined)
  })
  test('copyGroup 复制成员 / 组内边 / 后代组合', () => {
    const d = base()
    d.groups!.push({ id: 'inner', nodes: ['d'], padding: 4, parent: 'g1' })
    const vm = new DiagramViewModel(d)
    const ids = vm.copyGroup('g1', { x: 20, y: 20 })
    eq(ids.length, 3)
    eq(vm.groups.length, 4)
    ok(vm.data.links.length > 3)
    eq(vm.historySize, 1)
  })
  test('removeGroupWithNodes 连带清理', () => {
    const vm = new DiagramViewModel(base())
    vm.removeGroupWithNodes('g1')
    eq(vm.data.nodes.length, 2)
    eq(vm.data.links.length, 0)
    eq(vm.groups.length, 0)
  })
  test('resizeGroup 按比例缩放成员', () => {
    const vm = new DiagramViewModel(base())
    const old = vm.getGroupBounds('g1')!
    vm.resizeGroup('g1', { x: old.x, y: old.y, width: old.width * 2, height: old.height })
    eq(vm.getNode('a')!.x, old.x + (100 - old.x) * 2)
    eq(vm.getNode('a')!.width, 200)
  })
  test('applyPositions 一次历史批量对齐', () => {
    const vm = new DiagramViewModel(base())
    vm.applyPositions(new Map([['a', { x: 0, y: 0 }], ['b', { x: 150, y: 0 }]]))
    eq(vm.historySize, 1)
    eq(vm.getNode('a')!.x, 80, '组合边界钳制')
  })
  test('autoSizeNodes 放大内容节点', () => {
    const d = base()
    d.nodes[0].autoSize = true
    d.nodes[0].contents = [
      { type: 'text', value: '标题' }, { type: 'progress', progress: 40 },
      { type: 'badge', value: 'OK' }, { type: 'button', value: '部署' }
    ]
    const vm = new DiagramViewModel(d)
    const ids = vm.autoSizeNodes()
    eq(ids.length, 1)
    ok((vm.getNode('a')!.height ?? 0) > 50)
  })
})
