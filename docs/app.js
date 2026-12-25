// 插件文档站：hash 路由、分组导航、全文搜索、代码高亮/复制、深浅主题、查看源码
import { SECTIONS, GROUPS, sectionText } from './content.js'
import { installSourceViewer, highlightLines } from '/demo/source.js'

const THEME_KEY = 'go-diagram:demo:theme'
const el = id => document.getElementById(id)
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 行内富文本：链接、`反引号` 代码、**加粗**。 */
const rich = text => esc(text)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/`([^`]+)`/g, '<code class="inline">$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

const slug = (text, index) => `sec-${index}-${String(text).replace(/[^\w\u4e00-\u9fa5]+/g, '-').slice(0, 24)}`

function codeHtml(block) {
  const lines = highlightLines(block.code ?? '')
  const body = lines.map((line, i) =>
    `<span class="code-line"><span class="code-no">${i + 1}</span>${line || ' '}</span>`).join('\n')
  return `<div class="code-wrap">
    <span class="code-lang">${esc(block.lang ?? 'ts')}</span>
    <button class="code-copy" type="button">复制</button>
    <pre><code>${body}</code></pre>
  </div>`
}

function tableHtml(block) {
  const head = `<tr>${(block.head ?? []).map(cell => `<th>${rich(cell)}</th>`).join('')}</tr>`
  const rows = (block.rows ?? []).map(row =>
    `<tr>${row.map(cell => `<td>${rich(cell)}</td>`).join('')}</tr>`).join('')
  return `<table class="doc-table">${head}${rows}</table>`
}

/** 功能点 → 组件示例卡片：标题、关键 API、可运行片段与示例页入口。 */
function examplesHtml(block) {
  return `<div class="doc-examples">${(block.items ?? []).map(item => {
    const lines = highlightLines(item.code ?? '')
    return `<article class="doc-example">
      <div class="doc-example-head">
        <span class="doc-example-tag">${esc(item.tag ?? '示例')}</span>
        <h3>${esc(item.title)}</h3>
        <a class="doc-example-link" href="${esc(item.href)}">打开组件示例 →</a>
      </div>
      <p>${rich(item.desc)}</p>
      <div class="doc-example-apis"><span>关键 API</span>${rich(item.apis ?? '')}</div>
      <pre class="doc-example-code"><code>${lines.map(line => `<span class="code-line">${line || ' '}</span>`).join('\n')}</code></pre>
    </article>`
  }).join('')}</div>`
}

function renderBlocks(section) {
  const out = []
  let headingIndex = 0
  for (const block of section.blocks ?? []) {
    if (block.type === 'h') {
      out.push(`<h2 id="${slug(block.text, headingIndex++)}">${rich(block.text)}</h2>`)
    } else if (block.type === 'p') out.push(`<p>${rich(block.text)}</p>`)
    else if (block.type === 'list') out.push(`<ul>${(block.items ?? []).map(item => `<li>${rich(item)}</li>`).join('')}</ul>`)
    else if (block.type === 'code') out.push(codeHtml(block))
    else if (block.type === 'table') out.push(tableHtml(block))
    else if (block.type === 'examples') out.push(examplesHtml(block))
    else if (block.type === 'note') out.push(`<div class="doc-note ${block.warn ? 'warn' : ''}">${rich(block.text)}</div>`)
    else if (block.type === 'html') out.push(block.html)
  }
  return out.join('\n')
}

function renderToc(section) {
  const heads = (section.blocks ?? []).filter(b => b.type === 'h')
  el('docToc').innerHTML = `<h4>本页目录</h4>` + heads.map((b, i) =>
    `<a href="#${slug(b.text, i)}">${esc(b.text)}</a>`).join('')
}

// ---- 左侧导航：分组折叠状态（localStorage 持久化），当前章节所在分组始终展开 ----
const COLLAPSE_KEY = 'go-diagram:docs:nav-collapsed'
let collapsedGroups = new Set()
try { collapsedGroups = new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || '[]')) } catch { /* 隐私模式 */ }
const saveCollapsed = () => {
  try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...collapsedGroups])) } catch { /* noop */ }
}

const NAV_ICONS = {
  overview: '◎', quickstart: '▹', api: '◆', 'core-api': '✦', registries: '◇',
  authoring: '▣', cookbook: '▤', 'best-practices': '▥', playground: '▶'
}

function renderSidebar(current) {
  const byId = Object.fromEntries(SECTIONS.map(s => [s.id, s]))
  const groupOfActive = byId[current]?.group
  if (groupOfActive && collapsedGroups.has(groupOfActive)) {
    collapsedGroups.delete(groupOfActive)
    saveCollapsed()
  }
  const chapters = SECTIONS.filter(s => !s.external).length
  el('docSidebar').innerHTML = `
    <div class="nav-brand">
      <span class="nav-brand-name">go-diagram</span><span class="nav-brand-badge">v1.0</span>
      <div class="nav-brand-sub">插件文档 · ${chapters} 章 · 10 套注册表</div>
    </div>
    ${GROUPS.map((group, index) => {
      const isCollapsed = collapsedGroups.has(group.label)
      return `<section class="nav-group ${isCollapsed ? 'collapsed' : ''}" data-group="${esc(group.label)}">
        <button class="nav-group-head" type="button" aria-expanded="${!isCollapsed}" aria-controls="nav-group-${index}">
          <span class="nav-group-label">${esc(group.label)}</span>
          <span class="nav-group-count">${group.items.length}</span>
          <span class="nav-chevron"></span>
        </button>
        <div class="nav-group-items" id="nav-group-${index}">
          ${group.items.map(id => {
            const section = byId[id]
            const href = section.external ? section.external : `#/${id}`
            return `<a href="${href}" class="nav-link ${id === current ? 'active' : ''} ${section.external ? 'external' : ''}" data-icon="${NAV_ICONS[id] ?? '·'}"${id === current ? ' aria-current="page"' : ''}>${esc(section.title)}</a>`
          }).join('')}
        </div>
      </section>`
    }).join('')}
    <div class="nav-about">
      <div class="nav-about-title">关于</div>
      <a href="https://github.com/crowngao010-cell/go-diagram#readme" class="nav-link external" data-icon="↗">项目 README</a>
      <a href="../index.html" class="nav-link" data-icon="←">返回示例库</a>
    </div>`
  el('docSidebar').querySelector('.nav-link.active')?.scrollIntoView({ block: 'nearest' })
}

// 折叠交互用事件委托，避免 renderSidebar 重建 DOM 后监听丢失
el('docSidebar').addEventListener('click', event => {
  const head = event.target.closest('.nav-group-head')
  if (!head) return
  const group = head.closest('.nav-group')
  const collapsed = !group.classList.contains('collapsed')
  group.classList.toggle('collapsed', collapsed)
  head.setAttribute('aria-expanded', String(!collapsed))
  if (collapsed) collapsedGroups.add(group.dataset.group)
  else collapsedGroups.delete(group.dataset.group)
  saveCollapsed()
})
el('navToggle').addEventListener('click', event => {
  const hidden = document.body.classList.toggle('nav-hidden')
  event.currentTarget.setAttribute('aria-expanded', String(!hidden))
})

const versions = el('versionsMenu')
function closeOutside(event) {
  if (versions.open && !versions.contains(event.target)) versions.open = false
}
document.addEventListener('click', closeOutside)
document.addEventListener('focusin', closeOutside)
versions.addEventListener('keydown', event => {
  if (event.key === 'Escape' && versions.open) {
    versions.open = false
    versions.querySelector('summary').focus()
  }
})

function render(id) {
  const section = SECTIONS.find(s => s.id === id && !s.external) ?? SECTIONS[0]
  renderSidebar(section.id)
  el('docMain').innerHTML = `<article class="doc-article">
    <h1>${esc(section.title)}</h1>
    <p class="lead">${esc(section.lead)}</p>
    ${renderBlocks(section)}
    <p style="margin-top:32px;color:var(--muted);font-size:11px">go-diagram 插件文档 · ${SECTIONS.filter(s => !s.external).length} 章 · 10 套注册表 · <a href="playground.html">打开插件示例 →</a></p>
  </article>`
  renderToc(section)
  el('docMain').scrollTop = 0
  // 代码块复制按钮
  const blocks = (section.blocks ?? []).filter(b => b.type === 'code')
  el('docMain').querySelectorAll('.code-copy').forEach((button, index) => {
    button.addEventListener('click', async () => {
      const text = blocks[index]?.code ?? ''
      let ok = false
      try { await navigator.clipboard.writeText(text); ok = true } catch { /* 降级 */ }
      if (!ok) {
        try {
          const area = document.createElement('textarea')
          area.value = text; area.style.cssText = 'position:fixed;left:-9999px;opacity:0'
          document.body.appendChild(area); area.select(); ok = document.execCommand('copy'); area.remove()
        } catch { /* noop */ }
      }
      button.textContent = ok ? '已复制' : '复制失败'
      setTimeout(() => { button.textContent = '复制' }, 1400)
    })
  })
  document.title = `go-diagram · ${section.title}`
}

// ---- 搜索 ----
const results = el('searchResults')
function search(query) {
  const q = query.trim().toLowerCase()
  if (!q) { results.hidden = true; results.innerHTML = ''; return }
  const hits = SECTIONS.map(s => ({ section: s, text: sectionText(s).toLowerCase() }))
    .filter(hit => hit.text.includes(q) || hit.section.title.toLowerCase().includes(q))
  if (!hits.length) {
    results.innerHTML = `<button disabled>没有匹配的内容</button>`
  } else {
    results.innerHTML = hits.map(({ section, text }) => {
      const at = text.indexOf(q)
      const snippet = at >= 0 ? text.slice(Math.max(0, at - 40), at + 90).replace(/\s+/g, ' ').trim() : section.lead
      const href = section.external ?? `#/${section.id}`
      return `<button data-href="${href}"><span class="sr-title">${esc(section.title)}</span><span class="sr-snippet">…${esc(snippet)}…</span></button>`
    }).join('')
  }
  results.hidden = false
}
el('docSearch').addEventListener('input', event => search(event.target.value))
results.addEventListener('click', event => {
  const button = event.target.closest('button[data-href]')
  if (!button) return
  const href = button.dataset.href
  results.hidden = true
  el('docSearch').value = ''
  if (href.startsWith('#')) { location.hash = href; render(href.slice(2)) }
  else location.href = href
})
document.addEventListener('click', event => {
  if (!event.target.closest('.doc-search')) results.hidden = true
})
document.addEventListener('keydown', event => { if (event.key === 'Escape') results.hidden = true })

// ---- 深浅主题（与示例库共享持久化 key） ----
const applyTheme = (name, persist = true) => {
  document.documentElement.dataset.theme = name === 'light' || name === 'ocean' ? 'light' : 'dark'
  el('themeSelect').value = name
  if (persist) try { localStorage.setItem(THEME_KEY, name) } catch { /* 隐私模式 */ }
}
try { applyTheme(localStorage.getItem(THEME_KEY) || 'light', false) } catch { applyTheme('light', false) }
el('themeSelect').addEventListener('change', event => applyTheme(event.target.value))

// ---- 查看源码（复用示例库源码查看器，docs 页面清单） ----
installSourceViewer({ page: 'docs', title: '插件文档' })

// ---- hash 路由 ----
const currentId = () => (location.hash.startsWith('#/') ? location.hash.slice(2) : 'overview')
window.addEventListener('hashchange', () => render(currentId()))
render(currentId())
