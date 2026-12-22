import { computed } from '../reactivity/index'
import type { DiagramData, NodeData, LinkData } from '../model/types'
import type { FieldIndex } from './changes'

type Bindings<T, V> = { name: string } & {
  [P in keyof V]?: (data: Readonly<T>) => V[P]
}
type Common = { visible: boolean; text: string }
type NodeStyle = Pick<NodeData, 'fill' | 'stroke' | 'icon' | 'opacity' | 'contents'> & Common & { progress: number }
type LinkStyle = Pick<LinkData, 'stroke' | 'strokeWidth' | 'label'> & Common

export function defineNodeView<T>(bindings: Bindings<T, NodeStyle>) {
  return { kind: 'node' as const, bindings }
}

export function defineLinkView<T>(bindings: Bindings<T, LinkStyle>) {
  return { kind: 'link' as const, bindings }
}

export type ViewDefinition = ReturnType<typeof defineNodeView<any>> | ReturnType<typeof defineLinkView<any>>

export function createProjection(fields: FieldIndex, views: ViewDefinition[]) {
  const definitions = new Map<string, ViewDefinition>()
  for (const view of views) {
    const key = view.kind + ':' + view.bindings.name
    if (definitions.has(key)) throw Error('Duplicate view: ' + key)
    definitions.set(key, view)
  }

  const cache = new Map<string, Array<[string, Readonly<{ value: unknown }>]>>()
  return (data: DiagramData): DiagramData => {
    const used = new Set<string>()
    function resolve<T extends NodeData | LinkData>(kind: 'node' | 'link', item: T): T {
      if (!item.view || item.data == null) return item
      const def = definitions.get(kind + ':' + item.view)
      if (!def) return item
      const id = item.id
      const key = JSON.stringify([kind, id, item.view])
      used.add(key)
      let bindings = cache.get(key)
      if (!bindings) {
        bindings = []
        for (const [name, fn] of Object.entries(def.bindings)) {
          if (typeof fn === 'function') {
            bindings.push([name, computed(() => fn(fields.read(kind, id).data))])
          }
        }
        cache.set(key, bindings)
      }
      const result = { ...item }
      for (const [field, ref] of bindings) {
        if (field === 'visible') result.hidden = item.hidden || !ref.value
        else if (field === 'text' && kind === 'link') (result as LinkData).label = String(ref.value)
        else if (field !== 'progress') Reflect.set(result, field, ref.value)
      }
      const progress = bindings.find(([field]) => field === 'progress')
      if (progress) {
        const node = result as NodeData
        node.contents = [
          { type: 'text', value: node.text ?? id },
          { type: 'progress', progress: Number(progress[1].value), max: 100 }
        ]
      }
      return result
    }

    const nodes = data.nodes.map(node => resolve('node', node))
    const links = data.links.map(link => resolve('link', link))
    for (const key of cache.keys()) if (!used.has(key)) cache.delete(key)
    return { ...data, nodes, links }
  }
}
