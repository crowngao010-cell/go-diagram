import { suite, test, ok, eq, throws, installDOM, El } from './harness'
import { createAdapter, createReactComponent, createVueComponent, SUPPORTED_FRAMEWORKS } from '../src/adapters/framework'
import { Diagram } from '../src/core/Diagram'

const data = () => ({
  nodes: [{ id: 'a', x: 0, y: 0, width: 100, height: 50, text: 'A' }],
  links: []
})

suite('框架适配封装', () => {
  test('支持的框架清单', () => eq(SUPPORTED_FRAMEWORKS.join(','), 'vanilla,react,vue'))
  test('createAdapter mount / update / destroy 全生命周期', () => {
    const env = installDOM()
    let ready = 0, destroyed = 0, changes = 0
    const adapter = createAdapter({ data: data(), onReady: () => ready++, onDestroy: () => destroyed++, onChange: () => changes++ })
    const diagram = adapter.mount('#diagram')
    ok(diagram instanceof Diagram)
    eq(ready, 1)
    eq(adapter.instance, diagram)
    adapter.update({ nodes: [], links: [] })
    eq(diagram.data.nodes.length, 0)
    ok(changes >= 1)
    adapter.destroy()
    eq(destroyed, 1)
    eq(adapter.instance, null)
    eq(env.svg.children.length >= 0, true)
  })
  test('mount 幂等', () => {
    installDOM()
    const adapter = createAdapter({ data: data() })
    const a = adapter.mount('#diagram')
    eq(adapter.mount('#diagram'), a)
    adapter.destroy()
  })
  test('React 组件使用注入的 React 原语', () => {
    installDOM()
    const effects: any[] = []
    const React: any = {
      useRef: (v: any) => ({ current: v ?? new El('div') }),
      useEffect: (fn: any, deps: any) => effects.push([fn, deps]),
      createElement: (tag: string, props: any) => ({ tag, props })
    }
    const View = createReactComponent(React)
    const out = View({ data: data(), className: 'diagram' })
    eq(out.tag, 'div')
    eq(out.props.className, 'diagram')
    eq(effects.length, 2)
    // 执行首个 effect 时会在 ref.current 上创建 Diagram
    const cleanup = effects[0][0]()
    ok(typeof cleanup === 'function')
  })
  test('React 注入非法对象报错', () => throws(() => createReactComponent({}), 'React'))
  test('Vue 组件定义含 setup 与生命周期', () => {
    installDOM()
    const hooks: string[] = []
    const Vue: any = {
      defineComponent: (def: any) => def,
      h: (tag: string, props: any) => ({ tag, props }),
      ref: (v: any) => ({ value: v ?? new El('div') }),
      onMounted: (fn: any) => hooks.push('mounted') && fn(),
      onBeforeUnmount: (fn: any) => hooks.push('unmount'),
      watch: () => {}
    }
    const component = createVueComponent(Vue)
    eq(component.name, 'DiagramView')
    ok(typeof component.setup === 'function')
    const render = component.setup({ data: data() })
    ok(typeof render === 'function')
    ok(hooks.includes('mounted') && hooks.includes('unmount'))
  })
  test('Vue 注入非法对象报错', () => throws(() => createVueComponent({}), 'Vue'))
})
