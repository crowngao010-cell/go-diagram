/** 轻量断言框架：无第三方依赖，一条命令跑完全部用例并输出 PASS/FAIL 计数。 */

export type CaseResult = { suite: string; name: string; pass: boolean; error?: string }

const results: CaseResult[] = []
const pending: Promise<void>[] = []
let currentSuite = 'default'

export function suite(name: string, fn: () => void): void {
  currentSuite = name
  fn()
  currentSuite = 'default'
}

export function test(name: string, fn: () => void | Promise<void>): void {
  const label = currentSuite
  pending.push(Promise.resolve().then(fn).then(
    () => { results.push({ suite: label, name, pass: true }) },
    error => { results.push({ suite: label, name, pass: false, error: error instanceof Error ? error.message : String(error) }) }
  ))
}

/** 支持 ok(condition) 与 ok(label, condition) 两种写法，方便密集断言。 */
export function ok(labelOrCondition: unknown, condition?: unknown): void {
  const pass = arguments.length >= 2 ? !!condition : !!labelOrCondition
  const text = arguments.length >= 2 ? String(labelOrCondition) : `断言失败：${String(labelOrCondition)}`
  if (!pass) throw new Error(text)
}

export function eq(actual: unknown, expected: unknown, label = '值相等'): void {
  if (actual !== expected) throw new Error(`${label}: 期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`)
}

export function near(actual: number, expected: number, tolerance = 0.001): void {
  ok(`数值接近 ${expected}（实际 ${actual}）`, Math.abs(actual - expected) <= tolerance)
}

export function throws(fn: () => unknown, match?: string | RegExp): void {
  let error: unknown
  try { fn() } catch (e) { error = e }
  ok('应当抛出异常', !!error)
  if (match && error instanceof Error) {
    const hit = typeof match === 'string' ? error.message.includes(match) : match.test(error.message)
    ok(`异常信息匹配 ${match}`, hit)
  }
}

/** 显式断言「不抛异常」，避免写成 ok(!throws(...)) 时 throws 自身抛错。 */
export function doesNotThrow(fn: () => unknown): void {
  try { fn() } catch (error) {
    throw new Error(`不应抛出异常，实际：${error instanceof Error ? error.message : String(error)}`)
  }
}

export async function summary(): Promise<{ pass: number; fail: number; results: CaseResult[] }> {
  await Promise.all(pending)
  const pass = results.filter(r => r.pass).length
  const fail = results.length - pass
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} [${r.suite}] ${r.name}${r.pass ? '' : ` -> ${r.error}`}`)
  }
  console.log(`\n==== ${pass} PASS / ${fail} FAIL (${results.length} total) ====`)
  return { pass, fail, results }
}

// ---------------------------------------------------------------------------
// DOM mock：覆盖渲染器与交互层需要的 API，并支持增量渲染（replaceChildren / replaceWith）
// ---------------------------------------------------------------------------

export class El {
  tag: string
  attrs: Record<string, string> = {}
  children: El[] = []
  parent?: El
  style: Record<string, any> = {
    setProperty(k: string, v: string) { this[k] = v },
    removeProperty(k: string) { delete this[k] }
  }
  dataset: Record<string, string> = {}
  classes: string[] = []
  textContent = ''
  listeners: Record<string, Array<(e: any) => void>> = {}
  constructor(tag: string) { this.tag = tag }
  setAttribute(k: string, v: unknown) { this.attrs[k] = String(v) }
  getAttribute(k: string): string | null { return this.attrs[k] ?? null }
  removeAttribute(k: string) { delete this.attrs[k] }
  hasAttribute(k: string) { return this.attrs[k] !== undefined }
  appendChild<T extends El>(c: T): T {
    c.parent?.removeChild(c)
    c.parent = this
    this.children.push(c)
    return c
  }
  removeChild<T extends El>(c: T): T {
    const i = this.children.indexOf(c)
    if (i >= 0) this.children.splice(i, 1)
    c.parent = undefined
    return c
  }
  replaceChild<T extends El>(next: T, old: El): T {
    const i = this.children.indexOf(old)
    if (i >= 0) { next.parent = this; this.children[i] = next; old.parent = undefined }
    return next
  }
  insertBefore<T extends El>(next: T, ref: El | null): T {
    const i = ref ? this.children.indexOf(ref) : -1
    next.parent = this
    if (i >= 0) this.children.splice(i, 0, next)
    else this.children.push(next)
    return next
  }
  replaceChildren(...nodes: El[]) {
    this.children.forEach(c => { c.parent = undefined })
    this.children = nodes
    nodes.forEach(c => { c.parent = this })
  }
  replaceWith(next: El) {
    if (!this.parent) return
    const i = this.parent.children.indexOf(this)
    if (i >= 0) { next.parent = this.parent; this.parent.children[i] = next; this.parent = undefined }
  }
  remove() { if (this.parent) this.parent.removeChild(this) }
  get firstChild(): El | null { return this.children[0] ?? null }
  get lastChild(): El | null { return this.children[this.children.length - 1] ?? null }
  get firstElementChild(): El | null { return this.children[0] ?? null }
  get childNodes(): El[] { return this.children }
  set innerHTML(v: string) { if (v === '') this.children.forEach(c => { c.parent = undefined }); if (v === '') this.children = [] }
  get innerHTML() { return '' }
  classList = {
    add: (c: string) => { if (!this.classes.includes(c)) this.classes.push(c) },
    remove: (c: string) => { this.classes = this.classes.filter(x => x !== c) },
    toggle: (c: string, force?: boolean) => {
      const on = force ?? !this.classes.includes(c)
      if (on && !this.classes.includes(c)) this.classes.push(c)
      if (!on) this.classes = this.classes.filter(x => x !== c)
      return on
    },
    contains: (c: string) => this.classes.includes(c)
  }
  addEventListener(type: string, fn: (e: any) => void) { (this.listeners[type] ??= []).push(fn) }
  removeEventListener(type: string, fn: (e: any) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(f => f !== fn)
  }
  dispatch(type: string, event: any = {}) { for (const fn of this.listeners[type] ?? []) fn(event) }
  closest(selector: string): El | null {
    const key = selector.replace(/^\[|\]$/g, '')
    let cur: El | undefined = this
    while (cur) {
      if (key.startsWith('data-')) {
        const camel = key.replace(/^data-/, '').replace(/-(\w)/g, (_m, c) => c.toUpperCase())
        if (cur.attrs[key] !== undefined || cur.dataset[camel] !== undefined) return cur
      } else if (cur.tag === key) return cur
      cur = cur.parent
    }
    return null
  }
  querySelectorAll(selector: string): El[] {
    const key = selector.replace(/^\[|\]$/g, '')
    const out: El[] = []
    const walk = (el: El) => {
      for (const c of el.children) {
        if (key.startsWith('data-') && c.attrs[key] !== undefined) out.push(c)
        walk(c)
      }
    }
    walk(this)
    return out
  }
  getBoundingClientRect() { return { left: 0, top: 0, width: 900, height: 620, right: 900, bottom: 620 } }
  /** canvas mock：导出位图用例需要 2D 上下文与 dataURL。 */
  getContext() { return { fillStyle: '', fillRect() {}, drawImage() {} } }
  toDataURL(type = 'image/png') { return `data:${type};base64,AAAA` }
  animate() {
    const animation: any = { oncancel: null, onfinish: null, cancel: () => { animation.oncancel?.() } }
    return animation
  }
}

export type DomEnv = {
  svg: El
  windowListeners: Record<string, Array<(e: any) => void>>
  store: Map<string, string>
  document: any
  window: any
}

/** 安装全局 DOM mock；返回 svg 根与 window 监听器表，便于断言交互链路。 */
export function installDOM(options: { incremental?: boolean } = {}): DomEnv {
  const svg = new El('svg')
  const root = new El('div')
  const windowListeners: Record<string, Array<(e: any) => void>> = {}
  const store = new Map<string, string>()
  const document: any = {
    createElementNS: (_ns: string, tag: string) => new El(tag),
    createElement: (tag: string) => new El(tag),
    querySelector: (sel: string) => sel === '#diagram' ? root : null,
    elementFromPoint: () => null,
    body: root,
    documentElement: root
  }
  const window: any = {
    addEventListener: (t: string, f: (e: any) => void) => { (windowListeners[t] ??= []).push(f) },
    removeEventListener: (t: string, f: (e: any) => void) => {
      windowListeners[t] = (windowListeners[t] ?? []).filter(x => x !== f)
    },
    setTimeout: (fn: () => void) => { fn(); return 1 },
    clearTimeout: () => {},
    dispatch: (t: string, e: any) => { for (const f of windowListeners[t] ?? []) f(e) }
  }
  const globals = globalThis as any
  globals.document = document
  globals.window = window
  globals.getComputedStyle = () => ({ position: 'relative' })
  globals.requestAnimationFrame = (fn: () => void) => { fn(); return 1 }
  globals.cancelAnimationFrame = () => {}
  globals.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k)
  }
  globals.XMLSerializer = class { serializeToString(el: El) { return `<${el.tag} ${Object.entries(el.attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}></${el.tag}>` } }
  globals.Blob = class { constructor(public parts: any[], public options: any) {} }
  globals.URL = { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }
  if (options.incremental === false) {
    ;(svg as any).replaceChildren = undefined
  }
  return { svg, windowListeners, store, document, window }
}

/** 深度遍历收集元素，便于断言渲染树结构。 */
export function flatten(el: El): El[] {
  const out: El[] = []
  const walk = (node: El) => { for (const child of node.children) { out.push(child); walk(child) } }
  walk(el)
  return out
}

export const attrsOf = (el: El) => el.attrs
