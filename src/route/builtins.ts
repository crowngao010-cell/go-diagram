import type { Point } from '../model/types'
import { RouteInput, RouteRect, RouteResult } from './types'

const p = (x: number, y: number): Point => ({ x, y })

export const straightRouter = (input: RouteInput): RouteResult =>
  ({ kind: 'line', points: [input.start, input.end] })

/** 正交折线：以中线作拐点，横向 / 纵向优先可配置。 */
export function orthogonalRouter(input: RouteInput): RouteResult {
  const { start, end } = input
  const dx = end.x - start.x
  const dy = end.y - start.y
  const prefer = input.options?.prefer ?? (Math.abs(dx) >= Math.abs(dy) ? 'hv' : 'vh')
  const midX = (start.x + end.x) / 2
  const midY = (start.y + end.y) / 2
  const points = prefer === 'hv'
    ? [start, p(midX, start.y), p(midX, end.y), end]
    : [start, p(start.x, midY), p(end.x, midY), end]
  return { kind: 'polyline', points }
}

/** 三次贝塞尔：控制点沿主轴偏移，纵向连线则沿 Y 偏移。 */
export function bezierRouter(input: RouteInput): RouteResult {
  const { start, end } = input
  const dx = end.x - start.x
  const dy = end.y - start.y
  const ratio = input.options?.curvature ?? 0.4
  const horizontal = Math.abs(dx) >= Math.abs(dy)
  const offset = Math.max(40, (horizontal ? Math.abs(dx) : Math.abs(dy)) * ratio)
  const c1 = horizontal ? p(start.x + offset, start.y) : p(start.x, start.y + offset)
  const c2 = horizontal ? p(end.x - offset, end.y) : p(end.x, end.y - offset)
  return {
    kind: 'cubic',
    points: [start, c1, c2, end],
    d: `M ${start.x} ${start.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${end.x} ${end.y}`
  }
}

const intersects = (r: RouteRect, x1: number, y1: number, x2: number, y2: number, clearance: number) =>
  Math.max(x1, x2) > r.x - clearance && Math.min(x1, x2) < r.x + r.width + clearance &&
  Math.max(y1, y2) > r.y - clearance && Math.min(y1, y2) < r.y + r.height + clearance

/** 自动绕开节点：先取直线路由，与障碍相交时从障碍上方绕行，再接回终点。 */
export function avoidRouter(input: RouteInput): RouteResult {
  const { start, end, obstacles, from, to } = input
  const clearance = input.options?.clearance ?? 18
  const fromBox: RouteRect = { x: from.x, y: from.y, width: from.width ?? 140, height: from.height ?? 60 }
  const toBox: RouteRect = { x: to.x, y: to.y, width: to.width ?? 140, height: to.height ?? 60 }
  const blockers = obstacles.filter(box => {
    if (box.x === fromBox.x && box.y === fromBox.y && box.width === fromBox.width && box.height === fromBox.height) return false
    if (box.x === toBox.x && box.y === toBox.y && box.width === toBox.width && box.height === toBox.height) return false
    return intersects(box, start.x, start.y, end.x, end.y, clearance)
  })
  if (!blockers.length) return straightRouter(input)

  const x1 = Math.min(...blockers.map(b => b.x)) - clearance
  const y1 = Math.min(...blockers.map(b => b.y)) - clearance
  const x2 = Math.max(...blockers.map(b => b.x + b.width)) + clearance
  const y2 = Math.max(...blockers.map(b => b.y + b.height)) + clearance
  const up = Math.abs(y1 - start.y) <= Math.abs(y2 - start.y)
  const lane = up ? y1 : y2
  const sideX = end.x >= start.x ? x2 : x1
  return {
    kind: 'polyline',
    points: [start, p(start.x, lane), p(sideX, lane), p(sideX, end.y), end]
  }
}

/** 折线 / 曲线的 SVG path d，供渲染器与命中区共用。 */
export function routeToPath(result: RouteResult): string {
  if (result.kind === 'cubic' && result.d) return result.d
  return result.points.map((point, i) => `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
}

/** 沿路径按弧长比例取点（折线精确；三次曲线用控制点折线近似，足够用于标签定位）。 */
export function routePointAt(result: RouteResult, t: number): Point {
  const clamped = Math.min(1, Math.max(0, t))
  const points = result.points
  if (points.length < 2) return points[0] ?? p(0, 0)
  const lengths: number[] = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    lengths.push(len)
    total += len
  }
  if (total === 0) return points[0]
  let target = clamped * total
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const ratio = lengths[i] ? Math.min(1, target / lengths[i]) : 0
      return p(
        points[i].x + (points[i + 1].x - points[i].x) * ratio,
        points[i].y + (points[i + 1].y - points[i].y) * ratio
      )
    }
    target -= lengths[i]
  }
  return points[points.length - 1]
}

/** 路径整体沿法向偏移，用于双线 / 多线线型（各路由通用）。 */
export function offsetRoute(result: RouteResult, offset: number): RouteResult {
  if (offset === 0) return result
  const first = result.points[0]
  const last = result.points[result.points.length - 1]
  const dx = last.x - first.x
  const dy = last.y - first.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const points = result.points.map(point => p(point.x + nx * offset, point.y + ny * offset))
  return {
    ...result,
    points,
    ...(result.kind === 'cubic' ? {
      d: `M ${points[0].x} ${points[0].y} C ${points[1].x} ${points[1].y} ${points[2].x} ${points[2].y} ${points[3].x} ${points[3].y}`
    } : {})
  }
}

/** 末端方向：箭头承载线用最后一段的方向，保证 marker orient 正确。 */
export function routeEndSegment(result: RouteResult): { start: Point; end: Point } {
  const points = result.points
  return { start: points[Math.max(0, points.length - 2)], end: points[points.length - 1] }
}
