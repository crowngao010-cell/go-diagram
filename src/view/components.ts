import { releaseAll } from '../runtime/release'
import type { NodeData, Point } from '../model/types'
import { DEFAULT_W, DEFAULT_H } from './geometry'

export interface NodeComponentProps<T> {
  id: string
  data: (T extends object ? Readonly<T> : T) | undefined
  selected: boolean
  editable: boolean
  theme: string
  update(fields: Partial<T>): void
}

export interface NodeComponent<T> {
  name: string
  minZoom?: number
  /** 以组件根元素的布局尺寸更新模型，不受画布缩放影响。 */
  measure?: 'height' | 'both'
  mount(host: HTMLElement, props: NodeComponentProps<T>): {
    update(props: NodeComponentProps<T>): void
    destroy(): void
  }
}

export function defineNodeComponent<T>(component: NodeComponent<T>) {
  return component
}

type Entry = {
  host: HTMLElement
  name: string
  signature: string
  children?: MutationObserver
  observer?: ResizeObserver
  instance: ReturnType<NodeComponent<unknown>['mount']>
}

export class ComponentLayer {
  private root = document.createElement('div')
  private pending = new Map<string, { width?: number; height: number }>()
  private frame?: number
  get count() { return this.entries.size }
  private entries = new Map<string, Entry>()

  constructor(
    container: HTMLElement,
    private definitions: Map<string, NodeComponent<any>>,
    private props: (node: NodeData) => NodeComponentProps<any>,
    private resize: (sizes: Map<string, { width?: number; height: number }>) => void
  ) {
    Object.assign(this.root.style, {
      position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none'
    })
    this.root.setAttribute('data-component-layer', '')
    container.appendChild(this.root)
  }

  private observe(id: string, entry: Entry, mode: 'height' | 'both') {
    if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (this.entries.get(id) !== entry) return
      const root = entry.host.firstElementChild
      if (!(root instanceof HTMLElement) || !root.offsetHeight) return
      const size = { height: root.offsetHeight }
      this.pending.set(id, mode === 'both' && root.offsetWidth ? { ...size, width: root.offsetWidth } : size)
      if (this.frame === undefined) {
        this.frame = requestAnimationFrame(() => {
          this.frame = undefined
          const sizes = this.pending
          this.pending = new Map()
          if (sizes.size) this.resize(sizes)
        })
      }
    })
    entry.observer = observer
    const connect = () => {
      if (this.entries.get(id) !== entry) return
      observer.disconnect()
      observer.observe(entry.host)
      if (entry.host.firstElementChild) observer.observe(entry.host.firstElementChild, { box: 'border-box' })
    }
    const children = new MutationObserver(connect)
    children.observe(entry.host, { childList: true })
    entry.children = children
    connect()
  }

  draw(nodes: NodeData[], offset: Point, scale: number) {
    const seen = new Set<string>()
    for (const node of nodes) {
      const definition = node.component && this.definitions.get(node.component)
      if (!definition || scale < (definition.minZoom ?? 0)) continue
      const id = node.id
      const props = this.props(node)
      const signature = JSON.stringify(props)
      let entry = this.entries.get(id)
      if (entry && entry.name !== definition.name) {
        this.remove(id, entry)
        entry = undefined
      }
      if (!entry || signature !== entry.signature) {
        props.data = structuredClone(props.data)
      }
      if (!entry) {
        const host = document.createElement('div')
        host.setAttribute('data-component-id', id)
        Object.assign(host.style, {
          position: 'absolute', left: '0', top: '0', transformOrigin: '0 0',
          pointerEvents: 'none', overflow: 'hidden'
        })
        this.root.appendChild(host)
        try {
          const send = props.update
          props.update = fields => {
            if (this.entries.get(id)?.host === host) send(fields)
          }
          const instance = definition.mount(host, props)
          entry = { host, signature, name: definition.name, instance }
          this.entries.set(id, entry)
          if (definition.measure) this.observe(id, entry, definition.measure)
        } catch (error) {
          host.remove()
          throw error
        }
      } else if (signature !== entry.signature) {
        const send = props.update
        const host = entry.host
        props.update = fields => {
          if (this.entries.get(id)?.host === host) send(fields)
        }
        entry.instance.update(props)
        entry.signature = signature
      }

      const width = node.width ?? DEFAULT_W
      const height = node.height ?? DEFAULT_H
      const x = offset.x + node.x * scale
      const y = offset.y + node.y * scale
      Object.assign(entry.host.style, {
        width: width + 'px', height: height + 'px',
        opacity: String(node.opacity ?? 1), zIndex: String(seen.size),
        transform: `translate(${x}px,${y}px) scale(${scale}) translate(50%,50%) rotate(${node.angle ?? 0}deg) translate(-50%,-50%)`
      })
      seen.add(id)
    }
    for (const [id, entry] of this.entries) if (!seen.has(id)) this.remove(id, entry)
  }

  private remove(id: string, entry: Entry) {
    this.entries.delete(id)
    this.pending.delete(id)
    entry.observer?.disconnect()
    entry.children?.disconnect()
    try { entry.instance.destroy() } finally { entry.host.remove() }
  }

  destroy() {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame)
    releaseAll([
      ...Array.from(this.entries, ([id, entry]) => () => this.remove(id, entry)),
      () => this.root.remove()
    ])
  }
}