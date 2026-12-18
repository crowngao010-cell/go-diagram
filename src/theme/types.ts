/** 主题 token：渲染器中所有硬编码配色 / 线宽 / 字号集中到这里。 */
export type TextWrapMode = 'compress' | 'wrap' | 'ellipsis'

export type Theme = {
  name: string
  label: string
  description?: string
  builtin?: boolean
  highContrast?: boolean
  canvas: {
    background: string
    grid?: boolean
    gridColor?: string
    gridSize?: number
    cursor?: string
  }
  node: {
    fill: string
    stroke: string
    strokeWidth: number
    textColor: string
    fontFamily: string
    fontSize: number
    selectionStroke: string
    haloStroke: string
    haloDash: string
    anchorFill: string
    anchorStroke: string
  }
  link: {
    stroke: string
    strokeWidth: number
    arrowFill: string
    labelBackground: string
    labelColor: string
    labelStroke: string
    fontFamily: string
    hitWidth: number
  }
  group: {
    stroke: string
    fill: string
    labelColor: string
    labelBackground: string
    dasharray: string
    strokeWidth: number
  }
  overlay: {
    marqueeFill: string
    marqueeStroke: string
    previewStroke: string
    guideStroke: string
    focusStroke: string
  }
  text: {
    wrap: TextWrapMode
    lineHeight: number
    maxLines: number
  }
  /** CSS 变量通道：键为变量名（不含 --gd- 前缀） */
  vars: Record<string, string>
}

export type ThemeOptions = Theme & { builtin?: boolean }
