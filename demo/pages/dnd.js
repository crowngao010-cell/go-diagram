// 拖放编排页：工具栏预置节点 + HTML5 拖放创建节点 / 自动建连，配置完整流程
import { layouts } from '/src/index.ts'
import { createDemoPage } from '../kit.js'
import { initIcons, shapeNode } from '../data.js'
import { palettes } from '../presets.js'

const starter = () => ({
  nodes: [shapeNode('start', 120, 160, '开始', 'stadium', '#16a34a')],
  links: [], groups: []
})

const sample = () => {
  const nodes = [
    palettes[0].make('s1', 80, 120),
    palettes[1].make('s2', 300, 120),
    palettes[2].make('s3', 540, 100),
    palettes[4].make('s4', 800, 120),
    palettes[6].make('s5', 1040, 110),
    palettes[3].make('s6', 300, 330),
    palettes[5].make('s7', 620, 330)
  ]
  return {
    nodes,
    links: [
      { id: 'd1', from: 's1', to: 's2', arrow: 'end', animation: 'flow', label: '提交' },
      { id: 'd2', from: 's2', to: 's3', arrow: 'end', label: '判断' },
      { id: 'd3', from: 's3', to: 's4', arrow: 'end', label: '写入' },
      { id: 'd4', from: 's4', to: 's5', arrow: 'end', animation: 'march' },
      { id: 'd5', from: 's2', to: 's6', arrow: 'end', lineType: 'dashed' },
      { id: 'd6', from: 's6', to: 's7', arrow: 'end' }
    ],
    groups: [{ id: 'flow', label: '主流程', nodes: ['s1', 's2', 's3', 's4', 's5'], padding: 20 }]
  }
}

const toolbar = `
  <span class="group-title">拖放编排</span>
  <button id="sampleFlow" class="primary">示例流程</button><button id="clearFlow">清空画布</button>
  <span class="divider"></span><span class="group-title">编辑</span>
  <button id="autoLayout">自动布局（分层）</button><button id="groupSelected">组合选中</button>
  <button id="deleteSelected" class="danger">删除选中</button>
  <button id="undo">撤销</button><button id="redo">重做</button>
  <span class="divider"></span><button id="exportJSON">导出 JSON</button>`

createDemoPage({
  page: 'dnd', title: '拖放编排流程', palette: true,
  hint: '左侧预置节点可拖入画布；拖到已有节点上自动建连 · 每页均含保存 / 加载 / 恢复默认',
  data: starter, toolbar, init: initIcons,
  onReady(api) {
    const { diagram, el, setStatus } = api
    el('sampleFlow').addEventListener('click', () => {
      diagram.load(sample()); diagram.fit()
      setStatus(`已加载示例流程：${diagram.data.nodes.length} 节点 / ${diagram.data.links.length} 连线 / ${diagram.groups.length} 组合`)
    })
    el('clearFlow').addEventListener('click', () => {
      diagram.load(starter()); diagram.fit()
      setStatus('画布已清空，从左侧拖入预置节点开始编排')
    })
    el('autoLayout').addEventListener('click', () => {
      diagram.layout('layered', { spacing: 46 })
      diagram.fit()
      setStatus(`已应用分层布局（布局库共 ${layouts.list().length} 种）`)
    })
    el('groupSelected').addEventListener('click', () => {
      if (diagram.selection.nodes.length < 2) { setStatus('请先选中至少 2 个节点'); return }
      const g = diagram.groupSelected('编排分组')
      setStatus(`已把 ${g?.nodes.length} 个节点组合为「${g?.id}」`)
    })
    el('deleteSelected').addEventListener('click', () => diagram.viewModel.removeSelected())
    el('undo').addEventListener('click', () => diagram.undo())
    el('redo').addEventListener('click', () => diagram.redo())
    el('exportJSON').addEventListener('click', () => {
      diagram.downloadJSON('go-diagram-flow.json')
      setStatus('已导出完整快照 JSON（节点 / 连线 / 组合 / 位置 / 缩放）')
    })
    diagram.onNodeAction(event => {
      if (event.action !== 'deploy') return
      const node = diagram.data.nodes.find(n => n.id === event.nodeId)
      const bar = node?.contents?.find(c => c.type === 'progress')
      if (node && bar) diagram.updateNode(node.id, { contents: node.contents.map(c => c === bar ? { ...c, progress: Math.min(100, (bar.progress ?? 0) + 20) } : c) })
    })
  }
})
