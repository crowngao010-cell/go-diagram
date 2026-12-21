import type { NodeData } from './node'
import type { LinkData } from './link'
import type { GroupData } from './group'

export type Point = { x: number; y: number }

/** 节点默认尺寸，渲染与布局共用。 */
export const DEFAULT_NODE_WIDTH = 140
export const DEFAULT_NODE_HEIGHT = 60

/** 内置动画名有类型提示，同时允许注册自定义动画名。 */
export type AnimationName =
  | 'none'
  | 'flow' | 'march' | 'neon' | 'comet' | 'dash' | 'energy'
  | 'pulse' | 'blink' | 'glow' | 'shake' | 'float' | 'swing' | 'scale' | 'fade' | 'spin'
  | 'pop-in' | 'fade-in' | 'slide-in' | 'pop-out' | 'fade-out' | 'slide-out'
  | (string & {})

/** groups 可选，旧数据（仅 nodes/links）可直接加载。 */
export type Permissions = Partial<Record<'readOnly' | 'movable' | 'editable' | 'selectable' |
  'deletable' | 'copyable' | 'resizable' | 'rotatable' | 'linkable' | 'relinkable' |
  'groupable' | 'zoomable' | 'pannable', boolean>>

export type LayerData = {
  id: string
  name?: string
  visible?: boolean
  locked?: boolean
  opacity?: number
  zIndex?: number
  permissions?: Permissions
}

export type DiagramData<N = unknown, L = unknown> = {
  nodes: NodeData<N>[]
  links: LinkData<L>[]
  groups?: GroupData[]
  layers?: LayerData[]
}
