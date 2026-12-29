export class Input {
  private keys = new Set<string>()
  private pointerId: number | null = null
  private originX = 0
  private originY = 0
  touchX = 0
  touchY = 0
  // Mouse control: while the left button is held, the cat runs toward the cursor.
  mouseX = 0
  mouseY = 0
  mouseDown = false
  onPause?: () => void
  // Gamepad: left stick / D-pad movement plus edge-triggered buttons for menus.
  onPadAction?: (action: 'a' | 'b' | 'x' | 'y' | 'left' | 'right' | 'up' | 'down') => void
  private padX = 0
  private padY = 0
  private padPrev: boolean[] = []
  private padRaf = 0

  private canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.blur)
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointermove', this.pointerMove)
    window.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointercancel', this.pointerUp)
    canvas.addEventListener('contextmenu', this.contextMenu)
    // Poll only where the Gamepad API exists (browsers); headless tests skip it.
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      this.padRaf = requestAnimationFrame(this.pollPad)
    }
  }

  private keyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    if (e.code === 'Escape' && !e.repeat) this.onPause?.()
    this.keys.add(e.code)
  }
  private keyUp = (e: KeyboardEvent) => this.keys.delete(e.code)
  private blur = () => { this.keys.clear(); this.resetTouch(); this.mouseDown = false }
  private contextMenu = (e: MouseEvent) => e.preventDefault()
  private trackMouse(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.mouseX = e.clientX - rect.left
    this.mouseY = e.clientY - rect.top
  }
  private pointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) { this.trackMouse(e); this.mouseDown = true }
      return
    }
    if (this.pointerId !== null) return
    e.preventDefault()
    this.pointerId = e.pointerId
    const rect = this.canvas.getBoundingClientRect()
    this.originX = e.clientX - rect.left
    this.originY = e.clientY - rect.top
    this.canvas.setPointerCapture(e.pointerId)
  }
  private pointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') { this.trackMouse(e); return }
    if (e.pointerId !== this.pointerId) return
    const rect = this.canvas.getBoundingClientRect()
    const dx = e.clientX - rect.left - this.originX
    const dy = e.clientY - rect.top - this.originY
    const len = Math.hypot(dx, dy) || 1
    const amount = Math.min(1, len / 45)
    this.touchX = dx / len * amount
    this.touchY = dy / len * amount
  }
  private pointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) this.mouseDown = false; return }
    if (e.pointerId === this.pointerId) this.resetTouch()
  }
  private resetTouch() { this.pointerId = null; this.touchX = 0; this.touchY = 0 }

  setTouchVector(x: number, y: number) {
    const length = Math.hypot(x, y)
    const scale = length > 1 ? 1 / length : 1
    this.touchX = x * scale
    this.touchY = y * scale
  }

  private pollPad = () => {
    const pads = navigator.getGamepads()
    const pad = pads ? Array.from(pads).find(p => p && p.connected) : null
    if (!pad) {
      this.padX = 0; this.padY = 0; this.padPrev = []
      this.padRaf = requestAnimationFrame(this.pollPad)
      return
    }
    const DEADZONE = 0.22
    let x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
    const len = Math.hypot(x, y)
    if (len < DEADZONE) { x = 0; y = 0 }
    else {
      const scaled = Math.min(1, (len - DEADZONE) / (1 - DEADZONE))
      x = x / len * scaled; y = y / len * scaled
    }
    const pressed = (i: number) => !!pad.buttons[i]?.pressed
    // D-pad: 12 up, 13 down, 14 left, 15 right.
    if (pressed(14)) x -= 1
    if (pressed(15)) x += 1
    if (pressed(12)) y -= 1
    if (pressed(13)) y += 1
    const mag = Math.hypot(x, y)
    this.padX = mag > 1 ? x / mag : x
    this.padY = mag > 1 ? y / mag : y
    // Edge-triggered buttons: A, B, X, Y, Start, D-pad directions.
    const actions: [number, 'a' | 'b' | 'x' | 'y' | 'left' | 'right' | 'up' | 'down' | 'start'][] = [
      [0, 'a'], [1, 'b'], [2, 'x'], [3, 'y'], [9, 'start'], [14, 'left'], [15, 'right'], [12, 'up'], [13, 'down'],
    ]
    const nextPrev: boolean[] = []
    for (const [index, action] of actions) {
      const now = pressed(index)
      nextPrev[index] = now
      if (now && !this.padPrev[index]) {
        if (action === 'start') this.onPause?.()
        else this.onPadAction?.(action)
      }
    }
    this.padPrev = nextPrev
    this.padRaf = requestAnimationFrame(this.pollPad)
  }

  axis() {
    let x = this.touchX + this.padX, y = this.touchY + this.padY
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1
    const len = Math.hypot(x, y)
    return len > 1 ? { x: x / len, y: y / len } : { x, y }
  }

  destroy() {
    cancelAnimationFrame(this.padRaf)
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('blur', this.blur)
    this.canvas.removeEventListener('pointerdown', this.pointerDown)
    this.canvas.removeEventListener('pointermove', this.pointerMove)
    window.removeEventListener('pointerup', this.pointerUp)
    this.canvas.removeEventListener('pointercancel', this.pointerUp)
    this.canvas.removeEventListener('contextmenu', this.contextMenu)
  }
}
