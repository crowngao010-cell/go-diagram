import { DiagramData, NodeData, Point } from '../model/types'
import { Layout, LayoutOptions, nodeSize } from './types'

/** 每个节点的分环依据值。 */
type RingStrategy = NonNullable<LayoutOptions['ringBy']>

function indegrees(data: DiagramData): Map<string, number> {
  const map = new Map(data.nodes.map(node => [node.id, 0]))
  for (const link of data.links) {
    if (link.from !== link.to && map.has(link.to) && map.has(link.from)) {
      map.set(link.to, map.get(link.to)! + 1)
    }
  }
  return map
}

function degrees(data: DiagramData): Map<string, number> {
  const map = new Map(data.nodes.map(node => [node.id, 0]))
  for (const link of data.links) {
    if (map.has(link.from)) map.set(link.from, map.get(link.from)! + 1)
    if (map.has(link.to)) map.set(link.to, map.get(link.to)! + 1)
  }
  return map
}

/** 拓扑最长路径深度（Kahn 拓扑序 + 松弛），环路节点回退到其可达层。 */
function depths(data: DiagramData): Map<string, number> {
  const depth = new Map(data.nodes.map(node => [node.id, 0]))
  const indeg = indegrees(data)
  const queue = data.nodes.filter(node => indeg.get(node.id) === 0).map(node => node.id)
  const outgoing = new Map<string, string[]>()
  for (const link of data.links) {
    if (link.from === link.to) continue
    const list = outgoing.get(link.from) ?? []
    list.push(link.to)
    outgoing.set(link.from, list)
  }
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i]
    for (const to of outgoing.get(id) ?? []) {
      if (!indeg.has(to)) continue
      depth.set(to, Math.max(depth.get(to)!, depth.get(id)! + 1))
      indeg.set(to, indeg.get(to)! - 1)
      if (indeg.get(to) === 0) queue.push(to)
    }
  }
  // 环路中的节点不在拓扑序内：按入边端点的深度 +1 兜底
  for (const link of data.links) {
    if (queue.includes(link.to)) continue
    if (depth.has(link.to) && depth.has(link.from)) {
      depth.set(link.to, Math.max(depth.get(link.to)!, depth.get(link.from)! + 1))
    }
  }
  return depth
}

function ringValues(data: DiagramData, strategy: RingStrategy, maxPerRing?: number): Map<string, number> {
  const values = new Map<string, number>()
  switch (strategy) {
    case 'depth': return depths(data)
    case 'degree': {
      // 度数越高环号越小（越靠内）；孤立节点放最外环
      const deg = degrees(data)
      const max = Math.max(0, ...deg.values())
      return new Map([...deg].map(([id, value]) => [id, max - value]))
    }
    case 'group': {
      const groups = data.groups ?? []
      groups.forEach((group, index) => {
        for (const id of group.nodes) values.set(id, index)
      })
      data.nodes.forEach((node, index) => {
        if (!values.has(node.id)) values.set(node.id, groups.length + (index % 2))
      })
      return values
    }
    case 'even':
    default: {
      const perRing = Math.max(1, maxPerRing ?? Math.round(Math.sqrt(data.nodes.length)))
      data.nodes.forEach((node, index) => values.set(node.id, Math.floor(index / perRing)))
      return values
    }
  }
}

/**
 * 同心圆（多环）布局：把节点按「分环依据」放到若干同心圆环上，同环内均匀分角。
 *
 * - ringBy='depth'  按拓扑最长路径深度分环（有向流程图最直观）；
 * - ringBy='degree' 按连接度数分环，高度连接的节点更靠内；
 * - ringBy='group'  按组合归属分环，未分组节点放到最外两环；
 * - ringBy='even'   均匀分环（默认 sqrt(n) 个节点一环）。
 *
 * 环半径按「该环节点数 × 节点平均尺寸」估算周长自适应，避免大图节点互相重叠；
 * 每环起始角相对上一环偏移半个角度步长，减少跨环连线重叠。
 */
export class ConcentricLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}): Map<string, Point> {
    const nodes = data.nodes
    const result = new Map<string, Point>()
    if (!nodes.length) return result

    const strategy: RingStrategy = options.ringBy ?? 'depth'
    const gap = options.spacing ?? 160
    const startAngle = options.startAngle ?? -Math.PI / 2
    const clockwise = options.clockwise !== false
    const values = ringValues(data, strategy, options.maxPerRing)

    const rings = new Map<number, NodeData[]>()
    for (const node of nodes) {
      const level = Math.max(0, Math.min(64, Math.round(values.get(node.id) ?? 0)))
      const list = rings.get(level) ?? []
      list.push(node)
      rings.set(level, list)
    }
    const degree = degrees(data)
    const sortMode = options.sort ?? 'index'
    for (const list of rings.values()) {
      if (sortMode === 'id') list.sort((a, b) => a.id.localeCompare(b.id))
      else if (sortMode === 'degree') list.sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0))
    }

    const levels = [...rings.keys()].sort((a, b) => a - b)
    const avgW = nodes.reduce((sum, n) => sum + nodeSize(n).width, 0) / nodes.length
    const avgH = nodes.reduce((sum, n) => sum + nodeSize(n).height, 0) / nodes.length
    const avgSize = Math.max(48, (avgW + avgH) / 2)

    // 环半径：内环至少容纳自身节点的周长，且比上一环多出 gap
    let radius = Math.max(avgSize, gap * 0.6)
    const radii = new Map<number, number>()
    for (const level of levels) {
      const count = rings.get(level)!.length
      const needed = (count * (avgSize + Math.min(24, gap * 0.12))) / (2 * Math.PI)
      radius = Math.max(radius, level === levels[0] ? Math.max(needed, avgSize) : radius + gap, needed)
      radii.set(level, radius)
    }
    const maxRadius = Math.max(...radii.values())
    const center = options.center ?? { x: maxRadius + avgW / 2, y: maxRadius + avgH / 2 }

    levels.forEach((level, ringIndex) => {
      const list = rings.get(level)!
      const r = radii.get(level)!
      const step = (Math.PI * 2) / Math.max(1, list.length)
      // 相邻环错开半个步长，跨环连线更清晰
      const offset = startAngle + (ringIndex % 2 ? step / 2 : 0)
      list.forEach((node, index) => {
        const angle = offset + (clockwise ? 1 : -1) * index * step
        const { width, height } = nodeSize(node)
        result.set(node.id, {
          x: center.x + Math.cos(angle) * r - width / 2,
          y: center.y + Math.sin(angle) * r - height / 2
        })
      })
    })
    return result
  }
}
