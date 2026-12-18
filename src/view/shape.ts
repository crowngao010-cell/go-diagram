import { NodeData, Point } from '../model/types'

/** 根据节点形状生成 SVG path / 基础图形属性。所有形状以 (0,0)-(w,h) 为边界。 */
export function shapeOutline(node: NodeData, width: number, height: number):
  | { kind: 'path'; d: string }
  | { kind: 'ellipse' | 'rect'; cx?: number; cy?: number; rx?: number; ry?: number; x?: number; y?: number; rw?: number; rh?: number; radius?: number } {
  const shape = node.shape ?? 'rounded'
  switch (shape) {
    case 'rect':
      return { kind: 'rect', x: 0, y: 0, rw: width, rh: height, radius: 0 }
    case 'rounded':
      return { kind: 'rect', x: 0, y: 0, rw: width, rh: height, radius: node.radius ?? 8 }
    case 'circle': {
      const r = Math.min(width, height) / 2
      return { kind: 'ellipse', cx: width / 2, cy: height / 2, rx: r, ry: r }
    }
    case 'ellipse':
      return { kind: 'ellipse', cx: width / 2, cy: height / 2, rx: width / 2, ry: height / 2 }
    case 'diamond':
      return { kind: 'path', d: `M ${width / 2} 0 L ${width} ${height / 2} L ${width / 2} ${height} L 0 ${height / 2} Z` }
    case 'hexagon': {
      const cut = width * 0.22
      return { kind: 'path', d: `M ${cut} 0 L ${width - cut} 0 L ${width} ${height / 2} L ${width - cut} ${height} L ${cut} ${height} L 0 ${height / 2} Z` }
    }
    case 'parallelogram': {
      const skew = width * 0.18
      return { kind: 'path', d: `M ${skew} 0 L ${width} 0 L ${width - skew} ${height} L 0 ${height} Z` }
    }
    case 'stadium': {
      const r = height / 2
      return { kind: 'path', d: `M ${r} 0 H ${width - r} A ${r} ${r} 0 0 1 ${width - r} ${height} H ${r} A ${r} ${r} 0 0 1 ${r} 0 Z` }
    }
    case 'triangle':
      return { kind: 'path', d: `M ${width / 2} 0 L ${width} ${height} L 0 ${height} Z` }
    case 'custom':
    default:
      return { kind: 'path', d: node.shapePath || `M 0 0 H ${width} V ${height} H 0 Z` }
  }
}

/**
 * 求节点中心到 toward 的射线与形状边界的交点。
 * 规则形状用解析解；path 类形状用二分采样近似（足够用于连线贴边）。
 */
export function shapeBoundaryPoint(node: NodeData, toward: Point): Point {
  const width = node.width ?? 140
  const height = node.height ?? 60
  const cx = node.x + width / 2
  const cy = node.y + height / 2
  const dx = toward.x - cx
  const dy = toward.y - cy
  if (dx === 0 && dy === 0) return { x: cx, y: cy }
  const shape = node.shape ?? 'rounded'

  // 椭圆 / 圆：解析解
  if (shape === 'circle' || shape === 'ellipse') {
    const rx = shape === 'circle' ? Math.min(width, height) / 2 : width / 2
    const ry = shape === 'circle' ? Math.min(width, height) / 2 : height / 2
    const t = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry))
    return { x: cx + dx * t, y: cy + dy * t }
  }

  // 菱形：|x|/rx + |y|/ry = 1
  if (shape === 'diamond') {
    const rx = width / 2
    const ry = height / 2
    const t = 1 / (Math.abs(dx) / rx + Math.abs(dy) / ry)
    return { x: cx + dx * t, y: cy + dy * t }
  }

  // 矩形 / 圆角 / 胶囊 / 六边形 / 平行四边形 / 三角形 / 自定义：用 outline 的包围盒 + 二分
  // 对凸形状，沿射线从中心向外二分查找"最后一个在形状内"的点。
  const inside = (px: number, py: number) => isInsideOutline(node, px - node.x, py - node.y, width, height)

  let lo = 0
  let hi = 2
  // 先扩张到形状外
  while (inside(cx + dx * hi, cy + dy * hi) && hi < 32) hi *= 2
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (inside(cx + dx * mid, cy + dy * mid)) lo = mid
    else hi = mid
  }
  return { x: cx + dx * lo, y: cy + dy * lo }
}

/** 判断本地坐标 (x,y) 是否在节点形状内。规则形状解析判定，自定义 path 用包围盒近似。 */
function isInsideOutline(node: NodeData, x: number, y: number, width: number, height: number): boolean {
  const shape = node.shape ?? 'rounded'
  const nx = x - width / 2
  const ny = y - height / 2
  switch (shape) {
    case 'rect':
    case 'rounded':
    case 'custom':
      return x >= 0 && x <= width && y >= 0 && y <= height
    case 'stadium': {
      const r = height / 2
      return (x >= r && x <= width - r && Math.abs(ny) <= r)
        || Math.hypot(x - r, ny) <= r
        || Math.hypot(x - (width - r), ny) <= r
    }
    case 'hexagon': {
      const cut = width * 0.22
      if (Math.abs(ny) > height / 2) return false
      const halfW = (width / 2) - cut * (Math.abs(ny) / (height / 2))
      return Math.abs(nx) <= halfW
    }
    case 'parallelogram': {
      const skew = width * 0.18
      const offset = skew * (ny / height)
      return Math.abs(nx - offset) <= width / 2 && Math.abs(ny) <= height / 2
    }
    case 'triangle': {
      if (y < 0 || y > height) return false
      const halfW = (width / 2) * (y / height)
      return Math.abs(nx) <= halfW
    }
    default:
      return x >= 0 && x <= width && y >= 0 && y <= height
  }
}
