import { suite, test, ok, eq, installDOM, flatten, El } from './harness'
import { DiagramRenderer } from '../src/view/DiagramRenderer'
import { DiagramViewModel } from '../src/core/DiagramViewModel'
import { renderers } from '../src/view/registry'
import { themes } from '../src/theme/Theme'
import { renderNode } from '../src/view/nodeRenderer'
import type { DiagramData } from '../src/model/types'

const data = (count = 4): DiagramData => ({
  nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}`, x: i * 200, y: 100, width: 120, height: 60, text: `节点 ${i}` })),
  links: count > 1 ? [{ id: 'l0', from: 'n0', to: 'n1', arrow: 'end', label: '链路' }] : [],
  groups: count > 2 ? [{ id: 'g', label: '组合', nodes: ['n0', 'n1'], padding: 16 }] : []
})

const nodeEls = (svg: El) => flatten(svg).filter(e => e.attrs['data-node-id'] !== undefined || e.dataset.nodeId !== undefined)

suite('增量渲染', () => {
  test('真实 DOM 能力下走增量路径', () => {
    const env = installDOM()
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    ok(r.isIncremental)
    r.render({ x: 0, y: 0 }, 1)
    eq(nodeEls(env.svg).length, 4)
    eq(r.renderStats.incremental, true)
  })
  test('无 replaceChildren 的环境退回全量重建', () => {
    const env = installDOM({ incremental: false })
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    eq(r.isIncremental, false)
    r.render({ x: 0, y: 0 }, 1)
    eq(env.svg.children.length, 2)
    eq(r.renderStats.defsRebuilt, true)
  })
  test('重复渲染复用全部节点 DOM', () => {
    const env = installDOM()
    const vm = new DiagramViewModel(data())
    const r = new DiagramRenderer(env.svg as any, vm)
    r.render({ x: 0, y: 0 }, 1)
    const before = nodeEls(env.svg)
    r.render({ x: 0, y: 0 }, 1)
    const after = nodeEls(env.svg)
    eq(after.length, before.length)
    ok(after.every((el, i) => el === before[i]), 'DOM 节点对象应被复用')
    eq(r.renderStats.reusedNodes, 4)
    eq(r.renderStats.createdNodes, 0)
  })
  test('拖动单个节点只重建该节点，其余 DOM 保持不变', () => {
    const env = installDOM()
    const vm = new DiagramViewModel(data())
    const r = new DiagramRenderer(env.svg as any, vm)
    r.render({ x: 0, y: 0 }, 1)
    const before = nodeEls(env.svg)
    vm.moveNode('n2', 260, 100)
    r.render({ x: 0, y: 0 }, 1)
    const after = nodeEls(env.svg)
    eq(after.length, 4)
    ok(after[0] === before[0] && after[1] === before[1] && after[3] === before[3])
    ok(after[2] !== before[2], '被移动节点应重建')
    eq(r.renderStats.createdNodes, 1)
    eq(r.renderStats.reusedNodes, 3)
  })
  test('根节点 transform 随缩放 / 平移更新且不重建图层', () => {
    const env = installDOM()
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    r.render({ x: 0, y: 0 }, 1)
    const root = env.svg.children[1]
    r.render({ x: 30, y: 40 }, 1.5)
    eq(env.svg.children[1], root)
    eq(root.attrs.transform, 'translate(30 40) scale(1.5)')
  })
  test('defs 仅在主题 / 节点定义变化时重建', () => {
    const env = installDOM()
    const vm = new DiagramViewModel(data())
    const r = new DiagramRenderer(env.svg as any, vm)
    r.render({ x: 0, y: 0 }, 1)
    eq(r.renderStats.defsRebuilt, true)
    r.render({ x: 0, y: 0 }, 1)
    eq(r.renderStats.defsRebuilt, false)
    themes.setActive('dark'); r.render({ x: 0, y: 0 }, 1)
    eq(r.renderStats.defsRebuilt, true)
    themes.setActive('light')
  })
  test('统计包含总数 / 绘制数 / 主题', () => {
    const env = installDOM()
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data(10)))
    r.render({ x: 0, y: 0 }, 1)
    eq(r.renderStats.totalNodes, 10)
    ok(r.renderStats.drawnNodes > 0 && r.renderStats.drawnNodes <= 10)
    eq(r.renderStats.theme, 'light')
  })
  test('视口裁剪只绘制可见节点', () => {
    const env = installDOM()
    const far: DiagramData = {
      nodes: [
        { id: 'near', x: 0, y: 0, width: 100, height: 50 },
        { id: 'far1', x: 9000, y: 9000, width: 100, height: 50 },
        { id: 'far2', x: -9000, y: -9000, width: 100, height: 50 }
      ],
      links: []
    }
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(far))
    r.render({ x: 0, y: 0 }, 1)
    eq(r.renderStats.totalNodes, 3)
    eq(r.renderStats.drawnNodes, 1)
    ok(r.renderStats.culling)
    eq(nodeEls(env.svg).length, 1)
    r.render({ x: 0, y: 0 }, 1, undefined, { cull: false })
    eq(r.renderStats.drawnNodes, 3)
    ok(!r.renderStats.culling)
  })
  test('覆盖层：框选 / 预览线 / 参考线 / 焦点环', () => {
    const env = installDOM()
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    r.render({ x: 0, y: 0 }, 1, {
      marquee: { start: { x: 0, y: 0 }, current: { x: 50, y: 50 } },
      previewLink: { from: { x: 1, y: 1 }, to: { x: 9, y: 9 } },
      guides: [{ axis: 'x', value: 100 }],
      focusNode: 'n1'
    })
    const els = flatten(env.svg)
    ok(els.some(e => e.tag === 'rect' && e.attrs['stroke-dasharray'] === '4 3'), '框选矩形')
    ok(els.some(e => e.attrs['data-guide'] === 'x'), '对齐参考线')
    ok(els.some(e => e.attrs['data-focus-ring'] === 'n1'), '焦点环')
    r.render({ x: 0, y: 0 }, 1)
    ok(!flatten(env.svg).some(e => e.attrs['data-guide']), '参考线已清除')
  })
  test('折叠组合渲染为组合节点', () => {
    const env = installDOM()
    const d = data(); d.groups![0].collapsed = true
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(d))
    r.render({ x: 0, y: 0 }, 1)
    eq(nodeEls(env.svg).length, 3)
    ok(nodeEls(env.svg).some(e => (e.attrs['data-node-id'] ?? e.dataset.nodeId) === 'g'))
  })
  test('自定义渲染器可通过注册表替换', () => {
    const env = installDOM()
    let calls = 0
    renderers.register({
      name: 't:renderer', label: '测试',
      node: (...args) => { calls++; return renderNode(...args) }
    })
    renderers.use('t:renderer')
    const r = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    r.render({ x: 0, y: 0 }, 1)
    ok(calls >= 4)
    renderers.use('default')
    renderers.unregister('t:renderer')
  })
})
