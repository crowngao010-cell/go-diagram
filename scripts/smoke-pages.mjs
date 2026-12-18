/**
 * 演示站端到端冒烟检查（可选开发工具）。
 * 需要先启动 `vite` 与带调试端口的 Chrome：
 *   chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/gd-cdp about:blank
 * 然后 `node scripts/smoke-pages.mjs`，输出各页 DOM 状态与运行时异常。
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
await send('Runtime.enable')
await send('Log.enable')
await send('Page.enable')
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__gdErrors = []; window.addEventListener('error', e => window.__gdErrors.push(String(e.message))); window.addEventListener('unhandledrejection', e => window.__gdErrors.push('rejection:' + String(e.reason)));`
})

const pages = ['layouts', 'nodes', 'links', 'groups', 'dnd', 'data', 'bench']
for (const p of pages) {
  errors.length = 0
  await send('Page.navigate', { url: `http://127.0.0.1:5173/pages/${p}.html` })
  await new Promise(r => setTimeout(r, 2200))
  const expr = `JSON.stringify({
    status: (document.getElementById('status')||{}).textContent || '',
    nodes: document.querySelectorAll('#diagram [data-node-id]').length,
    toolbar: document.querySelectorAll('.view-toolbar [data-view]').length,
    overview: document.querySelectorAll('[data-overview-viewport]').length,
    overviewNodes: document.querySelectorAll('[data-overview-node]').length,
    base: ['saveData','loadData','resetDefault'].filter(id => document.getElementById(id)).length,
    theme: document.documentElement.dataset.theme,
    themeSelect: (document.getElementById('themeSelect')||{}).value,
    palette: document.querySelectorAll('.preset').length,
    sourceButton: document.getElementById('viewSource') ? 1 : 0,
    sourceFiles: document.querySelectorAll('#sourceFiles .source-file').length,
    sourceOverlayHidden: (document.getElementById('sourceOverlay')||{}).hidden,
    errors: window.__gdErrors || []
  })`
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true })
  let value = {}
  try { value = JSON.parse(res.result.result.value) } catch { value = { raw: res.result } }
  console.log(p.padEnd(9), JSON.stringify(value), errors.length ? `CDP:${errors.join(' | ').slice(0, 300)}` : '')
}

// ---- 组合展开 / 收起：卡片收紧、可双击展开 / 拖动、展开后边界恢复 ----
await send('Page.navigate', { url: 'http://127.0.0.1:5173/pages/groups.html' })
await new Promise(r => setTimeout(r, 2200))
const groupRes = await send('Runtime.evaluate', {
  expression: `(()=>{
    const d = window.__gdDiagram
    const before = d.viewModel.getGroupBounds('dev')
    d.setGroupCollapsed('dev', true)
    const card = document.querySelector('#diagram [data-node-id="dev"]')
    const rect = card?.querySelector('rect')
    const folded = { width: Number(rect?.getAttribute('width')), height: Number(rect?.getAttribute('height')),
      toggle: card?.getAttribute('data-group-toggle'), handle: card?.getAttribute('data-group-handle'),
      text: card?.querySelector('text')?.textContent }
    d.setGroupCollapsed('dev', false)
    const after = d.viewModel.getGroupBounds('dev')
    return JSON.stringify({ before, folded, after, nodes: document.querySelectorAll('#diagram [data-node-id]').length })
  })()`, returnByValue: true })
const gs = JSON.parse(groupRes.result.result.value)
const groupPass = gs.folded.width < gs.before.width / 2 && gs.folded.height <= 48 &&
  gs.folded.toggle === 'dev' && gs.folded.handle === 'dev' && gs.folded.text.includes('▸') &&
  gs.after.width === gs.before.width && gs.after.height === gs.before.height && gs.nodes === 10
console.log(groupPass ? 'PASS' : 'FAIL', '组合折叠尺寸与展开恢复', JSON.stringify(gs))

// ---- 组合右上角快捷按钮：屏幕尺寸恒定、单击展开 / 收起 ----
await send('Page.navigate', { url: 'http://127.0.0.1:5173/pages/groups.html' })
await new Promise(r => setTimeout(r, 2200))
const switchRes = await send('Runtime.evaluate', {
  expression: `(()=>{
    const d = window.__gdDiagram
    const buttons = () => [...document.querySelectorAll('#diagram [data-group-switch]')]
    const glyph = g => buttons().find(b => b.querySelector('text')?.textContent === g)
    const snap = () => ({ collapsed: d.groups.find(g => g.id === 'dev').collapsed,
      minus: buttons().filter(b => b.querySelector('text')?.textContent === '−').length,
      plus: buttons().filter(b => b.querySelector('text')?.textContent === '+').length,
      size: Math.round(glyph('−')?.querySelector('rect')?.getBoundingClientRect().width ?? 0) })
    const click = g => { const b = glyph(g); b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 })) }
    const before = snap()
    const boundsBefore = JSON.stringify(d.viewModel.getGroupBounds('dev'))
    click('−'); const folded = snap()
    click('+'); const restored = snap()
    d.zoomBy(1.5); const zoomed = snap()
    return JSON.stringify({ before, folded, restored, zoomed, boundsBefore,
      boundsAfter: JSON.stringify(d.viewModel.getGroupBounds('dev')), errors: window.__gdErrors || [] })
  })()`, returnByValue: true })
const sw = JSON.parse(switchRes.result.result.value)
const switchPass = sw.before.minus === 2 && sw.before.size === 20 && !sw.before.collapsed &&
  sw.folded.collapsed === true && sw.folded.plus === 1 && sw.folded.minus === 1 &&
  !sw.restored.collapsed && sw.restored.minus === 2 &&
  sw.zoomed.size === 20 && sw.boundsBefore === sw.boundsAfter && sw.errors.length === 0
console.log(switchPass ? 'PASS' : 'FAIL', '组合右上角快捷按钮', JSON.stringify(sw))

// ---- 布局页默认 Tree：首屏、布局切换与「恢复默认」一致 ----
await send('Page.navigate', { url: 'http://127.0.0.1:5173/pages/layouts.html' })
await new Promise(r => setTimeout(r, 2200))
const layoutRes = await send('Runtime.evaluate', {
  expression: `(()=>{
    const d = window.__gdDiagram
    const active = () => document.querySelector('[data-layout].active')?.dataset.layout
    const initial = { layout: d.currentLayout, active: active(),
      nodes: document.querySelectorAll('#diagram [data-node-id]').length }
    document.querySelector('[data-layout="grid"]').click()
    const switched = { layout: d.currentLayout, active: active() }
    document.getElementById('resetDefault').click()
    const restored = { layout: d.currentLayout, active: active() }
    return JSON.stringify({ initial, switched, restored, errors: window.__gdErrors || [] })
  })()`, returnByValue: true })
const ls = JSON.parse(layoutRes.result.result.value)
const layoutPass = ls.initial.layout === 'tree' && ls.initial.active === 'tree' && ls.initial.nodes > 0 &&
  ls.switched.layout === 'grid' && ls.switched.active === 'grid' &&
  ls.restored.layout === 'tree' && ls.restored.active === 'tree' && ls.errors.length === 0
console.log(layoutPass ? 'PASS' : 'FAIL', '布局页默认 Tree 与恢复默认', JSON.stringify(ls))

// ---- 画布背景网格：默认显示、开关可用、随缩放同步、导出一致 ----
await send('Runtime.evaluate', { expression: `localStorage.removeItem('go-diagram:demo:grid')` })
await send('Page.navigate', { url: 'http://127.0.0.1:5173/pages/layouts.html' })
await new Promise(r => setTimeout(r, 2200))
const gridRes = await send('Runtime.evaluate', {
  expression: `(()=>{
    const d = window.__gdDiagram
    const svg = document.querySelector('#diagram svg')
    const snap = () => ({
      enabled: d.grid.enabled,
      bg: svg.style.backgroundImage.includes('linear-gradient'),
      size: svg.style.backgroundSize,
      pos: svg.style.backgroundPosition,
      btn: document.querySelector('[data-view="grid"]').classList.contains('active'),
      pattern: !!document.querySelector('#diagram defs #go-diagram-grid'),
      exportGrid: d.toSVG().includes('data-export-grid="true"')
    })
    const before = snap()
    document.querySelector('[data-view="grid"]').click(); const off = snap()
    document.querySelector('[data-view="grid"]').click(); const on = snap()
    d.zoomBy(1.5); const zoom = snap()
    const aligned = Math.abs(parseFloat(zoom.pos) - d.view.offset.x) < 0.01
    return JSON.stringify({ before, off, on, zoom, aligned, errors: window.__gdErrors || [] })
  })()`, returnByValue: true })
const gr = JSON.parse(gridRes.result.result.value)
const gridPass = gr.before.enabled && gr.before.bg && gr.before.btn && gr.before.pattern && gr.before.exportGrid &&
  !gr.off.enabled && !gr.off.bg && !gr.off.btn && !gr.off.exportGrid &&
  gr.on.enabled && gr.on.bg && gr.on.btn && gr.on.exportGrid &&
  gr.zoom.size !== gr.before.size && gr.zoom.bg && gr.aligned && gr.errors.length === 0
console.log(gridPass ? 'PASS' : 'FAIL', '画布背景网格显示 / 开关 / 缩放同步', JSON.stringify(gr))
console.log('CDP errors:', errors.length ? errors.join(' | ').slice(0, 300) : 'none')
ws.close()
