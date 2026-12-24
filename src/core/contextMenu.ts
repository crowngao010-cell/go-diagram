import { Selection } from './DiagramViewModel'
import { ContextTarget } from './interactions'

export type ContextMenuItem =
  | { label: string; shortcut?: string; disabled?: boolean; action: () => void }
  | { separator: true }

/** 业务可注册自己的菜单项，target 与当前选中集一并传入。 */
export type ContextMenuProvider = (target: ContextTarget, selection: Selection) => ContextMenuItem[]

export class ContextMenu {
  private element: HTMLDivElement
  private onOutsideClick: (event: MouseEvent) => void
  private onKeyDown: (event: KeyboardEvent) => void

  constructor(
    private container: HTMLElement,
    private defaultItems: () => ContextMenuItem[],
    private providers: ContextMenuProvider[]
  ) {
    this.element = document.createElement('div')
    Object.assign(this.element.style, {
      position: 'absolute', display: 'none', zIndex: '1000',
      minWidth: '180px', padding: '4px 0',
      background: '#ffffff', border: '1px solid #e2e8f0',
      borderRadius: '8px', boxShadow: '0 8px 24px rgba(15,23,42,0.18)',
      font: '13px/1.4 Arial, "Microsoft YaHei", sans-serif',
      color: '#1e293b', userSelect: 'none'
    })
    this.element.addEventListener('contextmenu', event => event.preventDefault())
    this.container.appendChild(this.element)
    this.onOutsideClick = event => {
      const target = event.target as Node | null
      if (target && !this.element.contains(target)) this.hide()
    }
    this.onKeyDown = event => {
      if (event.key === 'Escape' && this.element.style.display !== 'none') {
        event.preventDefault()
        this.hide()
      }
    }
    if (typeof document.addEventListener === 'function') {
    document.addEventListener('click', this.onOutsideClick)
      document.addEventListener('keydown', this.onKeyDown)
    }
  }

  show(event: MouseEvent, target: ContextTarget, selection: Selection) {
    this.element.replaceChildren()
    const items = [
      ...this.defaultItems(),
      ...this.providers.flatMap(provider => provider(target, selection))
    ]
    for (const item of items) {
      if ('separator' in item) {
        const line = document.createElement('div')
        Object.assign(line.style, { height: '1px', margin: '4px 6px', background: '#e2e8f0' })
        this.element.appendChild(line)
        continue
      }
      const row = document.createElement('div')
      Object.assign(row.style, {
        display: 'flex', justifyContent: 'space-between', gap: '24px',
        padding: '6px 14px', cursor: item.disabled ? 'default' : 'pointer',
        color: item.disabled ? '#94a3b8' : '#1e293b'
      })
      const label = document.createElement('span')
      label.textContent = item.label
      row.appendChild(label)
      if (item.shortcut) {
        const shortcut = document.createElement('span')
        shortcut.textContent = item.shortcut
        Object.assign(shortcut.style, { color: '#94a3b8', fontSize: '11px' })
        row.appendChild(shortcut)
      }
      if (!item.disabled) {
        row.addEventListener('mouseenter', () => { row.style.background = '#f1f5f9' })
        row.addEventListener('mouseleave', () => { row.style.background = 'transparent' })
        row.addEventListener('click', () => { this.hide(); item.action() })
      }
      this.element.appendChild(row)
    }

    const rect = this.container.getBoundingClientRect()
    const width = 200
    const height = this.element.childElementCount * 30 + 8
    const left = Math.max(0, Math.min(event.clientX - rect.left, rect.width - width))
    const top = Math.max(0, Math.min(event.clientY - rect.top, rect.height - height))
    this.element.style.left = `${left}px`
    this.element.style.top = `${top}px`
    this.element.style.display = 'block'
  }

  hide() { this.element.style.display = 'none' }

  destroy() {
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('click', this.onOutsideClick)
      document.removeEventListener('keydown', this.onKeyDown)
    }
    this.element.remove()
  }
}
