import { suite, test, eq, ok, throws, installDOM } from './harness'
import { createDiagram, defineNodeComponent, createReactNode, createVueNode } from '../src'

const data = { nodes: [{ id: 'a', x: 20, y: 30, component: 'card', data: { count: 2 } }], links: [] }

function example() {
  installDOM({ incremental: true })
  const log = { mounts: 0, updates: 0, disposed: 0 }
  let current, element
  const card = defineNodeComponent({
    name: 'card',
    mount(host, props) {
      log.mounts++
      current = props
      element = host
      return {
        update(next) { current = next; log.updates++ },
        destroy() { log.disposed++ }
      }
    }
  })
  const d = createDiagram({ container: '#diagram', data, components: [card] })
  return { d, log, props: () => current, host: () => element }
}

suite('组件节点', () => {
  test('移动、缩放、旋转时复用组件', () => {
    const { d, log, host } = example()
    d.updateNode('a', { x: 60, angle: 30 })
    d.setView({ scale: 2, offset: { x: 5, y: 5 } })
    d.flush()
    ok(host().style.transform.includes('125px,65px'))
    ok(host().style.transform.includes('rotate(30deg)'))
    eq(log.mounts, 1)
    eq(log.updates, 0)
    d.destroy()
  })

  test('组件写入、只读、撤销和快照', () => {
    const { d, props } = example()
    let source = ''
    d.on('changeset:committed', event => { source = event.source })
    props().update({ count: 5 })
    d.flush()
    eq(source, 'component')
    eq(props().data.count, 5)
    d.undo()
    d.setReadOnly(true)
    d.flush()
    eq(props().editable, false)
    props().update({ count: 7 })
    eq(d.node('a').data.count, 2)
    eq(JSON.parse(d.toJSON()).nodes[0].component, 'card')
    d.destroy()
  })

  test('隐藏、重挂与过期回调', () => {
    const { d, log, props } = example()
    const previous = props()
    d.hideNode('a')
    d.flush()
    eq(log.disposed, 1)
    d.showNode('a')
    d.flush()
    previous.update({ count: 99 })
    eq(d.node('a').data.count, 2)
    d.unmount()
    d.mount('#diagram')
    d.destroy()
    d.destroy()
    eq(log.mounts, 3)
    eq(log.disposed, 3)
  })

  test('缺失定义回退，拒绝重名', () => {
    const { d, log } = example()
    d.updateNode('a', { component: 'missing' })
    d.flush()
    eq(log.disposed, 1)
    eq(d.renderStats.drawnNodes, 1)
    d.destroy()
    throws(() => createDiagram({ components: [{ name: 'a' }, { name: 'a' }] }), 'duplicate')
  })

  test('框架桥接更新与卸载', () => {
    let disposed = 0
    let value
    const react = createReactNode('r', {}, { createElement: (_, props) => props }, {
      createRoot: () => ({ render(props) { value = props }, unmount() { disposed++ } })
    })
    const root = react.mount({}, { id: 'a' })
    root.update({ id: 'b' })
    eq(value.id, 'b')
    root.destroy()
    let state
    const vue = createVueNode('v', {}, {
      shallowRef: props => (state = { value: props }),
      createApp: () => ({ mount() {}, unmount() { disposed++ } })
    })
    const app = vue.mount({}, { id: 'a' })
    app.update({ id: 'b' })
    eq(state.value.id, 'b')
    app.destroy()
    eq(disposed, 2)
  })
})