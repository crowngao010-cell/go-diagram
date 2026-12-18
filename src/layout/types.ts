import { DiagramData, NodeData, Point } from '../model/types'

export type LayoutOptions = {
  spacing?: number
  direction?: 'horizontal' | 'vertical'
  /** Grid 布局的列数；不传时按节点数与平均宽高比自动估算 */
  columns?: number
  maxExtent?: number
  iterations?: number
  // ---- 同心圆布局选项 ----
  /** 分环依据：拓扑深度 / 连接度数 / 组合归属 / 均匀分环 */
  ringBy?: 'depth' | 'degree' | 'group' | 'even'
  /** 每环最多节点数（even 模式使用），默认按环周长自动分配 */
  maxPerRing?: number
  /** 起始角（弧度，默认 -π/2 即正上方） */
  startAngle?: number
  /** 圆心（默认按最大环半径推导，使左上角接近原点） */
  center?: { x: number; y: number }
  /** 是否顺时针排布，默认 true */
  clockwise?: boolean
  /** 排序方式：原始顺序 / 按 id / 按连接度降序 */
  sort?: 'index' | 'id' | 'degree'
}

export interface Layout {
  arrange(data: DiagramData, options?: LayoutOptions): Map<string, Point>
}

export const nodeSize = (node: NodeData) => ({ width: node.width ?? 140, height: node.height ?? 60 })
