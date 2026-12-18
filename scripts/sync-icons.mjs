/**
 * 同步默认第三方图标集：读取 package.json 的 iconSources.iconify 配置，
 * 通过 Iconify API（icones.js.org 使用的同一套图标数据）拉取图标，
 * 生成 public/data/iconify.json，供演示页离线默认加载。
 *
 *   yarn icons:sync              # 按配置同步
 *   yarn icons:sync mdi:home     # 额外追加图标名（临时，不写回 package.json）
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
const config = pkg.iconSources?.iconify ?? {}
const api = String(config.api ?? 'https://api.iconify.design').replace(/\/$/, '')
const browse = config.browse ?? 'https://icones.js.org/'
const output = String(config.output ?? 'public/data/iconify.json')
const sets = config.sets ?? {}

// 命令行可临时追加 prefix:icon
for (const arg of process.argv.slice(2)) {
  const idx = arg.indexOf(':')
  if (idx < 1) continue
  const prefix = arg.slice(0, idx)
  const icon = arg.slice(idx + 1)
  sets[prefix] = [...new Set([...(sets[prefix] ?? []), icon])]
}

const collections = {}
let total = 0
for (const [prefix, names] of Object.entries(sets)) {
  const list = [...new Set(names.map(String))]
  const url = `${api}/${encodeURIComponent(prefix)}.json?icons=${list.map(encodeURIComponent).join(',')}`
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`Iconify 请求失败：${response.status} ${url}`)
  const json = await response.json()
  const icons = json.icons ?? {}
  const aliases = json.aliases ?? {}
  const missing = list.filter(name => !icons[name] && !aliases[name])
  collections[prefix] = {
    prefix,
    width: json.width ?? 24,
    height: json.height ?? 24,
    icons,
    ...(Object.keys(aliases).length ? { aliases } : {})
  }
  total += Object.keys(icons).length
  console.log(`${prefix}: ${Object.keys(icons).length}/${list.length} 个图标${missing.length ? `，未找到：${missing.join(', ')}` : ''}`)
}

const payload = {
  name: 'go-diagram 默认第三方图标集（Iconify / icones.js.org）',
  browse,
  api,
  syncedAt: new Date().toISOString(),
  defaultPrefix: config.defaultPrefix ?? 'mdi',
  collections
}
const target = resolve(root, output)
await mkdir(dirname(target), { recursive: true })
await writeFile(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
console.log(`已写入 ${output} · ${Object.keys(collections).length} 个集合 / ${total} 个图标 · 来源 ${browse}`)
