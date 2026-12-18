import { AnimationLibrary } from './AnimationLibrary'
import { registerBuiltins } from './builtins'

export * from './types'
export * from './AnimationLibrary'
export * from './builtins'

/** 全局动画注册表，内置动画已注册，业务可通过 animations.register 扩展。 */
export const animations = new AnimationLibrary()
registerBuiltins(animations)
