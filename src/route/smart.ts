import type { Point } from '../model/types'
import type { RouteInput, RouteRect, RouteResult } from './types'
import { orthogonalRouter } from './builtins'

/** 仅移除重复点和同向共线点，保留折返路径。 */
export function simplifyPath(points: Point[]) {
  const result: Point[] = []
  for (const p of points) {
    const b = result[result.length - 1]
    const a = result[result.length - 2]
    if (b && b.x === p.x && b.y === p.y) continue
    if (a && ((a.x === b.x && b.x === p.x && (p.y - b.y) * (b.y - a.y) >= 0) ||
              (a.y === b.y && b.y === p.y && (p.x - b.x) * (b.x - a.x) >= 0))) result.pop()
    result.push(p)
  }
  return result
}

function expand(r: RouteRect, gap: number) {
  return { left: r.x - gap, right: r.x + r.width + gap, top: r.y - gap, bottom: r.y + r.height + gap }
}

type Box = ReturnType<typeof expand>

function crosses(a: Point, b: Point, r: Box) {
  return Math.min(a.x, b.x) < r.right && Math.max(a.x, b.x) > r.left &&
    Math.min(a.y, b.y) < r.bottom && Math.max(a.y, b.y) > r.top
}

function exit(p: Point, box: Box) {
  const sides = [
    { x: box.left, y: p.y }, { x: box.right, y: p.y },
    { x: p.x, y: box.top }, { x: p.x, y: box.bottom }
  ]
  const distance = (q: Point) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y)
  return sides.sort((a, b) => distance(a) - distance(b))[0]
}

/** 沿扩张后的矩形边界建立稀疏坐标网格。方向参与搜索状态，转弯代价独立于长度。 */
export function smartRouter(input: RouteInput): RouteResult {
  const { start, end, options } = input
  const gap = options?.clearance ?? 12
  const penalty = options?.bendPenalty ?? 24
  const fallback = (reason: 'budget' | 'blocked' | 'options'): RouteResult =>
    ({ ...orthogonalRouter(input), fallback: reason })
  if (![gap, penalty].every(v => Number.isFinite(v) && v >= 0)) return fallback('options')
  const region = {
    left: Math.min(start.x, end.x) - 256 - gap,
    right: Math.max(start.x, end.x) + 256 + gap,
    top: Math.min(start.y, end.y) - 256 - gap,
    bottom: Math.max(start.y, end.y) + 256 + gap
  }
  if (![start.x, start.y, end.x, end.y].every(Number.isFinite)) return fallback('options')
  const boxes: Box[] = []
  let sourceBox: Box | undefined
  let targetBox: Box | undefined
  let source = start
  let target = end
  for (const obstacle of input.obstacles) {
    const box = expand(obstacle, gap)
    if (box.right < region.left || box.left > region.right ||
        box.bottom < region.top || box.top > region.bottom) continue
    const center = { x: obstacle.x + obstacle.width / 2, y: obstacle.y + obstacle.height / 2 }
    const same = (p: Point) => Math.abs(center.x - p.x) < 1e-7 && Math.abs(center.y - p.y) < 1e-7
    if (same(input.fromCenter)) {
      sourceBox = box
      source = exit(start, box)
    } else if (same(input.toCenter)) {
      targetBox = box
      target = exit(end, box)
    }
    boxes.push(box)
    if (boxes.length > 96) return fallback('budget')
  }

  if (boxes.some(box => (box !== sourceBox && crosses(start, source, box)) ||
      (box !== targetBox && crosses(target, end, box)))) return fallback('blocked')

  const coordinates = (values: number[], min: number, max: number) =>
    [...new Set(values.filter(v => v >= min && v <= max))].sort((a, b) => a - b)
  const xs = coordinates([source.x, target.x, ...boxes.flatMap(b => [b.left, b.right])], region.left, region.right)
  const ys = coordinates([source.y, target.y, ...boxes.flatMap(b => [b.top, b.bottom])], region.top, region.bottom)
  if (xs.length * ys.length > 16000) return fallback('budget')
  const key = (p: Point) => ys.indexOf(p.y) * xs.length + xs.indexOf(p.x)
  if (![source, target].every(p => xs.includes(p.x) && ys.includes(p.y))) return fallback('blocked')
  const goal = key(target)
  const queue: { state: number; cost: number; rank: number }[] = []
  const costs = new Map<number, number>()
  const parent = new Map<number, number>()
  function push(state: number, cost: number, point: Point, prev?: number) {
    if (cost >= (costs.get(state) ?? Infinity)) return
    costs.set(state, cost)
    if (prev !== undefined) parent.set(state, prev)
    const rank = cost + Math.abs(point.x - target.x) + Math.abs(point.y - target.y)
    let lo = 0
    let hi = queue.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (queue[mid].rank >= rank) lo = mid + 1
      else hi = mid
    }
    queue.splice(lo, 0, { state, cost, rank })
  }
  const pointAt = (id: number) => ({ x: xs[id % xs.length], y: ys[Math.floor(id / xs.length)] })
  push(key(source) * 2, 0, source)
  push(key(source) * 2 + 1, 0, source)
  while (queue.length) {
    const { state, cost } = queue.pop()!
    if (cost !== costs.get(state)) continue
    const id = state >> 1
    if (id === goal) {
      const path = [end]
      let cursor: number | undefined = state
      while (cursor !== undefined) {
        path.push(pointAt(cursor >> 1))
        cursor = parent.get(cursor)
      }
      const points = simplifyPath([...path, start].reverse())
      return points.length >= 2 ? { kind: 'polyline', points } : fallback('blocked')
    }
    const p = pointAt(id)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = id % xs.length + dx
      const y = Math.floor(id / xs.length) + dy
      if (x < 0 || y < 0 || x >= xs.length || y >= ys.length) continue
      const next = y * xs.length + x
      const q = pointAt(next)
      if (boxes.some(box => crosses(p, q, box))) continue
      const direction = dx ? 0 : 1
      const turn = direction === state % 2 ? 0 : penalty
      push(next * 2 + direction, cost + turn + Math.abs(p.x - q.x) + Math.abs(p.y - q.y), q, state)
    }
  }
  return fallback('blocked')
}