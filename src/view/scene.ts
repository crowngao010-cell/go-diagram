import type { DiagramData, NodeData, LinkData } from '../model/types'
import { visibleGraph, displayData } from '../model/visible'
import { DEFAULT_W, DEFAULT_H, nodeCenter } from './geometry'
import { SpatialIndex } from './spatial'

export function bounds(node: NodeData) {
  const width = node.width ?? DEFAULT_W
  const height = node.height ?? DEFAULT_H
  const angle = (node.angle ?? 0) * Math.PI / 180
  const c = Math.abs(Math.cos(angle))
  const s = Math.abs(Math.sin(angle))
  const w = width * c + height * s
  const h = height * c + width * s
  return { x: node.x + (width - w) / 2, y: node.y + (height - h) / 2, width: w, height: h }
}

export function prepareScene(input: DiagramData, defaultRoute = 'straight') {
  const data = displayData(input)
  const graph = visibleGraph(data)
  const nodes = new Map(graph.nodes.map(node => [node.id, node]))
  const centers = new Map(graph.nodes.map(node => [node.id, nodeCenter(node)]))
  const obstacles = graph.nodes.map(bounds)
  const boxes = new Map(graph.nodes.map((node, index) => [node.id, obstacles[index]]))
  const positions = new Map(input.nodes.map(({ id, x, y }) => [id, { x, y }]))
  const definition = graph.nodes.map(n =>
    `${n.id}:${n.shape ?? ''}:${n.width ?? ''}:${n.height ?? ''}:${n.gradient?.join(',') ?? ''}`).join(';')

  function linkBounds(link: LinkData) {
    const from = nodes.get(link.from)
    const to = nodes.get(link.to)
    if (!from || !to) return { x: 0, y: 0, width: 0, height: 0 }
    const a = boxes.get(link.from)!
    const b = boxes.get(link.to)!
    let x = Math.min(a.x, b.x)
    let y = Math.min(a.y, b.y)
    let right = Math.max(a.x + a.width, b.x + b.width)
    let bottom = Math.max(a.y + a.height, b.y + b.height)
    for (const p of link.points ?? []) {
      x = Math.min(x, p.x)
      y = Math.min(y, p.y)
      right = Math.max(right, p.x)
      bottom = Math.max(bottom, p.y)
    }
    // 覆盖智能路由的完整搜索窗口，避免端点离屏时漏画绕行段。
    const clearance = link.routeOptions?.clearance ?? 12
    const margin = !link.points?.length && (link.route ?? defaultRoute) === 'smart' &&
      Number.isFinite(clearance) && clearance >= 0 ? 256 + clearance : 0
    return { x: x - margin, y: y - margin, width: right - x + 2 * margin, height: bottom - y + 2 * margin }
  }

  let nodeSlots: Map<string, number> | undefined
  let incident: Map<string, number[]> | undefined

  return {
    data, graph, nodes, centers, obstacles, positions, definition, linkBounds,
    nodeIndex: undefined as SpatialIndex<NodeData> | undefined,
    linkIndex: undefined as SpatialIndex<LinkData> | undefined,
    move(items: NodeData[]) {
      if (items.some(n => nodes.get(n.id) !== n)) return false
      nodeSlots ??= new Map(graph.nodes.map((n, i) => [n.id, i]))
      if (this.linkIndex && !incident) {
        incident = new Map()
        graph.links.forEach((link, i) => {
          for (const id of [link.from, link.to]) {
            const list = incident!.get(id) ?? []
            list.push(i)
            incident!.set(id, list)
          }
        })
      }
      const links = new Set<number>()
      for (const node of items) {
        const i = nodeSlots.get(node.id)!
        const rect = bounds(node)
        obstacles[i] = rect
        boxes.set(node.id, rect)
        centers.set(node.id, nodeCenter(node))
        positions.set(node.id, { x: node.x, y: node.y })
        this.nodeIndex?.update(i, rect)
        for (const j of incident?.get(node.id) ?? []) links.add(j)
      }
      for (const j of links) this.linkIndex?.update(j, linkBounds(graph.links[j]))
      return true
    },
    index() {
      this.nodeIndex ??= new SpatialIndex(graph.nodes, node => boxes.get(node.id)!)
      this.linkIndex ??= new SpatialIndex(graph.links, linkBounds)
    }
  }
}