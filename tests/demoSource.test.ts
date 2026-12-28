import { existsSync, readFileSync } from 'node:fs'
import { suite, test, ok, eq } from './harness'
// 演示层为原生 JS 模块，仅取纯函数与配置，不触发 DOM 相关安装逻辑
// @ts-ignore - demo 目录不在 tsconfig include 中，由 esbuild 直接打包
import { sourceFiles, exampleFiles, exampleStats, exampleGroups, PAGE_SOURCES, LANGUAGES, langOf, langMeta, sourceStats, sourceGroups, highlightLines } from '../demo/source.js'

const PAGES = ['hub', 'production', 'containers', 'routing', 'editing', 'scale', 'components', 'business', 'runtime', 'editor', 'layouts', 'nodes', 'links', 'groups', 'dnd', 'data', 'bench', 'docs', 'playground']

suite('示例库源码查看器', () => {
  test('19 个页面（含首页与文档站）都有专属源码清单', () => {
    for (const page of PAGES) {
      const files = sourceFiles(page)
      ok(files.length >= 7, `${page} 文件过少`)
      ok(!!files[0].label && !!files[0].path, `${page} 首项缺少信息`)
      ok(PAGE_SOURCES[page].length >= 4, `${page} 专属模块过少`)
    }
    eq(sourceFiles('hub')[0].path, 'demo/source.js')
    eq(sourceFiles('layouts')[0].path, 'demo/pages/layouts.js')
    eq(sourceFiles('docs')[0].path, 'src/core/registries.ts')
    eq(sourceFiles('playground')[0].path, 'docs/playground.js')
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
      for (const common of ['demo/kit.js', 'demo/data.js', 'src/view/grid.ts', 'demo/demo.css']) ok(paths.includes(common), `${page} 缺少 ${common}`)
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

  test('源码只分 JavaScript 与 TypeScript 两类，其余归为资源', () => {
    eq(LANGUAGES.length, 3)
    eq(LANGUAGES[0].id, 'javascript')
    eq(LANGUAGES[0].short, 'JS')
    eq(LANGUAGES[1].id, 'typescript')
    eq(LANGUAGES[1].short, 'TS')
    eq(LANGUAGES[2].id, 'asset')
    for (const [ext, lang] of [
      ['js', 'javascript'], ['mjs', 'javascript'], ['cjs', 'javascript'],
      ['ts', 'typescript'], ['tsx', 'typescript'], ['mts', 'typescript'],
      ['css', 'asset'], ['html', 'asset'], ['json', 'asset'], ['md', 'asset']
    ]) eq(langOf(`a/b/demo.${ext}`), lang, `${ext} 语言判定`)
    eq(langMeta('typescript').label, 'TypeScript')
    eq(langMeta('unknown').id, 'asset')
  })

  test('每个页面同时含有 JS 与 TS 源码，分组与统计一致', () => {
    for (const page of PAGES) {
      const files = sourceFiles(page)
      const stats = sourceStats(page)
      eq(stats.all, files.length, `${page} 统计总数`)
      ok(stats.javascript > 0 && stats.typescript > 0, `${page} 缺少某一类语言源码`)
      eq(stats.javascript + stats.typescript + stats.asset, stats.all, `${page} 分类求和`)
      for (const file of files) eq(file.lang, langOf(file.path), `${page}: ${file.path} lang 字段`)

      const groups = sourceGroups(page)
      eq(groups.length, 3, `${page} 分组数`)
      eq(groups[0].id, 'javascript', `${page} 首组应为 JavaScript`)
      eq(groups[1].id, 'typescript', `${page} 次组应为 TypeScript`)
      eq(groups.reduce((sum, group) => sum + group.files.length, 0), files.length, `${page} 分组覆盖`)
      for (const group of groups) {
        eq(group.files.length, stats[group.id], `${page} ${group.id} 数量`)
        for (const file of group.files) eq(file.lang, group.id, `${page} ${group.id} 分组错项`)
      }
      for (const id of ['javascript', 'typescript', 'asset']) {
        const filtered = sourceFiles(page, id)
        eq(filtered.length, stats[id], `${page} ${id} 过滤数量`)
        ok(filtered.every(file => file.lang === id), `${page} ${id} 过滤结果混入其它语言`)
        eq(sourceGroups(page, id).length, 1, `${page} ${id} 过滤后应只剩一组`)
      }
      eq(sourceFiles(page, 'all').length, files.length, `${page} all 过滤`)
    }
  })

  test('TypeScript 源码使用专属关键字高亮，JS 不误着色', () => {
    const ts = highlightLines('export abstract class Base { override draw(): void {} }', 'typescript')[0]
    ok(ts.includes('tok-keyword">override'), 'TS 未给 override 着色')
    ok(ts.includes('tok-type">Base'), 'TS 未给类型名着色')
    const js = highlightLines('const x = 1', 'javascript')[0]
    ok(js.includes('tok-keyword">const') && js.includes('tok-number">1'), 'JS 基础高亮失效')
    ok(!highlightLines('override x', 'javascript')[0].includes('tok-keyword">override'), 'JS 模式不应着色 TS 专属关键字')
  })

  test('弹窗只展示当前组件示例专属源码', () => {
    const common = ['demo/kit.js', 'demo/data.js', 'src/view/grid.ts', 'demo/demo.css']
    for (const page of PAGES) {
      const examples = exampleFiles(page)
      const paths = new Set(examples.map(f => f.path))
      eq(examples.length, PAGE_SOURCES[page].length, `${page} 示例清单数量`)
      eq(examples[0].path, PAGE_SOURCES[page][0].path, `${page} 示例清单首项`)
      for (const path of paths) ok(sourceFiles(page).some(f => f.path === path), `${page}: ${path} 不在完整清单中`)
      for (const path of common) ok(!paths.has(path), `${page} 示例清单混入通用框架 ${path}`)
      ok(!paths.has(page === 'hub' ? 'index.html' : `pages/${page}.html`), `${page} 示例清单混入页面 HTML 骨架`)
      const stats = exampleStats(page)
      eq(stats.all, examples.length, `${page} 示例统计`)
      eq(stats.javascript + stats.typescript + stats.asset, stats.all, `${page} 示例分类求和`)
      eq(exampleGroups(page).reduce((sum, g) => sum + g.files.length, 0), examples.length, `${page} 示例分组覆盖`)
      for (const id of ['javascript', 'typescript', 'asset']) {
        eq(exampleFiles(page, id).length, stats[id], `${page} ${id} 示例过滤数量`)
        ok(exampleFiles(page, id).every(f => f.lang === id), `${page} ${id} 示例过滤结果混入其它语言`)
      }
    }
  })

  test('查看器按语言分组渲染并注入独立样式', () => {
    const source = readFileSync('demo/source.js', 'utf8')
    ok(source.includes('exampleGroups(page, lang)'), '查看器未按语言分组渲染')
    ok(source.includes('const files = exampleFiles(page)'), '查看器未使用当前示例专属源码')
    ok(source.includes('当前示例 ${stats.all} 个文件'), '查看器未标注当前示例范围')
    ok(source.includes("id=\"sourceLangs\""), '查看器缺少语言筛选按钮')
    ok(source.includes("link.dataset.sourceViewer"), '查看器未注入 source.css')
    ok(source.includes('highlightLines(source, file.lang)'), '查看器未按文件语言高亮')
    ok(existsSync('demo/source.css'), '缺少独立源码查看器样式')
    const css = readFileSync('demo/source.css', 'utf8')
    ok(css.includes('.lang-javascript') && css.includes('.lang-typescript'), '样式缺少两类语言配色')
    ok(css.includes('.source-code .tok-keyword'), '样式未隔离代码块配色')
  })

  test('源码查看器安装入口与按钮已接入所有页面 HTML', () => {
    const demoPages = PAGES.filter(p => !['hub', 'docs', 'playground'].includes(p))
    for (const page of demoPages) {
      const html = readFileSync(`pages/${page}.html`, 'utf8')
      ok(html.includes('/demo/demo.css'), `${page} 缺少共享样式`)
      ok(html.includes(`/demo/pages/${page}.js`), `${page} 缺少页面脚本`)
    }
    const kit = readFileSync('demo/kit.js', 'utf8')
    ok(kit.includes('id="viewSource"'), 'kit 缺少查看源码按钮')
    ok(kit.includes('installSourceViewer'), 'kit 未安装源码查看器')
    for (const [page, file] of [['hub', 'index.html'], ['docs', 'docs/index.html'], ['playground', 'docs/playground.html']]) {
      const html = readFileSync(file, 'utf8')
      ok(html.includes('id="viewSource"'), `${page} 缺少查看源码按钮`)
    }
    const app = readFileSync('docs/app.js', 'utf8')
    const playground = readFileSync('docs/playground.js', 'utf8')
    ok(app.includes("installSourceViewer({ page: 'docs'"), '文档站未安装源码查看器')
    ok(playground.includes("installSourceViewer({ page: 'playground'"), '插件示例未安装源码查看器')
  })
})
