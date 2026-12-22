import type { AnimationName } from './base'
import type { NodeShape } from './shape'
import type { NodeContent, ContentDirection } from './content'

/** 文字样式，作用于节点标题与连线标签。 */
export type TextStyle = {
  fontFamily?: string
  fontSize?: number
  fontWeight?: string | number
  fontStyle?: 'normal' | 'italic'
  color?: string
  textAlign?: 'left' | 'center' | 'right'
  letterSpacing?: number
}

/**
 * 节点图标。优先级：name（图标库矢量图标）> url（图片）> text（字符）。
 * 三者都不填则不渲染图标。
 */
export type NodeIcon = {
  /** 内置/注册的矢量图标名 */
  name?: string
  /** 字符图标（emoji / 单字） */
  text?: string
  /** 图片 URL */
  url?: string
  size?: number
  position?: 'left' | 'top' | 'right' | 'bottom'
  radius?: number
  color?: string
}

export type PortData = {
  id: string
  position: 'left' | 'right' | 'top' | 'bottom'
  offset?: number
  direction?: 'in' | 'out' | 'both'
  type?: string
  color?: string
  maxConnections?: number
}

export type NodeData<T = unknown> = {
  component?: string
  view?: string
  data?: T
  type?: string
  layer?: string
  hidden?: boolean
  locked?: boolean
  permissions?: import("./base").Permissions
  ports?: PortData[]
  angle?: number
  id: string
  x: number
  y: number
  width?: number
  height?: number
  text?: string
  fill?: string
  stroke?: string
  strokeWidth?: number
  radius?: number
  textColor?: string
  opacity?: number
  /** 渐变填充，设置后覆盖 fill，格式为 [起始色, 结束色] */
  gradient?: [string, string]
  /** 背景图片 URL，会按 imageFit 铺在节点内 */
  image?: string
  imageFit?: 'cover' | 'contain' | 'fill'
  /** 图标：图标库 / 字符 / 图片 */
  icon?: NodeIcon
  textStyle?: TextStyle
  /** 节点阴影 */
  shadow?: boolean
  animation?: AnimationName
  /** 入场 / 出场 / 常驻动画名（动画库中的 enter/exit 类别） */
  enterAnimation?: AnimationName
  exitAnimation?: AnimationName
  /** 动画时长（秒），覆盖动画库默认值 */
  animationSpeed?: number

  /** 节点形状，默认 rounded */
  shape?: NodeShape
  /** shape 为 custom 时的 SVG path（在 0,0 到 width,height 的坐标系中） */
  shapePath?: string

  /** 自定义内容项；存在时优先于 text/icon 渲染，可组合复杂节点 */
  contents?: NodeContent[]
  /** 内容排布方向，默认 column */
  contentDirection?: ContentDirection
  /** 内容区内边距，默认 10 */
  contentPadding?: number
  /** 内容项间距，默认 6 */
  contentGap?: number

  /** 参与布局的权重（预留给加权布局），默认 1 */
  weight?: number
  /** 文本超长策略，覆盖主题 text.wrap：compress（压缩）/ wrap（多行）/ ellipsis（省略号） */
  textWrap?: 'compress' | 'wrap' | 'ellipsis'
  /** 复杂内容节点按内容总高自适应尺寸（Diagram.autoSizeNodes() 或加载时生效） */
  autoSize?: boolean
  /** 自定义锚点（相对节点左上角），未指定时用四边中点 */
  anchors?: Array<{ x: number; y: number; dir?: 'top' | 'right' | 'bottom' | 'left' }>
  /** 键盘 / 读屏用的可读名称，默认取 text 或 id */
  ariaLabel?: string
}
