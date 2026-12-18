import { suite, test, ok, eq, throws, installDOM } from './harness'
import { parseDiagramPayload, parseSnapshot, createSnapshot, SNAPSHOT_VERSION, DEFAULT_STORAGE_KEY } from '../src/core/persistence'
import { Diagram } from '../src/core/Diagram'
import { CURRENT_SCHEMA_VERSION } from '../src/core/schema'

const seed = () => ({
  nodes: [
    { id: 'a', x: 100, y: 100, width: 100, height: 50 },
    { id: 'b', x: 250, y: 100, width: 100, height: 50 },
    { id: 'c', x: 600, y: 100, width: 100, height: 50 }
  ],
  links: [{ id: 'ab', from: 'a', to: 'b' }],
  groups: [{ id: 'g1', label: '组一', nodes: ['a', 'b'], padding: 20 }]
})

suite('载荷归一化与快照', () => {
  test('直接 DiagramData', () => eq(parseDiagramPayload(seed()).data.nodes.length, 3))
  test('{ diagram, layout, cases } 业务包裹', () => {
    const p = parseDiagramPayload({ name: '远程', layout: 'layered', diagram: seed(), cases: ['TC-1', 'TC-2'] })
    eq(p.layout, 'layered')
    eq(p.data.nodes.length, 3)
    eq((p.meta as any).name, '远程')
    eq((p.meta as any).cases.length, 2)
  })
  test('{ data } 包裹', () => eq(parseDiagramPayload({ data: seed() }).data.links.length, 1))
  test('完整快照往返', () => {
    const snap = createSnapshot(seed(), { scale: 1.4, offset: { x: 12, y: -8 }, layout: 'grid' }, '我的图')
    const p = parseSnapshot(JSON.stringify(snap))
    eq(p.data.nodes.length, 3)
    eq(p.view?.scale, 1.4)
    eq(p.view?.offset?.x, 12)
    eq((p.meta as any).name, '我的图')
    eq(snap.version, SNAPSHOT_VERSION)
    ok(!!snap.savedAt)
  })
  test('版本迁移写入 meta.schemaVersion', () => {
    eq((parseDiagramPayload(seed()).meta as any).schemaVersion, CURRENT_SCHEMA_VERSION)
  })
  test('缺少 nodes 抛错', () => throws(() => parseDiagramPayload({ foo: 1 }), 'missing nodes'))
  test('view 字段容错', () => {
    const p = parseDiagramPayload({ ...seed(), view: { scale: 'oops', offset: { x: 1 }, layout: 'grid' } })
    eq(p.view?.scale, undefined)
    eq(p.view?.offset, undefined)
    eq(p.view?.layout, 'grid')
  })
})

suite('Diagram 保存 / 恢复 / 远程加载', () => {
  test('save / hasSavedData / restore 现场一致', () => {
    installDOM()
    const diagram = new Diagram('#diagram', seed())
    diagram.setView({ scale: 1.5, offset: { x: 30, y: -20 } })
    const snap = diagram.save()
    eq(snap.view.scale, 1.5)
    eq(snap.data.nodes[0].x, 100)
    ok(diagram.hasSavedData())
    diagram.load({ nodes: [], links: [] })
    ok(diagram.restore())
    eq(diagram.data.nodes.length, 3)
    eq(diagram.view.scale, 1.5)
    eq(diagram.view.offset.x, 30)
    diagram.destroy()
  })
  test('toSnapshot 含组合与布局名', () => {
    installDOM()
    const diagram = new Diagram('#diagram', seed())
    diagram.layout('grid', { columns: 3 }, false)
    const snap = diagram.toSnapshot('测试')
    eq(snap.name, '测试')
    eq(snap.data.groups?.length, 1)
    eq(snap.view.layout, 'grid')
    diagram.destroy()
  })
  test('loadFromURL 归一化 → load → setView → layout（fit:false 保留视图）', async () => {
    installDOM()
    const diagram = new Diagram('#diagram', seed())
    const payload = { name: '远程用例', layout: 'layered', layoutOptions: { spacing: 46 }, diagram: seed(), view: { scale: 0.8, offset: { x: 5, y: 5 } }, cases: ['TC-001'] }
    ;(globalThis as any).fetch = async () => ({ ok: true, status: 200, json: async () => payload })
    const result = await diagram.loadFromURL('/data/x.json', { fit: false })
    eq((result.meta as any).name, '远程用例')
    eq(result.view?.scale, 0.8)
    eq(diagram.data.nodes.length, 3)
    eq(diagram.view.scale, 0.8)
    eq(diagram.view.layout, 'layered')
    diagram.destroy()
  })
  test('HTTP 失败抛出明确错误', async () => {
    installDOM()
    const diagram = new Diagram('#diagram', seed())
    ;(globalThis as any).fetch = async () => ({ ok: false, status: 500 })
    let failed = ''
    try { await diagram.loadFromURL('/bad.json') } catch (e) { failed = (e as Error).message }
    ok(failed.includes('HTTP 500'))
    diagram.destroy()
  })
  test('坏载荷被 schema 拒绝且不改动画布', async () => {
    installDOM()
    const diagram = new Diagram('#diagram', seed())
    ;(globalThis as any).fetch = async () => ({ ok: true, status: 200, json: async () => ({
      nodes: [{ id: 'x', x: 0, y: 0 }], links: [{ id: 'l', from: 'x', to: 'ghost' }]
    }) })
    let failed = false
    try { await diagram.loadFromURL('/bad-data.json') } catch { failed = true }
    ok(failed)
    eq(diagram.data.nodes.length, 3)
    diagram.destroy()
  })
  test('默认存储 key', () => eq(DEFAULT_STORAGE_KEY, 'go-diagram:snapshot'))
})
