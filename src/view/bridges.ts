import type { Point } from '../model/types'

/** 在严格相交处画半圆，忽略共线、端点与过密交点。 */
export function bridgePath(points: Point[], paths: Point[][], radius = 6) {
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const x = b.x - a.x, y = b.y - a.y
    const length = Math.hypot(x, y)
    const hits: number[] = []
    for (const path of paths) {
      for (let j = 1; j < path.length; j++) {
        const c = path[j - 1], e = path[j]
        const u = e.x - c.x, v = e.y - c.y
        const det = x * v - y * u
        if (!det) continue
        const t = ((c.x - a.x) * v - (c.y - a.y) * u) / det
        const k = ((c.x - a.x) * y - (c.y - a.y) * x) / det
        if (k > 0 && k < 1 && t * length > radius && (1-t) * length > radius) hits.push(t)
      }
    }
    let last = -Infinity
    for (const t of hits.sort((a,b) => a-b)) {
      if ((t-last)*length < radius*2) continue
      const r = radius / length
      d += ` L ${a.x + x*(t-r)} ${a.y + y*(t-r)} A ${radius} ${radius} 0 0 1 ${a.x + x*(t+r)} ${a.y + y*(t+r)}`
      last = t
    }
    d += ` L ${b.x} ${b.y}`
  }
  return d
}
