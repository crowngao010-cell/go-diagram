import { readFileSync } from 'node:fs'
import { suite, test, ok, eq, throws, doesNotThrow } from './harness'
import { validateDiagram, diagramErrors, migratePayload, assertValidSnapshot } from '../src/core/schema'
import { parseDiagramPayload, parseSnapshot } from '../src/core/persistence'
import { visibleGraph } from '../src/model/visible'
import { autoSizeNodes } from '../src/model/autoSize'
import type { DiagramData } from '../src/model/types'

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

suite('测试数据：合法数据集', () => {
  test('basic.json 结构与校验', () => {
    const d = json('tests/data/basic.json')
    eq(d.nodes.length, 4); eq(d.links.length, 3); eq(d.groups.length, 1)
    eq(diagramErrors(d).length, 0)
    eq(parseDiagramPayload(d).data.nodes.length, 4)
  })
  test('complex.json 覆盖能力矩阵且通过校验', () => {
    const d = json('tests/data/complex.json')
    eq(diagramErrors(d).length, 0)
    eq(d.nodes.length, 6); eq(d.links.length, 5); eq(d.groups.length, 3)
    ok(d.nodes.some((n: any) => n.contents?.length && n.autoSize))
    ok(d.nodes.some((n: any) => n.textWrap === 'wrap'))
    ok(d.nodes.some((n: any) => n.anchors?.length))
    ok(d.links.some((l: any) => l.route === 'bezier'))
    ok(d.groups.some((g: any) => g.parent && g.collapsed))
    eq(d.cases.length, 3)
  })
  test('complex.json 折叠组合生成可见图', () => {
    const d = json('tests/data/complex.json')
    const v = visibleGraph(d)
    ok(v.nodes.some(n => n.id === 'g-storage'))
    ok(!v.nodes.some(n => n.id === 'cache'))
    ok(v.links.every(l => l.from !== 'cache' && l.to !== 'db'))
  })
  test('complex.json 内容节点可自适应高度', () => {
    const d = json('tests/data/complex.json') as DiagramData
    const result = autoSizeNodes(structuredClone(d))
    ok(result.changed)
    ok(result.ids.includes('worker'))
  })
  test('legacy-v0.json 迁移后通过校验', () => {
    const raw = json('tests/data/legacy-v0.json')
    const migrated = migratePayload({ data: raw, meta: { version: raw.version, name: raw.name } }).payload
    eq(diagramErrors(migrated.data).length, 0)
    eq(migrated.data.nodes[0].text, '旧标题')
    eq(migrated.data.links[0].from, 'n1')
    eq(parseDiagramPayload(raw).data.groups![0].label, '旧组合')
  })
  test('snapshot.json 是合法快照', () => {
    const snap = json('tests/data/snapshot.json')
    doesNotThrow(() => assertValidSnapshot(snap))
    const p = parseSnapshot(JSON.stringify(snap))
    eq(p.view?.scale, 1.25)
    eq(p.data.groups![0].bounds!.width, 396)
  })
  test('payload-wrapped.json 业务字段透传', () => {
    const p = parseDiagramPayload(json('tests/data/payload-wrapped.json'))
    eq(p.data.nodes.length, 3)
    eq(p.layout, 'tree')
    eq((p.layoutOptions as any).spacing, 44)
    eq((p.meta as any).cases.length, 2)
  })
})

suite('测试数据：脏数据集', () => {
  const cases: Array<[string, string]> = [
    ['tests/data/invalid-duplicate.json', 'DUPLICATE_NODE_ID'],
    ['tests/data/invalid-dangling.json', 'LINK_TO'],
    ['tests/data/invalid-coords.json', 'NODE_SIZE'],
    ['tests/data/invalid-group.json', 'GROUP_MEMBER_MISSING'],
    ['tests/data/invalid-cycle.json', 'GROUP_PARENT_CYCLE']
  ]
  for (const [file, code] of cases) {
    test(`${file} 被拒绝并定位 ${code}`, () => {
      const raw = json(file)
      ok(validateDiagram(raw).some(i => i.code === code), code)
      throws(() => parseDiagramPayload(raw), code)
    })
  }
  test('invalid-group.json 同时含 bounds 与 parent 错误', () => {
    const codes = validateDiagram(json('tests/data/invalid-group.json')).map(i => i.code)
    ok(codes.includes('GROUP_BOUNDS') && codes.includes('GROUP_PARENT_MISSING'))
  })
})

suite('测试数据：基准数据集', () => {
  test('100 / 500 / 1000 / 5000 节点数据完整且端点有效', () => {
    const summary = json('tests/data/bench-summary.json')
    eq(summary.summary.length, 4)
    for (const entry of summary.summary) {
      const raw = json(entry.file)
      const d = raw as DiagramData
      eq(d.nodes.length, entry.count, `${entry.count} 节点`)
      eq(d.links.length, entry.links, `${entry.count} 连线`)
      eq(diagramErrors(d).length, 0)
      const ids = new Set(d.nodes.map(n => n.id))
      ok(d.links.every(l => ids.has(l.from) && ids.has(l.to)))
      ok(d.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)))
      eq(raw.cases.length, 6)
      ok(d.groups!.length > 0)
    }
  })
  test('500 节点用例覆盖渲染 / 布局 / 交互 / 快照场景', () => {
    const raw = json('public/data/bench-500.json')
    const d = parseDiagramPayload(raw).data as DiagramData
    eq(d.nodes.length, 500)
    eq(d.links.length, 549)
    eq(raw.cases.length, 6)
    ok(raw.cases.some((c: any) => c.kind === 'render'))
    ok(raw.cases.some((c: any) => c.kind === 'culling'))
    ok(raw.cases.some((c: any) => c.kind === 'history'))
    ok(d.groups!.length >= 5)
  })
  test('基准数据可由 parseDiagramPayload 加载', () => {
    const raw = json('public/data/bench-100.json')
    const p = parseDiagramPayload(raw)
    eq(p.data.nodes.length, 100)
    eq((p.meta as any).stats.nodes, 100)
  })
})

suite('演示数据：public/data', () => {
  test('testcase-flow.json 12 条用例 + 汇总', () => {
    const d = json('public/data/testcase-flow.json')
    eq(d.cases.length, 12)
    eq(d.summary.total, 12)
    eq(d.summary.passed, 5)
    eq(diagramErrors(d.diagram).length, 0)
    eq(parseDiagramPayload(d).data.nodes.length, d.diagram.nodes.length)
  })
  test('architecture-flow.json 复杂远程数据集', () => {
    const d = json('public/data/architecture-flow.json')
    eq(d.diagram.nodes.length, 14)
    eq(d.diagram.links.length, 17)
    eq(d.diagram.groups.length, 4)
    eq(diagramErrors(d.diagram).length, 0)
    eq(d.cases.length, 10)
    ok(d.diagram.groups.some((g: any) => g.collapsed))
    ok(d.diagram.links.some((l: any) => l.route === 'avoid'))
    const p = parseDiagramPayload(d)
    eq(p.layout, 'layered')
    eq(p.data.links.length, 17)
  })
  test('iconify.json 图标集结构', () => {
    const d = json('public/data/iconify.json')
    ok(d.collections)
    ok(Object.keys(d.collections).length >= 3)
    ok(Object.values(d.collections).every((c: any) => Object.keys(c.icons).length > 0))
  })
})
