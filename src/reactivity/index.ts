type Job = (() => void) & { deps: Set<Job>[]; stopped?: boolean; invalidate?: () => void }
let active: Job | undefined
let depth = 0
const pending = new Set<Job>()
const targets = new WeakMap<object, Map<PropertyKey, Set<Job>>>()
const proxies = new WeakMap<object, object>()
const raw = new WeakMap<object, object>()
const keys = Symbol('keys')

export function batch<T>(fn: () => T): T {
  depth++
  try { return fn() }
  finally {
    if (--depth === 0) {
      for (const job of pending) {
        pending.delete(job)
        job()
      }
    }
  }
}

function track(obj: object, key: PropertyKey) {
  if (!active) return
  let map = targets.get(obj)
  if (!map) targets.set(obj, map = new Map())
  let dep = map.get(key)
  if (!dep) map.set(key, dep = new Set())
  if (dep.has(active)) return
  dep.add(active)
  active.deps.push(dep)
}

function trigger(obj: object, ...fields: PropertyKey[]) {
  batch(() => {
    for (const field of fields) {
      for (const job of targets.get(obj)?.get(field) ?? []) {
        if (job === active) continue
        if (job.invalidate) job.invalidate()
        else pending.add(job)
      }
    }
  })
}

export function toRaw<T>(value: T): T {
  return (raw.get(value as object) as T) ?? value
}

export function reactive<T extends object>(obj: T): T {
  if (raw.has(obj)) return obj
  const cached = proxies.get(obj)
  if (cached) return cached as T
  const proxy = new Proxy(obj, {
    get(target, key) {
      track(target, key)
      const value = Reflect.get(target, key)
      return value && (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype)
        ? reactive(value) : value
    },
    ownKeys(target) {
      track(target, keys)
      return Reflect.ownKeys(target)
    },
    set(target, key, value) {
      const old = Reflect.get(target, key)
      const added = !Object.prototype.hasOwnProperty.call(target, key)
      const next = toRaw(value)
      if (!Reflect.set(target, key, next)) return false
      if (added || !Object.is(old, next)) {
        const fields: PropertyKey[] = [key]
        if (added || key === 'length') fields.push(keys)
        if (Array.isArray(target) && added) fields.push('length')
        if (Array.isArray(target) && key === 'length') {
          for (const k of targets.get(target)?.keys() ?? []) {
            if (typeof k === 'string' && Number(k) >= target.length) fields.push(k)
          }
        }
        trigger(target, ...fields)
      }
      return true
    },
    deleteProperty(target, key) {
      const had = Reflect.has(target, key)
      if (!Reflect.deleteProperty(target, key)) return false
      if (had) trigger(target, key, keys)
      return true
    }
  })
  proxies.set(obj, proxy)
  raw.set(proxy, obj)
  return proxy
}

export function signal<T>(value: T) { return reactive({ value }) }

function cleanup(job: Job) {
  for (const dep of job.deps) dep.delete(job)
  job.deps = []
}

function runner(fn: () => void): Job {
  const job: Job = Object.assign(() => {
    if (job.stopped) return
    cleanup(job)
    const previous = active
    active = job
    try { fn() } finally { active = previous }
  }, { deps: [] as Set<Job>[] })
  return job
}

export function effect(fn: () => void) {
  const job = runner(fn)
  job()
  return () => {
    job.stopped = true
    cleanup(job)
    pending.delete(job)
  }
}

export function computed<T>(read: () => T): Readonly<{ value: T }> {
  let dirty = true
  let value: T
  const job = runner(() => { value = read() })
  const ref = {
    get value() {
      track(ref, 'value')
      if (dirty) { job(); dirty = false }
      return value
    }
  }
  job.invalidate = () => {
    if (!dirty) { dirty = true; trigger(ref, 'value') }
  }
  return ref
}

export function watch<T>(source: (() => T) | Readonly<{ value: T }>, callback: (value: T, previous: T) => void) {
  let initialized = false
  let previous: T
  return effect(() => {
    const value = typeof source === 'function' ? source() : source.value
    const old = previous
    previous = value
    if (initialized && !Object.is(value, old)) {
      const saved = active
      active = undefined
      try { callback(value, old) } finally { active = saved }
    }
    initialized = true
  })
}
