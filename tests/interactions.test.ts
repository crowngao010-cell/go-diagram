import { suite, test, ok, eq, installDOM, El, DomEnv } from './harness'
import { bindInteractions, InteractionHost } from '../src/core/interactions'
import { DiagramViewModel } from '../src/core/DiagramViewModel'
import { tools } from '../src/view/registry'
import type { DiagramData } from '../src/model/types'

const base = (): DiagramData => ({
  nodes: [
    { id: 'a', x: 0, y: 0, width: 100, height: 50 },
    { id: 'b', x: 300, y: 0, width: 100, height: 50 },
    { id: 'c', x: 600, y: 0, width: 100, height: 50 }
  ],
  links: [{ id: 'ab', from: 'a', to: 'b' }],
  groups: [{ id: 'g', label: '组', nodes: ['a', 'b'], padding: 20 }]
})

type Rig = {
  env: DomEnv
  vm: DiagramViewModel
  host: any
  guides: any[]
  zoomCalls: any[]
  focusCalls: number
  toggles: string[]
  dispose: () => void
}

function rig(options: { pointer?: boolean; alignment?: any } = {}): Rig {
  const env = installDOM()
  if (options.pointer) (globalThis as any).PointerEvent = class {}
  else delete (globalThis as any).PointerEvent
  const vm = new DiagramViewModel(base())
  const guides: any[] = []
  const zoomCalls: any[] = []
  const toggles: string[] = []
  let focusCalls = 0
  let offset = { x: 0, y: 0 }
  let scale = 1
  const host: any = {
    svg: env.svg,
    getScale: () => scale,
    setScale: (v: number) => { scale = v },
    getOffset: () => offset,
    setOffset: (p: any) => { offset = p },
    point: (e: any) => ({ x: e.clientX, y: e.clientY }),
    render: () => {},
    undo: () => vm.undo(), redo: () => vm.redo(),
    selectNode: (id: string, add: boolean) => vm.selectNode(id, add),
    selectLink: (id: string, add: boolean) => vm.selectLink(id, add),
    selectNodes: (ids: string[], add: boolean) => vm.select(ids, add),
    clearSelection: () => vm.clearSelection(),
    selectAll: () => vm.selectAll(),
    selectedNodeIds: () => [...vm.selectedNodes],
    getNodeBox: (id: string) => {
      const n = vm.getNode(id)
      return n ? { x: n.x, y: n.y, width: n.width ?? 140, height: n.height ?? 60 } : undefined
    },
    allNodeBoxes: () => vm.data.nodes.map(n => ({ id: n.id, x: n.x, y: n.y, width: n.width ?? 140, height: n.height ?? 60 })),
    beginTransaction: () => vm.beginTransaction(), endTransaction: () => vm.endTransaction(),
    translateNodes: (d: any) => vm.translateNodes(d),
    translateGroup: (id: string, d: any) => vm.translateGroup(id, d),
    removeSelected: () => vm.removeSelected(),
    copySelected: () => vm.copySelection(), cutSelected: () => vm.cutSelection(), paste: () => {},
    canLink: (f: string, t: string) => vm.canLink(f, t),
    addLink: (f: string, t: string) => vm.addLink({ id: `new-${f}-${t}`, from: f, to: t }),
    nodeAt: () => null,
    showContextMenu: () => {},
    alignment: () => options.alignment ?? { enabled: false, gridSize: 20, threshold: 6, showGuides: true },
    showGuides: (g: any[]) => { guides.length = 0; guides.push(...g) },
    zoomAt: (s: number, x: number, y: number) => zoomCalls.push([s, x, y]),
    toggleGroup: (id: string) => toggles.push(id),
    moveSelectionBy: (d: any) => { vm.beginTransaction(); vm.translateNodes(d); vm.endTransaction() },
    focusSelection: () => { focusCalls++ }
  }
  const dispose = bindInteractions(host as InteractionHost)
  return { env, vm, host, guides, zoomCalls, toggles, dispose, get focusCalls() { return focusCalls } }
}

const fire = (map: Record<string, any[]>, type: string, event: any) => {
  for (const fn of map[type] ?? []) fn(event)
}
const svgFire = (r: Rig, type: string, event: any) => fire(r.env.svg.listeners as any, type, event)
const winFire = (r: Rig, type: string, event: any) => fire(r.env.windowListeners as any, type, event)
const evt = (extra: any = {}) => ({
  button: 0, clientX: 0, clientY: 0, shiftKey: false, ctrlKey: false, metaKey: false,
  preventDefault() {}, ...extra
})
const el = (attrs: Record<string, string>) => { const e = new El('rect'); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e }

suite('交互：鼠标与对齐', () => {
  test('拖节点受组合边界约束且一次手势一条历史', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({ target: el({ 'data-node-id': 'a' }) }))
    winFire(r, 'mousemove', evt({ clientX: 9999, clientY: 9999 }))
    winFire(r, 'mouseup', evt({ clientX: 9999, clientY: 9999 }))
    eq(r.vm.getNode('a')!.x, 320)
    eq(r.vm.historySize, 1)
    r.dispose()
  })
  test('网格吸附把坐标落在网格上并输出参考线', () => {
    const r = rig({ alignment: { enabled: true, gridSize: 20, threshold: 6, showGuides: true } })
    svgFire(r, 'mousedown', evt({ target: el({ 'data-node-id': 'c' }) }))
    winFire(r, 'mousemove', evt({ clientX: 47, clientY: 33 }))
    winFire(r, 'mouseup', evt({ clientX: 47, clientY: 33 }))
    eq(r.vm.getNode('c')!.x, 640)
    eq(r.vm.getNode('c')!.y, 40)
    ok(r.guides.length === 0, 'mouseup 后参考线清空')
    r.dispose()
  })
  test('拖组合边框整组移动', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({ target: el({ 'data-group-handle': 'g' }) }))
    winFire(r, 'mousemove', evt({ clientX: 60, clientY: 20 }))
    winFire(r, 'mouseup', evt({ clientX: 60, clientY: 20 }))
    eq(r.vm.getNode('a')!.x, 60)
    eq(r.vm.getGroupBounds('g')!.x, 40)
    r.dispose()
  })
  test('组合右上角快捷按钮单击切换折叠，且不触发拖动', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({ target: el({ 'data-group-switch': 'g' }) }))
    eq(r.toggles.join(','), 'g')
    winFire(r, 'mousemove', evt({ clientX: 80, clientY: 40 }))
    eq(r.host.getOffset().x, 0, '按钮点击不进入画布平移')
    winFire(r, 'mouseup', evt({ clientX: 80, clientY: 40 }))
    r.dispose()
  })
  test('框选改为包围盒相交判定', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({ shiftKey: true }))
    winFire(r, 'mousemove', evt({ shiftKey: true, clientX: 120, clientY: 40 }))
    winFire(r, 'mouseup', evt({ shiftKey: true, clientX: 120, clientY: 40 }))
    // a(0~100) 与框相交，b(300~400) 不相交（中心点判定也不会选中 b，但 a 只露出一角也应选中）
    eq(r.vm.selection.nodes.join(','), 'a')
    r.dispose()
  })
  test('左键拖空白平移画布', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({}))
    winFire(r, 'mousemove', evt({ clientX: 100, clientY: 50 }))
    eq(r.host.getOffset().x, 100)
    winFire(r, 'mouseup', evt({ clientX: 100, clientY: 50 }))
    r.dispose()
  })
  test('滚轮缩放走 zoomAt 锚点', () => {
    const r = rig()
    svgFire(r, 'wheel', evt({ deltaY: -100, clientX: 200, clientY: 100 }))
    ok(r.zoomCalls.length === 1)
    ok(r.zoomCalls[0][0] > 1)
    r.dispose()
  })
  test('键盘方向键移动选中节点，Home 聚焦', () => {
    const r = rig()
    r.vm.selectNode('c')
    winFire(r, 'keydown', { key: 'ArrowRight', shiftKey: false, ctrlKey: false, metaKey: false, target: null, preventDefault() {} })
    eq(r.vm.getNode('c')!.x, 610)
    winFire(r, 'keydown', { key: 'Home', shiftKey: false, ctrlKey: false, metaKey: false, target: null, preventDefault() {} })
    eq(r.focusCalls, 1)
    r.dispose()
  })
  test('Ctrl+Z / Ctrl+Y 撤销重做', () => {
    const r = rig()
    r.vm.moveNode('c', 700, 0)
    winFire(r, 'keydown', { key: 'z', ctrlKey: true, metaKey: false, shiftKey: false, target: null, preventDefault() {} })
    eq(r.vm.getNode('c')!.x, 600)
    winFire(r, 'keydown', { key: 'y', ctrlKey: true, metaKey: false, shiftKey: false, target: null, preventDefault() {} })
    eq(r.vm.getNode('c')!.x, 700)
    r.dispose()
  })
  test('双击组合标题折叠', () => {
    const r = rig()
    svgFire(r, 'dblclick', evt({ target: el({ 'data-group-toggle': 'g' }) }))
    eq(r.toggles.join(','), 'g')
    r.dispose()
  })
  test('Escape 清理事务与选择', () => {
    const r = rig()
    svgFire(r, 'mousedown', evt({ target: el({ 'data-node-id': 'a' }) }))
    winFire(r, 'keydown', { key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, target: null, preventDefault() {} })
    eq(r.vm.selection.nodes.length, 0)
    r.dispose()
  })
})

suite('交互：PointerEvent / 工具', () => {
  test('pointerdown/move/up 完成拖拽', () => {
    const r = rig({ pointer: true })
    ok(!!r.env.svg.listeners['pointerdown'])
    svgFire(r, 'pointerdown', evt({ pointerId: 1, target: el({ 'data-node-id': 'c' }) }))
    winFire(r, 'pointermove', evt({ pointerId: 1, clientX: 80, clientY: 0 }))
    winFire(r, 'pointerup', evt({ pointerId: 1, clientX: 80, clientY: 0 }))
    eq(r.vm.getNode('c')!.x, 680)
    r.dispose(); delete (globalThis as any).PointerEvent
  })
  test('PointerEvent 原型 getter 不丢失坐标（真实浏览器行为）', () => {
    const r = rig({ pointer: true })
    class DomLikeEvent {
      target: any = null
      constructor(private init: any) {}
      get button() { return 0 }
      get clientX() { return this.init.clientX }
      get clientY() { return this.init.clientY }
      get shiftKey() { return false }
      get ctrlKey() { return false }
      get metaKey() { return false }
      preventDefault() {}
    }
    const down = new DomLikeEvent({ clientX: 10, clientY: 10 })
    down.target = el({ 'data-node-id': 'c' })
    svgFire(r, 'pointerdown', { ...down, pointerId: 7, target: down.target, clientX: 10, clientY: 10 })
    // 用原型 getter 版本直接触发，验证 normalize 显式取字段
    winFire(r, 'pointermove', Object.assign(Object.create(DomLikeEvent.prototype), { init: { clientX: 90, clientY: 20 }, pointerId: 7 }))
    winFire(r, 'pointerup', Object.assign(Object.create(DomLikeEvent.prototype), { init: { clientX: 90, clientY: 20 }, pointerId: 7 }))
    eq(r.vm.getNode('c')!.x, 680)
    r.dispose(); delete (globalThis as any).PointerEvent
  })
  test('双指缩放触发 zoomAt', () => {
    const r = rig({ pointer: true })
    svgFire(r, 'pointerdown', evt({ pointerId: 1, clientX: 100, clientY: 100, target: new El('svg') }))
    svgFire(r, 'pointerdown', evt({ pointerId: 2, clientX: 300, clientY: 100, target: new El('svg') }))
    winFire(r, 'pointermove', evt({ pointerId: 2, clientX: 500, clientY: 100 }))
    ok(r.zoomCalls.length >= 1)
    ok(r.zoomCalls[0][0] > 1)
    r.dispose(); delete (globalThis as any).PointerEvent
  })
  test('自定义工具可接管事件', () => {
    const r = rig()
    let hits = 0
    tools.register({ name: 't:tool', onDown: () => { hits++; return true }, onMove: () => { hits++; return true } })
    tools.setActive('t:tool')
    svgFire(r, 'mousedown', evt({ target: el({ 'data-node-id': 'a' }) }))
    winFire(r, 'mousemove', evt({ clientX: 10, clientY: 10 }))
    eq(hits, 2)
    eq(r.vm.getNode('a')!.x, 0)
    tools.setActive(undefined); tools.unregister('t:tool')
    r.dispose()
  })
})
