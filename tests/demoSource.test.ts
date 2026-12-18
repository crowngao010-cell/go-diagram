import { existsSync, readFileSync } from 'node:fs'
import { suite, test, ok, eq } from './harness'
// 演示层为原生 JS 模块，仅取纯函数与配置，不触发 DOM 相关安装逻辑
// @ts-ignore - demo 目录不在 tsconfig include 中，由 esbuild 直接打包
import { sourceFiles, PAGE_SOURCES } from '../demo/source.js'

const PAGES = ['hub', 'layouts', 'nodes', 'links', 'groups', 'dnd', 'data', 'bench']

suite('演示站源码查看器', () => {
  test('8 个页面（含首页）都有专属源码清单', () => {
    for (const page of PAGES) {
      const files = sourceFiles(page)
      ok(files.length >= 7, `${page} 文件过少`)
      eq(files[0].label, page === 'hub' ? '源码查看器' : '页面逻辑', page)
      ok(files[0].path.startsWith(page === 'hub' ? 'demo/' : `demo/pages/${page}.js`), page)
      ok(PAGE_SOURCES[page].length >= 4, `${page} 专属模块过少`)
    }
  })

  test('文件清单无重复、扩展名受支持、文件真实存在', () => {
    for (const page of PAGES) {
      const files = sourceFiles(page)
      const paths = files.map(f => f.path)
      eq(new Set(paths).size, paths.length, `${page} 存在重复文件`)
      for (const file of files) {
        ok(/\.(js|ts|mjs|css|html|json|md)$/.test(file.path), `${page}: ${file.path} 扩展名不受支持`)
        ok(existsSync(file.path), `${page}: ${file.path} 不存在`)
        ok(!!file.label && !!file.note, `${page}: ${file.path} 缺少说明`)
      }
    }
  })

  test('通用框架 / 数据 / 样式与页面 HTML 在每页都出现', () => {
    for (const page of PAGES) {
      const paths = sourceFiles(page).map(f => f.path)
      for (const common of ['demo/kit.js', 'demo/data.js', 'demo/demo.css']) ok(paths.includes(common), `${page} 缺少 ${common}`)
      ok(paths.includes(page === 'hub' ? 'index.html' : `pages/${page}.html`), `${page} 缺少页面 HTML`)
    }
  })

  test('全部源码文件可读且非空（与 ?raw 读取同一份磁盘文件）', () => {
    const all = new Set<string>()
    for (const page of PAGES) sourceFiles(page).forEach(f => all.add(f.path))
    ok(all.size >= 30, `文件总数 ${all.size} 偏少`)
    for (const path of all) {
      const text = readFileSync(path, 'utf8')
      ok(text.length > 20, `${path} 内容为空`)
      ok(!text.startsWith('export default "'), `${path} 为 ?raw 包装内容而非源码`)
    }
  })

  test('源码查看器安装入口与按钮已接入所有演示页 HTML', () => {
    for (const page of PAGES.filter(p => p !== 'hub')) {
      const html = readFileSync(`pages/${page}.html`, 'utf8')
      ok(html.includes('/demo/demo.css'), `${page} 缺少共享样式`)
      ok(html.includes(`/demo/pages/${page}.js`), `${page} 缺少页面脚本`)
    }
    const kit = readFileSync('demo/kit.js', 'utf8')
    ok(kit.includes("id=\"viewSource\""), 'kit 缺少查看源码按钮')
    ok(kit.includes('installSourceViewer'), 'kit 未安装源码查看器')
    const hub = readFileSync('index.html', 'utf8')
    ok(hub.includes("id=\"viewSource\"") && hub.includes("installSourceViewer"), '首页未接入源码查看器')
  })
})
