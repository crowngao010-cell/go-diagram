import { assertValidDiagram } from '../core/schema'
import { Diagram } from '../core/Diagram'
import { DiagramData, Permissions } from '../model/types'
import type { GridConfig } from '../view/grid'
import type { DiagramPlugin } from './context'

export interface DiagramOptions<N = unknown, L = unknown> {
  container?: string | HTMLElement
  data?: DiagramData<N,L>
  theme?: string
  grid?: GridConfig | boolean
  autoPorts?: boolean
  permissions?: Permissions
  history?: { enabled?: boolean; limit?: number }
  viewport?: { overscan?: number; spatialIndex?: boolean; zoom?: number; minZoom?: number; maxZoom?: number; autoFit?: boolean }
  components?: import('../view/components').NodeComponent<N>[]
  views?: import('./views').ViewDefinition[]
  plugins?: DiagramPlugin[]
}

export function createDiagram<N = unknown, L = unknown>(options: DiagramOptions<N,L> = {}) {
  if (options.data) assertValidDiagram(options.data)
  const limit = options.history?.limit
  if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) {
    throw new RangeError('Invalid history limit')
  }
  const instance = new Diagram<N,L>(undefined, options.data, options)
  try {
    for (const plugin of options.plugins ?? []) instance.use(plugin)
    if (options.container) instance.mount(options.container)
    return instance
  } catch (error) {
    instance.destroy()
    throw error
  }
}

export function useHistory(d: Diagram<any, any>) {
  return {
    undo: () => d.undo(),
    redo: () => d.redo(),
    get canUndo() { return d.historySize > 0 },
    get canRedo() { return d.futureSize > 0 }
  }
}

export function useSelection(d: Diagram<any, any>) {
  return {
    all: () => d.selectAll(),
    clear: () => d.clearSelection(),
    invert() {
      const vm = d.viewModel
      const graph = vm.getVisibleGraph()
      vm.select([...graph.nodes, ...graph.links].map(n => n.id).filter(id => !vm.isSelected(id)))
    },
    get value() { return d.selection }
  }
}

export function useViewport(d: Diagram<any, any>) {
  return {
    fit: () => d.fit(),
    zoomIn: () => d.zoomBy(1.2),
    zoomOut: () => d.zoomBy(1 / 1.2),
    reset: () => d.resetView()
  }
}

export function useClipboard(d: Diagram<any, any>) {
  return { copy: () => d.copy(), paste: () => d.paste(), cut: () => d.cut() }
}
