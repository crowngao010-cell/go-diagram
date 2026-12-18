import { Registry } from '../core/Registry'
import { icons } from './icons'
import { IconOptions, IconSource } from './types'
import { pathsFromSvgBody } from './IconLibrary'

/**
 * 第三方图标源适配层。
 * 默认接入 Iconify —— 与 https://icones.js.org/ 使用的是同一套开源图标数据集，
 * 通过 https://api.iconify.design 按 prefix:name 拉取；同时支持阿里 iconfont
 * （symbol / font-class 两种方式）以及任意 SVG 源码、图片 URL。
 */

/** Iconify / icones.js.org 图标浏览站 */
export const ICONIFY_BROWSE_URL = 'https://icones.js.org/'
/** icones.js.org 背后的官方图标数据 API */
export const ICONIFY_API = 'https://api.iconify.design'

export type IconifyIconData = {
  body: string
  width?: number
  height?: number
  left?: number
  top?: number
  /** 0/1/2/3 对应 0/90/180/270 度 */
  rotate?: number
  hFlip?: boolean
  vFlip?: boolean
}

export type IconifyCollection = {
  prefix: string
  width?: number
  height?: number
  icons: Record<string, IconifyIconData>
  aliases?: Record<string, { parent: string }>
}

export type IconifyOptions = {
  /** 图标数据 API，默认 https://api.iconify.design */
  api?: string
  /** 未提供前缀时使用的集合，默认 mdi */
  defaultPrefix?: string
  /** 自定义 fetch 实现（便于测试或走代理） */
  fetcher?: typeof fetch
  signal?: AbortSignal
  homepage?: string
  provider?: string
}

/** 从各种包装形态中提取 Iconify 集合：集合对象 / 数组 / {collections} / 字典。 */
export function parseIconifyCollections(payload: unknown): IconifyCollection[] {
  if (Array.isArray(payload)) return payload.flatMap(parseIconifyCollections)
  if (!payload || typeof payload !== 'object') return []
  const obj = payload as Record<string, unknown>
  if (obj.collections) return parseIconifyCollections(obj.collections)
  if (obj.icons && typeof obj.icons === 'object') {
    const prefix = typeof obj.prefix === 'string' ? obj.prefix : ''
    return [{ prefix, ...obj } as unknown as IconifyCollection]
  }
  const out: IconifyCollection[] = []
  for (const [key, value] of Object.entries(obj)) {
    if (value && typeof value === 'object' && (value as Record<string, unknown>).icons) {
      const item = value as Record<string, unknown>
      out.push({ ...item, prefix: typeof item.prefix === 'string' ? item.prefix : key } as unknown as IconifyCollection)
    }
  }
  return out
}

/** 生成带 Iconify 变换（旋转/翻转）的 SVG body。 */
function iconifyBody(entry: IconifyIconData, width: number, height: number, left: number, top: number): string {
  const rotate = (entry.rotate ?? 0) * 90
  const sx = entry.hFlip ? -1 : 1
  const sy = entry.vFlip ? -1 : 1
  if (!rotate && sx === 1 && sy === 1) return entry.body
  const cx = left + width / 2
  const cy = top + height / 2
  return `<g transform="translate(${cx} ${cy}) rotate(${rotate}) scale(${sx} ${sy}) translate(${-cx} ${-cy})">${entry.body}</g>`
}

/** 把一个 Iconify 集合转换成可注册到 icons 的图标定义。 */
export function iconifyCollectionToOptions(
  collection: IconifyCollection,
  options: { homepage?: string; provider?: string; names?: string[]; source?: IconSource } = {}
): IconOptions[] {
  const prefix = collection.prefix || 'iconify'
  const map = collection.icons ?? {}
  const aliases = collection.aliases ?? {}
  const keys = options.names
    ? options.names.map(name => {
        const idx = name.indexOf(':')
        return idx > 0 ? { prefix: name.slice(0, idx), icon: name.slice(idx + 1) } : { prefix, icon: name }
      }).filter(item => item.prefix === prefix).map(item => item.icon)
    : [...Object.keys(map), ...Object.keys(aliases)]

  const result: IconOptions[] = []
  const seen = new Set<string>()
  for (const icon of keys) {
    if (seen.has(icon)) continue
    seen.add(icon)
    const entry = map[icon] ?? (aliases[icon]?.parent ? map[aliases[icon].parent] : undefined)
    if (!entry?.body) continue
    const width = entry.width ?? collection.width ?? 24
    const height = entry.height ?? collection.height ?? 24
    const left = entry.left ?? 0
    const top = entry.top ?? 0
    const body = iconifyBody(entry, width, height, left, top)
    result.push({
      name: `${prefix}:${icon}`,
      label: `${prefix}:${icon}`,
      viewBox: `${left} ${top} ${width} ${height}`,
      body,
      paths: pathsFromSvgBody(body),
      filled: true,
      source: options.source ?? 'iconify',
      provider: options.provider ?? 'iconify',
      homepage: options.homepage ?? ICONIFY_BROWSE_URL
    })
  }
  return result
}

/** 解析任意 Iconify JSON payload（含本地同步的离线图标集文件）为图标定义。 */
export function parseIconifyJSON(payload: unknown, options: { homepage?: string; provider?: string; source?: IconSource } = {}): IconOptions[] {
  return parseIconifyCollections(payload)
    .flatMap(collection => iconifyCollectionToOptions(collection, options))
}

/** 直接把 Iconify JSON 注册进全局图标库，返回本次注册的定义。 */
export function registerIconifyJSON(payload: unknown, options: { homepage?: string; provider?: string } = {}): IconOptions[] {
  const defs = parseIconifyJSON(payload, options)
  icons.registerMany(defs)
  return defs
}

/**
 * 通过 Iconify API 拉取图标（不注册）。names 支持 `mdi:github` 或 `github`（用 defaultPrefix）。
 * 按 prefix 分组请求 `{api}/{prefix}.json?icons=a,b`，与 icones.js.org 展示的是同一批图标。
 */
export async function fetchIconify(names: string[] | string, options: IconifyOptions = {}): Promise<IconOptions[]> {
  const api = (options.api ?? ICONIFY_API).replace(/\/$/, '')
  const fetcher: typeof fetch | undefined = options.fetcher ?? (globalThis as any).fetch
  if (!fetcher) throw new Error('当前环境不支持 fetch，可通过 fetcher 注入实现')
  const groups = new Map<string, string[]>()
  for (const raw of Array.isArray(names) ? names : [names]) {
    const value = String(raw).trim()
    if (!value) continue
    const idx = value.indexOf(':')
    const prefix = idx > 0 ? value.slice(0, idx) : (options.defaultPrefix ?? 'mdi')
    const icon = idx > 0 ? value.slice(idx + 1) : value
    if (!icon) continue
    const list = groups.get(prefix) ?? []
    if (!list.includes(icon)) list.push(icon)
    groups.set(prefix, list)
  }
  const collections = await Promise.all([...groups].map(async ([prefix, list]) => {
    const url = `${api}/${encodeURIComponent(prefix)}.json?icons=${list.map(encodeURIComponent).join(',')}`
    const response = await fetcher(url, options.signal ? { signal: options.signal } : undefined)
    if (!response.ok) throw new Error(`Iconify 请求失败：${response.status} ${url}`)
    const json = await response.json()
    return { ...(json as Record<string, unknown>), prefix } as unknown as IconifyCollection
  }))
  return collections.flatMap(collection => iconifyCollectionToOptions(collection, {
    homepage: options.homepage,
    provider: options.provider,
    names: undefined
  }))
}

/** 拉取并注册 Iconify 图标，返回注册的定义列表。 */
export async function loadIconify(names: string[] | string, options: IconifyOptions = {}): Promise<IconOptions[]> {
  const defs = await fetchIconify(names, options)
  icons.registerMany(defs)
  return defs
}

/** 从任意第三方 SVG 源码注册图标（支持完整 <svg> 或内部片段）。 */
export function registerSVGIcon(name: string, svg: string, options: Partial<IconOptions> = {}): IconOptions {
  const wrapper = /<svg\b([^>]*)>([\s\S]*?)<\/svg>/i.exec(svg)
  const body = wrapper ? wrapper[2] : svg
  const viewBox = /viewBox\s*=\s*"([^"]+)"/i.exec(wrapper?.[1] ?? '')?.[1] ?? options.viewBox ?? '0 0 24 24'
  const def: IconOptions = {
    name, label: name, body, paths: pathsFromSvgBody(body), viewBox, filled: true,
    source: 'custom', provider: 'svg', ...options
  }
  icons.register(def)
  return def
}

/** 从第三方图片 URL 注册图标（png / svg 文件均可）。 */
export function registerURLIcon(name: string, url: string, options: Partial<IconOptions> = {}): IconOptions {
  const def: IconOptions = {
    name, label: name, url, viewBox: '0 0 24 24', source: 'custom', provider: 'url', ...options
  }
  icons.register(def)
  return def
}

/** 第三方图标源提供者：把名称解析成可注册的 IconOptions。 */
export type IconProvider = {
  name: string
  label?: string
  homepage?: string
  builtin?: boolean
  source?: IconSource
  resolve(names: string[], context?: Record<string, unknown>): IconOptions[] | Promise<IconOptions[]>
}

export type IconfontConfig = {
  name?: string
  label?: string
  homepage?: string
  /** 图标名前缀，默认 iconfont: */
  prefix?: string
  /** symbol id 前缀，默认 icon- */
  symbolPrefix?: string
  /** symbol 网格，默认 0 0 1024 1024 */
  viewBox?: string
  /** font-class 方式的字体族，默认 iconfont */
  fontFamily?: string
  /** name -> symbol id；若值是 SVG 片段则自动注册为 <symbol> 定义 */
  symbols?: Record<string, string>
  /** name -> Unicode 字符（font-class / Unicode 方式） */
  chars?: Record<string, string>
  /** 需要注入 defs 的 symbol 定义：symbol id -> SVG 片段 */
  symbolDefs?: Record<string, string>
}

/** 创建一个 iconfont 提供者，再注册到 iconSources 即可按名称加载。 */
export function createIconfontProvider(config: IconfontConfig = {}): IconProvider {
  const name = config.name ?? 'iconfont'
  const prefix = config.prefix ?? 'iconfont:'
  const symbolPrefix = config.symbolPrefix ?? 'icon-'
  const viewBox = config.viewBox ?? '0 0 1024 1024'
  const homepage = config.homepage ?? 'https://www.iconfont.cn/'
  for (const [id, body] of Object.entries(config.symbolDefs ?? {})) icons.registerSymbol(id, body, viewBox)

  return {
    name,
    label: config.label ?? '阿里 iconfont',
    homepage,
    source: 'iconfont',
    resolve(names: string[]) {
      const defs: IconOptions[] = []
      for (const raw of names) {
        const short = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
        const iconName = `${prefix}${short}`
        const symbol = config.symbols?.[short]
        if (symbol) {
          const isBody = symbol.trim().startsWith('<')
          const id = isBody ? `${symbolPrefix}${short}` : symbol
          if (isBody) icons.registerSymbol(id, symbol, viewBox)
          defs.push({
            name: iconName, label: short, symbol: id, viewBox,
            source: 'iconfont', provider: name, homepage
          })
        } else if (config.chars?.[short]) {
          defs.push({
            name: iconName, label: short, char: config.chars[short],
            fontFamily: config.fontFamily ?? 'iconfont', viewBox: '0 0 24 24',
            source: 'iconfont', provider: name, homepage
          })
        }
      }
      return defs
    }
  }
}

/** 图标源注册表，管理 Iconify / iconfont / 自定义第三方源。 */
export class IconSourceLibrary extends Registry<IconProvider> {
  private defaultName = 'iconify'

  constructor() {
    super()
    this.register({
      name: 'iconify',
      label: 'Iconify / icones.js.org',
      builtin: true,
      homepage: ICONIFY_BROWSE_URL,
      source: 'iconify',
      resolve: (names, context) => fetchIconify(names, {
        api: typeof context?.api === 'string' ? context.api : undefined,
        defaultPrefix: typeof context?.defaultPrefix === 'string' ? context.defaultPrefix : undefined,
        fetcher: context?.fetcher as typeof fetch | undefined,
        homepage: ICONIFY_BROWSE_URL,
        provider: 'iconify'
      })
    })
  }

  get default(): string { return this.defaultName }

  setDefault(name: string): this {
    if (super.has(name)) this.defaultName = name
    return this
  }

  register(provider: IconProvider): this { this.define(provider); return this }

  /** 内置 iconify 源不可注销。 */
  unregister(name: string): boolean { return super.unregister(name) }

  get(name?: string): IconProvider | undefined { return super.get(name ?? this.defaultName) }
  has(name?: string): boolean { return super.has(name ?? this.defaultName) }

  /** 按指定源加载图标并注册到全局图标库；返回本次新增的定义。 */
  async load(names: string[] | string, provider = this.defaultName, context?: Record<string, unknown>): Promise<IconOptions[]> {
    const source = super.get(provider)
    if (!source) throw new Error(`未注册的图标源：${provider}`)
    const list = Array.isArray(names) ? names : [names]
    const defs = await source.resolve(list, context)
    icons.registerMany(defs)
    return defs
  }

  /** 便捷：注册 iconfont 源并返回 provider。 */
  registerIconfont(config: IconfontConfig = {}): IconProvider {
    const provider = createIconfontProvider(config)
    this.register(provider)
    return provider
  }

  registerSVG(name: string, svg: string, options?: Partial<IconOptions>): IconOptions {
    return registerSVGIcon(name, svg, options)
  }

  registerURL(name: string, url: string, options?: Partial<IconOptions>): IconOptions {
    return registerURLIcon(name, url, options)
  }
}

/** 全局第三方图标源注册表，默认源为 Iconify（icones.js.org 数据集）。 */
export const iconSources = new IconSourceLibrary()

/** 内置 Iconify 提供者（可直接传给自定义 IconSourceLibrary）。 */
export const iconifyProvider: IconProvider = iconSources.get('iconify')!
