#!/usr/bin/env node
/**
 * 一键把示例库打包成「可直接静态部署的文件夹」（默认再附一份 zip 便于上传）。
 *
 *   npm run pack:demo
 *   node scripts/pack-demo.mjs --out release/my-demo --base /go-diagram/ --no-zip
 *
 * 产物目录是**自包含**的：以它为 Web 根目录即可，无需后端、无需再改路径。
 * 默认用 DEMO_BASE=root 构建，避免 /go-diagram/ 前缀导致根目录静态服务器 404。
 */
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const i = args.indexOf(name)
  const value = args[i + 1]
  return i !== -1 && value && !value.startsWith('--') ? value : fallback
}
const outDir = resolve(option('--out', 'release/go-diagram-demo'))
let base = option('--base', 'root')
const zipOnly = args.includes('--zip-only')          // 不构建，只刷新说明与压缩包
const doBuild = !args.includes('--no-build') && !zipOnly
const doZip = !args.includes('--no-zip')
const force = args.includes('--force')

// Git Bash 会把 /demo/ 转成本地路径，允许写成 demo/ 再自动补全。
if (base !== 'root' && !base.startsWith('/')) base = '/' + base
if (base !== 'root' && !base.endsWith('/')) base += '/'
if (base !== 'root' && !/^\/[A-Za-z0-9._~/-]*$/.test(base)) {
  throw new Error(`--base 必须是 root 或以 / 开头的路径，收到: ${base}\n` +
    'Windows Git Bash 请把 /demo/ 写成 demo/，或加 MSYS_NO_PATHCONV=1')
}

const existing = await stat(outDir).catch(() => null)
if (existing && doBuild) {
  const items = await readdir(outDir)
  if (items.length && !force) {
    throw new Error(`目标目录已有内容: ${outDir}\n加 --force 覆盖，或换一个 --out`)
  }
  if (items.length && force) await rm(outDir, { recursive: true, force: true })
}
await mkdir(dirname(outDir), { recursive: true })

if (doBuild) {
  const vite = resolve('node_modules/vite/bin/vite.js')
  const res = spawnSync(process.execPath, [
    vite, 'build', '--config', 'vite.pages.mjs', '--outDir', outDir
  ], {
    env: { ...process.env, DEMO_BASE: base },
    stdio: 'inherit'
  })
  if (res.status !== 0) throw new Error(`构建失败（exit ${res.status}）`)
}
if (!(await stat(join(outDir, 'index.html')).catch(() => null))) {
  throw new Error(`产物不完整: ${outDir}/index.html 不存在`)
}

const baseLabel = base === 'root' ? '/' : base
const rootHint = base === 'root'
  ? '把它整体作为 Web 根目录即可。'
  : `把它整体放到 Web 根目录的 ${baseLabel} 下（访问 ${baseLabel}），不要改目录层级。`
const deployNote = `# go-diagram 示例库 · 静态部署包

本文件夹是**自包含的静态站点**，没有后端、数据库或 SSR；${rootHint}
构建基准路径 base = ${baseLabel}（产物内的绝对路径已按此写好，部署时不要改目录层级）。

## 目录内容

- index.html / pages/*.html / docs/*.html —— 首页、16 个演示页、插件文档站与插件示例
- assets/ —— 带内容 hash 的 JS 与 CSS
- data/ —— 演示数据、基准数据、Iconify 本地图标集
- sources/ —— 「查看源码」读取的原始文件副本
- DEPLOY.md —— 本说明

## 三种部署方式

### 1. 任意静态服务器（Nginx / Apache / Caddy / CDN / OSS）

把**本文件夹的内容**整体放到 Web 根目录，例如 /usr/share/nginx/html/。
Nginx 最小可用配置（http{} 内的 server 块，root 换成实际路径）：

    server {
        listen 80;
        server_name _;
        root /usr/share/nginx/html;
        index index.html;
        charset utf-8;
        gzip on;
        gzip_types text/plain text/css text/javascript application/javascript application/json image/svg+xml;
        location /assets/ { try_files $uri =404; add_header Cache-Control "public, max-age=31536000, immutable" always; }
        location ~* \\.(txt|md)$ { try_files $uri =404; default_type text/plain; }
        location / { try_files $uri $uri/ =404; }
    }

完整版（含子路径部署、Docker、HTTPS 建议）见项目 deploy/README.md。

### 2. 本地快速验收

    npx live-server --port=8080          # 在本文件夹内执行
    # 或项目内：npm run serve:pages -- --root <本文件夹> --port 8080

### 3. 只有 Node 的机器

    node <项目>/scripts/serve-pages.mjs --root <本文件夹> --host 0.0.0.0 --port 8080

## 验收清单

访问 / 与 /index.html，再抽查 /pages/layouts.html、/docs/index.html、
/data/iconify.json、/sources/src/view/grid.ts.txt、/docs/v2.0.md 均应为 200；
浏览器里点开任一演示页的「查看源码」应能显示代码内容。

## 注意

- 若必须挂在子路径（如 /demo/），请执行 npm run pack:demo -- --base demo/ --out release/demo
  （Windows Git Bash 不要写 /demo/，会被转成本地路径），把产物放到 Web 根目录的 demo/ 下，
  并参考项目的 deploy/nginx.subpath.conf。
- 「按名称在线加载图标」会请求 https://api.iconify.design，需要出网；
  默认图标集走本地 data/iconify.json，不依赖外网。
`
await writeFile(join(outDir, 'DEPLOY.md'), deployNote, 'utf8')

// ---- 零依赖 ZIP（store 模式，不压缩，避免引入额外依赖） ----
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()
const crc32 = buf => {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const dosStamp = (d = new Date()) => ({
  time: ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff,
  date: (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff
})
async function walk(dir, prefix = '') {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name
    if (entry.isDirectory()) files.push(...await walk(join(dir, entry.name), rel))
    else files.push(rel)
  }
  return files.sort()
}
async function makeZip(dir, zipPath) {
  const files = await walk(dir)
  const stamp = dosStamp()
  const local = [], central = []
  let offset = 0
  for (const rel of files) {
    const data = await readFile(join(dir, rel))
    const name = Buffer.from(rel, 'utf8')
    const crc = crc32(data)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(0x0800, 6)       // UTF-8 文件名
    lh.writeUInt16LE(0, 8)            // store
    lh.writeUInt16LE(stamp.time, 10)
    lh.writeUInt16LE(stamp.date, 12)
    lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(data.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(name.length, 26)
    local.push(lh, name, data)

    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(0x0800, 8)
    ch.writeUInt16LE(0, 10)
    ch.writeUInt16LE(stamp.time, 12)
    ch.writeUInt16LE(stamp.date, 14)
    ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(data.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(name.length, 28)
    ch.writeUInt32LE(offset, 42)
    central.push(ch, name)
    offset += lh.length + name.length + data.length
  }
  const centralBuf = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralBuf.length, 12)
  end.writeUInt32LE(offset, 16)
  await writeFile(zipPath, Buffer.concat([...local, centralBuf, end]))
  return files.length
}

let summary = ''
const files = await walk(outDir)
const total = (await Promise.all(files.map(async f => (await stat(join(outDir, f))).size)))
  .reduce((a, b) => a + b, 0)
summary += `\n[pack:demo] 产物目录: ${outDir}`
summary += `\n[pack:demo] base=${baseLabel}，${files.length} 个文件，${(total / 1024 / 1024).toFixed(2)} MB`
if (doZip) {
  const zipPath = outDir + '.zip'
  const count = await makeZip(outDir, zipPath)
  const zipSize = (await stat(zipPath)).size
  summary += `\n[pack:demo] 压缩包: ${relative(process.cwd(), zipPath)}（${count} 项，${(zipSize / 1024 / 1024).toFixed(2)} MB）`
}
summary += base === 'root'
  ? `\n[pack:demo] 直接把该文件夹作为 Web 根目录即可静态部署，说明见目录内 DEPLOY.md`
  : `\n[pack:demo] 把该文件夹整体放到 Web 根目录的 ${baseLabel} 下（访问 ${baseLabel}），说明见目录内 DEPLOY.md`
console.log(summary)
