import type { Diagram } from '../core/Diagram'

export function useInspector<T extends object>(diagram: Diagram<T, any>,
  validate: (draft: Readonly<T>) => string | undefined = () => undefined) {
  let id: string | undefined
  let original: T
  let revision = 0
  let draft: T
  const dirty = new Set<keyof T>()
  const cancel = () => {
    id = undefined
    dirty.clear()
  }

  return {
    cancel,
    select(next: string) {
      cancel()
      const node = diagram.nodes.get(next)
      if (node?.data == null) throw Error('Missing business data: ' + next)
      revision = diagram.store.revision.value
      original = structuredClone(node.data)
      draft = structuredClone(original)
      id = next
    },
    get value() { return id ? structuredClone(draft) : undefined },
    set<K extends keyof T>(key: K, value: T[K]) {
      if (!id) throw Error('No active draft')
      draft[key] = structuredClone(value)
      dirty.add(key)
    },
    commit() {
      if (!id) throw Error('No active draft')
      const node = diagram.nodes.get(id)
      if (!node?.data || !diagram.viewModel.allowed('editable', id)) throw Error('Node unavailable or locked')
      const changes: Partial<T> = {}
      for (const key of dirty) {
        if (diagram.store.fieldVersion('node', id, String(key)) > revision || JSON.stringify(node.data[key]) !== JSON.stringify(original[key])) {
          throw Error('Field conflict: ' + String(key))
        }
        changes[key] = draft[key]
      }
      const error = validate({ ...node.data, ...changes })
      if (error) throw Error(error)
      diagram.updateFields('node', id, changes, { source: 'inspector' })
      cancel()
    }
  }
}
