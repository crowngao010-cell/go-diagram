import {
  createDiagram, computed, signal, effect, definePlugin,
  useHistory, useSelection, useViewport, useClipboard
} from '/src/index.ts'
import { installSourceViewer } from '../source.js'

installSourceViewer({ page: 'runtime', title: '响应式双画布' })

const data = {
  layers: [{ id: 'service', zIndex: 1 }],
  nodes: [
    { id: 'api', text: '网关 · 1', x: 24, y: 50, data: { version: 1 } },
    { id: 'db', text: '存储', x: 195, y: 170, layer: 'service' }
  ],
  links: [{ id: 'request', from: 'api', to: 'db', arrow: 'end' }]
}

const release = definePlugin({
  name: 'release',
  setup({ diagram }) {
    return diagram.commands.register('publish', () => {
      const node = diagram.node('api')
      node.data.version++
      node.text = '网关 · ' + node.data.version
    })
  }
})

const d = createDiagram({ data, plugins: [release], container: '#work', grid: true })
const reference = createDiagram({
  data, container: '#reference', theme: 'dark', permissions: { readOnly: true }
})
const history = useHistory(d)
const selection = useSelection(d)
const viewport = useViewport(d)
const clipboard = useClipboard(d)
const frames = signal(0)
const stats = computed(() => d.nodes.count() + ' 节点 · ' + d.links.all().length + ' 连线')
const stop = effect(() => {
  document.querySelector('#stats').textContent = stats.value + ' · ' + frames.value + ' 次绘制'
})

const report = message => { document.querySelector('#status').textContent = message }
d.on('render:after', () => frames.value++)
d.on('data:changed', e => report('数据版本 ' + e.version + ' · ' + e.source))
d.on('node:beforeDelete', e => {
  if (['api', 'db'].includes(e.node.id)) {
    e.preventDefault()
    report('已取消删除，示例保留两个初始节点')
  }
})
d.watch(() => d.nodes.get('api')?.data.version, v => report('网关版本 ' + v))

function row(title, actions) {
  const section = document.createElement('section')
  const label = document.createElement('strong')
  label.textContent = title
  section.append(label)
  for (const [name, action] of Object.entries(actions)) {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = async () => {
      report(name)
      try {
        await action()
        await d.nextRender()
      } catch (error) {
        report(error.message)
      }
    }
    section.append(button)
  }
  document.querySelector('#controls').append(section)
}

row('数据', {
  批量更新: () => d.batch(() => {
    d.node('api').x += 14
    d.node('db').x -= 10
  }),
  模拟失败: () => d.transaction('试运行', () => {
    d.node('api').x = 600
    throw Error('模拟失败，坐标已回滚')
  }),
  外部补丁: () => d.applyPatch({
    nodes: { updated: [{ id: 'db', text: '同步 ' + new Date().toLocaleTimeString() }] }
  }, { source: 'server', history: false }),
  撤销: history.undo, 重做: history.redo
})
row('图层与权限', {
  隐藏存储: () => d.layers.hide('service'),
  显示存储: () => d.layers.show('service'),
  锁定存储: () => d.layers.lock('service'),
  解锁存储: () => d.layers.unlock('service'),
  只读: () => d.setReadOnly(true),
  编辑: () => d.setReadOnly(false),
  尝试删除网关: () => d.removeNode('api')
})
row('组合函数', {
  全选: selection.all, 反选: selection.invert, 复制: clipboard.copy, 粘贴: clipboard.paste,
  放大: viewport.zoomIn, 缩小: viewport.zoomOut, 适应: viewport.fit
})
row('插件与实例', {
  发布网关: () => d.commands.execute('publish'),
  卸载插件: () => d.unuse('release'),
  安装插件: () => d.use(release),
  切换对照画布: () => reference.isMounted ? reference.unmount() : reference.mount('#reference'),
  合并刷新: () => { d.invalidateNode('api'); d.invalidateLink('request') }
})

window.addEventListener('pagehide', event => {
  if (event.persisted) return
  stop()
  d.destroy()
  reference.destroy()
})
