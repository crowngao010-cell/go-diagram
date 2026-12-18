import { suite, test, ok, eq, installDOM, El, flatten } from './harness'
import { Diagram } from '../src/core/Diagram'
import {
  computeGroupBounds, clampNodeToBounds, groupOfNode, refreshGroups, translateBounds,
  groupChainOfNode, innermostGroupOfNode, intersectBounds, constraintBounds,
  childGroups, groupDescendants
} from '../src/model/group'
import { visibleGraph, collapsedNode, collapsedSize, COLLAPSED_NODE_HEIGHT } from '../src/model/visible'
import { renderGroup, renderGroupSwitch } from '../src/view/groupRenderer'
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
  test('collapsedNode 收紧为紧凑卡片并居中于原外框', () => {
    const d = base()
    const b = computeGroupBounds(d, d.groups![0])
    const n = collapsedNode(d.groups![0], b, 2)
    ok('折叠卡片明显小于原外框', n.width! < b.width / 2 && n.height! < b.height)
    eq(n.height, COLLAPSED_NODE_HEIGHT)
    eq(n.x! + n.width! / 2, b.x + b.width / 2, '水平居中')
    eq(n.y! + n.height! / 2, b.y + b.height / 2, '垂直居中')
    ok('卡片带展开标记、标题与成员数', (n.text ?? '').includes('▸') && (n.text ?? '').includes('组一') && (n.text ?? '').endsWith('2'))
    ok((n.ariaLabel ?? '').includes('双击展开'))
  })
  test('折叠卡片尺寸按标题自适应且有上下限', () => {
    const small = collapsedSize('A', 1)
    const long = collapsedSize('非常非常长的组合标题用于验证宽度上限与截断', 20)
    ok('短标题取最小宽度', small.width >= 108 && small.width < long.width)
    ok('长标题不超过上限', long.width <= 240)
    eq(long.height, COLLAPSED_NODE_HEIGHT)
    ok(long.text.includes('▸') && long.text.endsWith('20'))
  })
  test('visibleGraph 折叠节点紧凑，展开后外框边界与成员原样恢复', () => {
    const d = base()
    const b = computeGroupBounds(d, d.groups![0])
    const before = d.nodes.map(n => `${n.id}:${n.x},${n.y}`).join('|')
    d.groups![0].collapsed = true
    const node = visibleGraph(d).nodes.find(n => n.id === 'g1')!
    ok('折叠后节点小于原边界', node.width! < b.width && node.height! < b.height)
    d.groups![0].collapsed = false
    eq(d.groups![0].bounds, undefined, '折叠未改写持久化边界')
    eq(visibleGraph(d).nodes, d.nodes, '展开后复用原节点数组')
    eq(d.nodes.map(n => `${n.id}:${n.x},${n.y}`).join('|'), before, '成员坐标未改动')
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
  test('折叠卡片可双击展开、拖动平移整组，展开后标记随节点消失', () => {
    const env = installDOM()
    const d = new Diagram('#diagram', base())
    d.setGroupCollapsed('g1', true)
    const tree = () => flatten(env.document.querySelector('#diagram').children[0])
    const card = tree().find(e => e.dataset.nodeId === 'g1')
    ok(!!card, '折叠卡片已绘制')
    eq(card!.attrs['data-group-toggle'], 'g1')
    eq(card!.attrs['data-group-handle'], 'g1')
    const switchButton = tree().find(e => e.attrs['data-group-switch'] === 'g1')
    ok(!!switchButton, '折叠卡片右上角也带展开快捷按钮')
    eq(switchButton!.children.find(c => c.tag === 'text')!.textContent, '+')
    d.setGroupCollapsed('g1', false)
    ok(!tree().some(e => e.dataset.nodeId === 'g1' && e.attrs['data-group-toggle']), '展开后折叠卡片消失')
    ok(!tree().some(e => e.attrs['data-group-switch'] === 'g1' && e.children.some(c => c.textContent === '+')), '展开后 + 角标消失')
    d.destroy()
  })
  test('visibleGraph 无折叠时复用原数组', () => {
    const d = base()
    const v = visibleGraph(d)
    eq(v.nodes, d.nodes)
    eq(v.links, d.links)
  })
  test('renderGroup 输出虚线框 / 把手 / 标题 / 右上角快捷按钮', () => {
    installDOM()
    const d = base()
    const g = new El('g')
    const bounds = computeGroupBounds(d, d.groups![0])
    renderGroup(g as any, d.groups![0], bounds)
    const frame = g.children[0]
    eq(frame.dataset.groupId, 'g1')
    eq(frame.children.filter(c => c.attrs['data-group-handle'] === 'g1').length, 2)
    eq(frame.children[0].attrs['stroke-dasharray'], '7 4')
    ok(frame.children.some(c => c.tag === 'text' && c.textContent === '组一'))
    ok(frame.children.some(c => c.attrs['data-group-toggle'] === 'g1'))
    const button = frame.children.find(c => c.attrs['data-group-switch'] === 'g1')
    ok(!!button, '右上角快捷按钮存在')
    eq(button!.children.find(c => c.tag === 'text')!.textContent, '−', '展开态显示收起符号')
    ok(button!.attrs.transform.includes(`translate(${bounds.x + bounds.width} ${bounds.y})`), '锚定组合右上角')
    ok(Number(button!.children[0].attrs.x) < 0 && Number(button!.children[0].attrs.y) < 0, '按钮在右上角外侧偏移')
    eq(button!.children[0].attrs.width, '20', '屏幕像素尺寸恒定')
    ok(!button!.attrs['data-group-handle'], '快捷按钮不参与整组拖动')
  })
  test('快捷按钮用反向缩放抵消画布缩放', () => {
    installDOM()
    const d = base()
    const g = new El('g')
    renderGroup(g as any, d.groups![0], computeGroupBounds(d, d.groups![0]), 0.4)
    const button = g.children[0].children.find(c => c.attrs['data-group-switch'] === 'g1')!
    ok(button.attrs.transform.includes('scale(2.5)'), 'scale(1/0.4) 抵消画布缩放')
    eq(button.children[0].attrs.width, '20', '按钮仍为 20 屏幕像素')
  })
  test('renderGroupSwitch 折叠态显示展开符号', () => {
    installDOM()
    const g = new El('g')
    const button = renderGroupSwitch(g as any, { id: 'g1', x: 10, y: 20, size: 16, expanded: false })
    eq(button, g.children[0])
    eq(button.children.find(c => c.tag === 'text')!.textContent, '+')
    eq(button.children[0].attrs.width, '16')
    ok((button.children.find(c => c.tag === 'title')!.textContent ?? '').includes('展开'))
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
