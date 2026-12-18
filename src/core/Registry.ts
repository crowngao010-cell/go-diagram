/** 注册表条目的最小公共契约：唯一名称 + 内置保护标记。 */
export type RegistryItem = {
  name: string
  label?: string
  description?: string
  builtin?: boolean
}

/** 所有注册表共用的只读视图接口，插件机制按此契约操作任意注册表。 */
export interface RegistryLike<T extends RegistryItem = RegistryItem> {
  get(name?: string): T | undefined
  has(name?: string): boolean
  list(): T[]
  names(): string[]
  size: number
  unregister(name: string): boolean
}

/**
 * 通用注册表基类（v1.0 生态地基）。
 * 统一 register-语义的底层存储、查询、内置项保护与注销能力；
 * 各业务库保留自己的 `register()` 归一化入口，内部统一调用 `define()`。
 */
export abstract class Registry<T extends RegistryItem> implements RegistryLike<T> {
  protected defs = new Map<string, T>()

  /** 写入（或覆盖）一条定义；返回 this 便于链式调用。 */
  protected define(item: T): this {
    if (!item || typeof item.name !== 'string' || !item.name) {
      throw new Error('Registry item requires a non-empty name')
    }
    this.defs.set(item.name, item)
    return this
  }

  /** 内置项判定，可由子类按自身语义重写（例如图标库用 source 标记）。 */
  protected isProtected(item: T): boolean {
    return item.builtin === true
  }

  get(name?: string): T | undefined { return name ? this.defs.get(name) : undefined }
  has(name?: string): boolean { return !!name && this.defs.has(name) }
  list(): T[] { return [...this.defs.values()] }
  names(): string[] { return [...this.defs.keys()] }
  get size(): number { return this.defs.size }

  /** 注销条目；内置项与不存在的名称返回 false。 */
  unregister(name: string): boolean {
    const item = this.defs.get(name)
    if (!item || this.isProtected(item)) return false
    return this.defs.delete(name)
  }

  /** 清空所有非内置条目，返回被移除的名称（插件卸载用）。 */
  clearCustom(): string[] {
    const removed: string[] = []
    for (const name of this.names()) if (this.unregister(name)) removed.push(name)
    return removed
  }

  /** 导出当前快照，便于插件列出可用能力。 */
  toMap(): Map<string, T> { return new Map(this.defs) }
}
