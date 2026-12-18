// 工具栏预置节点：拖放到画布即可创建节点，拖到已有节点上可自动建连
import { makeImageNode } from './data.js'

export const palettes = [
  {
    name: 'start', label: '开始 / 结束', color: '#16a34a', shape: 'stadium',
    make: (id, x, y) => ({
      id, x, y, width: 130, height: 62, text: '开始', shape: 'stadium', fill: '#16a34a',
      stroke: '#14532d', textColor: '#ffffff', textStyle: { fontSize: 13, fontWeight: 'bold' },
      icon: { name: 'flag', size: 18, color: '#fff' }
    })
  },
  {
    name: 'process', label: '处理步骤', color: '#0284c7', shape: 'rounded',
    make: (id, x, y) => ({
      id, x, y, width: 150, height: 68, text: '处理步骤', shape: 'rounded', radius: 10,
      fill: '#0284c7', stroke: '#075985', textColor: '#fff', textStyle: { fontSize: 13, fontWeight: 'bold' },
      icon: { name: 'box', size: 18, color: '#fff' }
    })
  },
  {
    name: 'decision', label: '条件判断', color: '#d97706', shape: 'diamond',
    make: (id, x, y) => ({
      id, x, y, width: 150, height: 100, text: '条件判断', shape: 'diamond',
      fill: '#f59e0b', stroke: '#92400e', textColor: '#fff', textStyle: { fontSize: 12, fontWeight: 'bold' },
      icon: { name: 'branch', size: 18, color: '#fff' }
    })
  },
  {
    name: 'service', label: '服务 / 复杂内容', color: '#1e293b', shape: 'rounded',
    make: (id, x, y) => ({
      id, x, y, width: 196, height: 118, shape: 'rounded', radius: 12,
      fill: '#1e293b', stroke: '#38bdf8', strokeWidth: 2, shadow: true,
      contentDirection: 'column', contentPadding: 12, contentGap: 5,
      contents: [
        { type: 'text', value: '应用服务', fontSize: 14, fontWeight: 'bold', color: '#e2e8f0' },
        { type: 'progress', progress: 60, size: 8, color: '#38bdf8', background: '#334155' },
        { type: 'badge', value: '运行中', fontSize: 11, background: '#0ea5e9', color: '#fff' },
        { type: 'button', value: '部署', action: 'deploy', background: '#0ea5e9', color: '#fff', fontSize: 12 }
      ],
      textColor: '#e2e8f0'
    })
  },
  {
    name: 'data', label: '数据存储', color: '#7c3aed', shape: 'hexagon',
    make: (id, x, y) => ({
      id, x, y, width: 150, height: 76, text: '数据库', shape: 'hexagon',
      fill: '#7c3aed', stroke: '#4c1d95', textColor: '#fff', textStyle: { fontSize: 13, fontWeight: 'bold' },
      icon: { name: 'database', size: 18, color: '#fff' }
    })
  },
  {
    name: 'image', label: '自定义图片节点', color: '#0ea5e9', shape: 'rounded',
    make: (id, x, y) => makeImageNode(id, x, y, '图片节点')
  },
  {
    name: 'monitor', label: '监控 / 告警', color: '#ca8a04', shape: 'circle',
    make: (id, x, y) => ({
      id, x, y, width: 100, height: 100, text: '监控', shape: 'circle',
      fill: '#ca8a04', stroke: '#854d0e', textColor: '#fff', textStyle: { fontSize: 12, fontWeight: 'bold' },
      icon: { name: 'eye', size: 18, color: '#fff' }, animation: 'pulse'
    })
  }
]

export const findPreset = name => palettes.find(p => p.name === name)
