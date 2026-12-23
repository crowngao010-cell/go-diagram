import type { NodeData, Point } from '../model/types'

/** 轴对齐矩形，用作绕行障碍物。 */
export type RouteRect = { x: number; y: number; width: number; height: number }

export type RouteKind = 'line' | 'polyline' | 'cubic'

/** 路由结果：路径点序列；cubic 的 points 为 [起点, 控制点1, 控制点2, 终点]。 */
export type RouteResult = {
  fallback?: 'budget' | 'blocked' | 'options'
  kind: RouteKind
  points: Point[]
  /** cubic 时的 SVG path d（polyline 由 points 自动生成折线 d） */
  d?: string
}

export type RouteInput = {
  from: NodeData
  to: NodeData
  fromCenter: Point
  toCenter: Point
  /** 已按形状求交裁剪后的起止点 */
  start: Point
  end: Point
  obstacles: RouteRect[]
  options?: {
    /** 正交折线优先方向 */
    prefer?: 'hv' | 'vh'
    /** 绕行避让间距，avoid 默认 18，smart 默认 12 */
    clearance?: number
    /** smart 每次转弯的附加代价，默认 24 */
    bendPenalty?: number
    /** 贝塞尔控制点偏移比例，默认 0.4 */
    curvature?: number
  }
}

export type RouterDef = {
  name: string
  label: string
  description?: string
  builtin?: boolean
  route(input: RouteInput): RouteResult
}
