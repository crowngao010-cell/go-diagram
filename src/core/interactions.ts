import { createSnapSession } from '../editing/snap'
import { Point } from '../model/types'
import { AnchorDir } from '../view/nodeRenderer'
import { GuideLine, Marquee, PreviewLink, RenderOverlay } from '../view/DiagramRenderer'
import { computeGuides, DEFAULT_ALIGNMENT, rectsIntersect, snapValue, AlignmentConfig } from './alignment'
import { tools } from '../view/registry'

export type ContextTarget = { nodeId?: string; linkId?: string }

/** 交互层需要的宿主能力，由 Diagram 提供；v0.7 新增项均为可选，旧宿主直接兼容。 */
export type InteractionHost = {
  tools?: typeof tools
  allowed?: (action: 'zoomable' | 'pannable') => boolean
  svg: SVGSVGElement
  getScale(): number
  setScale(value: number): void
  getOffset(): Point
  setOffset(point: Point): void
  point(event: { clientX: number; clientY: number }): Point
  render(overlay?: RenderOverlay): void
  undo(): void
  redo(): void
  selectNode(id: string | null, additive: boolean): void
  selectLink(id: string | null, additive: boolean): void
  selectNodes(ids: string[], additive: boolean): void
  clearSelection(): void
  selectAll(): void
  selectedNodeIds(): string[]
  getNodeBox(id: string): { x: number; y: number; width: number; height: number } | undefined
  allNodeBoxes(): Array<{ id: string; x: number; y: number; width: number; height: number }>
  snapBoxes?: InteractionHost['allNodeBoxes']
  indexed?: () => boolean
  canTranslate?: (delta: Point) => boolean
  canMove?: (id: string) => boolean
  cancelTransaction?: () => void
  beginTransaction(): void
  endTransaction(): void
  translateNodes(delta: Point): void
  translateGroup(id: string, delta: Point): void
  removeSelected(): void
  copySelected(): void
  cutSelected(): void
  paste(): void
  canLink(from: string, to: string): boolean
  addLink(from: string, to: string): void
  nodeAt(clientX: number, clientY: number): string | null
  showContextMenu(event: MouseEvent, target: ContextTarget): void
  /** v0.7：网格吸附与参考线配置 */
  alignment?: () => AlignmentConfig
  showGuides?: (guides: GuideLine[]) => void
  /** v0.7：双指缩放 / 滚轮共用入口 */
  zoomAt?: (scale: number, clientX: number, clientY: number) => void
  /** v0.7：折叠组合 */
  toggleGroup?: (id: string) => void
  /** v0.7：键盘移动与焦点 */
  moveSelectionBy?: (delta: Point) => void
  focusSelection?: () => void
}

type DragState =
  | { kind: 'node'; start: Point; last: Point; applied: Point; snap?: ReturnType<typeof createSnapSession> }
  | { kind: 'group'; id: string; last: Point }
  | { kind: 'pan'; start: Point; origin: Point; clearOnClick: boolean; moved: boolean }
  | { kind: 'marquee'; start: Point; additive: boolean }
  | { kind: 'link'; from: string; fromPoint: Point }

type InputEvent = {
  button: number
  clientX: number
  clientY: number
  shiftKey: boolean
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  target?: Element | null
  preventDefault(): void
}

/** 事件可能派发在 window 上（合成事件 / 测试 / 手势结束），此时没有 target。 */
const targetOf = (event: { target?: unknown }): Element | null =>
  (event.target ?? null) as Element | null

/** 绑定全部 DOM 与 window 交互事件，返回解绑函数。 */
export function bindInteractions(host: InteractionHost): () => void {
  const { svg } = host
  let drag: DragState | null = null
  let spacePressed = false
  let pointerMode = false
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: { distance: number; scale: number } | null = null

  const alignment = (): AlignmentConfig => host.alignment?.() ?? DEFAULT_ALIGNMENT
  const hasPointer = typeof (globalThis as any).PointerEvent !== 'undefined'

  const onDown = (event: InputEvent) => {
    if (event.button === 2) return
    const target = targetOf(event)

    // 自定义工具优先接管
    const tool = (host.tools ?? tools).active
    if (tool?.onDown?.({ event, host, point: host.point(event), drag })) return

    // 0) 组合右上角快捷按钮：单击展开 / 收起，不进入拖拽状态
    const switchEl = target?.closest('[data-group-switch]')
    if (switchEl && event.button === 0) {
      const id = switchEl.getAttribute('data-group-switch')
      if (id) host.toggleGroup?.(id)
      event.preventDefault()
      return
    }

    // 1) 锚点：从选中节点拉出连线
    const anchor = target?.closest('[data-anchor-id]')
    if (anchor && event.button === 0) {
      const from = anchor.getAttribute('data-anchor-id')!
      const dir = (anchor.getAttribute('data-anchor-dir') ?? 'right') as AnchorDir
      const box = host.getNodeBox(from)
      if (!box) return
      drag = { kind: 'link', from, fromPoint: anchorPosition(box, dir) }
      svg.style.cursor = 'crosshair'
      event.preventDefault()
      return
    }

    // 2) 组合外框 / 标题：整组拖动，成员与边界同步位移；双击标题折叠 / 展开
    const groupHandle = target?.closest('[data-group-handle]')
    if (groupHandle && event.button === 0) {
      const id = groupHandle.getAttribute('data-group-handle')!
      host.beginTransaction()
      drag = { kind: 'group', id, last: host.point(event) }
      svg.style.cursor = 'grabbing'
      event.preventDefault()
      return
    }

    // 3) 节点：选中并准备整体拖拽（一次手势一条历史）
    const nodeEl = target?.closest('[data-node-id]')
    if (nodeEl && event.button === 0) {
      const id = nodeEl.getAttribute('data-node-id')!
      if (event.shiftKey || !host.selectedNodeIds().includes(id)) host.selectNode(id, event.shiftKey)
      if (!host.selectedNodeIds().includes(id)) return
      const point = host.point(event)
      let snap: ReturnType<typeof createSnapSession> | undefined
      if (alignment().snapToNodes) {
        const ids = new Set(host.selectedNodeIds())
        if ([...ids].some(key => host.canMove?.(key) === false)) return
        const boxes = host.snapBoxes?.() ?? host.allNodeBoxes()
        const moving = boxes.filter(box => ids.has(box.id))
        if (!moving.length) return
        snap = createSnapSession(moving, boxes.filter(box => !ids.has(box.id)), host.indexed?.())
      }
      host.beginTransaction()
      drag = { kind: 'node', start: point, last: point, applied: { x: 0, y: 0 }, snap }
      svg.style.cursor = 'grabbing'
      return
    }

    // 4) 连线：选中（透明粗命中区承接点击）
    const linkEl = target?.closest('[data-link-id]')
    if (linkEl && event.button === 0) {
      host.selectLink(linkEl.getAttribute('data-link-id')!, event.shiftKey)
      return
    }

    // 5) 空白：左键直接平移画布（符合直觉的默认行为）
    //    中键 / 空格 + 左键同样平移；Shift + 左键才是框选
    if (event.button === 1 || spacePressed || (event.button === 0 && !event.shiftKey)) {
      if (host.allowed?.('pannable') === false) return
      drag = {
        kind: 'pan',
        start: { x: event.clientX, y: event.clientY },
        origin: { ...host.getOffset() },
        clearOnClick: event.button === 0 && !spacePressed,
        moved: false
      }
      svg.style.cursor = 'grabbing'
      event.preventDefault()
    } else if (event.button === 0 && event.shiftKey) {
      drag = { kind: 'marquee', start: host.point(event), additive: true }
      svg.style.cursor = 'crosshair'
    }
  }

  const onMove = (event: InputEvent) => {
    // 自定义工具即使没有拖拽状态也要能接管移动事件（例如套索 / 批注笔）
    if ((host.tools ?? tools).active?.onMove?.({ event, host, point: host.point(event), drag })) return
    if (!drag) return
    if (drag.kind === 'node') {
      const point = host.point(event)
      const cfg = alignment()
      const raw = { x: point.x - drag.start.x, y: point.y - drag.start.y }
      const snapped = drag.snap?.(raw, cfg, host.getScale(), !!event.altKey)
      const target = snapped?.target ?? {
        x: snapValue(raw.x, cfg.gridSize, cfg.enabled),
        y: snapValue(raw.y, cfg.gridSize, cfg.enabled)
      }
      const delta = { x: target.x - drag.applied.x, y: target.y - drag.applied.y }
      if (snapped && host.canTranslate?.(delta) === false) {
        host.showGuides?.([])
        return
      }
      host.translateNodes(delta)
      drag.applied = target
      drag.last = point
      if (snapped) host.showGuides?.(snapped.guides)
      else if (cfg.showGuides) {
        const selected = host.selectedNodeIds()
        const boxes = host.allNodeBoxes()
        const moving = boxes.find(box => selected.includes(box.id))
        if (moving) {
          const shifted = { ...moving, x: moving.x - raw.x + target.x, y: moving.y - raw.y + target.y }
          host.showGuides?.(computeGuides(shifted, boxes.filter(box => !selected.includes(box.id)), cfg.threshold))
        }
      }
    } else if (drag.kind === 'group') {
      const point = host.point(event)
      host.translateGroup(drag.id, { x: point.x - drag.last.x, y: point.y - drag.last.y })
      drag.last = point
    } else if (drag.kind === 'pan') {
      if (Math.abs(event.clientX - drag.start.x) > 2 || Math.abs(event.clientY - drag.start.y) > 2) drag.moved = true
      host.setOffset({
        x: drag.origin.x + event.clientX - drag.start.x,
        y: drag.origin.y + event.clientY - drag.start.y
      })
      host.render()
    } else if (drag.kind === 'marquee') {
      const overlay: RenderOverlay = { marquee: { start: drag.start, current: host.point(event) } }
      host.render(overlay)
    } else if (drag.kind === 'link') {
      const overlay: RenderOverlay = { previewLink: { from: drag.fromPoint, to: host.point(event) } }
      host.render(overlay)
    }
  }

  const onUp = (event: InputEvent) => {
    if (!drag) { svg.style.cursor = 'grab'; return }
    if ((host.tools ?? tools).active?.onUp?.({ event, host, point: host.point(event), drag })) { drag = null; host.render(); return }
    if (drag.kind === 'node' || drag.kind === 'group') {
      host.endTransaction()
      host.showGuides?.([])
    } else if (drag.kind === 'pan') {
      if (drag.clearOnClick && !drag.moved) host.clearSelection()
    } else if (drag.kind === 'marquee') {
      const end = host.point(event)
      const box = normalizeBox(drag.start, end)
      // 包围盒相交判定：节点只需与框选矩形相交即被选中
      const ids = host.allNodeBoxes()
        .filter(node => rectsIntersect(node, {
          x: box.x1, y: box.y1, width: box.x2 - box.x1, height: box.y2 - box.y1
        }))
        .map(node => node.id)
      host.selectNodes(ids, drag.additive)
    } else if (drag.kind === 'link') {
      const target = host.nodeAt(event.clientX, event.clientY)
      if (target && host.canLink(drag.from, target)) host.addLink(drag.from, target)
    }
    drag = null
    svg.style.cursor = 'grab'
    host.render()
  }

  const onMouseDown = (event: MouseEvent) => { if (!pointerMode) onDown(event as unknown as InputEvent) }
  const onMouseMove = (event: MouseEvent) => { if (!pointerMode) onMove(event as unknown as InputEvent) }
  const onMouseUp = (event: MouseEvent) => { if (!pointerMode) onUp(event as unknown as InputEvent) }

  // ---- v0.7：PointerEvent 统一鼠标与触屏，支持双指缩放 ----
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  /**
   * DOM 事件属性多为原型上的 getter，直接 `{...event}` 会丢失 clientX/clientY/shiftKey，
   * 导致 host.point() 得到 NaN。这里显式取出交互层需要的字段。
   */
  const normalize = (event: any): InputEvent => ({
    button: event.button ?? 0,
    clientX: event.clientX ?? 0,
    clientY: event.clientY ?? 0,
    shiftKey: !!event.shiftKey,
    altKey: !!event.altKey,
    ctrlKey: !!event.ctrlKey,
    metaKey: !!event.metaKey,
    target: event.target ?? null,
    preventDefault: () => event.preventDefault?.()
  })
  const onPointerDown = (event: any) => {
    pointerMode = true
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      if (drag?.kind === 'node' || drag?.kind === 'group') host.endTransaction()
      svg.style.cursor = 'grab'
      host.showGuides?.([])
      pinch = { distance: Math.max(1, distance()), scale: host.getScale() }
      drag = null
      return
    }
    onDown(normalize(event))
  }
  const onPointerMove = (event: any) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinch && pointers.size === 2) {
      const factor = distance() / pinch.distance
      const [a, b] = [...pointers.values()]
      if (host.allowed?.('zoomable') === false) return
      host.zoomAt?.(pinch.scale * factor, (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    onMove(normalize(event))
  }
  const onPointerUp = (event: any) => {
    pointers.delete(event.pointerId)
    if (pinch && pointers.size < 2) { pinch = null; drag = null; return }
    if (event.type === 'pointercancel' && (drag?.kind === 'node' || drag?.kind === 'group')) {
      if (host.cancelTransaction) host.cancelTransaction()
      else host.endTransaction()
      drag = null
      host.showGuides?.([])
      svg.style.cursor = 'grab'
      return
    }
    onUp(normalize(event))
    // 浏览器随后还会派发 mouseup，保持抑制窗口直到下一个宏任务
    if (typeof window !== 'undefined' && (window as any).setTimeout) {
      ;(window as any).setTimeout(() => { if (pointers.size === 0) pointerMode = pointerMode && !hasPointer }, 0)
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) return
    if (event.defaultPrevented || (document.activeElement?.closest?.('[data-diagram-root]') && !svg.contains(document.activeElement))) return
    const target = event.target as HTMLElement | null
    if (target?.isContentEditable || target?.closest?.('[data-component-id]')) return
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
    const key = event.key.toLowerCase()
    const mod = event.ctrlKey || event.metaKey
    if ((host.tools ?? tools).active?.onKey?.({ event, host, point: { x: 0, y: 0 }, drag })) return

    if (event.key === ' ' && !mod) { spacePressed = true; event.preventDefault(); return }
    if (event.key === 'Escape') {
      if (drag?.kind === 'node' || drag?.kind === 'group') {
        if (host.cancelTransaction) host.cancelTransaction()
        else host.endTransaction()
      }
      drag = null
      svg.style.cursor = 'grab'
      host.showGuides?.([])
      host.clearSelection()
      host.render()
      return
    }
    if (drag) return
    // 键盘导航：方向键移动选中节点，Shift 加速；Home 聚焦选中项
    const arrows: Record<string, Point> = {
      arrowleft: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 },
      arrowup: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }
    }
    if (arrows[key] && host.moveSelectionBy) {
      event.preventDefault()
      const step = (event.shiftKey ? 10 : 1) * (alignment().enabled ? alignment().gridSize : 10)
      host.moveSelectionBy({ x: arrows[key].x * step, y: arrows[key].y * step })
      return
    }
    if (event.key === 'Home' && host.focusSelection) { event.preventDefault(); host.focusSelection(); return }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault(); host.removeSelected()
    } else if (mod && key === 'z') {
      event.preventDefault(); event.shiftKey ? host.redo() : host.undo()
    } else if (mod && key === 'y') {
      event.preventDefault(); host.redo()
    } else if (mod && key === 'a') {
      event.preventDefault(); host.selectAll()
    } else if (mod && key === 'c') {
      event.preventDefault(); host.copySelected()
    } else if (mod && key === 'x') {
      event.preventDefault(); host.cutSelected()
    } else if (mod && key === 'v') {
      event.preventDefault(); host.paste()
    }
  }

  const onKeyUp = (event: KeyboardEvent) => { if (event.key === ' ') spacePressed = false }

  const onWheel = (event: WheelEvent) => {
    if (host.allowed?.('zoomable') === false) return
    event.preventDefault()
    const factor = event.deltaY < 0 ? 1.1 : 0.9
    const next = Math.min(3, Math.max(0.05, host.getScale() * factor))
    if (host.zoomAt) { host.zoomAt(next, event.clientX, event.clientY); return }
    const box = svg.getBoundingClientRect()
    const cursor = { x: event.clientX - box.left, y: event.clientY - box.top }
    const before = host.point(event)
    host.setScale(next)
    host.setOffset({ x: cursor.x - before.x * host.getScale(), y: cursor.y - before.y * host.getScale() })
    host.render()
  }

  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault()
    const target = targetOf(event)
    const nodeEl = target?.closest('[data-node-id]')
    const linkEl = target?.closest('[data-link-id]')
    const nodeId = nodeEl?.getAttribute('data-node-id') ?? undefined
    const linkId = linkEl?.getAttribute('data-link-id') ?? undefined
    if (nodeId) host.selectNode(nodeId, event.shiftKey)
    else if (linkId) host.selectLink(linkId, event.shiftKey)
    host.showContextMenu(event, { nodeId, linkId })
  }

  const onDoubleClick = (event: MouseEvent) => {
    const target = targetOf(event)
    const id = target?.closest('[data-group-toggle]')?.getAttribute('data-group-toggle')
    if (id) host.toggleGroup?.(id)
  }

  svg.addEventListener('mousedown', onMouseDown)
  svg.addEventListener('wheel', onWheel, { passive: false })
  svg.addEventListener('contextmenu', onContextMenu)
  svg.addEventListener('dblclick', onDoubleClick)
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  if (hasPointer) {
    svg.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  return () => {
    svg.removeEventListener('mousedown', onMouseDown)
    svg.removeEventListener('wheel', onWheel)
    svg.removeEventListener('contextmenu', onContextMenu)
    svg.removeEventListener('dblclick', onDoubleClick)
    window.removeEventListener('mousemove', onMouseMove)
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    if (hasPointer) {
      svg.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }
}

function anchorPosition(box: { x: number; y: number; width: number; height: number }, dir: AnchorDir): Point {
  switch (dir) {
    case 'top': return { x: box.x + box.width / 2, y: box.y }
    case 'right': return { x: box.x + box.width, y: box.y + box.height / 2 }
    case 'bottom': return { x: box.x + box.width / 2, y: box.y + box.height }
    case 'left': return { x: box.x, y: box.y + box.height / 2 }
  }
}

function normalizeBox(a: Point, b: Point) {
  return {
    x1: Math.min(a.x, b.x), x2: Math.max(a.x, b.x),
    y1: Math.min(a.y, b.y), y2: Math.max(a.y, b.y)
  }
}



