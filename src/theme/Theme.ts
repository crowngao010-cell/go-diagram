import { Registry } from '../core/Registry'
import { BUILTIN_THEMES } from './builtins'
import { Theme, ThemeOptions } from './types'

/** 把主题 token 摊平成 CSS 变量（--gd-* 双通道之一）。 */
export function themeVariables(theme: Theme): Record<string, string> {
  const flat: Record<string, string> = {
    'canvas-background': theme.canvas.background,
    'grid-color': theme.canvas.gridColor ?? 'transparent',
    'node-fill': theme.node.fill,
    'node-stroke': theme.node.stroke,
    'node-text': theme.node.textColor,
    'node-font': theme.node.fontFamily,
    'link-stroke': theme.link.stroke,
    'arrow-fill': theme.link.arrowFill,
    'label-background': theme.link.labelBackground,
    'group-stroke': theme.group.stroke,
    'selection-stroke': theme.node.selectionStroke,
    'focus-stroke': theme.overlay.focusStroke
  }
  return { ...flat, ...theme.vars }
}

export class ThemeRegistry extends Registry<Theme> {
  private activeName: string

  constructor(themes: Theme[] = []) {
    super()
    themes.forEach(theme => this.define(theme))
    this.activeName = themes[0]?.name ?? 'light'
  }

  register(theme: ThemeOptions): this {
    this.define({ ...theme, label: theme.label ?? theme.name, description: theme.description ?? '' })
    return this
  }

  /** 切换当前主题；无需改动数据，重绘即可生效。 */
  setActive(name: string): Theme {
    const theme = this.get(name)
    if (!theme) throw new Error(`Unknown theme: "${name}". 可用主题: ${this.names().join(', ')}`)
    this.activeName = name
    return theme
  }

  get active(): Theme { return this.get(this.activeName) ?? this.list()[0] }

  /** CSS 变量文本，注入 <defs><style> 后导出的 SVG 也能保留主题。 */
  cssText(): string {
    const vars = themeVariables(this.active)
    return `:root, svg { ${Object.entries(vars).map(([k, v]) => `--gd-${k}: ${v};`).join(' ')} }`
  }

  /** 把主题应用到 SVG 根元素（背景、CSS 变量、光标）。 */
  applyTo(svg: SVGSVGElement): void {
    const theme = this.active
    ;(svg as SVGElement).style.background = theme.canvas.background
    ;(svg as SVGElement).style.cursor = theme.canvas.cursor ?? 'grab'
    const style = (svg as SVGElement).style as any
    if (typeof style?.setProperty === 'function') {
      for (const [key, value] of Object.entries(themeVariables(theme))) {
        style.setProperty(`--gd-${key}`, value)
      }
    }
  }
}

/** 全局主题注册表：4 款内置主题，业务可通过 themes.register 扩展。 */
export const themes = new ThemeRegistry(BUILTIN_THEMES)

export const getTheme = (): Theme => themes.active
export const setTheme = (name: string): Theme => themes.setActive(name)

export * from './types'
export * from './builtins'
