import type { DiagramContext } from '../runtime/context'
import { routers } from '../route/Route'
import { prepareScene, bounds } from './scene'
import { overlaps } from './spatial'
import { layoutFrame } from '../model/visible'
import { DiagramViewModel } from '../core/DiagramViewModel'
import { Point } from '../model/types'
import { animations, animationClassName } from '../animation/Animation'
import { icons } from '../icon/icons'
import { renderIconDefs } from '../icon/IconLibrary'
import { getTheme, themes } from '../theme/Theme'
import { DEFAULT_W, DEFAULT_H, NS, nodeCenter, svgElement } from './geometry'
import { linkRoute, Rect, LabelPainter } from './linkRenderer'
import { applyAnimation } from './styling'
import { ContentActionEvent } from './contentRenderer'
import { renderers } from './registry'
import { renderGroupSwitch } from './groupRenderer'
import { applyGridTo, GridConfig, ResolvedGrid, resolveGrid } from './grid'

export type Marquee = { start: Point; current: Point }
export type PreviewLink = { from: Point; to: Point }
/** 对齐参考线：axis=x 表示竖线（数值为 x 坐标） */
export type GuideLine = { axis: 'x' | 'y'; value: number; mid?: number; distance?: number }
export type RenderOverlay = {
  marquee?: Marquee
  previewLink?: PreviewLink
  guides?: GuideLine[]
  focusNode?: string
}
export type RenderOptions = {
  /** 节点位置/尺寸过渡时长（毫秒），0 表示不过渡 */
  transitionMs?: number
  /** 正在播放入场动画的节点 id -> 动画名 */
  entering?: Map<string, string>
  /** 正在播放出场动画的节点 id -> 动画名 */
  exiting?: Map<string, string>
  /** 内容项（按钮 / 进度条）交互回调 */
  onAction?: (event: ContentActionEvent) => void
  /** 是否启用视口裁剪，默认跟随增量渲染能力 */
  cull?: boolean
}

export type RenderStats = {
  incremental: boolean
  culling: boolean
  mountedComponents: number
  indexed: boolean
  sceneReused: boolean
  totalNodes: number
  totalLinks: number
  drawnNodes: number
  drawnLinks: number
  reusedNodes: number
  createdNodes: number
  reusedLinks: number
  createdLinks: number
  defsRebuilt: boolean
  theme: string
}

type NodeVisual = { group: SVGGElement; x: number; y: number; signature: string }
type LinkVisual = { group: SVGGElement; signature: string; painter?: LabelPainter }
type Layer = SVGGElement

/** 增量渲染的 DOM 能力检测：真实浏览器支持，轻量 mock 自动退回全量重建。 */
function supportsIncremental(svg: SVGSVGElement): boolean {
  return typeof (svg as any).replaceChildren === 'function'
    && typeof (svg as any).style?.setProperty === 'function'
}

/** 世界坐标下的可见区域（含缓冲边距）。 */
function viewportBounds(offset: Point, scale: number, svg: SVGSVGElement, buffer = 240): Rect {
  const box = typeof svg.getBoundingClientRect === 'function'
    ? svg.getBoundingClientRect()
    : { width: 900, height: 620, left: 0, top: 0 }
  const margin = buffer / Math.max(0.01, scale)
  return {
    x: -offset.x / scale - margin,
    y: -offset.y / scale - margin,
    width: box.width / scale + margin * 2,
    height: box.height / scale + margin * 2
  }
}

export class DiagramRenderer {
    private scene?: ReturnType<typeof prepareScene>
    private sceneVersion = -1
    private geometryVersion = -1
    private obstacleVersion = 0
    private definition = ''

    invalidateScene() { this.scene = undefined }

    private epoch = typeof performance !== 'undefined' ? performance.now() : Date.now()
    private visuals = new Map<string, NodeVisual>()
    /** 进行中的位置过渡动画，重绘或拖拽时必须取消，否则会拖拽滞后 */
    private frame?: number
    private displayed = new Map<string, Point>()
    private motion?: { source: Map<string, Point>; start: number; duration: number }
    private incremental: boolean
    private defs?: SVGDefsElement
    private layers?: {
      defs: SVGDefsElement
      root: Layer
      groups: Layer
      links: Layer
      nodes: Layer
      labels: Layer
      overlay: Layer
    }
    private linkVisuals = new Map<string, LinkVisual>()
    private groupVisuals = new Map<string, { el: SVGGElement; signature: string }>()
    private orderKeys = new Map<Layer, string>()
    private defsSignature = ''
    /** 实例级网格覆盖；空对象表示完全跟随主题 token */
    private gridOverride: GridConfig = {}
    private stats: RenderStats = {
      incremental: false, culling: false, mountedComponents: 0, indexed: false, sceneReused: false, totalNodes: 0, totalLinks: 0,
      drawnNodes: 0, drawnLinks: 0, reusedNodes: 0, createdNodes: 0,
      reusedLinks: 0, createdLinks: 0, defsRebuilt: false, theme: 'light'
    }

    constructor(private svg: SVGSVGElement, private vm: DiagramViewModel, private context?: DiagramContext) {
      this.incremental = supportsIncremental(svg)
    }

    get renderStats(): RenderStats { return { ...this.stats } }
    get isIncremental(): boolean { return this.incremental }

    /** 覆盖画布背景网格配置；传布尔值等价于只改 enabled。 */
    setGrid(config: GridConfig | boolean) {
        this.gridOverride = typeof config === 'boolean' ? { enabled: config } : { ...config }
        // pattern 定义在 defs 中，配置变化必须让下一帧重建 defs
        this.defsSignature = ''
    }

    /** 当前实际生效的网格参数（已合并主题 token）。 */
    get grid(): ResolvedGrid { return resolveGrid(this.gridOverride) }

    /** 取消全部进行中的节点位置过渡，让交互立即跟手。 */
    /** 拖拽从屏幕上的当前位置开始。 */
    interruptLayout() {
        if (!this.motion) return
        this.cancelTransitions()
        this.vm.updateNodes(this.displayed)
    }

    cancelTransitions() {
        if (this.frame !== undefined) cancelAnimationFrame(this.frame)
        this.frame = undefined
        this.motion = undefined

    }

    /** 折叠卡片复用组合的展开 / 拖动能力：双击展开、拖动时平移整组，右上角另有单击快捷按钮。 */
    private markCollapsedNode(el: SVGGElement, id: string, collapsed: Set<string>, width: number, scale: number) {
        // 增量渲染会复用节点 DOM，先清掉旧角标保证幂等
        el.querySelectorAll('[data-group-switch]').forEach(old => old.remove())
        if (!collapsed.has(id)) return
        el.setAttribute('data-group-toggle', id)
        el.setAttribute('data-group-handle', id)
        renderGroupSwitch(el, { id, x: width, y: 0, scale, size: 18, expanded: false,
            color: getTheme().group.stroke })
    }

    render(offset: Point, scale: number, overlay?: RenderOverlay, options: RenderOptions = {}) {
        const draw = () => this.paint(offset, scale, overlay, options)
        if (this.context) this.context.paint(draw)
        else draw()
    }

    private paint(offset: Point, scale: number, overlay: RenderOverlay | undefined, options: RenderOptions) {
        const { transitionMs = 0, entering, exiting, onAction } = options
        const theme = getTheme()
        if (transitionMs > 0 && this.vm.data.nodes.length <= 1000 && typeof requestAnimationFrame === 'function' && this.displayed.size) {
            this.cancelTransitions()
            this.motion = { source: this.displayed, start: performance.now(), duration: transitionMs }
        }

        const cursor = this.svg.style.cursor
        themes.applyTo(this.svg)
        if (cursor === 'grabbing' || cursor === 'crosshair') this.svg.style.cursor = cursor
        // 背景网格画在 SVG 根的 CSS 背景层，必须在主题简写 background 之后设置
        applyGridTo(this.svg, offset, scale, this.gridOverride)

        let data = this.vm.data
        if (this.motion) {
            const { source, start, duration } = this.motion
            const t = (performance.now() - start) / duration
            if (t >= 1) this.cancelTransitions()
            else {
                data = layoutFrame(data, source, 1 - (1 - t) ** 3)
                if (this.frame !== undefined) cancelAnimationFrame(this.frame)
                this.frame = requestAnimationFrame(timestamp => {
                    if (!Number.isFinite(timestamp)) this.motion = undefined
                    this.frame = undefined
                    this.render(offset, scale, overlay, { ...options, transitionMs: 0 })
                })
            }
        }
        const culling = this.incremental && options.cull !== false
        const viewport = culling ? viewportBounds(offset, scale, this.svg, this.context?.overscan) : undefined
        const stable = !!this.context && !this.motion && !this.vm.inTransaction
        const indexed = stable && this.context?.spatialIndex !== false && data.nodes.length >= 256
        // 仅原始节点引用可复用几何，派生视图及图层副本仍按数据版本刷新。
        const byGeometry = !this.context?.project && this.scene?.data === data
        if (stable && byGeometry && this.scene && this.vm.movedNodes &&
            this.geometryVersion === this.vm.geometryVersion - 1 &&
            this.scene.move(this.vm.movedNodes)) {
            this.geometryVersion = this.vm.geometryVersion
            this.obstacleVersion++
        }
        const reused = stable && !!this.scene && (this.sceneVersion === this.vm.renderVersion ||
            (byGeometry && this.geometryVersion === this.vm.geometryVersion))
        if (!reused) {
            const projected = this.context?.project?.(data) ?? data
            this.obstacleVersion++
            this.scene = prepareScene(projected, routers.default)
            this.geometryVersion = stable ? this.vm.geometryVersion : -1
            this.sceneVersion = stable ? this.vm.renderVersion : -1
        }
        const scene = this.scene!
        // 连续编辑会使每一帧失效，仅在几何复用时建立索引。
        if (indexed && viewport && (reused || this.sceneVersion === 0)) scene.index()
        this.displayed = scene.positions
        this.definition = scene.definition
        const { graph, nodes, centers, obstacles } = scene
        data = scene.data
        const drawnNodes = !viewport ? graph.nodes : scene.nodeIndex?.query(viewport) ??
            graph.nodes.filter(node => overlaps(bounds(node), viewport))
        const candidates = !viewport ? graph.links : scene.linkIndex?.query(viewport) ??
            graph.links.filter(link => overlaps(scene.linkBounds(link), viewport))
        const drawnLinks = candidates.filter(link => nodes.has(link.from) && nodes.has(link.to))

        const crossings = new Map<string, Point[][]>()
        if (drawnLinks.some(link => link.bridge)) {
            const routes = drawnLinks.map(link => linkRoute(link, nodes.get(link.from)!, nodes.get(link.to)!,
                centers.get(link.from)!, centers.get(link.to)!, obstacles))
            drawnLinks.forEach((link, index) => {
                if (link.bridge) crossings.set(link.id, routes.flatMap((route, i) =>
                    i !== index && (!drawnLinks[i].bridge || i < index) && route.kind !== 'cubic' ? [route.points] : []))
            })
        }
        const visibleGroups = (data.groups ?? []).filter(group => {
          if (group.collapsed) return false
          const bounds = group.bounds
          return !!bounds && (!viewport || overlaps(bounds, viewport))
        })

        this.stats = {
          incremental: this.incremental, culling, mountedComponents: 0, indexed: !!scene.nodeIndex && culling, sceneReused: reused,
          totalNodes: graph.nodes.length, totalLinks: graph.links.length,
          drawnNodes: drawnNodes.length, drawnLinks: drawnLinks.length,
          reusedNodes: 0, createdNodes: 0, reusedLinks: 0, createdLinks: 0,
          defsRebuilt: false, theme: theme.name
        }

        this.context?.componentLayer?.draw(drawnNodes, offset, scale)
        this.stats.mountedComponents = this.context?.componentLayer?.count ?? 0
        const collapsedIds = new Set(graph.collapsed)
        if (!this.incremental) {
          this.renderFull(offset, scale, overlay, options, {
            theme: theme.name, graphNodes: graph.nodes, drawnNodes, drawnLinks, nodes,
            centers, obstacles, crossings, visibleGroups, collapsedIds, entering, exiting, onAction
          })
          return
        }
        this.renderIncremental(offset, scale, overlay, options, {
          theme: theme.name, graphNodes: graph.nodes, drawnNodes, drawnLinks, nodes,
          centers, obstacles, crossings, visibleGroups, collapsedIds, entering, exiting, onAction
        })
    }

    /** 传统全量重建路径（DOM mock / 不支持增量 API 的环境），结构与 v0.4 完全一致。 */
    private renderFull(offset: Point, scale: number, overlay: RenderOverlay | undefined, options: RenderOptions, ctx: RenderContext) {
        this.svg.innerHTML = ''
        const defs = this.buildDefs(ctx.graphNodes)
        this.svg.appendChild(defs)
        const root = svgElement('g', { transform: `translate(${offset.x} ${offset.y}) scale(${scale})` }) as SVGGElement

        for (const group of ctx.visibleGroups) {
            const bounds = group.bounds
            if (bounds) renderers.group(root, group, bounds, scale)
        }
        const drawLabels: LabelPainter[] = []
        for (const link of ctx.drawnLinks) {
            const from = ctx.nodes.get(link.from), to = ctx.nodes.get(link.to)
            if (!from || !to) continue
            const painter = renderers.link(root, link, from, to,
                ctx.centers.get(link.from)!, ctx.centers.get(link.to)!, this.epoch,
                this.vm.selectedLinks.has(link.id), ctx.obstacles, ctx.crossings.get(link.id))
            if (painter) drawLabels.push(painter)
        }
        const seen = new Set<string>()
        for (const node of ctx.drawnNodes) {
            const isSelected = this.vm.selectedNodes.has(node.id)
            const group = renderers.node(root, node, isSelected, this.epoch, { onAction: ctx.onAction })
            this.markCollapsedNode(group, node.id, ctx.collapsedIds, node.width ?? DEFAULT_W, scale)
            seen.add(node.id)
            const enterName = ctx.entering?.get(node.id)
            if (enterName) this.applyOneShot(group, enterName, node.animationSpeed)
            const exitName = ctx.exiting?.get(node.id)
            if (exitName) this.applyOneShot(group, exitName, node.animationSpeed)

            this.visuals.set(node.id, { group, x: node.x, y: node.y, signature: '' })
        }
        for (const id of this.visuals.keys()) if (!seen.has(id)) this.visuals.delete(id)
        const placedLabels: Rect[] = []
        for (const draw of drawLabels) draw(placedLabels)
        this.renderOverlay(root, scale, overlay)
        this.svg.appendChild(root)
        this.stats.defsRebuilt = true
    }

    /**
     * 增量路径：图层与 defs 常驻，按 id + 签名 diff 复用 DOM，
     * 只重建发生变化的节点 / 关联连线 / 组合外框，动画相位与选中态不丢。
     */
    private renderIncremental(offset: Point, scale: number, overlay: RenderOverlay | undefined, options: RenderOptions, ctx: RenderContext) {
        const layers = this.ensureLayers()
        layers.root.setAttribute('transform', `translate(${offset.x} ${offset.y}) scale(${scale})`)

        // defs 仅在主题 / 图标 symbol / 节点定义变化时重建
        const grid = this.grid
        const defSignature = `${ctx.theme}|${grid.enabled}:${grid.size}:${grid.color}|${icons.getSymbols().length}|${renderers.active.name}|` +
          this.definition
        if (defSignature !== this.defsSignature) {
            this.buildDefsInto(layers.defs, ctx.graphNodes)
            this.defsSignature = defSignature
            this.stats.defsRebuilt = true
        }

        // 组合外框层
        const groupEls: SVGGElement[] = []
        const seenGroups = new Set<string>()
        let groupsDirty = false
        for (const group of ctx.visibleGroups) {
            const bounds = group.bounds!
            // scale 进入签名：右上角快捷按钮用反向缩放保持屏幕尺寸，缩放时必须重绘
            const signature = `${ctx.theme}|${scale}|${JSON.stringify(group)}|${JSON.stringify(bounds)}`
            const cached = this.groupVisuals.get(group.id)
            if (cached && cached.signature === signature) {
                groupEls.push(cached.el)
            } else {
                const holder = svgElement('g') as SVGGElement
                renderers.group(holder, group, bounds, scale)
                const el = (holder.firstChild as SVGGElement) ?? holder
                ;(el as any).__gdKey = group.id
                this.groupVisuals.set(group.id, { el, signature })
                cached?.el.remove()

                groupEls.push(el)
                groupsDirty = true
            }
            seenGroups.add(group.id)
        }
        for (const [id, cached] of this.groupVisuals) {
            if (!seenGroups.has(id)) { cached.el.remove(); this.groupVisuals.delete(id); groupsDirty = true }
        }
        this.syncLayer(layers.groups, groupEls, groupsDirty)

        // 连线层（标签绘制函数缓存，稍后在标签层统一执行）
        const linkEls: SVGGElement[] = []
        const painters: LabelPainter[] = []
        const seenLinks = new Set<string>()
        let linksDirty = false
        for (const link of ctx.drawnLinks) {
            const from = ctx.nodes.get(link.from), to = ctx.nodes.get(link.to)
            if (!from || !to) continue
            const signature = JSON.stringify({
                link, from: from.x, fromY: from.y, fromW: from.width, fromH: from.height, fromShape: from.shape, ports: [from.ports, to.ports, from.angle, to.angle],
                to: to.x, toY: to.y, toW: to.width, toH: to.height, toShape: to.shape,
                selected: this.vm.selectedLinks.has(link.id), theme: ctx.theme,
                crossings: ctx.crossings.get(link.id), route: link.route ?? routers.default,
                obstacles: ['avoid', 'smart'].includes(link.route ?? routers.default) ? this.obstacleVersion : ctx.obstacles.length
            })
            const cached = this.linkVisuals.get(link.id)
            let visual: LinkVisual
            if (cached && cached.signature === signature) {
                visual = cached
                this.stats.reusedLinks++
            } else {
                const group = svgElement('g') as SVGGElement
                ;(group as any).__gdKey = link.id
                const painter = renderers.link(group, link, from, to,
                    ctx.centers.get(link.from)!, ctx.centers.get(link.to)!, this.epoch,
                    this.vm.selectedLinks.has(link.id), ctx.obstacles, ctx.crossings.get(link.id))
                visual = { group, signature, painter: painter || undefined }
                this.linkVisuals.set(link.id, visual)

                if (cached) cached.group.remove()
                this.stats.createdLinks++
                linksDirty = true
            }
            linkEls.push(visual.group)
            if (visual.painter) painters.push(visual.painter)
            seenLinks.add(link.id)
        }
        for (const [id, cached] of this.linkVisuals) {
            if (!seenLinks.has(id)) { cached.group.remove(); this.linkVisuals.delete(id); linksDirty = true }
        }
        this.syncLayer(layers.links, linkEls, linksDirty)

        // 节点层
        const nodeEls: SVGGElement[] = []
        const seen = new Set<string>()
        let nodesDirty = false
        for (const node of ctx.drawnNodes) {
            const isSelected = this.vm.selectedNodes.has(node.id)
            const enterName = ctx.entering?.get(node.id)
            const exitName = ctx.exiting?.get(node.id)
            const signature = JSON.stringify({
                node, selected: isSelected, theme: ctx.theme, renderer: renderers.active.name,
                enter: enterName ?? '', exit: exitName ?? ''
            })
            const prev = this.visuals.get(node.id)
            let group: SVGGElement
            const cached = prev
            if (cached && cached.signature === signature) {
                group = cached.group
                this.stats.reusedNodes++
            } else {
                const holder = svgElement('g') as SVGGElement
                group = renderers.node(holder, node, isSelected, this.epoch, { onAction: ctx.onAction })
                ;(group as any).__gdKey = node.id
                if (cached) cached.group.remove()
                if (enterName) this.applyOneShot(group, enterName, node.animationSpeed)
                if (exitName) this.applyOneShot(group, exitName, node.animationSpeed)

                this.stats.createdNodes++
                nodesDirty = true
            }
            this.markCollapsedNode(group, node.id, ctx.collapsedIds, node.width ?? DEFAULT_W, scale)
            this.visuals.set(node.id, { group, x: node.x, y: node.y, signature })
            nodeEls.push(group)
            seen.add(node.id)
        }
        for (const [id, cached] of this.visuals) {
            if (!seen.has(id)) { cached.group.remove(); this.visuals.delete(id); nodesDirty = true }
        }
        this.syncLayer(layers.nodes, nodeEls, nodesDirty)

        // 标签层：每帧重新放置（位置依赖节点障碍与其他标签），但 DOM 元素随层清空重建
        const placedLabels: Rect[] = []
        layers.labels.replaceChildren()
        for (const painter of painters) painter(placedLabels, layers.labels)

        // 覆盖层：框选 / 预览线 / 对齐参考线 / 焦点环
        layers.overlay.replaceChildren()
        this.renderOverlay(layers.overlay, scale, overlay)
    }

    /** 保持图层子元素顺序与集合一致；仅在顺序变化时调用 replaceChildren。 */
    private syncLayer(layer: Layer, elements: SVGGElement[], dirty: boolean) {
        const ids = elements.map((el, i) => `${i}:${(el as any).__gdKey ?? (el.dataset as any)?.nodeId ?? ''}`).join(',')
        const orderKey = `${elements.length}|${ids}`
        if (dirty || this.orderKeys.get(layer) !== orderKey) {
            layer.replaceChildren(...elements)
            this.orderKeys.set(layer, orderKey)
        }
    }

    private ensureLayers() {
        if (this.layers) return this.layers
        const defs = svgElement('defs') as SVGDefsElement
        const root = svgElement('g') as SVGGElement
        const groups = svgElement('g') as SVGGElement
        const links = svgElement('g') as SVGGElement
        const nodes = svgElement('g') as SVGGElement
        const labels = svgElement('g') as SVGGElement
        const overlay = svgElement('g') as SVGGElement
        root.appendChild(groups); root.appendChild(links); root.appendChild(nodes)
        root.appendChild(labels); root.appendChild(overlay)
        ;(this.svg as any).replaceChildren(defs, root)
        this.defs = defs
        this.layers = { defs, root, groups, links, nodes, labels, overlay }
        return this.layers
    }

    /** 播放一次性动画：挂类并在结束后移除，避免影响后续重绘。 */
    private applyOneShot(group: SVGGElement, name: string, speed?: number) {
        const def = animations.get(name)
        if (!def) return
        const inner = svgElement('g') as SVGGElement
        while (group.firstChild) inner.appendChild(group.firstChild)
        group.appendChild(inner)
        applyAnimation(inner, animationClassName(def.name), def.duration, speed, 0)
        ;(inner as SVGElement).style.animationDelay = '0s'
    }

    private buildDefsInto(defs: SVGDefsElement, nodes: RenderContext['graphNodes']) {
        ;(defs as any).replaceChildren?.()
        if (typeof (defs as any).replaceChildren !== 'function') defs.innerHTML = ''
        const theme = getTheme()

        const style = svgElement('style')
        style.textContent = `${animations.getStyleSheet()}\n${themes.cssText()}`
        defs.appendChild(style)

        const marker = svgElement('marker', {
            id: 'go-diagram-arrow', viewBox: '0 0 10 10', refX: '9', refY: '5',
            markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse'
        })
        marker.appendChild(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: theme.link.arrowFill }))
        defs.appendChild(marker)

        // 网格 pattern 常驻 defs：导出 SVG 的 data-export-grid 图层通过 url(#go-diagram-grid) 引用，
        // 其尺寸 / 颜色与画布 CSS 网格取自同一份解析配置，保证两者一致。
        const grid = this.grid
        const pattern = svgElement('pattern', {
            id: 'go-diagram-grid', width: String(grid.size), height: String(grid.size),
            patternUnits: 'userSpaceOnUse'
        })
        pattern.appendChild(svgElement('path', {
            d: `M ${grid.size} 0 L 0 0 0 ${grid.size}`,
            fill: 'none', stroke: grid.color, 'stroke-width': '1'
        }))
        defs.appendChild(pattern)
        renderIconDefs(defs, icons)
        for (const node of nodes) renderers.nodeDefs(defs, node)
    }

    private buildDefs(nodes: RenderContext['graphNodes']): SVGDefsElement {
        const defs = svgElement('defs') as SVGDefsElement
        this.buildDefsInto(defs, nodes)
        return defs
    }

    private renderOverlay(root: SVGGElement, scale: number, overlay?: RenderOverlay) {
        if (!overlay) return
        const theme = getTheme()
        if (overlay.marquee) {
            const { start, current } = overlay.marquee
            root.appendChild(svgElement('rect', {
                x: String(Math.min(start.x, current.x)), y: String(Math.min(start.y, current.y)),
                width: String(Math.abs(current.x - start.x)), height: String(Math.abs(current.y - start.y)),
                fill: theme.overlay.marqueeFill, stroke: theme.overlay.marqueeStroke,
                'stroke-width': '1', 'stroke-dasharray': '4 3', 'pointer-events': 'none'
            }))
        }
        if (overlay.previewLink) {
            const { from, to } = overlay.previewLink
            root.appendChild(svgElement('line', {
                x1: String(from.x), y1: String(from.y), x2: String(to.x), y2: String(to.y),
                stroke: theme.overlay.previewStroke, 'stroke-width': '2', 'stroke-dasharray': '6 4',
                'marker-end': 'url(#go-diagram-arrow)', 'pointer-events': 'none'
            }))
            root.appendChild(svgElement('circle', {
                cx: String(to.x), cy: String(to.y), r: '4',
                fill: theme.overlay.previewStroke, 'pointer-events': 'none'
            }))
        }
        for (const guide of overlay.guides ?? []) {
            if (guide.distance !== undefined && guide.mid !== undefined) {
                const horizontal = guide.axis === 'x'
                const end = guide.value + guide.distance
                const center = (guide.value + end) / 2
                const mid = guide.mid
                root.appendChild(svgElement('line', {
                    x1: String(horizontal ? guide.value : mid), y1: String(horizontal ? mid : guide.value),
                    x2: String(horizontal ? end : mid), y2: String(horizontal ? mid : end),
                    stroke: theme.overlay.guideStroke, 'stroke-width': String(1 / scale), 'pointer-events': 'none'
                }))
                const label = svgElement('text', {
                    x: String(horizontal ? center : mid + 5 / scale),
                    y: String(horizontal ? mid - 5 / scale : center),
                    'text-anchor': horizontal ? 'middle' : 'start', 'font-size': String(12 / scale),
                    fill: theme.overlay.guideStroke, 'pointer-events': 'none', 'data-spacing': guide.axis
                })
                label.textContent = String(Number(guide.distance.toFixed(2)))
                root.appendChild(label)
                continue
            }
            const line = guide.axis === 'x'
              ? { x1: String(guide.value), y1: '-100000', x2: String(guide.value), y2: '100000' }
              : { x1: '-100000', y1: String(guide.value), x2: '100000', y2: String(guide.value) }
            root.appendChild(svgElement('line', {
                ...line, stroke: theme.overlay.guideStroke, 'stroke-width': '1',
                'stroke-dasharray': '5 4', 'pointer-events': 'none', 'data-guide': guide.axis
            }))
        }
        if (overlay.focusNode) {
            const visual = this.visuals.get(overlay.focusNode)
            if (visual) {
                const transform = visual.group.getAttribute('transform') ?? ''
                const match = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(transform)
                if (match) {
                    const node = this.vm.getNode(overlay.focusNode)
                    if (node) {
                        root.appendChild(svgElement('rect', {
                            x: String(Number(match[1]) - 8), y: String(Number(match[2]) - 8),
                            width: String((node.width ?? DEFAULT_W) + 16), height: String((node.height ?? DEFAULT_H) + 16),
                            rx: '8', fill: 'none', stroke: theme.overlay.focusStroke,
                            'stroke-width': '2', 'stroke-dasharray': '3 3', 'pointer-events': 'none',
                            'data-focus-ring': overlay.focusNode
                        }))
                    }
                }
            }
        }
    }
}

type RenderContext = {
  theme: string
  graphNodes: Array<import('../model/types').NodeData>
  drawnNodes: Array<import('../model/types').NodeData>
  drawnLinks: Array<import('../model/types').LinkData>
  nodes: Map<string, import('../model/types').NodeData>
  centers: Map<string, Point>
  obstacles: Rect[]
  crossings: Map<string, Point[][]>
  visibleGroups: Array<import('../model/types').GroupData>
  /** 已折叠组合 id：其合成节点可双击展开、拖动时平移整组 */
  collapsedIds: Set<string>
  entering?: Map<string, string>
  exiting?: Map<string, string>
  onAction?: (event: ContentActionEvent) => void
}

export { NS }

