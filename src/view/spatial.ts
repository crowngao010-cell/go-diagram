import type { Rect } from './linkRenderer'

export function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y
}

// 大范围查询回退到扫描，避免超长边或极端坐标产生无界网格。
export class SpatialIndex<T> {
  private cells = new Map<string, number[]>()
  private spanning: number[] = []
  private bounds: Rect[]

  constructor(private items: T[], box: (item: T) => Rect) {
    this.bounds = items.map(box)
    this.bounds.forEach((rect, index) => this.insert(index, rect))
  }

  private insert(index: number, rect: Rect) {
    if (!this.visit(rect, 64, key => {
      const bucket = this.cells.get(key) ?? []
      bucket.push(index)
      this.cells.set(key, bucket)
    })) this.spanning.push(index)
  }

  update(index: number, rect: Rect) {
    const previous = this.bounds[index]
    if (!previous) throw RangeError('Unknown spatial index entry')
    if (!this.visit(previous, 64, key => {
      const bucket = this.cells.get(key)!
      bucket.splice(bucket.indexOf(index), 1)
      if (!bucket.length) this.cells.delete(key)
    })) this.spanning.splice(this.spanning.indexOf(index), 1)
    this.bounds[index] = rect
    this.insert(index, rect)
  }

  private visit(rect: Rect, limit: number, callback: (key: string) => void) {
    const left = Math.floor(rect.x / 512)
    const top = Math.floor(rect.y / 512)
    const right = Math.floor((rect.x + rect.width) / 512)
    const bottom = Math.floor((rect.y + rect.height) / 512)
    if (![left, top, right, bottom].every(Number.isSafeInteger) ||
        (right - left + 1) * (bottom - top + 1) > limit) return false
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) callback(x + ':' + y)
    }
    return true
  }

  query(viewport: Rect) {
    const ids = new Set(this.spanning)
    if (!this.visit(viewport, 4096, key => {
      for (const id of this.cells.get(key) ?? []) ids.add(id)
    })) return this.items.filter((_, index) => overlaps(this.bounds[index], viewport))
    return [...ids].filter(i => overlaps(this.bounds[i], viewport))
      .sort((a, b) => a - b).map(i => this.items[i])
  }
}