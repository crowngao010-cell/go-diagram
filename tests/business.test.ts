import { suite, test, eq, ok, throws, installDOM } from './harness'
import { createDiagram, defineNodeView, defineLinkView, useInspector, createAdapter } from '../src'

const data = () => ({
  nodes: ['a', 'b'].map((id, i) => ({
    id, x: i * 200, y: 10, view: 'card', data: { name: id, cpu: 12 }
  })),
  links: [{ id: 'l', from: 'a', to: 'b', view: 'line', data: { rate: 3 } }]
})

suite('v1.4', () => {
  test('代理按字段订阅，嵌套事务只发布一次', () => {
    const d = createDiagram({ data: data() })
    const a = d.node('a')
    let runs = 0
    d.watch(() => { runs++; return a.data.name }, () => {})
    const changes = []
    d.on('changeset:committed', c => changes.push(c))
    d.batch(() => {
      a.data.cpu++
      d.node('b').data.name = 'B'
    })
    eq(runs, 1)
    eq(changes.length, 1)
    eq(changes[0].operations.length, 2)
    a.data.cpu = 13
    eq(changes.length, 1)
    a.data.name = 'A'
    eq(runs, 2)
    d.destroy()
  })

  test('外部同实体更新穿过撤销重做', () => {
    const d = createDiagram({ data: data() })
    const a = d.node('a')
    a.data.name = 'new'
    d.updateFields('node', 'a', { cpu: 95 }, { history: false })
    d.undo()
    eq(a.data.name, 'a')
    eq(a.data.cpu, 95)
    d.redo()
    eq(a.data.name, 'new')
    eq(a.data.cpu, 95)
  })

  test('冲突字段保留并报告，其他字段回放', () => {
    const d = createDiagram({ data: data() })
    d.updateFields('node', 'a', { cpu: 17, name: 'A' })
    d.updateFields('node', 'a', { cpu: 98 }, { history: false })
    let conflict = ''
    d.on('history:conflict', paths => { conflict = paths.join() })
    d.undo()
    eq(conflict, 'node:a.data.cpu')
    eq(d.node('a').data.name, 'a')
    eq(d.node('a').data.cpu, 98)
  })

  test('结构冲突保留历史与模型', () => {
    const d = createDiagram({ data: data() })
    d.addNode({ id: 'c', x: 0, y: 0 })
    d.applyPatch({ nodes: { added: [{ id: 'd', x: 0, y: 0 }] } }, { history: false })
    throws(() => d.undo(), /conflict/)
    eq(d.historySize, 1)
    eq(d.nodes.count(), 4)
  })

  test('视图按依赖缓存，导出数据保持纯净', () => {
    let titles = 0
    const d = createDiagram({ data: data(), views: [
      defineNodeView({
        name: 'card',
        text: x => { titles++; return x.name },
        fill: x => x.cpu > 80 ? 'red' : 'green',
        progress: x => x.cpu
      }),
      defineLinkView({ name: 'line', text: x => String(x.rate) })
    ] })
    const draw = () => d.context.project(d.data)
    eq(draw().nodes[0].fill, 'green')
    d.node('a').data.cpu = 90
    d.link('l').data.rate++
    eq(draw().nodes[0].fill, 'red')
    eq(draw().links[0].label, '4')
    eq(titles, 2)
    ok(!d.toJSON().includes('red'))
    d.nodes.update('a', { view: 'missing' })
    eq(draw().nodes[0].fill, undefined)
  })

  test('草稿校验、锁定和并发编辑', () => {
    const d = createDiagram({ data: data() })
    const form = useInspector(d, x => x.name ? undefined : 'required')
    form.select('a')
    form.set('name', '')
    throws(() => form.commit(), 'required')
    eq(d.historySize, 0)
    form.set('name', 'test')
    d.lockNode('a')
    throws(() => form.commit(), 'locked')
    d.unlockNode('a')
    d.node('a').data.name = 'server'
    throws(() => form.commit(), 'conflict')
    d.node('a').data.name = 'a'
    throws(() => form.commit(), 'conflict')
    form.select('b')
    form.set('name', 'B')
    form.commit()
    eq(d.node('b').data.name, 'B')
    d.undo()
    eq(d.node('b').data.name, 'b')
  })

  test('受控同步不反射、不清空选区', () => {
    installDOM()
    let calls = 0
    const host = createAdapter({ incremental: true, data: data(), onChange(value) {
      calls++
      host.update(value)
    } })
    const d = host.mount('#diagram')
    d.selectAll()
    d.node('a').data.cpu = 19
    host.update(data())
    eq(calls, 1)
    eq(d.selection.nodes.length, 2)
    eq(d.node('a').data.cpu, 12)
    host.destroy()
  })

  test('删除重建后查询更新，失败回滚不发布', () => {
    const d = createDiagram({ data: data() })
    const a = d.node('a')
    throws(() => d.transaction('fail', () => { a.x = NaN }))
    eq(d.store.revision.value, 0)
    d.removeNode('a')
    throws(() => a.x)
    d.undo()
    eq(a.x, 0)
  })
})