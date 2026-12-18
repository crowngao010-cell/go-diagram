import type { RegistryLike } from './Registry'
import { animations } from '../animation/Animation'
import { icons } from '../icon/Icon'
import { layouts } from '../layout/Layout'
import { lineStyles } from '../lineStyle/LineStyle'
import { iconSources } from '../icon/providers'
import { nodePresets } from '../model/nodePreset'
import { themes } from '../theme/Theme'
import { routers } from '../route/Route'
import { renderers, tools } from '../view/registry'

/** 全部注册表统一视图：插件按名称拿到同一套 get/has/list/unregister 契约。 */
export type RegistryMap = {
  animations: RegistryLike<any>
  icons: RegistryLike<any>
  layouts: RegistryLike<any>
  lineStyles: RegistryLike<any>
  iconSources: RegistryLike<any>
  nodePresets: RegistryLike<any>
  themes: RegistryLike<any>
  routers: RegistryLike<any>
  renderers: RegistryLike<any>
  tools: RegistryLike<any>
}

export function registryMap(): RegistryMap {
  return { animations, icons, layouts, lineStyles, iconSources, nodePresets, themes, routers, renderers, tools }
}

export function registryNames(): string[] { return Object.keys(registryMap()) }

export type PluginContext = { registries: RegistryMap }
/** 插件安装返回值可以是卸载函数，便于撤销注册。 */
export type PluginInstaller = void | (() => void)
export type Plugin = {
  name: string
  version?: string
  description?: string
  install(context: PluginContext): PluginInstaller
}

/**
 * 安装插件：把所有注册表以统一契约注入，返回卸载函数。
 * 插件可注册动画 / 图标 / 布局 / 线型 / 主题 / 路由 / 渲染器 / 工具等任意能力。
 */
export function installPlugin(plugin: Plugin): () => void {
  if (!plugin || typeof plugin.install !== 'function') throw new Error('Invalid plugin: install() is required')
  const dispose = plugin.install({ registries: registryMap() }) ?? (() => {})
  return () => { try { dispose() } catch { /* 卸载失败不影响主流程 */ } }
}

export const createPlugin = (plugin: Plugin): Plugin => plugin
