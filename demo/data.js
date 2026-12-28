// 示例库共享数据：形状 / 复杂内容 / 图片节点、组合、第三方图标与节点模板
import {
  icons, iconSources, registerIconifyJSON, registerSVGIcon, nodePresets, ICONIFY_BROWSE_URL
} from '../src/index.ts'

export { ICONIFY_BROWSE_URL }

export const shapeNode = (id, x, y, text, shape, color, extra = {}) => ({
  id, x, y, width: 130, height: 66, text, shape, fill: color, stroke: '#0f172a',
  strokeWidth: 1, shadow: true, textStyle: { fontSize: 13, fontWeight: 'bold' },
  icon: { name: 'box', size: 18, position: 'top', color: '#ffffff' },
  ...extra
})

export function makeServerNode(id, x, y, label, progress, status) {
  return {
    id, x, y, width: 196, height: 132, shape: 'rounded', radius: 12,
    fill: '#1e293b', stroke: '#38bdf8', strokeWidth: 2, shadow: true,
    contentDirection: 'column', contentPadding: 12, contentGap: 5,
    contents: [
      { type: 'text', value: label, fontSize: 14, fontWeight: 'bold', color: '#e2e8f0' },
      { type: 'icon', iconSource: 'name', value: 'server', size: 18, color: '#38bdf8' },
      { type: 'progress', progress, max: 100, size: 8, color: '#38bdf8', background: '#334155' },
      { type: 'badge', value: status, fontSize: 11, background: '#0ea5e9', color: '#fff' },
      { type: 'divider', color: '#334155' },
      { type: 'button', value: '部署', action: 'deploy', background: '#0ea5e9', color: '#fff', fontSize: 12 }
    ],
    textColor: '#e2e8f0'
  }
}

export function makeImageNode(id, x, y, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150" viewBox="0 0 240 150">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0ea5e9"/><stop offset="1" stop-color="#4338ca"/>
    </linearGradient></defs>
    <rect width="240" height="150" fill="url(#g)"/>
    <circle cx="58" cy="52" r="30" fill="#fbbf24" opacity="0.9"/>
    <path d="M0 120 L70 60 L120 105 L170 55 L240 125 L240 150 L0 150 Z" fill="#0c4a6e" opacity="0.85"/>
    <path d="M0 138 L80 92 L140 130 L200 88 L240 118 L240 150 L0 150 Z" fill="#083344" opacity="0.9"/>
  </svg>`
  return {
    id, x, y, width: 160, height: 100, text: label, shape: 'rounded', radius: 12,
    image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, imageFit: 'cover',
    stroke: '#38bdf8', strokeWidth: 2, shadow: true,
    fill: '#0f172a', textColor: '#ffffff', textStyle: { fontSize: 13, fontWeight: 'bold' }
  }
}

export const baseNodes = [
  shapeNode('start', 40, 200, '需求', 'stadium', '#6366f1', { icon: { name: 'target', size: 18, color: '#fff' } }),
  makeImageNode('design', 230, 175, '架构设计'),
  shapeNode('fe', 440, 120, '前端开发', 'rounded', '#06b6d4', { icon: { name: 'lightbulb', size: 18, color: '#fff' } }),
  shapeNode('be', 440, 230, '后端开发', 'rounded', '#0891b2', { icon: { name: 'database', size: 18, color: '#fff' } }),
  shapeNode('api', 660, 175, '接口联调', 'diamond', '#0284c7', { icon: { name: 'link', size: 16, color: '#fff' }, width: 140, height: 100 }),
  makeServerNode('server1', 880, 150, '应用服务器 A', 72, '运行中'),
  makeServerNode('server2', 880, 320, '应用服务器 B', 45, '部署中'),
  shapeNode('test', 1130, 235, '集成测试', 'parallelogram', '#ea580c', { icon: { name: 'test', size: 18, color: '#fff' }, width: 140 }),
  shapeNode('monitor', 1340, 235, '监控告警', 'circle', '#ca8a04', { icon: { name: 'eye', size: 18, color: '#fff' }, width: 100, height: 100, animation: 'pulse' }),
  shapeNode('done', 1520, 235, '交付完成', 'stadium', '#059669', { icon: { name: 'flag', size: 18, color: '#fff' } })
]

const link = (from, to, extra = {}) => ({ id: `${from}-${to}`, from, to, arrow: 'end', animation: 'flow', ...extra })

export const baseLinks = [
  link('start', 'design', { label: '评审通过', lineType: 'solid' }),
  link('design', 'fe', { label: 'UI', lineType: 'dashed' }),
  link('design', 'be', { label: 'API', lineType: 'dotted' }),
  link('fe', 'api', { label: '页面', lineType: 'dash-dot' }),
  link('be', 'api', { label: '数据', lineType: 'double' }),
  link('api', 'server1', { label: '部署', animation: 'neon', lineType: 'double-dashed' }),
  link('api', 'server2', { label: '部署', animation: 'neon', lineType: 'double-dotted' }),
  link('server1', 'test', { label: '通过', lineType: 'double' }),
  link('server2', 'test', { label: '通过', lineType: 'triple' }),
  link('test', 'monitor', { label: '上线', lineType: 'long-dash' }),
  link('monitor', 'done', { label: '正常', animation: 'comet', lineType: 'railroad' })
]

export const baseGroups = [
  { id: 'dev', label: '研发阶段', nodes: ['fe', 'be', 'api'], stroke: '#0891b2', padding: 20 },
  { id: 'cluster', label: '服务集群', nodes: ['server1', 'server2'], stroke: '#38bdf8', padding: 20 }
]

export const snapshot = () => ({
  nodes: structuredClone(baseNodes),
  links: structuredClone(baseLinks),
  groups: structuredClone(baseGroups)
})

/** 同心圆布局测试案例：3 层深度 + 组合，便于直观检查分环与跨环连线 */
export const concentricData = () => {
  const nodes = [
    shapeNode('root', 0, 0, '入口 / 根', 'circle', '#4f46e5', { width: 110, height: 110 }),
    ...['gateway', 'auth', 'order', 'pay', 'stock', 'mq', 'cache', 'db', 'log', 'metric', 'backup']
      .map((id, i) => shapeNode(id, 0, 0, `服务 ${i + 1}`, ['rounded', 'hexagon', 'diamond', 'stadium'][i % 4],
        ['#0891b2', '#7c3aed', '#ea580c', '#059669', '#0284c7', '#c026d3'][i % 6]))
  ]
  const links = []
  const linkTo = (from, to, i) => links.push({ id: `cl${i}`, from, to, arrow: 'end', animation: 'flow', lineType: ['solid', 'dashed', 'double', 'dash-dot'][i % 4] })
  ;['gateway', 'auth'].forEach((to, i) => linkTo('root', to, i))
  ;['order', 'pay', 'stock'].forEach((to, i) => linkTo('gateway', to, i + 2))
  ;['mq', 'cache'].forEach((to, i) => linkTo('auth', to, i + 5))
  ;['db', 'log'].forEach((to, i) => linkTo('order', to, i + 7))
  ;['metric', 'backup'].forEach((to, i) => linkTo('pay', to, i + 9))
  const groups = [
    { id: 'core', label: '核心服务', nodes: ['gateway', 'auth', 'order', 'pay'], padding: 20 },
    { id: 'storage', label: '存储层', nodes: ['db', 'cache', 'backup'], padding: 20 }
  ]
  return { nodes, links, groups }
}

// ---- 第三方图标源 ----
const iconifyIcons = {
  start: 'mdi:rocket-launch-outline', fe: 'logos:typescript-icon', be: 'mdi:database-cog-outline',
  api: 'mdi:api', test: 'mdi:test-tube', monitor: 'mdi:monitor-eye', done: 'mdi:flag-checkered'
}
const iconfontIcons = { start: 'iconfont:rocket', design: 'iconfont:cloud', be: 'iconfont:database', done: 'iconfont:flag' }
const iconfontConfig = {
  name: 'iconfont', prefix: 'iconfont:', symbolPrefix: 'icon-go-', viewBox: '0 0 1024 1024',
  symbols: {
    cloud: '<path d="M256 704h512a160 160 0 0 0 16-319 256 256 0 0 0-488-64 176 176 0 0 0-40 383z"/>',
    rocket: '<path d="M512 96c128 96 192 224 192 352l96 96v96H224v-96l96-96c0-128 64-256 192-352z"/><path d="M384 736h256v96H384z"/>',
    database: '<path d="M512 128c-176 0-288 48-288 112v544c0 64 112 112 288 112s288-48 288-112V240c0-64-112-112-288-112zm0 96c128 0 192 32 192 48s-64 48-192 48-192-32-192-48 64-48 192-48z"/>',
    flag: '<path d="M224 128v768h96V128zm128 32v384h448l-96-96 96-96H352z"/>'
  },
  chars: { fontCheck: '\u2713' }
}
const builtinIconNames = Object.fromEntries(baseNodes.filter(n => n.icon).map(n => [n.id, n.icon.name]))
export const iconStats = { iconify: 0, iconfont: 0, hint: '' }

/** 把节点图标名切换到指定来源；图标未注册时自动回退内置图标。 */
export function assignIcons(kind) {
  baseNodes.forEach(node => {
    if (node.icon) {
      const name = kind === 'iconify' ? iconifyIcons[node.id] : kind === 'iconfont' ? iconfontIcons[node.id] : undefined
      node.icon.name = (name && icons.has(name)) ? name : builtinIconNames[node.id]
    }
    const iconItem = node.contents?.find(c => c.type === 'icon' && c.iconSource === 'name')
    if (iconItem) {
      const third = kind === 'iconify' ? 'carbon:deploy' : kind === 'iconfont' ? 'iconfont:cloud' : ''
      iconItem.value = third && icons.has(third) ? third : 'server'
    }
  })
}

/** 初始化 icones.js.org（Iconify）本地副本、iconfont symbol 源与节点模板库。 */
export async function initIcons() {
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'data/iconify.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    iconStats.iconify = registerIconifyJSON(await res.json()).length
  } catch (error) {
    iconStats.hint = `Iconify 本地图标集不可用（${error.message}），已降级内置图标`
  }
  iconSources.registerIconfont(iconfontConfig)
  iconStats.iconfont = (await iconSources.load([...Object.keys(iconfontConfig.symbols), 'fontCheck'], 'iconfont')).length
  registerSVGIcon('svg:star', '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .9-5 4.9 1.2 7L12 18l-6.2 3.3L7 14.3 2 9.4l7-.9z"/></svg>')
  nodePresets.register({
    name: 'iconify-node', label: 'Iconify 图标节点', source: 'iconify', icon: 'mdi:github',
    make: (id, x, y) => ({
      id, x, y, width: 148, height: 70, text: 'Iconify 节点', shape: 'rounded', radius: 12,
      fill: '#4338ca', stroke: '#a5b4fc', textStyle: { fontSize: 12, fontWeight: 'bold' },
      icon: { name: icons.has('mdi:github') ? 'mdi:github' : 'box', size: 20, color: '#fff' }
    })
  })
  nodePresets.register({
    name: 'iconfont-node', label: 'iconfont 图标节点', source: 'iconfont', icon: 'iconfont:rocket',
    make: (id, x, y) => ({
      id, x, y, width: 148, height: 70, text: 'iconfont 节点', shape: 'hexagon',
      fill: '#0f766e', textStyle: { fontSize: 12, fontWeight: 'bold' },
      icon: { name: 'iconfont:rocket', size: 20, color: '#fff' }
    })
  })
  nodePresets.register({
    name: 'svg-node', label: '自定义 SVG 图标节点', source: 'custom', icon: 'svg:star',
    make: (id, x, y) => ({
      id, x, y, width: 148, height: 70, text: 'SVG 图标节点', shape: 'stadium',
      fill: '#b45309', textStyle: { fontSize: 12, fontWeight: 'bold' },
      icon: { name: 'svg:star', size: 20, color: '#fde68a' }
    })
  })
  assignIcons('iconify')
}
