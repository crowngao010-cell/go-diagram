import { Registry } from '../core/Registry'
import { NodeData } from './node'

/**
 * 节点模板库：把第三方图标库（Iconify / iconfont / 自定义源）中的图标
 * 与形状、配色打包成可复用的节点模板，批量生成节点。
 */
export type NodePreset = {
  name: string
  label?: string
  /** 来源标识，例如 iconify / iconfont */
  source?: string
  /** 引用的图标名（图标需已注册到 icons） */
  icon?: string
  make(id: string, x: number, y: number, overrides?: Partial<NodeData>): NodeData
}

export class NodePresetLibrary extends Registry<NodePreset> {
  register(preset: NodePreset): this { this.define(preset); return this }

  create(name: string, id: string, x: number, y: number, overrides?: Partial<NodeData>): NodeData {
    const preset = this.get(name)
    if (!preset) throw new Error(`未注册的节点模板：${name}`)
    return { ...preset.make(id, x, y), ...overrides }
  }
}

/** 全局节点模板注册表。 */
export const nodePresets = new NodePresetLibrary()
