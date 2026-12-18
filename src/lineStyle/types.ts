/** 一条描边的定义。双线 / 多线由多条描边沿法向偏移叠加而成。 */
export type LineStroke = {
  /** stroke-dasharray，省略表示实线 */
  dasharray?: string
  /** 沿连线法线方向的偏移（像素），用于双线 / 多线，默认 0 */
  offset?: number
  /** 线宽相对 link.strokeWidth 的倍数，默认 1 */
  widthScale?: number
  /** 线端样式，默认 butt；点线用 round 更像圆点 */
  linecap?: 'butt' | 'round' | 'square'
}

/** 线型定义：由 1~N 条描边组成。 */
export type LineStyleDef = {
  name: string
  label: string
  description: string
  strokes: LineStroke[]
  /** 内置标记：内置线型不允许被注销 */
  builtin?: boolean
}

export type LineStyleOptions = Partial<LineStyleDef> & { name: string }
