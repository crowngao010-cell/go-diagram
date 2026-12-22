import {
  createDiagram, defineNodeComponent, defineNodeView, createVueNode, createReactNode
} from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'components', title: '混合组件节点' })
const el = id => document.getElementById(id)
const report = text => { el('status').textContent = text }
let mounts = 0
let disposals = 0
let readonly = false
let graph

const native = defineNodeComponent({
  name: 'native',
  mount(host, initial) {
    const card = document.createElement('div')
    const title = document.createElement('strong')
    const count = document.createElement('span')
    const button = document.createElement('button')
    button.textContent = '+1'
    card.append(title, count, button)
    host.append(card)
    mounts++
    function update(props) {
      card.className = props.selected ? 'counter active' : 'counter'
      title.textContent = props.data.title
      count.textContent = props.data.count
      button.disabled = !props.editable
      button.onclick = () => props.update({ count: props.data.count + 1 })
    }
    update(initial)
    return {
      update,
      destroy() {
        disposals++
        button.onclick = null
        card.remove()
      }
    }
  }
})

const fallback = defineNodeView({
  name: 'summary',
  text: data => data.title + ' · ' + data.count
})

function start(components) {
  const nodes = ['native', 'vue', 'react'].map((id, index) => ({
    id, component: id, view: 'summary',
    x: 60 + index * 310, y: index === 1 ? 225 : 65,
    width: 196, height: 122,
    fill: ['#334155', '#047857', '#0369a1'][index],
    data: { title: ['原生 DOM', 'Vue', 'React'][index], count: 10 + index }
  }))
  const data = graph?.data ?? {
    nodes,
    links: [
      { id: 'a', from: 'native', to: 'vue', arrow: 'end' },
      { id: 'b', from: 'vue', to: 'react', arrow: 'end' }
    ]
  }
  graph?.destroy()
  graph = createDiagram({
    container: '#stage', data, components, views: [fallback],
    viewport: { autoFit: true }, grid: true, permissions: { readOnly: readonly }
  })
  function stats() {
    el('stats').textContent = '原生卡片挂载 ' + mounts + ' 次，释放 ' + disposals +
      ' 次 · 业务计数 ' + graph.data.nodes.map(n => n.data.count).join(' / ')
  }
  graph.on('render:after', stats)
  stats()
}
start([native])
report('Vue 和 React 当前显示 SVG 预览。加载框架会保留图数据并重建画布历史。')

el('load').onclick = async () => {
  el('load').disabled = true
  report('正在加载框架…')
  try {
    const [Vue, React, client] = await Promise.all([
      import('https://esm.sh/vue@3.5.13'),
      import('https://esm.sh/react@18.3.1'),
      import('https://esm.sh/react-dom@18.3.1/client?deps=react@18.3.1')
    ])
    const react = createReactNode('react', props => {
      const h = React.createElement
      return h('div', { className: props.selected ? 'counter active' : 'counter' },
        h('strong', null, 'React'),
        h('span', null, props.data.count),
        h('button', {
          disabled: !props.editable,
          onClick: () => props.update({ count: props.data.count + 1 })
        }, '+1'))
    }, React, client)
    const vue = createVueNode('vue', {
      props: ['data', 'editable', 'selected', 'update', 'id', 'theme'],
      setup(props) {
        return () => Vue.h('div', { class: props.selected ? 'counter active' : 'counter' }, [
          Vue.h('strong', 'Vue'),
          Vue.h('span', props.data.count),
          Vue.h('button', {
            disabled: !props.editable,
            onClick: () => props.update({ count: props.data.count + 1 })
          }, '+1')
        ])
      }
    }, Vue)
    start([native, vue, react])
    report('三个组件共享同一套编辑、只读与历史规则。')
  } catch (error) {
    report('加载失败，请检查网络后重试。' + error.message)
    el('load').disabled = false
  }
}

el('readonly').onclick = () => {
  readonly = !readonly
  graph.setReadOnly(readonly)
  report(readonly ? '只读模式' : '编辑模式')
}
el('undo').onclick = () => graph.undo()
el('redo').onclick = () => graph.redo()
el('fit').onclick = () => graph.fit()
el('hide').onclick = () => {
  if (graph.node('native').hidden) graph.showNode('native')
  else graph.hideNode('native')
}
let grid = false
el('layout').onclick = () => {
  grid = !grid
  graph.layout(grid ? 'grid' : 'tree')
  graph.fit()
}
el('fallback').onclick = () => {
  const layer = el('stage').querySelector('[data-component-layer]')
  layer.hidden = !layer.hidden
}
el('export').onclick = () => graph.downloadSVG('counters.svg')
window.addEventListener('pagehide', event => { if (!event.persisted) graph.destroy() })