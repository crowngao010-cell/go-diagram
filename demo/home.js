const search = document.querySelector('#filter')
const sections = [...document.querySelectorAll('.demo-section')]
const empty = document.querySelector('#empty')

function filterExamples() {
  const words = search.value.toLowerCase().trim().split(/\s+/)
  let total = 0
  for (const section of sections) {
    let count = 0
    for (const card of section.querySelectorAll('.card')) {
      const content = (card.textContent + card.dataset.keywords).toLowerCase()
      card.hidden = !words.every(word => content.includes(word))
      if (!card.hidden) count++
    }
    section.hidden = count === 0
    section.querySelector('output').value = count
    total += count
  }
  empty.hidden = total > 0
  for (const link of document.querySelectorAll('.heading a')) {
    link.hidden = document.querySelector(link.hash).closest('section').hidden
  }
}

search.addEventListener('input', filterExamples)
document.querySelector('#reset').onclick = () => {
  search.value = ''
  filterExamples()
  search.focus()
}
window.addEventListener('pageshow', filterExamples)

// 每个缩略图使用同一套节点、端口和路径，颜色跟随主题。
const box = (x, y, w = 29, h = 22, fill = 'var(--tile)') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${fill}"/>`
const point = (x, y, r = 4, fill = 'currentColor') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const path = d => `<path d="${d}"/>`
const dashed = content => `<g stroke-dasharray="4 4">${content}</g>`
const ink = 'currentColor'
const previews = {
  production: path('M65 56H90Q98 56 98 48V30Q98 24 104 24H150M98 48V82Q98 88 104 88H150M98 56H150') +
    box(37, 42, 37, 28, ink) + '<path stroke="var(--tile)" d="M44 57h6l4-8 5 14 4-6h5"/>' +
    [13, 45, 77].map(y => box(146, y, 46) + point(156, y + 11, 2) + path(`M165 ${y + 11}h16`)).join(''),
  containers: dashed(box(41, 16, 158, 80, 'none')) +
    box(53, 28, 67, 56, 'var(--wash)') + box(131, 28, 56, 56) +
    box(62, 37, 49, 14, ink) + box(62, 61, 49, 14) + path('M143 45h32m-32 10h20m-20 10h24'),
  routing: box(98, 40, 44, 53, 'var(--wash)') +
    path('M63 76H76Q83 76 83 69V28Q83 21 90 21H153Q160 21 160 28V62Q160 69 167 69H180m-7-6 7 6-7 6') +
    box(32, 65) + box(181, 58, 29, 22, ink) + point(61, 76, 3),
  editing: dashed(path('M28 84H212M46 14V99M120 14V99M194 14V99')) +
    box(46, 51, 34, 33) + box(103, 27, 34, 57, ink) + box(160, 41, 34, 43) +
    path('M82 68h19m-14-4-5 4 5 4m9-8 5 4-5 4M139 68h19m-14-4-5 4 5 4m9-8 5 4-5 4'),
  scale: Array.from({ length: 55 }, (_, i) =>
    point(40 + i % 11 * 16, 24 + Math.floor(i / 11) * 16, 2, 'var(--tile)')).join('') +
    point(127, 51, 31, 'var(--tile)') + '<path stroke-width="7" d="M150 74l21 20"/>' +
    path('M112 41l18 18 13-17M130 59l-14 6') + point(112, 41) + point(143, 42) + point(130, 59) + point(116, 65),
  components: path('M70 56h100') + [32, 99, 166].map((x, i) =>
    box(x, 31, 42, 50) + path(`M${x} 42h42`) + point(x + 7, 37, 1) +
    `<text x="${x + 21}" y="67" text-anchor="middle" stroke="none" fill="currentColor" font-size="16" font-weight="bold">${['JS', 'V', 'R'][i]}</text>`).join(''),
  business: box(42, 22, 117, 68) + path('M51 57h21l8-14 10 30 13-39 12 28 6-5h30M159 56h27') +
    point(187, 56, 13) + '<path stroke="var(--tile)" d="M187 49v8m0 5v1"/>',
  runtime: box(30, 28, 72, 56) + box(138, 28, 72, 56) +
    path('M109 49h22l-5-5m5 19h-22l5 5M48 44l36 23M156 44l36 23') +
    [48, 156].map(x => point(x, 44, 6) + box(x + 25, 60, 20, 14)).join('')
}

const symbols = {
  editor: 'M3 3l7 18 2-8 8-2zM13 13l7 7',
  layouts: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  nodes: 'M3 3h7v7H3zM17 3l4 4-4 4-4-4zM3 18a4 4 0 1 0 8 0 4 4 0 1 0-8 0M14 14h7v7h-7z',
  links: 'M3 5h5v5H3zM16 14h5v5h-5zM8 7h4v10h4',
  groups: 'M3 3h13v13H3zM16 8h5v13H8v-5',
  dnd: 'M3 4h8v8H3zM15 4h5v5M15 15h6v6h-6zM8 12v6h4',
  data: 'M5 4h14v16H5zM9 10l-2 2 2 2m6-4 2 2-2 2m-2-6-2 8',
  bench: 'M3 19a10 10 0 1 1 18 0H3zM12 15l5-6M6 12l1 1M12 7v2'
}

for (const card of document.querySelectorAll('.card')) {
  const key = card.pathname.split('/').pop().replace('.html', '')
  const preview = previews[key]
  card.insertAdjacentHTML('afterbegin', `
    <div class="${preview ? 'preview' : 'symbol'}" aria-hidden="true">
      <svg viewBox="${preview ? '0 0 240 112' : '0 0 24 24'}">
        ${preview || path(symbols[key])}
      </svg>
    </div>
  `)
}
