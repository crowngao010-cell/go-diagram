import { suite, test, ok, eq, throws } from './harness'
import { registryMap, registryNames, installPlugin, createPlugin } from '../src/core/registries'
import { Registry } from '../src/core/Registry'
import { animations } from '../src/animation/Animation'
import { lineStyles } from '../src/lineStyle/LineStyle'
import { themes } from '../src/theme/Theme'
import { routers } from '../src/route/Route'
import { renderers, tools } from '../src/view/registry'

suite('统一 Registry 基类', () => {
  test('10 套注册表全部满足统一契约', () => {
    const map = registryMap()
    eq(registryNames().length, 10)
    for (const [name, registry] of Object.entries(map)) {
      ok(typeof registry.get === 'function' && typeof registry.has === 'function', `${name}.get/has`)
      ok(typeof registry.list === 'function' && typeof registry.unregister === 'function', `${name}.list/unregister`)
      ok(Array.isArray(registry.list()), `${name}.list 返回数组`)
      ok(typeof registry.size === 'number', `${name}.size`)
      ok(Array.isArray(registry.names()), `${name}.names`)
    }
  })
  test('基类内置项保护与 clearCustom', () => {
    class R extends Registry<{ name: string; builtin?: boolean }> {
      add(name: string, builtin = false) { this.define({ name, builtin }); return this }
    }
    const r = new R().add('a', true).add('b')
    eq(r.size, 2)
    eq(r.unregister('a'), false)
    eq(r.unregister('none'), false)
    eq(r.unregister('b'), true)
    eq(r.size, 1)
    r.add('c').add('d')
    eq(r.clearCustom().join(','), 'c,d')
    eq(r.size, 1)
  })
  test('define 拒绝空名称', () => {
    class R extends Registry<{ name: string }> { add(v: any) { return this.define(v) } }
    throws(() => new R().add({ name: '' }), 'non-empty name')
  })
  test('内置动画 / 线型 / 主题 / 路由不可注销', () => {
    eq(animations.has('flow'), true)
    eq((animations as any).unregister('flow'), false)
    eq(lineStyles.unregister('solid'), false)
    eq(themes.unregister('light'), false)
    eq(routers.unregister('straight'), false)
  })
  test('自定义注册可注销', () => {
    lineStyles.register({ name: 't:style', label: '测试', strokes: [{ dasharray: '2 2', offset: 2 }] })
    ok(lineStyles.has('t:style'))
    eq(lineStyles.unregister('t:style'), true)
    animations.register({ name: 't:anim', css: '', target: 'node' })
    eq((animations as any).unregister('t:anim'), true)
  })
  test('渲染器与工具注册表内置项', () => {
    ok(renderers.has('default'))
    eq(renderers.unregister('default'), false)
    eq(renderers.active.name, 'default')
    tools.register({ name: 't:tool', label: '测试工具' })
    ok(tools.has('t:tool'))
    ok(tools.unregister('t:tool'))
  })
  test('插件安装可注入全部注册表并卸载', () => {
    const plugin = createPlugin({
      name: 't:plugin', version: '1.0.0',
      install({ registries }) {
        registries.themes.register({ ...themes.active, name: 't:theme', label: '插件主题', builtin: false })
        registries.routers.register({ name: 't:router', label: '插件路由', route: input => ({ kind: 'line', points: [input.start, input.end] }) })
        registries.tools.register({ name: 't:plugintool', label: '插件工具' })
        return () => {
          registries.themes.unregister('t:theme')
          registries.routers.unregister('t:router')
          registries.tools.unregister('t:plugintool')
        }
      }
    })
    const uninstall = installPlugin(plugin)
    ok(themes.has('t:theme') && routers.has('t:router') && tools.has('t:plugintool'))
    uninstall()
    ok(!themes.has('t:theme') && !routers.has('t:router') && !tools.has('t:plugintool'))
  })
  test('非法插件被拒绝', () => throws(() => installPlugin({ name: 'bad' } as any), 'install()'))
})
