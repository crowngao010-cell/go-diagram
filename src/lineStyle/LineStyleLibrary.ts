import { Registry } from '../core/Registry'
import { LineStyleDef, LineStyleOptions } from './types'

/** 线型注册表（基于统一 Registry 基类），内置项受保护不可注销。 */
export class LineStyleLibrary extends Registry<LineStyleDef> {
  register(options: LineStyleOptions): this {
    this.define({
      label: options.name,
      description: '',
      strokes: [{}],
      ...options
    })
    return this
  }

  get(name?: string): LineStyleDef | undefined { return super.get(name) }
  has(name?: string): boolean { return super.has(name) }

  /** 取线型，不存在时回退到实线，保证渲染永不中断。 */
  resolve(name?: string): LineStyleDef {
    return this.get(name) ?? this.get('solid') ?? { name: 'solid', label: '实线', description: '', strokes: [{}] }
  }
}
