/**
 * 500 节点性能基准（tests/bench.ts，由 scripts/run-tests.mjs 打包后 Node 执行）。
 * 覆盖：加载 / 首帧渲染 / 视口裁剪 / 增量重绘 / 布局 / 历史 / 交互手势 / 快照 / overview。
 * 用 DOM mock 测量纯计算与 DOM 构建耗时，阈值宽松但能捕获数量级退化。
 */
import { readFileSync } from 'node:fs'
import { installDOM, El, ok, eq } from './harness'
import { Diagram } from '../src/core/Diagram'
import { Overview } from '../src/view/overview'
import { layouts } from '../src/layout/Layout'

type Row = { name: string; ms: number; detail: string }
const rows: Row[] = []
const now = () => performance.now()
const measure = (name: string, detail: string, fn: () => void): number => {
  const start = now()
  fn()
  const ms = now() - start
  rows.push({ name, ms, detail })
  return ms
}

const raw = JSON.parse(readFileSync('public/data/bench-500.json', 'utf-8'))
const data = { nodes: raw.nodes, links: raw.links, groups: raw.groups }
eq(data.nodes.length, 500, '基准数据 500 节点')

const env = installDOM()
const diagram = new Diagram('#diagram', data)
const stats0 = diagram.renderStats
ok(stats0.totalNodes === 500)
ok(stats0.drawnNodes < 500, `首帧应触发视口裁剪（绘制 ${stats0.drawnNodes}）`)
ok(stats0.incremental === true, '走增量渲染路径')

// 1. 首帧与裁剪
const first = measure('首帧渲染（含裁剪）', `${stats0.drawnNodes}/500 节点`, () => diagram.setCulling(true))
const fullRender = measure('全图重绘（关闭裁剪）', '500 节点 / 549 连线', () => diagram.setCulling(false))
const cullRender = measure('裁剪后重绘', '仅视口内节点', () => diagram.setCulling(true))

// 2. 增量重绘：移动一个节点只重建 1 个 DOM
const reused = measure('移动单节点增量重绘', 'createdNodes 应为 1', () => diagram.updateNode('n1', { x: 240 }))
eq(diagram.renderStats.createdNodes, 1, '增量渲染只重建被改节点')
ok(diagram.renderStats.reusedNodes > 0, '其余可见节点复用 DOM')

// 3. 布局
const gridMs = measure('Grid 布局 500 节点', 'layouts.arrange', () => layouts.arrange('grid', data, { spacing: 60 }))
const concentricMs = measure('同心圆布局 500 节点', '按度数分环', () => layouts.arrange('concentric', data, { ringBy: 'degree', spacing: 160 }))
const treeMs = measure('Tree 布局 500 节点', 'DAG 分层', () => layouts.arrange('tree', data, { spacing: 40 }))

// 4. 历史：50 次手势
let historyMs = 0
measure('50 次增量历史手势', '增量补丁', () => {
  const start = now()
  for (let i = 0; i < 50; i++) diagram.viewModel.moveNode('n2', 100 + i, 40)
  historyMs = now() - start
})
void historyMs
const hist = diagram.historyStats
ok(hist.entries >= 1 && hist.bytes > 0, '历史统计可用')

// 5. 交互手势：模拟 pointer 拖拽（PointerEvent 存在时绑定 pointer 事件）
;(globalThis as any).PointerEvent = class {}
const env2 = installDOM()
const d2 = new Diagram('#diagram', { nodes: [{ id: 'a', x: 0, y: 0, width: 100, height: 50 }], links: [] })
const fire = (map: Record<string, any[]>, type: string, event: any) => {
  for (const fn of map[type] ?? []) fn(event)
}
const evt = (extra: any = {}) => ({ button: 0, clientX: 0, clientY: 0, shiftKey: false, preventDefault() {}, ...extra })
const nodeEl = new El('rect'); nodeEl.setAttribute('data-node-id', 'a')
const realSvg = (env2.document.querySelector('#diagram') as El).children[0]
const gestureMs = measure('交互手势（pointerdown/move/up）', '30 帧拖拽', () => {
  fire(realSvg.listeners as any, 'pointerdown', evt({ pointerId: 1, target: nodeEl }))
  for (let i = 1; i <= 30; i++) {
    fire(env2.windowListeners as any, 'pointermove', evt({ pointerId: 1, clientX: i * 3, clientY: i * 2 }))
  }
  fire(env2.windowListeners as any, 'pointerup', evt({ pointerId: 1, clientX: 90, clientY: 60 }))
})
eq(d2.viewModel.getNode('a')!.x, 90, '拖拽坐标正确')
eq(d2.historySize, 1, '一次手势一条历史')
d2.destroy()
delete (globalThis as any).PointerEvent

// 6. 快照与 overview
const snapMs = measure('完整快照序列化', '500 节点', () => diagram.toSnapshot())
void snapMs
const overviewBox = new El('div')
const overview = new Overview(diagram, overviewBox as any, { interactive: false })
const overviewMs = measure('Overview 缩略图重绘', '500 个缩略节点', () => overview.refresh())
overview.destroy()

// 7. 阈值：DOM mock 下的耗时上限，超出说明出现数量级退化
const cap: Record<string, number> = {
  '全图重绘（关闭裁剪）': 1500,
  '裁剪后重绘': 200,
  '移动单节点增量重绘': 300,
  'Grid 布局 500 节点': 800,
  '同心圆布局 500 节点': 800,
  'Tree 布局 500 节点': 1500,
  '50 次增量历史手势': 800,
  '交互手势（pointerdown/move/up）': 800,
  '完整快照序列化': 400,
  'Overview 缩略图重绘': 400
}
console.log('\n==== 500 节点性能基准（DOM mock / Node） ====')
for (const row of rows) {
  console.log(`${row.ms.toFixed(1).padStart(9)} ms  ${row.name.padEnd(30)} ${row.detail}`)
}
const breaches = rows.filter(r => cap[r.name] !== undefined && r.ms > cap[r.name])
if (breaches.length) {
  console.log('\n超出阈值：' + breaches.map(r => `${r.name} ${r.ms.toFixed(1)}ms > ${cap[r.name]}ms`).join('; '))
  process.exitCode = 1
} else {
  console.log(`\n全部 ${rows.filter(r => cap[r.name]).length} 项在阈值内 · 首帧 ${first.toFixed(1)}ms 统计读取 · 裁剪绘制 ${stats0.drawnNodes}/500 · 历史 ${hist.entries} 条/${hist.bytes}B · overview ${overviewMs.toFixed(1)}ms`)
}
diagram.destroy()
