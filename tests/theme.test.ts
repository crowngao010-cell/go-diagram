import { suite, test, ok, eq, throws, installDOM, flatten } from './harness'
import { themes, getTheme, setTheme, themeVariables, ThemeRegistry } from '../src/theme/Theme'
import { DiagramRenderer } from '../src/view/DiagramRenderer'
import { DiagramViewModel } from '../src/core/DiagramViewModel'

const data = () => ({
  nodes: [{ id: 'a', x: 0, y: 0, width: 100, height: 50, text: 'A' }],
  links: []
})

suite('主题系统', () => {
  test('4 款内置主题', () => {
    for (const name of ['light', 'dark', 'high-contrast', 'ocean']) ok(themes.has(name), name)
    eq(themes.list().length >= 4, true)
  })
  test('默认亮色与旧版硬编码配色一致', () => {
    themes.setActive('light')
    const t = getTheme()
    eq(t.link.stroke, '#64748b')
    eq(t.node.fill, '#2563eb')
    eq(t.node.selectionStroke, '#f59e0b')
    eq(t.group.stroke, '#38bdf8')
    eq(t.canvas.background, '#f8fafc')
    eq(t.text.wrap, 'compress')
  })
  test('切换主题无需改动数据', () => {
    const d = data()
    const before = JSON.stringify(d)
    setTheme('dark')
    eq(getTheme().name, 'dark')
    eq(JSON.stringify(d), before)
    themes.setActive('light')
  })
  test('未知名主题抛出可用列表', () => throws(() => setTheme('nope'), '可用主题'))
  test('themeVariables / cssText 提供 CSS 变量双通道', () => {
    themes.setActive('ocean')
    const vars = themeVariables(getTheme())
    ok(vars['node-fill'] === '#0891b2')
    const css = themes.cssText()
    ok(css.includes('--gd-node-fill') && css.includes('--gd-canvas-background'))
    themes.setActive('light')
  })
  test('register 自定义主题并可注销', () => {
    themes.register({ ...getTheme(), name: 't:custom', label: '自定义', builtin: false, vars: { brand: '#123456' } })
    ok(themes.has('t:custom'))
    ok(themes.cssText().includes('--gd-brand') || (themes.setActive('t:custom'), themes.cssText().includes('--gd-brand')))
    eq(themes.unregister('t:custom'), true)
    themes.setActive('light')
  })
  test('applyTo 写入背景 / 光标 / CSS 变量', () => {
    const env = installDOM()
    themes.setActive('dark')
    themes.applyTo(env.svg as any)
    eq((env.svg.style as any).background, '#0f172a')
    eq((env.svg.style as any)['--gd-node-fill'], '#2563eb')
    themes.setActive('light')
  })
  test('渲染器注入主题 CSS 与箭头填充', () => {
    const env = installDOM()
    themes.setActive('dark')
    const renderer = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    renderer.render({ x: 0, y: 0 }, 1)
    const els = flatten(env.svg)
    const style = els.find(e => e.tag === 'style')
    ok(!!style && style!.textContent.includes('--gd-canvas-background'))
    const arrow = els.find(e => e.attrs.id === 'go-diagram-arrow')?.children[0]
    eq(arrow?.attrs.fill, '#94a3b8')
    themes.setActive('light')
  })
  test('ThemeRegistry 独立实例可用', () => {
    const r = new ThemeRegistry([{ ...getTheme(), name: 'solo', builtin: true }])
    eq(r.active.name, 'solo')
    eq(r.size, 1)
  })
})
