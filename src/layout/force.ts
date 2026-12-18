import { DiagramData, Point } from '../model/types'
import { Layout, LayoutOptions } from './types'

/** 力导向布局：斥力 + 连线引力迭代，最后归一化到 maxExtent 范围。 */
export class ForceDirectedLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}) {
    const spacing = options.spacing ?? 100
    const maxExtent = options.maxExtent ?? 900
    const iterations = options.iterations ?? 80
    const positions = new Map<string, Point>()
    const columns = Math.max(1, Math.ceil(Math.sqrt(data.nodes.length)))

    data.nodes.forEach((node, index) => {
      positions.set(node.id, {
        x: (index % columns) * spacing,
        y: Math.floor(index / columns) * spacing
      })
    })

    for (let iteration = 0; iteration < iterations; iteration += 1) {
      const forces = new Map<string, Point>()

      for (const node of data.nodes) {
        const current = positions.get(node.id)!
        let forceX = 0
        let forceY = 0

        for (const other of data.nodes) {
          if (node === other) continue
          const target = positions.get(other.id)!
          const dx = current.x - target.x
          const dy = current.y - target.y
          const distance = Math.max(20, Math.hypot(dx, dy))
          forceX += (dx / distance) * 1200 / distance
          forceY += (dy / distance) * 1200 / distance
        }

        for (const link of data.links) {
          if (link.from !== node.id && link.to !== node.id) continue
          const otherId = link.from === node.id ? link.to : link.from
          const target = positions.get(otherId)
          if (!target) continue
          forceX += (target.x - current.x) * 0.008
          forceY += (target.y - current.y) * 0.008
        }

        forces.set(node.id, { x: forceX, y: forceY })
      }

      const temperature = Math.max(1, 12 * (1 - iteration / iterations))
      for (const node of data.nodes) {
        const position = positions.get(node.id)!
        const force = forces.get(node.id)!
        positions.set(node.id, {
          x: position.x + Math.max(-temperature, Math.min(temperature, force.x)),
          y: position.y + Math.max(-temperature, Math.min(temperature, force.y))
        })
      }
    }

    const values = [...positions.values()]
    const minX = Math.min(...values.map(point => point.x))
    const minY = Math.min(...values.map(point => point.y))
    const maxX = Math.max(...values.map(point => point.x))
    const maxY = Math.max(...values.map(point => point.y))
    const width = Math.max(1, maxX - minX)
    const height = Math.max(1, maxY - minY)
    const scale = Math.min(1, maxExtent / Math.max(width, height))

    for (const [id, point] of positions) {
      positions.set(id, {
        x: (point.x - minX) * scale,
        y: (point.y - minY) * scale
      })
    }

    return positions
  }
}
