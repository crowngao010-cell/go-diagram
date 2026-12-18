/** 内置节点形状。自定义形状用 custom + shapePath。 */
export type NodeShape =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'ellipse'
  | 'diamond'
  | 'hexagon'
  | 'parallelogram'
  | 'stadium'
  | 'triangle'
  | (string & {})

export const BUILTIN_SHAPES: NodeShape[] = [
  'rect', 'rounded', 'circle', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'stadium', 'triangle'
]
