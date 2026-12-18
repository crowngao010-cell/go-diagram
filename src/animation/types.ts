/** 动画作用目标 */
export type AnimationTarget = 'node' | 'link' | 'both' | 'enter' | 'exit'

/**
 * 一个动画定义。css 需包含完整的 @keyframes 与对应的 `.go-anim-<name>` 类规则，
 * 由渲染器统一注入到 SVG 的 <style> 中。
 */
export type AnimationDef = {
  name: string
  label: string
  description: string
  target: AnimationTarget
  /** 动画周期（秒），用于跨重绘保持相位连续 */
  duration: number
  css: string
  /** 若设置，渲染器会在连线上叠加一条该虚线样式的流动线 */
  flowDash?: string
  /** 流动线默认颜色 */
  color?: string
  /** 内置标记：内置动画不可被注销 */
  builtin?: boolean
}

export type AnimationOptions = Partial<AnimationDef> & { name: string }

export const animationClassName = (name: string) => `go-anim-${name}`
