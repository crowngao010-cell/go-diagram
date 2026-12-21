import { suite, test, ok, eq, throws } from './harness'
import { layouts, GridLayout, CircularLayout, ConcentricLayout, TreeLayout, LayeredDigraphLayout, ForceDirectedLayout } from '../src/layout/Layout'
import type { DiagramData } from '../src/model/types'

const data = (): DiagramData => ({
  nodes: Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, x: 0, y: 0, width: 120, height: 60 })),
  links: [
    { id: 'l1', from: 'n0', to: 'n1' }, { id: 'l2', from: 'n0', to: 'n2' },
    { id: 'l3', from: 'n1', to: 'n3' }, { id: 'l4', from: 'n2', to: 'n4' },
    { id: 'l5', from: 'n3', to: 'n5' }, { id: 'l6', from: 'n4', to: 'n5' },
    { id: 'l7', from: 'n5', to: 'n6' }, { id: 'l8', from: 'n6', to: 'n0' }
  ]
})

suite('布局注册表与内置布局', () => {
  test('内置布局齐备', () => {
    for (const name of ['tree', 'layered', 'force', 'circular', 'concentric', 'grid']) ok(layouts.has(name), name)
    eq(layouts.size, 6)
  })
  test('Tree / Layered / Force / Circular / Grid 均返回全部节点有限坐标', () => {
    for (const name of layouts.names()) {
      const result = layouts.arrange(name, data(), { spacing: 50, iterations: 20 })
      eq(result.size, 12, `${name} 节点数`)
      ok([...result.values()].every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), `${name} 坐标有限`)
    }
  })
  test('Grid 按列最大宽 / 行最大高累加且支持 columns', () => {
    const d: DiagramData = { nodes: [
      { id: 'a', x: 0, y: 0, width: 200, height: 40 },
      { id: 'b', x: 0, y: 0, width: 100, height: 80 },
      { id: 'c', x: 0, y: 0, width: 100, height: 40 }
    ], links: [] }
    const r = new GridLayout().arrange(d, { spacing: 20, columns: 2 })
    eq(r.get('a')!.x, 0); eq(r.get('b')!.x, 220); eq(r.get('c')!.x, 50)
    eq(r.get('c')!.y, 100)
  })
  test('Circular 均匀分布在圆周', () => {
    const r = new CircularLayout().arrange(data(), { spacing: 400 })
    const p0 = r.get('n0')!, p6 = r.get('n6')!
    // 布局返回的是左上角，节点中心需补回半宽/半高
    const c0 = Math.hypot(p0.x + 60 - 400, p0.y + 30 - 400)
    const c6 = Math.hypot(p6.x + 60 - 400, p6.y + 30 - 400)
    ok(Math.abs(c0 - 400) < 0.01 && Math.abs(c6 - 400) < 0.01, '节点中心等距落在圆周')
  })
  test('Layered 处理环路不递归爆栈', () => {
    const r = new LayeredDigraphLayout().arrange(data(), { spacing: 40, iterations: 4 })
    eq(r.size, 12)
    ok(new Set([...r.values()].map(p => Math.round(p.y))).size > 1)
  })
  test('Force 迭代收敛且坐标有限', () => {
    const r = new ForceDirectedLayout().arrange(data(), { spacing: 120, iterations: 30, maxExtent: 900 })
    eq(r.size, 12)
    ok([...r.values()].every(p => Math.abs(p.x) < 5000 && Math.abs(p.y) < 5000))
  })
  test('registerAs 注册自定义布局并可注销', () => {
    layouts.registerAs('t:custom', (_d, options) => {
      const gap = options?.spacing ?? 10
      return new Map([['n0', { x: gap, y: gap }]])
    }, { label: '测试布局' })
    ok(layouts.has('t:custom'))
    eq(layouts.get('t:custom')!.label, '测试布局')
    eq(layouts.arrange('t:custom', data(), { spacing: 33 }).get('n0')!.x, 33)
    ok(layouts.unregister('t:custom'))
    ok(!layouts.has('t:custom'))
  })
  test('内置布局不可注销', () => eq(layouts.unregister('grid'), false))
  test('未知名 arrange 抛出带可用列表的错误', () => throws(() => layouts.arrange('nope', data()), '可用布局'))
  test('asLayout 包装为 Layout 对象', () => {
    const layout = layouts.asLayout('tree')
    eq(layout.arrange(data(), { spacing: 30 }).size, 12)
  })
  test('TreeLayout 层级排布', () => {
    const r = new TreeLayout().arrange(data(), { spacing: 60 })
    ok([...r.values()].every(p => Number.isFinite(p.x)))
  })
})

suite('同心圆布局', () => {
  const chain = (): DiagramData => ({
    nodes: [
      { id: 'root', x: 0, y: 0, width: 120, height: 60 },
      { id: 'a', x: 0, y: 0, width: 120, height: 60 },
      { id: 'b', x: 0, y: 0, width: 120, height: 60 },
      { id: 'c', x: 0, y: 0, width: 120, height: 60 },
      { id: 'd', x: 0, y: 0, width: 120, height: 60 }
    ],
    links: [
      { id: '1', from: 'root', to: 'a' }, { id: '2', from: 'root', to: 'b' },
      { id: '3', from: 'a', to: 'c' }, { id: '4', from: 'b', to: 'd' }
    ],
    groups: [{ id: 'g', label: '组', nodes: ['c', 'd'] }]
  })
  const centerOf = (p: { x: number; y: number }) => ({ x: p.x + 60, y: p.y + 30 })

  test('注册为内置布局且不可注销', () => {
    ok(layouts.has('concentric'))
    eq(layouts.get('concentric')!.builtin, true)
    eq(layouts.unregister('concentric'), false)
  })
  test('depth 分环：根节点落在内环，叶节点在外环且同环等半径', () => {
    const d = chain()
    const r = layouts.arrange('concentric', d, { ringBy: 'depth', spacing: 180, center: { x: 500, y: 500 } })
    eq(r.size, 5)
    const radius = (id: string) => Math.hypot(centerOf(r.get(id)!).x - 500, centerOf(r.get(id)!).y - 500)
    const rRoot = radius('root'), rA = radius('a'), rC = radius('c')
    ok(rRoot < rA && rA < rC, `内到外半径递增：${rRoot}/${rA}/${rC}`)
    ok(Math.abs(rA - radius('b')) < 0.01, '同深度同环')
    ok(Math.abs(rC - radius('d')) < 0.01, '同深度同环')
    ok([...r.values()].every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
  })
  test('degree 分环：连接度数高的节点更靠内', () => {
    const d = chain()
    const r = layouts.arrange('concentric', d, { ringBy: 'degree', spacing: 200, center: { x: 500, y: 500 } })
    const radius = (id: string) => Math.hypot(centerOf(r.get(id)!).x - 500, centerOf(r.get(id)!).y - 500)
    ok(radius('root') < radius('c'))
    eq(r.size, 5)
  })
  test('group 分环与 even 均匀分环均返回全部节点', () => {
    for (const ringBy of ['group', 'even'] as const) {
      const r = layouts.arrange('concentric', chain(), { ringBy, spacing: 150, maxPerRing: 2 })
      eq(r.size, 5, ringBy)
      ok([...r.values()].every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), ringBy)
    }
  })
  test('单一节点 / 空图不产生 NaN', () => {
    eq(new ConcentricLayout().arrange({ nodes: [], links: [] }).size, 0)
    const one = new ConcentricLayout().arrange({ nodes: [{ id: 'x', x: 0, y: 0 }], links: [] })
    eq(one.size, 1)
    ok(Number.isFinite(one.get('x')!.x))
  })
  test('大图同心圆半径自适应且不重叠', () => {
    const big: DiagramData = {
      nodes: Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, x: 0, y: 0, width: 120, height: 60 })),
      links: Array.from({ length: 59 }, (_, i) => ({ id: `l${i}`, from: `n${i}`, to: `n${i + 1}` }))
    }
    const r = layouts.arrange('concentric', big, { ringBy: 'even', spacing: 140, maxPerRing: 8 })
    eq(r.size, 60)
    const centers = [...r.values()].map(centerOf)
    let minDist = Infinity
    for (let i = 0; i < centers.length; i++) {
      for (let j = i + 1; j < centers.length; j++) {
        minDist = Math.min(minDist, Math.hypot(centers[i].x - centers[j].x, centers[i].y - centers[j].y))
      }
    }
    ok(minDist > 40, `节点间距 ${minDist.toFixed(1)} 应大于 40`)
  })
})

import { arrangeSpiral } from '../src/layout/spiral'
import { computeGroupBounds, nodeBounds, Bounds } from '../src/model/group'
// @ts-ignore 演示数据由 JS 模块提供
import { snapshot, concentricData } from '../demo/data.js'

suite('螺旋布局', () => {
  for (const [name, graph] of [['流程', snapshot()], ['同心圆', concentricData()]] as [string, DiagramData][]) {
    test(name + '案例节点和独立组合之间无重叠', () => {
      const positions = arrangeSpiral(graph, { spacing: 48 })
      eq(positions.size, graph.nodes.length)
      const nodes = graph.nodes.map(n => ({ ...n, ...positions.get(n.id) }))
      const separate = (a: Bounds, b: Bounds) =>
        a.x + a.width + 47.99 <= b.x || b.x + b.width + 47.99 <= a.x ||
        a.y + a.height + 47.99 <= b.y || b.y + b.height + 47.99 <= a.y
      nodes.forEach((a, i) => {
        for (const b of nodes.slice(i + 1)) ok(separate(nodeBounds(a), nodeBounds(b)))
      })
      const frames: Bounds[] = []
      for (const group of graph.groups ?? []) {
        const frame = computeGroupBounds({ ...graph, nodes }, group)
        for (const other of frames) ok(separate(frame, other))
        for (const n of nodes) if (!group.nodes.includes(n.id)) ok(separate(frame, nodeBounds(n)))
        frames.push(frame)
      }
    })
  }
})
