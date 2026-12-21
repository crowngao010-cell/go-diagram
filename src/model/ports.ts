import type { DiagramData, LinkData, NodeData, Point, PortData } from './types'
import { nodeBounds } from './group'

export function rotatePoint(p: Point, center: Point, degrees: number): Point {
  const angle = degrees * Math.PI / 180
  const x = p.x - center.x
  const y = p.y - center.y
  return {
    x: center.x + x * Math.cos(angle) - y * Math.sin(angle),
    y: center.y + x * Math.sin(angle) + y * Math.cos(angle)
  }
}

export function portPoint(node: NodeData, port: PortData): Point {
  const { x, y, width, height } = nodeBounds(node)
  const t = port.offset ?? 0.5
  const side = port.position
  return rotatePoint({
    x: x + width * (side === 'left' ? 0 : side === 'right' ? 1 : t),
    y: y + height * (side === 'top' ? 0 : side === 'bottom' ? 1 : t)
  }, { x: x + width / 2, y: y + height / 2 }, node.angle ?? 0)
}

export type ConnectionValidator = (context: {
  link: LinkData
  source: NodeData
  target: NodeData
  sourcePort?: PortData
  targetPort?: PortData
}) => boolean

export function validConnection(data: DiagramData, link: LinkData, validate?: ConnectionValidator) {
  const source = data.nodes.find(n => n.id === link.from)
  const target = data.nodes.find(n => n.id === link.to)
  if (!source || !target || source === target) return false
  const sourcePort = source.ports?.find(p => p.id === link.fromPort)
  const targetPort = target.ports?.find(p => p.id === link.toPort)
  if (link.fromPort !== undefined && !sourcePort || link.toPort !== undefined && !targetPort) return false
  if (source.ports?.length && !sourcePort || target.ports?.length && !targetPort) return false
  if (sourcePort?.direction === 'in' || targetPort?.direction === 'out') return false
  if (sourcePort?.type && targetPort?.type && sourcePort.type !== targetPort.type) return false
  const others = data.links.filter(item => item.id !== link.id)
  if (others.some(item => item.from === link.from && item.to === link.to &&
    item.fromPort === link.fromPort && item.toPort === link.toPort)) return false
  function full(id: string, port?: PortData) {
    if (port?.maxConnections === undefined) return false
    return others.filter(item => item.from === id && item.fromPort === port.id ||
      item.to === id && item.toPort === port.id).length >= port.maxConnections
  }
  return !full(source.id, sourcePort) && !full(target.id, targetPort) &&
    (validate?.({ link, source, target, sourcePort, targetPort }) ?? true)
}
