import { defineConfig } from 'vite'
import { readFile, readdir } from 'node:fs/promises'
import { PAGE_SOURCES, sourceFiles } from './demo/source.js'

const base = '/go-diagram/'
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
      // Vite 处理脚本和样式，普通页面链接另行加上仓库路径。
      return html.replace(/(<a\b[^>]*?\bhref=")\/(?!\/|go-diagram\/)/g, '$1' + base)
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
