// Generic gamepad navigation for the DOM interface: main menu, modals,
// settings, loadout, shop, pause and results screens. Spatial focus movement
// with the D-pad / left stick, A clicks the focused control, B goes back.
// During combat there is no overlay, so the engine's own pad input is used.

type PadAction = 'up' | 'down' | 'left' | 'right' | 'a' | 'b'

const FOCUSABLE = 'button, input, select, textarea, a[href], [role="button"]'

function isVisible(el: Element): el is HTMLElement {
  const html = el as HTMLElement
  if (html.getClientRects().length === 0) return false
  if ((html instanceof HTMLButtonElement || html instanceof HTMLInputElement) && html.disabled) return false
  return true
}

// Topmost visible overlay/modal; the main menu when no game is running;
// null while playing (the engine owns the pad then).
function scopeRoot(): HTMLElement | null {
  const overlays = Array.from(document.querySelectorAll('.modal-backdrop, .overlay-screen')).filter(isVisible)
  if (overlays.length) return overlays[overlays.length - 1] as HTMLElement
  const menu = document.querySelector('.main-menu')
  return menu && isVisible(menu) ? menu as HTMLElement : null
}

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(isVisible)
}

class UiGamepad {
  private raf = 0
  private running = false
  private focused: HTMLElement | null = null
  private prev: boolean[] = []
  private stickPrev = { x: 0, y: 0 }

  start() {
    if (this.running || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return
    this.running = true
    this.raf = requestAnimationFrame(this.poll)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.clearFocus()
  }

  // Auto-focus the first card when a choice screen opens.
  focusFirst() {
    const root = scopeRoot()
    if (!root) return
    const items = focusables(root)
    if (items.length) this.setFocus(items[0])
  }

  private setFocus(el: HTMLElement | null) {
    this.clearFocus()
    this.focused = el
    if (el) {
      el.classList.add('pad-focused')
      el.focus({ preventScroll: true })
    }
  }

  private clearFocus() {
    this.focused?.classList.remove('pad-focused')
    this.focused = null
  }

  private poll = () => {
    if (!this.running) return
    const pads = navigator.getGamepads()
    const pad = pads ? Array.from(pads).find(p => p && p.connected) : null
    if (!pad) {
      this.prev = []
      this.raf = requestAnimationFrame(this.poll)
      return
    }
    if (this.focused && (!this.focused.isConnected || !isVisible(this.focused))) this.clearFocus()
    const pressed = (i: number) => !!pad.buttons[i]?.pressed
    const edges: [number, PadAction][] = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'], [0, 'a'], [1, 'b']]
    for (const [index, action] of edges) {
      const now = pressed(index)
      if (now && !this.prev[index]) this.handle(action)
      this.prev[index] = now
    }
    // Left stick as directional input, edge-triggered past the threshold.
    const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0
    const stickNow = { x: Math.abs(ax) > 0.6 ? Math.sign(ax) : 0, y: Math.abs(ay) > 0.6 ? Math.sign(ay) : 0 }
    if (stickNow.x !== 0 && this.stickPrev.x === 0) this.handle(stickNow.x > 0 ? 'right' : 'left')
    if (stickNow.y !== 0 && this.stickPrev.y === 0) this.handle(stickNow.y > 0 ? 'down' : 'up')
    this.stickPrev = stickNow
    this.raf = requestAnimationFrame(this.poll)
  }

  private handle(action: PadAction) {
    const root = scopeRoot()
    if (!root) return
    if (action === 'b') {
      const back = root.querySelector<HTMLElement>('[data-pad-back]') ?? root.querySelector<HTMLElement>('.modal-close')
      if (back && isVisible(back)) back.click()
      return
    }
    if (action === 'a') {
      if (this.focused && isVisible(this.focused)) {
        if (this.focused instanceof HTMLInputElement && this.focused.type === 'range') return
        this.focused.click()
      } else this.focusFirst()
      return
    }
    // Left/right adjust a focused slider instead of moving focus.
    if (this.focused instanceof HTMLInputElement && this.focused.type === 'range' && (action === 'left' || action === 'right')) {
      const input = this.focused
      const step = Number(input.step) || 0.01
      const delta = action === 'right' ? step : -step
      const value = Math.min(Number(input.max), Math.max(Number(input.min), Number(input.value) + delta))
      input.value = String(value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      return
    }
    this.move(action)
  }

  private move(dir: 'up' | 'down' | 'left' | 'right') {
    const root = scopeRoot()
    if (!root) return
    const items = focusables(root)
    if (!items.length) return
    if (!this.focused || !items.includes(this.focused)) {
      this.setFocus(items[0])
      return
    }
    const from = this.focused.getBoundingClientRect()
    const fx = from.left + from.width / 2, fy = from.top + from.height / 2
    let best: HTMLElement | null = null
    let bestScore = Infinity
    for (const el of items) {
      if (el === this.focused) continue
      const r = el.getBoundingClientRect()
      const dx = r.left + r.width / 2 - fx, dy = r.top + r.height / 2 - fy
      const primary = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy
      if (primary <= 8) continue
      const secondary = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
      const score = primary + secondary * 2
      if (score < bestScore) { bestScore = score; best = el }
    }
    if (best) this.setFocus(best)
  }
}

export const uiGamepad = new UiGamepad()
