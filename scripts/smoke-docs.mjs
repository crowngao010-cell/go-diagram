/**
 * 插件文档站端到端冒烟检查（可选开发工具）。
 * 需要先启动 `vite` 与带调试端口的 Chrome：
 *   chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/gd-cdp about:blank
 * 然后 `node scripts/smoke-docs.mjs`，输出 PASS/FAIL 计数，存在失败时退出码为 1。
 */
const targets = await (await fetch('http://127.0.0.1:9222/json')).json()
const page = targets.find(t => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const waiting = new Map()
const errors = []
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id) }
  if (msg.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text))
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('LOG ' + msg.params.entry.text)
}
await new Promise(resolve => ws.onopen = resolve)
const send = (method, params = {}) => new Promise(resolve => {
  const next = ++id
  waiting.set(next, resolve)
  ws.send(JSON.stringify({ id: next, method, params }))
})
const evaluate = async expression => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (res.result.exceptionDetails) throw new Error(res.result.exceptionDetails.text)
  return res.result.result.value
}
const sleep = ms => new Promise(r => setTimeout(r, ms))
const navigate = async url => { await send('Page.navigate', { url }); await sleep(1400) }

await send('Runtime.enable')
await send('Log.enable')
await send('Page.enable')

let pass = 0, fail = 0
const check = (label, condition, detail = '') => {
  if (condition) { pass++; console.log('PASS', label, detail) }
  else { fail++; console.log('FAIL', label, detail) }
}

// ---------- 文档站 ----------
await navigate('http://127.0.0.1:5173/docs/index.html')
const doc = JSON.parse(await evaluate(`JSON.stringify({
  title: document.querySelector('.doc-article h1')?.textContent,
  nav: document.querySelectorAll('#docSidebar a').length,
  toc: document.querySelectorAll('#docToc a').length,
  tables: document.querySelectorAll('.doc-table').length,
  sourceFiles: document.querySelectorAll('#sourceFiles .source-file').length,
  theme: document.documentElement.dataset.theme
})`))
check('文档站首屏渲染', doc.title === '插件体系概览' && doc.nav >= 10 && doc.toc >= 3, JSON.stringify(doc))
check('查看源码清单已接入文档站', doc.sourceFiles >= 10, `files=${doc.sourceFiles}`)
check('默认浅色主题', doc.theme === 'light')

// 左侧菜单：品牌区 / 可折叠分组 / 图标 / 当前位置指示
const nav = JSON.parse(await evaluate(`JSON.stringify({
  brand: !!document.querySelector('.nav-brand'),
  groups: document.querySelectorAll('.nav-group').length,
  heads: [...document.querySelectorAll('.nav-group-head')].map(h => ({
    label: h.querySelector('.nav-group-label')?.textContent,
    count: h.querySelector('.nav-group-count')?.textContent,
    expanded: h.getAttribute('aria-expanded'), sticky: getComputedStyle(h).position
  })),
  links: document.querySelectorAll('.nav-link').length,
  icons: [...document.querySelectorAll('.nav-link')].every(a => !!a.dataset.icon),
  active: (a => ({ text: a?.textContent, current: a?.getAttribute('aria-current') }))(document.querySelector('.nav-link.active')),
  external: [...document.querySelectorAll('.nav-link.external')].map(a => a.dataset.icon),
  toggle: !!document.getElementById('navToggle')
})`))
check('左侧菜单分组 / 图标 / 当前位置指示',
  nav.brand && nav.groups === 4 && nav.heads.length === 4 && nav.links >= 10 && nav.icons &&
  nav.heads.every(h => h.expanded === 'true' && h.sticky === 'sticky' && Number(h.count) > 0) &&
  nav.active.current === 'page' && nav.external.length === 2 && nav.toggle, JSON.stringify(nav))
const navFold = JSON.parse(await evaluate(`(()=>{
  const head = document.querySelector('.nav-group-head'), g = document.querySelector('.nav-group')
  head.click()
  const folded = { collapsed: g.classList.contains('collapsed'), expanded: head.getAttribute('aria-expanded'),
    hidden: getComputedStyle(g.querySelector('.nav-group-items')).display === 'none',
    stored: localStorage.getItem('go-diagram:docs:nav-collapsed') }
  head.click()
  return JSON.stringify({ folded, restored: !g.classList.contains('collapsed') && head.getAttribute('aria-expanded') === 'true' })
})()`))
check('分组可折叠且状态持久化', navFold.folded.collapsed && navFold.folded.expanded === 'false' &&
  navFold.folded.hidden && navFold.folded.stored === '["入门"]' && navFold.restored, JSON.stringify(navFold))
await evaluate(`(()=>{document.querySelector('.nav-group-head').click();location.hash='#/quickstart'})()`)
await sleep(180)
const autoExpand = JSON.parse(await evaluate(`JSON.stringify({
  collapsed: [...document.querySelectorAll('.nav-group')].find(g => g.dataset.group === '入门').classList.contains('collapsed'),
  active: document.querySelector('.nav-link.active')?.textContent,
  stored: localStorage.getItem('go-diagram:docs:nav-collapsed')
})`))
check('当前章节所在分组自动展开', !autoExpand.collapsed && autoExpand.active === '快速开始' && autoExpand.stored === '[]', JSON.stringify(autoExpand))
await evaluate(`location.hash = '#/overview'`)
await sleep(180)

for (const [hash, title] of [
  ['quickstart', '快速开始'], ['api', '核心 API'], ['registries', '注册表速查'],
  ['authoring', '编写一个完整插件'], ['cookbook', '常见配方'], ['best-practices', '最佳实践与迁移']
]) {
  await evaluate(`location.hash = '#/${hash}'`)
  await sleep(120)
  const state = JSON.parse(await evaluate(`JSON.stringify({
    title: document.querySelector('.doc-article h1')?.textContent,
    active: document.querySelector('#docSidebar a.active')?.textContent,
    code: document.querySelectorAll('.code-wrap').length,
    copy: document.querySelectorAll('.code-copy').length,
    highlighted: document.querySelectorAll('.code-wrap .tok-keyword').length,
    tables: document.querySelectorAll('.doc-table').length
  })`))
  check(`章节路由 ${hash}`, state.title === title && state.active === title, JSON.stringify(state))
  if (hash === 'cookbook') check('代码块高亮与复制按钮', state.code >= 8 && state.copy === state.code && state.highlighted > 0, `code=${state.code} tokens=${state.highlighted}`)
}

const search = JSON.parse(await evaluate(`(()=>{const i=document.getElementById('docSearch');i.value='installPlugin';i.dispatchEvent(new Event('input'));return JSON.stringify({hidden:document.getElementById('searchResults').hidden,hits:document.querySelectorAll('#searchResults button[data-href]').length})})()`))
check('全文搜索命中', !search.hidden && search.hits >= 3, JSON.stringify(search))
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`)

const source = JSON.parse(await evaluate(`(()=>{document.getElementById('viewSource').click();return JSON.stringify({hidden:document.getElementById('sourceOverlay').hidden,path:document.getElementById('sourcePath').textContent})})()`))
await sleep(350)
const sourceLines = await evaluate(`document.querySelectorAll('#sourceCode .src-line').length`)
check('文档站查看源码可加载原文', !source.hidden && sourceLines > 10, `${source.path} lines=${sourceLines}`)

// 源码按 JavaScript / TypeScript 两类分组与筛选
const langView = async lang => JSON.parse(await evaluate(`(()=>{
  document.querySelector('#sourceLangs [data-lang="${lang}"]').click();
  const buttons = [...document.querySelectorAll('#sourceFiles .source-file')];
  return JSON.stringify({
    active: document.querySelector('#sourceLangs .active')?.dataset.lang,
    groups: document.querySelectorAll('.source-group').length,
    titles: [...document.querySelectorAll('.source-group-title')].map(e=>e.textContent.trim()),
    count: buttons.length,
    exts: [...new Set(buttons.map(b=>b.dataset.path.split('.').pop()))],
    badges: [...new Set([...document.querySelectorAll('#sourceFiles .source-file-lang')].map(e=>e.textContent))],
    badge: document.querySelector('#sourcePath .source-lang-badge')?.textContent,
    css: !!document.querySelector('link[data-source-viewer]')
  })
})()`))
const tsView = await langView('typescript')
check('TypeScript 分类：只剩 TS 组、角标与语言徽标正确',
  tsView.active === 'typescript' && tsView.groups === 1 && tsView.exts.length === 1 && tsView.exts[0] === 'ts' &&
  tsView.badges.length === 1 && tsView.badges[0] === 'TS' && tsView.badge === 'TypeScript' && tsView.css,
  JSON.stringify(tsView))
const jsView = await langView('javascript')
check('JavaScript 分类：只剩 JS 组、角标与语言徽标正确',
  jsView.active === 'javascript' && jsView.groups === 1 && jsView.exts.every(e => ['js', 'mjs'].includes(e)) &&
  jsView.badges.length === 1 && jsView.badges[0] === 'JS' && jsView.badge === 'JavaScript',
  JSON.stringify(jsView))
const allView = await langView('all')
const keyNav = JSON.parse(await evaluate(`(()=>{const before=document.querySelector('#sourceFiles .source-file.active')?.dataset.path;document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));return JSON.stringify({before,after:document.querySelector('#sourceFiles .source-file.active')?.dataset.path})})()`))
check('全部视图含两类语言分组且键盘可跨组切换',
  allView.active === 'all' && allView.groups === 3 && allView.count === doc.sourceFiles &&
  keyNav.before !== keyNav.after, `${JSON.stringify(allView.titles)} nav=${JSON.stringify(keyNav)}`)
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`)

// ---------- 插件示例 ----------
await navigate('http://127.0.0.1:5173/docs/playground.html')
const init = JSON.parse(await evaluate(`JSON.stringify({
  cards: document.querySelectorAll('.plugin-card').length,
  rows: document.querySelectorAll('#stats .stat-row').length,
  nodes: window.__gdPlayground.data.nodes.length,
  theme: window.__gdPlayground.currentTheme,
  base: Object.fromEntries([...document.querySelectorAll('#stats .stat-row')].slice(0,10).map(r=>[r.children[0].textContent,Number(r.children[1].textContent)]))
})`))
check('插件示例初始化', init.cards === 4 && init.rows === 11 && init.nodes === 5, JSON.stringify(init))

for (const name of ['neon-theme', 'shape-pack', 'layout-pack', 'tool-pack']) {
  await evaluate(`(async()=>{document.querySelector('[data-plugin="${name}"]').click();await new Promise(r=>setTimeout(r,420));return 1})()`)
  const state = JSON.parse(await evaluate(`JSON.stringify({
    installed: document.querySelectorAll('.plugin-card.installed').length,
    added: [...document.querySelectorAll('#stats .stat-row')].slice(0,10).filter(r=>r.children[1].querySelector('b[style]')).length
  })`))
  check(`安装 ${name}`, state.installed > 0 && state.added > 0, JSON.stringify(state))
}

const toolLog = await evaluate(`(()=>{const svg=document.querySelector('#diagram svg');svg.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:500,clientY:300,pointerId:1}));return document.getElementById('log').textContent})()`)
check('自定义工具事件进入日志', toolLog.includes('探查点击'))

const pgSource = JSON.parse(await evaluate(`(()=>{document.getElementById('viewSource').click();return JSON.stringify({hidden:document.getElementById('sourceOverlay').hidden,files:document.querySelectorAll('#sourceFiles .source-file').length})})()`))
await sleep(300)
const pgSourceLines = await evaluate(`document.querySelectorAll('#sourceCode .src-line').length`)
check('插件示例查看源码', !pgSource.hidden && pgSource.files >= 7 && pgSourceLines > 20, `files=${pgSource.files} lines=${pgSourceLines}`)
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`)

await evaluate(`document.getElementById('uninstallAll').click()`)
await sleep(500)
const after = JSON.parse(await evaluate(`JSON.stringify({
  installed: document.querySelectorAll('.plugin-card.installed').length,
  nodes: window.__gdPlayground.data.nodes.length,
  theme: window.__gdPlayground.currentTheme,
  route: window.__gdPlayground.currentRoute,
  base: Object.fromEntries([...document.querySelectorAll('#stats .stat-row')].slice(0,10).map(r=>[r.children[0].textContent,Number(r.children[1].textContent)]))
})`))
check('全部卸载回到注册表基线', after.installed === 0 && JSON.stringify(after.base) === JSON.stringify(init.base), JSON.stringify(after.base))
check('画布效果已回滚', after.nodes === 5 && after.theme === 'light' && after.route === 'straight', JSON.stringify(after))
check('零运行时异常', errors.length === 0, errors.slice(0, 2).join(' | '))

console.log(`==== ${pass} PASS / ${fail} FAIL (${pass + fail} total) ====`)
ws.close()
if (fail > 0) process.exitCode = 1
