import type { DiagramData } from './base'
import { DEFAULT_GROUP_PADDING, nodeBounds } from './group'
import type { GroupData } from './group'

export interface ContainerLayout {
  direction?: 'row' | 'column'
  gap?: number
  lineGap?: number
  wrap?: boolean
  /** 主轴可用内容长度，不含内边距。单项比它更长时允许撑开。 */
  extent?: number
  justify?: 'start' | 'center' | 'end' | 'space-between'
  align?: 'start' | 'center' | 'end'
  minWidth?: number
  minHeight?: number
}

export function validContainer(input: unknown): input is ContainerLayout {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  const c = input as ContainerLayout
  return (c.direction === undefined || ['row', 'column'].includes(c.direction)) &&
    (c.wrap === undefined || typeof c.wrap === 'boolean') &&
    (c.justify === undefined || ['start', 'center', 'end', 'space-between'].includes(c.justify)) &&
    (c.align === undefined || ['start', 'center', 'end'].includes(c.align)) &&
    [c.gap, c.lineGap, c.extent, c.minWidth, c.minHeight].every(v =>
      v === undefined || (Number.isFinite(v) && v >= 0)) &&
    (!c.wrap || (c.extent ?? 0) > 0)
}

interface Item {
  width: number
  height: number
  place(x: number, y: number): void
}

const offset = (mode: string | undefined, space: number) =>
  mode === 'end' ? space : mode === 'center' ? space / 2 : 0

function pack(group: GroupData, items: Item[]): Item {
  const c = group.container!
  const row = c.direction !== 'column'
  const padding = group.padding ?? DEFAULT_GROUP_PADDING
  const gap = c.gap ?? 16
  const lineGap = c.lineGap ?? gap
  const main = (item: Item) => row ? item.width : item.height
  const cross = (item: Item) => row ? item.height : item.width
  const lines: { items: Item[]; used: number; depth: number }[] = []
  for (const item of items) {
    let line = lines[lines.length - 1]
    if (!line || (c.wrap && line.used + gap + main(item) > c.extent!)) {
      line = { items: [], used: 0, depth: 0 }
      lines.push(line)
    }
    line.used += main(item) + (line.items.length ? gap : 0)
    line.depth = Math.max(line.depth, cross(item))
    line.items.push(item)
  }
  const length = lines.reduce((max, line) => Math.max(max, line.used), c.extent ?? 0)
  const depth = lines.reduce((n, l) => n + l.depth, 0) + Math.max(0, lines.length - 1) * lineGap
  const width = Math.max(1, c.minWidth ?? 0, (row ? length : depth) + 2 * padding)
  const height = Math.max(1, c.minHeight ?? 0, (row ? depth : length) + 2 * padding)
  return {
    width, height,
    place(x, y) {
      group.bounds = { x, y, width, height }
      let v = padding
      for (const line of lines) {
        const spare = (row ? width : height) - 2 * padding - line.used
        const step = gap + (c.justify === 'space-between' && line.items.length > 1
          ? spare / (line.items.length - 1) : 0)
        let u = padding + offset(c.justify, spare)
        const band = lines.length === 1 ? (row ? height : width) - 2 * padding : line.depth
        for (const item of line.items) {
          const side = v + offset(c.align, band - cross(item))
          item.place(x + (row ? u : side), y + (row ? side : u))
          u += main(item) + step
        }
        v += line.depth + lineGap
      }
    }
  }
}

/** 先测量再定位。仅处理声明了 container 的组合，节点保持世界坐标。 */
export function reflowContainers(data: DiagramData, cache?: Map<string, string>, measured: string[] = []) {
  const containers = data.groups?.filter(g => g.container)
  if (!containers?.length) {
    cache?.clear()
    return false
  }
  let changed = false
  const nodes = new Map(data.nodes.map(n => [n.id, n]))
  const ids = new Set(containers.map(g => g.id))
  if (cache) for (const id of cache.keys()) if (!ids.has(id)) cache.delete(id)
  const children = new Map<string, GroupData[]>()
  for (const g of containers) {
    if (!g.parent) continue
    const list = children.get(g.parent) ?? []
    list.push(g)
    children.set(g.parent, list)
  }
  function measure(group: GroupData): Item {
    const items: Item[] = []
    const signature = () => JSON.stringify([
      group.container, group.padding, group.bounds,
      group.nodes.map(id => {
        const n = nodes.get(id)
        return [id, n?.x, n?.y, n?.width, n?.height, n?.angle]
      }),
      children.get(group.id)?.map(g => [g.id, !!g.label, g.bounds])
    ])
    let childDirty = false
    for (const id of group.nodes) {
      const node = nodes.get(id)
      if (!node) continue
      const { width, height } = nodeBounds(node)
      const angle = (node.angle ?? 0) * Math.PI / 180
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle))
      const w = c * width + s * height
      const h = s * width + c * height
      items.push({
        width: w, height: h,
        place(x, y) {
          node.x = x + (w - width) / 2
          node.y = y + (h - height) / 2
        }
      })
    }
    for (const child of children.get(group.id) ?? []) {
      const count = measured.length
      const item = measure(child)
      if (count !== measured.length) childDirty = true
      const header = child.label ? 32 : 0
      items.push({
        width: item.width, height: item.height + header,
        place(x, y) { item.place(x, y + header) }
      })
    }
    const bounds = group.bounds
    const reuse = bounds && cache && !childDirty && cache.get(group.id) === signature()
    let layout = reuse ? undefined : pack(group, items)
    if (layout) measured.push(group.id)
    return {
      width: layout?.width ?? bounds!.width,
      height: layout?.height ?? bounds!.height,
      place(x, y) {
        if (!layout && bounds?.x === x && bounds.y === y) return
        if (!layout) {
          layout = pack(group, items)
          measured.push(group.id)
        }
        layout.place(x, y)
        changed = true
        cache?.set(group.id, signature())
      }
    }
  }
  for (const root of containers) {
    if (root.parent && ids.has(root.parent)) continue
    measure(root).place(root.bounds?.x ?? 0, root.bounds?.y ?? 0)
  }
  return changed
}