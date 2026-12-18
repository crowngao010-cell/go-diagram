/** 节点内容项类型：可组合出复杂的自定义节点。 */
export type ContentType = 'text' | 'icon' | 'image' | 'progress' | 'badge' | 'button' | 'divider' | 'slider' | 'spacer'

/** 单个内容项。不同 type 使用不同字段，未用字段会被渲染器忽略。 */
export type NodeContent = {
  type: ContentType
  /** text 的文本 / icon 的图标名或字符 / button 的标题 / badge 的文本 */
  value?: string | number
  /** icon 来源：name 走图标库，url 走图片，text 走字符 */
  iconSource?: 'name' | 'url' | 'text'
  size?: number
  color?: string
  fontSize?: number
  fontWeight?: string | number
  background?: string
  radius?: number
  /** progress / slider：当前值与最大值 */
  progress?: number
  max?: number
  /** button / slider 交互动作名，通过 nodeAction 事件派发 */
  action?: string
  /** 该内容项占的高度（spacer 用）；自适应时可不填 */
  height?: number
  /** 对齐方式 */
  align?: 'left' | 'center' | 'right'
}

/** 节点内内容排布方向 */
export type ContentDirection = 'row' | 'column'
