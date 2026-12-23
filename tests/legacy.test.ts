import { suite, test, eq, ok, throws } from './harness'
import { createDiagram, previewMigration, type DiagramData } from '../src'

// 各版本代表性数据，版本号表示引入能力的版本，独立于 schema 版本。
const base = () => ({
  nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 300, y: 0 }],
  links: [{ id: 'l', from: 'a', to: 'b' }]
})
const samples: Record<string, DiagramData> = {
  '1.3': {
    ...base(), layers: [{ id: 'ops', visible: true }],
    nodes: base().nodes.map(n => ({ ...n, layer: 'ops', permissions: { movable: false } }))
  },
  '1.4': { ...base(), nodes: base().nodes.map(n => ({ ...n, view: 'card', data: { cpu: 20 } })) },
  '1.5': { ...base(), nodes: base().nodes.map(n => ({ ...n, component: 'card', data: { open: false } })) },
  '1.6': { ...base(), nodes: base().nodes.map(n => ({ ...n, width: 160, height: 90 })) },
  '1.7': { ...base(), nodes: base().nodes.map(n => ({ ...n, angle: 45, locked: true })) },
  '1.8': {
    nodes: [
      { id: 'a', x: 0, y: 0, ports: [{ id: 'out', position: 'right' }] },
      { id: 'b', x: 300, y: 0, ports: [{ id: 'in', position: 'left' }] }
    ],
    links: [{
      ...base().links[0], fromPort: 'out', toPort: 'in', route: 'smart',
      points: [{ x: 180, y: 150 }]
    }]
  },
  '1.9': {
    ...base(),
    groups: [
      { id: 'outer', nodes: [], container: { direction: 'column' } },
      { id: 'row', parent: 'outer', nodes: ['a', 'b'], container: { gap: 12 } }
    ]
  }
}

suite('历史格式兼容', () => {
  for (const [version, sample] of Object.entries(samples)) {
    test(version + ' 预检、加载和重开', () => {
      const result = previewMigration(JSON.stringify(sample))
      if (!result.ok) throw Error(JSON.stringify(result.issues))
      const diagram = createDiagram({ data: result.payload.data })
      const saved = diagram.toJSON()
      const reopened = previewMigration(saved)
      if (!reopened.ok) throw Error('重开失败')
      diagram.load(reopened.payload.data)
      eq(diagram.toJSON(), saved)
      eq(JSON.stringify(diagram.data.links), JSON.stringify(sample.links))
      eq(JSON.stringify(diagram.data.nodes.map(n => n.data)), JSON.stringify(sample.nodes.map(n => n.data)))
      diagram.destroy()
    })
  }
  test('预检和失败加载不改变图、历史、选区', () => {
    const d = createDiagram({ data: base() })
    d.updateNode('a', { text: '编辑' })
    d.selectAll()
    const state = () => JSON.stringify([d.toJSON(), d.selection, d.historySize])
    const before = state()
    const broken = { ...base(), nodes: [] }
    ok(!previewMigration(broken).ok)
    throws(() => d.load(broken))
    eq(state(), before)
    d.destroy()
  })
})
