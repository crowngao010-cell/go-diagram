import type { Point } from '../model/types'
import type { GuideLine } from '../view/DiagramRenderer'

export type NodeBox = { id: string; x: number; y: number; width: number; height: number }

export type AlignmentConfig = {
  enabled: boolean
  gridSize: number
  threshold: number
  showGuides: boolean
  snapToNodes?: boolean
  snapDistancePx?: number
  showSpacing?: boolean
}

export const DEFAULT_ALIGNMENT: AlignmentConfig = {
  enabled: false, gridSize: 20, threshold: 6, showGuides: true
}

export function snapValue(value: number, gridSize: number, enabled = true): number {
  if (!enabled || !gridSize || gridSize <= 0) return value
  return Math.round(value / gridSize) * gridSize
}

/** 两个矩形是否相交（框选改为包围盒相交判定）。 */
export function rectsIntersect(a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

/** 依据移动中的包围盒，计算与其它节点对齐的参考线。 */
export function computeGuides(box: NodeBox, others: NodeBox[], threshold = 6): GuideLine[] {
  const guides: GuideLine[] = []
  const xs = [box.x, box.x + box.width / 2, box.x + box.width]
  const ys = [box.y, box.y + box.height / 2, box.y + box.height]
  for (const other of others) {
    if (other.id === box.id) continue
    const ox = [other.x, other.x + other.width / 2, other.x + other.width]
    const oy = [other.y, other.y + other.height / 2, other.y + other.height]
    for (const a of xs) for (const b of ox) if (Math.abs(a - b) <= threshold) guides.push({ axis: 'x', value: b })
    for (const a of ys) for (const b of oy) if (Math.abs(a - b) <= threshold) guides.push({ axis: 'y', value: b })
  }
  const seen = new Set<string>()
  return guides.filter(g => {
    const key = `${g.axis}:${g.value}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export type AlignMode = 'left' | 'right' | 'top' | 'bottom' | 'centerX' | 'centerY'

/** 多节点对齐：返回每个节点需要移动到的坐标。 */
export function alignNodes(boxes: NodeBox[], mode: AlignMode): Map<string, Point> {
  const result = new Map<string, Point>()
  if (boxes.length < 2) return result
  const minX = Math.min(...boxes.map(b => b.x))
  const maxX = Math.max(...boxes.map(b => b.x + b.width))
  const minY = Math.min(...boxes.map(b => b.y))
  const maxY = Math.max(...boxes.map(b => b.y + b.height))
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  for (const box of boxes) {
    switch (mode) {
      case 'left': result.set(box.id, { x: minX, y: box.y }); break
      case 'right': result.set(box.id, { x: maxX - box.width, y: box.y }); break
      case 'top': result.set(box.id, { x: box.x, y: minY }); break
      case 'bottom': result.set(box.id, { x: box.x, y: maxY - box.height }); break
      case 'centerX': result.set(box.id, { x: centerX - box.width / 2, y: box.y }); break
      case 'centerY': result.set(box.id, { x: box.x, y: centerY - box.height / 2 }); break
    }
  }
  return result
}

/** 等间距分布：按轴排序后均匀分配首尾之间的空间。 */
export function distributeNodes(boxes: NodeBox[], axis: 'x' | 'y'): Map<string, Point> {
  const result = new Map<string, Point>()
  if (boxes.length < 3) return result
  const sorted = [...boxes].sort((a, b) => a[axis] - b[axis])
  const size = (box: NodeBox) => axis === 'x' ? box.width : box.height
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const start = first[axis] + size(first)
  const end = last[axis]
  const total = sorted.reduce((sum, box) => sum + size(box), 0)
  const gap = (end - start - (total - size(first) - size(last))) / (sorted.length - 1)
  let cursor = first[axis]
  for (const box of sorted) {
    result.set(box.id, axis === 'x' ? { x: cursor, y: box.y } : { x: box.x, y: cursor })
    cursor += size(box) + gap
  }
  return result
}
