import { BUILTIN_ICONS } from './builtins'
import { IconLibrary } from './IconLibrary'

/** 全局图标注册表，内置图标已注册，可通过 icons.register / iconSources.load 扩展。 */
export const icons = new IconLibrary(BUILTIN_ICONS)
