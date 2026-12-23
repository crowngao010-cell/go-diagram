import { suite, test, eq, ok, throws, installDOM } from './harness'
import { createDiagram, type DiagramData } from '../src'
import { createModel, previewMigration, parseDiagramPayload } from '../src/core'
import { GridLayout } from '../src/layouts'

const seed = () => ({
  nodes: ['a', 'b'].map(id => ({ id, x: 0, y: 0, data: { cpu: 0, name: id } })),
  links: [{ id: 'ab', from: 'a', to: 'b' }]
})

suite('v2.0', () => {
  test('无浏览器模型和布局', () => {
    const vm = createModel(seed())
    const tx = vm.beginAtomic('grid')
    vm.applyLayout(new GridLayout(), { columns: 2 })
    tx.commit()
    ok(vm.data.nodes[1].x !== vm.data.nodes[0].x)
    eq(vm.historySize, 1)
  })

  test('预检不改变输入，迁移后重开结果一致', () => {
    const raw = { nodes: [{ id: 'a', label: '旧节点', x: 5, y: 0 }] }
    const result = previewMigration(raw)
    if (!result.ok) throw Error('unexpected rejection')
    eq(result.payload.data.nodes[0].text, '旧节点')
    eq(raw.nodes[0].label, '旧节点')
    eq(JSON.stringify(parseDiagramPayload(result.payload.data).data), JSON.stringify(result.payload.data))
    ok(result.notes.length > 0)
  })

  test('未来版本和非法结构拒绝加载', () => {
    for (const input of [{ ...seed(), schemaVersion: 99 }, { ...seed(), links: {} }, { ...seed(), groups: 0 }]) {
      const report = previewMigration(input)
      if (report.ok) throw Error('unexpected acceptance')
      ok(report.issues[0].suggestion)
      throws(() => parseDiagramPayload(input))
    }
    ok(!previewMigration('{').ok)
  })

  test('外部更新隔离，字段冲突按版本检测', () => {
    const d = createDiagram({ data: seed() })
    let seen = 0
    let conflict = ''
    const off = d.observeChanges('host', () => seen++)
    d.on('fields:conflict', e => { conflict = e.conflicts.join() })
    d.node('a').data.name = 'edited'
    ok(d.commitFields('a', { cpu: 70 }, 0, 'host').ok)
    eq(seen, 1)
    ok(!d.commitFields('a', { name: 'old' }, 0, 'host').ok)
    eq(conflict, 'name')
    eq(d.node('a').data.name, 'edited')
    off()
    d.undo()
    eq(d.node('a').data.cpu, 70)
    eq(seen, 1)
  })

  test('尺寸变化局部排版与全量结果相同', () => {
    const data: DiagramData = {
      ...seed(),
      groups: [
        { id: 'root', nodes: [], container: {} },
        { id: 'one', parent: 'root', nodes: ['a'], container: {} },
        { id: 'two', nodes: ['b'], container: {} }
      ]
    }
    const vm = createModel(data)
    vm.updateNode('a', { fill: 'red' })
    eq(vm.reflowedContainers.length, 0)
    vm.updateNode('a', { height: 170 })
    eq(vm.reflowedContainers.join(), 'one,root')
    eq(JSON.stringify(vm.data), JSON.stringify(createModel(vm.data).data))
  })

  test('手势中接收外部推送，整次拖动只撤销一步', () => {
    const d = createDiagram({ data: seed() })
    const vm = d.viewModel
    vm.beginGesture()
    vm.moveNode('a', 10, 10)
    d.commitFields('a', { cpu: 45 }, d.store.revision.value)
    vm.moveNode('a', 20, 20)
    vm.finishGesture()
    eq(d.historySize, 1)
    d.undo()
    eq(d.node('a').x, 0)
    eq(d.node('a').data.cpu, 45)
    d.redo()
    eq(d.node('a').x, 20)
    d.destroy()
  })

  test('取消手势保留旧历史与推送', () => {
    const d = createDiagram({ data: seed() })
    d.updateNode('b', { text: 'edited' })
    const vm = d.viewModel
    vm.beginGesture()
    vm.moveNode('a', 10, 10)
    d.applyPatch({ nodes: { updated: [{ id: 'a', data: { cpu: 10, name: 'host' } }] } }, { history: false })
    vm.cancelGesture()
    eq(d.node('a').x, 0)
    eq(d.node('a').data.cpu, 10)
    eq(d.historySize, 1)
    d.undo()
    eq(d.node('b').text, undefined)
    eq(d.node('a').data.cpu, 10)
    d.destroy()
  })

  test('批量变更保留来源，外观复用几何，移动使缓存失效', () => {
    const d = createDiagram({ data: seed() })
    const sources: string[] = []
    d.on('changeset:committed', event => sources.push(event.source))
    d.batch(() => {
      d.updateNode('a', { fill: 'green' })
      d.updateNode('b', { text: 'B' })
    }, { source: 'feed', history: false })
    eq(sources.join(), 'feed')
    eq(d.viewModel.geometryVersion, 0)
    d.updateNode('a', { x: 120 })
    eq(d.viewModel.geometryVersion, 1)
    d.destroy()
  })

  test('重复挂载释放窗口监听、动画任务和插件', () => {
    const { window, windowListeners } = installDOM()
    const timers = new Set<number>()
    window.setTimeout = () => { timers.add(42); return 42 }
    window.clearTimeout = (id: number) => timers.delete(id)
    let released = 0
    for (let i = 0; i < 100; i++) {
      const d = createDiagram({ data: { nodes: seed().nodes, links: [] }, container: '#diagram' })
      d.use({ name: 'test', setup: () => () => { released++ } })
      d.removeNodeAnimated('a')
      d.destroy()
      d.destroy()
      eq(timers.size, 0)
      eq(Object.values(windowListeners).flat().length, 0)
    }
    eq(released, 100)
  })

  test('插件释放失败后仍清理其他资源', () => {
    let disposed = 0
    const d = createDiagram()
    d.use({ name: 'first', setup: () => () => { disposed++ } })
    d.use({ name: 'second', setup: () => () => { throw Error('dispose') } })
    throws(() => d.destroy(), 'dispose')
    d.destroy()
    eq(disposed, 1)
    throws(() => d.use({ name: 'late', setup() {} }))
  })
})
