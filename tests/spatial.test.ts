import { createDiagram, defineNodeComponent } from '../src'
import { SpatialIndex, overlaps } from '../src/view/spatial'
import { suite, test, eq, ok, throws, installDOM } from './harness'

const data = () => ({
  nodes: Array.from({ length: 500 }, (_, i) => ({
    id: String(i), x: i % 25 * 200, y: Math.floor(i / 25) * 120
  })),
  links: [{ id: 'edge', from: '0', to: '24', points: [{ x: 3500, y: 2000 }] }]
})

suite('空间索引与虚拟化', () => {
  test('负坐标、跨格、超长边和极端视口保持原顺序', () => {
    const items = Array.from({ length: 240 }, (_, i) => ({
      x: i * 64 - 5600, y: i % 3 * 30, width: i % 5 ? 800 : 100000, height: 70
    }))
    const index = new SpatialIndex(items, item => item)
    for (const width of [400, 100000000]) {
      const area = { x: -512, y: 0, width, height: 400 }
      eq(JSON.stringify(index.query(area)), JSON.stringify(items.filter(r => overlaps(r, area))))
    }
  })

  test('原地移动只更新节点与关联边的索引', () => {
    installDOM({ incremental: true })
    const input = data()
    input.links = [{ id: 'remote', from: '498', to: '499', points: [] }]
    const d = createDiagram({ container: '#diagram', data: input })
    eq(d.renderStats.drawnLinks, 0)
    d.updateNode('498', { x: 5, y: 5 })
    d.flush()
    ok(d.renderStats.sceneReused)
    eq(d.renderStats.drawnLinks, 1)
    d.updateNode('498', { x: 100000, y: 100000 })
    d.flush()
    eq(d.renderStats.drawnLinks, 0)
    d.updateNode('498', { x: 5, y: 5 })
    d.flush()
    eq(d.renderStats.drawnLinks, 1)
    d.destroy()
  })

  test('平移复用、手动折点与索引开关一致', () => {
    installDOM()
    const d = createDiagram({ container: '#diagram', data: data(), viewport: { overscan: 0 } })
    d.setView({ offset: { x: -3000, y: -1700 } })
    const stats = d.renderStats
    ok(stats.indexed && stats.sceneReused)
    eq(stats.drawnLinks, 1)
    d.setSpatialIndex(false)
    eq(d.renderStats.drawnNodes, stats.drawnNodes)
    eq(d.renderStats.drawnLinks, stats.drawnLinks)
    d.setCulling(false)
    eq(d.renderStats.drawnNodes, 500)
    d.destroy()
  })

  test('移动节点、撤销、隐藏后刷新索引', () => {
    installDOM()
    const d = createDiagram({ container: '#diagram', data: data() })
    const initial = d.renderStats.drawnNodes
    d.node('0').x = 9999
    d.flush()
    eq(d.renderStats.drawnNodes, initial - 1)
    d.undo()
    d.flush()
    eq(d.renderStats.drawnNodes, initial)
    d.hideNode('0')
    d.flush()
    eq(d.renderStats.drawnNodes, initial - 1)
    throws(() => d.setOverscan(-1))
    d.destroy()
  })

  test('缩放和缓冲区决定组件挂载范围', () => {
    installDOM()
    const card = defineNodeComponent({
      name: 'card', minZoom: 0.7,
      mount() { return { update() {}, destroy() {} } }
    })
    const d = createDiagram({
      container: '#diagram', components: [card], viewport: { overscan: 0 },
      data: { nodes: [{ id: 'a', x: 950, y: 0, component: 'card' }], links: [] }
    })
    eq(d.renderStats.mountedComponents, 0)
    d.setOverscan(120)
    eq(d.renderStats.mountedComponents, 1)
    d.setView({ scale: 0.5 })
    eq(d.renderStats.mountedComponents, 0)
    eq(d.renderStats.drawnNodes, 1)
    d.destroy()
  })
})