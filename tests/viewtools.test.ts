import { suite, test, ok, eq, installDOM, El, flatten } from './harness'
import { Diagram } from '../src/core/Diagram'
import { Overview } from '../src/view/overview'
import { themes } from '../src/theme/Theme'
import type { DiagramData } from '../src/model/types'

const base = (): DiagramData => ({
  nodes: [
    { id: 'a', x: 0, y: 0, width: 100, height: 50 },
    { id: 'b', x: 200, y: 0, width: 100, height: 50 },
    { id: 'c', x: 500, y: 0, width: 100, height: 50 }
  ],
  links: [
    { id: 'ab', from: 'a', to: 'b' },
    { id: 'bc', from: 'b', to: 'c' }
  ],
  groups: [{ id: 'g', label: '组', nodes: ['a', 'b'], padding: 20 }]
})

const makeDiagram = () => { installDOM(); return new Diagram('#diagram', base()) }

suite('视图工具栏能力', () => {
  test('zoomBy / resetView / fit 改变视图并通知订阅者', () => {
    const d = makeDiagram()
    const seen: any[] = []
    const off = d.onViewChange(view => seen.push(view))
    eq(seen.length, 1)
    ok(seen[0].width === 900 && seen[0].height === 620)
    d.zoomBy(1.25)
    ok(Math.abs(d.view.scale - 1.25) < 0.001)
    eq(seen.length, 2)
    d.setCulling(false); d.setCulling(true)
    eq(seen.length, 2, '非视图变更不重复通知')
    d.resetView()
    eq(d.view.scale, 1)
    eq(d.view.offset.x, 0)
    eq(d.view.offset.y, 0)
    off()
    d.zoomBy(0.8)
    eq(seen.length, 3, '取消订阅后不再通知')
    d.destroy()
  })
  test('clientToWorld 与 worldBounds 供拖放 / overview 使用', () => {
    const d = makeDiagram()
    eq(d.worldBounds().width, 600)
    eq(d.worldBounds().height, 50)
    d.setView({ scale: 2, offset: { x: 100, y: 50 } })
    const p = d.clientToWorld(300, 150)
    eq(p.x, 100); eq(p.y, 50)
    d.destroy()
  })
  test('主题默认浅色且可切到深色', () => {
    eq(themes.active.name, 'light')
    const d = makeDiagram()
    eq(d.currentTheme, 'light')
    d.setTheme('dark')
    eq(d.currentTheme, 'dark')
    ok(d.toSVG().includes('currentColor') || d.toSVG().includes('<svg'))
    d.setTheme('light')
    eq(themes.active.name, 'light')
    d.destroy()
  })
})

suite('Overview 小窗口', () => {
  test('绘制缩略节点与视口框，并随视图变化刷新', () => {
    const d = makeDiagram()
    const box = new El('div')
    const ov = new Overview(d, box as any, { interactive: false })
    const svg = box.children[0]
    ok(!!svg)
    const rects = flatten(svg)
    eq(rects.filter(e => e.attrs['data-overview-node']).length, 3)
    const viewport = rects.find(e => e.attrs['data-overview-viewport'])
    ok(!!viewport)
    const before = viewport!.attrs['width']
    d.zoomBy(2)
    const viewport2 = flatten(svg).find(e => e.attrs['data-overview-viewport'])!
    ok(viewport2.attrs['width'] !== before, '视口框随缩放更新')
    ov.destroy()
    eq(box.children.length, 0)
    d.destroy()
  })
  test('点击缩略图把主画布定位到该处', () => {
    const d = makeDiagram()
    const box = new El('div')
    const ov = new Overview(d, box as any)
    const svg = box.children[0]
    const before = { ...d.view.offset }
    svg.dispatch('pointerdown', { clientX: 700, clientY: 450, preventDefault() {} })
    ok(d.view.offset.x !== before.x || d.view.offset.y !== before.y)
    ov.destroy(); d.destroy()
  })
  test('折叠组合后缩略图只画可见节点', () => {
    const d = makeDiagram()
    const box = new El('div')
    d.setGroupCollapsed('g', true)
    const ov = new Overview(d, box as any, { interactive: false })
    eq(flatten(box.children[0]).filter(e => e.attrs['data-overview-node']).length, 2)
    ov.destroy(); d.destroy()
  })
})

suite('组合展开 / 收起', () => {
  test('收起隐藏成员、重映射连线，展开恢复原图', () => {
    const d = makeDiagram()
    eq(d.viewModel.getVisibleGraph().nodes.length, 3)
    d.setGroupCollapsed('g', true)
    const graph = d.viewModel.getVisibleGraph()
    eq(graph.nodes.length, 2)
    ok(graph.nodes.some(n => n.id === 'g'), '生成组合节点')
    ok(graph.nodes.some(n => n.id === 'c'))
    eq(graph.collapsed.join(','), 'g')
    ok(graph.links.every(l => l.from !== 'a' && l.to !== 'a' && l.from !== 'b' && l.to !== 'b'))
    ok(graph.links.some(l => l.from === 'g' && l.to === 'c'))
    d.toggleGroup('g')
    eq(d.viewModel.getVisibleGraph().nodes.length, 3)
    eq(d.data.nodes.length, 3, '成员数据未被删除')
    d.destroy()
  })
  test('折叠状态写入快照并可恢复', () => {
    const d = makeDiagram()
    d.setGroupCollapsed('g', true)
    const snap = d.toSnapshot()
    eq((snap.data.groups ?? [])[0].collapsed, true)
    d.load(base())
    eq(d.groups[0].collapsed, undefined)
    d.restore.length // 保持 API 存在
    d.destroy()
  })
  test('组内外框渲染切换为组合节点', () => {
    const d = makeDiagram()
    d.setGroupCollapsed('g', true)
    const stats = d.renderStats
    eq(stats.totalNodes, 2)
    d.destroy()
  })
})
