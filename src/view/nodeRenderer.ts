import { portPoint } from '../model/ports'
import { NodeData } from '../model/types'
import { animations, animationClassName } from '../animation/Animation'
import { icons } from '../icon/Icon'
import { getTheme } from '../theme/Theme'
import { ellipsize, resolveWrapMode, wrapText } from './textLayout'
import { DEFAULT_H, DEFAULT_W, NS, safeId, svgElement, textWidth } from './geometry'
import { applyAnimation, applyTextStyle } from './styling'
import { shapeOutline } from './shape'
import { ContentActionEvent, renderContents } from './contentRenderer'

export const ANCHOR_DIRS = ['top', 'right', 'bottom', 'left'] as const
export type AnchorDir = typeof ANCHOR_DIRS[number]

export type NodeRenderHooks = {
  onAction?: (event: ContentActionEvent) => void
}

/** 在 <defs> 中写入节点的渐变与图片裁剪定义。 */
export function renderNodeDefs(defs: SVGDefsElement, node: NodeData) {
  if (node.gradient && node.gradient.length === 2) {
    const gradient = svgElement('linearGradient', {
      id: `go-grad-${safeId(node.id)}`, x1: '0', y1: '0', x2: '1', y2: '1'
    })
    node.gradient.forEach((color, index) => {
      gradient.appendChild(svgElement('stop', {
        offset: index === 0 ? '0%' : '100%', 'stop-color': color
      }))
    })
    defs.appendChild(gradient)
  }

  // 每个节点都有按自身形状生成的内容裁剪路径：
  // 既用于图片铺底，也用于把文字 / 内容限制在节点轮廓内，避免长文本溢出覆盖其他节点。
  const clip = svgElement('clipPath', { id: `go-clip-${safeId(node.id)}` })
  const outline = shapeOutline(node, node.width ?? DEFAULT_W, node.height ?? DEFAULT_H)
  if (outline.kind === 'rect') {
    clip.appendChild(svgElement('rect', {
      width: String(node.width ?? DEFAULT_W), height: String(node.height ?? DEFAULT_H),
      rx: String(outline.radius ?? 0)
    }))
  } else if (outline.kind === 'ellipse') {
    clip.appendChild(svgElement('ellipse', {
      cx: String(outline.cx), cy: String(outline.cy),
      rx: String(outline.rx), ry: String(outline.ry)
    }))
  } else if (outline.kind === 'path') {
    clip.appendChild(svgElement('path', { d: outline.d }))
  }
  defs.appendChild(clip)
}

/** 绘制单个节点；选中时显示四向建连锚点。 */
export function renderNode(
  root: SVGGElement,
  node: NodeData,
  selected: boolean,
  epoch: number,
  hooks: NodeRenderHooks = {}
): SVGGElement {
  const width = node.width ?? DEFAULT_W
  const height = node.height ?? DEFAULT_H
  const theme = getTheme()

  const group = svgElement('g') as SVGGElement
  group.dataset.nodeId = node.id
  // 可访问性：键盘可聚焦、读屏可读；焦点环由覆盖层按主题绘制
  group.setAttribute('role', 'button')
  group.setAttribute('tabindex', '0')
  group.setAttribute('aria-label', node.ariaLabel ?? node.text ?? node.id)
  // 定位 transform 只由数据坐标决定，任何动画都不得覆盖这一层
  group.setAttribute('transform', `translate(${node.x} ${node.y})`)
  group.setAttribute('opacity', String(node.opacity ?? 1))

  // 内容层独立成组：带 transform 的常驻动画（shake/float/scale/spin）作用于此，
  // 不会改写 group 上的 translate(x,y)，避免节点整体跳到原点附近。
  const content = svgElement('g') as SVGGElement
  group.appendChild(content)

  const animation = animations.get(node.animation)
  if (animation && animation.target !== 'link') {
    applyAnimation(content, animationClassName(animation.name), animation.duration, node.animationSpeed, epoch)
  }

  if (selected) content.appendChild(buildSelectionHalo(node, width, height))

  const outline = shapeOutline(node, width, height)
  let shape: SVGElement
  if (outline.kind === 'rect') {
    shape = svgElement('rect', {
      x: String(outline.x ?? 0), y: String(outline.y ?? 0),
      width: String(outline.rw ?? width), height: String(outline.rh ?? height),
      rx: String(outline.radius ?? 0)
    })
  } else if (outline.kind === 'ellipse') {
    shape = svgElement('ellipse', {
      cx: String(outline.cx), cy: String(outline.cy), rx: String(outline.rx), ry: String(outline.ry)
    })
  } else {
    shape = svgElement('path', { d: (outline as { d: string }).d })
  }
  shape.setAttribute('fill', node.gradient ? `url(#go-grad-${safeId(node.id)})` : (node.fill ?? theme.node.fill))
  shape.setAttribute('stroke', selected ? theme.node.selectionStroke : (node.stroke ?? theme.node.stroke))
  shape.setAttribute('stroke-width', String(selected ? 3 : (node.strokeWidth ?? theme.node.strokeWidth)))
  if (node.shadow) (shape as SVGElement).style.filter = 'drop-shadow(0 4px 8px rgba(15,23,42,.35))'
  // 形状留在裁剪层之外：stroke / drop-shadow 需要能画到节点轮廓外一点
  content.appendChild(shape)

  // 文字与内容裁剪层：与所在节点同组、同一层级，且不会越出节点轮廓。
  // 选中虚线框与锚点不进这一层，否则外扩的 halo 和边界锚点会被裁掉。
  const clipped = svgElement('g', { 'clip-path': `url(#go-clip-${safeId(node.id)})` }) as SVGGElement
  content.appendChild(clipped)

  if (node.image) {
    const fit = node.imageFit === 'fill' ? 'none' : (node.imageFit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice')
    clipped.appendChild(svgElement('image', {
      href: node.image, x: '0', y: '0', width: String(width), height: String(height),
      preserveAspectRatio: fit, 'clip-path': `url(#go-clip-${safeId(node.id)})`
    }))
  }

  if (node.contents?.length) {
    renderContents(clipped, node, event => hooks.onAction?.(event))
  } else {
    layoutTextAndIcon(clipped, node, width, height)
  }

  if (node.angle) group.setAttribute('transform',
    `translate(${node.x} ${node.y}) rotate(${node.angle} ${width / 2} ${height / 2})`)
  for (const port of node.ports ?? []) {
    const p = portPoint({ ...node, x: 0, y: 0, angle: 0 }, port)
    group.appendChild(svgElement('circle', {
      cx: String(p.x), cy: String(p.y), r: '6', 'data-port': port.id,
      fill: port.color ?? '#0284c7', stroke: 'white', 'stroke-width': '2', cursor: 'crosshair'
    }))
  }
  if (selected && !node.ports?.length) renderAnchors(content, node, width, height)
  if (selected) {
    for (const handle of ['nw','n','ne','e','se','s','sw','w','rotate']) {
      const x = handle === 'rotate' ? width / 2 : handle.includes('w') ? -10 : handle.includes('e') ? width + 10 : width / 2
      const y = handle === 'rotate' ? -32 : handle.includes('n') ? -10 : handle.includes('s') ? height + 10 : height / 2
      group.appendChild(svgElement('rect', {
        x: String(x - 4), y: String(y - 4), width: '8', height: '8',
        rx: handle === 'rotate' ? '4' : '1', 'data-transform': handle,
        fill: 'white', stroke: '#0284c7', cursor: handle === 'rotate' ? 'move' : handle + '-resize'
      }))
    }
  }
  root.appendChild(group)
  return group
}

/**
 * 选中虚线框：按节点形状生成同心、外扩 pad 的轮廓。
 * 先用放大后的尺寸取轮廓，再整体回移 pad，使 halo 与原形状严格同心；
 * 若只对 cx/rx 或 x/width 单独加偏移量，中心会偏移 pad 导致选中框歪斜。
 */
function buildSelectionHalo(node: NodeData, width: number, height: number, pad = 5): SVGElement {
  const outline = shapeOutline(node, width + pad * 2, height + pad * 2)
  let halo: SVGElement
  if (outline.kind === 'path') {
    halo = svgElement('path', { d: outline.d })
  } else if (outline.kind === 'ellipse') {
    halo = svgElement('ellipse', {
      cx: String(outline.cx), cy: String(outline.cy),
      rx: String(outline.rx), ry: String(outline.ry)
    })
  } else {
    const radius = outline.radius ?? 0
    halo = svgElement('rect', {
      x: String(outline.x ?? 0), y: String(outline.y ?? 0),
      width: String(outline.rw), height: String(outline.rh),
      rx: String(radius === 0 ? 0 : radius + pad)
    })
  }
  halo.setAttribute('transform', `translate(${-pad} ${-pad})`)
  halo.setAttribute('fill', 'none')
  halo.setAttribute('stroke', getTheme().node.haloStroke)
  halo.setAttribute('stroke-width', '2')
  halo.setAttribute('stroke-dasharray', getTheme().node.haloDash)
  halo.setAttribute('pointer-events', 'none')
  return halo
}

/** 锚点命中圆较大便于拖拽，可见圆点不拦截指针事件；支持 node.anchors 自定义位置。 */
function renderAnchors(group: SVGGElement, node: NodeData, width: number, height: number) {
  const theme = getTheme()
  const defaults: Record<AnchorDir, { x: number; y: number }> = {
    top: { x: width / 2, y: 0 },
    right: { x: width, y: height / 2 },
    bottom: { x: width / 2, y: height },
    left: { x: 0, y: height / 2 }
  }
  const positions = node.anchors?.length
    ? node.anchors.map(anchor => ({ x: anchor.x, y: anchor.y, dir: anchor.dir ?? 'right' }))
    : ANCHOR_DIRS.map(dir => ({ ...defaults[dir], dir }))
  for (const { x, y, dir } of positions) {
    group.appendChild(svgElement('circle', {
      cx: String(x), cy: String(y), r: '10', fill: 'transparent',
      'data-anchor-id': node.id, 'data-anchor-dir': dir, 'pointer-events': 'all'
    }))
    group.appendChild(svgElement('circle', {
      cx: String(x), cy: String(y), r: '4.5', fill: theme.node.anchorFill,
      stroke: theme.node.anchorStroke, 'stroke-width': '2', 'pointer-events': 'none'
    }))
  }
}

function layoutTextAndIcon(group: SVGGElement, node: NodeData, width: number, height: number) {
  const icon = node.icon
  const hasIcon = !!(icon && (icon.name || icon.text || icon.url))
  const iconSize = icon?.size ?? Math.min(24, height * 0.4)
  const gap = 6
  const padding = 10
  const fontSize = node.textStyle?.fontSize ?? getTheme().node.fontSize
  let textX = width / 2
  let textY = height / 2
  let anchor: 'start' | 'middle' | 'end' = 'middle'

  if (hasIcon) {
    const position = icon!.position ?? 'left'
    if (position === 'left' || position === 'right') {
      const iconX = position === 'left' ? padding : width - padding - iconSize
      textX = position === 'left' ? iconX + iconSize + gap : iconX - gap
      anchor = position === 'left' ? 'start' : 'end'
      appendIcon(group, icon!, iconX, height / 2 - iconSize / 2, iconSize)
    } else {
      const iconY = position === 'top' ? padding : height - padding - iconSize
      textY = position === 'top'
        ? iconY + iconSize + gap + fontSize / 2
        : iconY - gap - fontSize / 2
      appendIcon(group, icon!, width / 2 - iconSize / 2, iconY, iconSize)
    }
  }

  const theme = getTheme()
  const label = node.text ?? node.id
  const text = svgElement('text', {
    x: String(textX), y: String(textY), 'text-anchor': anchor, 'dominant-baseline': 'central'
  }) as SVGTextElement
  const iconPosition = icon?.position ?? 'left'
  const horizontalIcon = hasIcon && (iconPosition === 'left' || iconPosition === 'right')
  const available = Math.max(8, width - padding * 2 - (horizontalIcon ? iconSize + gap : 0))
  const mode = resolveWrapMode(node.textWrap, theme.text.wrap)

  if (mode === 'wrap') {
    // 多行 <tspan>：不压缩字形，超出行数用省略号收尾；裁剪层再兜底
    const lines = wrapText(label, fontSize, available, theme.text.maxLines)
    const lineHeight = fontSize * theme.text.lineHeight
    const startY = textY - (lines.length - 1) * lineHeight / 2
    lines.forEach((line, i) => {
      const span = svgElement('tspan', { x: String(textX), y: String(startY + i * lineHeight) })
      span.textContent = line
      text.appendChild(span)
    })
  } else if (mode === 'ellipsis') {
    text.textContent = ellipsize(label, fontSize, available)
  } else {
    // 旧行为：过长标题按可用宽度压缩字形；裁剪层再兜底
    text.textContent = label
    if (textWidth(label, fontSize) > available) {
      text.setAttribute('textLength', String(available))
      text.setAttribute('lengthAdjust', 'spacingAndGlyphs')
    }
  }
  const color = node.textColor ?? theme.node.textColor
  text.setAttribute('fill', color)
  applyTextStyle(text, node.textStyle, color)
  group.appendChild(text)
}

function appendIcon(group: SVGGElement, icon: NonNullable<NodeData['icon']>, x: number, y: number, size: number) {
  if (icon.name && icons.has(icon.name)) {
    const subgroup = svgElement('g') as SVGGElement
    icons.appendTo(subgroup, icon.name, size, icon.color ?? '#ffffff')
    subgroup.setAttribute('transform', `translate(${x} ${y})`)
    group.appendChild(subgroup)
  } else if (icon.url) {
    group.appendChild(svgElement('image', {
      href: icon.url, x: String(x), y: String(y), width: String(size), height: String(size),
      rx: String(icon.radius ?? 0)
    }))
  } else if (icon.text) {
    const text = svgElement('text', {
      x: String(x + size / 2), y: String(y + size / 2),
      'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': String(size),
      fill: icon.color ?? '#ffffff'
    }) as SVGTextElement
    text.textContent = icon.text
    group.appendChild(text)
  }
}

export { NS }
