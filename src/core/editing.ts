import type { Diagram } from './Diagram'
import type { LinkData, NodeData, Point } from '../model/types'
import { nodeBounds, portPoint, rotatePoint } from '../model/types'
import { nodeCenter, svgElement } from '../view/geometry'

function normalize(keys: string) {
  return keys.toLowerCase().replace(/meta|cmd|control/g, 'ctrl').split('+').sort().join('+')
}

export class Shortcuts {
  private commands = new Map<string, () => void>()

  register(keys: string, action: () => void) {
    const key = normalize(keys)
    this.commands.set(key, action)
    return () => {
      if (this.commands.get(key) === action) this.commands.delete(key)
    }
  }

  run(event: KeyboardEvent) {
    const keys = [event.ctrlKey || event.metaKey ? 'ctrl' : '', event.shiftKey ? 'shift' : '',
      event.altKey ? 'alt' : '', event.key].filter(Boolean)
    const action = this.commands.get(normalize(keys.join('+')))
    if (!action) return false
    action()
    return true
  }
}

export function transformNodes(nodes: NodeData[], base: NodeData, handle: string,
  start: Point, current: Point, proportional = false, symmetric = false) {
  const center = nodeCenter(base)
  const result = new Map<string, Partial<NodeData>>()
  if (handle === 'rotate') {
    const bearing = (p: Point) => Math.atan2(p.y - center.y, p.x - center.x)
    const delta = (bearing(current) - bearing(start)) * 180 / Math.PI
    const angle = proportional ? Math.round(delta / 15) * 15 : delta
    for (const node of nodes) {
      const p = rotatePoint(nodeCenter(node), center, angle)
      const { width, height } = nodeBounds(node)
      result.set(node.id, { angle: (node.angle ?? 0) + angle, x: p.x - width / 2, y: p.y - height / 2 })
    }
    return result
  }
  const angle = base.angle ?? 0
  const a = rotatePoint(start, center, -angle)
  const b = rotatePoint(current, center, -angle)
  const { width, height } = nodeBounds(base)
  const dx = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0
  const dy = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0
  const factor = symmetric ? 2 : 1
  let sx = Math.max(24 / width, 1 + dx * (b.x - a.x) * factor / width)
  let sy = Math.max(20 / height, 1 + dy * (b.y - a.y) * factor / height)
  if (proportional) sx = sy = Math.max(24 / width, 20 / height, Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy)
  const pivot = {
    x: center.x - (symmetric ? 0 : dx * width / 2),
    y: center.y - (symmetric ? 0 : dy * height / 2)
  }
  for (const node of nodes) {
    const local = rotatePoint(nodeCenter(node), center, -angle)
    const p = rotatePoint({
      x: pivot.x + (local.x - pivot.x) * sx,
      y: pivot.y + (local.y - pivot.y) * sy
    }, center, angle)
    const size = nodeBounds(node)
    const w = Math.max(24, size.width * sx)
    const h = Math.max(20, size.height * sy)
    result.set(node.id, { width: w, height: h, x: p.x - w / 2, y: p.y - h / 2 })
  }
  return result
}

type Gesture = {
  move(p: Point, event: PointerEvent): void
  finish(commit: boolean): void
}

export function bindEditing(diagram: Diagram<any, any>, svg: SVGSVGElement, interrupt: () => void) {
  const vm = diagram.viewModel
  const world = (event: MouseEvent) => diagram.clientToWorld(event.clientX, event.clientY)
  let active: Gesture | undefined
  let pointer = -1
  let seq = 0
  svg.setAttribute('tabindex', '0')
  svg.setAttribute('data-diagram-root', '')
  svg.style.touchAction = 'none'

  function connect(link: LinkData, side: 'from' | 'to', existing: boolean): Gesture {
    const other = side === 'from' ? 'to' : 'from'
    const node = vm.getNode(link[other])!
    const port = node.ports?.find(p => p.id === link[other + 'Port' as 'fromPort' | 'toPort'])
    const origin = port ? portPoint(node, port) : nodeCenter(node)
    let candidate: LinkData | undefined
    const preview = svgElement('line', { 'pointer-events': 'none', 'stroke-width': '2', 'stroke-dasharray': '6 4' })
    svg.style.cursor = 'crosshair'
    return {
      move(p) {
        let closest = 16 / diagram.view.scale
        let end = p
        candidate = undefined
        for (const target of vm.getVisibleGraph().nodes) {
          for (const item of target.ports ?? []) {
            const pos = portPoint(target, item)
            const distance = Math.hypot(pos.x - p.x, pos.y - p.y)
            if (distance > closest) continue
            const next = { ...link, [side]: target.id, [side + 'Port']: item.id }
            if (!vm.canConnect(next)) continue
            closest = distance
            candidate = next
            end = pos
          }
          const box = nodeBounds(target)
          if (!candidate && (diagram.autoPorts || !target.ports?.length) && p.x >= box.x && p.y >= box.y &&
              p.x <= box.x + box.width && p.y <= box.y + box.height) {
            const next = { ...link, [side]: target.id, [side + 'Port']: undefined }
            if (diagram.autoPorts) {
              candidate = diagram.resolveLink(next)
              const portId = side === 'from' ? candidate?.fromPort : candidate?.toPort
              const hit = target.ports?.find(item => item.id === portId)
              if (hit) end = portPoint(target, hit)
            } else if (vm.canConnect(next)) candidate = next
          }
        }
        const { scale, offset } = diagram.view
        preview.setAttribute('transform', `translate(${offset.x} ${offset.y}) scale(${scale})`)
        preview.setAttribute('stroke', candidate ? '#059669' : '#64748b')
        for (const [key, value] of Object.entries({ x1: origin.x, y1: origin.y, x2: end.x, y2: end.y })) {
          preview.setAttribute(key, String(value))
        }
        svg.appendChild(preview)
      },
      finish(commit) {
        preview.remove()
        if (!commit || !candidate) return
        if (existing) vm.updateLink(link.id, candidate)
        else vm.addLink(candidate)
      }
    }
  }

  function begin(event: PointerEvent): Gesture | undefined {
    const target = event.target as Element
    if (!target?.getAttribute) return
    const node = vm.getNode(target.closest('[data-node-id]')?.getAttribute('data-node-id') ?? '')
    const link = vm.getLink(target.getAttribute('data-link-id') ?? '')
    const port = target.getAttribute('data-port')
    const bend = target.getAttribute('data-bend')
    const handle = target.getAttribute('data-transform')
    const start = world(event)
    if (node && port) {
      if (!vm.allowed('linkable', node.id)) return
      const input = node.ports?.find(p => p.id === port)?.direction === 'in'
      while (vm.getLink('edge-' + ++seq)) { /* skip imported ids */ }
      return connect({
        id: 'edge-' + seq, arrow: 'end',
        from: input ? '' : node.id, to: input ? node.id : '',
        fromPort: input ? undefined : port, toPort: input ? port : undefined
      }, input ? 'from' : 'to', false)
    }
    if (link && bend !== null) {
      if (!vm.allowed('relinkable', link.id)) return
      if (bend === 'from' || bend === 'to') return connect(link, bend, true)
      const points = link.points?.slice() ?? []
      if (event.altKey) {
        points.splice(Number(bend), 1)
        vm.updateLink(link.id, { points })
        return { move() {}, finish() {} }
      }
      vm.beginTransaction()
      return {
        move(p) {
          const next = points.slice()
          next[Number(bend)] = p
          vm.updateLink(link.id, { points: next })
        },
        finish(commit) {
          if (!commit) vm.updateLink(link.id, { points })
          vm.endTransaction()
        }
      }
    }
    if (node && handle) {
      const action = handle === 'rotate' ? 'rotatable' : 'resizable'
      if (!vm.allowed(action, node.id)) return
      const nodes = structuredClone(vm.data.nodes.filter(n => vm.selectedNodes.has(n.id) && vm.allowed(action, n.id)))
      const base = nodes.find(n => n.id === node.id)!
      vm.beginTransaction()
      svg.style.cursor = handle === 'rotate' ? 'move' : handle + '-resize'
      return {
        move(p, e) {
          vm.updateNodes(transformNodes(nodes, base, handle, start, p, e.shiftKey, e.altKey))
        },
        finish(commit) {
          if (!commit) vm.updateNodes(new Map(nodes.map(n => [n.id, {
            width: n.width, height: n.height, angle: n.angle, x: n.x, y: n.y
          }])))
          vm.endTransaction()
        }
      }
    }
  }

  function down(event: PointerEvent) {
    if (event.button !== 0) return
    if ((event.target as Element)?.closest?.('[data-node-id]') ||
        (event.target as Element)?.closest?.('[data-group-handle]')) interrupt()
    svg.focus?.({ preventScroll: true })
    if (!active) {
      active = begin(event)
      pointer = event.pointerId
    }
    if (!active) return
    event.stopImmediatePropagation()
    event.preventDefault()
    svg.setPointerCapture?.(pointer)
  }
  function move(event: PointerEvent) {
    if (active && event.pointerId === pointer) active.move(world(event), event)
  }
  function finish(commit: boolean) {
    const gesture = active
    if (!gesture) return
    active = undefined
    svg.style.cursor = 'grab'
    if (svg.hasPointerCapture?.(pointer)) svg.releasePointerCapture(pointer)
    gesture.finish(commit)
  }
  function up(event: PointerEvent) {
    if (!active || pointer !== event.pointerId) return
    if (event.type === 'pointerup') move(event)
    finish(event.type === 'pointerup')
  }
  function key(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229) return
    if (active) {
      if (event.key === 'Escape') finish(false)
      event.preventDefault()
    } else if (diagram.shortcuts.run(event)) event.preventDefault()
  }
  function edit(event: MouseEvent) {
    const target = event.target as Element
    const link = vm.getLink(target.getAttribute('data-link-id') ?? '')
    const id = target.closest('[data-node-id]')?.getAttribute('data-node-id')
    const node = id && vm.getNode(id)
    if (target.closest('[data-group-toggle], [data-transform], [data-port], [data-bend]')) return
    if (link && !event.shiftKey) {
      if (!vm.allowed('relinkable', link.id)) return
      const p = world(event)
      const route = diagram.getLinkRoute(link.id)
      const path = route.kind === 'cubic' ? [route.points[0], route.points[3]] : route.points
      const points = path.slice(1, -1)
      let best = Infinity
      let index = 0
      for (let i = 1; i < path.length; i++) {
        const a = path[i-1], b = path[i]
        const dx = b.x - a.x, dy = b.y - a.y
        const t = Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)))
        const distance = Math.hypot(p.x-a.x-t*dx, p.y-a.y-t*dy)
        if (distance < best) { best = distance; index = i-1 }
      }
      points.splice(index, 0, p)
      vm.updateLink(link.id, { points })
    } else if (link) {
      const label = typeof link.label === 'string' ? { text: link.label } : link.label
      const text = window.prompt('连线文字', label?.text ?? '')
      if (text !== null) vm.updateLink(link.id, { label: { ...label, text } })
    } else if (node) {
      const text = window.prompt('节点文字', node.text ?? node.id)
      if (text !== null) vm.updateNode(node.id, { text })
    }
  }
  const cancel = () => finish(false)
  svg.addEventListener('pointerdown', down, true)
  svg.addEventListener('pointermove', move)
  svg.addEventListener('pointerup', up)
  svg.addEventListener('pointercancel', up)
  svg.addEventListener('lostpointercapture', cancel)
  svg.addEventListener('keydown', key)
  svg.addEventListener('dblclick', edit)
  return () => {
    cancel()
    svg.removeEventListener('pointerdown', down, true)
    svg.removeEventListener('pointermove', move)
    svg.removeEventListener('pointerup', up)
    svg.removeEventListener('pointercancel', up)
    svg.removeEventListener('lostpointercapture', cancel)
    svg.removeEventListener('keydown', key)
    svg.removeEventListener('dblclick', edit)
  }
}
