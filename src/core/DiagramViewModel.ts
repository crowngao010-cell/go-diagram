import { reflowContainers, ContainerLayout } from '../model/container'
import { Permissions } from '../model/base'
import { assertValidDiagram } from './schema'
import { ConnectionValidator, validConnection } from '../model/ports'
import { Bounds, DiagramData, GroupData, LinkData, NodeData, Point } from '../model/types'
import {
  clampNodeToBounds, computeGroupBounds, constraintBounds, groupDescendants,
  groupOfNode, refreshGroups, translateBounds
} from '../model/group'
import { autoSizeNodes } from '../model/autoSize'
import { displayData, visibleGraph, VisibleGraph } from '../model/visible'
import { EventBus } from './EventBus'
import { Layout, LayoutOptions } from '../layout/Layout'
import { History, HistoryStats } from './history'

export type Selection = { nodes: string[]; links: string[] }
export type Clipboard = DiagramData

export type DiagramEvents = {
  'node:beforeDelete': { node: NodeData; preventDefault(): void }
  'transaction:commit': string
  'transaction:rollback': string
  nodeUpdated: NodeData
  linkUpdated: LinkData
  changed: DiagramData
  selectionChanged: Selection
  nodeMoved: NodeData
  nodeCreated: NodeData
  nodeDeleted: { id: string }
  linkCreated: LinkData
  linkDeleted: { id: string }
}

/**
 * 状态中枢。节点与连线各自维护选中集合；一次拖拽手势只压入一条历史快照。
 */
export class DiagramViewModel extends EventBus<DiagramEvents> {
  data: DiagramData
  selectedNodes = new Set<string>()
  selectedLinks = new Set<string>()
  /** 增量历史：只记录变化的实体，不再整图 structuredClone */
  private history = new History()
  /** 事务进行中：快照延迟到首次实际修改时压入，避免空手势污染历史 */
  private transactionDepth = 0
  private pendingSnapshot = false

  constructor(data: DiagramData = { nodes: [], links: [] }) {
    super()
    this.data = structuredClone(data)
    refreshGroups(this.data)
    this.reflow()
    this.fullRefresh = false
    this.history.reset(this.data)
    // 数据对象会在 undo / load 时被替换，绑定实时取值让手势中的历史统计保持准确
    this.history.bind(() => this.data)
  }

  // ---- 选中 ----

  get selection(): Selection {
    return { nodes: [...this.selectedNodes], links: [...this.selectedLinks] }
  }

  /** 兼容旧 API：只读的选中节点 id 视图 */
  get selectedIds(): Set<string> { return this.selectedNodes }

  get selectedId() { return this.selectedNodes.values().next().value as string | undefined }

  isSelected(id: string) { return this.selectedNodes.has(id) || this.selectedLinks.has(id) }

  selectNode(id: string | null, additive = false) {
    if (id && !this.allowed('selectable', id)) return
    if (!additive) this.clearSelection(false)
    if (!id) { this.emitSelection(); return }
    if (additive && this.selectedNodes.has(id)) this.selectedNodes.delete(id)
    else this.selectedNodes.add(id)
    this.emitSelection()
  }

  selectLink(id: string | null, additive = false) {
    if (id && !this.allowed('selectable', id)) return
    if (!additive) this.clearSelection(false)
    if (!id) { this.emitSelection(); return }
    if (additive && this.selectedLinks.has(id)) this.selectedLinks.delete(id)
    else this.selectedLinks.add(id)
    this.emitSelection()
  }

  select(ids: string[], additive = false) {
    if (!additive) this.clearSelection(false)
    for (const id of ids) {
      if (!this.allowed('selectable', id)) continue
      if (this.getNode(id)) this.selectedNodes.add(id)
      else if (this.getLink(id)) this.selectedLinks.add(id)
    }
    this.emitSelection()
  }

  selectAll() {
    const visible = displayData(this.data)
    this.selectedNodes = new Set(visible.nodes.filter(n => !n.hidden && this.allowed("selectable", n.id)).map(node => node.id))
    this.selectedLinks = new Set(visible.links.filter(l => !l.hidden && this.allowed("selectable", l.id)).map(link => link.id))
    this.emitSelection()
  }

  clearSelection(emit = true) {
    const had = this.selectedNodes.size > 0 || this.selectedLinks.size > 0
    this.selectedNodes.clear()
    this.selectedLinks.clear()
    if (emit && had) this.emitSelection()
  }

  private emitSelection() { this.emit('selectionChanged', this.selection) }

  // ---- 查询 ----

  getNode(id: string) { return this.data.nodes.find(node => node.id === id) }
  getLink(id: string) { return this.data.links.find(link => link.id === id) }
  getNodePosition(id: string): Point | undefined {
    const node = this.getNode(id)
    return node ? { x: node.x, y: node.y } : undefined
  }

  // ---- 组合 ----

  get groups(): GroupData[] { return this.data.groups ?? [] }

  getGroup(id: string) { return this.groups.find(group => group.id === id) }

  /** 组合的外框边界（显式 bounds 优先，缺省时由成员包围盒推导）。 */
  getGroupBounds(id: string): Bounds | undefined {
    const group = this.getGroup(id)
    if (!group) return undefined
    return group.bounds ?? computeGroupBounds(this.data, group)
  }

  groupOf(nodeId: string) { return groupOfNode(this.data, nodeId) }

  /** 新增组合定义；成员中不存在的节点 id 会被剔除，边界自动补齐。 */
  addGroup(group: GroupData) {
    if (!this.allowed('groupable')) throw new Error('Grouping disabled')
    if (this.getGroup(group.id)) throw new Error(`Group already exists: ${group.id}`)
    if (group.container || this.groups.some(g => g.container)) {
      assertValidDiagram({ ...this.data, groups: [...this.groups, group] })
    }
    this.snapshot()
    const copy = structuredClone(group)
    if (!this.data.groups) this.data.groups = []
    this.data.groups.push(copy)
    refreshGroups(this.data)
    this.changed()
    return copy
  }

  /** 用一组节点快速创建组合，返回新组合定义。 */
  createGroup(nodeIds: string[], options: Partial<GroupData> = {}): GroupData | undefined {
    const ids = [...new Set(nodeIds)].filter(id => this.getNode(id))
    if (!ids.length) return undefined
    const existing = new Set(this.groups.map(group => group.id))
    let index = 1
    while (existing.has(`group-${index}`)) index++
    return this.addGroup({
      ...options,
      id: options.id && !existing.has(options.id) ? options.id : `group-${index}`,
      label: options.label ?? `组合 ${index}`,
      nodes: ids
    })
  }

  /** 解散组合（含后代组合定义）：只移除组合定义，成员节点保留。 */
  removeGroup(id: string) {
    if (!this.allowed('groupable', id)) return
    if (!this.getGroup(id)) return
    this.snapshot()
    const removed = new Set([id, ...groupDescendants(this.data, id)])
    this.data.groups = this.groups.filter(group => !removed.has(group.id))
    this.changed()
  }

  /** 折叠 / 展开组合：成员数据不变，只切换显示形态。 */
  setGroupCollapsed(id: string, collapsed: boolean) {
    if (!this.allowed('groupable', id)) return
    const group = this.getGroup(id)
    if (!group || group.collapsed === collapsed) return
    this.snapshot()
    group.collapsed = collapsed
    this.changed()
  }

  /** 缩放组合外框：成员坐标按外框比例缩放，边界更新。 */
  resizeGroup(id: string, bounds: Bounds) {
    if (!this.allowed('resizable', id)) return
    const group = this.getGroup(id)
    if (!group) return
    if (group.nodes.some(member => !this.allowed('resizable', member))) return
    if (group.container) return
    const old = this.getGroupBounds(id)
    if (!old || old.width <= 0 || old.height <= 0) return
    this.snapshot()
    const sx = bounds.width / old.width
    const sy = bounds.height / old.height
    for (const nodeId of group.nodes) {
      const node = this.getNode(nodeId)
      if (!node) continue
      node.x = bounds.x + (node.x - old.x) * sx
      node.y = bounds.y + (node.y - old.y) * sy
      if (node.width) node.width = Math.max(20, node.width * sx)
      if (node.height) node.height = Math.max(20, node.height * sy)
    }
    group.bounds = { ...bounds }
    this.changed()
  }

  /** 整组复制：成员与组内连线一起复制，新 id 自动重映射。 */
  copyGroup(id: string, offset: Point = { x: 40, y: 40 }): string[] {
    const group = this.getGroup(id)
    if (!group) return []
    if (!this.allowed('copyable', id) || !this.allowed('editable')) return []
    const ids = [id, ...groupDescendants(this.data, id)]
    const memberIds = new Set(ids.flatMap(gid => this.getGroup(gid)?.nodes ?? []))
    this.snapshot()
    const used = new Set([...this.data.nodes.map(n => n.id), ...this.data.links.map(l => l.id)])
    const fresh = (base: string) => {
      let candidate = `${base}-copy`
      let i = 2
      while (used.has(candidate)) candidate = `${base}-copy-${i++}`
      used.add(candidate)
      return candidate
    }
    const remap = new Map<string, string>()
    const nodes = this.data.nodes.filter(n => memberIds.has(n.id)).map(node => {
      const copy = { ...structuredClone(node), id: fresh(node.id), x: node.x + offset.x, y: node.y + offset.y }
      remap.set(node.id, copy.id)
      return copy
    })
    const links = this.data.links
      .filter(link => remap.has(link.from) && remap.has(link.to))
      .map(link => ({ ...structuredClone(link), id: fresh(link.id), from: remap.get(link.from)!, to: remap.get(link.to)! }))
    const groupRemap = new Map<string, string>()
    for (const gid of ids) groupRemap.set(gid, fresh(gid))
    const groups = this.data.groups!.filter(g => groupRemap.has(g.id)).map(g => {
      const copy = structuredClone(g)
      copy.id = groupRemap.get(g.id)!
      copy.nodes = copy.nodes.map(nodeId => remap.get(nodeId) ?? nodeId)
      if (copy.parent) copy.parent = groupRemap.get(copy.parent) ?? copy.parent
      if (copy.bounds) copy.bounds = translateBounds(copy.bounds, offset)
      return copy
    })
    this.data.nodes.push(...nodes)
    this.data.links.push(...links)
    this.data.groups!.push(...groups)
    refreshGroups(this.data)
    this.changed()
    return nodes.map(node => node.id)
  }

  /** 删除组合及其全部成员节点（连带关联连线）。 */
  removeGroupWithNodes(id: string) {
    if (!this.allowed('deletable', id)) return
    const group = this.getGroup(id)
    if (!group) return
    const ids = [id, ...groupDescendants(this.data, id)]
    const members = new Set(ids.flatMap(gid => this.getGroup(gid)?.nodes ?? []))
    if (!members.size) return
    this.snapshot()
    this.data.nodes = this.data.nodes.filter(node => !members.has(node.id))
    this.data.links = this.data.links.filter(link => !members.has(link.from) && !members.has(link.to))
    this.data.groups = this.groups.filter(g => !ids.includes(g.id))
    this.selectedNodes.clear()
    this.selectedLinks.clear()
    refreshGroups(this.data, true)
    this.changed()
    this.emitSelection()
  }

  /** 复杂内容节点按内容总高自适应尺寸（只影响 autoSize 标记的节点，除非 onlyFlagged=false）。 */
  autoSizeNodes(onlyFlagged = true): string[] {
    const probe = autoSizeNodes(structuredClone(this.data), onlyFlagged)
    if (!probe.changed) return []
    this.snapshot()
    const result = autoSizeNodes(this.data, onlyFlagged)
    refreshGroups(this.data, true)
    this.changed()
    return result.ids
  }

  /** 校验建连合法性：不允许自环与同向重复边 */
  canLink(from: string, to: string) {
    return from !== to && !!this.getNode(from) && !!this.getNode(to)
      && !this.data.links.some(link => link.from === from && link.to === to)
  }

  // ---- 事务：把多次坐标修改合并为一条历史 ----

  private restoreGesture?: () => void
  private gestureRebased = false

  beginGesture() {
    this.gestureRebased = false
    const restore = this.history.saveGesture(this.data)
    const positions = this.data.nodes.map(n => ({ n, x: n.x, y: n.y }))
    const groups = this.groups.map(g => ({ g, bounds: g.bounds && { ...g.bounds } }))
    this.restoreGesture = () => {
      const current = new Map(this.data.nodes.map(n => [n.id, n]))
      for (const { n, x, y } of positions) {
        const node = current.get(n.id)
        if (node) Object.assign(node, { x, y })
      }
      for (const { g, bounds } of groups) {
        const group = this.getGroup(g.id)
        if (group) group.bounds = bounds
      }
      restore()
      if (this.gestureRebased) this.history.rebaseGestureStart(this.data)
      this.changed()
    }
    this.beginTransaction()
  }

  finishGesture() {
    this.restoreGesture = undefined
    this.endTransaction()
  }

  cancelGesture() {
    const restore = this.restoreGesture
    this.finishGesture()
    restore?.()
  }

  beginTransaction() {
    this.transactionDepth++
    if (this.transactionDepth === 1) this.pendingSnapshot = true
  }

  endTransaction() {
    if (this.transactionDepth === 0) return
    this.transactionDepth--
    if (this.transactionDepth === 0) this.pendingSnapshot = false
  }

  get inTransaction() { return this.atomicDepth > 0 }
  permissions: Permissions = {}
  private atomicDepth = 0
  private queued: Array<() => void> = []
  private dirty = false

  allowed(action: keyof Permissions, id?: string, unlocking = false, movingGroup = false) {
    const element = id ? this.getNode(id) ?? this.getLink(id) ?? this.getGroup(id) : undefined
    const parents = id ? this.groups.filter(g => g.nodes.includes(id)) : []
    for (const g of [...parents, ...this.groups.filter(g => g.id === id && g.container)]) {
      let cursor: GroupData | undefined = g
      while (cursor?.container && cursor.parent) {
        const parent = this.getGroup(cursor.parent)
        if (!parent || parents.includes(parent)) break
        parents.push(parent)
        cursor = parent
      }
    }
    if (!movingGroup && action === 'movable' && parents.some(g => g.container)) return false
    const items = [element, ...parents].flatMap(item => item
      ? [item, this.data.layers?.find(layer => layer.id === item.layer)] : [])
    return [{ permissions: this.permissions, locked: false }, ...items].every(item =>
      item?.permissions?.[action] !== false &&
      (['selectable','pannable','zoomable'].includes(action) || ((!item?.locked || (unlocking && item === element)) && !item?.permissions?.readOnly)))
  }

  setHistoryLimit(limit: number) { this.history.limit = Math.max(0, limit) }

  beginAtomic(name: string, record = true) {
    const before = structuredClone(this.data)
    const selected = this.selection
    const length = this.queued.length
    const dirty = this.dirty
    const touched = new Map(this.touched)
    const full = this.fullRefresh
    const appearance = this.appearanceOnly
    const positions = this.positionsOnly
    const depth = ++this.atomicDepth
    let closed = false
    const finish = (commit: boolean) => {
      if (closed) return
      if (depth !== this.atomicDepth) throw new Error('Close nested transactions first')
      if (commit && depth === 1) assertValidDiagram(this.data)
      closed = true
      this.atomicDepth--
      if (!commit) {
        this.data = before
        this.selectedNodes = new Set(selected.nodes)
        this.selectedLinks = new Set(selected.links)
        this.queued.length = length
        this.dirty = dirty
        this.touched = touched
        this.fullRefresh = full
        this.appearanceOnly = appearance
        this.positionsOnly = positions
        super.emit('transaction:rollback', name)
        return
      }
      if (this.atomicDepth) return
      const queue = this.queued.splice(0)
      const modified = this.dirty
      this.dirty = false
      if (modified) {
        if (!record) this.reflow()
        if (record) this.history.record(before)
        else if (this.restoreGesture) {
          this.history.rebaseGesture(before, this.data)
          this.gestureRebased = true
        } else this.history.rebase(before, this.data)
        this.publishChanges(!record)
      }
      queue.forEach(notify => notify())
      super.emit('transaction:commit', name)
    }
    return { commit: () => finish(true), rollback: () => finish(false) }
  }

  override emit<K extends keyof DiagramEvents>(key: K, value: DiagramEvents[K]) {
    if (!this.atomicDepth || key === 'node:beforeDelete') super.emit(key, value)
    else if (key === 'changed') this.dirty = true
    else this.queued.push(() => super.emit(key, value))
  }

  private snapshot() {
    if (this.atomicDepth) return
    if (this.transactionDepth > 0) {
      if (!this.pendingSnapshot) return
      this.pendingSnapshot = false
    }
    this.history.record(this.data)
  }

  // ---- 增删改 ----

  private canChangeNode(id: string, changes: Partial<NodeData>) {
    if (('x' in changes || 'y' in changes) && !this.allowed('movable', id)) return false
    if (('width' in changes || 'height' in changes) && !this.allowed('resizable', id)) return false
    if ('angle' in changes && !this.allowed('rotatable', id)) return false
    return true
  }

  reorderContainer(id: string, order: string[]) {
    const group = this.getGroup(id)
    if (!group?.container) throw Error('Unknown container: ' + id)
    if (!this.allowed('editable', id) || !this.allowed('groupable', id)) return false
    const members = new Set(group.nodes)
    if (order.length !== members.size || new Set(order).size !== members.size || order.some(n => !members.has(n))) {
      throw Error('Expected a permutation of container members')
    }
    if (order.every((n, i) => n === group.nodes[i])) return false
    this.snapshot()
    group.nodes = order.slice()
    this.changed()
    return true
  }

  updateGroup(id: string, changes: Partial<GroupData>) {
    const group = this.getGroup(id)
    if (!group || !this.allowed('editable', id)) return
    if ('container' in changes || group.container) {
      assertValidDiagram({ ...this.data, groups: this.groups.map(g => g === group ? { ...g, ...changes, id } : g) })
    }
    if ('nodes' in changes || 'parent' in changes) throw new Error('Use group membership methods')
    this.snapshot()
    Object.assign(group, structuredClone(changes), { id })
    this.changed()
  }

  updateNode(id: string, changes: Partial<NodeData>) {
    if (!this.allowed('editable', id, changes.locked === false && Object.keys(changes).length === 1)) return
    const node = this.getNode(id)
    if (!node || !this.canChangeNode(id, changes)) return
    if (Object.entries(changes).every(([key, value]) =>
      JSON.stringify(Reflect.get(node, key)) === JSON.stringify(value))) return
    this.snapshot()
    Object.assign(node, structuredClone(changes), { id })
    this.changed(node, Object.keys(changes).every(key =>
      ['data', 'text', 'fill', 'stroke', 'opacity'].includes(key)),
      Object.keys(changes).every(key => key === 'x' || key === 'y'))
    this.emit('nodeUpdated', node)
  }

  addNode(node: NodeData) {
    if (!this.allowed('editable')) return
    if (this.getNode(node.id)) throw new Error(`Node already exists: ${node.id}`)
    this.snapshot()
    this.data.nodes.push(structuredClone(node))
    this.changed()
    this.emit('nodeCreated', node)
  }

  private mayDelete(id: string) {
    const node = this.getNode(id)
    if (!node || !this.allowed('deletable', id)) return false
    let canceled = false
    this.emit('node:beforeDelete', { node, preventDefault: () => { canceled = true } })
    return !canceled
  }

  removeNode(id: string) {
    if (!this.mayDelete(id)) return
    if (!this.getNode(id)) return
    this.snapshot()
    this.data.nodes = this.data.nodes.filter(node => node.id !== id)
    const removed = this.data.links.filter(link => link.from === id || link.to === id)
    this.data.links = this.data.links.filter(link => link.from !== id && link.to !== id)
    this.selectedNodes.delete(id)
    for (const link of removed) this.selectedLinks.delete(link.id)
    refreshGroups(this.data, true)
    this.changed()
    this.emitSelection()
    this.emit('nodeDeleted', { id })
    for (const link of removed) this.emit('linkDeleted', { id: link.id })
  }

  validator?: ConnectionValidator

  canConnect(link: LinkData) {
    return this.allowed("linkable", link.from) && this.allowed("linkable", link.to) && validConnection(this.data, link, this.validator)
  }

  updateLink(id: string, changes: Partial<LinkData>) {
    if (!this.allowed('editable', id)) return
    const link = this.getLink(id)
    if (!link) return
    const next = { ...link, ...structuredClone(changes), id }
    if (['from', 'to', 'fromPort', 'toPort'].some(key => key in changes)) {
      if (!this.allowed('relinkable', id)) return
      if (!this.canConnect(next)) throw new Error('Invalid link')
    }
    this.snapshot()
    Object.assign(link, next)
    this.changed()
    this.emit('linkUpdated', link)
  }

  updateNodes(changes: Map<string, Partial<NodeData>>) {
    if (!this.allowed('editable')) return
    if (!changes.size) return
    this.snapshot()
    for (const node of this.data.nodes) {
      const patch = changes.get(node.id)
      if (patch && this.allowed('editable', node.id) && this.canChangeNode(node.id, patch)) Object.assign(node, structuredClone(patch), { id: node.id })
    }
    refreshGroups(this.data, true)
    this.changed()
  }

  addLink(link: LinkData) {
    if (!this.allowed('linkable')) return
    if (this.getLink(link.id)) throw new Error(`Link already exists: ${link.id}`)
    if (!this.canConnect(link)) throw new Error('Invalid link: self-loop, duplicate or missing endpoint')
    this.snapshot()
    this.data.links.push(structuredClone(link))
    this.changed()
    this.emit('linkCreated', link)
  }

  removeLink(id: string) {
    if (!this.allowed('deletable', id)) return
    if (!this.getLink(id)) return
    this.snapshot()
    this.data.links = this.data.links.filter(link => link.id !== id)
    this.selectedLinks.delete(id)
    this.changed()
    this.emitSelection()
    this.emit('linkDeleted', { id })
  }

  /** 目标坐标受所属组合边界钳制（contain=false 或不在组合内则不限制）。 */
  private constrainedPosition(node: NodeData, x: number, y: number): Point {
    const bounds = constraintBounds(this.data, node.id)
    return bounds ? clampNodeToBounds(node, bounds, x, y) : { x, y }
  }

  moveNode(id: string, x: number, y: number) {
    if (!this.allowed('movable', id)) return
    const node = this.getNode(id)
    if (!node) return
    this.snapshot()
    const target = this.constrainedPosition(node, x, y)
    node.x = target.x
    node.y = target.y
    this.changed(node, false, true)
    this.emit('nodeMoved', node)
  }

  /** 批量平移选中节点，整批只触发一次 changed；组内成员不会越出外框 */
  canTranslateSelection(delta: Point) {
    for (const id of this.selectedNodes) {
      const node = this.getNode(id)
      if (!node || !this.allowed('movable', id)) return false
      const x = node.x + delta.x
      const y = node.y + delta.y
      const target = this.constrainedPosition(node, x, y)
      if (target.x !== x || target.y !== y) return false
    }
    return true
  }

  translateNodes(delta: Point) {
    const ids = [...this.selectedNodes].filter(id => this.allowed('movable', id))
    const nodes = ids.map(id => this.getNode(id)).filter((n): n is NodeData => !!n)
    if (!nodes.length || (delta.x === 0 && delta.y === 0)) return
    this.snapshot()
    for (const node of nodes) {
      const target = this.constrainedPosition(node, node.x + delta.x, node.y + delta.y)
      node.x = target.x
      node.y = target.y
      this.emit('nodeMoved', node)
    }
    this.changed()
  }

  /** 拖动组合外框：成员（含后代组合成员）与外框边界一起平移，整批只触发一次 changed。 */
  translateGroup(id: string, delta: Point) {
    if (!this.allowed('movable', id)) return
    const group = this.getGroup(id)
    if (!group || (delta.x === 0 && delta.y === 0)) return
    const groupIds = [id, ...groupDescendants(this.data, id)]
    const memberIds = [...new Set(groupIds.flatMap(gid => this.getGroup(gid)?.nodes ?? []))]
    if (memberIds.some(member => !this.allowed('movable', member, false, true))) return
    const nodes = memberIds
      .map(nodeId => this.getNode(nodeId))
      .filter((n): n is NodeData => !!n)
    if (!nodes.length && !group.container) return
    this.snapshot()
    for (const node of nodes) {
      node.x += delta.x
      node.y += delta.y
      this.emit('nodeMoved', node)
    }
    for (const gid of groupIds) {
      const item = this.getGroup(gid)!
      if (item.bounds) item.bounds = translateBounds(item.bounds, delta)
      else item.bounds = computeGroupBounds(this.data, item)
    }
    this.changed()
  }

  /** 实际渲染用的图（折叠组合会替换成组合节点并重映射连线）。 */
  getVisibleGraph(): VisibleGraph { return visibleGraph(this.data) }

  /** 批量应用绝对坐标（对齐 / 分布 / 组内布局），整批只触发一次 changed。 */
  applyPositions(positions: Map<string, Point>) {
    if (!this.allowed('editable')) return
    if (!positions.size) return
    this.snapshot()
    for (const [id, point] of positions) {
      const node = this.getNode(id)
      if (!node || !this.allowed('movable', id)) continue
      const target = this.constrainedPosition(node, point.x, point.y)
      node.x = target.x
      node.y = target.y
      this.emit('nodeMoved', node)
    }
    refreshGroups(this.data, true)
    this.changed()
  }

  /** 删除当前选中项，节点连同其关联连线一起删除 */
  removeSelected() {
    const nodes = [...this.selectedNodes].filter(id => this.mayDelete(id))
    const links = [...this.selectedLinks].filter(id => this.allowed('deletable', id))
    if (!nodes.length && !links.length) return
    this.snapshot()
    const nodeSet = new Set(nodes)
    const linkSet = new Set(links)
    this.data.nodes = this.data.nodes.filter(node => !nodeSet.has(node.id))
    for (const link of this.data.links) {
      if (nodeSet.has(link.from) || nodeSet.has(link.to)) linkSet.add(link.id)
    }
    this.data.links = this.data.links.filter(link => !linkSet.has(link.id))
    this.selectedNodes.clear()
    this.selectedLinks.clear()
    refreshGroups(this.data, true)
    this.changed()
    this.emitSelection()
    for (const id of nodes) this.emit('nodeDeleted', { id })
    for (const id of linkSet) this.emit('linkDeleted', { id })
  }

  // ---- 剪贴板 ----

  copySelection(): Clipboard | null {
    const nodes = this.data.nodes.filter(node => this.selectedNodes.has(node.id) && this.allowed("copyable", node.id)).map(node => structuredClone(node))
    const nodeSet = new Set(nodes.map(node => node.id))
    const links = this.data.links
      .filter(link => this.selectedLinks.has(link.id) || (nodeSet.has(link.from) && nodeSet.has(link.to)))
      .map(link => structuredClone(link))
    if (!nodes.length && !links.length) return null
    return { nodes, links }
  }

  cutSelection(): Clipboard | null {
    const data = this.copySelection()
    if (data) this.removeSelected()
    return data
  }

  paste(data: Clipboard | null, offset = 24) {
    if (!this.allowed('editable')) return []
    if (!data || (!data.nodes.length && !data.links.length)) return
    const usedIds = new Set([...this.data.nodes.map(n => n.id), ...this.data.links.map(l => l.id)])
    const freshId = (base: string) => {
      if (!usedIds.has(base)) { usedIds.add(base); return base }
      let i = 2
      while (usedIds.has(`${base}-${i}`)) i++
      const id = `${base}-${i}`
      usedIds.add(id)
      return id
    }
    const remap = new Map<string, string>()
    const nodes = data.nodes.map(node => {
      const id = freshId(node.id)
      remap.set(node.id, id)
      return { ...structuredClone(node), id, x: node.x + offset, y: node.y + offset }
    })
    const nodeIds = new Set([...this.data.nodes.map(n => n.id), ...nodes.map(n => n.id)])
    const links = data.links
      .map(link => ({
        ...structuredClone(link),
        id: freshId(link.id),
        points: link.points?.map(p => ({ x: p.x + offset, y: p.y + offset })),
        from: remap.get(link.from) ?? link.from,
        to: remap.get(link.to) ?? link.to
      }))
      .filter(link => nodeIds.has(link.from) && nodeIds.has(link.to)
        && !this.data.links.some(existing => existing.from === link.from && existing.to === link.to))

    this.snapshot()
    this.data.nodes.push(...nodes)
    this.data.links.push(...links)
    refreshGroups(this.data)
    this.selectedNodes = new Set(nodes.map(node => node.id))
    this.selectedLinks = new Set(links.map(link => link.id))
    this.changed()
    this.emitSelection()
  }

  // ---- 历史与布局 ----

  private pruneSelection() {
    const nodeIds = new Set(this.data.nodes.map(node => node.id))
    const linkIds = new Set(this.data.links.map(link => link.id))
    let changed = false
    for (const id of this.selectedNodes) if (!nodeIds.has(id)) { this.selectedNodes.delete(id); changed = true }
    for (const id of this.selectedLinks) if (!linkIds.has(id)) { this.selectedLinks.delete(id); changed = true }
    if (changed) this.emitSelection()
  }

  undo() {
    if (!this.allowed('editable')) return
    if (this.atomicDepth) throw new Error('History unavailable during transaction')
    const previous = this.history.undo(this.data)
    if (!previous) return
    this.data = previous
    refreshGroups(this.data)
    this.changed()
    this.pruneSelection()
  }

  redo() {
    if (!this.allowed('editable')) return
    if (this.atomicDepth) throw new Error('History unavailable during transaction')
    const next = this.history.redo(this.data)
    if (!next) return
    this.data = next
    refreshGroups(this.data)
    this.changed()
    this.pruneSelection()
  }

  get historyConflicts() { return this.history.conflicts }
  get historySize() { return this.history.historySize }
  get futureSize() { return this.history.futureSize }
  /** 增量历史的内存统计，供基准脚本与演示页展示。 */
  get historyStats(): HistoryStats { return this.history.stats }

  load(data: DiagramData, preserveSelection = false) {
    this.snapshot()
    this.data = structuredClone(data)
    refreshGroups(this.data)
    if (preserveSelection) {
      for (const id of this.selectedNodes) if (!this.getNode(id)) this.selectedNodes.delete(id)
      for (const id of this.selectedLinks) if (!this.getLink(id)) this.selectedLinks.delete(id)
    } else this.clearSelection(false)
    this.emitSelection()
    this.changed()
  }

  applyLayout(layout: Layout, options?: LayoutOptions) {
    if (!this.allowed('editable')) return
    this.snapshot()
    const positions = layout.arrange(this.data, options)
    for (const node of this.data.nodes) {
      const position = positions.get(node.id)
      if (position && this.allowed('movable', node.id)) { node.x = position.x; node.y = position.y }
    }
    // 布局重排了成员，外框需重新贴合，否则约束边界会指向旧位置
    refreshGroups(this.data, true)
    this.changed()
  }

  toJSON() { return JSON.stringify(this.data, null, 2) }

  notifyChange() { this.changed() }

  private touched = new Map<string, NodeData>()
  private fullRefresh = false
  changedNodes?: NodeData[]

  private positionsOnly = true
  movedNodes?: NodeData[]
  private appearanceOnly = true
  geometryVersion = 0

  private changed(node?: NodeData, appearance = false, position = false) {
    this.positionsOnly &&= position
    this.appearanceOnly &&= appearance
    if (node) this.touched.set(node.id, node)
    else this.fullRefresh = true
    if (this.atomicDepth) this.dirty = true
    else this.publishChanges()
  }

  renderVersion = 0

  private containerCache = new Map<string, string>()
  private measured: string[] = []

  get reflowedContainers(): readonly string[] { return this.measured.slice() }

  private reflow() {
    this.measured = []
    if (this.touched.size && this.appearanceOnly && !this.fullRefresh) return
    if (reflowContainers(this.data, this.containerCache, this.measured)) this.fullRefresh = true
  }

  private publishChanges(prepared = false) {
    if (!prepared) this.reflow()
    this.renderVersion++
    if (!this.appearanceOnly || this.fullRefresh) this.geometryVersion++
    this.movedNodes = this.positionsOnly && !this.fullRefresh ? [...this.touched.values()] : undefined
    this.positionsOnly = true
    this.appearanceOnly = true
    const previous = this.changedNodes
    this.changedNodes = this.fullRefresh ? undefined : [...this.touched.values()]
    this.touched.clear()
    this.fullRefresh = false
    try { this.emit('changed', this.data) }
    finally { this.changedNodes = previous }
  }
}
