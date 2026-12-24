import { Registry } from '../core/Registry'
import type { NodeData, Bounds, GroupData, Point, LinkData } from '../model/types'
import type { ContentActionEvent } from './contentRenderer'
import type { InteractionHost } from '../core/interactions'
import type { LabelPainter, Rect } from './linkRenderer'
import type { NodeRenderHooks } from './nodeRenderer'
import { renderNode, renderNodeDefs } from './nodeRenderer'
import { renderLink } from './linkRenderer'
import { renderGroup } from './groupRenderer'

export type NodeRendererFn = (
  root: SVGGElement, node: NodeData, selected: boolean, epoch: number, hooks?: NodeRenderHooks
) => SVGGElement
export type NodeDefsRendererFn = (defs: SVGDefsElement, node: NodeData) => void
export type LinkRendererFn = (
  root: SVGGElement, link: LinkData, from: NodeData, to: NodeData,
  fromCenter: Point, toCenter: Point, epoch: number, selected?: boolean, obstacles?: Rect[], crossings?: Point[][]
) => LabelPainter | undefined
export type GroupRendererFn = (root: SVGGElement, group: GroupData, bounds: Bounds, scale?: number) => void

/** 一组可替换的渲染器；业务可注册完整集合或只覆盖某一种。 */
export type RendererDef = {
  name: string
  label?: string
  description?: string
  builtin?: boolean
  node?: NodeRendererFn
  nodeDefs?: NodeDefsRendererFn
  link?: LinkRendererFn
  group?: GroupRendererFn
}

export class RendererRegistry extends Registry<RendererDef> {
  private activeName: string
  constructor() {
    super()
    this.define({
      name: 'default', label: '内置渲染器', builtin: true,
      node: renderNode, nodeDefs: renderNodeDefs, link: renderLink, group: renderGroup
    })
    this.activeName = 'default'
  }
  register(def: RendererDef): this { this.define(def); return this }
  use(name: string): RendererDef {
    const def = this.get(name)
    if (!def) throw new Error(`Unknown renderer: "${name}". 可用渲染器: ${this.names().join(', ')}`)
    this.activeName = name
    return def
  }
  get active(): RendererDef { return this.get(this.activeName)! }
  get node(): NodeRendererFn { return this.active.node ?? renderNode }
  get nodeDefs(): NodeDefsRendererFn { return this.active.nodeDefs ?? renderNodeDefs }
  get link(): LinkRendererFn { return this.active.link ?? renderLink }
  get group(): GroupRendererFn { return this.active.group ?? renderGroup }
}

/** 交互工具上下文：注册的工具可在不改交互层源码的前提下扩展手势。 */
export type ToolContext = {
  event: any
  host: InteractionHost
  point: Point
  drag: unknown
}

export type Tool = {
  name: string
  label?: string
  description?: string
  builtin?: boolean
  cursor?: string
  onDown?: (ctx: ToolContext) => boolean | void
  onMove?: (ctx: ToolContext) => boolean | void
  onUp?: (ctx: ToolContext) => boolean | void
  onKey?: (ctx: ToolContext) => boolean | void
}

export class ToolRegistry extends Registry<Tool> {
  private activeName?: string

  constructor(private readonly shared?: ToolRegistry) {
    super()
  }

  // 共享插件定义，当前工具与本地覆盖仍由各画布独立管理。
  private resolve(name?: string): Tool | undefined {
    return this.get(name) ?? this.shared?.get(name)
  }

  register(tool: Tool): this { this.define(tool); return this }
  setActive(name?: string): Tool | undefined {
    if (!name) { this.activeName = undefined; return undefined }
    const tool = this.resolve(name)
    if (!tool) throw new Error(`Unknown tool: "${name}". 可用工具: ${this.names().join(', ')}`)
    this.activeName = name
    return tool
  }
  get active(): Tool | undefined { return this.resolve(this.activeName) }
}

/** 全局渲染器与工具注册表（插件机制的扩展点）。 */
export const renderers = new RendererRegistry()
export const tools = new ToolRegistry()
