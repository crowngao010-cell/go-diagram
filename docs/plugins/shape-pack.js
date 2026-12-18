// 示例插件 2：第三方图标 + 节点模板 + 双虚线线型
import { createPlugin, icons, nodePresets, lineStyles } from '../../src/index.ts'

const ICON_SERVICE = 'pack:service'
const ICON_STORE = 'pack:store'
const PRESET_SERVICE = 'pack:service-card'
const PRESET_STORE = 'pack:store-card'
const STYLE = 'pack:double-dash'
const NODE = 'pack-demo-node'

export const plugin = createPlugin({
  name: 'shape-pack',
  version: '1.1.0',
  description: 'SVG 图标、两种节点模板与双虚线线型（icons + nodePresets + lineStyles）',
  install({ registries }) {
    // body 形态：直接吃第三方 SVG 片段，currentColor 会被替换为节点图标颜色
    icons.register({
      name: ICON_SERVICE, label: '服务', source: 'custom', viewBox: '0 0 24 24',
      body: '<path d="M4 7h16v10H4z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="12" r="1.6" fill="currentColor"/>'
    })
    icons.register({
      name: ICON_STORE, label: '存储', source: 'custom', viewBox: '0 0 24 24',
      body: '<ellipse cx="12" cy="6" rx="8" ry="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6" fill="none" stroke="currentColor" stroke-width="2"/>'
    })

    nodePresets.register({
      name: PRESET_SERVICE, label: '服务卡片', source: 'shape-pack', icon: ICON_SERVICE,
      make: (id, x, y, overrides) => ({
        id, x, y, width: 170, height: 76, text: id, shape: 'rounded',
        icon: { name: ICON_SERVICE, size: 20 }, ...overrides
      })
    })
    nodePresets.register({
      name: PRESET_STORE, label: '存储卡片', source: 'shape-pack', icon: ICON_STORE,
      make: (id, x, y, overrides) => ({
        id, x, y, width: 170, height: 76, text: id, shape: 'stadium',
        icon: { name: ICON_STORE, size: 20 }, ...overrides
      })
    })

    // 双虚线 = 两条带法向 offset 的虚线描边
    lineStyles.register({
      name: STYLE, label: '双虚线（插件）',
      strokes: [{ dasharray: '8 4', offset: -2 }, { dasharray: '8 4', offset: 2 }]
    })

    return () => {
      for (const name of [PRESET_SERVICE, PRESET_STORE]) registries.nodePresets.unregister(name)
      registries.icons.unregister(ICON_SERVICE)
      registries.icons.unregister(ICON_STORE)
      registries.lineStyles.unregister(STYLE)
    }
  }
})

export default plugin

export const demo = {
  registrations: [ICON_SERVICE, ICON_STORE, PRESET_SERVICE, PRESET_STORE, STYLE],
  apply(diagram) {
    const data = structuredClone(diagram.data)
    data.links.forEach(link => { link.lineType = STYLE })
    diagram.load(data)
    diagram.addNodeAnimated(nodePresets.create(PRESET_SERVICE, NODE, 360, 130, { text: '插件服务节点' }), 'pop-in')
  },
  revert(diagram) {
    if (diagram.data.nodes.some(node => node.id === NODE)) diagram.removeNode(NODE)
    const data = structuredClone(diagram.data)
    data.links.forEach(link => { delete link.lineType })
    diagram.load(data)
  }
}
