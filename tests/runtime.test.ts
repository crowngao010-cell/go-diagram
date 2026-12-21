import { createDiagram, computed, reactive, batch, watch, useHistory, useSelection } from '../src'
import { suite, test, ok, eq, throws, installDOM } from './harness'

const data = {
  nodes: [{ id: 'a', x: 0, y: 0, data: { count: 1 }, layer: 'ops' }],
  layers: [{ id: 'ops' }],
  links: []
}

suite('v1.3', () => {
  test('按依赖计算，批量通知，可停止', () => {
    const state = reactive({ a: 1, b: 2 })
    const total = computed(() => state.a + state.b)
    const calls: number[] = []
    const stop = watch(total, n => calls.push(n))
    batch(() => { state.a++; state.b++ })
    stop()
    state.a++
    eq(calls.join(), '5')
    eq(total.value, 6)
  })

  test('事务一次通知，旧句柄可跨撤销使用', () => {
    const d = createDiagram({ data })
    const node = d.node('a')
    let changes = 0
    d.watch(() => node.data.count, () => changes++)
    d.batch(() => { node.data.count++; node.data.count++ })
    eq(changes, 1)
    eq(node.data.count, 3)
    d.undo()
    eq(node.data.count, 1)
    d.redo()
    eq(node.data.count, 3)
    eq(data.nodes[0].data.count, 1)
  })

  test('嵌套回滚与非法补丁', () => {
    const d = createDiagram({ data })
    throws(() => d.transaction('outer', () => {
      d.batch(() => { d.node('a').x = 90 })
      throw Error('cancel')
    }))
    throws(() => d.applyPatch({ nodes: { added: data.nodes } }))
    eq(d.nodes.get('a')?.x, 0)
    eq(d.historySize, 0)
  })

  test('外部补丁来源与历史', () => {
    const d = createDiagram({ data })
    let source = ''
    d.on('data:changed', e => { source = e.source })
    d.applyPatch({ nodes: { updated: [{ id: 'a', y: 34 }] } }, { history: false, source: 'api' })
    eq(source, 'api')
    eq(d.node('a').y, 34)
    eq(useHistory(d).canUndo, false)
  })

  test('图层、锁、只读与取消删除', () => {
    const d = createDiagram({ data })
    d.layers.hide('ops')
    eq(d.viewModel.getVisibleGraph().nodes.length, 0)
    d.layers.show('ops')
    d.layers.lock('ops')
    d.node('a').x = 31
    eq(d.node('a').x, 0)
    d.layers.unlock('ops')
    d.lockNode('a')
    d.unlockNode('a')
    d.node('a').x = 4
    d.setReadOnly(true)
    d.node('a').x = 6
    eq(d.node('a').x, 4)
    d.setReadOnly(false)
    d.once('node:beforeDelete', e => e.preventDefault())
    d.removeNode('a')
    ok(d.nodes.get('a'))
    d.removeNode('a')
    eq(d.nodes.all().length, 0)
  })

  test('命令按实例注册并随插件卸载', () => {
    const a = createDiagram({ data })
    const b = createDiagram({ data })
    a.use({ name: 'shift', setup: ({ diagram }) =>
      diagram.commands.register('shift', () => { diagram.node('a').x++ }) })
    a.commands.execute('shift')
    eq(a.node('a').x, 1)
    eq(b.node('a').x, 0)
    throws(() => b.commands.execute('shift'))
    a.unuse('shift')
    throws(() => a.commands.execute('shift'))
  })

  test('锁与移动权限限制坐标更新，隐藏层不参与全选', () => {
    const d = createDiagram({ data })
    d.layers.lock('ops')
    d.viewModel.applyPositions(new Map([['a', { x: 24, y: 42 }]]))
    eq(d.node('a').x, 0)
    d.layers.unlock('ops')
    d.setPermissions({ movable: false })
    d.node('a').y = 12
    eq(d.node('a').y, 0)
    d.layers.hide('ops')
    d.selectAll()
    eq(d.selection.nodes.length, 0)
  })

  test('初始数据、视口与历史边界', () => {
    throws(() => createDiagram({ data: { nodes: [...data.nodes, ...data.nodes], links: [] } }))
    throws(() => createDiagram({ viewport: { minZoom: 2, maxZoom: 1 } }))
    const d = createDiagram({ data, viewport: { zoom: 2, maxZoom: 1.2 }, history: { enabled: false } })
    eq(d.scaleValue, 1.2)
    d.node('a').y = 42
    eq(d.historySize, 0)
    d.undo()
    eq(d.node('a').y, 42)
  })

  test('重复挂载与合并渲染', async () => {
    installDOM()
    const d = createDiagram({ data, container: '#diagram' })
    d.unmount()
    d.mount('#diagram')
    useSelection(d).all()
    let frames = 0
    d.on('render:after', () => frames++)
    d.node('a').x++
    d.node('a').y++
    await d.nextRender()
    eq(frames, 1)
    d.destroy()
    throws(() => d.mount('#diagram'))
  })
})
