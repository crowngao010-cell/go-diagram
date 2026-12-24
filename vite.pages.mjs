import { defineConfig } from 'vite'
import { readFile, readdir } from 'node:fs/promises'
import { PAGE_SOURCES, sourceFiles } from './demo/source.js'

// 演示站的部署基准路径。默认 /go-diagram/ 对应 GitHub Pages 仓库子路径；
// 部署到自有服务器根域名时用 DEMO_BASE=/ 构建，其它子目录用 DEMO_BASE=/demo/ 等。
const rawBase = process.env.DEMO_BASE || '/go-diagram/'
const withSlash = (rawBase.startsWith('/') ? rawBase : '/' + rawBase)
const base = withSlash.endsWith('/') ? withSlash : withSlash + '/'
const linkPrefix = base.slice(1) // '' 表示根路径部署，否则形如 'go-diagram/'
const escapedPrefix = linkPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const linkPattern = linkPrefix
  ? new RegExp(`(<a\\b[^>]*?\\bhref=")\\/(?!\\/|${escapedPrefix})`, 'g')
  : null

const pages = (await readdir('pages')).filter(name => name.endsWith('.html'))
const input = ['index.html', 'docs/index.html', 'docs/playground.html', ...pages.map(name => 'pages/' + name)]

export default defineConfig({
  base,
  build: {
    outDir: 'dist-pages',
    minify: false,
    rollupOptions: { input }
  },
  plugins: [{
    name: 'demo-pages',
    transformIndexHtml(html) {
      // Vite 处理脚本和样式，普通页面链接另行加上部署基准路径。
      // 根路径部署时不需要重写（此时拼接 '/' 会产生 '//' 协议相对地址）。
      return linkPattern ? html.replace(linkPattern, '$1' + linkPrefix) : html
    },
    async generateBundle() {
      const paths = new Set(Object.keys(PAGE_SOURCES).flatMap(page =>
        sourceFiles(page).map(file => file.path)))
      const copy = async (path, fileName) => {
        this.emitFile({ type: 'asset', fileName, source: await readFile(path) })
      }
      // 仅发布查看器列出的源码，以纯文本展示 HTML 和脚本。
      for (const path of paths) await copy(path, 'sources/' + path + '.txt')
      await copy('demo/source.css', 'demo/source.css')
      for (const name of await readdir('docs')) {
        if (/^v[\d.]+\.md$/.test(name)) await copy('docs/' + name, 'docs/' + name)
      }
    }
  }]
})
