import type { AnimationName } from './base'

/** 连线文字标签，可传字符串简写或完整配置。 */
export type LinkLabel = {
  text?: string
  color?: string
  background?: string
  fontFamily?: string
  fontSize?: number
  padding?: number
  /** 标签在线上的位置，0~1，默认 0.5 */
  position?: number
  /** 与节点/其他标签冲突时自动沿连线寻找空位，默认 true；设 false 则固定在 position */
  avoidNodes?: boolean
}

export type LinkData<T = unknown> = {
  view?: string
  data?: T
  type?: string
  layer?: string
  hidden?: boolean
  locked?: boolean
  permissions?: import("./base").Permissions
  id: string
  fromPort?: string
  toPort?: string
  points?: import('./base').Point[]
  bridge?: boolean
  from: string
  to: string
  stroke?: string
  strokeWidth?: number
  /** 旧版虚线开关，保留兼容；优先使用 lineType */
  dashed?: boolean
  /** 线型名（实线 / 虚线 / 双实线 / 双虚线等），支持 lineStyles 注册的自定义名 */
  lineType?: string
  /** 连线路由名（straight / orthogonal / bezier / avoid 或 routers 注册的自定义名） */
  route?: string
  /** 路由参数：折线优先方向、绕行间距、曲线曲率 */
  routeOptions?: { prefer?: 'hv' | 'vh'; clearance?: number; curvature?: number }
  arrow?: 'none' | 'end' | 'start' | 'both'
  label?: string | LinkLabel
  animation?: AnimationName
  animationSpeed?: number
  /** 流动动画高亮色，默认取动画定义 */
  animationColor?: string
}
