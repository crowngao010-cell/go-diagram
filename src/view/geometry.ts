import { NodeData, Point, DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from '../model/types'
import { shapeBoundaryPoint } from './shape'

export const NS = 'http://www.w3.org/2000/svg'
export const DEFAULT_W = DEFAULT_NODE_WIDTH
export const DEFAULT_H = DEFAULT_NODE_HEIGHT

export const safeId = (id: string) => id.replace(/[^\w-]/g, '_')

export function nodeCenter(node: NodeData): Point {
  return { x: node.x + (node.width ?? DEFAULT_W) / 2, y: node.y + (node.height ?? DEFAULT_H) / 2 }
}

/** 求节点中心指向 toward 的射线与节点形状边界的交点，让连线贴在节点边缘。 */
export function boundaryPoint(node: NodeData, toward: Point): Point {
  return shapeBoundaryPoint(node, toward)
}

/** 把线段沿法线方向平移 offset 像素，用于双线 / 多线线型。 */
export function offsetSegment(start: Point, end: Point, offset: number): { start: Point; end: Point } {
  if (offset === 0) return { start, end }
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1
  const nx = -dy / length
  const ny = dx / length
  return {
    start: { x: start.x + nx * offset, y: start.y + ny * offset },
    end: { x: end.x + nx * offset, y: end.y + ny * offset }
  }
}

/** 粗略估算文字宽度，中文按一字一个字号，其余按 0.6 字号。 */
export function textWidth(text: string, fontSize: number): number {
  return [...text].reduce((sum, char) => sum + (/[\u2e80-\uffff]/.test(char) ? fontSize : fontSize * 0.6), 0)
}

/** 创建 SVG 元素并按需设置属性。 */
export function svgElement(tag: string, attrs: Record<string, string> = {}): SVGElement {
  const element = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
  return element
}
