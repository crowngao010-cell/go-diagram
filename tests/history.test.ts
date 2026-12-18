import { suite, test, ok, eq } from './harness'
import { History } from '../src/core/history'
import { DiagramViewModel } from '../src/core/DiagramViewModel'
import type { DiagramData } from '../src/model/types'

const data = (n = 3): DiagramData => ({
  nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}`, x: i * 100, y: i * 40 })),
  links: Array.from({ length: Math.max(0, n - 1) }, (_, i) => ({ id: `l${i}`, from: `n${i}`, to: `n${i + 1}` }))
})

suite('增量历史 History', () => {
  test('无修改时不产生历史', () => {
    const h = new History(data()); h.record(data())
    eq(h.historySize, 0)
  })
  test('单节点移动后 undo / redo 精确还原', () => {
    const h = new History(data())
    const d = data(); h.record(d)
    d.nodes[1].x = 999
    const prev = h.undo(d)!
    eq(prev.nodes[1].x, 100)
    eq(prev.nodes[0].x, 0)
    const next = h.redo(prev)!
    eq(next.nodes[1].x, 999)
    eq(h.historySize, 1)
  })
  test('连续 5 步修改依次撤销', () => {
    const h = new History(data())
    const d = data()
    let current: DiagramData = d
    for (let i = 1; i <= 5; i++) { h.record(current); const c = structuredClone(current); c.nodes[0].x = i * 10; current = c }
    for (let i = 4; i >= 0; i--) {
      current = h.undo(current)!
      eq(current.nodes[0].x, i * 10)
    }
    eq(h.futureSize, 5)
    for (let i = 1; i <= 5; i++) { current = h.redo(current)!; eq(current.nodes[0].x, i * 10) }
  })
  test('新增 / 删除节点可撤销且顺序保持', () => {
    const h = new History(data())
    const d = data(); h.record(d)
    d.nodes.push({ id: 'extra', x: 500, y: 500 })
    d.links.push({ id: 'lx', from: 'n2', to: 'extra' })
    const back = h.undo(d)!
    eq(back.nodes.length, 3)
    eq(back.links.length, 2)
    eq(back.nodes.map(n => n.id).join(','), 'n0,n1,n2')
    const again = h.redo(back)!
    eq(again.nodes.length, 4)
  })
  test('新修改清空 redo 栈', () => {
    const h = new History(data())
    const d = data(); h.record(d); d.nodes[0].x = 50
    const prev = h.undo(d)!
    eq(h.futureSize, 1)
    h.record(prev)
    eq(h.futureSize, 0)
  })
  test('reset 清空历史并重置检查点', () => {
    const h = new History(data()); const d = data(); h.record(d); d.nodes[0].x = 7
    eq(h.historySize, 1)
    h.reset(d)
    eq(h.historySize, 0)
    eq(h.futureSize, 0)
  })
  test('大图 50 次拖拽的历史内存远小于全量快照', () => {
    const big = data(1000)
    const fullBytes = JSON.stringify(big).length * 50
    let current = big
    const h = new History(big, () => current)
    for (let i = 0; i < 50; i++) {
      h.record(current)
      const next = structuredClone(current)
      next.nodes[i].x += 3
      current = next
    }
    eq(h.historySize, 50)
    ok(h.stats.bytes < fullBytes / 20, `增量 ${h.stats.bytes} 应远小于全量 ${fullBytes}`)
    ok(h.stats.checkpointBytes > 0)
    let restored: DiagramData = current
    for (let i = 0; i < 50; i++) restored = h.undo(restored)!
    eq(restored.nodes[0].x, 0)
    eq(restored.nodes[49].x, 4900)
  })
  test('stats 反映 history / redo 条目数', () => {
    const h = new History(data()); const d = data(); h.record(d); d.nodes[0].x = 9
    const prev = h.undo(d)!
    ok(h.stats.entries === 1 && h.stats.redoEntries === 1)
    h.redo(prev)
    ok(h.stats.redoEntries === 0)
  })
})

suite('ViewModel 增量历史集成', () => {
  test('事务内多次移动只入一条历史', () => {
    const vm = new DiagramViewModel(data())
    vm.selectNode('n0')
    vm.beginTransaction()
    vm.translateNodes({ x: 5, y: 0 }); vm.translateNodes({ x: 5, y: 0 }); vm.translateNodes({ x: 5, y: 0 })
    vm.endTransaction()
    eq(vm.historySize, 1)
    eq(vm.getNode('n0')!.x, 15)
  })
  test('undo / redo 保留整图坐标与连线', () => {
    const vm = new DiagramViewModel(data())
    vm.moveNode('n1', 777, 0)
    vm.undo()
    eq(vm.getNode('n1')!.x, 100)
    eq(vm.data.links.length, 2)
    vm.redo()
    eq(vm.getNode('n1')!.x, 777)
  })
  test('空手势不污染历史', () => {
    const vm = new DiagramViewModel(data())
    vm.beginTransaction(); vm.translateNodes({ x: 0, y: 0 }); vm.endTransaction()
    eq(vm.historySize, 0)
  })
  test('historyStats 暴露字节统计', () => {
    const vm = new DiagramViewModel(data())
    vm.moveNode('n0', 12, 0)
    ok(vm.historyStats.entries === 1 && vm.historyStats.bytes > 0)
  })
})
