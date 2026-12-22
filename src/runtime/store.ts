import { DiagramViewModel } from '../core/DiagramViewModel'
import { DiagramData, NodeData, LinkData, LayerData } from '../model/types'
import { FieldIndex, EntityKind, Operation } from './changes'
import { batch, signal, toRaw } from '../reactivity/index'
import { assertValidDiagram } from '../core/schema'

type Changes<T extends { id: string }> = {
  added?: T[]
  updated?: Array<Partial<T> & { id: string }>
  removed?: string[]
}
export type GraphPatch<N = unknown, L = unknown> = {
  nodes?: Changes<NodeData<N>>
  links?: Changes<LinkData<L>>
}

function merge<T extends { id: string }>(items: T[], patch: Changes<T> = {}) {
  const map = new Map(items.map(item => [item.id, item]))
  for (const id of patch.removed ?? []) map.delete(id)
  for (const item of patch.added ?? []) {
    if (map.has(item.id)) throw new Error('Duplicate id: ' + item.id)
    map.set(item.id, item)
  }
  for (const update of patch.updated ?? []) {
    const item = map.get(update.id)
    if (!item) throw new Error('Unknown id: ' + update.id)
    Object.assign(item, update)
  }
  return [...map.values()]
}

export class GraphStore<N = unknown, L = unknown> {
  readonly revision = signal(0)
  private version = 0
  private versions = new Map<string, number>()

  fieldVersion(kind: EntityKind, id: string, field: string) {
    const version = (name?: string) => this.versions.get(JSON.stringify([kind, id, name])) ?? 0
    return Math.max(version(), version(field))
  }
  private nodeIndex = new Map<string, NodeData<N>>()
  private linkIndex = new Map<string, LinkData<L>>()

  readonly fields = new FieldIndex()

  constructor(private vm: DiagramViewModel, commit?: (operations: Operation[], version: number) => void) {
    this.fields.sync(vm.data)
    this.index()
    vm.on('transaction:rollback', () => this.index())
    vm.on('changed', () => {
      batch(() => {
        const operations = this.fields.sync(vm.data, vm.changedNodes)
        if (!vm.changedNodes) this.index()
        if (!operations.length) return
        for (const { kind, id, path } of operations) {
          if (!path.length || path[0] === 'data') {
            this.versions.set(JSON.stringify([kind, id, path[1]]), this.version + 1)
          }
        }
        this.revision.value = ++this.version
        commit?.(operations, this.version)
      })
    })
  }

  private index() {
    const refresh = <T extends { id: string }>(index: Map<string, T>, items: T[]) => {
      for (const item of items) if (index.get(item.id) !== item) index.set(item.id, item)
      if (index.size !== items.length) {
        const ids = new Set(items.map(item => item.id))
        for (const id of index.keys()) if (!ids.has(id)) index.delete(id)
      }
    }
    refresh(this.nodeIndex, this.data.nodes)
    refresh(this.linkIndex, this.data.links)
  }

  get data() {
    return this.vm.data as DiagramData<N, L>
  }

  get nodes() {
    this.revision.value
    return this.data.nodes
  }

  get links() {
    this.revision.value
    return this.data.links
  }

  getNode(id: string) {
    this.revision.value
    return this.vm.inTransaction ? this.nodes.find(n => n.id === id) : this.nodeIndex.get(id)
  }

  getLink(id: string) {
    this.revision.value
    return this.vm.inTransaction ? this.links.find(l => l.id === id) : this.linkIndex.get(id)
  }

  // 每次读取都解析当前实体，撤销和载入替换对象后旧句柄仍有效。
  node(id: string) {
    return this.handle('node', id) as NodeData<N> & { data: N }
  }

  link(id: string) {
    return this.handle('link', id) as LinkData<L> & { data: L }
  }

  group<G>(id: string) {
    return this.handle('group', id) as import('../model/types').GroupData<G> & { data: G }
  }

  private handle(kind: Exclude<EntityKind, 'layer'>, id: string) {
    const current = () => kind === 'node' ? this.vm.getNode(id)
      : kind === 'link' ? this.vm.getLink(id) : this.vm.getGroup(id)
    const read = (path: PropertyKey[]) => {
      const item = this.vm.inTransaction ? current() : this.fields.read(kind, id)
      if (!item) throw new Error('Unknown ' + kind + ': ' + id)
      return path.reduce<object>((obj, key) => Reflect.get(obj, key), item)
    }
    const wrap = (path: PropertyKey[]): object => {
      const change = (key: PropertyKey, value: unknown, remove: boolean) => {
        if ([...path, key].some(k => ['__proto__', 'constructor', 'prototype'].includes(String(k)))) return false
        const field = path[0] ?? key
        if (typeof field !== 'string' || ['id','__proto__','constructor','prototype'].includes(field)) return false
        const item = current()!
        const next = structuredClone(item)
        const owner = path.reduce<object>((obj, k) => Reflect.get(obj, k), next)
        if (remove) Reflect.deleteProperty(owner, key)
        else Reflect.set(owner, key, structuredClone(toRaw(value)))
        const patch = { [field]: Reflect.get(next, field) }
        if (kind === 'node') this.vm.updateNode(id, patch)
        else if (kind === 'link') this.vm.updateLink(id, patch)
        else this.vm.updateGroup(id, patch)
        return true
      }
      return new Proxy(Array.isArray(read(path)) ? [] : {}, {
        get: (_, key) => {
          const val = Reflect.get(read(path), key)
          return val && typeof val === 'object' ? wrap([...path, key]) : val
        },
        ownKeys: () => Reflect.ownKeys(read(path)),
        getOwnPropertyDescriptor: (_, key) => Reflect.getOwnPropertyDescriptor(read(path), key),
        set: (_, key, value) => change(key, value, false),
        deleteProperty: (_, key) => change(key, undefined, true)
      })
    }
    return wrap([])
  }

  applyPatch(patch: GraphPatch<N,L>) {
    const data = structuredClone(this.data)
    data.nodes = merge(data.nodes, patch.nodes)
    data.links = merge(data.links, patch.links)
    assertValidDiagram(data)
    this.vm.load(data, true)
  }

  layers = {
    all: () => this.data.layers ?? [],
    add: (layer: LayerData) => this.editLayers({ added: [layer] }),
    update: (id: string, changes: Partial<LayerData>) => this.editLayers({ updated: [{ ...changes, id }] }),
    hide: (id: string) => this.layers.update(id, { visible: false }),
    show: (id: string) => this.layers.update(id, { visible: true }),
    lock: (id: string) => this.layers.update(id, { locked: true }),
    unlock: (id: string) => this.layers.update(id, { locked: false }),
    remove: (id: string) => this.editLayers({ removed: [id] })
  }

  private editLayers(patch: Changes<LayerData>) {
    if (this.vm.permissions.readOnly) return
    const data = structuredClone(this.data)
    data.layers = merge(data.layers ?? [], patch)
    for (const item of [...data.nodes, ...data.links, ...data.groups ?? []]) {
      if (item.layer && patch.removed?.includes(item.layer)) delete item.layer
    }
    assertValidDiagram(data)
    this.vm.load(data, true)
  }
}
