import { DiagramData, Point } from '../model/types'
import { Layout, LayoutOptions, nodeSize } from './types'

/**
 * 网格布局：按行列整齐排布。
 *
 * 列宽取该列所有节点的最大宽度、行高取该行所有节点的最大高度，再把节点在
 * 单元格内居中。若用各节点自身尺寸当步距，尺寸不一时会列错位且互相重叠
 * （复杂内容节点 / 圆形 / 菱形混合时尤其明显）。
 */
export class GridLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}) {
    const nodes = data.nodes
    if (!nodes.length) return new Map<string, Point>()

    const gap = options.spacing ?? 40
    const sizes = nodes.map(nodeSize)
    const total = nodes.length

    // 默认列数：让整体包围盒尽量接近方形，兼顾节点平均宽高比
    const avgW = sizes.reduce((sum, s) => sum + s.width, 0) / total
    const avgH = sizes.reduce((sum, s) => sum + s.height, 0) / total
    const suggested = Math.sqrt(total * (avgH + gap) / (avgW + gap))
    const columns = Math.min(total, Math.max(1, Math.round(options.columns ?? suggested)))
    const rows = Math.ceil(total / columns)
    const columnFirst = options.direction === 'vertical'

    // index -> 单元格；纵向时按列优先填充
    const cells = nodes.map((_, index) => columnFirst
      ? { col: Math.floor(index / rows), row: index % rows }
      : { col: index % columns, row: Math.floor(index / columns) })

    const colWidths = new Array<number>(columns).fill(0)
    const rowHeights = new Array<number>(rows).fill(0)
    cells.forEach(({ col, row }, i) => {
      colWidths[col] = Math.max(colWidths[col], sizes[i].width)
      rowHeights[row] = Math.max(rowHeights[row], sizes[i].height)
    })

    // 累加各列/行的最大尺寸得到统一网格的起始坐标
    const colX: number[] = []
    const rowY: number[] = []
    let cursorX = 0
    for (let c = 0; c < columns; c++) { colX[c] = cursorX; cursorX += colWidths[c] + gap }
    let cursorY = 0
    for (let r = 0; r < rows; r++) { rowY[r] = cursorY; cursorY += rowHeights[r] + gap }

    return new Map(nodes.map((node, i) => {
      const { col, row } = cells[i]
      const { width, height } = sizes[i]
      return [node.id, {
        x: colX[col] + (colWidths[col] - width) / 2,
        y: rowY[row] + (rowHeights[row] - height) / 2
      }] as [string, Point]
    }))
  }
}

export class CircularLayout implements Layout {
  arrange(data: DiagramData, options: LayoutOptions = {}) {
    const radius = options.spacing ?? Math.max(160, data.nodes.length * 30)
    return new Map(data.nodes.map((node, index) => {
      const angle = (index / Math.max(1, data.nodes.length)) * Math.PI * 2
      const size = nodeSize(node)
      return [node.id, {
        x: radius + Math.cos(angle) * radius - size.width / 2,
        y: radius + Math.sin(angle) * radius - size.height / 2
      }] as [string, Point]
    }))
  }
}
