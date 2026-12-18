import { suite, test, ok, eq, installDOM, flatten } from './harness'
import { Diagram } from '../src/core/Diagram'
import { DiagramRenderer } from '../src/view/DiagramRenderer'
import { DiagramViewModel } from '../src/core/DiagramViewModel'
import { themes, getTheme } from '../src/theme/Theme'
import { resolveGrid, gridScreenStep, applyGridTo } from '../src/view/grid'

const data = () => ({
  nodes: [
    { id: 'a', x: 0, y: 0, width: 100, height: 50, text: 'A' },
    { id: 'b', x: 200, y: 0, width: 100, height: 50, text: 'B' }
  ],
  links: [{ id: 'ab', from: 'a', to: 'b' }]
})
const makeDiagram = () => { installDOM(); return new Diagram('#diagram', data()) }

suite('画布背景网格', () => {
  test('resolveGrid 默认取主题 token，实例覆盖优先且有取值边界', () => {
    themes.setActive('light')
    const t = getTheme()
    eq(t.canvas.grid, true, '亮色主题默认显示网格')
    eq(resolveGrid().enabled, true)
    eq(resolveGrid().size, 20)
    eq(resolveGrid().color, '#e2e8f0')
    const o = resolveGrid({ enabled: false, size: 32, color: '#ff0000' }, t)
    eq(o.enabled, false); eq(o.size, 32); eq(o.color, '#ff0000')
    eq(resolveGrid({ size: 1 }, t).size, 4, '格距下限')
    eq(resolveGrid({ size: 999 }, t).size, 200, '格距上限')
    themes.setActive('light')
  })
  test('gridScreenStep 随 scale 线性并按 2 的幂做密度 LOD', () => {
    themes.setActive('light')
    const g = resolveGrid({}, getTheme())
    eq(gridScreenStep(g, 1), 20)
    eq(gridScreenStep(g, 2), 40)
    ok(gridScreenStep(g, 0.05) >= g.minScreenStep, '极小时合并网格避免糊成一片')
    ok(gridScreenStep(g, 3) <= g.maxScreenStep, '过大时细分网格')
    const ratio = gridScreenStep(g, 0.05) / (g.size * 0.05)
    ok(Math.abs(Math.log2(ratio) - Math.round(Math.log2(ratio))) < 1e-9, '倍率为 2 的整数次幂')
    themes.setActive('light')
  })
  test('applyGridTo 写入 CSS 背景层并与 offset / scale 同步，关闭时清空', () => {
    const env = installDOM()
    const g = applyGridTo(env.svg as any, { x: 30, y: 12 }, 0.5)
    ok(g.enabled)
    const s = env.svg.style as any
    ok(s.backgroundImage.includes('linear-gradient'))
    eq(s.backgroundSize, '20px 20px', '10px 格距按 2 倍合并')
    eq(s.backgroundPosition, '30px 12px', '与世界坐标原点对齐')
    applyGridTo(env.svg as any, { x: 5, y: 5 }, 1)
    eq(s.backgroundSize, '20px 20px')
    eq(s.backgroundPosition, '5px 5px')
    applyGridTo(env.svg as any, { x: 0, y: 0 }, 1, { enabled: false })
    eq(s.backgroundImage, '')
    eq(s.backgroundSize, '')
    eq(s.backgroundPosition, '')
  })
  test('渲染器每帧应用网格，网格 pattern 常驻 defs 且随配置重建', () => {
    const env = installDOM()
    themes.setActive('light')
    const renderer = new DiagramRenderer(env.svg as any, new DiagramViewModel(data()))
    renderer.render({ x: 7, y: 9 }, 1)
    const s = env.svg.style as any
    ok(s.backgroundImage.includes('linear-gradient'))
    eq(s.backgroundPosition, '7px 9px')
    const pattern = () => flatten(env.svg).find(e => e.attrs.id === 'go-diagram-grid')
    ok(!!pattern(), 'defs 中常驻 go-diagram-grid')
    eq(pattern()!.attrs.width, '20')
    eq(pattern()!.children[0].attrs.stroke, '#e2e8f0')
    renderer.setGrid({ size: 40, color: '#ff0000' })
    renderer.render({ x: 0, y: 0 }, 1)
    eq(pattern()!.attrs.width, '40', 'setGrid 让 defs 失效并重建')
    eq(pattern()!.children[0].attrs.stroke, '#ff0000')
    ok(s.backgroundImage.includes('#ff0000'))
    renderer.setGrid(false)
    renderer.render({ x: 0, y: 0 }, 1)
    eq(s.backgroundImage, '')
    eq(renderer.grid.enabled, false)
    themes.setActive('light')
  })
  test('Diagram.setGrid / grid 与 SVG 导出保持一致', () => {
    themes.setActive('light')
    const d = makeDiagram()
    const svg = (d as any).svg
    ok(d.grid.enabled)
    ok(d.toSVG().includes('data-export-grid="true"'), '开启时导出带网格图层')
    const treeSize = flatten(svg).length
    d.setGrid(false)
    eq(d.grid.enabled, false)
    ok(!d.toSVG().includes('data-export-grid'), '关闭时导出不带网格图层')
    eq((svg.style as any).backgroundImage, '')
    eq(flatten(svg).length, treeSize, 'CSS 背景层不增加 SVG 子元素')
    d.setGrid({ enabled: true, size: 30, color: '#123456' })
    eq(d.grid.size, 30)
    ok((svg.style as any).backgroundImage.includes('#123456'))
    d.destroy()
    themes.setActive('light')
  })
  test('主题切换同步网格颜色与默认开关', () => {
    themes.setActive('light')
    const d = makeDiagram()
    const svg = (d as any).svg
    d.setTheme('dark')
    eq(d.grid.color, '#1e293b')
    ok((svg.style as any).backgroundImage.includes('#1e293b'))
    d.setTheme('high-contrast')
    eq(d.grid.enabled, false, '未手动覆盖时跟随主题 canvas.grid')
    d.setGrid({})
    eq(d.grid.enabled, false)
    d.setTheme('light')
    eq(d.grid.enabled, true)
    d.destroy()
    themes.setActive('light')
  })
})
