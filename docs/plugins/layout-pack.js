// 示例插件 3：自定义布局 + 折线路由
import { createPlugin, layouts, routers, nodeSize } from '../../src/index.ts'

const LAYOUT = 'pack:stagger'
const ROUTER = 'pack:elbow'

export const plugin = createPlugin({
  name: 'layout-pack',
  version: '1.0.0',
  description: '错落瀑布布局与正交折线路由（layouts + routers）',
  install({ registries }) {
    layouts.registerAs(LAYOUT, (data, options) => {
      const gap = options?.spacing ?? 44
      const columns = options?.columns ?? 3
      const cellWidth = 220
      const out = new Map()
      let rowTop = 60
      let rowHeight = 0
      data.nodes.forEach((node, index) => {
        const column = index % columns
        out.set(node.id, { x: 60 + column * cellWidth, y: rowTop })
        rowHeight = Math.max(rowHeight, nodeSize(node).height)
        if (column === columns - 1) { rowTop += rowHeight + gap; rowHeight = 0 }
      })
      return out
    }, { label: '错落瀑布', description: '按列错落排列的插件布局' })

    routers.registerAs(ROUTER, input => ({
      kind: 'polyline',
      points: [input.start, { x: input.end.x, y: input.start.y }, input.end]
    }), { label: '插件折线', description: '先水平后垂直的正交折线' })

    return () => {
      registries.layouts.unregister(LAYOUT)
      registries.routers.unregister(ROUTER)
    }
  }
})

export default plugin

export const demo = {
  registrations: [LAYOUT, ROUTER],
  apply(diagram) {
    diagram.layout(LAYOUT, { spacing: 44, columns: 3 }, false)
    diagram.setRoute(ROUTER)
    diagram.fit()
  },
  revert(diagram) {
    diagram.setRoute('straight')
    diagram.layout('grid', {}, false)
    diagram.fit()
  }
}
