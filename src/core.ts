export * from './model/types'
export type { ContainerLayout } from './model/container'
export * from './core/schema'
export * from './core/persistence'
export * from './core/DiagramViewModel'
export * from './core/history'
export * from './core/EventBus'
export * from './core/Registry'
export * from './runtime/store'
export * from './reactivity/index'

import { assertValidDiagram } from './core/schema'
import { DiagramViewModel } from './core/DiagramViewModel'
import type { DiagramData } from './model/types'

/** 无 DOM 的数据与事务入口，不创建渲染器。 */
export function createModel(data: DiagramData = { nodes: [], links: [] }) {
  assertValidDiagram(data)
  return new DiagramViewModel(data)
}
