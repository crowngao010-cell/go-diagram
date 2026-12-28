// 示例插件 1：主题 + 连线数据流动动画
// 结构：默认导出 plugin（可被 installPlugin 安装），另导出 demo 供插件示例应用 / 还原效果
import { createPlugin, themes, animations } from '../../src/index.ts'

const THEME = 'neon-dark'
const ANIM = 'neon-flow'

export const plugin = createPlugin({
  name: 'neon-theme',
  version: '1.0.0',
  description: '霓虹深色主题与发光数据流动画（themes + animations）',
  install({ registries }) {
    const base = themes.active
    themes.register({
      ...base,
      name: THEME, label: '霓虹', builtin: false,
      canvas: { ...base.canvas, background: '#0a0f1e', gridColor: 'rgba(56,189,248,.14)' },
      node: {
        ...base.node, fill: '#101a33', stroke: '#38bdf8', textColor: '#e0f2fe',
        selectionStroke: '#f472b6', haloStroke: '#22d3ee'
      },
      link: { ...base.link, stroke: '#38bdf8', arrowFill: '#38bdf8' },
      group: { ...base.group, stroke: '#a78bfa' },
      vars: { ...base.vars, 'plugin-accent': '#38bdf8' }
    })

    animations.register({
      name: ANIM, label: '霓虹流动', target: 'link', duration: 1.4,
      css: '@keyframes gd-neon { to { stroke-dashoffset: -32 } } .go-anim-neon-flow { animation: gd-neon 1.4s linear infinite }',
      flowDash: '8 8', color: '#22d3ee'
    })

    return () => {
      registries.themes.unregister(THEME)
      registries.animations.unregister(ANIM)
    }
  }
})

export default plugin

export const demo = {
  registrations: [THEME, ANIM],
  apply(diagram) {
    const data = structuredClone(diagram.data)
    data.links.forEach(link => { link.animation = ANIM })
    diagram.load(data)
    diagram.setTheme(THEME)
  },
  revert(diagram) {
    const data = structuredClone(diagram.data)
    data.links.forEach(link => { delete link.animation })
    diagram.load(data)
    diagram.setTheme('light')
  }
}
