import { releaseAll } from './release'
import type { Diagram } from '../core/Diagram'
import { themes } from '../theme/Theme'
import { routers } from '../route/Route'
import { renderers, tools, ToolRegistry } from '../view/registry'
import { EventBus } from '../core/EventBus'
import type { DiagramEvents, Selection } from '../core/DiagramViewModel'
import type { NodeData, LinkData, DiagramData } from '../model/types'
import type { ViewState } from '../core/persistence'

export type RuntimeEvents = {
  'fields:conflict': { id: string; source: string; conflicts: string[] }
  'changeset:committed': import('./changes').ChangeSet
  'history:conflict': string[]
  mounted: Diagram<any, any>
  unmounted: Diagram<any, any>
  destroyed: Diagram<any, any>
  ready: Diagram<any, any>
  'node:beforeDelete': DiagramEvents['node:beforeDelete']
  'node:created': NodeData
  'node:moved': NodeData
  'node:updated': NodeData
  'node:deleted': { id: string }
  'node:click': NodeData
  'link:created': LinkData
  'link:updated': LinkData
  'link:deleted': { id: string }
  'selection:changed': Selection
  'transaction:commit': string
  'transaction:rollback': string
  'data:changed': { data: DiagramData; version: number; source: string }
  'history:undo': void
  'history:redo': void
  'layout:start': string
  'layout:completed': string
  'viewport:changed': ViewState
  'render:before': void
  'render:after': void
}

export interface DiagramPlugin {
  name: string
  requires?: string[]
  setup(context: { diagram: Diagram<any, any> }): void | (() => void)
}
export function definePlugin(plugin: DiagramPlugin) { return plugin }

export class DiagramContext extends EventBus<RuntimeEvents> {
  overscan = 240
  spatialIndex = true
  componentLayer?: import('../view/components').ComponentLayer
  project?: (data: DiagramData) => DiagramData
  theme = themes.active.name
  route = routers.default
  renderer = renderers.active.name
  tools = new ToolRegistry(tools)
  private plugins = new Map<string, { plugin: DiagramPlugin; dispose?: () => void }>()
  private actions = new Map<string, () => void>()

  register(name: string, action: () => void) {
    if (this.actions.has(name)) throw new Error('Duplicate action: ' + name)
    this.actions.set(name, action)
    return () => this.actions.delete(name)
  }

  execute(name: string) {
    const action = this.actions.get(name)
    if (!action) throw new Error('Unknown action: ' + name)
    action()
  }

  install(diagram: Diagram<any, any>, plugin: DiagramPlugin) {
    if (this.plugins.has(plugin.name)) throw new Error('Duplicate plugin: ' + plugin.name)
    for (const dep of plugin.requires ?? []) {
      if (!this.plugins.has(dep)) throw new Error('Missing plugin: ' + dep)
    }
    const dispose = plugin.setup({ diagram }) || undefined
    this.plugins.set(plugin.name, { plugin, dispose })
  }

  uninstall(name: string) {
    for (const { plugin } of this.plugins.values()) {
      if (plugin.requires?.includes(name)) throw new Error('Plugin in use: ' + name)
    }
    const item = this.plugins.get(name)
    this.plugins.delete(name)
    item?.dispose?.()
  }

  destroy() {
    releaseAll([
      ...[...this.plugins.keys()].reverse().map(name => () => this.uninstall(name)),
      () => this.actions.clear(),
      () => this.clearListeners()
    ])
  }

  // 旧版绘制函数同步读取注册表。在每次绘制（含动画帧）结束时恢复调用方环境。
  paint<T>(fn: () => T): T {
    const previous = [themes.active.name, routers.default, renderers.active.name]
    try {
      themes.setActive(this.theme)
      routers.setDefault(this.route)
      renderers.use(this.renderer)
      return fn()
    } finally {
      themes.setActive(previous[0])
      routers.setDefault(previous[1])
      renderers.use(previous[2])
    }
  }
}

export class RenderScheduler {
  private queued = false
  private waiters: Array<() => void> = []
  constructor(private draw: () => void) {}

  schedule() {
    if (this.queued) return
    this.queued = true
    queueMicrotask(() => this.flush())
  }

  flush() {
    if (!this.queued) return
    this.queued = false
    try { this.draw() } finally { this.resolve() }
  }

  next() {
    return this.queued ? new Promise<void>(resolve => this.waiters.push(resolve)) : Promise.resolve()
  }

  cancel() {
    this.queued = false
    this.resolve()
  }

  private resolve() {
    this.waiters.splice(0).forEach(resolve => resolve())
  }
}
