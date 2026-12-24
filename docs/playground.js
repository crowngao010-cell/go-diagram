// 插件演练场：动态 import 示例插件 → installPlugin 安装 → demo.apply 应用 → 卸载时完整回滚
import { Diagram, installPlugin, registryMap, registryNames } from '/src/index.ts'
import { installSourceViewer } from '/demo/source.js'

const THEME_KEY = 'go-diagram:demo:theme'
const el = id => document.getElementById(id)

const PLUGINS = [
  { file: 'neon-theme.js', name: 'neon-theme', label: '霓虹主题包', desc: 'themes + animations：深色主题与发光数据流动' },
  { file: 'shape-pack.js', name: 'shape-pack', label: '形状扩展包', desc: 'icons + nodePresets + lineStyles：图标、模板与双虚线' },
  { file: 'layout-pack.js', name: 'layout-pack', label: '布局扩展包', desc: 'layouts + routers：错落瀑布布局与正交折线' },
  { file: 'tool-pack.js', name: 'tool-pack', label: '工具扩展包', desc: 'tools + renderers：坐标探查工具与紧凑组合渲染器' }
]

const BASE_DATA = () => ({
  nodes: [
    { id: 'api', x: 80, y: 90, width: 150, height: 62, text: 'API 网关', shape: 'rounded' },
    { id: 'auth', x: 300, y: 60, width: 150, height: 62, text: '鉴权服务', shape: 'rounded' },
    { id: 'order', x: 300, y: 190, width: 150, height: 62, text: '订单服务', shape: 'rounded' },
    { id: 'db', x: 530, y: 120, width: 150, height: 62, text: '数据库', shape: 'stadium' },
    { id: 'log', x: 530, y: 250, width: 150, height: 62, text: '日志服务', shape: 'hexagon' }
  ],
  links: [
    { id: 'l1', from: 'api', to: 'auth', arrow: 'end', label: '校验' },
    { id: 'l2', from: 'api', to: 'order', arrow: 'end', label: '下单' },
    { id: 'l3', from: 'auth', to: 'db', arrow: 'end' },
    { id: 'l4', from: 'order', to: 'db', arrow: 'end' },
    { id: 'l5', from: 'order', to: 'log', arrow: 'end' }
  ],
  groups: [{ id: 'g-core', label: '核心服务', nodes: ['auth', 'order'], contain: false }]
})

const diagram = new Diagram('#diagram', BASE_DATA())
window.__gdPlayground = diagram
const installed = new Map()
const baseline = Object.fromEntries(registryNames().map(name => [name, registryMap()[name].size]))

// ---- 日志 ----
const log = (text, kind = '') => {
  const line = document.createElement('div')
  if (kind) line.className = kind
  line.textContent = `[${new Date().toLocaleTimeString('zh-CN', { hour12: false })}] ${text}`
  el('log').appendChild(line)
  el('log').scrollTop = el('log').scrollHeight
}
window.addEventListener('go-diagram:plugin-event', event => log(event.detail.text, 'ok'))

// ---- 注册表统计 ----
function renderStats() {
  const map = registryMap()
  el('stats').innerHTML = registryNames().map(name => {
    const size = map[name].size
    const delta = size - baseline[name]
    const badge = delta > 0 ? ` <b style="color:var(--success)">+${delta}</b>` : delta < 0 ? ` <b style="color:var(--warn)">${delta}</b>` : ''
    return `<div class="stat-row"><span>${name}</span><span><b>${size}</b>${badge}</span></div>`
  }).join('') + `<div class="stat-row" style="margin-top:6px"><span>已安装插件</span><span><b>${installed.size} / ${PLUGINS.length}</b></span></div>`
}

function renderPlugins() {
  el('pluginList').innerHTML = PLUGINS.map(p => {
    const state = installed.get(p.name)
    return `<div class="plugin-card ${state ? 'installed' : ''}">
      <h4>${p.label}</h4>
      <div class="meta">${p.name} · ${p.file}</div>
      <p>${p.desc}</p>
      <div class="actions">
        <button class="primary" data-plugin="${p.name}" ${state ? 'disabled' : ''}>安装</button>
        <button data-uninstall="${p.name}" ${state ? '' : 'disabled'}>卸载</button>
      </div>
    </div>`
  }).join('')
  el('pluginList').querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      const name = button.dataset.plugin ?? button.dataset.uninstall
      if (button.dataset.plugin) install(name)
      else uninstall(name)
    })
  })
}

async function install(name) {
  const meta = PLUGINS.find(p => p.name === name)
  if (!meta || installed.has(name)) return
  let uninstallFn
  try {
    const modules = import.meta.glob('./plugins/*.js')
    const mod = await modules[`./plugins/${meta.file}`]()
    const plugin = mod.default
    uninstallFn = installPlugin(plugin)
    mod.demo?.apply(diagram)
    installed.set(name, { uninstall: uninstallFn, demo: mod.demo })
    log(`已安装 ${name} (${plugin.version ?? '无版本'})：注入 ${mod.demo?.registrations?.length ?? 0} 个定义`, 'ok')
  } catch (error) {
    try { uninstallFn?.() } catch { /* noop */ }
    log(`安装 ${name} 失败：${error.message}`, 'err')
  }
  renderPlugins(); renderStats()
  el('hint').textContent = installed.has('tool-pack')
    ? '已启用「坐标探查」工具：点击画布任意位置，事件会记录在下方日志中。'
    : '安装插件后画布会应用对应效果；右侧统计显示 10 套注册表的条目数变化。'
}

function uninstall(name) {
  const state = installed.get(name)
  if (!state) return
  try {
    state.demo?.revert(diagram)
    state.uninstall()
    installed.delete(name)
    log(`已卸载 ${name}：定义已注销、画布效果已回滚`, 'ok')
  } catch (error) {
    log(`卸载 ${name} 异常：${error.message}`, 'err')
  }
  renderPlugins(); renderStats()
  if (!installed.has('tool-pack')) el('hint').textContent = '安装插件后画布会应用对应效果；右侧统计显示 10 套注册表的条目数变化。'
}

el('installAll').addEventListener('click', async () => {
  for (const p of PLUGINS) await install(p.name)
  log(`全部安装完成：${installed.size} 个插件生效`)
})
el('uninstallAll').addEventListener('click', () => {
  for (const p of [...PLUGINS].reverse()) uninstall(p.name)
  log('全部卸载完成：注册表已恢复基线')
})
el('resetDefault').addEventListener('click', () => {
  for (const p of [...PLUGINS].reverse()) uninstall(p.name)
  diagram.load(BASE_DATA())
  diagram.fit()
  log('已恢复默认演示数据与视图')
})

// ---- 深浅主题（与演示站 / 文档站共享持久化 key） ----
const applyTheme = (name, persist = true) => {
  document.documentElement.dataset.theme = name === 'light' || name === 'ocean' ? 'light' : 'dark'
  el('themeSelect').value = name
  if (persist) try { localStorage.setItem(THEME_KEY, name) } catch { /* noop */ }
}
try { applyTheme(localStorage.getItem(THEME_KEY) || 'light', false) } catch { applyTheme('light', false) }
el('themeSelect').addEventListener('change', event => applyTheme(event.target.value))

// ---- 查看源码（复用演示站源码查看器，playground 页面清单） ----
installSourceViewer({ page: 'playground', title: '插件演练场' })

diagram.fit()
renderPlugins()
renderStats()
log('演练场就绪：点击左侧「安装」体验插件机制')
