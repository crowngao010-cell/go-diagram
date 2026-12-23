import { smartRouter } from './smart'
import { Registry } from '../core/Registry'
import { avoidRouter, bezierRouter, orthogonalRouter, straightRouter } from './builtins'
import { RouteInput, RouterDef, RouteResult } from './types'

export class RouterRegistry extends Registry<RouterDef> {
  private defaultName = 'straight'

  constructor() {
    super()
    this.define({ name: 'straight', label: '直线', description: '按形状边界裁剪的直线', builtin: true, route: straightRouter })
    this.define({ name: 'orthogonal', label: '正交折线', description: '水平 / 垂直折线', builtin: true, route: orthogonalRouter })
    this.define({ name: 'bezier', label: '贝塞尔曲线', description: '三次贝塞尔平滑连线', builtin: true, route: bezierRouter })
    this.define({ name: 'smart', label: '智能正交', description: '多障碍避让与转弯代价', builtin: true, route: smartRouter })
    this.define({ name: 'avoid', label: '自动绕行', description: '正交绕开阻挡节点', builtin: true, route: avoidRouter })
  }

  register(def: RouterDef): this { this.define(def); return this }
  registerAs(name: string, route: RouterDef['route'], meta: Partial<RouterDef> = {}): this {
    return this.register({ name, label: meta.label ?? name, description: meta.description ?? '', route, ...meta })
  }

  /** 未注册路由回退直线，保证渲染永不中断。 */
  resolve(name?: string): RouterDef {
    return this.get(name ?? this.defaultName) ?? this.get('straight')!
  }

  route(name: string | undefined, input: RouteInput): RouteResult {
    return this.resolve(name).route(input)
  }

  setDefault(name: string): RouterDef {
    const def = this.get(name)
    if (!def) throw new Error(`Unknown router: "${name}". 可用路由: ${this.names().join(', ')}`)
    this.defaultName = name
    return def
  }

  get default(): string { return this.defaultName }
}

/** 全局连线路由注册表；默认 straight 保持旧行为。 */
export const routers = new RouterRegistry()

export * from './types'
export * from './builtins'

export * from './smart'
