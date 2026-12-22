import { createAdapter, createReactComponent, createVueComponent } from '/src/index.ts'

export function installHosts(el) {
  const root = el('host')
  let instance
  let unmount
  let version = 0
  function reset() {
    version++
    unmount?.()
    unmount = instance = undefined
    root.replaceChildren()
  }
  async function mount(name) {
    reset()
    const current = version
    let calls = 0
    let update
    const props = {
      incremental: true,
      data: { nodes: [{ id: 'n', x: 15, y: 20, text: '0' }], links: [] },
      onReady: diagram => { instance = diagram },
      onChange: value => {
        el('calls').textContent = name + ' 回传 ' + ++calls + ' 次'
        update(value)
      }
    }
    el('calls').textContent = '正在加载 ' + name
    try {
      if (name === 'React') {
        const React = await import('https://esm.sh/react@18.3.1')
        const { createRoot } = await import('https://esm.sh/react-dom@18.3.1/client?deps=react@18.3.1')
        if (version !== current) return
        const Component = createReactComponent(React)
        const app = createRoot(root)
        update = data => app.render(React.createElement(Component, { ...props, data, style: { height: '100%' } }))
        unmount = () => app.unmount()
        update(props.data)
      } else if (name === 'Vue') {
        const Vue = await import('https://esm.sh/vue@3.5.13')
        if (version !== current) return
        const Component = createVueComponent(Vue)
        const state = Vue.shallowRef(props.data)
        const app = Vue.createApp({ render: () => Vue.h(Component, { ...props, data: state.value }) })
        update = value => { state.value = value }
        app.mount(root)
        unmount = () => app.unmount()
      } else {
        const adapter = createAdapter(props)
        update = adapter.update
        adapter.mount(root)
        unmount = adapter.destroy
      }
      el('calls').textContent = name + ' 回传 0 次'
    } catch (error) {
      if (current === version) el('calls').textContent = '加载失败，请检查网络或切换原生示例'
    }
  }
  el('increment').onclick = () => {
    if (instance) instance.node('n').text = String(Number(instance.node('n').text) + 1)
  }
  el('react').onclick = () => mount('React')
  el('vue').onclick = () => mount('Vue')
  el('vanilla').onclick = () => mount('原生')
  mount('原生')
  return reset
}