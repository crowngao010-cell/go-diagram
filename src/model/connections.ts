import type { DiagramData, LinkData, NodeData, PortData } from './types'
import { portPoint, validConnection, ConnectionValidator } from './ports'
import { nodeBounds } from './group'

function choices(node: NodeData, id?: string): (PortData | undefined)[] {
  if (id !== undefined) return (node.ports ?? []).filter(p => p.id === id)
  return node.ports?.length ? node.ports : [undefined]
}

function endpoint(node: NodeData, port?: PortData) {
  if (port) return portPoint(node, port)
  const box = nodeBounds(node)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** 只补全未指定的端口。等分时保持声明顺序。 */
export function resolveConnection<T>(data: DiagramData, link: LinkData<T>, validate?: ConnectionValidator) {
  const source = data.nodes.find(n => n.id === link.from)
  const target = data.nodes.find(n => n.id === link.to)
  if (!source || !target) return undefined
  let best: LinkData<T> | undefined
  let score = Infinity
  for (const a of choices(source, link.fromPort)) {
    for (const b of choices(target, link.toPort)) {
      const candidate = { ...link, fromPort: a?.id, toPort: b?.id }
      if (!validConnection(data, candidate, validate)) continue
      const start = endpoint(source, a)
      const end = endpoint(target, b)
      const distance = Math.abs(start.x - end.x) + Math.abs(start.y - end.y)
      if (distance < score) {
        score = distance
        best = candidate
      }
    }
  }
  return best
}