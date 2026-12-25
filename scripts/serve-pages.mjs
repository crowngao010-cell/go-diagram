#!/usr/bin/env node
/**
 * 零依赖静态服务器：在没有 Nginx / 容器的机器上直接托管示例库产物。
 *
 *   node scripts/serve-pages.mjs --root dist-pages --port 8080 --host 0.0.0.0
 *   node scripts/serve-pages.mjs --root dist-pages --base /go-diagram/   # 模拟子路径部署
 *   PORT=8080 DEMO_BASE=root node scripts/serve-pages.mjs                 # 也可用环境变量
 *
 * 只服务静态文件，不做 SPA fallback：示例库是多页站点，缺失路径应明确 404。
 */
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const i = args.indexOf(name)
  const value = args[i + 1]
  return i !== -1 && value && !value.startsWith('--') ? value : fallback
}

const rootDir = resolve(option('--root', 'dist-pages'))
const port = Number(option('--port', process.env.PORT || '8080'))
const host = option('--host', process.env.HOST || '0.0.0.0')
const explicitBase = option('--base', process.env.DEMO_BASE)
let base = explicitBase || '/'
// 未显式指定时按产物自身推断挂载路径：默认构建的 HTML 里资源都带 /go-diagram/ 前缀，
// 直接以 dist-pages 为根启动会 404，自动对齐可以避免「页面没内容」这类误判。
if (!explicitBase) {
  const html = await readFile(join(rootDir, 'index.html'), 'utf8').catch(() => '')
  const hit = html.match(/<(?:script|link)\b[^>]*?(?:src|href)="(\/[A-Za-z0-9._~/-]+\/)?assets\//)
  if (hit?.[1]) base = hit[1]
}
if (base === 'root') base = '/'
if (!base.startsWith('/')) base = '/' + base
if (!base.endsWith('/')) base += '/'
if (!/^\/[A-Za-z0-9._~/-]*\/?$/.test(base)) {
  throw new Error(`--base 必须是 '/'、'root' 或以 / 开头的路径，收到: ${base}\n` +
    'Windows Git Bash 会把 /go-diagram/ 转换成本地路径，请加 MSYS_NO_PATHCONV=1 或写成 --base go-diagram/')
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
}

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  })
  res.end(body)
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    let pathname = decodeURIComponent(url.pathname)
    if (base !== '/') {
      if (!pathname.startsWith(base)) {
        send(res, 404, `404 Not Found\n示例库挂载在 ${base}`)
        return
      }
      pathname = '/' + pathname.slice(base.length)
    }
    const rel = normalize(pathname).replace(/^[/\\]+/, '')
    let filePath = resolve(rootDir, rel)
    if (filePath !== rootDir && !filePath.startsWith(rootDir + sep)) {
      send(res, 403, '403 Forbidden')
      return
    }
    let info = await stat(filePath).catch(() => null)
    if (info?.isDirectory()) {
      filePath = join(filePath, 'index.html')
      info = await stat(filePath).catch(() => null)
    }
    if (!info?.isFile()) {
      send(res, 404, `404 Not Found\n${url.pathname}`)
      return
    }
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream'
    const immutable = pathname.startsWith('/assets/')
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': immutable
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    })
    if (req.method === 'HEAD') { res.end(); return }
    createReadStream(filePath).pipe(res)
  } catch (error) {
    send(res, 500, `500 Internal Server Error\n${error.message}`)
  }
})

server.listen(port, host, () => {
  console.log(`go-diagram 示例库已启动: http://${host}:${port}${base}`)
  console.log(`静态目录: ${rootDir}`)
  if (!explicitBase && base !== '/') {
    console.log(`挂载路径: ${base}（从产物 index.html 自动推断，可用 --base 覆盖）`)
  }
})
