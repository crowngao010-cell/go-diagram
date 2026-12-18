import { LineStyleLibrary } from './LineStyleLibrary'

/** 注册内置线型。双线 / 多线由多条描边沿法向偏移叠加而成。 */
export function registerLineBuiltins(library: LineStyleLibrary) {
  library.register({ name: 'solid', label: '实线', description: '单条连续线', strokes: [{}], builtin: true })
  library.register({ name: 'dashed', label: '虚线', description: '等距短划线', strokes: [{ dasharray: '7 5' }], builtin: true })
  library.register({ name: 'dotted', label: '点线', description: '圆点线', strokes: [{ dasharray: '1 5', linecap: 'round' }], builtin: true })
  library.register({ name: 'dash-dot', label: '点划线', description: '长划 + 圆点交替', strokes: [{ dasharray: '12 5 1 5', linecap: 'round' }], builtin: true })
  library.register({ name: 'long-dash', label: '长虚线', description: '间隔较大的长划线', strokes: [{ dasharray: '16 7' }], builtin: true })

  library.register({ name: 'double', label: '双实线', description: '两条平行实线', strokes: [{ offset: -3 }, { offset: 3 }], builtin: true })
  library.register({ name: 'double-dashed', label: '双虚线', description: '两条平行虚线', strokes: [{ offset: -3, dasharray: '7 5' }, { offset: 3, dasharray: '7 5' }], builtin: true })
  library.register({ name: 'double-dotted', label: '双点线', description: '两条平行圆点线', strokes: [{ offset: -3, dasharray: '1 5', linecap: 'round' }, { offset: 3, dasharray: '1 5', linecap: 'round' }], builtin: true })
  library.register({ name: 'double-dash-dot', label: '双点划线', description: '两条平行点划线', strokes: [{ offset: -3, dasharray: '12 5 1 5', linecap: 'round' }, { offset: 3, dasharray: '12 5 1 5', linecap: 'round' }], builtin: true })
  library.register({ name: 'triple', label: '三实线', description: '三条平行实线', strokes: [{ offset: -5 }, {}, { offset: 5 }], builtin: true })
  library.register({ name: 'railroad', label: '铁轨线', description: '一粗一细双线', strokes: [{ offset: -3, widthScale: 0.6 }, { offset: 3, widthScale: 1.6 }], builtin: true })
}
