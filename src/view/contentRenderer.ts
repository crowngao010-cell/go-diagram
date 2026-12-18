import { NodeContent, NodeData, Point } from '../model/types'
import { icons } from '../icon/Icon'
import { DEFAULT_H, DEFAULT_W, svgElement, textWidth } from './geometry'

export type ContentActionEvent = { nodeId: string; action: string; value?: string | number }

/** 计算内容项的默认高度。 */
function contentHeight(item: NodeContent, fontSize: number): number {
  if (item.type === 'divider') return 1
  if (item.type === 'spacer') return item.height ?? 8
  if (item.type === 'progress' || item.type === 'slider') return item.size ?? 8
  if (item.type === 'icon') return item.size ?? 20
  return fontSize + 4
}

/** 渲染节点内的所有内容项。返回占位尺寸（内容实际占用的宽高）。 */
export function renderContents(
  group: SVGGElement,
  node: NodeData,
  onAction: (event: ContentActionEvent) => void
): { width: number; height: number } {
  const contents = node.contents ?? []
  const direction = node.contentDirection ?? 'column'
  const padding = node.contentPadding ?? 10
  const gap = node.contentGap ?? 6
  const boxW = (node.width ?? DEFAULT_W) - padding * 2
  const fontSize = node.textStyle?.fontSize ?? 13
  const color = node.textColor ?? '#0f172a'

  const cursor: Point = { x: padding, y: padding }
  let maxRight = padding
  let maxBottom = padding

  for (const item of contents) {
    const h = contentHeight(item, fontSize)
    const element = renderItem(item, node, fontSize, color, onAction, boxW)
    if (direction === 'column') {
      placeItem(element, item, cursor.x, cursor.y, boxW, h)
      element.setAttribute('transform', `translate(${cursor.x} ${cursor.y})`)
      cursor.y += h + gap
      maxBottom = Math.max(maxBottom, cursor.y - gap)
      maxRight = Math.max(maxRight, padding + boxW)
    } else {
      const w = estimateItemWidth(item, fontSize)
      element.setAttribute('transform', `translate(${cursor.x} ${cursor.y})`)
      cursor.x += w + gap
      maxRight = Math.max(maxRight, cursor.x - gap)
      maxBottom = Math.max(maxBottom, padding + h)
    }
    group.appendChild(element)
  }

  return { width: maxRight + padding, height: maxBottom + padding }
}

function estimateItemWidth(item: NodeContent, fontSize: number): number {
  switch (item.type) {
    case 'icon': return item.size ?? 20
    case 'button': return Math.max(48, textWidth(String(item.value ?? ''), fontSize) + 20)
    case 'badge': return textWidth(String(item.value ?? ''), fontSize - 1) + 16
    case 'progress':
    case 'slider': return 90
    case 'divider': return 60
    case 'spacer': return item.height ?? 8
    default: return textWidth(String(item.value ?? ''), fontSize)
  }
}

function renderItem(
  item: NodeContent,
  node: NodeData,
  fontSize: number,
  color: string,
  onAction: (event: ContentActionEvent) => void,
  boxW: number
): SVGGElement {
  const group = svgElement('g') as SVGGElement
  const value = item.value ?? ''
  const size = item.size ?? fontSize

  switch (item.type) {
    case 'text': {
      const text = svgElement('text', {
        'font-size': String(item.fontSize ?? fontSize),
        'font-weight': String(item.fontWeight ?? node.textStyle?.fontWeight ?? 'normal'),
        fill: item.color ?? color,
        'dominant-baseline': 'middle',
        'text-anchor': item.align === 'right' ? 'end' : item.align === 'center' ? 'middle' : 'start'
      }) as SVGTextElement
      text.textContent = String(value)
      group.appendChild(text)
      break
    }
    case 'icon': {
      const source = item.iconSource ?? 'name'
      const iconColor = item.color ?? color
      if (source === 'name' && icons.has(String(value))) {
        icons.appendTo(group, String(value), size, iconColor)
      } else if (source === 'url') {
        group.appendChild(svgElement('image', {
          href: String(value), width: String(size), height: String(size)
        }))
      } else {
        const text = svgElement('text', {
          'font-size': String(size), fill: iconColor, 'dominant-baseline': 'middle'
        }) as SVGTextElement
        text.textContent = String(value)
        group.appendChild(text)
      }
      break
    }
    case 'badge': {
      const w = textWidth(String(value), fontSize - 1) + 16
      const h = fontSize + 6
      group.appendChild(svgElement('rect', {
        width: String(w), height: String(h), rx: String(item.radius ?? h / 2),
        fill: item.background ?? 'rgba(15,23,42,.75)'
      }))
      const text = svgElement('text', {
        x: String(w / 2), y: String(h / 2), 'text-anchor': 'middle',
        'dominant-baseline': 'central', 'font-size': String(fontSize - 1),
        fill: item.color ?? '#ffffff'
      }) as SVGTextElement
      text.textContent = String(value)
      group.appendChild(text)
      break
    }
    case 'progress':
    case 'slider': {
      const w = 90
      const h = item.size ?? 8
      const max = item.max ?? 100
      const current = Math.max(0, Math.min(max, Number(item.progress ?? 0)))
      group.appendChild(svgElement('rect', {
        width: String(w), height: String(h), rx: String(h / 2),
        fill: item.background ?? 'rgba(148,163,184,.35)'
      }))
      group.appendChild(svgElement('rect', {
        width: String(w * (current / max)), height: String(h), rx: String(h / 2),
        fill: item.color ?? '#38bdf8'
      }))
      if (item.action) {
        group.style.cursor = 'pointer'
        group.dataset.contentAction = item.action
        group.dataset.contentNode = node.id
        group.addEventListener('click', event => {
          event.stopPropagation()
          onAction({ nodeId: node.id, action: item.action!, value: current })
        })
      }
      break
    }
    case 'button': {
      const label = String(value)
      const w = Math.max(48, textWidth(label, fontSize) + 20)
      const h = fontSize + 12
      group.appendChild(svgElement('rect', {
        width: String(w), height: String(h), rx: String(item.radius ?? 6),
        fill: item.background ?? '#2563eb'
      }))
      const text = svgElement('text', {
        x: String(w / 2), y: String(h / 2), 'text-anchor': 'middle',
        'dominant-baseline': 'central', 'font-size': String(fontSize),
        fill: item.color ?? '#ffffff'
      }) as SVGTextElement
      text.textContent = label
      group.appendChild(text)
      group.style.cursor = 'pointer'
      group.dataset.contentAction = item.action ?? 'button'
      group.dataset.contentNode = node.id
      group.addEventListener('click', event => {
        event.stopPropagation()
        onAction({ nodeId: node.id, action: item.action ?? 'button', value: label })
      })
      break
    }
    case 'divider':
      // SVG 中 x2="100%" 是相对整个画布 viewport 解析的，会画成横贯画布的长线，
      // 且因属于节点 group 会拦截画布点击。这里改为节点内容区的显式像素宽度。
      group.appendChild(svgElement('line', {
        x1: '0', y1: '0.5', x2: String(boxW), y2: '0.5',
        stroke: item.color ?? 'rgba(148,163,184,.4)', 'pointer-events': 'none'
      }))
      break
    case 'spacer':
      break
    case 'image':
      group.appendChild(svgElement('image', {
        href: String(value), width: String(size), height: String(size)
      }))
      break
  }
  return group
}

function placeItem(element: SVGGElement, item: NodeContent, x: number, y: number, boxW: number, h: number) {
  if (item.align === 'right') {
    element.setAttribute('transform', `translate(${x + boxW} ${y})`)
  } else if (item.align === 'center') {
    element.setAttribute('transform', `translate(${x + boxW / 2} ${y})`)
  }
}

/** 简单估算节点自适应高度（供布局前使用）。 */
export function estimateNodeHeight(node: NodeData): number {
  if (!node.contents?.length) return node.height ?? DEFAULT_H
  const gap = node.contentGap ?? 6
  const padding = node.contentPadding ?? 10
  const fontSize = node.textStyle?.fontSize ?? 13
  const total = node.contents.reduce((sum, item) => sum + contentHeight(item, fontSize) + gap, -gap)
  return Math.max(node.height ?? 0, total + padding * 2)
}
