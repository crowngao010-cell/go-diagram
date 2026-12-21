import { bridgePath } from './bridges'
import { portPoint, rotatePoint } from '../model/ports'
import { LinkData, NodeData, Point } from '../model/types'
import { animations, animationClassName } from '../animation/Animation'
import { lineStyles } from '../lineStyle/LineStyle'
import { getTheme } from '../theme/Theme'
import {
  offsetRoute, routeEndSegment, routePointAt, routeToPath, routers
} from '../route/Route'
import { RouteResult } from '../route/types'
import { boundaryPoint, offsetSegment, svgElement, textWidth } from './geometry'
import { applyAnimation } from './styling'

/** 矩形包围盒（左上角 + 尺寸），用于标签避让。 */
export type Rect = { x: number; y: number; width: number; height: number }
/** 延迟绘制标签：placed 为本帧已放置的标签框；target 可指定标签层（增量渲染时置于节点之上）。 */
export type LabelPainter = (placed: Rect[], target?: SVGGElement) => void

/**
 * 绘制连线本体、动画流动线、箭头与点击命中区。
 * 支持四种路由（直线 / 正交 / 贝塞尔 / 绕行）：直线走 <line> 保持旧行为，
 * 其余路由把两点直线推广成路径点序列，线型、箭头、流动与标签避让全部沿用。
 * 返回文字标签的延迟绘制函数，由渲染器在所有节点之后统一执行。
 */
export function renderLink(
  root: SVGGElement,
  link: LinkData,
  from: NodeData,
  to: NodeData,
  fromCenter: Point,
  toCenter: Point,
  epoch: number,
  selected = false,
  obstacles: Rect[] = [],
  crossings?: Point[][]
): LabelPainter | undefined {
  const theme = getTheme()
  const route = linkRoute(link, from, to, fromCenter, toCenter, obstacles)
  const start = route.points[0]
  const end = route.points[route.points.length - 1]
  const color = selected ? theme.node.selectionStroke : (link.stroke ?? theme.link.stroke)
  const baseWidth = selected ? (link.strokeWidth ?? theme.link.strokeWidth) + 1.5 : (link.strokeWidth ?? theme.link.strokeWidth)
  const bridge = crossings && route.kind !== 'cubic'
  const straight = route.kind === 'line' && !bridge

  // 线型解析：lineType 优先，dashed 作为旧版兼容，未指定时为实线
  const styleName = link.lineType ?? (link.dashed ? 'dashed' : 'solid')
  const style = lineStyles.resolve(styleName)
  const animation = animations.get(link.animation)

  const lines: SVGElement[] = []
  // 第一条描边的几何，稍后作为箭头的承载线（保持双线/偏移线型时箭头位置不变）
  let mainRoute: RouteResult = route
  let strokeIndex = 0
  for (const stroke of style.strokes) {
    const shifted = straight
      ? { kind: 'line' as const, points: (() => { const s = offsetSegment(start, end, stroke.offset ?? 0); return [s.start, s.end] })() }
      : offsetRoute(route, stroke.offset ?? 0)
    if (strokeIndex++ === 0) mainRoute = shifted
    const attrs: Record<string, string> = {
      stroke: color, 'stroke-width': String(baseWidth * (stroke.widthScale ?? 1))
    }
    if (straight) {
      attrs.x1 = String(shifted.points[0].x); attrs.y1 = String(shifted.points[0].y)
      attrs.x2 = String(shifted.points[1].x); attrs.y2 = String(shifted.points[1].y)
    } else {
      attrs.d = bridge ? bridgePath(shifted.points, crossings!) : routeToPath(shifted)
      attrs.fill = 'none'
    }
    const line = svgElement(straight ? 'line' : 'path', attrs)
    if (stroke.dasharray) line.setAttribute('stroke-dasharray', stroke.dasharray)
    if (stroke.linecap) line.setAttribute('stroke-linecap', stroke.linecap)
    root.appendChild(line)
    lines.push(line)
  }

  if (animation && animation.target !== 'node') {
    if (animation.flowDash) {
      const attrs: Record<string, string> = {
        stroke: link.animationColor ?? animation.color ?? '#38bdf8',
        'stroke-width': String((link.strokeWidth ?? theme.link.strokeWidth) + 1),
        'stroke-dasharray': animation.flowDash, 'stroke-linecap': 'round',
        'pointer-events': 'none'
      }
      if (straight) {
        attrs.x1 = String(start.x); attrs.y1 = String(start.y)
        attrs.x2 = String(end.x); attrs.y2 = String(end.y)
      } else {
        attrs.d = bridge ? bridgePath(route.points, crossings!) : routeToPath(route); attrs.fill = 'none'
      }
      const flow = svgElement(straight ? 'line' : 'path', attrs)
      applyAnimation(flow, animationClassName(animation.name), animation.duration, link.animationSpeed, epoch)
      root.appendChild(flow)
    } else {
      for (const line of lines) {
        applyAnimation(line, animationClassName(animation.name), animation.duration, link.animationSpeed, epoch)
      }
    }
  }

  /**
   * 箭头独立成层，挂在与主线同宽、同方向的透明承载线上。
   * marker 属于宿主元素的装饰，绘制顺序跟随宿主：这里在流动效果之后追加，
   * 因此箭头会覆盖流动虚线，而不是被流动效果穿过。只画一次，双线也不会出现两个箭头。
   * 曲线 / 折线路由取最后一段方向，保证 orient='auto-start-reverse' 朝向正确。
   */
  if (link.arrow) {
    const segment = straight
      ? { start: mainRoute.points[0], end: mainRoute.points[1] }
      : routeEndSegment(mainRoute)
    const arrowHost = svgElement('line', {
      x1: String(segment.start.x), y1: String(segment.start.y),
      x2: String(segment.end.x), y2: String(segment.end.y),
      stroke: 'transparent', 'stroke-width': String(baseWidth * (style.strokes[0]?.widthScale ?? 1)),
      'pointer-events': 'none'
    })
    if (link.arrow === 'end' || link.arrow === 'both') arrowHost.setAttribute('marker-end', 'url(#go-diagram-arrow)')
    if (link.arrow === 'start' || link.arrow === 'both') arrowHost.setAttribute('marker-start', 'url(#go-diagram-arrow)')
    root.appendChild(arrowHost)
  }

  // 透明粗线 / 粗路径作为命中区，放在最上层，让细连线也能点中
  const hitAttrs: Record<string, string> = {
    stroke: 'transparent', 'stroke-width': String(theme.link.hitWidth),
    'data-link-id': link.id, 'pointer-events': 'stroke'
  }
  if (straight) {
    hitAttrs.x1 = String(start.x); hitAttrs.y1 = String(start.y)
    hitAttrs.x2 = String(end.x); hitAttrs.y2 = String(end.y)
  } else {
    hitAttrs.d = routeToPath(route); hitAttrs.fill = 'none'
  }
  root.appendChild(svgElement(straight ? 'line' : 'path', hitAttrs))

  if (selected) {
    const handles = [start, ...(link.points ?? []), end]
    handles.forEach((p, i) => root.appendChild(svgElement('circle', {
      cx: String(p.x), cy: String(p.y), r: '6', fill: 'white', stroke: color,
      'data-link-id': link.id, cursor: 'move',
      'data-bend': i === 0 ? 'from' : i === handles.length - 1 ? 'to' : String(i - 1)
    })))
  }
  return link.label
    ? (placed, target) => renderLabel(target ?? root, link, start, end, obstacles, placed, theme, route)
    : undefined
}

function renderLabel(
  root: SVGGElement,
  link: LinkData,
  start: Point,
  end: Point,
  obstacles: Rect[] = [],
  placed: Rect[] = [],
  theme = getTheme(),
  route?: RouteResult
) {
  const label = typeof link.label === 'string' ? { text: link.label } : link.label!
  if (!label.text) return
  const fontSize = label.fontSize ?? 12
  const padding = label.padding ?? 5
  const position = Math.min(1, Math.max(0, label.position ?? 0.5))
  const width = textWidth(label.text, fontSize) + padding * 2
  const height = fontSize + padding * 1.6
  const blockers = obstacles.concat(placed)

  const { x, y } = label.avoidNodes === false
    ? (route && route.kind !== 'line'
      ? routePointAt(route, position)
      : { x: start.x + (end.x - start.x) * position, y: start.y + (end.y - start.y) * position })
    : (route && route.kind !== 'line'
      ? findLabelSpotOnRoute(route, position, width, height, blockers)
      : findLabelSpot(start, end, position, width, height, blockers))

  const bg = svgElement('rect', {
    x: String(x - width / 2), y: String(y - height / 2),
    width: String(width), height: String(height), rx: String(Math.min(6, height / 2)),
    fill: label.background ?? theme.link.labelBackground,
    stroke: link.stroke ?? theme.link.labelStroke, 'stroke-width': '0.8',
    'pointer-events': 'none'
  })
  root.appendChild(bg)

  const text = svgElement('text', {
    x: String(x), y: String(y), 'text-anchor': 'middle', 'dominant-baseline': 'central',
    'font-size': String(fontSize),
    'font-family': label.fontFamily ?? theme.link.fontFamily,
    fill: label.color ?? link.stroke ?? theme.link.labelColor,
    'pointer-events': 'none'
  }) as SVGTextElement
  text.textContent = label.text
  root.appendChild(text)

  placed.push({ x: x - width / 2, y: y - height / 2, width, height })
}

function collides(cx: number, cy: number, width: number, height: number, blockers: Rect[], margin = 4): boolean {
  const left = cx - width / 2
  const top = cy - height / 2
  return blockers.some(o =>
    left < o.x + o.width + margin && left + width > o.x - margin &&
    top < o.y + o.height + margin && top + height > o.y - margin)
}

/** 由近及远扩散的候选参数（避开贴近节点边界的两端）。 */
function candidateTs(base: number): number[] {
  const ts: number[] = []
  for (let step = 0; step <= 13; step++) {
    if (step === 0) ts.push(base)
    else ts.push(base - step * 0.07, base + step * 0.07)
  }
  return ts.filter(t => t >= 0.06 && t <= 0.94)
}

/**
 * 为标签找一个不与节点 / 其他标签相交的位置。
 * 优先沿连线从默认位置向两侧扩散，再整体沿法向做小幅偏移；
 * 全部冲突时退回默认位置（此时仍绘制在最上层，保证标签可读）。
 */
function findLabelSpot(
  start: Point,
  end: Point,
  base: number,
  width: number,
  height: number,
  blockers: Rect[]
): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const ts = candidateTs(base)
  const offsets = [0, height / 2 + 8, -(height / 2 + 8), height + 14, -(height + 14)]

  for (const off of offsets) {
    for (const t of ts) {
      const x = start.x + dx * t + nx * off
      const y = start.y + dy * t + ny * off
      if (!collides(x, y, width, height, blockers)) return { x, y }
    }
  }
  return { x: start.x + dx * base, y: start.y + dy * base }
}

/** 路由版标签避让：沿路径点序列取位置，再沿局部切线法向偏移。 */
function findLabelSpotOnRoute(route: RouteResult, base: number, width: number, height: number, blockers: Rect[]): Point {
  const ts = candidateTs(base)
  const offsets = [0, height / 2 + 8, -(height / 2 + 8), height + 14, -(height + 14)]
  for (const off of offsets) {
    for (const t of ts) {
      const point = routePointAt(route, t)
      const ahead = routePointAt(route, Math.min(1, t + 0.01))
      const behind = routePointAt(route, Math.max(0, t - 0.01))
      const dx = ahead.x - behind.x
      const dy = ahead.y - behind.y
      const len = Math.hypot(dx, dy) || 1
      const x = point.x + (-dy / len) * off
      const y = point.y + (dx / len) * off
      if (!collides(x, y, width, height, blockers)) return { x, y }
    }
  }
  return routePointAt(route, base)
}

export function linkRoute(link: LinkData, from: NodeData, to: NodeData,
  fromCenter: Point, toCenter: Point, obstacles: Rect[]) {
  function endpoint(node: NodeData, id: string | undefined, center: Point, toward: Point) {
    const port = node.ports?.find(item => item.id === id)
    if (port) return portPoint(node, port)
    const angle = node.angle ?? 0
    return rotatePoint(boundaryPoint(node, rotatePoint(toward, center, -angle)), center, angle)
  }
  const start = endpoint(from, link.fromPort, fromCenter, link.points?.[0] ?? toCenter)
  const end = endpoint(to, link.toPort, toCenter, link.points?.[link.points.length - 1] ?? fromCenter)
  const route: RouteResult = link.points?.length
    ? { kind: 'polyline', points: [start, ...link.points, end] }
    : routers.route(link.route, {
    from, to, fromCenter, toCenter, start, end, obstacles,
    ...(link.routeOptions ? { options: link.routeOptions } : {})
  })
  return route
}
