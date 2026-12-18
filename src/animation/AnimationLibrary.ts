import { Registry } from '../core/Registry'
import { AnimationDef, AnimationOptions } from './types'

/** 动画注册表（基于统一 Registry 基类）；内置动画在模块加载时注册。 */
export class AnimationLibrary extends Registry<AnimationDef> {
  register(options: AnimationOptions): this {
    this.define({
      label: options.name,
      description: '',
      target: 'both',
      duration: 1,
      css: '',
      ...options
    })
    return this
  }

  get(name?: string): AnimationDef | undefined {
    return name && name !== 'none' ? super.get(name) : undefined
  }

  has(name?: string): boolean {
    return !!name && name !== 'none' && super.has(name)
  }

  /** 汇总所有动画的 CSS，供渲染器注入 <style>。 */
  getStyleSheet(): string {
    return this.list().map(def => def.css).join('\n')
  }
}
