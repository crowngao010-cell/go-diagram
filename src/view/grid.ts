import { getTheme } from '../theme/Theme'
import { Theme } from '../theme/types'
import { Point } from '../model/types'

/** 画布背景网格配置。字段省略时取当前主题 canvas.grid / gridSize / gridColor。 */
export type GridConfig = {
  /** 是否显示；省略表示跟随主题 */
  enabled?: boolean
  /** 世界坐标格距（像素） */
  size?: number
  /** 网格线颜色 */
  color?: string
  /** 屏幕上最小格距，缩放过小时自动按 2 倍合并网格，避免糊成一片 */
  minScreenStep?: number
  /** 屏幕上最大格距，缩放过大时自动按 2 倍细分网格 */
  maxScreenStep?: number
}

export type ResolvedGrid = {
  enabled: boolean
  size: number
  color: string
  minScreenStep: number
  maxScreenStep: number
}

const DEFAULT_MIN_STEP = 14
const DEFAULT_MAX_STEP = 72
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** 合并主题 token 与实例覆盖，得到本次渲染真正使用的网格参数。 */
export function resolveGrid(override: GridConfig = {}, theme: Theme = getTheme()): ResolvedGrid {
  return {
    enabled: override.enabled ?? theme.canvas.grid ?? false,
    size: clamp(override.size ?? theme.canvas.gridSize ?? 20, 4, 200),
    color: override.color ?? theme.canvas.gridColor ?? 'transparent',
    minScreenStep: clamp(override.minScreenStep ?? DEFAULT_MIN_STEP, 4, 200),
    maxScreenStep: clamp(override.maxScreenStep ?? DEFAULT_MAX_STEP, DEFAULT_MIN_STEP, 400)
  }
}

/**
 * 屏幕格距：以世界格距 × scale 为基准，过密时按 2 倍合并、过疏时按 2 倍细分。
 * 倍率始终是 2 的整数次幂，因此网格线始终与 offset 对齐（与吸附网格同相位）。
 */
export function gridScreenStep(grid: ResolvedGrid, scale: number): number {
  const base = grid.size * Math.max(0.01, scale)
  let factor = 1
  while (base * factor < grid.minScreenStep && factor < 64) factor *= 2
  while (base * factor > grid.maxScreenStep && factor > 1 / 64) factor /= 2
  return base * factor
}

/**
 * 用 CSS 背景在 SVG 根节点上绘制网格：不进入 SVG 子元素树、不拦截指针、
 * 不需要每帧重建 defs；偏移 / 缩放与 root 的 translate+scale 完全同步。
 * 返回本次解析出的配置，供导出保持一致。
 */
export function applyGridTo(
  svg: SVGSVGElement,
  offset: Point,
  scale: number,
  override: GridConfig = {}
): ResolvedGrid {
  const grid = resolveGrid(override)
  const style = (svg as SVGElement).style as any
  if (!style) return grid
  if (!grid.enabled || !grid.color || grid.color === 'transparent') {
    style.backgroundImage = ''
    style.backgroundSize = ''
    style.backgroundPosition = ''
    return grid
  }
  const step = gridScreenStep(grid, scale)
  // 简写 background 由 ThemeRegistry.applyTo 先写入，长属性在其后设置才能生效
  style.backgroundImage =
    `linear-gradient(to right, ${grid.color} 1px, transparent 1px),` +
    `linear-gradient(to bottom, ${grid.color} 1px, transparent 1px)`
  style.backgroundSize = `${step}px ${step}px`
  style.backgroundPosition = `${offset.x}px ${offset.y}px`
  return grid
}
