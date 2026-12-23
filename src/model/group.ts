import type { DiagramData, Point } from './base'
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from './base'
import type { NodeData } from './node'

/** 矩形边界（左上角 + 尺寸）。 */
export type Bounds = { x: number; y: number; width: number; height: number }

/**
 * 节点组合：若干节点作为一个整体显示，带虚线外框。
 * - `bounds` 由成员包围盒 + padding 推导并持久化；拖动外框时与成员同步平移。
 * - 成员节点可以单独拖动，但会被钳制在 bounds 内（contain=false 可关闭约束）。
 * - 布局 / 加载后会调用 refreshGroups 重新贴合成员位置。
 */
export type GroupData<T = unknown> = {
  container?: import('./container').ContainerLayout
  data?: T
  type?: string
  layer?: string
  hidden?: boolean
  locked?: boolean
  permissions?: import("./base").Permissions
  id: string
  /** 成员节点 id 列表 */
  nodes: string[]
  /** 外框左上角标题 */
  label?: string
  /** 外框相对成员包围盒的内边距，默认 18 */
  padding?: number
  /** 是否把成员限制在外框内，默认 true */
  contain?: boolean
  fill?: string
  stroke?: string
  strokeWidth?: number
  dasharray?: string
  labelColor?: string
  /** 外框边界，通常无需手动指定 */
  bounds?: Bounds
  /** 父组合 id：支持嵌套组合，成员约束取最内层（及祖先交集）边界 */
  parent?: string
  /** 折叠：成员隐藏，外框收起为一个节点，连线自动重映射到组合节点 */
  collapsed?: boolean
}

export const DEFAULT_GROUP_PADDING = 18

export function nodeBounds(node: NodeData): Bounds {
  return {
    x: node.x, y: node.y,
    width: node.width ?? DEFAULT_NODE_WIDTH,
    height: node.height ?? DEFAULT_NODE_HEIGHT
  }
}

/** 由成员节点包围盒推导外框边界；无成员时返回零尺寸框。 */
export function computeGroupBounds(data: DiagramData, group: GroupData): Bounds {
  const padding = group.padding ?? DEFAULT_GROUP_PADDING
  const members = group.nodes
    .map(id => data.nodes.find(node => node.id === id))
    .filter((node): node is NodeData => !!node)
  if (!members.length) {
    return { x: group.bounds?.x ?? 0, y: group.bounds?.y ?? 0, width: padding * 2, height: padding * 2 }
  }
  const boxes = members.map(nodeBounds)
  const x1 = Math.min(...boxes.map(box => box.x)) - padding
  const y1 = Math.min(...boxes.map(box => box.y)) - padding
  const x2 = Math.max(...boxes.map(box => box.x + box.width)) + padding
  const y2 = Math.max(...boxes.map(box => box.y + box.height)) + padding
  return { x: x1, y: y1, width: Math.max(1, x2 - x1), height: Math.max(1, y2 - y1) }
}

/** 把节点左上角坐标钳制在外框内；节点比外框大时回退到外框左上角。 */
export function clampNodeToBounds(node: NodeData, bounds: Bounds, x: number, y: number): Point {
  const box = nodeBounds(node)
  const maxX = bounds.x + bounds.width - box.width
  const maxY = bounds.y + bounds.height - box.height
  return {
    x: maxX < bounds.x ? bounds.x : Math.min(maxX, Math.max(bounds.x, x)),
    y: maxY < bounds.y ? bounds.y : Math.min(maxY, Math.max(bounds.y, y))
  }
}

/**
 * 清理失效成员并补齐缺失的边界。
 * recompute=true 时强制重算所有边界（布局重排成员后使用）；
 * 默认保留已有 bounds，这样拖动 / 撤销恢复的边界不会被悄悄改写。
 */
export function refreshGroups(data: DiagramData, recompute = false): void {
  if (!data.groups) data.groups = []
  const nodeIds = new Set(data.nodes.map(node => node.id))
  data.groups = data.groups.filter(group => group.container || group.nodes.some(id => nodeIds.has(id)))
  for (const group of data.groups) {
    group.nodes = group.nodes.filter(id => nodeIds.has(id))
    if ((recompute && !group.container) || !group.bounds) group.bounds = computeGroupBounds(data, group)
  }
}

/** 查找节点所属的第一个组合。 */
export function groupOfNode(data: DiagramData, nodeId: string): GroupData | undefined {
  return data.groups?.find(group => group.nodes.includes(nodeId))
}

export function translateBounds(bounds: Bounds, delta: Point): Bounds {
  return { ...bounds, x: bounds.x + delta.x, y: bounds.y + delta.y }
}

/** 从最内层到最外层列出节点所属的全部组合（嵌套组合支持）。 */
export function groupChainOfNode(data: DiagramData, nodeId: string): GroupData[] {
  const groups = data.groups ?? []
  const containing = groups.filter(group => group.nodes.includes(nodeId))
  if (!containing.length) return []
  const depth = (group: GroupData): number => {
    let n = 0
    let current: GroupData | undefined = group
    const seen = new Set<string>()
    while (current?.parent && !seen.has(current.id)) {
      seen.add(current.id)
      current = groups.find(g => g.id === current!.parent)
      if (current) n++
    }
    return n
  }
  // 多个组合同时包含该节点时，取层级最深的那个（最内层）作为起点
  const innermost = containing.reduce((best, group) => depth(group) > depth(best) ? group : best)
  const chain: GroupData[] = []
  let current: GroupData | undefined = innermost
  const seen = new Set<string>()
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    chain.push(current)
    current = current.parent ? groups.find(group => group.id === current!.parent) : undefined
  }
  return chain
}

/** 最内层组合（约束边界以此为准）。 */
export function innermostGroupOfNode(data: DiagramData, nodeId: string): GroupData | undefined {
  return groupChainOfNode(data, nodeId)[0]
}

export function intersectBounds(a: Bounds, b: Bounds): Bounds {
  const x1 = Math.max(a.x, b.x)
  const y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.width, b.x + b.width)
  const y2 = Math.min(a.y + a.height, b.y + b.height)
  return { x: x1, y: y1, width: Math.max(1, x2 - x1), height: Math.max(1, y2 - y1) }
}

/** 成员的有效约束边界 = 所有祖先组合边界的交集。 */
export function constraintBounds(data: DiagramData, nodeId: string): Bounds | undefined {
  let result: Bounds | undefined
  for (const group of groupChainOfNode(data, nodeId)) {
    if (group.contain === false) continue
    const bounds = group.bounds ?? computeGroupBounds(data, group)
    result = result ? intersectBounds(result, bounds) : bounds
  }
  return result
}

/** 组合的子组合（parent 指向它）。 */
export function childGroups(data: DiagramData, groupId: string): GroupData[] {
  return (data.groups ?? []).filter(group => group.parent === groupId)
}

/** 组合及其所有后代组合 id。 */
export function groupDescendants(data: DiagramData, groupId: string): string[] {
  const out: string[] = []
  const walk = (id: string) => {
    for (const child of childGroups(data, id)) {
      if (out.includes(child.id)) continue
      out.push(child.id)
      walk(child.id)
    }
  }
  walk(groupId)
  return out
}
