import type { Bounds, DiagramData, Point } from '../model/types'
import { DEFAULT_GROUP_PADDING } from '../model/group'
import { LayoutOptions, nodeSize } from './types'

function overlaps(a: Bounds, b: Bounds, gap: number) {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap && b.y < a.y + a.height + gap
}

/** 沿螺旋向外试放。组合成员连续排列，预留组合标题与边框。 */
export function arrangeSpiral(data: DiagramData, options: LayoutOptions = {}) {
  const gap = Number.isFinite(options.spacing) ? Math.max(0, options.spacing!) : 48
  const result = new Map<string, Point>()
  const groups = new Map<string, string[]>()
  const membership = new Map<string, string>()
  const padding = new Map<string, number>()
  for (const group of data.groups ?? []) {
    groups.set(group.id, [])
    padding.set(group.id, group.padding ?? DEFAULT_GROUP_PADDING)
    for (const id of group.nodes) membership.set(id, group.id)
  }

  const order: string[][] = []
  const nodes = new Map(data.nodes.map(node => [node.id, node]))
  let pitch = 1
  for (const node of data.nodes) {
    const { width, height } = nodeSize(node)
    pitch = Math.max(pitch, Math.hypot(width, height) + gap)
    const members = groups.get(membership.get(node.id) ?? '')
    if (!members) order.push([node.id])
    else {
      if (!members.length) order.push(members)
      members.push(node.id)
    }
  }

  const center = options.center ?? { x: 520, y: 320 }
  const placed: Bounds[] = []
  let angle = 0
  for (const batch of order) {
    const pad = padding.get(membership.get(batch[0]) ?? '') ?? 0
    const members: Array<{ x: number; width: number; height: number }> = []
    let frame: Bounds
    for (const id of batch) {
      const node = nodes.get(id)!
      const { width, height } = nodeSize(node)
      const radians = (node.angle ?? 0) * Math.PI / 180
      const cos = Math.abs(Math.cos(radians)), sin = Math.abs(Math.sin(radians))
      const w = width * cos + height * sin
      const h = height * cos + width * sin
      // 先在组内横向排布成员，整组再沿螺旋试放，避免跨越已放置的组合。
      const previous = members[members.length - 1]
      const x = previous ? previous.x + previous.width + gap : 0
      members.push({ x, width: w, height: h })
    }
    const last = members[members.length - 1]
    const width = last.x + last.width
    const height = Math.max(...members.map(m => m.height))
    const title = membership.has(batch[0]) ? 28 : 0
    do {
      const radius = pitch * angle / (2 * Math.PI)
      const theta = (options.clockwise === false ? -angle : angle) + (options.startAngle ?? 0)
      frame = {
        x: center.x + Math.cos(theta) * radius - width / 2 - pad,
        y: center.y + Math.sin(theta) * radius - height / 2 - pad - title,
        width: width + pad * 2,
        height: height + pad * 2 + title
      }
      angle += Math.min(0.25, 12 / Math.max(1, radius))
    } while (placed.some(other => overlaps(frame, other, gap)))
    placed.push(frame)
    batch.forEach((id, index) => {
      const member = members[index]
      const size = nodeSize(nodes.get(id)!)
      result.set(id, {
        x: frame.x + pad + member.x + (member.width - size.width) / 2,
        y: frame.y + pad + title + (height - size.height) / 2
      })
    })
  }
  return result
}
