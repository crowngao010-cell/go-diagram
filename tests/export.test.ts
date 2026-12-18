import { suite, test, ok, eq, throws, installDOM } from './harness'
import {
  exportSVG, svgDataURL, exportPNG, exportPDF, buildPdfWithJpeg, download, rasterize
} from '../src/core/exporter'
import { themes } from '../src/theme/Theme'

const source = { toSVG: () => '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620"><defs><style>:root{}</style></defs><g><rect width="10" height="10"/></g></svg>' }

function installRaster() {
  const env = installDOM()
  ;(globalThis as any).Image = class {
    width = 900
    height = 620
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    set src(_v: string) { setTimeout(() => this.onload?.(), 0) }
  }
  ;(globalThis as any).document.createElement = (tag: string) => {
    if (tag === 'canvas') return {
      width: 0, height: 0,
      getContext: () => ({ fillStyle: '', fillRect() {}, drawImage() {} }),
      toDataURL: (type: string) => `data:${type};base64,AAAA`
    }
    return env.document.createElement(tag)
  }
  return env
}

suite('SVG / PNG / PDF 导出', () => {
  test('exportSVG 带 XML 声明并保留 defs', () => {
    const text = exportSVG(source)
    ok(text.startsWith('<?xml'))
    ok(text.includes('<defs>') && text.includes('<style>'))
  })
  test('exportSVG 注入背景与网格图层', () => {
    const text = exportSVG(source, { background: '#ffffff', grid: true })
    ok(text.includes('data-export-background="true"'))
    ok(text.includes('data-export-grid="true"'))
    ok(text.includes('url(#go-diagram-grid)'))
  })
  test('transparent 背景不填充', () => {
    ok(!exportSVG(source, { background: 'transparent', grid: false }).includes('data-export-background'))
  })
  test('svgDataURL 为可解码 data URL', () => {
    const url = svgDataURL(source, { grid: false })
    ok(url.startsWith('data:image/svg+xml;charset=utf-8,'))
    ok(decodeURIComponent(url.split(',')[1]).includes('<svg'))
  })
  test('buildPdfWithJpeg 生成合法 PDF 骨架', () => {
    const bytes = buildPdfWithJpeg(new Uint8Array([1, 2, 3, 4]), 320, 200)
    const text = new TextDecoder().decode(bytes)
    ok(text.startsWith('%PDF-1.4'))
    ok(text.includes('/DCTDecode') && text.includes('/Length 4'))
    ok(text.includes('/MediaBox [0 0 320 200]'))
    ok(text.includes('startxref') && text.trimEnd().endsWith('%%EOF'))
    eq(text.match(/^xref$/m)?.length, 1)
  })
  test('PDF xref 偏移可定位对象', () => {
    const bytes = buildPdfWithJpeg(new Uint8Array(10), 100, 100)
    const text = new TextDecoder().decode(bytes)
    const startxref = Number(/startxref\n(\d+)/.exec(text)![1])
    eq(text.slice(startxref, startxref + 4), 'xref')
  })
  test('rasterize 返回 dataURL 与尺寸', async () => {
    installRaster()
    const result = await rasterize(source, 'image/png', { scale: 2, padding: 24 })
    eq(result.width, 1848)
    eq(result.height, 1288)
    ok(result.dataURL.startsWith('data:image/png'))
  })
  test('exportPNG / exportPDF 贯通', async () => {
    installRaster()
    ok((await exportPNG(source)).startsWith('data:image/png'))
    const pdf = await exportPDF(source)
    ok(pdf.bytes.length > 200)
    ok(new TextDecoder().decode(pdf.bytes).includes('/DCTDecode'))
  })
  test('无 Image 时明确报错', async () => {
    const previous = (globalThis as any).Image
    installDOM(); delete (globalThis as any).Image
    let failed = false
    try { await exportPNG(source) } catch (e) { failed = (e as Error).message.includes('Image') }
    finally { if (previous) (globalThis as any).Image = previous; else delete (globalThis as any).Image }
    ok(failed)
  })
  test('download 使用 download 属性与 Blob URL', () => {
    const env = installDOM()
    let clicked = ''
    env.document.createElement = (tag: string) => ({
      set download(v: string) { clicked = v },
      click() {},
      set href(_v: string) {}
    })
    download(new (globalThis as any).Blob(['x'], {}), 'demo.svg')
    eq(clicked, 'demo.svg')
  })
  test('主题切换影响导出背景', () => {
    installDOM()
    themes.setActive('dark')
    ok(exportSVG(source).includes('#0f172a'))
    themes.setActive('light')
    ok(exportSVG(source).includes('#f8fafc'))
  })
})
