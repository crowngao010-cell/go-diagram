import { suite, test, ok, eq, throws, doesNotThrow } from './harness'
import {
  validateDiagram, diagramErrors, assertValidDiagram, validateSnapshot,
  assertValidSnapshot, formatIssue, CURRENT_SCHEMA_VERSION, migratePayload,
  DiagramValidationError
} from '../src/core/schema'
import { parseDiagramPayload, parseSnapshot, createSnapshot } from '../src/core/persistence'

const good = () => ({
  nodes: [
    { id: 'a', x: 0, y: 0, width: 120, height: 60, text: 'A' },
    { id: 'b', x: 200, y: 0, width: 120, height: 60, text: 'B' }
  ],
  links: [{ id: 'ab', from: 'a', to: 'b', arrow: 'end', lineType: 'dashed' }],
  groups: [{ id: 'g', label: '组', nodes: ['a'], padding: 12 }]
})

const codes = (data: unknown) => validateDiagram(data).map(i => `${i.path}:${i.code}`).join('|')

suite('schema 校验', () => {
  test('合法数据无 error', () => eq(diagramErrors(good()).length, 0))
  test('合法数据无 warning', () => eq(validateDiagram(good()).filter(i => i.severity === 'warning').length, 0))
  test('assertValidDiagram 通过合法数据', () => doesNotThrow(() => assertValidDiagram(good())))
  test('非对象根被拒绝', () => ok(codes(42).includes('$:NOT_OBJECT')))
  test('nodes 非数组被拒绝', () => ok(codes({ nodes: 'oops', links: [] }).includes('nodes:NODES_NOT_ARRAY')))
  test('重复节点 id 被定位', () => {
    const d: any = good(); d.nodes.push({ ...d.nodes[0] })
    ok(codes(d).includes('nodes[2].id:DUPLICATE_NODE_ID'))
  })
  test('NaN / Infinity 坐标被拒绝', () => {
    const d: any = good(); d.nodes[0].x = NaN; d.nodes[1].y = Infinity
    ok(codes(d).includes('nodes[0].x:NODE_X') && codes(d).includes('nodes[1].y:NODE_Y'))
  })
  test('负数尺寸被拒绝', () => {
    const d: any = good(); d.nodes[0].width = -10
    ok(codes(d).includes('nodes[0].width:NODE_SIZE'))
  })
  test('悬空连线端点被定位', () => {
    const d: any = good(); d.links.push({ id: 'bad', from: 'a', to: 'ghost' })
    ok(codes(d).includes('links[1].to:LINK_TO'))
  })
  test('重复连线 id 被定位', () => {
    const d: any = good(); d.links.push({ ...d.links[0] })
    ok(codes(d).includes('links[1].id:DUPLICATE_LINK_ID'))
  })
  test('自环为 warning 而非 error', () => {
    const d: any = good(); d.links.push({ id: 'self', from: 'a', to: 'a' })
    ok(validateDiagram(d).some(i => i.code === 'LINK_SELF_LOOP' && i.severity === 'warning'))
    eq(diagramErrors(d).length, 0)
  })
  test('失效组合成员被定位', () => {
    const d: any = good(); d.groups[0].nodes.push('ghost')
    ok(codes(d).includes('groups[0].nodes[1]:GROUP_MEMBER_MISSING'))
  })
  test('组合 bounds 字段校验', () => {
    const d: any = good(); d.groups[0].bounds = { x: 0, y: 0 }
    ok(codes(d).includes('groups[0].bounds:GROUP_BOUNDS'))
  })
  test('父组合不存在被拒绝', () => {
    const d: any = good(); d.groups.push({ id: 'child', nodes: ['b'], parent: 'missing' })
    ok(codes(d).includes('groups[1].parent:GROUP_PARENT_MISSING'))
  })
  test('父组合成环被拒绝', () => {
    const d: any = good()
    d.groups.push({ id: 'g2', nodes: ['b'], parent: 'g' })
    d.groups[0].parent = 'g2'
    ok(codes(d).includes('GROUP_PARENT_CYCLE'))
  })
  test('未知 shape / opacity 越界仅 warning', () => {
    const d: any = good(); d.nodes[0].shape = 'weird'; d.nodes[0].opacity = 2
    const issues = validateDiagram(d)
    ok(issues.some(i => i.code === 'NODE_OPACITY' && i.severity === 'warning'))
    eq(diagramErrors(d).length, 0)
  })
  test('formatIssue 含路径与代码', () => {
    const text = formatIssue({ path: 'nodes[0].x', code: 'NODE_X', message: 'bad', severity: 'error' })
    ok(text.includes('nodes[0].x') && text.includes('NODE_X'))
  })
  test('assertValidDiagram 抛出可定位错误', () => {
    const d: any = good(); d.links[0].to = 'ghost'
    let caught: unknown
    try { assertValidDiagram(d) } catch (e) { caught = e }
    ok(caught instanceof DiagramValidationError)
    ok((caught as DiagramValidationError).message.includes('links[0].to'))
  })
})

suite('schema 快照与迁移', () => {
  test('validateSnapshot 校验 version', () => {
    const snap: any = createSnapshot(good(), { scale: 1, offset: { x: 0, y: 0 } })
    snap.version = 99
    ok(validateSnapshot(snap).some(i => i.path === 'version' && i.code === 'SNAPSHOT_VERSION'))
  })
  test('validateSnapshot 校验 view.offset', () => {
    const snap: any = createSnapshot(good(), { scale: 1, offset: { x: 0, y: 0 } })
    snap.view.offset = { x: NaN }
    ok(validateSnapshot(snap).some(i => i.code === 'VIEW_OFFSET'))
  })
  test('assertValidSnapshot 通过合法快照', () => {
    const snap = createSnapshot(good(), { scale: 1.2, offset: { x: 3, y: 4 }, layout: 'grid' })
    doesNotThrow(() => assertValidSnapshot(snap))
  })
  test('migrate 升级旧字段 label/color/dashed/nodeIds/fromNode', () => {
    const legacy = {
      version: 0,
      nodes: [{ id: 'a', x: 0, y: 0, label: '旧标题', color: '#f00' }, { id: 'b', x: 200, y: 0 }],
      links: [{ id: 'ab', fromNode: 'a', toNode: 'b', dashed: true }],
      groups: [{ id: 'g', title: '旧组合', nodeIds: ['a'] }]
    }
    const result = migratePayload({ data: legacy as any, meta: { version: 0, name: '旧版数据' } })
    eq(result.fromVersion, 0)
    eq(result.toVersion, CURRENT_SCHEMA_VERSION)
    eq(result.payload.data.nodes[0].text, '旧标题')
    eq(result.payload.data.nodes[0].fill, '#f00')
    eq(result.payload.data.links[0].from, 'a')
    eq(result.payload.data.links[0].lineType, 'dashed')
    eq(result.payload.data.groups![0].label, '旧组合')
    ok(result.notes.length >= 4)
    eq((result.payload.meta as any).schemaVersion, CURRENT_SCHEMA_VERSION)
    eq((result.payload.meta as any).name, '旧版数据')
    eq(parseDiagramPayload(legacy as any).data.links[0].from, 'a')
  })
  test('parseDiagramPayload 拒绝脏数据且不返回载荷', () => {
    throws(() => parseDiagramPayload({ nodes: [{ id: 'a', x: 0, y: 0 }, { id: 'a', x: 1, y: 1 }], links: [] }), 'DUPLICATE_NODE_ID')
  })
  test('parseSnapshot 拒绝坏快照版本', () => {
    throws(() => parseSnapshot(JSON.stringify({ version: 99, view: { scale: 1, offset: { x: 0, y: 0 } }, data: good() })), 'SNAPSHOT_VERSION')
  })
  test('parseDiagramPayload 保留业务 meta', () => {
    const payload = parseDiagramPayload({ name: '远程', diagram: good(), cases: [1, 2, 3], layout: 'grid' })
    eq((payload.meta as any).name, '远程')
    eq((payload.meta as any).cases.length, 3)
    eq(payload.layout, 'grid')
  })
})
