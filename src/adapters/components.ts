import { defineNodeComponent, NodeComponentProps } from '../view/components'

export function createReactNode<T>(
  name: string,
  component: any,
  React: { createElement: (...args: any[]) => any },
  client: { createRoot(host: HTMLElement): { render(element: any): void; unmount(): void } }
) {
  return defineNodeComponent<T>({
    name,
    mount(host, props) {
      const root = client.createRoot(host)
      const update = (next: NodeComponentProps<T>) => root.render(React.createElement(component, next))
      update(props)
      return { update, destroy: () => root.unmount() }
    }
  })
}

export function createVueNode<T>(
  name: string,
  component: any,
  Vue: {
    h: (...args: any[]) => any
    createApp: (...args: any[]) => { mount(host: HTMLElement): unknown; unmount(): void }
    shallowRef: (value: any) => { value: any }
  }
) {
  return defineNodeComponent<T>({
    name,
    mount(host, props) {
      const state = Vue.shallowRef(props)
      const app = Vue.createApp({ render: () => Vue.h(component, state.value) })
      app.mount(host)
      return {
        update(next) { state.value = next },
        destroy() { app.unmount() }
      }
    }
  })
}