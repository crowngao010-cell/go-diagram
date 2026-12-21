import { Bounds, GroupData } from '../model/types'
import { getTheme } from '../theme/Theme'
import { svgElement, textWidth } from './geometry'

/**
 * 绘制节点组合外框（虚线框 + 左上角标题）。
 * 外框位于连线 / 节点之下，作为容器底衬；边框上有独立透明命中条，
 * `data-group-handle` 供交互层识别为「拖动整个组合」。
 * 内部区域不拦截指针，画布平移与框选仍然可用。
 */
export function renderGroup(root: SVGGElement, group: GroupData, bounds: Bounds, scale = 1): void {
  const frame = svgElement('g') as SVGGElement
  frame.dataset.groupId = group.id
  const theme = getTheme()
  const color = group.stroke ?? theme.group.stroke
  if (group.parent) frame.setAttribute('data-group-parent', group.parent)
  if (group.collapsed) frame.setAttribute('data-group-collapsed', 'true')

  frame.appendChild(svgElement('rect', {
    x: String(bounds.x), y: String(bounds.y),
    width: String(bounds.width), height: String(bounds.height), rx: '10',
    fill: group.fill ?? theme.group.fill,
    stroke: color, 'stroke-width': String(group.strokeWidth ?? theme.group.strokeWidth),
    'stroke-dasharray': group.dasharray ?? theme.group.dasharray,
    'pointer-events': 'none'
  }))

  // 边框命中条：只有贴着虚线的一圈可拖组合，不遮挡框内节点
  frame.appendChild(svgElement('rect', {
    x: String(bounds.x), y: String(bounds.y),
    width: String(bounds.width), height: String(bounds.height), rx: '10',
    fill: 'none', stroke: 'transparent', 'stroke-width': '12',
    'pointer-events': 'stroke', 'data-group-handle': group.id
  }))

  if (group.label) {
    const fontSize = 12
    const width = textWidth(group.label, fontSize) + 16
    const height = 20
    const x = bounds.x + 8
    const y = bounds.y - height - 3
    const badge = svgElement('rect', {
      x: String(x), y: String(y), width: String(width), height: String(height), rx: '5',
      fill: theme.group.labelBackground, stroke: color, 'stroke-width': '1',
      'data-group-handle': group.id, 'data-group-toggle': group.id
    })
    badge.style.cursor = 'inherit'
    frame.appendChild(badge)

    const text = svgElement('text', {
      x: String(x + width / 2), y: String(y + height / 2),
      'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-size': String(fontSize), 'font-family': theme.link.fontFamily,
      fill: group.labelColor ?? theme.group.labelColor ?? color, 'pointer-events': 'none'
    }) as SVGTextElement
    text.textContent = group.label
    frame.appendChild(text)
  }

  // 右上角快捷按钮，与左上角标题徽标齐平：单击即可展开 / 收起，无需双击标题
  renderGroupSwitch(frame, {
    id: group.id,
    x: bounds.x + bounds.width,
    y: bounds.y,
    scale,
    size: 20,
    expanded: true,
    color
  })

  root.appendChild(frame)
}

/**
 * 组合展开 / 收起快捷按钮：data-group-switch 供交互层单击识别，不参与整组拖动。
 * (x, y) 是世界坐标锚点（组合右上角），内部用 scale(1/scale) 抵消画布缩放，
 * 因此按钮始终以固定屏幕像素呈现，缩放后仍清晰可点。
 */
export function renderGroupSwitch(
  root: SVGGElement,
  opts: { id: string; x: number; y: number; scale?: number; size?: number; expanded?: boolean; color?: string }
): SVGGElement {
  const { id, x, y, scale = 1, size = 20, expanded = false } = opts
  const theme = getTheme()
  const color = opts.color ?? theme.group.stroke
  const ox = -(size + 8)
  const oy = -(size + 4)
  const button = svgElement('g', {
    'data-group-switch': id, role: 'button',
    transform: `translate(${x} ${y}) scale(${1 / (scale || 1)})`
  }) as SVGGElement
  button.style.cursor = 'pointer'
  button.appendChild(svgElement('rect', {
    x: String(ox), y: String(oy), width: String(size), height: String(size), rx: '5',
    fill: theme.group.labelBackground, stroke: color, 'stroke-width': '1'
  }))
  const glyph = svgElement('text', {
    x: String(ox + size / 2), y: String(oy + size / 2),
    'text-anchor': 'middle', 'dominant-baseline': 'central',
    'font-size': String(Math.round(size * 0.8)), 'font-family': theme.link.fontFamily,
    fill: theme.group.labelColor ?? color, 'pointer-events': 'none', 'font-weight': 'bold'
  })
  glyph.textContent = expanded ? '−' : '+'
  button.appendChild(glyph)
  const title = svgElement('title')
  title.textContent = `${expanded ? '收起' : '展开'}组合 ${id}`
  button.appendChild(title)
  root.appendChild(button)
  return button
}
