import { defineConfig, loadEnv } from 'vite'
import { readFile, readdir } from 'node:fs/promises'
import { PAGE_SOURCES, sourceFiles } from './demo/source.js'
import { baiduTongjiPlugin } from './scripts/baidu-tongji.mjs'

// 百度统计站点 ID：优先读命令行 / CI 环境变量，其次读 .env.local 等 Vite env 文件。
// 不配置就不注入任何统计代码，避免污染本地数据。
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env }
const tongjiId = env.BAIDU_TONGJI_ID || ''

// 演示站的部署基准路径。默认 /go-diagram/ 对应 GitHub Pages 仓库子路径；
// 部署到自有服务器根域名时用 DEMO_BASE=root（或 DEMO_BASE=/），其它子目录用 DEMO_BASE=/demo/ 等。
const rawBase = process.env.DEMO_BASE || '/go-diagram/'
const spec = rawBase === 'root' ? '/' : rawBase
if (!/^\/[A-Za-z0-9._~/-]*$/.test(spec)) {
  throw new Error(`DEMO_BASE 必须是 '/'、'root' 或以 / 开头的路径，收到: ${rawBase}\n` +
    'Windows Git Bash 会把 DEMO_BASE=/ 转换成本地路径，请改用 DEMO_BASE=root 或加 MSYS_NO_PATHCONV=1')
}
const base = spec.endsWith('/') ? spec : spec + '/'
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
  plugins: [
    baiduTongjiPlugin(tongjiId),
    {
      name: 'demo-pages',
      transformIndexHtml(html) {
        // Vite 处理脚本和样式，普通页面链接另行加上部署基准路径。
        // 捕获组不含开头的 '/'，替换成完整的 base 才能保证是绝对路径。
        // 根路径部署时无需重写，Vite 生成的 '/' 前缀已经正确。
        return linkPattern ? html.replace(linkPattern, '$1' + base) : html
      },
      closeBundle() {
        // 构建结束就把「产物该放哪」讲清楚，避免用根目录静态服务器打开子路径产物时一片空白。
        console.log(`\n[demo-pages] 构建完成，base = ${base}`)
        if (base === '/') {
          console.log('[demo-pages] 产物部署在域名根路径 /，可直接用 live-server / Nginx 以 dist-pages 为根目录启动')
        } else {
          console.log(`[demo-pages] 产物必须部署在 ${base} 子路径下（HTML 里所有资源都是该前缀的绝对路径）`)
          console.log('[demo-pages] 若以 dist-pages 为根目录直接启动静态服务器，请改用 DEMO_BASE=root npm run build:pages')
        }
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
    }
  ]
})
