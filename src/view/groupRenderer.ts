import { Bounds, GroupData } from '../model/types'
import { getTheme } from '../theme/Theme'
import { svgElement, textWidth } from './geometry'

/**
 * 绘制节点组合外框（虚线框 + 左上角标题）。
 * 外框位于连线 / 节点之下，作为容器底衬；边框上有独立透明命中条，
 * `data-group-handle` 供交互层识别为「拖动整个组合」。
 * 内部区域不拦截指针，画布平移与框选仍然可用。
 */
export function renderGroup(root: SVGGElement, group: GroupData, bounds: Bounds): void {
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
    badge.style.cursor = 'move'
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

  root.appendChild(frame)
}
