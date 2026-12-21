export type Listener<T = unknown> = (payload: T) => void
export class EventBus<Events extends Record<string, unknown> = Record<string, unknown>> {
  private listeners = new Map<keyof Events, Set<Listener<any>>>()
  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>) {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set)
    };
    set.add(listener);
    return () => set!.delete(listener)
  }
  clearListeners() { this.listeners.clear() }

  once<K extends keyof Events>(event: K, listener: Listener<Events[K]>) {
    const off = this.on(event, payload => {
      off()
      listener(payload)
    })
    return off
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]) {
    // 复制一份再遍历，避免监听器在回调中增删订阅影响本次派发
    const listeners = this.listeners.get(event)
    if (!listeners) return
    ;[...listeners].forEach(listener => listener(payload))
  }
}