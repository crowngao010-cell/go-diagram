import { Theme } from './types'

const FONT = 'Arial, "Microsoft YaHei", sans-serif'

/** 亮色主题：与 v0.4 之前的硬编码配色完全一致，保证默认行为不变。 */
export const lightTheme: Theme = {
  name: 'light', label: '亮色', description: '默认亮色主题', builtin: true,
  canvas: { background: '#f8fafc', grid: false, gridColor: '#e2e8f0', gridSize: 20, cursor: 'grab' },
  node: {
    fill: '#2563eb', stroke: '#1e3a8a', strokeWidth: 1,
    textColor: 'white', fontFamily: FONT, fontSize: 14,
    selectionStroke: '#f59e0b', haloStroke: '#f59e0b', haloDash: '5 3',
    anchorFill: '#ffffff', anchorStroke: '#2563eb'
  },
  link: {
    stroke: '#64748b', strokeWidth: 2, arrowFill: '#64748b',
    labelBackground: 'rgba(255,255,255,0.94)', labelColor: '#334155', labelStroke: '#94a3b8',
    fontFamily: FONT, hitWidth: 14
  },
  group: {
    stroke: '#38bdf8', fill: 'rgba(56,189,248,0.05)', labelColor: '#38bdf8',
    labelBackground: '#ffffff', dasharray: '7 4', strokeWidth: 1.5
  },
  overlay: {
    marqueeFill: 'rgba(37,99,235,0.12)', marqueeStroke: '#2563eb',
    previewStroke: '#2563eb', guideStroke: '#f43f5e', focusStroke: '#f59e0b'
  },
  text: { wrap: 'compress', lineHeight: 1.25, maxLines: 3 },
  vars: {}
}

export const darkTheme: Theme = {
  ...structuredClone(lightTheme),
  name: 'dark', label: '暗色', description: '深色画布与高亮连线', builtin: true,
  canvas: { background: '#0f172a', grid: true, gridColor: '#1e293b', gridSize: 20, cursor: 'grab' },
  node: { ...structuredClone(lightTheme.node), stroke: '#93c5fd', textColor: '#f8fafc' },
  link: {
    ...structuredClone(lightTheme.link), stroke: '#94a3b8', arrowFill: '#94a3b8',
    labelBackground: 'rgba(15,23,42,0.94)', labelColor: '#e2e8f0', labelStroke: '#475569'
  },
  group: { ...structuredClone(lightTheme.group), labelBackground: '#0f172a' },
  overlay: { ...structuredClone(lightTheme.overlay), marqueeFill: 'rgba(56,189,248,0.16)', marqueeStroke: '#38bdf8', previewStroke: '#38bdf8' },
  vars: {}
}

export const highContrastTheme: Theme = {
  ...structuredClone(darkTheme),
  name: 'high-contrast', label: '高对比度', description: '键盘与读屏友好的高对比度主题', builtin: true, highContrast: true,
  canvas: { background: '#000000', grid: false, gridColor: '#333333', gridSize: 20, cursor: 'grab' },
  node: { ...structuredClone(darkTheme.node), fill: '#000000', stroke: '#ffffff', strokeWidth: 2, textColor: '#ffffff', selectionStroke: '#ffff00', haloStroke: '#ffff00', anchorFill: '#000000', anchorStroke: '#ffff00' },
  link: { ...structuredClone(darkTheme.link), stroke: '#ffffff', arrowFill: '#ffffff', labelBackground: '#000000', labelColor: '#ffffff', labelStroke: '#ffffff' },
  group: { ...structuredClone(darkTheme.group), stroke: '#00ffff', labelColor: '#00ffff', labelBackground: '#000000' },
  overlay: { ...structuredClone(darkTheme.overlay), focusStroke: '#ffff00', guideStroke: '#ff00ff' },
  vars: {}
}

export const oceanTheme: Theme = {
  ...structuredClone(lightTheme),
  name: 'ocean', label: '海洋', description: '青蓝色系自定义主题示例', builtin: true,
  canvas: { background: '#ecfeff', grid: true, gridColor: '#cffafe', gridSize: 24, cursor: 'grab' },
  node: { ...structuredClone(lightTheme.node), fill: '#0891b2', stroke: '#155e75', selectionStroke: '#f97316', haloStroke: '#f97316', anchorStroke: '#0891b2' },
  link: { ...structuredClone(lightTheme.link), stroke: '#0e7490', arrowFill: '#0e7490', labelStroke: '#67e8f9' },
  group: { ...structuredClone(lightTheme.group), stroke: '#06b6d4', fill: 'rgba(6,182,212,0.07)' },
  vars: {}
}

export const BUILTIN_THEMES: Theme[] = [lightTheme, darkTheme, highContrastTheme, oceanTheme]
