import { LineStyleLibrary } from './LineStyleLibrary'
import { registerLineBuiltins } from './builtins'

export * from './types'
export * from './LineStyleLibrary'
export { registerLineBuiltins } from './builtins'

/** 全局线型注册表，内置线型已注册，业务可通过 lineStyles.register 扩展。 */
export const lineStyles = new LineStyleLibrary()
registerLineBuiltins(lineStyles)
