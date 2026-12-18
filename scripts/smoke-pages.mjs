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
ws.close()
