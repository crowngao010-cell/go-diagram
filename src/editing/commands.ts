import type { AlignMode } from '../core/alignment'
import type { DiagramViewModel } from '../core/DiagramViewModel'
import type { NodeData } from '../model/types'
import { constraintBounds, nodeBounds } from '../model/group'
import { bounds } from '../view/scene'

export type SizeMode = 'width' | 'height' | 'both'
export type Distribution = { mode: 'centers' } | { mode: 'gap'; gap: number }
export type EditCommand =
  | { type: 'align'; mode: AlignMode; reference: string }
  | { type: 'size'; mode: SizeMode; reference: string }
  | ({ type: 'distribute'; axis: 'x' | 'y' } & Distribution)
export type EditResult = { ok: boolean; reason?: string; changed: string[] }

export function planEdit(vm: DiagramViewModel, command: EditCommand,
  measurement: (node: NodeData) => 'both' | 'height' | undefined) {
  const changes = new Map<string, Partial<NodeData>>()
  const reject = (reason: string) => ({ ok: false, reason, changes: new Map<string, Partial<NodeData>>() })
  if (!vm.allowed('editable')) return reject('画布不可编辑')
  const selection = vm.data.nodes.filter(n => vm.selectedNodes.has(n.id))
  const visible = new Set(vm.getVisibleGraph().nodes.map(n => n.id))
  if (selection.some(n => !visible.has(n.id))) return reject('选区包含不可见节点')
  const minimum = command.mode === 'centers' ? 3 : 2
  if (selection.length < minimum) return reject('至少选择 ' + minimum + ' 个节点')

  if (command.type === 'distribute') {
    const axis = command.axis
    const size = axis === 'x' ? 'width' : 'height'
    const items = selection.map(node => ({ node, box: bounds(node) }))
    const anchor = (box: ReturnType<typeof bounds>) =>
      box[axis] + (command.mode === 'centers' ? box[size] / 2 : 0)
    items.sort((a, b) => anchor(a.box) - anchor(b.box))
    let cursor = anchor(items[0].box)
    const step = command.mode === 'gap' ? command.gap :
      (anchor(items[items.length - 1].box) - cursor) / (items.length - 1)
    if (!Number.isFinite(step) || step < 0) return reject('间距必须是非负有限数')
    items.forEach(({ node, box }, i) => {
      if (i && !(command.mode === 'centers' && i === items.length - 1)) {
        changes.set(node.id, { [axis]: node[axis] + cursor - anchor(box) })
      }
      cursor += step + (command.mode === 'gap' ? box[size] : 0)
    })
  } else {
    const ref = selection.find(n => n.id === command.reference)
    if (!ref) return reject('请选择选区内的基准节点')
    for (const node of selection) {
      if (node === ref) continue
      if (command.type === 'size') {
        const { width, height } = nodeBounds(ref)
        changes.set(node.id, command.mode === 'both' ? { width, height } :
          command.mode === 'width' ? { width } : { height })
      } else {
        const mode = command.mode
        const axis = ['left', 'right', 'centerX'].includes(mode) ? 'x' : 'y'
        const size = axis === 'x' ? 'width' : 'height'
        const factor = mode.startsWith('center') ? 0.5 : ['right', 'bottom'].includes(mode) ? 1 : 0
        const a = bounds(ref)
        const b = bounds(node)
        changes.set(node.id, { [axis]: node[axis] + a[axis] - b[axis] + factor * (a[size] - b[size]) })
      }
    }
  }

  for (const node of selection) {
    const patch = changes.get(node.id)
    if (!patch) continue
    const original = nodeBounds(node)
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      if (patch[key] !== undefined && Math.abs(patch[key]! - original[key]) < 1e-8) delete patch[key]
    }
    if (!Object.keys(patch).length) { changes.delete(node.id); continue }
    const action = command.type === 'size' ? 'resizable' : 'movable'
    if (!vm.allowed('editable', node.id) || !vm.allowed(action, node.id)) return reject(node.id + ' 已锁定或权限不足')
    const auto = measurement(node)
    if ((auto && patch.height !== undefined) || (auto === 'both' && patch.width !== undefined)) {
      return reject(node.id + ' 的尺寸由组件自动测量')
    }
    const limit = constraintBounds(vm.data, node.id)
    const box = bounds({ ...node, ...patch })
    if (limit && (box.x < limit.x || box.y < limit.y ||
        box.x + box.width > limit.x + limit.width || box.y + box.height > limit.y + limit.height)) {
      return reject(node.id + ' 超出组合边界')
    }
  }
  return changes.size ? { ok: true, changes, reason: undefined } : reject('选区已经满足要求')
}