// 示例插件 4：自定义交互工具 + 可替换的组合渲染器
import { createPlugin } from '../../src/index.ts'

const TOOL = 'pack:inspect'
const RENDERER = 'pack:compact-group'
const NS = 'http://www.w3.org/2000/svg'

/** 通过自定义事件把工具命中通知给宿主（插件示例监听），插件自身不依赖示例库。 */
function emit(detail) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('go-diagram:plugin-event', { detail }))
  }
}

export const plugin = createPlugin({
  name: 'tool-pack',
  version: '1.0.0',
  description: '画布坐标探查工具与紧凑组合渲染器（tools + renderers）',
  install({ registries }) {
    registries.tools.register({
      name: TOOL, label: '坐标探查', cursor: 'crosshair',
      onDown: ({ point }) => {
        emit({ plugin: 'tool-pack', text: `探查点击 · 世界坐标 ${point.x.toFixed(0)}, ${point.y.toFixed(0)}` })
        return true
      }
    })

    registries.renderers.register({
      name: RENDERER, label: '紧凑组合',
      // 只覆盖 group；node / link / nodeDefs 自动回退内置渲染器
      group: (root, group, bounds) => {
        const rect = document.createElementNS(NS, 'rect')
        rect.setAttribute('x', String(bounds.x))
        rect.setAttribute('y', String(bounds.y))
        rect.setAttribute('width', String(bounds.width))
        rect.setAttribute('height', String(bounds.height))
        rect.setAttribute('rx', '12')
        rect.setAttribute('fill', 'rgba(245, 158, 11, .06)')
        rect.setAttribute('stroke', '#f59e0b')
        rect.setAttribute('stroke-dasharray', '2 6')
        rect.setAttribute('stroke-width', '2')
        root.appendChild(rect)
        const label = document.createElementNS(NS, 'text')
        label.setAttribute('x', String(bounds.x + 10))
        label.setAttribute('y', String(bounds.y + 18))
        label.setAttribute('fill', '#b45309')
        label.setAttribute('font-size', '11')
        label.textContent = group.label ?? group.id
        root.appendChild(label)
      }
    })

    return () => {
      registries.tools.unregister(TOOL)
      registries.renderers.unregister(RENDERER)
    }
  }
})

export default plugin

export const demo = {
  registrations: [TOOL, RENDERER],
  apply(diagram) {
    const previousTool = diagram.context.tools.active?.name
    const previousRenderer = diagram.context.renderer
    diagram.setTool(TOOL)
    try {
      diagram.useRenderer(RENDERER)
    } catch (error) {
      diagram.setTool(previousTool)
      diagram.useRenderer(previousRenderer)
      throw error
    }
  },
  revert(diagram) {
    diagram.setTool()
    diagram.useRenderer('default')
  }
}
