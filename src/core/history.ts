import { record } from '../runtime/changes'
import { assertValidDiagram } from './schema'
import type { DiagramData, GroupData, LinkData, NodeData } from '../model/types'

/** 三类实体的 id 顺序，恢复现场时保证渲染顺序与原来一致。 */
type Order = { nodes: string[]; links: string[]; groups: string[] }
type EntityKey = string
/** 序列化状态：key = `类型:id`，value = 单条实体的 JSON。 */
type State = { entities: Map<EntityKey, string>; order: Order }
type Patch = {
  before: Map<EntityKey, string | null>
  after: Map<EntityKey, string | null>
  orderBefore: Order
  orderAfter: Order
}

const key = (type: 'node' | 'link' | 'group', id: string) => `${type}:${id}`

function serialize(data: DiagramData | undefined): State {
  const entities = new Map<EntityKey, string>()
  const order: Order = { nodes: [], links: [], groups: [] }
  for (const node of data?.nodes ?? []) { entities.set(key('node', node.id), JSON.stringify(node)); order.nodes.push(node.id) }
  for (const link of data?.links ?? []) { entities.set(key('link', link.id), JSON.stringify(link)); order.links.push(link.id) }
  for (const group of data?.groups ?? []) { entities.set(key('group', group.id), JSON.stringify(group)); order.groups.push(group.id) }
  if (data?.layers) entities.set('layers', JSON.stringify(data.layers))
  return { entities, order }
}

function deserialize(state: State): DiagramData {
  return {
    ...(state.entities.has('layers') ? { layers: JSON.parse(state.entities.get('layers')!) } : {}),
    nodes: state.order.nodes.map(id => JSON.parse(state.entities.get(key('node', id))!) as NodeData),
    links: state.order.links.map(id => JSON.parse(state.entities.get(key('link', id))!) as LinkData),
    ...(state.order.groups.length ? {
      groups: state.order.groups.map(id => JSON.parse(state.entities.get(key('group', id))!) as GroupData)
    } : {})
  }
}

const sameOrder = (a: Order, b: Order) =>
  a.nodes.join(',') === b.nodes.join(',') && a.links.join(',') === b.links.join(',') && a.groups.join(',') === b.groups.join(',')

/** 计算两个状态之间的增量：只保存发生变化的实体字符串，而非整棵数据快照。 */
function diff(before: State, after: State): Patch | undefined {
  const changed = new Set<EntityKey>([...before.entities.keys(), ...after.entities.keys()])
  const patch: Patch = {
    before: new Map(), after: new Map(),
    orderBefore: before.order, orderAfter: after.order
  }
  for (const k of changed) {
    const a = before.entities.get(k) ?? null
    const b = after.entities.get(k) ?? null
    if (a !== b) { patch.before.set(k, a); patch.after.set(k, b) }
  }
  if (!patch.before.size && sameOrder(before.order, after.order)) return undefined
  return patch
}

function applyPatch(state: State, patch: Patch, side: 'before' | 'after', conflicts: string[]): State {
  const entities = new Map(state.entities)
  const undo = side === 'before'
  const origin = undo ? patch.after : patch.before
  const from = undo ? patch.orderAfter : patch.orderBefore
  const to = undo ? patch.orderBefore : patch.orderAfter
  const order = { ...state.order }
  for (const type of Object.keys(order) as (keyof Order)[]) {
    if (JSON.stringify(from[type]) === JSON.stringify(to[type])) continue
    if (JSON.stringify(order[type]) !== JSON.stringify(from[type])) throw Error('History order conflict: ' + type)
    order[type] = to[type]
  }

  function merge(live: unknown, expected: unknown, target: unknown, path: string): unknown {
    if (JSON.stringify(expected) === JSON.stringify(target)) return live
    if (JSON.stringify(live) === JSON.stringify(expected)) return target
    if (record(live) && record(expected) && record(target)) {
      const result = Object.assign(Object.create(null), live)
      for (const key of new Set([...Object.keys(expected), ...Object.keys(target)])) {
        result[key] = merge(live[key], expected[key], target[key], path + '.' + key)
      }
      return result
    }
    conflicts.push(path)
    return live
  }

  for (const [k, target] of patch[side]) {
    const live = entities.get(k) ?? null
    const expected = origin.get(k) ?? null
    if (live === expected) {
      if (target === null) entities.delete(k)
      else entities.set(k, target)
    } else {
      if (!live || !target || !expected) throw Error('History entity conflict: ' + k)
      entities.set(k, JSON.stringify(merge(JSON.parse(live), JSON.parse(expected), JSON.parse(target), k)))
    }
  }
  return { entities, order }
}

const bytesOf = (patch: Patch) => {
  let sum = 0
  for (const value of patch.before.values()) sum += value?.length ?? 0
  for (const value of patch.after.values()) sum += value?.length ?? 0
  return sum
}

export type HistoryStats = { entries: number; redoEntries: number; bytes: number; checkpointBytes: number }

/**
 * 增量历史（v0.5）：用「实体级 diff 补丁」替代每次 `structuredClone(this.data)`。
 * - record(data) 在修改前调用：先归档上一手势的差异，再把当前状态记为本手势起点；
 * - 手势期间的差异不会立即入栈，但通过绑定的实时数据提供者按需计算，
 *   使 historySize / stats 立刻反映「可撤销一步」而空手势仍为 0；
 * - undo / redo 只重建受影响的实体，内存占用与「改动量」成正比而非「图规模 × 历史步数」。
 */
export class History {
  /** 最近一次归档的手势终点状态（也是下一手势的起点） */
  private checkpoint: State
  /** 当前手势的起点；null 表示没有未归档的手势 */
  private gesture: State | null = null
  private past: Patch[] = []
  private future: Patch[] = []
  /** 绑定实时数据：ViewModel 的数据对象会在 undo / load 时被替换，需要动态取值。 */
  private provider?: () => DiagramData | undefined
  private bound = false
  /** 未绑定 provider 时的兜底：record / reset 传入的对象（测试与独立使用场景原地修改）。 */
  private live?: DiagramData

  constructor(data?: DiagramData, provider?: () => DiagramData | undefined) {
    this.checkpoint = serialize(data)
    this.live = data
    if (provider) this.bind(provider)
  }

  /** 绑定实时数据源，使手势中的统计与 UI 可用性判断保持准确。 */
  bind(provider: () => DiagramData | undefined): void {
    this.provider = provider
    this.bound = true
  }

  private current(): DiagramData | undefined {
    return this.bound ? this.provider?.() : this.live
  }

  /** 当前手势已产生、但尚未归档的补丁（无手势或无数据时为 undefined）。 */
  private pendingPatch(): Patch | undefined {
    if (!this.gesture) return undefined
    const data = this.current()
    return data ? diff(this.gesture, serialize(data)) : undefined
  }

  /** 把 checkpoint → data 的差异归档；返回是否产生了实际补丁。 */
  conflicts: string[] = []
  limit = Infinity

  private finalize(data: DiagramData): boolean {
    const now = serialize(data)
    const patch = diff(this.checkpoint, now)
    this.checkpoint = now
    this.gesture = null
    if (!patch) return false
    this.past.push(patch)
    if (this.past.length > this.limit) this.past.shift()
    return true
  }

  /** 事务/修改开始前调用：归档上一笔修改，标记新手势，并清空 redo 栈。 */
  record(data: DiagramData): boolean {
    const changed = this.finalize(data)
    this.future = []
    this.gesture = this.checkpoint
    if (!this.bound) this.live = data
    return changed
  }

  saveGesture(data?: DiagramData) {
    if (data && this.gesture) this.finalize(data)
    const checkpoint = this.checkpoint
    const gesture = this.gesture
    const past = this.past.slice()
    const future = this.future.slice()
    return () => {
      this.checkpoint = checkpoint
      this.gesture = gesture
      this.past = past
      this.future = future
    }
  }

  undo(data: DiagramData): DiagramData | undefined {
    this.finalize(data)
    this.conflicts = []
    const patch = this.past[this.past.length - 1]
    if (!patch) return undefined
    const previous = applyPatch(serialize(data), patch, 'before', this.conflicts)
    assertValidDiagram(deserialize(previous))
    this.past.pop()
    this.checkpoint = previous
    this.future.push(patch)
    return deserialize(previous)
  }

  redo(data: DiagramData): DiagramData | undefined {
    this.finalize(data)
    this.conflicts = []
    const patch = this.future[this.future.length - 1]
    if (!patch) return undefined
    const next = applyPatch(serialize(data), patch, 'after', this.conflicts)
    assertValidDiagram(deserialize(next))
    this.future.pop()
    this.checkpoint = next
    this.past.push(patch)
    return deserialize(next)
  }

  rebaseGestureStart(data: DiagramData) {
    this.checkpoint = serialize(data)
    this.gesture = null
  }

  /** 在拖动的手势基线上合并业务推送，保留未完成的移动。 */
  rebaseGesture(before: DiagramData, after: DiagramData) {
    if (!this.gesture) return this.rebase(before, after)
    const incoming = diff(serialize(before), serialize(after))
    if (!incoming) return
    const conflicts: string[] = []
    try {
      const next = applyPatch(this.checkpoint, incoming, 'after', conflicts)
      if (conflicts.length) return this.rebase(before, after)
      this.checkpoint = next
    } catch {
      // 结构替换不能安全地合并手势，按原有策略分段归档。
      return this.rebase(before, after)
    }
    this.gesture = this.checkpoint
  }

  rebase(before: DiagramData, after: DiagramData) {
    this.finalize(before)
    this.checkpoint = serialize(after)
  }

  /** 丢弃全部历史并重置检查点（load 新图时使用，可选）。 */
  reset(data?: DiagramData) {
    this.checkpoint = serialize(data)
    this.gesture = null
    this.past = []
    this.future = []
    if (!this.bound) this.live = data
  }

  /** 可撤销步数：已归档补丁 + 当前手势中确实产生的差异。 */
  get historySize() { return Math.min(this.limit, this.past.length + (this.pendingPatch() ? 1 : 0)) }
  get futureSize() { return this.future.length }

  /** 历史占用（字节，按字符串长度估算），用于性能基准。 */
  get stats(): HistoryStats {
    const pending = this.pendingPatch()
    let checkpointBytes = 0
    for (const value of this.checkpoint.entities.values()) checkpointBytes += value.length
    return {
      entries: this.past.length + this.future.length + (pending ? 1 : 0),
      redoEntries: this.future.length,
      bytes: [...this.past, ...this.future, ...(pending ? [pending] : [])]
        .reduce((sum, patch) => sum + bytesOf(patch), 0),
      checkpointBytes
    }
  }
}
