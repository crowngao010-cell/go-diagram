// 数据页：远程加载模拟测试用例 JSON、保存 / 恢复 / 导出（JSON / SVG / PNG / PDF）
import { createDemoPage } from '../kit.js'
import { snapshot, initIcons, iconStats } from '../data.js'

const REMOTE = [
  [import.meta.env.BASE_URL + 'data/testcase-flow.json', '模拟测试用例（12 条）'],
  [import.meta.env.BASE_URL + 'data/architecture-flow.json', '架构流程图（14 节点 / 17 连线）'],
  [import.meta.env.BASE_URL + 'data/bench-500.json', '500 节点基准数据']
]

const toolbar = `
  <span class="group-title">远程加载</span>
  <select id="remoteURL">${REMOTE.map(([url, label]) => `<option value="${url}">${label}</option>`).join('')}</select>
  <button id="loadRemote" class="primary">请求并加载</button>
  <span class="divider"></span><span class="group-title">本地快照</span>
  <button id="saveAgain">保存数据</button><button id="loadAgain">加载数据</button>
  <button id="clearSaved" class="danger">清除保存</button>
  <span class="divider"></span><span class="group-title">导出</span>
  <button id="exportJSON">JSON</button><button id="exportSVG">SVG</button>
  <button id="exportPNG">PNG</button><button id="exportPDF">PDF</button>
  <span class="divider"></span><span class="group-title">视图</span>
  <button id="fit">适应画布</button><button id="undo">撤销</button><button id="redo">重做</button>`

createDemoPage({
  page: 'data', title: '数据与导出', layout: 'layered', layoutOptions: { spacing: 40 },
  hint: `远程加载 / 快照保存 / 多格式导出闭环`,
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus, storageKey } = api
    el('loadRemote').addEventListener('click', async () => {
      const url = el('remoteURL').value
      setStatus(`正在请求 ${url} ...`)
      try {
        const payload = await diagram.loadFromURL(url, { layoutOptions: { spacing: 46 } })
        const cases = Array.isArray(payload.meta?.cases) ? payload.meta.cases : []
        setStatus(`加载完成：「${payload.meta?.name ?? '未命名'}」· ${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线 / ${diagram.groups.length} 组合 · 用例 ${cases.length} 条 · 布局 ${payload.layout ?? '默认'}`)
        api.overview?.refresh()
      } catch (error) { setStatus(`远程加载失败：${error.message}`) }
    })
    el('saveAgain').addEventListener('click', () => {
      const snap = diagram.save(storageKey)
      setStatus(`已保存：${snap.data.nodes.length} 节点 / ${snap.data.links.length} 连线 / ${(snap.data.groups ?? []).length} 组合 · ${snap.savedAt}`)
    })
    el('loadAgain').addEventListener('click', () => {
      if (!diagram.hasSavedData(storageKey)) { setStatus('暂无保存数据'); return }
      diagram.restore(storageKey)
      api.overview?.refresh()
      setStatus(`已恢复保存现场：${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线 · 缩放 ${diagram.view.scale.toFixed(2)}`)
    })
    el('clearSaved').addEventListener('click', () => {
      try { localStorage.removeItem(storageKey) } catch { /* noop */ }
      setStatus('已清除本地保存数据')
    })
    el('exportJSON').addEventListener('click', () => { diagram.downloadJSON('go-diagram.json'); setStatus('已导出快照 JSON') })
    el('exportSVG').addEventListener('click', () => { diagram.downloadSVG('go-diagram.svg', { grid: true }); setStatus('已导出 SVG（含背景与网格图层）') })
    el('exportPNG').addEventListener('click', async () => {
      try { await diagram.downloadPNG('go-diagram.png'); setStatus('已导出 PNG（canvas 光栅化）') }
      catch (error) { setStatus(`PNG 导出失败：${error.message}`) }
    })
    el('exportPDF').addEventListener('click', async () => {
      try { await diagram.downloadPDF('go-diagram.pdf'); setStatus('已导出单页 PDF（JPEG XObject，无第三方依赖）') }
      catch (error) { setStatus(`PDF 导出失败：${error.message}`) }
    })
    el('fit').addEventListener('click', () => diagram.fit())
    el('undo').addEventListener('click', () => diagram.undo())
    el('redo').addEventListener('click', () => diagram.redo())
  }
})
