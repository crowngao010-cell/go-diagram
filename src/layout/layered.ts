import { DiagramData, Point } from '../model/types'
import { Layout, LayoutOptions, nodeSize } from './types'

type Edge = { from: string; to: string }

/**
 * 分层引擎：拓扑排序定基础次序 -> 剔除环上的逆序边 -> 最长路径分层 -> 层内排序减少交叉。
 * 全程无递归，能安全处理 DAG 与带环图。
 */
function buildLayers(data: DiagramData, iterations: number): string[][] {
  const ids = data.nodes.map(node => node.id)
  const idSet = new Set(ids)
  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, string[]>()
  const indegree = new Map<string, number>()
  ids.forEach(id => {
    outgoing.set(id, [])
    incoming.set(id, [])
    indegree.set(id, 0)
  })

  const edges: Edge[] = []
  for (const link of data.links) {
    if (!idSet.has(link.from) || !idSet.has(link.to) || link.from === link.to) continue
    edges.push({ from: link.from, to: link.to })
    outgoing.get(link.from)!.push(link.to)
    incoming.get(link.to)!.push(link.from)
    indegree.set(link.to, indegree.get(link.to)! + 1)
  }

  const queue = ids.filter(id => indegree.get(id) === 0)
  const order: string[] = []
  for (let i = 0; i < queue.length; i += 1) {
    const id = queue[i]
    order.push(id)
    for (const to of outgoing.get(id)!) {
      const left = indegree.get(to)! - 1
      indegree.set(to, left)
      if (left === 0) queue.push(to)
    }
  }
  const placed = new Set(order)
  for (const id of ids) if (!placed.has(id)) order.push(id)

  const rank = new Map(order.map((id, index) => [id, index]))
  const acyclic = edges.filter(edge => rank.get(edge.from)! < rank.get(edge.to)!)

  const depth = new Map(ids.map(id => [id, 0]))
  const acyclicIncoming = new Map(ids.map(id => [id, [] as string[]]))
  for (const edge of acyclic) acyclicIncoming.get(edge.to)!.push(edge.from)
  for (const id of order) {
    for (const from of acyclicIncoming.get(id)!) {
      depth.set(id, Math.max(depth.get(id)!, depth.get(from)! + 1))
    }
  }

  const layers: string[][] = []
  for (const id of ids) {
    const level = depth.get(id)!
    while (layers.length <= level) layers.push([])
    layers[level].push(id)
  }

  const sortByNeighbors = (layer: string[], adjacent: string[], useOutgoing: boolean) => {
    if (!adjacent.length) return
    const indexOf = new Map(adjacent.map((id, index) => [id, index]))
    const barycenter = new Map<string, number>()
    layer.forEach((id, index) => {
      const neighbors = (useOutgoing ? outgoing.get(id)! : incoming.get(id)!).filter(next => indexOf.has(next))
      barycenter.set(id, neighbors.length
        ? neighbors.reduce((sum, next) => sum + indexOf.get(next)!, 0) / neighbors.length
        : index)
    })
    layer.sort((a, b) => barycenter.get(a)! - barycenter.get(b)! || rank.get(a)! - rank.get(b)!)
  }

  for (let sweep = 0; sweep < Math.max(1, iterations); sweep += 1) {
    for (let level = 1; level < layers.length; level += 1) {
      sortByNeighbors(layers[level], layers[level - 1], false)
    }
    for (let level = layers.length - 2; level >= 0; level -= 1) {
      sortByNeighbors(layers[level], layers[level + 1], true)
    }
  }

  return layers
}

function layeredPositions(data: DiagramData, options: LayoutOptions, treeMode: boolean): Map<string, Point> {
  const gap = options.spacing ?? 50
  const direction = options.direction ?? 'horizontal'
  const iterations = treeMode ? 1 : (options.iterations ?? 4)
  const layers = buildLayers(data, iterations)
  const cellWidth = Math.max(1, ...data.nodes.map(node => nodeSize(node).width)) + gap
  const cellHeight = Math.max(1, ...data.nodes.map(node => nodeSize(node).height)) + gap
  const widestLayer = Math.max(1, ...layers.map(layer => layer.length))
  const positions = new Map<string, Point>()

  layers.forEach((layer, level) => {
    const cell = direction === 'horizontal' ? cellHeight : cellWidth
    const centering = (widestLayer - layer.length) * cell / 2
    layer.forEach((id, index) => {
      const primary = level * (direction === 'horizontal' ? cellWidth : cellHeight)
      const secondary = centering + index * cell
      positions.set(id, direction === 'horizontal'
        ? { x: primary, y: secondary }
        : { x: secondary, y: primary })
    })
  })

  return positions
}

/** 树布局：按层级排布，父节点向子节点对齐。支持 DAG 与环，不会重复布局或栈溢出。 */
export class TreeLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}) {
    return layeredPositions(data, options, true)
  }
}

/** 分层有向图布局：多轮重心法减少连线交叉，支持汇聚节点与反馈环。 */
export class LayeredDigraphLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}) {
    return layeredPositions(data, options, false)
  }
}
