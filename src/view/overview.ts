import type { Diagram } from '../core/Diagram'
import type { DiagramData } from '../model/types'

export type OverviewOptions = {
  /** 缩略图内边距（像素） */
  padding?: number
  /** 节点最小绘制尺寸，避免大图里缩成一个点 */
  minNodeSize?: number
  /** 视口框颜色 */
  viewportStroke?: string
  /** 点击 / 拖动缩略图时是否平移主画布 */
  interactive?: boolean
}

type MiniView = { scale: number; offset: { x: number; y: number }; width: number; height: number }

const NS = 'http://www.w3.org/2000/svg'
const make = (tag: string, attrs: Record<string, string | number> = {}) => {
  const el = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value))
  return el
}

/**
 * Overview 鹰眼小窗口：右下角缩略显示全图与当前视口框。
 * - 节点按世界包围盒等比缩放绘制，数据 / 视图变化自动刷新；
 * - 视口框随缩放平移实时移动，点击或拖动缩略图可把主画布定位到该处。
 * 只依赖 Diagram 的公共 API，不侵入渲染器。
 */
export class Overview {
  private svg: SVGSVGElement
  private layer: SVGGElement
  private viewportRect: SVGRectElement
  private unsubscribe: Array<() => void> = []
  private dragging = false
  private map = { sx: 1, sy: 1, tx: 0, ty: 0, width: 0, height: 0 }
  private view: MiniView = { scale: 1, offset: { x: 0, y: 0 }, width: 0, height: 0 }
  private frame = 0

  constructor(private diagram: Diagram, private container: HTMLElement, private options: OverviewOptions = {}) {
    this.svg = make('svg', { width: '100%', height: '100%' }) as SVGSVGElement
    this.svg.setAttribute('role', 'img')
    this.svg.setAttribute('aria-label', '画布缩略图')
    this.layer = make('g') as SVGGElement
    this.viewportRect = make('rect', {
      fill: 'rgba(56,189,248,0.12)', stroke: options.viewportStroke ?? '#38bdf8',
      'stroke-width': 1.5, 'data-overview-viewport': 'true'
    }) as SVGRectElement
    this.svg.appendChild(this.layer)
    this.svg.appendChild(this.viewportRect)
    container.appendChild(this.svg)
    this.unsubscribe.push(diagram.onViewChange(view => {
      this.view = view
      this.schedule()
    }))
    this.unsubscribe.push(diagram.viewModel.on('changed', () => this.schedule()))
    if (options.interactive !== false) this.bindPointer()
    this.schedule()
  }

  /** 合并多次变更到一帧，避免拖拽时每帧重建缩略图。 */
  private schedule() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => { this.frame = 0; this.draw() }) as unknown as number
  }

  /** 立即重绘（数据 / 主题切换后可手动调用）。 */
  refresh() { this.draw() }

  private bounds(data: DiagramData) {
    if (!data.nodes.length) return { x: 0, y: 0, width: 1, height: 1 }
    const minX = Math.min(...data.nodes.map(n => n.x))
    const minY = Math.min(...data.nodes.map(n => n.y))
    const maxX = Math.max(...data.nodes.map(n => n.x + (n.width ?? 140)))
    const maxY = Math.max(...data.nodes.map(n => n.y + (n.height ?? 60)))
    return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
  }

  private draw() {
    const box = this.container.getBoundingClientRect()
    const w = box.width || 200, h = box.height || 140
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    const padding = this.options.padding ?? 10
    const data = this.diagram.viewModel.getVisibleGraph()
    const world = this.bounds({ nodes: data.nodes, links: data.links })
    const { scale, offset, width, height } = this.view
    // 视口世界矩形（考虑容器尺寸）
    const viewWorld = {
      x: -offset.x / scale,
      y: -offset.y / scale,
      width: (width || w) / scale,
      height: (height || h) / scale
    }
    const x1 = Math.min(world.x, viewWorld.x), y1 = Math.min(world.y, viewWorld.y)
    const x2 = Math.max(world.x + world.width, viewWorld.x + viewWorld.width)
    const y2 = Math.max(world.y + world.height, viewWorld.y + viewWorld.height)
    const spanX = Math.max(1, x2 - x1), spanY = Math.max(1, y2 - y1)
    const sx = (w - padding * 2) / spanX, sy = (h - padding * 2) / spanY
    const s = Math.min(sx, sy)
    const tx = padding + ((w - padding * 2) - spanX * s) / 2 - x1 * s
    const ty = padding + ((h - padding * 2) - spanY * s) / 2 - y1 * s
    this.map = { sx: s, sy: s, tx, ty, width: w, height: h }

    const minSize = this.options.minNodeSize ?? 2
    this.layer.replaceChildren()
    for (const node of data.nodes) {
      const nw = Math.max(minSize, (node.width ?? 140) * s)
      const nh = Math.max(minSize, (node.height ?? 60) * s)
      this.layer.appendChild(make('rect', {
        x: tx + node.x * s, y: ty + node.y * s, width: nw, height: nh,
        rx: 2, fill: node.fill ?? '#94a3b8', 'fill-opacity': 0.85,
        stroke: node.stroke ?? 'none', 'stroke-width': 0.5,
        'data-overview-node': node.id
      }))
    }
    const vx = tx + viewWorld.x * s, vy = ty + viewWorld.y * s
    this.viewportRect.setAttribute('x', String(vx))
    this.viewportRect.setAttribute('y', String(vy))
    this.viewportRect.setAttribute('width', String(Math.max(2, viewWorld.width * s)))
    this.viewportRect.setAttribute('height', String(Math.max(2, viewWorld.height * s)))
  }

  private toWorld(event: PointerEvent | MouseEvent) {
    const box = this.svg.getBoundingClientRect()
    return {
      x: (event.clientX - box.left - this.map.tx) / (this.map.sx || 1),
      y: (event.clientY - box.top - this.map.ty) / (this.map.sy || 1)
    }
  }

  private centerAt(event: PointerEvent | MouseEvent) {
    const world = this.toWorld(event)
    const { scale, width, height } = this.view
    this.diagram.setView({
      offset: {
        x: (width || this.map.width) / 2 - world.x * scale,
        y: (height || this.map.height) / 2 - world.y * scale
      }
    })
  }

  private bindPointer() {
    this.svg.style.cursor = 'crosshair'
    const down = (event: Event) => {
      this.dragging = true
      this.centerAt(event as PointerEvent)
      event.preventDefault()
    }
    const move = (event: Event) => { if (this.dragging) this.centerAt(event as PointerEvent) }
    const up = () => { this.dragging = false }
    this.svg.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    this.unsubscribe.push(() => {
      this.svg.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    })
  }

  destroy() {
    this.unsubscribe.forEach(fn => fn())
    this.unsubscribe = []
    if (this.frame) cancelAnimationFrame(this.frame)
    this.svg.remove()
  }
}
