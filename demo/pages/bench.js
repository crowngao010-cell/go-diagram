// 性能页：500 节点基准数据、渲染 / 布局 / 历史性能测试与交互流程自检
import { layouts } from '/src/index.ts'
import { createDemoPage } from '../kit.js'
import { snapshot, initIcons } from '../data.js'

const SIZES = [100, 500, 1000, 5000]
const toolbar = `
  <span class="group-title">基准数据</span>
  <select id="benchSize">${SIZES.map(n => `<option value="${n}" ${n === 500 ? 'selected' : ''}>${n} 节点</option>`).join('')}</select>
  <button id="loadBench" class="primary">加载数据</button>
  <span class="divider"></span><span class="group-title">性能测试</span>
  <button id="benchRender">20 次全量重绘</button>
  <button id="benchLayout">布局耗时</button>
  <button id="benchHistory">50 次拖拽历史</button>
  <button id="benchInteraction">交互流程自检</button>
  <button id="runAll">一键跑全部</button>
  <span class="divider"></span><button id="toggleCulling">开关视口裁剪</button>
  <button id="fit">适应画布</button>`

createDemoPage({
  page: 'bench', title: '500 节点性能', layout: 'grid', layoutOptions: { spacing: 60 },
  hint: '增量渲染 + 视口裁剪 + 增量历史；本页可实测耗时并自检交互流程',
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    const time = (fn) => { const t = performance.now(); fn(); return performance.now() - t }
    let culling = true

    const loadBench = async () => {
      const count = Number(el('benchSize').value)
      setStatus(`正在请求 /data/bench-${count}.json ...`)
      try {
        const payload = await diagram.loadFromURL(`${import.meta.env.BASE_URL}data/bench-${count}.json`, { fit: false, applyLayout: false })
        diagram.setCulling(culling)
        diagram.fit()
        api.overview?.refresh()
        const r = diagram.renderStats
        setStatus(`已加载 ${count} 节点 / ${diagram.data.links.length} 连线 / ${diagram.groups.length} 组合 · 用例 ${(payload.meta?.cases ?? []).length} 条 · 绘制 ${r.drawnNodes}/${r.totalNodes} 节点${culling ? '（视口裁剪）' : ''}`)
      } catch (error) { setStatus(`加载失败：${error.message}`) }
    }
    el('loadBench').addEventListener('click', loadBench)
    el('fit').addEventListener('click', () => diagram.fit())
    el('toggleCulling').addEventListener('click', () => {
      culling = !culling
      diagram.setCulling(culling)
      setStatus(`视口裁剪已${culling ? '开启' : '关闭'}：绘制 ${diagram.renderStats.drawnNodes}/${diagram.renderStats.totalNodes} 节点`)
    })

    const benchRender = () => {
      const old = culling
      const ms = time(() => { for (let i = 0; i < 20; i++) { diagram.setCulling(false); diagram.setCulling(old) } })
      setStatus(`20 次重绘耗时 ${ms.toFixed(1)}ms（平均 ${(ms / 20).toFixed(1)}ms/帧）· 绘制 ${diagram.renderStats.drawnNodes}/${diagram.renderStats.totalNodes} 节点 · ${old ? '裁剪开启' : '裁剪关闭'}`)
      return ms
    }
    const benchLayout = () => {
      const d = structuredClone(diagram.data)
      const parts = ['grid', 'concentric', 'tree', 'layered'].map(name => {
        const ms = time(() => layouts.arrange(name, d, { spacing: 60, iterations: 20 }))
        return `${name} ${ms.toFixed(1)}ms`
      })
      setStatus(`布局耗时（${d.nodes.length} 节点）：${parts.join(' · ')}`)
      return parts.join(' / ')
    }
    const benchHistory = () => {
      const before = diagram.historySize
      const ms = time(() => { for (let i = 0; i < 50; i++) diagram.viewModel.moveNode('n2', 100 + i, 40) })
      const h = diagram.historyStats
      setStatus(`50 次手势 ${ms.toFixed(1)}ms（平均 ${(ms / 50).toFixed(2)}ms）· 历史 ${diagram.historySize - before} 条 / ${h.bytes}B（增量补丁，非整图快照）`)
      return ms
    }
    const benchInteraction = () => {
      const svg = document.querySelector('#diagram svg')
      const target = svg?.querySelector('[data-node-id]')
      if (!svg || !target) { setStatus('自检失败：画布中没有可见节点，请先「适应画布」'); return false }
      const id = target.getAttribute('data-node-id')
      const before = diagram.viewModel.getNode(id)?.x ?? 0
      const historyBefore = diagram.historySize
      const hasPointer = typeof PointerEvent !== 'undefined'
      const fire = (node, type, extra) => {
        const init = { bubbles: true, cancelable: true, clientX: 400, clientY: 300, button: 0, ...extra }
        const event = hasPointer ? new PointerEvent(type, { ...init, pointerId: 1 }) : new MouseEvent(type, init)
        node.dispatchEvent(event)
      }
      fire(target, hasPointer ? 'pointerdown' : 'mousedown', { clientX: 400, clientY: 300 })
      for (let i = 1; i <= 20; i++) fire(window, hasPointer ? 'pointermove' : 'mousemove', { clientX: 400 + i * 4, clientY: 300 + i * 2 })
      fire(window, hasPointer ? 'pointerup' : 'mouseup', { clientX: 480, clientY: 340 })
      const after = diagram.viewModel.getNode(id)?.x ?? 0
      const okMove = Math.abs(after - before) > 1
      const okHistory = diagram.historySize - historyBefore === 1
      const stats = diagram.renderStats
      setStatus(`交互自检：节点 ${id} 位移 ${(after - before).toFixed(0)}px ${okMove ? '✓' : '✗'} · 一次手势一条历史 ${okHistory ? '✓' : '✗'} · 绘制 ${stats.drawnNodes}/${stats.totalNodes} · ${hasPointer ? 'PointerEvent' : 'MouseEvent'} 路径`)
      return okMove && okHistory
    }
    el('benchRender').addEventListener('click', benchRender)
    el('benchLayout').addEventListener('click', benchLayout)
    el('benchHistory').addEventListener('click', benchHistory)
    el('benchInteraction').addEventListener('click', benchInteraction)
    el('runAll').addEventListener('click', () => {
      const results = [benchRender(), benchLayout(), benchHistory(), benchInteraction()]
      setStatus(`一键基准完成：${results[1]} · 交互自检 ${results[3] ? '通过 ✓' : '未通过 ✗'}（详见各按钮单独结果，状态栏显示最后一次）`)
    })
    // 首屏直接加载 500 节点基准数据
    loadBench()
  }
})
