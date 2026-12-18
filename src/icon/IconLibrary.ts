import { Registry } from '../core/Registry'
import { NS, svgElement } from '../view/geometry'
import { IconDef, IconOptions, IconSource } from './types'

const DEFAULT_VIEWBOX = '0 0 24 24'

function viewBoxNumbers(viewBox?: string): [number, number, number, number] {
  const parts = (viewBox ?? DEFAULT_VIEWBOX).trim().split(/[\s,]+/).map(Number)
  return [parts[0] || 0, parts[1] || 0, parts[2] || 24, parts[3] || 24]
}

/** 轻量 SVG 片段结构，用于把第三方 SVG 内容转成当前文档的原生元素。 */
export type SvgFragment = {
  tag: string
  attrs: Record<string, string>
  children: SvgFragment[]
  text?: string
}

/** 在没有 DOMParser 的环境（如 Node 断言）下退化为正则提取元素，仅保留标签与属性。 */
function fragmentByRegex(body: string): SvgFragment[] {
  const out: SvgFragment[] = []
  const tagRe = /<([a-zA-Z][\w:.-]*)([^>]*?)\/?>/g
  const attrRe = /([\w:.-]+)\s*=\s*"([^"]*)"|([\w:.-]+)\s*=\s*'([^']*)'/g
  let match: RegExpExecArray | null
  while ((match = tagRe.exec(body))) {
    if (match[1] === 'svg' || match[1].startsWith('/')) continue
    const attrs: Record<string, string> = {}
    let attr: RegExpExecArray | null
    while ((attr = attrRe.exec(match[2]))) attrs[attr[1] ?? attr[3]] = attr[2] ?? attr[4] ?? ''
    attrRe.lastIndex = 0
    out.push({ tag: match[1], attrs, children: [] })
  }
  return out
}

/** 解析第三方 SVG 片段；优先 DOMParser，保留嵌套结构，无 DOMParser 时降级为平铺元素。 */
export function parseSvgBody(body: string): SvgFragment[] {
  const Parser = (globalThis as any).DOMParser
  if (typeof Parser === 'function') {
    try {
      const doc = new Parser().parseFromString(`<svg xmlns="${NS}">${body}</svg>`, 'image/svg+xml')
      const root = doc?.documentElement
      if (root && String(root.tagName).toLowerCase() !== 'parsererror') {
        const convert = (el: any): SvgFragment => {
          const attrs: Record<string, string> = {}
          const names: string[] = el.getAttributeNames ? Array.from(el.getAttributeNames()) : []
          for (const name of names) {
            const value = el.getAttribute(name)
            if (value !== null && value !== undefined) attrs[name] = String(value)
          }
          const children: SvgFragment[] = []
          const nodes: any[] = el.childNodes ? Array.from(el.childNodes) : []
          for (const node of nodes) if (node.nodeType === 1) children.push(convert(node))
          return { tag: String(el.tagName ?? ''), attrs, children, text: el.textContent ?? undefined }
        }
        const nodes: any[] = root.childNodes ? Array.from(root.childNodes) : []
        return nodes.filter(node => node.nodeType === 1).map(convert)
      }
    } catch { /* 降级 */ }
  }
  return fragmentByRegex(body)
}

/** 把解析结果实例化为当前文档的 SVG 元素；传 color 时把 currentColor 替换成图标颜色并补默认 fill。 */
function materialize(fragment: SvgFragment, color?: string): SVGElement {
  const el = svgElement(fragment.tag)
  for (const key of Object.keys(fragment.attrs)) {
    const value = fragment.attrs[key]
    el.setAttribute(key, (key === 'fill' || key === 'stroke') && value === 'currentColor' && color ? color : value)
  }
  const containers = ['g', 'defs', 'mask', 'clippath', 'clipPath', 'title', 'symbol', 'use']
  if (color && !fragment.attrs.fill && !containers.includes(fragment.tag) && !containers.includes(fragment.tag.toLowerCase())) {
    el.setAttribute('fill', color)
  }
  for (const child of fragment.children) el.appendChild(materialize(child, color))
  if (fragment.text && !fragment.children.length) el.textContent = fragment.text
  return el
}

/** 供 svgMarkup / 字符串导出使用：只替换 currentColor，不改动原始片段结构。 */
export function colorizeSvgBody(body: string, color: string): string {
  return body.replace(/currentColor/g, color)
}

/** 从 SVG 片段里提取 <path d>，用于 paths 形态的兼容注册（例如无 DOMParser 的降级）。 */
export function pathsFromSvgBody(body: string): string[] {
  const paths: string[] = []
  const re = /<path\b[^>]*\bd\s*=\s*"([^"]*)"/g
  let match: RegExpExecArray | null
  while ((match = re.exec(body))) paths.push(match[1])
  return paths
}

/** 图标注册表：内置图标在构造时注册，业务可通过 register / 第三方图标源扩展。 */
export type IconSymbolDef = { id: string; body: string; viewBox: string }

export class IconLibrary extends Registry<IconDef> {
  /** iconfont symbol 方式的 <symbol> 定义，随每次渲染写入 defs */
  private symbolDefs = new Map<string, IconSymbolDef>()

  constructor(builtins: IconOptions[] = []) {
    super()
    builtins.forEach(icon => this.register({ ...icon, source: 'builtin' }))
  }

  /** 内置图标以 source 标记，注销保护沿用统一 Registry 语义。 */
  protected isProtected(item: IconDef): boolean { return item.source === 'builtin' }

  register(options: IconOptions): this {
    const def: IconDef = {
      label: options.name,
      filled: false,
      viewBox: DEFAULT_VIEWBOX,
      source: 'custom',
      ...options,
      paths: options.paths ?? []
    }
    this.define(def)
    return this
  }

  registerMany(options: IconOptions[]): this {
    options.forEach(icon => this.register(icon))
    return this
  }

  /** 注册 iconfont symbol 定义（通常是 1024 网格），节点通过 symbol 形态引用。 */
  registerSymbol(id: string, body: string, viewBox = '0 0 1024 1024'): this {
    this.symbolDefs.set(id, { id, body, viewBox })
    return this
  }

  getSymbols(): IconSymbolDef[] { return [...this.symbolDefs.values()] }

  get(name?: string): IconDef | undefined {
    return name ? this.defs.get(name) : undefined
  }

  has(name?: string): boolean { return !!name && this.defs.has(name) }

  list(): IconDef[] { return [...this.defs.values()] }

  /** 按来源/提供方统计，便于演示页展示第三方图标接入情况。 */
  sources(): Record<IconSource | 'total' | 'providers', number | string[]> {
    const counts: Record<string, number> = { builtin: 0, iconify: 0, iconfont: 0, custom: 0 }
    const providers = new Set<string>()
    for (const def of this.defs.values()) {
      counts[def.source ?? 'custom'] = (counts[def.source ?? 'custom'] ?? 0) + 1
      if (def.provider) providers.add(def.provider)
    }
    return { ...counts, total: this.defs.size, providers: [...providers] } as Record<IconSource | 'total' | 'providers', number | string[]>
  }

  /** 生成可独立使用的 <svg> 字符串（用于演示页 / 导出）。 */
  svgMarkup(name: string, size = 24, color = 'currentColor'): string {
    const def = this.get(name)
    if (!def) return ''
    const viewBox = def.viewBox ?? DEFAULT_VIEWBOX
    const open = `<svg xmlns="${NS}" viewBox="${viewBox}" width="${size}" height="${size}">`
    if (def.body) return `${open}${colorizeSvgBody(def.body, color)}</svg>`
    if (def.symbol) { const [vx, vy, w, h] = viewBoxNumbers(viewBox); return `${open}<use href="#${def.symbol}" x="${vx}" y="${vy}" width="${w}" height="${h}" fill="${color}"/></svg>` }
    if (def.url) { const [, , w, h] = viewBoxNumbers(viewBox); return `${open}<image href="${def.url}" x="0" y="0" width="${w}" height="${h}"/></svg>` }
    if (def.char) return `${open}<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-size="${viewBoxNumbers(viewBox)[3]}" font-family="${def.fontFamily ?? 'iconfont'}" fill="${color}">${def.char}</text></svg>`
    const paths = def.paths
      .map(d => `<path d="${d}" fill="${def.filled ? color : 'none'}" stroke="${def.filled ? 'none' : color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`)
      .join('')
    return `${open}${paths}</svg>`
  }

  /** 把图标追加到已有 SVG 容器，按 body > symbol > url > char > paths 选择渲染形态。 */
  appendTo(group: SVGGElement, name: string, size: number, color: string, x = 0, y = 0): SVGGElement {
    const def = this.get(name)
    if (!def) return group
    const [vx, vy, vw, vh] = viewBoxNumbers(def.viewBox)
    const scale = size / Math.max(vw || 24, vh || 24)
    const holder = svgElement('g')
    holder.setAttribute('transform', `translate(${x - vx * scale} ${y - vy * scale}) scale(${scale})`)

    if (def.body) {
      for (const fragment of parseSvgBody(def.body)) holder.appendChild(materialize(fragment, color))
    } else if (def.symbol) {
      holder.appendChild(svgElement('use', {
        href: `#${def.symbol}`, x: String(vx), y: String(vy), width: String(vw), height: String(vh),
        fill: color, 'pointer-events': 'none'
      }))
    } else if (def.url) {
      holder.appendChild(svgElement('image', {
        href: def.url, x: String(vx), y: String(vy), width: String(vw), height: String(vh),
        'pointer-events': 'none'
      }))
    } else if (def.char) {
      const text = svgElement('text', {
        x: String(vx + vw / 2), y: String(vy + vh / 2),
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': String(vh), 'font-family': def.fontFamily ?? 'iconfont', fill: color
      })
      text.textContent = def.char
      holder.appendChild(text)
    } else {
      for (const d of def.paths) {
        holder.appendChild(svgElement('path', {
          d,
          fill: def.filled ? color : 'none',
          stroke: def.filled ? 'none' : color,
          'stroke-width': String(1.8 / scale),
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }))
      }
    }
    group.appendChild(holder)
    return group
  }
}

/** 把第三方图标库中注册的 <symbol> 定义写入 SVG defs（每帧全量重建时自动带上）。 */
export function renderIconDefs(defs: SVGDefsElement, library: IconLibrary): void {
  for (const symbol of library.getSymbols()) {
    const el = svgElement('symbol', { id: symbol.id, viewBox: symbol.viewBox })
    for (const fragment of parseSvgBody(symbol.body)) el.appendChild(materialize(fragment))
    defs.appendChild(el)
  }
}
