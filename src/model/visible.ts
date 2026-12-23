import type { DiagramData, GroupData, LinkData, NodeData } from './types'
import { computeGroupBounds, groupDescendants } from './group'

export type VisibleGraph = {
  nodes: NodeData[]
  links: LinkData[]
  /** 已折叠的组合 id */
  collapsed: string[]
}

/** 折叠卡片高度固定，宽度按标题自适应，避免继续占满原组合的大块区域。 */
export const COLLAPSED_NODE_HEIGHT = 48
const COLLAPSED_MIN_WIDTH = 108
const COLLAPSED_MAX_WIDTH = 240
const COLLAPSED_FONT_SIZE = 13

/** 粗略估算文本宽度：中日韩 / 全角字符按字号，其余按 0.62 字号（无需引入视图层依赖）。 */
function measureText(text: string): number {
  let width = 0
  for (const char of text) width += /[\u2e80-\u9fff\uff00-\uffef]/.test(char) ? COLLAPSED_FONT_SIZE : COLLAPSED_FONT_SIZE * 0.62
  return width
}

/** 折叠卡片的紧凑尺寸与显示文本：▸ 表示可展开，末尾数字为成员数。 */
export function collapsedSize(label: string, count: number): { width: number; height: number; text: string } {
  const text = `▸ ${label} · ${count}`
  const width = Math.max(COLLAPSED_MIN_WIDTH,
    Math.min(COLLAPSED_MAX_WIDTH, Math.ceil(measureText(text) + 34)))
  return { width, height: COLLAPSED_NODE_HEIGHT, text }
}

/**
 * 组合折叠后生成的「组合节点」：尺寸收紧为一张紧凑卡片，并居中放在原外框中心。
 * 组合 bounds 与成员数据都不改动，因此展开时外框与成员原样恢复。
 */
export function collapsedNode(group: GroupData, bounds: { x: number; y: number; width: number; height: number }, count: number): NodeData {
  const { width, height, text } = collapsedSize(group.label ?? group.id, count)
  const cx = bounds.x + bounds.width / 2
  const cy = bounds.y + bounds.height / 2
  return {
    id: group.id,
    x: cx - width / 2, y: cy - height / 2,
    width, height,
    shape: 'rounded',
    radius: 10,
    fill: group.fill ?? 'rgba(56,189,248,0.12)',
    stroke: group.stroke ?? '#38bdf8',
    strokeWidth: group.strokeWidth ?? 1.5,
    text,
    textColor: group.labelColor ?? '#0f172a',
    textStyle: { fontSize: COLLAPSED_FONT_SIZE, fontWeight: 'bold' },
    textWrap: 'ellipsis',
    opacity: 1,
    ariaLabel: `组合 ${group.label ?? group.id}，包含 ${count} 个节点（已折叠，双击展开）`
  }
}

/**
 * 生成实际渲染用的图：折叠组合的成员隐藏为一个组合节点，
 * 连线端点自动重映射到该组合节点并去重（内部边丢弃），成员数据本身不变。
 * 无折叠组合时直接返回原数组引用，保证旧行为完全一致。
 */
export function displayData(data: DiagramData): DiagramData {
  const parents = data.groups?.filter(g => g.container && (g.collapsed || g.hidden ||
    data.layers?.some(layer => layer.id === g.layer && layer.visible === false)))
  if (parents?.length) {
    const descendants = new Set<string>()
    const expanded = new Map<string, GroupData>()
    for (const parent of parents) {
      const ids = groupDescendants(data, parent.id)
      ids.forEach(id => descendants.add(id))
      const members = data.groups!.filter(g => ids.includes(g.id)).flatMap(g => g.nodes)
      expanded.set(parent.id, { ...parent, nodes: [...parent.nodes, ...members] })
    }
    data = { ...data, groups: data.groups!.filter(g => !descendants.has(g.id)).map(g => expanded.get(g.id) ?? g) }
  }
  if (!data.layers?.length && !data.nodes.some(n => n.hidden) && !data.links.some(l => l.hidden) &&
      !data.groups?.some(g => g.hidden)) return data
  const layers = new Map(data.layers?.map(layer => [layer.id, layer]))
  const layer = (item: { layer?: string }) => layers.get(item.layer ?? '')
  const visible = (item: { layer?: string; hidden?: boolean }) => !item.hidden && layer(item)?.visible !== false
  const order = (a: NodeData | LinkData | GroupData, b: NodeData | LinkData | GroupData) =>
    (layer(a)?.zIndex ?? 0) - (layer(b)?.zIndex ?? 0)
  const hidden = new Set(data.groups?.filter(g => !visible(g)).flatMap(g => g.nodes))
  const nodes = data.nodes.filter(n => visible(n) && !hidden.has(n.id)).sort(order)
    .map(n => ({ ...n, opacity: (n.opacity ?? 1) * (layer(n)?.opacity ?? 1) }))
  const ids = new Set(nodes.map(n => n.id))
  return {
    nodes,
    links: data.links.filter(l => visible(l) && ids.has(l.from) && ids.has(l.to)).sort(order),
    groups: data.groups?.filter(visible).sort(order)
  }
}

export function visibleGraph(input: DiagramData): VisibleGraph {
  const data = displayData(input)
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

export function layoutFrame(data: DiagramData, source: Map<string, {x:number; y:number}>, progress: number): DiagramData {
  const nodes = data.nodes.map(node => {
    const old = source.get(node.id)
    if (!old) return node
    return {
      ...node,
      x: old.x + (node.x - old.x) * progress,
      y: old.y + (node.y - old.y) * progress
    }
  })
  const groups = data.groups?.map(group => ({
    ...group, bounds: group.container ? group.bounds : computeGroupBounds({ ...data, nodes }, group)
  }))
  return { ...data, nodes, groups }
}
