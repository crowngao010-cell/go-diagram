// 组合页：展开 / 收起、嵌套组合、整组拖动、组内约束、组内布局与组合复制
import { createDemoPage } from '../kit.js'
import { snapshot, initIcons, shapeNode } from '../data.js'

const nestedCase = () => {
  const nodes = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) =>
    shapeNode(id, 120 + (i % 3) * 220, 100 + Math.floor(i / 3) * 180, `成员 ${id.toUpperCase()}`,
      ['rounded', 'hexagon', 'diamond'][i % 3], ['#0891b2', '#7c3aed', '#ea580c', '#059669', '#0284c7', '#c026d3'][i]))
  return {
    nodes,
    links: [
      { id: 'l1', from: 'a', to: 'b', arrow: 'end', label: '组内边' },
      { id: 'l2', from: 'b', to: 'c', arrow: 'end' },
      { id: 'l3', from: 'd', to: 'e', arrow: 'end' },
      { id: 'l4', from: 'c', to: 'f', arrow: 'end', label: '跨组边', animation: 'flow' }
    ],
    groups: [
      { id: 'outer', label: '外层组合（可收起）', nodes: ['a', 'b', 'c', 'd', 'e', 'f'], padding: 26, stroke: '#6366f1' },
      { id: 'inner', label: '内层组合', nodes: ['a', 'b', 'c'], parent: 'outer', padding: 18, stroke: '#0891b2' },
      { id: 'inner2', label: '内层组合 B', nodes: ['d', 'e'], parent: 'outer', padding: 18, stroke: '#ea580c' }
    ]
  }
}

const toolbar = `
  <span class="group-title">案例</span>
  <button id="caseFlow" class="primary">流程组合</button><button id="caseNested">嵌套组合案例</button>
  <span class="divider"></span><span class="group-title">展开 / 收起</span>
  <button id="collapseAll">收起全部</button><button id="expandAll">展开全部</button>
  <span id="groupChips" style="display:inline-flex;gap:5px;flex-wrap:wrap"></span>
  <span class="divider"></span><span class="group-title">组合操作</span>
  <button id="createGroup">组合选中节点</button><button id="ungroup">解散所在组合</button>
  <button id="layoutGroup">组内网格布局</button><button id="copyGroup">复制首个组合</button>
  <button id="removeGroup" class="danger">删除组合及成员</button>`

createDemoPage({
  page: 'groups', title: '组合展开 / 收起', layout: 'layered', layoutOptions: { spacing: 40 },
  hint: '点组合右上角 − / + 快捷按钮（或双击标题 / 折叠卡片、右键菜单）可展开 / 收起；收起后缩为紧凑卡片并居中，展开恢复原外框与成员；拖虚线外框或折叠卡片可整组移动，组内节点不越界',
  data: snapshot, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    const renderChips = () => {
      el('groupChips').innerHTML = diagram.groups.map(g =>
        `<button data-group="${g.id}" class="${g.collapsed ? 'active' : ''}">${g.collapsed ? '▸' : '▾'} ${g.label ?? g.id}</button>`).join('')
      el('groupChips').querySelectorAll('[data-group]').forEach(button => button.addEventListener('click', () => {
        diagram.toggleGroup(button.dataset.group)
        setStatus(`组合「${button.dataset.group}」已${diagram.groups.find(g => g.id === button.dataset.group)?.collapsed ? '收起（缩为紧凑卡片并居中，连线自动重映射）' : '展开（原外框、成员与原始连线恢复）'}`)
        api.updateStatus(); api.overview?.refresh(); renderChips()
      }))
    }
    diagram.viewModel.on('changed', renderChips)
    renderChips()

    el('caseFlow').addEventListener('click', () => { diagram.load(snapshot()); diagram.fit(); renderChips() })
    el('caseNested').addEventListener('click', () => {
      diagram.load(nestedCase()); diagram.fit(); renderChips()
      setStatus('嵌套组合：outer 含 inner / inner2 两个子组合；成员约束取最内层与祖先边界的交集')
    })
    el('collapseAll').addEventListener('click', () => {
      diagram.groups.forEach(g => diagram.setGroupCollapsed(g.id, true))
      renderChips(); api.overview?.refresh()
      setStatus(`已收起 ${diagram.groups.length} 个组合：当前可见图 ${diagram.viewModel.getVisibleGraph().nodes.length} 个节点`)
    })
    el('expandAll').addEventListener('click', () => {
      diagram.groups.forEach(g => diagram.setGroupCollapsed(g.id, false))
      renderChips(); api.overview?.refresh()
      setStatus(`已展开全部组合：恢复 ${diagram.data.nodes.length} 个成员节点与 ${diagram.data.links.length} 条原始连线`)
    })
    el('createGroup').addEventListener('click', () => {
      const ids = diagram.selection.nodes
      if (ids.length < 2) { setStatus('请先框选或按住 Shift 选中至少 2 个节点'); return }
      const group = diagram.groupSelected(`新建组合 ${diagram.groups.length + 1}`)
      renderChips(); setStatus(`已创建组合「${group?.id}」，包含 ${ids.length} 个节点`)
    })
    el('ungroup').addEventListener('click', () => {
      const id = diagram.selection.nodes.map(nid => diagram.groups.find(g => g.nodes.includes(nid))?.id).find(Boolean)
      if (!id) { setStatus('选中的节点不在任何组合内'); return }
      diagram.ungroup(id); renderChips(); setStatus(`已解散组合「${id}」（成员节点保留）`)
    })
    el('layoutGroup').addEventListener('click', () => {
      const id = diagram.selection.nodes.map(nid => diagram.groups.find(g => g.nodes.includes(nid))?.id).find(Boolean) ?? diagram.groups[0]?.id
      if (!id) return
      diagram.layoutGroup(id, 'grid', { spacing: 24, columns: 2 })
      setStatus(`已在组合「${id}」内部应用网格布局并把结果映射回外框范围`)
    })
    el('copyGroup').addEventListener('click', () => {
      const id = diagram.groups[0]?.id
      if (!id) return
      diagram.copyGroup(id, { x: 0, y: 260 })
      renderChips(); setStatus(`已整组复制「${id}」（含后代组合与组内连线）`)
    })
    el('removeGroup').addEventListener('click', () => {
      const id = diagram.selection.nodes.map(nid => diagram.groups.find(g => g.nodes.includes(nid))?.id).find(Boolean) ?? diagram.groups[0]?.id
      if (!id) return
      diagram.removeGroupWithNodes(id)
      renderChips(); setStatus(`已删除组合「${id}」及其全部成员节点`)
    })
  }
})
