import { getTheme } from '../theme/Theme'

export type ExportOptions = {
  /** 背景色，默认取当前主题画布色；'transparent' 表示不填充 */
  background?: string
  /** 是否绘制网格底纹（依赖主题 grid token） */
  grid?: boolean
  /** 导出时使用的主题名（仅影响新增的背景 / 网格说明） */
  theme?: string
  /** 位图导出的边距，默认 24 */
  padding?: number
  /** 位图放大倍数，默认 2 */
  scale?: number
  /** JPEG 质量，默认 0.92 */
  quality?: number
  filename?: string
}

export type SVGSource = { toSVG(): string }

/** 生成离线可打开的静态 SVG：保留 defs（图标 symbol / 动画样式 / 主题 CSS 变量）并可选补背景与网格。 */
export function exportSVG(source: SVGSource, options: ExportOptions = {}): string {
  const theme = getTheme()
  let text = source.toSVG()
  const background = options.background ?? theme.canvas.background
  const layers: string[] = []
  if (background !== 'transparent') {
    layers.push(`<rect x="-100000" y="-100000" width="200000" height="200000" fill="${background}" data-export-background="true"/>`)
  }
  if (options.grid !== false && (options.grid || theme.canvas.grid)) {
    layers.push(`<rect x="-100000" y="-100000" width="200000" height="200000" fill="url(#go-diagram-grid)" data-export-grid="true"/>`)
  }
  if (layers.length) text = text.replace(/(<svg[^>]*>)/, `$1${layers.join('')}`)
  if (!text.startsWith('<?xml')) text = `<?xml version="1.0" encoding="UTF-8"?>\n${text}`
  return text
}

export function svgDataURL(source: SVGSource, options: ExportOptions = {}): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(exportSVG(source, options))}`
}

/** 把 SVG 光栅化到 canvas，返回 dataURL 与像素尺寸。 */
export async function rasterize(source: SVGSource, type: 'image/png' | 'image/jpeg' = 'image/png', options: ExportOptions = {}): Promise<{ dataURL: string; width: number; height: number }> {
  const ImageCtor = (globalThis as any).Image
  if (typeof ImageCtor !== 'function') throw new Error('当前环境不支持 Image，无法导出位图')
  const svg = exportSVG(source, options)
  const img = new ImageCtor()
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('SVG 光栅化失败'))
    img.src = url
  })
  const scale = options.scale ?? 2
  const padding = options.padding ?? 24
  const w = Math.max(1, Math.ceil(((img as any).width || 900) * scale + padding * 2))
  const h = Math.max(1, Math.ceil(((img as any).height || 620) * scale + padding * 2))
  const canvas = (globalThis as any).document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (options.background !== 'transparent') {
    ctx.fillStyle = options.background ?? getTheme().canvas.background
    ctx.fillRect(0, 0, w, h)
  }
  ctx.drawImage(img, padding, padding, (img as any).width * scale || w, (img as any).height * scale || h)
  return { dataURL: canvas.toDataURL(type, options.quality ?? 0.92), width: w, height: h }
}

export async function exportPNG(source: SVGSource, options: ExportOptions = {}): Promise<string> {
  return (await rasterize(source, 'image/png', options)).dataURL
}

function base64Bytes(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^,]*,/, '')
  const binary = typeof (globalThis as any).atob === 'function'
    ? (globalThis as any).atob(clean)
    : (globalThis as any).Buffer.from(clean, 'base64').toString('binary')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * 由 JPEG 字节生成最小可用 PDF（图像 XObject + DCTDecode），无需任何依赖。
 * 内容为单页，尺寸与位图一致，离线可打开。
 */
export function buildPdfWithJpeg(jpeg: Uint8Array, width: number, height: number): Uint8Array {
  const enc = (s: string) => new TextEncoder().encode(s)
  const objects: Uint8Array[] = []
  const push = (s: string) => objects.push(enc(s))
  push('<< /Type /Catalog /Pages 2 0 R >>')
  push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`)
  const imageHeader = enc(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
  const imageTail = enc('\nendstream')
  const image = new Uint8Array(imageHeader.length + jpeg.length + imageTail.length)
  image.set(imageHeader, 0); image.set(jpeg, imageHeader.length); image.set(imageTail, imageHeader.length + jpeg.length)
  objects.push(image)
  push(`<< /Length 44 >>\nstream\nq ${width} 0 0 ${height} 0 0 cm /Im0 Do Q\nendstream`)

  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let cursor = 0
  const append = (part: Uint8Array) => { parts.push(part); cursor += part.length }
  append(enc('%PDF-1.4\n'))
  objects.forEach((obj, i) => {
    offsets.push(cursor)
    append(enc(`${i + 1} 0 obj\n`))
    append(obj)
    append(enc('\nendobj\n'))
  })
  const xref = cursor
  let xrefText = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) xrefText += `${String(offset).padStart(10, '0')} 00000 n \n`
  xrefText += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  append(enc(xrefText))
  const out = new Uint8Array(cursor)
  let at = 0
  for (const part of parts) { out.set(part, at); at += part.length }
  return out
}

/** PDF 导出：先光栅化为 JPEG，再包成单页 PDF，返回字节与尺寸。 */
export async function exportPDF(source: SVGSource, options: ExportOptions = {}): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const { dataURL, width, height } = await rasterize(source, 'image/jpeg', options)
  return { bytes: buildPdfWithJpeg(base64Bytes(dataURL), width, height), width, height }
}

/** 触发浏览器下载（Blob / dataURL 均可）。 */
export function download(data: Blob | Uint8Array | string, filename: string, mime = 'application/octet-stream'): void {
  const doc = (globalThis as any).document
  const url = typeof data === 'string'
    ? data
    : (globalThis as any).URL.createObjectURL(
      data instanceof Uint8Array ? new (globalThis as any).Blob([data], { type: mime }) : data
    )
  const anchor = doc.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  if (typeof data !== 'string') (globalThis as any).URL.revokeObjectURL(url)
}
