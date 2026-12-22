import type { DiagramData } from '../model/types'
import { reactive, batch, toRaw } from '../reactivity/index'

export type EntityKind = 'node' | 'link' | 'group' | 'layer'
export type Operation = {
  kind: EntityKind
  id: string
  path: string[]
  before: unknown
  after: unknown
}
export interface ChangeSet {
  version: number
  source: string
  operations: Operation[]
}

type Fields = Record<string, unknown>
export function record(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function differences(a: unknown, b: unknown, visit: (path: string[], a: unknown, b: unknown) => void, path: string[] = []) {
  if (Object.is(a, b)) return
  if (record(a) && record(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const own = (item: Fields) => Object.prototype.hasOwnProperty.call(item, key) ? item[key] : undefined
      differences(own(a), own(b), visit, [...path, key])
    }
  } else if (JSON.stringify(a) !== JSON.stringify(b)) visit(path, a, b)
}

// 只同步有变化的叶子，保留其他代理的依赖关系。数组作为一个字段替换。
export class FieldIndex {
  private entries = reactive(Object.create(null) as Record<string, Fields>)
  private orders = new Map<EntityKind, string[]>()

  read(kind: EntityKind, id: string) {
    return this.entries[kind + ':' + id]
  }

  sync(data: DiagramData, nodes?: DiagramData['nodes']) {
    const operations: Operation[] = []
    batch(() => {
      for (const kind of ['node', 'link', 'group', 'layer'] as const) {
        if (nodes && kind !== 'node') continue
        const items = nodes ?? data[`${kind}s` as const] ?? []
        const ids = items.map(item => item.id)
        const previous = this.orders.get(kind) ?? []
        const pending = new Set(nodes ? [] : previous)
        const update = (id: string, item?: Fields) => {
          const key = kind + ':' + id
          const old = toRaw(this.entries)[key]
          differences(old, item, (path, before, after) => {
            operations.push({ kind, id, path, before, after: structuredClone(after) })
            let owner: Fields = this.entries
            let field = key
            for (const part of path) {
              owner = owner[field] as Fields
              field = part
            }
            if (field === '__proto__') {
              Object.defineProperty(owner, field, { value: structuredClone(after), enumerable: true, configurable: true })
              return
            }
            if (after === undefined) delete owner[field]
            else owner[field] = structuredClone(after)
          })
        }
        for (const item of items) {
          pending.delete(item.id)
          update(item.id, item)
        }
        if (nodes) continue
        for (const id of pending) update(id)
        if (ids.some((id, i) => id !== previous[i]) || ids.length !== previous.length) {
          operations.push({ kind, id: '', path: ['$order'], before: previous, after: ids.slice() })
          this.orders.set(kind, ids)
        }
      }
    })
    return operations
  }
}
