import { AlignmentConfig, NodeBox, snapValue } from '../core/alignment'
import type { Point } from '../model/types'
import type { GuideLine } from '../view/DiagramRenderer'
import { SpatialIndex } from '../view/spatial'

type Axis = 'x' | 'y'
const axes: Axis[] = ['x', 'y']
const length = (axis: Axis) => axis === 'x' ? 'width' : 'height'

export function selectionBox(boxes: NodeBox[]): NodeBox {
  const x = Math.min(...boxes.map(b => b.x))
  const y = Math.min(...boxes.map(b => b.y))
  return {
    id: '', x, y,
    width: Math.max(...boxes.map(b => b.x + b.width)) - x,
    height: Math.max(...boxes.map(b => b.y + b.height)) - y
  }
}

// 投影到单轴后查询，远处同轴对齐目标不受视口裁剪影响。
export function createSnapSession(moving: NodeBox[], others: NodeBox[], indexed = true) {
  const origin = selectionBox(moving)
  const indices = new Map<Axis, SpatialIndex<NodeBox>>()
  if (indexed && others.length >= 256) {
    for (const axis of axes) {
      indices.set(axis, new SpatialIndex(others, box => ({
        x: box[axis], y: 0, width: box[length(axis)], height: 1
      })))
    }
  }
  return (raw: Point, config: AlignmentConfig, scale: number, bypass = false) => {
    const target = { ...raw }
    const guides: GuideLine[] = []
    let candidates = 0
    if (bypass) return { target, guides, candidates }
    const tolerance = (config.snapDistancePx ?? 6) / scale
    for (const axis of axes) {
      const size = length(axis)
      const start = origin[axis] + raw[axis]
      const span = origin[size]
      const matches = indices.get(axis)?.query({
        x: start - tolerance - 1e-8, y: 0, width: span + 2 * tolerance + 2e-8, height: 1
      }) ?? others
      candidates += matches.length
      let best = Infinity
      let line = 0
      const anchors = [start, start + span / 2, start + span]
      for (const box of matches) {
        for (const fixed of [box[axis], box[axis] + box[size] / 2, box[axis] + box[size]]) {
          for (const anchor of anchors) {
            const delta = fixed - anchor
            if (Math.abs(delta) < Math.abs(best)) { best = delta; line = fixed }
          }
        }
      }
      if (Math.abs(best) <= tolerance) {
        target[axis] += best
        if (config.showGuides) guides.push({ axis, value: line })
      } else target[axis] = snapValue(raw[axis], config.gridSize, config.enabled)
    }
    if (config.showSpacing && config.showGuides) {
      for (const axis of axes) {
        const cross = axis === 'x' ? 'y' : 'x'
        const start = origin[axis] + target[axis]
        const mid = origin[cross] + target[cross] + origin[length(cross)] / 2
        let end = -Infinity
        let previous = -Infinity
        for (const box of others) {
          if (mid < box[cross] || mid > box[cross] + box[length(cross)]) continue
          const edge = box[axis] + box[length(axis)]
          if (edge <= start && edge > end) { end = edge; previous = box[axis] }
        }
        if (!Number.isFinite(end)) continue
        let gap = start - end
        let nearest = Infinity
        for (const box of others) {
          const edge = box[axis] + box[length(axis)]
          if (mid >= box[cross] && mid <= box[cross] + box[length(cross)] &&
              edge <= previous && Math.abs(previous - edge - gap) < Math.abs(nearest)) {
            nearest = previous - edge - gap
          }
        }
        if (Math.abs(nearest) <= tolerance && !guides.some(g => g.axis === axis)) {
          target[axis] += nearest
          gap += nearest
          guides.push({ axis, value: previous - gap, distance: gap, mid })
        }
        guides.push({ axis, value: end, distance: gap, mid })
      }
    }
    return { target, guides, candidates }
  }
}