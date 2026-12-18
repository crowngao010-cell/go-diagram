import { suite, test, ok, eq, installDOM, El } from './harness'
import {
  computeGroupBounds, clampNodeToBounds, groupOfNode, refreshGroups, translateBounds,
  groupChainOfNode, innermostGroupOfNode, intersectBounds, constraintBounds,
  childGroups, groupDescendants
} from '../src/model/group'
import { visibleGraph, collapsedNode } from '../src/model/visible'
import { renderGroup } from '../src/view/groupRenderer'
import { themes } from '../src/theme/Theme'
import type { DiagramData } from '../src/model/types'

const base = (): DiagramData => ({
  nodes: [
    { id: 'a', x: 100, y: 100, width: 100, height: 50 },
    { id: 'b', x: 250, y: 100, width: 100, height: 50 },
    { id: 'c', x: 600, y: 100, width: 100, height: 50 },
    { id: 'd', x: 260, y: 160, width: 80, height: 40 }
  ],
  links: [{ id: 'ab', from: 'a', to: 'b' }, { id: 'bc', from: 'b', to: 'c' }, { id: 'ac', from: 'a', to: 'c' }],
  groups: [{ id: 'g1', label: '组一', nodes: ['a', 'b'], padding: 20 }]
})

suite('组合几何与嵌套', () => {
  test('边界 = 成员包围盒 + padding', () => {
    const d = base()
    const b = computeGroupBounds(d, d.groups![0])
    ok(b.x === 80 && b.y === 80 && b.width === 290 && b.height === 90)
  })
  test('clampNodeToBounds 钳制坐标', () => {
    const d = base(), b = computeGroupBounds(d, d.groups![0])
    eq(clampNodeToBounds(d.nodes[0], b, 9999, 9999).x, 270)
    eq(clampNodeToBounds(d.nodes[0], b, 9999, 9999).y, 120)
    eq(clampNodeToBounds(d.nodes[0], b, -999, -999).x, 80)
  })
  test('refreshGroups 默认保留显式边界，recompute 强制重算', () => {
    const d = base()
    d.groups![0].bounds = { x: 0, y: 0, width: 500, height: 400 }
    refreshGroups(d); eq(d.groups![0].bounds!.width, 500)
    refreshGroups(d, true); eq(d.groups![0].bounds!.width, 290)
  })
  test('refreshGroups 剔除失效组合与成员', () => {
    const d = base()
    d.groups!.push({ id: 'ghost', nodes: ['unknown'] })
    d.groups![0].nodes.push('unknown')
    refreshGroups(d)
    eq(d.groups!.length, 1)
    eq(d.groups![0].nodes.length, 2)
  })
  test('translateBounds 平移边界', () => {
    const b = translateBounds({ x: 1, y: 2, width: 3, height: 4 }, { x: 10, y: 20 })
    ok(b.x === 11 && b.y === 22 && b.width === 3)
  })
  test('intersectBounds 取交集', () => {
    const b = intersectBounds({ x: 0, y: 0, width: 100, height: 100 }, { x: 50, y: 20, width: 100, height: 30 })
    ok(b.x === 50 && b.y === 20 && b.width === 50 && b.height === 30)
  })
  test('嵌套组合链与最内层', () => {
    const d = base()
    d.groups!.push({ id: 'inner', nodes: ['a'], parent: 'g1', padding: 4 })
    eq(groupChainOfNode(d, 'a').map(g => g.id).join(','), 'inner,g1')
    eq(innermostGroupOfNode(d, 'a')!.id, 'inner')
    eq(groupOfNode(d, 'a')!.id, 'g1')
    eq(childGroups(d, 'g1')[0].id, 'inner')
    eq(groupDescendants(d, 'g1').join(','), 'inner')
  })
  test('constraintBounds 为祖先边界交集', () => {
    const d = base()
    d.groups!.push({ id: 'inner', nodes: ['a'], parent: 'g1', padding: 4 })
    const b = constraintBounds(d, 'a')!
    const inner = computeGroupBounds(d, d.groups![1])
    ok(b.x >= inner.x && b.width <= inner.width)
  })
})

suite('组合折叠与渲染', () => {
  test('collapsedNode 用边界作为节点尺寸', () => {
    const d = base()
    const b = computeGroupBounds(d, d.groups![0])
    const n = collapsedNode(d.groups![0], b, 2)
    eq(n.width, 290); eq(n.height, 90); eq(n.text, '组一')
    ok((n.ariaLabel ?? '').includes('已折叠'))
  })
  test('visibleGraph 折叠时重映射 / 去重 / 丢弃内部边', () => {
    const d = base()
    d.groups![0].collapsed = true
    const v = visibleGraph(d)
    eq(v.collapsed.length, 1)
    eq(v.nodes.length, 3)
    ok(v.nodes.some(n => n.id === 'g1'))
    eq(v.links.length, 1)
    eq(v.links[0].from, 'g1')
    eq(v.links[0].to, 'c')
    eq(v.links[0].id.startsWith('collapsed-'), true)
  })
  test('visibleGraph 无折叠时复用原数组', () => {
    const d = base()
    const v = visibleGraph(d)
    eq(v.nodes, d.nodes)
    eq(v.links, d.links)
  })
  test('renderGroup 输出虚线框 / 把手 / 标题', () => {
    installDOM()
    const d = base()
    const g = new El('g')
    renderGroup(g as any, d.groups![0], computeGroupBounds(d, d.groups![0]))
    const frame = g.children[0]
    eq(frame.dataset.groupId, 'g1')
    eq(frame.children.filter(c => c.attrs['data-group-handle'] === 'g1').length, 2)
    eq(frame.children[0].attrs['stroke-dasharray'], '7 4')
    ok(frame.children.some(c => c.tag === 'text' && c.textContent === '组一'))
    ok(frame.children.some(c => c.attrs['data-group-toggle'] === 'g1'))
  })
  test('主题切换改变组合配色', () => {
    installDOM()
    const d = base()
    const g = new El('g')
    themes.setActive('dark')
    renderGroup(g as any, d.groups![0], computeGroupBounds(d, d.groups![0]))
    eq(g.children[0].children[0].attrs.fill, 'rgba(56,189,248,0.05)')
    themes.setActive('light')
  })
})
