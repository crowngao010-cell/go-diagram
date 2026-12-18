import type { DiagramData, GroupData, LinkData, NodeData } from './types'
import { computeGroupBounds } from './group'

export type VisibleGraph = {
  nodes: NodeData[]
  links: LinkData[]
  /** 已折叠的组合 id */
  collapsed: string[]
}

/** 组合折叠后生成的「组合节点」，尺寸取外框边界，便于连线端点按边界求交。 */
export function collapsedNode(group: GroupData, bounds: { x: number; y: number; width: number; height: number }, count: number): NodeData {
  return {
    id: group.id,
    x: bounds.x, y: bounds.y,
    width: Math.max(60, bounds.width), height: Math.max(44, bounds.height),
    shape: 'rounded',
    fill: group.fill ?? 'rgba(56,189,248,0.12)',
    stroke: group.stroke ?? '#38bdf8',
    strokeWidth: group.strokeWidth ?? 1.5,
    text: group.label ?? group.id,
    textColor: group.labelColor ?? '#0f172a',
    opacity: 1,
    ariaLabel: `组合 ${group.label ?? group.id}，包含 ${count} 个节点（已折叠）`
  }
}

/**
 * 生成实际渲染用的图：折叠组合的成员隐藏为一个组合节点，
 * 连线端点自动重映射到该组合节点并去重（内部边丢弃），成员数据本身不变。
 * 无折叠组合时直接返回原数组引用，保证旧行为完全一致。
 */
export function visibleGraph(data: DiagramData): VisibleGraph {
  const groups = data.groups ?? []
  const collapsedGroups = groups.filter(group => group.collapsed && group.nodes.length)
  if (!collapsedGroups.length) return { nodes: data.nodes, links: data.links, collapsed: [] }

  const hidden = new Set<string>()
  const remap = new Map<string, string>()
  const synthetic = new Map<string, NodeData>()
  for (const group of collapsedGroups) {
    const members = group.nodes.filter(id => !hidden.has(id))
    for (const id of members) { hidden.add(id); remap.set(id, group.id) }
    const bounds = group.bounds ?? computeGroupBounds(data, group)
    synthetic.set(group.id, collapsedNode(group, bounds, members.length))
  }

  const nodes: NodeData[] = []
  const placed = new Set<string>()
  for (const node of data.nodes) {
    if (hidden.has(node.id)) {
      const groupId = remap.get(node.id)
      if (groupId && !placed.has(groupId)) {
        nodes.push(synthetic.get(groupId)!)
        placed.add(groupId)
      }
      continue
    }
    nodes.push(node)
  }

  const links: LinkData[] = []
  const seen = new Set<string>()
  for (const link of data.links) {
    const from = remap.get(link.from) ?? link.from
    const to = remap.get(link.to) ?? link.to
    if (from === to) continue
    const key = `${from}->${to}`
    if (seen.has(key)) continue
    seen.add(key)
    links.push({
      ...link,
      id: from === link.from && to === link.to ? link.id : `collapsed-${from}-${to}`,
      from, to
    })
  }
  return { nodes, links, collapsed: collapsedGroups.map(group => group.id) }
}
