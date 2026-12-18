import { Registry } from '../core/Registry'
import { DiagramData, Point } from '../model/types'
import { Layout, LayoutOptions } from './types'
import { GridLayout, CircularLayout } from './simple'
import { ConcentricLayout } from './concentric'
import { TreeLayout, LayeredDigraphLayout } from './layered'
import { ForceDirectedLayout } from './force'

/** 布局排列函数：给定图数据与选项，返回 节点 id -> 坐标。 */
export type LayoutArrange = (data: DiagramData, options?: LayoutOptions) => Map<string, Point>

/** 可注册的布局来源：纯函数，或实现了 arrange 方法的 Layout 对象。 */
export type LayoutSource = Layout | LayoutArrange

/** 注册表中的一条布局定义。 */
export interface LayoutDefinition {
  name: string
  label?: string
  description?: string
  /** 内置标记：内置布局不允许被注销（但可被同名覆盖，便于业务替换默认行为） */
  builtin?: boolean
  arrange: LayoutArrange
}

/** 注册时的输入：arrange 可以是函数或 Layout 对象。 */
export interface LayoutInput {
  name: string
  label?: string
  description?: string
  builtin?: boolean
  arrange: LayoutSource
}

function toArrange(source: LayoutSource): LayoutArrange {
  return typeof source === 'function'
    ? source
    : (data, options) => source.arrange(data, options)
}

/**
 * 布局注册表。内置布局在模块加载时注册，业务可通过 layouts.register 扩展，
 * 之后即可用 diagram.layout('名称') 按名应用，无需再持有布局实例。
 */
export class LayoutRegistry extends Registry<LayoutDefinition> {
  register(input: LayoutInput): this {
    this.define({
      name: input.name,
      label: input.label ?? input.name,
      description: input.description ?? '',
      builtin: input.builtin ?? false,
      arrange: toArrange(input.arrange)
    })
    return this
  }

  /** 便捷注册：名称 + 布局对象或函数。 */
  registerAs(name: string, source: LayoutSource, meta?: Partial<LayoutInput>): this {
    return this.register({ name, ...meta, arrange: source })
  }

  /** 按名称执行布局，未注册时抛出带可用列表的清晰错误。 */
  arrange(name: string, data: DiagramData, options?: LayoutOptions): Map<string, Point> {
    const def = this.get(name)
    if (!def) {
      throw new Error(`Unknown layout: "${name}". 可用布局: ${this.list().map(item => item.name).join(', ')}`)
    }
    return def.arrange(data, options)
  }

  /** 包装为 Layout 对象，便于传给仍接收 Layout 的 API（如 Diagram.layout）。 */
  asLayout(name: string): Layout {
    const def = this.get(name)
    if (!def) {
      throw new Error(`Unknown layout: "${name}". 可用布局: ${this.list().map(item => item.name).join(', ')}`)
    }
    return { arrange: def.arrange }
  }
}

/** 全局布局注册表：6 种内置布局已注册，业务可直接 layouts.register 扩展。 */
export const layouts = new LayoutRegistry()

layouts.register({ name: 'tree', label: '树形', description: '层级排布，支持 DAG 与环', arrange: new TreeLayout(), builtin: true })
layouts.register({ name: 'layered', label: '分层有向图', description: '重心法减少交叉', arrange: new LayeredDigraphLayout(), builtin: true })
layouts.register({ name: 'force', label: '力导向', description: '斥力 + 引力迭代', arrange: new ForceDirectedLayout(), builtin: true })
layouts.register({ name: 'circular', label: '环形', description: '节点均匀分布到圆周', arrange: new CircularLayout(), builtin: true })
layouts.register({ name: 'concentric', label: '同心圆', description: '按深度/度数/组合分环的多层同心圆', arrange: new ConcentricLayout(), builtin: true })
layouts.register({ name: 'grid', label: '网格', description: '按行列整齐排布', arrange: new GridLayout(), builtin: true })
