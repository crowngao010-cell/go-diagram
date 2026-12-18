import type { DiagramData, NodeContent, NodeData } from './types'
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from './base'

/** 估算单个内容项的高度（与 contentRenderer 的固定像素布局对齐）。 */
export function contentItemHeight(item: NodeContent): number {
  if (item.height !== undefined) return item.height
  switch (item.type) {
    case 'divider': return 9
    case 'spacer': return 8
    case 'progress': return 14
    case 'badge': return 20
    case 'button': return 24
    case 'image': return item.size ?? 40
    case 'icon': return item.size ?? 24
    case 'text': return (item.fontSize ?? 13) * 1.5
    case 'slider': return 12
    default: return 16
  }
}

/** 复杂内容节点按内容总高自适应尺寸：只增高不缩小，避免裁掉已有内容。 */
export function autoSizeNode(node: NodeData): NodeData {
  if (!node.contents?.length) return node
  const padding = node.contentPadding ?? 10
  const gap = node.contentGap ?? 6
  const direction = node.contentDirection ?? 'column'
  const heights = node.contents.map(contentItemHeight)
  const needed = direction === 'row'
    ? Math.max(...heights, 0) + padding * 2
    : heights.reduce((sum, h) => sum + h, 0) + gap * Math.max(0, heights.length - 1) + padding * 2
  const height = Math.max(node.height ?? DEFAULT_NODE_HEIGHT, Math.ceil(needed))
  if (height === node.height) return node
  return { ...node, height }
}

/** 批量自适应：返回是否发生了变更，以及被放大的节点 id。 */
export function autoSizeNodes(data: DiagramData, onlyFlagged = true): { changed: boolean; ids: string[] } {
  const ids: string[] = []
  for (let i = 0; i < data.nodes.length; i++) {
    const node = data.nodes[i]
    if (onlyFlagged && !node.autoSize) continue
    if (!node.contents?.length) continue
    const sized = autoSizeNode(node)
    if (sized !== node) { data.nodes[i] = sized; ids.push(sized.id) }
  }
  return { changed: ids.length > 0, ids }
}

export const MIN_AUTO_WIDTH = DEFAULT_NODE_WIDTH
