import { Diagram } from '../src/core/Diagram'
import { suite, test, ok, eq, throws } from './harness'
import { installPlugin, registryMap, registryNames } from '../src/core/registries'
import { animations } from '../src/animation/Animation'
import { icons } from '../src/icon/icons'
import { layouts } from '../src/layout/registry'
import { lineStyles } from '../src/lineStyle/LineStyle'
import { routers } from '../src/route/Route'
import { themes } from '../src/theme/Theme'
import { nodePresets } from '../src/model/nodePreset'
import { renderers, tools } from '../src/view/registry'
import type { DiagramData } from '../src/model/types'

// docs/plugins 是原生 JS 示例插件，与插件示例动态 import 的是同一批模块
// @ts-ignore - JS 模块无声明文件，由 esbuild 直接打包
import neon, { demo as neonDemo } from '../docs/plugins/neon-theme.js'
// @ts-ignore
import shapes, { demo as shapesDemo } from '../docs/plugins/shape-pack.js'
// @ts-ignore
import layoutPack, { demo as layoutDemo } from '../docs/plugins/layout-pack.js'
// @ts-ignore
import toolPack, { demo as toolDemo } from '../docs/plugins/tool-pack.js'

const PACKS = [
  { plugin: neon, demo: neonDemo, count: 2 },
  { plugin: shapes, demo: shapesDemo, count: 5 },
  { plugin: layoutPack, demo: layoutDemo, count: 2 },
  { plugin: toolPack, demo: toolDemo, count: 2 }
]

const data: DiagramData = {
  nodes: [
    { id: 'a', x: 0, y: 0, width: 140, height: 60 },
    { id: 'b', x: 0, y: 0, width: 140, height: 60 },
    { id: 'c', x: 0, y: 0, width: 140, height: 60 }
  ],
  links: [{ id: 'l1', from: 'a', to: 'b' }, { id: 'l2', from: 'b', to: 'c' }]
}

const before = () => Object.fromEntries(registryNames().map(name => [name, registryMap()[name].size]))

suite('docs 示例插件', () => {
  test('工具扩展包可在单个画布启用、卸载和重装', () => {
    const first = new Diagram()
    const other = new Diagram()
    const name = 'pack:inspect'
    for (let i = 0; i < 2; i++) {
      const uninstall = installPlugin(toolPack)
      try {
        toolDemo.apply(first)
        eq(first.context.tools.active?.name, name)
        eq(other.context.tools.active, undefined)
        const local = { name, label: '本地工具' }
        const remove = other.registerTool(local)
        other.setTool(name)
        eq(other.context.tools.active, local)
        other.setTool()
        remove()
        toolDemo.revert(first)
        eq(first.context.tools.active, undefined)
        eq(first.context.renderer, 'default')
      } finally {
        uninstall()
      }
      throws(() => first.setTool(name), 'Unknown tool')
    }
    first.destroy()
    other.destroy()
  })

  test('4 个示例插件结构合法且带 demo 元数据', () => {
    eq(PACKS.length, 4)
    for (const { plugin, demo, count } of PACKS) {
      ok(!!plugin.name && typeof plugin.install === 'function', `${plugin.name} 缺少 install`)
      ok(!!plugin.version && !!plugin.description, `${plugin.name} 缺少元信息`)
      ok(typeof demo.apply === 'function' && typeof demo.revert === 'function', `${plugin.name} 缺少 demo`)
      eq(demo.registrations.length, count, `${plugin.name} 注册清单长度`)
    }
    throws(() => installPlugin({ name: 'bad' } as any), 'install()')
  })

  test('逐个安装：注册表按清单新增定义，卸载后完全回滚', () => {
    for (const { plugin, demo, count } of PACKS) {
      const base = before()
      const uninstall = installPlugin(plugin)
      const after = before()
      const delta = registryNames().reduce((sum, name) => sum + (after[name] - base[name]), 0)
      eq(delta, count, `${plugin.name} 应新增 ${count} 条定义`)
      for (const name of demo.registrations) {
        ok(registryNames().some(key => (registryMap() as any)[key].has(name)), `${plugin.name} 缺少 ${name}`)
      }
      uninstall()
      const back = before()
      for (const name of registryNames()) eq(back[name], base[name], `${plugin.name} 卸载后 ${name} 未回滚`)
    }
  })

  test('全部安装后 10 套注册表统计与定义内容正确', () => {
    const base = before()
    const disposers = PACKS.map(({ plugin }) => installPlugin(plugin))
    const after = before()
    eq(registryNames().length, 10)
    eq(registryNames().reduce((sum, name) => sum + (after[name] - base[name]), 0), 11)

    eq(themes.get('neon-dark')?.canvas.background, '#0a0f1e')
    eq(themes.get('neon-dark')?.builtin, false)
    eq(animations.get('neon-flow')?.flowDash, '8 8')
    eq(lineStyles.resolve('pack:double-dash').strokes.length, 2)
    ok(!!icons.get('pack:service')?.body && !!icons.get('pack:store')?.body)
    eq(nodePresets.create('pack:service-card', 'svc', 10, 20).icon?.name, 'pack:service')
    ok(layouts.has('pack:stagger') && routers.has('pack:elbow'))
    ok(typeof renderers.get('pack:compact-group')?.group === 'function')
    ok(typeof tools.get('pack:inspect')?.onDown === 'function')

    // 插件注册的布局 / 路由真实可执行
    const positions = layouts.arrange('pack:stagger', data, { spacing: 44, columns: 3 })
    eq(positions.size, 3)
    ok([...positions.values()].every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
    const route = routers.route('pack:elbow', {
      from: data.nodes[0], to: data.nodes[1],
      fromCenter: { x: 70, y: 30 }, toCenter: { x: 300, y: 200 },
      start: { x: 140, y: 30 }, end: { x: 230, y: 200 }, obstacles: []
    })
    eq(route.kind, 'polyline')
    eq(route.points.length, 3)

    // 反向卸载（与插件示例一致）
    ;[...disposers].reverse().forEach(dispose => dispose())
    const back = before()
    for (const name of registryNames()) eq(back[name], base[name], `全部卸载后 ${name} 未回滚`)
  })

  test('dispose 可重复调用且不影响内置项', () => {
    const uninstall = installPlugin(neon)
    uninstall(); uninstall()
    eq(themes.unregister('light'), false)
    eq(animations.unregister('flow'), false)
    ok(!themes.has('neon-dark') && !animations.has('neon-flow'))
  })
})
