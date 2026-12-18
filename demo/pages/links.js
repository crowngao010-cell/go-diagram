// 连线页：11 种线型、4 种路由、动画库与标签避让
import { lineStyles, routers, animations } from '/src/index.ts'
import { createDemoPage } from '../kit.js'
import { snapshot, initIcons } from '../data.js'

const lineCase = () => {
  const names = lineStyles.names()
  const nodes = names.map((name, i) => ({
    id: `n${i}`, x: (i % 3) * 300, y: Math.floor(i / 3) * 130,
    width: 150, height: 60, text: `${lineStyles.get(name)?.label ?? name}`, shape: 'rounded',
    fill: '#1e293b', stroke: '#38bdf8', textColor: '#e2e8f0', textStyle: { fontSize: 12, fontWeight: 'bold' }
  }))
  const links = names.slice(1).map((name, i) => ({
    id: `l${i}`, from: `n${i}`, to: `n${i + 1}`, arrow: 'end', lineType: name,
    label: `${lineStyles.get(name)?.label ?? name}`, animation: i % 3 === 0 ? 'flow' : undefined
  }))
  return { nodes, links, groups: [] }
}

const routeCase = () => ({
  nodes: [
    { id: 'a', x: 80, y: 60, width: 140, height: 70, text: '起点', shape: 'stadium', fill: '#6366f1' },
    { id: 'b', x: 420, y: 60, width: 140, height: 70, text: '阻挡节点', shape: 'rounded', fill: '#e11d48' },
    { id: 'c', x: 760, y: 60, width: 140, height: 70, text: '终点', shape: 'stadium', fill: '#059669' },
    { id: 'd', x: 80, y: 300, width: 140, height: 70, text: '正交', shape: 'hexagon', fill: '#0891b2' },
    { id: 'e', x: 760, y: 300, width: 140, height: 70, text: '曲线', shape: 'hexagon', fill: '#7c3aed' }
  ],
  links: [
    { id: 'r1', from: 'a', to: 'c', arrow: 'end', route: 'avoid', label: '自动绕行', animation: 'flow' },
    { id: 'r2', from: 'a', to: 'e', arrow: 'end', route: 'bezier', label: '贝塞尔', lineType: 'double' },
    { id: 'r3', from: 'd', to: 'b', arrow: 'end', route: 'orthogonal', label: '正交折线', lineType: 'dashed' },
    { id: 'r4', from: 'd', to: 'e', arrow: 'end', label: '跟随全局路由', animation: 'march' }
  ],
  groups: []
})

const toolbar = `
  <span class="group-title">案例</span>
  <button id="caseLines" class="primary">线型画廊</button><button id="caseRoutes">路由案例</button><button id="caseFlow">流程连线</button>
  <span class="divider"></span><span class="group-title">线型</span>
  <select id="lineType"><option value="preset">演示预设</option>${lineStyles.list().map(l => `<option value="${l.name}">${l.label ?? l.name}</option>`).join('')}</select>
  <span class="group-title">全局路由</span>
  <select id="route">${routers.list().map(r => `<option value="${r.name}">${r.label ?? r.name}</option>`).join('')}</select>
  <span class="group-title">连线动画</span>
  <select id="linkAnimation"><option value="preset">演示预设</option><option value="none">无</option>${animations.list().filter(a => a.target === 'link' || a.target === 'both').map(a => `<option value="${a.name}">${a.label ?? a.name}</option>`).join('')}</select>
  <button id="toggleLabels">切换标签</button>
  <button id="toggleArrows">切换箭头</button>`

createDemoPage({
  page: 'links', title: '连线与线型', layout: 'layered', layoutOptions: { spacing: 40 },
  hint: `线型库 ${lineStyles.list().length} 种 · 路由 ${routers.list().length} 种`,
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    let labelsOn = true, arrowsOn = true
    el('caseLines').addEventListener('click', () => {
      diagram.load(lineCase()); diagram.fit()
      setStatus(`线型画廊：${lineStyles.list().length} 种线型逐一展示，可切换「全局路由」观察折线 / 曲线下的多描边效果`)
    })
    el('caseRoutes').addEventListener('click', () => {
      diagram.load(routeCase()); diagram.fit()
      setStatus('路由案例：avoid 自动绕开阻挡节点 / bezier 平滑曲线 / orthogonal 正交折线 / 默认路由；标签沿路径避让节点')
    })
    el('caseFlow').addEventListener('click', () => { diagram.load(snapshot()); diagram.fit() })
    el('lineType').addEventListener('change', () => {
      const value = el('lineType').value
      if (value === 'preset') return
      const d = structuredClone(diagram.data); d.links.forEach(link => { link.lineType = value }); diagram.load(d)
      setStatus(`已把全部连线切换为「${lineStyles.get(value)?.label ?? value}」`)
    })
    el('route').addEventListener('change', () => {
      diagram.setRoute(el('route').value)
      setStatus(`全局连线路由切换为「${routers.get(el('route').value)?.label ?? el('route').value}」；单条连线可用 link.route 覆盖`)
    })
    el('linkAnimation').addEventListener('change', () => {
      const value = el('linkAnimation').value
      const d = structuredClone(diagram.data); d.links.forEach(link => { link.animation = value === 'none' ? undefined : value }); diagram.load(d)
      setStatus(`已把全部连线动画切换为「${value}」`)
    })
    el('toggleLabels').addEventListener('click', () => {
      labelsOn = !labelsOn
      const d = structuredClone(diagram.data); d.links.forEach(link => { if (labelsOn && !link.label) link.label = `链路 ${link.id}`; else if (!labelsOn) delete link.label }); diagram.load(d)
      setStatus(`标签已${labelsOn ? '开启' : '关闭'}；标签沿连线搜索空位并避让节点 / 其他标签`)
    })
    el('toggleArrows').addEventListener('click', () => {
      arrowsOn = !arrowsOn
      const d = structuredClone(diagram.data); d.links.forEach(link => { link.arrow = arrowsOn ? 'end' : 'none' }); diagram.load(d)
      setStatus(`箭头已${arrowsOn ? '开启' : '关闭'}；箭头挂在独立的承载线上，覆盖流动效果`)
    })
  }
})
