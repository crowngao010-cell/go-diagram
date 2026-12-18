import { writeFileSync, mkdirSync } from 'node:fs'

/** 确定性伪随机，保证每次生成的基准数据完全一致、可复现。 */
function rng(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6D2B79F5
    let x = t
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const SHAPES = ['rounded', 'rect', 'hexagon', 'ellipse', 'diamond', 'stadium']
const COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#16a34a', '#f59e0b', '#e11d48']
const LINE_TYPES = ['solid', 'dashed', 'dotted', 'double', 'double-dashed', 'dash-dot', 'triple']

export function generate(count, seed = 20261218) {
  const random = rng(seed)
  const cols = Math.max(4, Math.round(Math.sqrt(count)))
  const cellW = 220, cellH = 140
  const nodes = []
  for (let i = 0; i < count; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    nodes.push({
      id: `n${i}`,
      x: col * cellW,
      y: row * cellH,
      width: 120 + Math.floor(random() * 40),
      height: 50 + Math.floor(random() * 20),
      text: `节点 ${i}`,
      shape: SHAPES[i % SHAPES.length],
      fill: COLORS[i % COLORS.length],
      ...(i % 37 === 0 ? { textWrap: 'ellipsis' } : {})
    })
  }
  const links = []
  const link = (from, to, index) => {
    if (from === to || from < 0 || to < 0 || from >= count || to >= count) return
    links.push({
      id: `l${index}`,
      from: `n${from}`,
      to: `n${to}`,
      arrow: 'end',
      lineType: LINE_TYPES[index % LINE_TYPES.length],
      ...(index % 11 === 0 ? { label: `链路 ${index}` } : {}),
      ...(index % 17 === 0 ? { animation: 'flow' } : {})
    })
  }
  for (let i = 1; i < count; i++) link(i - 1, i, links.length)
  // 添加少量跨行 / 长距离边，覆盖标签避让与绕行场景
  const extra = Math.floor(count / 10)
  for (let k = 0; k < extra; k++) {
    const from = Math.floor(random() * count)
    const to = Math.floor(random() * count)
    link(from, to, links.length)
  }
  const groups = []
  const groupSize = 20
  for (let start = 0; start < count; start += groupSize * 4) {
    const members = nodes.slice(start, Math.min(count, start + groupSize)).map(n => n.id)
    if (members.length > 1) groups.push({ id: `g${groups.length}`, label: `分片 ${groups.length}`, nodes: members, padding: 16 })
  }
  return {
    name: `基准数据 ${count} 节点`,
    layout: 'grid',
    stats: { nodes: nodes.length, links: links.length, groups: groups.length, cols },
    nodes, links, groups,
    cases: Array.from({ length: 6 }, (_, i) => ({
      id: `TC-BENCH-${count}-${i + 1}`,
      title: `${count} 节点规模的渲染 / 布局 / 快照用例 ${i + 1}`,
      kind: ['render', 'layout', 'culling', 'snapshot', 'history', 'export'][i]
    }))
  }
}

if (process.argv[1] && process.argv[1].endsWith('gen-test-data.mjs')) {
  mkdirSync('public/data', { recursive: true })
  mkdirSync('tests/data', { recursive: true })
  const summary = []
  for (const count of [100, 500, 1000, 5000]) {
    const data = generate(count)
    const file = `public/data/bench-${count}.json`
    writeFileSync(file, JSON.stringify(data))
    summary.push({ count, file, ...data.stats, bytes: JSON.stringify(data).length })
  }
  writeFileSync('tests/data/bench-summary.json', JSON.stringify({ generatedBy: 'scripts/gen-test-data.mjs', summary }, null, 2))
  console.log(summary.map(s => `${s.count} 节点 / ${s.links} 连线 / ${s.groups} 组合 / ${(s.bytes / 1024).toFixed(1)}KB`).join('\n'))
}
