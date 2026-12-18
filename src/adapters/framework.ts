import { Diagram } from '../core/Diagram'
import type { DiagramData } from '../model/types'

/** 通用适配选项：受控 data / onChange / 生命周期回调，不依赖具体框架。 */
export type AdapterOptions = {
  data?: DiagramData
  /** 视图模型变更时回调，返回最新数据（用于受控组件同步） */
  onChange?: (data: DiagramData) => void
  onReady?: (diagram: Diagram) => void
  onDestroy?: () => void
}

/**
 * 框架无关的生命周期适配器：任何框架只需在挂载时调用 mount、卸载时调用 destroy。
 * React / Vue 封装都基于它，保证 destroy() 与多实例语义一致。
 */
export function createAdapter(options: AdapterOptions = {}) {
  let diagram: Diagram | null = null
  let unsubscribe: (() => void) | null = null
  return {
    get instance(): Diagram | null { return diagram },
    mount(container: string | HTMLElement): Diagram {
      if (diagram) return diagram
      diagram = new Diagram(container, options.data)
      unsubscribe = diagram.viewModel.on('changed', data => options.onChange?.(data))
      options.onReady?.(diagram)
      return diagram
    },
    update(data: DiagramData): void { diagram?.load(data) },
    destroy(): void {
      unsubscribe?.()
      unsubscribe = null
      diagram?.destroy()
      diagram = null
      options.onDestroy?.()
    }
  }
}

/**
 * React 适配：注入 React 实例（不引入 npm 依赖），返回可用 <DiagramView /> 组件。
 * 用法：const DiagramView = createReactComponent(React); <DiagramView data={data} onChange={setData} />
 */
export function createReactComponent(React: any) {
  if (!React?.useRef || !React?.useEffect || !React?.createElement) {
    throw new Error('createReactComponent 需要传入 React（含 useRef / useEffect / createElement）')
  }
  return function DiagramView(props: AdapterOptions & { className?: string; style?: Record<string, unknown> }) {
    const ref = React.useRef(null)
    const adapter = React.useRef(null)
    React.useEffect(() => {
      if (!ref.current) return
      adapter.current = createAdapter(props)
      adapter.current.mount(ref.current)
      return () => adapter.current?.destroy()
    }, [])
    React.useEffect(() => { if (props.data) adapter.current?.update(props.data) }, [props.data])
    return React.createElement('div', { ref, className: props.className, style: props.style })
  }
}

/**
 * Vue 适配：注入 Vue 实例（defineComponent / h / ref / onMounted / onBeforeUnmount / watch），
 * 返回组件定义对象，可用 app.component('DiagramView', createVueComponent(Vue)) 注册。
 */
export function createVueComponent(Vue: any) {
  const needed = ['defineComponent', 'h', 'ref', 'onMounted', 'onBeforeUnmount', 'watch']
  if (needed.some(key => !Vue?.[key])) throw new Error(`createVueComponent 需要传入 Vue（含 ${needed.join(' / ')}）`)
  return Vue.defineComponent({
    name: 'DiagramView',
    props: {
      data: { type: Object, default: undefined },
      onChange: { type: Function, default: undefined },
      onReady: { type: Function, default: undefined }
    },
    setup(props: any) {
      const root = Vue.ref(null)
      let adapter: ReturnType<typeof createAdapter> | null = null
      Vue.onMounted(() => {
        adapter = createAdapter({
          data: props.data,
          ...(props.onChange ? { onChange: props.onChange } : {}),
          ...(props.onReady ? { onReady: props.onReady } : {})
        })
        if (root.value) adapter.mount(root.value as HTMLElement)
      })
      Vue.onBeforeUnmount(() => adapter?.destroy())
      Vue.watch(() => props.data, (value: DiagramData | undefined) => { if (value) adapter?.update(value) }, { deep: true })
      return () => Vue.h('div', { ref: root, style: { width: '100%', height: '100%' } })
    }
  })
}

/** 文档站 / 示例集可用的框架清单。 */
export const SUPPORTED_FRAMEWORKS = ['vanilla', 'react', 'vue'] as const
