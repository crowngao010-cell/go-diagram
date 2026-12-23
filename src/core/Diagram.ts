import { releaseAll } from '../runtime/release'
import type { ContainerLayout } from '../model/container'
import { resolveConnection } from '../model/connections'
import { linkRoute } from '../view/linkRenderer'
import { nodeCenter } from '../view/geometry'
import { simplifyPath } from '../route/smart'
import { planEdit, EditCommand, EditResult, SizeMode, Distribution } from '../editing/commands'
import { bounds } from '../view/scene'
import { ComponentLayer, NodeComponent } from '../view/components'
import { createProjection } from '../runtime/views'
import { DiagramContext, DiagramPlugin, RenderScheduler } from '../runtime/context'
import type { DiagramOptions } from '../runtime/api'
import { GraphStore, GraphPatch } from '../runtime/store'
import { Permissions } from '../model/base'
import { batch, watch } from '../reactivity/index'
import { bindEditing, Shortcuts } from './editing'
import { DiagramViewModel, Clipboard } from './DiagramViewModel'
import { ContextMenu, ContextMenuItem, ContextMenuProvider } from './contextMenu'
import { DiagramRenderer, RenderOverlay, GuideLine } from '../view/DiagramRenderer'
import { bindInteractions, InteractionHost } from './interactions'
import { ContentActionEvent } from '../view/contentRenderer'
import { animations } from '../animation/Animation'
import { Bounds, DiagramData, GroupData, LinkData, NodeData, Point } from '../model/types'
import { Layout, LayoutOptions, layouts } from '../layout/Layout'
import { themes } from '../theme/Theme'
import { routers } from '../route/Route'
import { renderers, Tool } from '../view/registry'
import { GridConfig, ResolvedGrid, resolveGrid } from '../view/grid'
import { alignNodes, AlignmentConfig, DEFAULT_ALIGNMENT, AlignMode, distributeNodes, NodeBox } from './alignment'
import {
  ExportOptions, exportPNG, exportPDF, exportSVG, download as downloadBlob
} from './exporter'
import {
  DEFAULT_STORAGE_KEY, DiagramPayload, DiagramSnapshot, ViewState,
  createSnapshot, parseDiagramPayload, parseSnapshot
} from './persistence'
import { assertValidDiagram } from './schema'

/** 远程加载选项：布局、视图与 fit 行为。 */
export type LoadOptions = {
  /** 布局名或 Layout 实例；缺省取 JSON 中的 layout / view.layout */
  layout?: Layout | string
  layoutOptions?: LayoutOptions
  /** 是否应用 JSON 中的 scale/offset，默认 true */
  applyView?: boolean
  /** 加载后自动适应画布，默认 true */
  fit?: boolean
  signal?: AbortSignal
}

type Unsubscribe = () => void

/** 视图缩放范围：下限放宽到 0.05，便于 fit 大图与同心圆多环布局。 */
const MIN_SCALE = 0.05
const MAX_SCALE = 3

export class Diagram<N = unknown, L = unknown> {
    readonly context = new DiagramContext()
    readonly on = this.context.on.bind(this.context)
    readonly once = this.context.once.bind(this.context)
    readonly commands = {
        check: (command: EditCommand) => this.edit(command, false),
        run: (command: EditCommand) => this.edit(command, true),
        register: this.context.register.bind(this.context),
        execute: (name: string) => this.transaction(name, () => this.context.execute(name))
    }
    readonly store: GraphStore<N,L>
    private components = new Map<string, NodeComponent<N>>()
    private mounted = false
    private source = 'local'
    private lifetime: Unsubscribe[] = []
    private scheduler = new RenderScheduler(() => this.render())
    private gridOptions?: GridConfig | boolean

    get layers() { return this.store.layers }
    get isMounted() { return this.mounted }
    get nodes() {
        return {
            get: (id: string) => this.store.getNode(id),
            has: (id: string) => !!this.store.getNode(id),
            all: () => this.store.nodes.slice(),
            count: () => this.store.nodes.length,
            find: (predicate: (node: NodeData<N>) => boolean) => this.store.nodes.find(predicate),
            add: (value: NodeData<N>) => this.addNode(value),
            update: (id: string, changes: Partial<NodeData<N>>) => this.updateNode(id, changes),
            remove: (id: string) => this.removeNode(id),
            neighbors: (id: string) => {
                const ids = new Set(this.links.connected(id).map(l => l.from === id ? l.to : l.from))
                return this.store.nodes.filter(n => ids.has(n.id))
            }
        }
    }
    get links() {
        return {
            get: (id: string) => this.store.getLink(id),
            all: () => this.store.links.slice(),
            add: (value: LinkData<L>) => this.addLink(value),
            update: (id: string, changes: Partial<LinkData<L>>) => this.updateLink(id, changes),
            remove: (id: string) => this.removeLink(id),
            incoming: (id: string) => this.store.links.filter(l => l.to === id),
            outgoing: (id: string) => this.store.links.filter(l => l.from === id),
            connected: (id: string) => this.store.links.filter(l => l.from === id || l.to === id)
        }
    }
    node(id: string) { return this.store.node(id) }
    link(id: string) { return this.store.link(id) }
    group<G = unknown>(id: string) { return this.store.group<G>(id) }

    /** 乐观并发控制。只比较本次提交涉及的业务字段。 */
    commitFields(id: string, fields: Partial<N>, baseVersion: number, source = 'external') {
        if (this.vm.inTransaction) throw Error('Commit external fields outside a transaction')
        if (!this.vm.getNode(id)) throw Error('Unknown node: ' + id)
        if (!Number.isSafeInteger(baseVersion) || baseVersion < 0 || baseVersion > this.store.revision.value) {
            throw RangeError('Invalid base version')
        }
        const conflicts = Object.keys(fields).filter(key =>
            this.store.fieldVersion('node', id, key) > baseVersion)
        if (conflicts.length) this.context.emit('fields:conflict', { id, source, conflicts })
        else if (this.vm.allowed('editable', id)) {
            this.updateFields('node', id, fields, { source, history: false })
            return { ok: true, conflicts }
        }
        return { ok: false, conflicts }
    }

    /** 排除来自当前宿主的回声，返回取消订阅函数。 */
    observeChanges(source: string, listener: (event: import('../runtime/changes').ChangeSet) => void) {
        return this.on('changeset:committed', event => {
            if (event.source !== source) listener(event)
        })
    }

    updateFields<K extends 'node' | 'link' | 'group'>(
        kind: K, id: string,
        fields: Partial<K extends 'node' ? N : K extends 'link' ? L : Record<string, unknown>>,
        options: { source?: string; history?: boolean } = {}
    ) {
        const previous = this.source
        this.source = options.source ?? previous
        try {
            const update = () => {
                const item = kind === 'node' ? this.vm.getNode(id)
                    : kind === 'link' ? this.vm.getLink(id) : this.vm.getGroup(id)
                if (!item) throw new Error('Unknown ' + kind + ': ' + id)
                const data = { ...(item.data ?? {}), ...fields }
                if (kind === 'node') this.vm.updateNode(id, { data })
                else if (kind === 'link') this.vm.updateLink(id, { data })
                else this.vm.updateGroup(id, { data })
            }
            if (this.vm.inTransaction) update()
            else this.transaction('fields', update, options.history !== false)
        } finally {
            this.source = previous
        }
    }

    watch<T>(read: () => T, cb: (value: T, old: T) => void) {
        const stop = watch(read, cb)
        this.lifetime.push(stop)
        return stop
    }
    setPermissions(value: Permissions) {
        Object.assign(this.vm.permissions, value)
        if (this.mounted && this.components.size) this.invalidate()
    }
    setReadOnly(readOnly: boolean) { this.setPermissions({ readOnly }) }
    lockNode(id: string) { this.updateNode(id, { locked: true }) }
    unlockNode(id: string) { this.updateNode(id, { locked: false }) }
    hideNode(id: string) { this.updateNode(id, { hidden: true }) }
    showNode(id: string) { this.updateNode(id, { hidden: false }) }
    use(plugin: DiagramPlugin) {
        if (this.destroyed) throw Error('Diagram destroyed')
        this.context.install(this, plugin)
        return this
    }
    unuse(name: string) { this.context.uninstall(name) }
    invalidate() {
        this.renderer?.invalidateScene()
        this.scheduler.schedule()
    }

    setOverscan(pixels: number) {
        if (!Number.isFinite(pixels) || pixels < 0) throw RangeError('Invalid overscan')
        this.context.overscan = pixels
        if (this.mounted) this.render()
    }

    setSpatialIndex(enabled: boolean) {
        this.context.spatialIndex = enabled
        if (this.mounted) {
            this.renderer.invalidateScene()
            this.render()
        }
    }
    invalidateNode(id: string) { if (this.vm.getNode(id)) this.invalidate() }
    invalidateLink(id: string) { if (this.vm.getLink(id)) this.invalidate() }
    flush() { this.scheduler.flush() }
    nextRender() { return this.scheduler.next() }
    beginTransaction(name: string) { return this.vm.beginAtomic(name) }
    transaction<T>(name: string, fn: () => T, record = true): T {
        const tx = this.vm.beginAtomic(name, record)
        try {
            const value = fn()
            if (value instanceof Promise) throw new Error('Use synchronous transactions')
            tx.commit()
            return value
        } catch (error) {
            tx.rollback()
            throw error
        }
    }
    batch<T>(fn: () => T, options: { history?: boolean; source?: string } = {}) {
        const previous = this.source
        this.source = options.source ?? previous
        try { return batch(() => this.transaction('batch', fn, options.history !== false)) }
        finally { this.source = previous }
    }
    applyPatch(patch: GraphPatch<N,L>, options: { source?: string; history?: boolean } = {}) {
        const old = this.source
        this.source = options.source ?? 'external'
        try { this.transaction('patch', () => this.store.applyPatch(patch), options.history !== false) }
        finally { this.source = old }
    }

    readonly shortcuts = new Shortcuts()

    setConnectionValidator(validate?: DiagramViewModel['validator']) {
        this.vm.validator = validate
    }

    updateLink(id: string, changes: Partial<LinkData>) {
        this.vm.updateLink(id, changes)
    }

    updateSelection(changes: Partial<Omit<NodeData, 'id'>>) {
        this.vm.updateNodes(new Map(this.selection.nodes.map(id => [id, changes])))
    }

    private svg!: SVGSVGElement
    private host!: HTMLElement
    private vm: DiagramViewModel
    private renderer!: DiagramRenderer
    private clampScale(value: number) {
        const { minZoom = MIN_SCALE, maxZoom = MAX_SCALE } = this.options?.viewport ?? {}
        if (!Number.isFinite(value) || !(minZoom >= MIN_SCALE && minZoom <= maxZoom && maxZoom <= MAX_SCALE)) {
            throw new RangeError('Invalid zoom range')
        }
        return Math.min(maxZoom, Math.max(minZoom, value))
    }

    private scale = 1
    private offset: Point = { x: 0, y: 0 }
    private disposers: Unsubscribe[] = []
    private destroyed = false
    private clipboard: Clipboard | null = null
    private menuProviders: ContextMenuProvider[] = []
    private menu!: ContextMenu
    private linkSeq = 0
    /** 最近一次应用的布局名，写入快照便于恢复现场 */
    private currentLayout?: string
    /** 布局过渡时长（毫秒），0 关闭 */
    private transitionMs = 450
    /** 下一次 render 是否允许位置过渡：仅布局调用授予一次，拖拽/API 改坐标一律不过渡 */
    private transitionBudget = 0
    /** 拖拽手势进行中，强制关闭过渡以保证节点即时跟手 */
    private gestureActive = false
    /** 正在播放入场 / 出场动画的节点 */
    private entering = new Map<string, string>()
    private exiting = new Map<string, string>()
    /** 内容项交互监听 */
    private actionListeners = new Set<(event: ContentActionEvent) => void>()
    /** 对齐参考线（拖拽时由交互层写入，渲染时合并进 overlay） */
    private guides: GuideLine[] = []
    /** 键盘焦点节点 id（焦点环） */
    private focusNode?: string
    /** 视口裁剪开关 */
    private culling = true
    /** 视图（缩放 / 平移 / 窗口尺寸）变化监听，供 overview 等外部视图同步 */
    private viewListeners = new Set<(view: ViewState & { width: number; height: number }) => void>()
    private lastViewKey = ''
    /** 网格吸附 / 参考线配置 */
    private alignmentConfig: AlignmentConfig = { ...DEFAULT_ALIGNMENT }

    constructor(container?: string | HTMLElement, data?: DiagramData<N,L>, private options?: DiagramOptions<N,L>) {
        this.context.spatialIndex = options?.viewport?.spatialIndex ?? true
        this.setOverscan(options?.viewport?.overscan ?? 240)
        for (const component of options?.components ?? []) {
            if (component.minZoom !== undefined && (!Number.isFinite(component.minZoom) || component.minZoom < 0)) {
                throw RangeError('Invalid component minZoom')
            }
            if (!component.name || this.components.has(component.name)) {
                throw Error('Invalid or duplicate component: ' + component.name)
            }
            this.components.set(component.name, component)
        }
        this.vm = new DiagramViewModel(data)
        this.store = new GraphStore<N,L>(this.vm, (operations, version) => {
            this.context.emit('changeset:committed', { operations, version, source: this.source })
        })
        if (options?.views?.length) this.context.project = createProjection(this.store.fields, options.views)
        this.setPermissions(options?.permissions ?? {})
        this.vm.setHistoryLimit(options?.history?.enabled === false ? 0 : options?.history?.limit ?? Infinity)
        this.gridOptions = options?.grid
        if (options?.theme) this.setTheme(options.theme)
        this.scale = this.clampScale(options?.viewport?.zoom ?? 1)
        const emit = this.context.emit.bind(this.context)
        this.vm.on('changed', data => emit('data:changed', { data, version: this.store.revision.value, source: this.source }))
        this.vm.on('selectionChanged', value => emit('selection:changed', value))
        this.vm.on('nodeCreated', value => emit('node:created', value))
        this.vm.on('nodeMoved', value => emit('node:moved', value))
        this.vm.on('nodeUpdated', value => emit('node:updated', value))
        this.vm.on('nodeDeleted', value => emit('node:deleted', value))
        this.vm.on('linkCreated', value => emit('link:created', value))
        this.vm.on('linkUpdated', value => emit('link:updated', value))
        this.vm.on('linkDeleted', value => emit('link:deleted', value))
        this.vm.on('node:beforeDelete', value => emit('node:beforeDelete', value))
        this.vm.on('transaction:commit', value => emit('transaction:commit', value))
        this.vm.on('transaction:rollback', value => emit('transaction:rollback', value))
        if (container) this.mount(container)
    }

    mount(container: string | HTMLElement) {
        if (this.destroyed) throw new Error('Diagram destroyed')
        if (this.mounted) this.unmount()
        const host = typeof container === 'string' ? document.querySelector<HTMLElement>(container) : container
        if (!host) throw new Error('Diagram container was not found')
        try {
            return this.attach(host)
        } catch (error) {
            if (this.mounted) this.unmount()
            else {
                this.context.componentLayer?.destroy()
                this.context.componentLayer = undefined
                this.svg?.remove()
            }
            throw error
        }
    }

    private attach(host: HTMLElement) {
        this.host = host
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
        host.innerHTML = ''
        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        this.svg.setAttribute('width', '100%')
        this.svg.setAttribute('height', '100%')
        this.svg.style.background = '#f8fafc'
        this.svg.style.cursor = 'grab'
        host.appendChild(this.svg)
        if (this.components.size) {
            this.context.componentLayer = new ComponentLayer(host, this.components, node => ({
                id: node.id,
                data: node.data,
                selected: this.vm.isSelected(node.id),
                editable: this.vm.allowed('editable', node.id),
                theme: this.currentTheme,
                update: fields => {
                    if (this.mounted && this.vm.getNode(node.id)?.component === node.component) {
                        this.updateFields('node', node.id, fields as Partial<N>, { source: 'component' })
                    }
                }
            }), sizes => {
                const changes = new Map<string, Partial<NodeData>>()
                for (const [id, size] of sizes) {
                    const node = this.vm.getNode(id)
                    if (!node || !this.vm.allowed('resizable', id) || !this.vm.allowed('editable', id)) continue
                    if (node.height !== size.height || (size.width !== undefined && node.width !== size.width)) {
                        changes.set(id, size)
                    }
                }
                if (!changes.size) return
                const previous = this.source
                this.source = 'measure'
                try { this.transaction('measure', () => this.vm.updateNodes(changes), false) }
                finally { this.source = previous }
            })
        }
        this.renderer = new DiagramRenderer(this.svg, this.vm, this.context)
        this.mounted = true
        if (this.gridOptions !== undefined) this.renderer.setGrid(this.gridOptions)
        this.svg.addEventListener('click', event => {
            const id = (event.target as Element)?.closest?.('[data-node-id]')?.getAttribute('data-node-id')
            const node = id && this.vm.getNode(id)
            if (node) this.context.emit('node:click', node)
        })
        this.menu = new ContextMenu(host, () => this.defaultMenuItems(), this.menuProviders)

        this.disposers.push(this.vm.on('changed', () => {
            this.renderer.cancelTransitions()
            if (this.options && !this.gestureActive && !this.transitionBudget) this.scheduler.schedule()
            else this.render()
        }))
        this.disposers.push(this.vm.on('selectionChanged', () => this.render()))
        this.disposers.push(bindEditing(this, this.svg, () => this.renderer.interruptLayout()))
        this.disposers.push(bindInteractions(this.createHost()))
        this.render()
        if (this.options?.viewport?.autoFit) this.fit()
        this.context.emit('mounted', this)
        this.context.emit('ready', this)
        return this
    }

    private createHost(): InteractionHost {
        return {
            svg: this.svg,
            tools: this.context.tools,
            allowed: action => this.vm.allowed(action),
            getScale: () => this.scale,
            setScale: value => { this.scale = value },
            getOffset: () => this.offset,
            setOffset: point => { this.offset = point },
            point: event => this.point(event),
            render: overlay => this.render(overlay),
            undo: () => this.undo(),
            redo: () => this.redo(),
            selectNode: (id, additive) => this.vm.selectNode(id, additive),
            selectLink: (id, additive) => this.vm.selectLink(id, additive),
            selectNodes: (ids, additive) => this.vm.select(ids, additive),
            clearSelection: () => this.vm.clearSelection(),
            selectAll: () => this.vm.selectAll(),
            selectedNodeIds: () => [...this.vm.selectedNodes],
            getNodeBox: id => {
                const node = this.vm.getNode(id)
                return node ? {
                    x: node.x, y: node.y,
                    width: node.width ?? 140, height: node.height ?? 60
                } : undefined
            },
            allNodeBoxes: () => this.vm.data.nodes.map(node => ({
                id: node.id, x: node.x, y: node.y,
                width: node.width ?? 140, height: node.height ?? 60
            })),
            snapBoxes: () => this.vm.getVisibleGraph().nodes.map(node => ({ id: node.id, ...bounds(node) })),
            indexed: () => this.context.spatialIndex,
            canTranslate: delta => this.vm.canTranslateSelection(delta),
            canMove: id => this.vm.allowed('movable', id),
            cancelTransaction: () => { this.gestureActive = false; this.vm.cancelGesture() },
            beginTransaction: () => { this.gestureActive = true; this.vm.beginGesture() },
            endTransaction: () => { this.gestureActive = false; this.vm.finishGesture() },
            translateNodes: delta => this.vm.translateNodes(delta),
            translateGroup: (id, delta) => this.vm.translateGroup(id, delta),
            removeSelected: () => this.vm.removeSelected(),
            copySelected: () => { this.clipboard = this.vm.copySelection() },
            cutSelected: () => { this.clipboard = this.vm.cutSelection() },
            paste: () => this.vm.paste(this.clipboard),
            canLink: (from, to) => this.autoPorts
                ? !!this.resolveLink({ id: '', from, to })
                : this.vm.canConnect({ id: '', from, to }),
            addLink: (from, to) => this.addLink({ id: `go-link-${++this.linkSeq}`, from, to, arrow: 'end' }),
            nodeAt: (clientX, clientY) => {
                const element = document.elementFromPoint(clientX, clientY) as Element | null
                return element?.closest('[data-node-id]')?.getAttribute('data-node-id') ?? null
            },
            showContextMenu: (event, target) => this.menu.show(event, target, this.vm.selection),
            alignment: () => this.alignmentConfig,
            showGuides: guides => { this.guides = guides; this.render() },
            zoomAt: (scale, clientX, clientY) => this.zoomAt(scale, clientX, clientY),
            toggleGroup: id => this.toggleGroup(id),
            moveSelectionBy: delta => this.moveSelectionBy(delta),
            focusSelection: () => this.focusSelection()
        }
    }

    private defaultMenuItems(): ContextMenuItem[] {
        const hasSelection = this.vm.selectedNodes.size > 0 || this.vm.selectedLinks.size > 0
        return [
            { label: '删除', shortcut: 'Delete', disabled: !hasSelection, action: () => this.vm.removeSelected() },
            { label: '复制', shortcut: 'Ctrl+C', disabled: !hasSelection, action: () => { this.clipboard = this.vm.copySelection() } },
            { label: '剪切', shortcut: 'Ctrl+X', disabled: !hasSelection, action: () => { this.clipboard = this.vm.cutSelection() } },
            { label: '粘贴', shortcut: 'Ctrl+V', disabled: !this.clipboard, action: () => this.vm.paste(this.clipboard) },
            { separator: true },
            {
              label: `组合选中节点 (${this.vm.selectedNodes.size})`,
              disabled: this.vm.selectedNodes.size < 2,
              action: () => this.groupSelected()
            },
            {
              label: '解散所在组合',
              disabled: !this.groupOfSelection(),
              action: () => { const id = this.groupOfSelection(); if (id) this.ungroup(id) }
            },
            { separator: true },
            { label: '全选', shortcut: 'Ctrl+A', action: () => this.vm.selectAll() },
            { label: '撤销', shortcut: 'Ctrl+Z', disabled: !this.vm.historySize, action: () => this.undo() },
            { label: '重做', shortcut: 'Ctrl+Y', disabled: !this.vm.futureSize, action: () => this.redo() }
        ]
    }

    /** 注册右键菜单扩展项，返回取消注册函数。 */
    registerContextMenu(provider: ContextMenuProvider): Unsubscribe {
        this.menuProviders.push(provider)
        return () => {
            const index = this.menuProviders.indexOf(provider)
            if (index >= 0) this.menuProviders.splice(index, 1)
        }
    }

    private point(event: { clientX: number; clientY: number }): Point {
        const box = this.svg.getBoundingClientRect()
        return {
            x: (event.clientX - box.left - this.offset.x) / this.scale,
            y: (event.clientY - box.top - this.offset.y) / this.scale
        }
    }

    /** 解绑全部事件监听并移除 DOM，页面存在多个实例或组件卸载时必须调用。 */
    destroy() {
        if (this.destroyed) return
        this.destroyed = true
        releaseAll([
            () => this.unmount(),
            ...this.lifetime.splice(0),
            () => this.context.emit('destroyed', this),
            () => this.context.destroy(),
            () => this.vm.clearListeners(),
            () => this.viewListeners.clear(),
            () => this.actionListeners.clear()
        ])
    }

    private animationTimers = new Set<number>()

    private afterAnimation(fn: () => void, duration: number) {
        let fired = false
        let timer: number | undefined
        timer = window.setTimeout(() => {
            fired = true
            if (timer !== undefined) this.animationTimers.delete(timer)
            fn()
        }, duration)
        if (!fired) this.animationTimers.add(timer)
    }

    unmount() {
        for (const timer of this.animationTimers) window.clearTimeout(timer)
        this.animationTimers.clear()
        this.entering.clear()
        this.exiting.clear()
        if (!this.mounted) return
        this.mounted = false
        if (this.gestureActive) {
            this.gestureActive = false
            this.vm.cancelGesture()
            this.guides = []
        }
        const layer = this.context.componentLayer
        this.context.componentLayer = undefined
        releaseAll([
            () => this.scheduler.cancel(),
            () => this.renderer.cancelTransitions(),
            ...this.disposers.splice(0),
            () => layer?.destroy(),
            () => this.menu?.destroy(),
            () => this.svg.remove(),
            () => this.context.emit('unmounted', this)
        ])
    }

    private render(overlay?: RenderOverlay, preserveTransition = false) {
        if (!this.mounted || this.destroyed) return
        this.context.emit('render:before', undefined)
        if (overlay) this.menu.hide()
        // 位置过渡是一次性额度：只有 layout() 授予；拖拽手势与出入场动画一律关闭，
        // 否则每帧 mousemove 都会叠加一个 450ms 动画，节点看起来滞后/跑偏。
        const allowTransition = this.transitionBudget > 0 && !this.gestureActive && !preserveTransition
        this.transitionBudget = 0
        // 对齐参考线 / 焦点环与框选、预览线合并进同一覆盖层
        const merged = (this.guides.length || this.focusNode)
            ? { ...(overlay ?? {}), ...(this.guides.length ? { guides: this.guides } : {}), ...(this.focusNode ? { focusNode: this.focusNode } : {}) }
            : overlay
        this.renderer.render(this.offset, this.scale, merged, {
            transitionMs: allowTransition ? this.transitionMs : 0,
            entering: this.entering,
            exiting: this.exiting,
            onAction: event => this.actionListeners.forEach(listener => listener(event)),
            cull: this.culling
        })
        this.notifyViewChange()
        this.context.emit('render:after', undefined)
    }

    /** 视图变化通知（同一次视图状态不重复触发）。 */
    private notifyViewChange() {
        const box = this.svg.getBoundingClientRect()
        const key = `${this.scale}:${this.offset.x}:${this.offset.y}:${box.width}:${box.height}`
        if (key === this.lastViewKey) return
        this.lastViewKey = key
        const view = { ...this.view, width: box.width, height: box.height }
        this.context.emit('viewport:changed', view)
        this.viewListeners.forEach(listener => listener(view))
    }

    /** 订阅视图变化（缩放 / 平移 / 容器尺寸），返回取消订阅函数。 */
    onViewChange(listener: (view: ViewState & { width: number; height: number }) => void): Unsubscribe {
        this.viewListeners.add(listener)
        listener({ ...this.view, width: this.svg.getBoundingClientRect().width, height: this.svg.getBoundingClientRect().height })
        return () => this.viewListeners.delete(listener)
    }

    /** 设置布局 / 增删节点时的动画过渡时长（毫秒），0 表示关闭。 */
    setTransitionDuration(ms: number) { this.transitionMs = Math.max(0, ms) }

    /** 监听节点内容项（按钮 / 进度条）的交互动作。 */
    onNodeAction(listener: (event: ContentActionEvent) => void): Unsubscribe {
        this.actionListeners.add(listener)
        return () => this.actionListeners.delete(listener)
    }

    get data() { return this.store.data }
    get viewModel() { return this.vm }
    get scaleValue() { return this.scale }
    get selection() { return this.vm.selection }
    get historySize() { return this.vm.historySize }
    get futureSize() { return this.vm.futureSize }
    /** 增量历史占用统计（字节），用于大图基准。 */
    get historyStats() { return this.vm.historyStats }
    /** 增量渲染 / 视口裁剪统计。 */
    get renderStats() { return this.renderer.renderStats }
    get currentTheme() { return this.context.theme }
    get currentRoute() { return this.context.route }

    /** 加载图数据：统一走 schema 校验，坏数据被拒绝且不改动当前画布。 */
    load(data: DiagramData) {
        assertValidDiagram(data)
        this.vm.load(data)
    }
    toJSON() { return this.vm.toJSON() }
    addNode(node: NodeData) { this.vm.addNode(node) }
    updateNode(id: string, changes: Partial<NodeData>) { this.vm.updateNode(id, changes) }
    get autoPorts() { return this.options?.autoPorts ?? false }

    resolveLink(link: LinkData<L>) {
        if (!this.vm.allowed('linkable', link.from) || !this.vm.allowed('linkable', link.to)) return undefined
        return resolveConnection(this.data, link, this.vm.validator)
    }

    connect(link: LinkData<L>) {
        const resolved = this.resolveLink(link)
        if (!resolved) throw Error('No compatible ports or connection denied')
        this.vm.addLink(resolved)
        return resolved
    }

    addLink(link: LinkData) {
        if (this.autoPorts) this.connect(link as LinkData<L>)
        else this.vm.addLink(link)
    }

    getLinkRoute(id: string) {
        const link = this.vm.getLink(id)
        if (!link) throw Error('Unknown link: ' + id)
        const from = this.vm.getNode(link.from)!
        const to = this.vm.getNode(link.to)!
        const obstacles = this.vm.getVisibleGraph().nodes.map(bounds)
        return structuredClone(linkRoute({ ...link, route: link.route ?? this.currentRoute },
            from, to, nodeCenter(from), nodeCenter(to), obstacles))
    }

    editLinkPath(id: string, action: 'freeze' | 'reset' | 'simplify') {
        const link = this.vm.getLink(id)
        if (!link) throw Error('Unknown link: ' + id)
        if (!this.vm.allowed('editable', id) || !this.vm.allowed('relinkable', id)) return false
        let points: Point[] = []
        if (action !== 'reset') {
            if (action === 'simplify' && !link.points?.length) return false
            const route = this.getLinkRoute(id)
            if (route.kind === 'cubic' || route.fallback) return false
            points = simplifyPath(route.points).slice(1, -1)
        }
        if (JSON.stringify(points) === JSON.stringify(link.points ?? [])) return false
        this.vm.updateLink(id, { points })
        return true
    }
    removeNode(id: string) { this.vm.removeNode(id) }
    removeLink(id: string) { this.vm.removeLink(id) }

    /**
     * 带入场动画地追加节点。动画只影响视觉，数据立即生效、可被撤销。
     * @param animation 入场动画名，默认取节点 enterAnimation 或 pop-in
     */
    addNodeAnimated(node: NodeData, animation: string = node.enterAnimation ?? 'pop-in') {
        this.vm.addNode(node)
        const def = animations.get(animation)
        if (!def) return
        this.entering.set(node.id, animation)
        this.render(undefined, true)
        const duration = (node.animationSpeed ?? def.duration) * 1000
        this.afterAnimation(() => {
            this.entering.delete(node.id)
            if (!this.destroyed) this.render(undefined, true)
        }, duration + 30)
    }

    /**
     * 带出场动画地删除节点：先播放动画，动画结束后真正从数据移除。
     * @param animation 出场动画名，默认取节点 exitAnimation 或 pop-out
     */
    removeNodeAnimated(id: string, animation?: string) {
        const node = this.vm.getNode(id)
        if (!node) return
        const name = animation ?? node.exitAnimation ?? 'pop-out'
        const def = animations.get(name)
        if (!def) { this.vm.removeNode(id); return }
        this.exiting.set(id, name)
        this.render(undefined, true)
        const duration = (node.animationSpeed ?? def.duration) * 1000
        this.afterAnimation(() => {
            this.exiting.delete(id)
            if (!this.destroyed) this.vm.removeNode(id)
        }, duration)
    }

    /**
     * 应用布局。layout 可传入 Layout 实例，或注册表中的布局名称（如 'grid' / 'spiral'）。
     * 动画过渡时长可用 setTransitionDuration 配置；animate=false 时立即定位。
     */
    layout(layout: Layout | string, options?: LayoutOptions, animate = true) {
        const resolved = typeof layout === 'string' ? layouts.asLayout(layout) : layout
        if (typeof layout === 'string') this.currentLayout = layout
        // 只有这里授予一次性过渡额度，避免普通坐标变更（拖拽、API）触发动画
        if (animate && this.transitionMs > 0) this.transitionBudget = 1
        this.context.emit('layout:start', this.currentLayout ?? 'custom')
        this.vm.applyLayout(resolved, options)
        this.context.emit('layout:completed', this.currentLayout ?? 'custom')
    }

    /** 按注册名应用布局的语义化别名，等价于 layout(name, options, animate)。 */
    applyLayout(name: string, options?: LayoutOptions, animate = true) {
        this.layout(name, options, animate)
    }
    undo() { this.replay('undo') }
    redo() { this.replay('redo') }

    private replay(direction: 'undo' | 'redo') {
        if (!this.vm.allowed('editable')) return
        const old = this.source
        this.source = direction
        try {
            this.vm[direction]()
            if (this.vm.historyConflicts.length) this.context.emit('history:conflict', this.vm.historyConflicts)
            this.context.emit(direction === 'undo' ? 'history:undo' : 'history:redo', undefined)
        } finally { this.source = old }
    }
    selectAll() { this.vm.selectAll() }
    clearSelection() { this.vm.clearSelection() }
    copy() { this.clipboard = this.vm.copySelection() }
    cut() { this.clipboard = this.vm.cutSelection() }
    paste() { this.vm.paste(this.clipboard) }

    fit() {
        if (!this.mounted || !this.data.nodes.length) return
        const box = this.svg.getBoundingClientRect()
        const bounds = this.worldBounds()
        const padding = 24
        const scale = this.clampScale(Math.min(1, Math.min(
            (box.width - padding * 2) / bounds.width,
            (box.height - padding * 2) / bounds.height
        )))
        this.scale = scale
        // 把世界包围盒居中放进视口，横纵比例不同时留白均分
        this.offset = {
            x: (box.width - bounds.width * scale) / 2 - bounds.x * scale,
            y: (box.height - bounds.height * scale) / 2 - bounds.y * scale
        }
        this.render()
    }

    // ---- v0.6 / v0.7 视图能力 ----

    /** 切换主题（无需改动数据，导出 SVG 会保留当前主题）。 */
    setTheme(name: string) {
        if (!themes.get(name)) throw new Error('Unknown theme: ' + name)
        this.context.theme = name
        this.render()
    }

    /** 切换当前实例连线路由；单条连线可用 link.route 覆盖。 */
    setRoute(name: string) {
        if (!routers.get(name)) throw new Error('Unknown route: ' + name)
        this.context.route = name
        this.renderer?.invalidateScene()
        this.render()
    }

    /** 开关视口裁剪（增量渲染下生效）。 */
    setCulling(enabled: boolean) { this.culling = enabled; this.render() }

    /**
     * 开关 / 配置画布背景网格。默认跟随主题 canvas.grid / gridSize / gridColor；
     * 一旦显式设置便作为实例覆盖，直到再次调用 setGrid({}) 才会回到跟随主题。
     * 传布尔值等价于只改 enabled。
     */
    setGrid(config: GridConfig | boolean) {
        this.gridOptions = config
        if (this.mounted) this.renderer.setGrid(config)
        this.render()
    }
    get grid(): ResolvedGrid {
        const config = typeof this.gridOptions === 'boolean' ? { enabled: this.gridOptions } : this.gridOptions
        return resolveGrid(config, themes.get(this.context.theme))
    }

    /** 配置网格吸附与参考线。 */
    setAlignment(config: Partial<AlignmentConfig>) {
        const pixels = config.snapDistancePx
        if (pixels !== undefined && (!Number.isFinite(pixels) || pixels < 0)) throw RangeError('Invalid snap distance')
        this.alignmentConfig = { ...this.alignmentConfig, ...config }
    }
    get alignment(): AlignmentConfig { return { ...this.alignmentConfig } }

    /** 以光标 / 双指中心为锚点缩放，滚轮与触屏共用。 */
    zoomAt(scale: number, clientX: number, clientY: number) {
        if (!this.mounted || !this.vm.allowed('zoomable')) return
        const box = this.svg.getBoundingClientRect()
        const cursor = { x: clientX - box.left, y: clientY - box.top }
        const before = this.point({ clientX, clientY })
        this.scale = this.clampScale(scale)
        this.offset = { x: cursor.x - before.x * this.scale, y: cursor.y - before.y * this.scale }
        this.render()
    }

    /** 以画布中心为锚点按比例缩放（视图工具栏的放大 / 缩小）。 */
    zoomBy(factor: number) {
        if (!this.mounted) return
        const box = this.svg.getBoundingClientRect()
        this.zoomAt(this.scale * factor, box.left + box.width / 2, box.top + box.height / 2)
    }

    /** 恢复 1:1 视图并回到原点。 */
    resetView() { this.setView({ scale: 1, offset: { x: 0, y: 0 } }) }

    /** 屏幕坐标 → 世界坐标，供拖放创建节点等外部交互复用。 */
    clientToWorld(clientX: number, clientY: number): Point {
        return this.point({ clientX, clientY })
    }

    /** 当前全部节点的世界坐标包围盒（overview / 自动布局使用）。 */
    worldBounds(): Bounds {
        const frames = (this.data.groups ?? []).flatMap(g => g.container && g.bounds
            ? [{ ...g.bounds, y: g.bounds.y - 32, height: g.bounds.height + 32 }] : [])
        const nodes = [...this.data.nodes, ...frames]
        if (!nodes.length) return { x: 0, y: 0, width: 1, height: 1 }
        const minX = Math.min(...nodes.map(node => node.x))
        const minY = Math.min(...nodes.map(node => node.y))
        const maxX = Math.max(...nodes.map(node => node.x + (node.width ?? 140)))
        const maxY = Math.max(...nodes.map(node => node.y + (node.height ?? 60)))
        return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
    }

    /** 键盘方向键移动选中节点（一次按键一条历史）。 */
    moveSelectionBy(delta: Point) {
        if (!this.vm.selectedNodes.size) return
        this.vm.beginTransaction()
        this.vm.translateNodes(delta)
        this.vm.endTransaction()
    }

    /** 把焦点环移到当前选中的第一个节点，并尝试聚焦其 DOM。 */
    focusSelection() {
        this.focusNode = this.selection.nodes[0]
        const el = this.focusNode
            ? this.svg.querySelector(`[data-node-id="${this.focusNode}"]`)
            : null
        if (el && typeof (el as any).focus === 'function') (el as any).focus()
        this.render()
    }

    /** 多节点对齐（left/right/top/bottom/centerX/centerY）。 */
    alignSelection(mode: AlignMode): void
    alignSelection(mode: AlignMode, options: { reference: string }): EditResult
    alignSelection(mode: AlignMode, options?: { reference: string }) {
        if (options) return this.commands.run({ type: 'align', mode, ...options })
        this.vm.applyPositions(alignNodes(this.selectedBoxes(), mode))
    }

    /** 多节点等间距分布。 */
    distributeSelection(axis: 'x' | 'y'): void
    distributeSelection(axis: 'x' | 'y', options: Distribution): EditResult
    distributeSelection(axis: 'x' | 'y', options?: Distribution) {
        if (options) return this.commands.run({ type: 'distribute', axis, ...options })
        this.vm.applyPositions(distributeNodes(this.selectedBoxes(), axis))
    }

    matchSelectionSize(mode: SizeMode, options: { reference: string }) {
        return this.commands.run({ type: 'size', mode, ...options })
    }

    private edit(command: EditCommand, execute: boolean): EditResult {
        if (this.gestureActive) return { ok: false, reason: '请先结束拖动', changed: [] }
        const plan = planEdit(this.vm, command, node => this.components.get(node.component ?? '')?.measure)
        if (execute && plan.ok) this.transaction(command.type, () => this.vm.updateNodes(plan.changes))
        return { ok: plan.ok, reason: plan.reason, changed: [...plan.changes.keys()] }
    }

    private selectedBoxes(): NodeBox[] {
        return this.data.nodes
            .filter(node => this.vm.selectedNodes.has(node.id))
            .map(node => ({
                id: node.id, x: node.x, y: node.y,
                width: node.width ?? 140, height: node.height ?? 60
            }))
    }

    /** 使用指定渲染器集合（插件注册）。 */
    useRenderer(name: string) {
        if (!renderers.get(name)) throw new Error('Unknown renderer: ' + name)
        this.context.renderer = name
        this.render()
    }
    /** 注册自定义交互工具。 */
    registerTool(tool: Tool) { this.context.tools.register(tool); return () => this.context.tools.unregister(tool.name) }
    /** 激活交互工具（如套索、批注）。 */
    setTool(name?: string) { this.context.tools.setActive(name) }

    /** 复杂内容节点按内容总高自适应尺寸。 */
    autoSizeNodes(onlyFlagged = true) { return this.vm.autoSizeNodes(onlyFlagged) }

    // ---- 组合 ----

    get groups(): GroupData[] { return this.vm.groups }

    getGroupBounds(id: string): Bounds | undefined { return this.vm.getGroupBounds(id) }

    setContainerLayout(id: string, layout: ContainerLayout) {
        const group = this.vm.getGroup(id)
        if (!group) throw Error('Unknown group: ' + id)
        if (!this.vm.allowed('editable', id) || !this.vm.allowed('groupable', id)) return false
        this.transaction('container.layout', () => this.vm.updateGroup(id, { container: layout }))
        return true
    }

    reorderContainer(id: string, order: string[]) {
        return this.transaction('container.order', () => this.vm.reorderContainer(id, order))
    }

    addGroup(group: GroupData): GroupData { return this.vm.addGroup(group) }
    removeGroup(id: string) { this.vm.removeGroup(id) }
    /** 把当前选中的节点打包成一个组合（快捷键之外也可从右键菜单调用）。 */
    groupSelected(label?: string): GroupData | undefined {
        return this.vm.createGroup([...this.vm.selectedNodes], label ? { label } : {})
    }
    ungroup(id: string) { this.vm.removeGroup(id) }

    private groupOfSelection(): string | undefined {
        for (const id of this.vm.selectedNodes) {
            const group = this.vm.groupOf(id)
            if (group) return group.id
        }
        return undefined
    }

    /** 折叠 / 展开组合：成员数据不变，连线自动重映射到组合节点。 */
    setGroupCollapsed(id: string, collapsed: boolean) { this.vm.setGroupCollapsed(id, collapsed) }
    toggleGroup(id: string) {
        const group = this.vm.getGroup(id)
        if (group) this.vm.setGroupCollapsed(id, !group.collapsed)
    }
    /** 缩放组合外框（成员按比例缩放）。 */
    resizeGroup(id: string, bounds: Bounds) { this.vm.resizeGroup(id, bounds) }
    /** 整组复制（含后代组合与组内连线）。 */
    copyGroup(id: string, offset?: Point) { return this.vm.copyGroup(id, offset) }
    /** 删除组合及其全部成员节点。 */
    removeGroupWithNodes(id: string) { this.vm.removeGroupWithNodes(id) }
    /** 只针对某个组合的成员重新布局，并把结果映射进原外框范围。 */
    layoutGroup(id: string, name = 'grid', options?: LayoutOptions) {
        const group = this.vm.getGroup(id)
        const bounds = this.vm.getGroupBounds(id)
        if (!group || !bounds) return
        const members = group.nodes
        const sub: DiagramData = {
            nodes: this.data.nodes.filter(node => members.includes(node.id)),
            links: this.data.links.filter(link => members.includes(link.from) && members.includes(link.to))
        }
        if (!sub.nodes.length) return
        const positions = layouts.asLayout(name).arrange(sub, options)
        const xs = [...positions.values()].map(p => p.x)
        const ys = [...positions.values()].map(p => p.y)
        const minX = Math.min(...xs), minY = Math.min(...ys)
        const maxX = Math.max(...xs) + 140, maxY = Math.max(...ys) + 60
        const sx = Math.min(1, (bounds.width - 24) / Math.max(1, maxX - minX))
        const sy = Math.min(1, (bounds.height - 24) / Math.max(1, maxY - minY))
        const mapped = new Map<string, Point>()
        for (const [nodeId, point] of positions) {
            mapped.set(nodeId, {
                x: bounds.x + 12 + (point.x - minX) * sx,
                y: bounds.y + 12 + (point.y - minY) * sy
            })
        }
        this.vm.applyPositions(mapped)
    }

    // ---- 视图状态（保存 / 恢复） ----

    get view(): ViewState {
        return {
            scale: this.scale,
            offset: { ...this.offset },
            ...(this.currentLayout ? { layout: this.currentLayout } : {})
        }
    }

    setView(view: Partial<ViewState>) {
        if (view.scale !== undefined) this.scale = this.clampScale(view.scale)
        if (view.offset) this.offset = { ...view.offset }
        if (view.layout) this.currentLayout = view.layout
        this.render()
    }

    // ---- 保存 / 恢复 / 远程加载 ----

    /** 生成完整快照：nodes / links / groups + 缩放、平移、布局名、时间戳。 */
    toSnapshot(name?: string): DiagramSnapshot { return createSnapshot(this.vm.data, this.view, name) }

    /** 保存到 localStorage（存储不可用时忽略，仍可 downloadJSON 导出文件）。 */
    save(key: string = DEFAULT_STORAGE_KEY): DiagramSnapshot {
        const snapshot = this.toSnapshot()
        try { localStorage.setItem(key, JSON.stringify(snapshot)) } catch { /* 隐私模式等 */ }
        return snapshot
    }

    hasSavedData(key: string = DEFAULT_STORAGE_KEY): boolean {
        try { return localStorage.getItem(key) !== null } catch { return false }
    }

    /** 从 localStorage 恢复数据 + 视图；不重新布局，位置与缩放原样还原。 */
    restore(key: string = DEFAULT_STORAGE_KEY): boolean {
        try {
            const text = localStorage.getItem(key)
            if (!text) return false
            this.applyPayload(parseSnapshot(text), { fit: false, applyLayout: false })
            return true
        } catch { return false }
    }

    /** 下载完整快照 JSON 文件。 */
    downloadJSON(filename = 'go-diagram.json') {
        const blob = new Blob([JSON.stringify(this.toSnapshot(), null, 2)], { type: 'application/json;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = filename
        anchor.click()
        URL.revokeObjectURL(url)
    }

    /**
     * 通过 HTTP 请求加载远程 JSON 数据。
     * 支持三种格式：直接 DiagramData、`{ diagram: ..., layout, cases }`、完整快照。
     * 返回归一化载荷（含 meta，便于调用方读取业务字段如测试用例列表）。
     */
    async loadFromURL(url: string, options: LoadOptions = {}): Promise<DiagramPayload> {
        const response = await fetch(url, options.signal ? { signal: options.signal } : undefined)
        if (!response.ok) throw new Error(`Failed to load ${url}: HTTP ${response.status}`)
        const payload = parseDiagramPayload(await response.json())
        this.applyPayload(payload, options)
        return payload
    }

    // ---- 导出（SVG / PNG / PDF / 选项） ----

    /** 当前画布的静态 SVG 字符串；可选背景、网格与 XML 声明。 */
    toSVG(options?: ExportOptions): string {
        this.flush()
        return exportSVG({ toSVG: () => new XMLSerializer().serializeToString(this.svg) },
            { grid: this.grid.enabled, ...options })
    }

    /** 导出 PNG dataURL（经 canvas 光栅化）。 */
    exportPNG(options?: ExportOptions): Promise<string> {
        this.flush()
        return exportPNG({ toSVG: () => new XMLSerializer().serializeToString(this.svg) },
            { grid: this.grid.enabled, ...options })
    }

    /** 导出单页 PDF 字节（JPEG 图像 XObject，无第三方依赖）。 */
    exportPDF(options?: ExportOptions) {
        this.flush()
        return exportPDF({ toSVG: () => new XMLSerializer().serializeToString(this.svg) },
            { grid: this.grid.enabled, ...options })
    }

    downloadSVG(filename = 'go-diagram.svg', options?: ExportOptions) {
        downloadBlob(new Blob([this.toSVG(options)], { type: 'image/svg+xml;charset=utf-8' }), filename)
    }

    async downloadPNG(filename = 'go-diagram.png', options?: ExportOptions) {
        downloadBlob(await this.exportPNG(options), filename)
    }

    async downloadPDF(filename = 'go-diagram.pdf', options?: ExportOptions) {
        const { bytes } = await this.exportPDF(options)
        downloadBlob(bytes, filename, 'application/pdf')
    }

    private applyPayload(payload: DiagramPayload, options: LoadOptions & { applyLayout?: boolean } = {}) {
        this.load(payload.data)
        if (options.applyView !== false && payload.view) this.setView(payload.view)
        if (options.applyLayout !== false) {
            const name = options.layout ?? payload.layout ?? payload.view?.layout
            if (name) this.layout(name, options.layoutOptions ?? payload.layoutOptions)
        }
        if (options.fit !== false) this.fit()
        else this.render()
    }
}
