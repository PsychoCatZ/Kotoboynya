import type { GameEngine } from './GameEngine'
import { ARENA_W, ARENA_H } from './GameEngine'
import { ENEMIES } from './content/enemies'
import { ARENAS } from './content/arenas'
import { WEAPONS, WEAPON_SLOTS } from './content/weapons'
import type { Enemy, Obstacle } from './types'

export class Renderer {
  private ctx: CanvasRenderingContext2D
  private dpr = 1
  readonly game: GameEngine
  constructor(canvas: HTMLCanvasElement, game: GameEngine) {
    this.game = game
    this.ctx = canvas.getContext('2d', { alpha: false })!
  }
  setScale(dpr: number) { this.dpr = dpr }
  destroy() {}

  draw() {
    const ctx = this.ctx, g = this.game, W = g.viewW, H = g.viewH
    const palette = ARENAS[g.arenaId].palette
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = palette.border
    ctx.fillRect(0, 0, W, H)
    const shakeX = g.shake ? (Math.random() - 0.5) * g.shake : 0
    const shakeY = g.shake ? (Math.random() - 0.5) * g.shake : 0
    ctx.save()
    ctx.translate(W / 2 - g.cameraX + shakeX, H / 2 - g.cameraY + shakeY)
    this.drawArena()
    this.drawDecals()
    for (const f of g.feathers) if (f.active && this.visible(f.x, f.y, 30)) this.drawFeather(f.x, f.y, f.phase)
    for (const p of g.projectiles) if (p.active && p.team === 'enemy' && this.visible(p.x, p.y, 30)) this.drawProjectile(p)
    this.drawObstaclesBelow()
    for (const e of g.enemies) if (e.active && this.visible(e.x, e.y, e.r + 40)) this.drawEnemy(e)
    this.drawObstaclesAbove()
    for (const p of g.projectiles) if (p.active && p.team === 'player' && this.visible(p.x, p.y, 50)) this.drawProjectile(p)
    this.drawCat()
    this.drawWeapons()
    for (const p of g.particles) if (p.active && this.visible(p.x, p.y, 80)) this.drawParticle(p)
    ctx.restore()
    this.drawWeather()
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 760)
    vignette.addColorStop(0, 'rgba(9,18,15,0)')
    vignette.addColorStop(1, palette.vignette)
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H)
  }

  private visible(x: number, y: number, pad: number) {
    const g = this.game
    return Math.abs(x - g.cameraX) < g.viewW / 2 + pad && Math.abs(y - g.cameraY) < g.viewH / 2 + pad
  }

  // Screen-space weather overlay: falling snow or wind-blown sand streaks.
  private drawWeather() {
    const g = this.game
    if (g.weather === 'clear') return
    const ctx = this.ctx, W = g.viewW, H = g.viewH, t = g.run.elapsed
    if (g.weather === 'snow') {
      ctx.fillStyle = 'rgba(200,220,240,.07)'; ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(230,242,255,.8)'
      for (let i = 0; i < 90; i++) {
        const speed = 40 + (i % 7) * 18
        const x = ((i * 137.5 + t * (12 + (i % 5) * 6)) % (W + 40)) - 20
        const y = ((i * 89.3 + t * speed) % (H + 20)) - 10
        ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 4) * 0.7, 0, Math.PI * 2); ctx.fill()
      }
    } else if (g.weather === 'sandstorm') {
      ctx.fillStyle = 'rgba(200,160,90,.1)'; ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(235,205,145,.35)'; ctx.lineWidth = 2
      for (let i = 0; i < 40; i++) {
        const y = (i * 53.7) % H
        const x = ((i * 211.3 + t * (500 + (i % 6) * 120)) % (W + 200)) - 100
        const len = 40 + (i % 5) * 30
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + 6); ctx.stroke()
      }
    } else {
      // Rain on the home yard: fast diagonal streaks and a darker sky.
      ctx.fillStyle = 'rgba(20,30,45,.14)'; ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(180,205,235,.4)'; ctx.lineWidth = 1.6
      for (let i = 0; i < 70; i++) {
        const x = ((i * 97.3 + t * 260) % (W + 120)) - 60
        const y = ((i * 61.7 + t * 720) % (H + 60)) - 30
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22); ctx.stroke()
      }
    }
  }

  private drawArena() {
    const ctx = this.ctx, g = this.game, palette = ARENAS[g.arenaId].palette
    ctx.fillStyle = palette.ground; ctx.fillRect(0, 0, ARENA_W, ARENA_H)
    const left = Math.max(0, Math.floor((g.cameraX - g.viewW / 2) / 80) * 80)
    const right = Math.min(ARENA_W, g.cameraX + g.viewW / 2 + 80)
    const top = Math.max(0, Math.floor((g.cameraY - g.viewH / 2) / 80) * 80)
    const bottom = Math.min(ARENA_H, g.cameraY + g.viewH / 2 + 80)
    ctx.strokeStyle = palette.grid; ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = left; x <= right; x += 80) { ctx.moveTo(x, top); ctx.lineTo(x, bottom) }
    for (let y = top; y <= bottom; y += 80) { ctx.moveTo(left, y); ctx.lineTo(right, y) }
    ctx.stroke()
    for (let x = left; x <= right; x += 80) for (let y = top; y <= bottom; y += 80) {
      const hash = Math.abs(Math.sin(x * 12.3 + y * 4.7))
      if (hash > 0.45) {
        const gx = x + 12 + hash * 38, gy = y + 15 + hash * 29
        ctx.strokeStyle = palette.tuft; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(gx, gy + 5); ctx.lineTo(gx - 3, gy); ctx.moveTo(gx, gy + 5); ctx.lineTo(gx + 4, gy - 2); ctx.stroke()
      }
    }
    this.drawDecor()
    ctx.strokeStyle = palette.border; ctx.lineWidth = 28; ctx.strokeRect(0, 0, ARENA_W, ARENA_H)
    ctx.strokeStyle = palette.borderDash; ctx.lineWidth = 3; ctx.setLineDash([18, 14]); ctx.strokeRect(19, 19, ARENA_W - 38, ARENA_H - 38); ctx.setLineDash([])
  }

  private drawDecor() {
    const ctx = this.ctx, g = this.game
    const left = g.cameraX - g.viewW / 2 - 60, right = g.cameraX + g.viewW / 2 + 60
    const top = g.cameraY - g.viewH / 2 - 60, bottom = g.cameraY + g.viewH / 2 + 60
    for (const item of g.decorForRender) {
      if (item.x < left || item.x > right || item.y < top || item.y > bottom) continue
      if (item.kind === 'flower') {
        const sway = Math.sin(g.run.elapsed * 1.4 + item.seed * 9) * 1.6
        ctx.strokeStyle = 'rgba(150,175,110,.5)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(item.x, item.y + 5); ctx.lineTo(item.x + sway, item.y - 6); ctx.stroke()
        ctx.fillStyle = item.seed > 0.5 ? '#e5c85f' : '#d9a0c0'
        ctx.beginPath(); ctx.arc(item.x + sway, item.y - 8, 2.6, 0, Math.PI * 2); ctx.fill()
      } else if (item.kind === 'ice') {
        // Frozen puddle: pale glassy patch with a highlight.
        const w = 16 + item.seed * 22
        ctx.fillStyle = 'rgba(170,205,235,.28)'
        ctx.strokeStyle = 'rgba(210,235,255,.35)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.ellipse(item.x, item.y, w, w * 0.55, item.seed * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(item.x - w * 0.4, item.y - w * 0.1); ctx.lineTo(item.x + w * 0.1, item.y - w * 0.25); ctx.stroke()
      } else if (item.kind === 'snowpile') {
        ctx.fillStyle = 'rgba(226,238,250,.55)'
        ctx.beginPath(); ctx.ellipse(item.x, item.y + 3, 10 + item.seed * 8, 5 + item.seed * 4, item.seed * 2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,.5)'
        ctx.beginPath(); ctx.ellipse(item.x - 3, item.y, 5 + item.seed * 4, 3 + item.seed * 2, 0, 0, Math.PI * 2); ctx.fill()
      } else if (item.kind === 'pebble') {
        ctx.fillStyle = 'rgba(120,115,90,.35)'
        ctx.beginPath(); ctx.ellipse(item.x, item.y, 4 + item.seed * 5, 3 + item.seed * 3, item.seed * 3, 0, Math.PI * 2); ctx.fill()
      } else if (item.kind === 'bed') {
        ctx.fillStyle = 'rgba(70,52,34,.55)'
        ctx.beginPath(); ctx.roundRect(item.x - 110, item.y - 26, 220, 52, 8); ctx.fill()
        ctx.strokeStyle = 'rgba(58,44,28,.7)'; ctx.lineWidth = 3; ctx.stroke()
        for (let i = 0; i < 4; i++) {
          const gx = item.x - 80 + i * 52, gy = item.y - 8 + Math.sin(item.seed * 7 + i) * 8
          ctx.strokeStyle = 'rgba(140,180,110,.55)'; ctx.lineWidth = 2.4
          ctx.beginPath(); ctx.moveTo(gx, gy + 8); ctx.lineTo(gx, gy - 9); ctx.moveTo(gx, gy + 2); ctx.lineTo(gx - 6, gy - 8); ctx.moveTo(gx, gy + 2); ctx.lineTo(gx + 6, gy - 8); ctx.stroke()
        }
      } else {
        const sway = Math.sin(g.run.elapsed * 1.2 + item.seed * 8) * 1.2
        ctx.strokeStyle = 'rgba(150,180,120,.35)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(item.x, item.y + 4); ctx.lineTo(item.x + sway, item.y - 5); ctx.stroke()
      }
    }
  }

  private drawDecals() {
    const ctx = this.ctx, g = this.game
    for (const d of g.decals) {
      if (!d.active || !this.visible(d.x, d.y, d.r + 20)) continue
      ctx.globalAlpha = 0.4 * Math.min(1, d.life / d.maxLife + 0.15)
      ctx.fillStyle = d.color
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.72, 0, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  private drawObstaclesBelow() {
    const g = this.game
    for (const o of g.obstacles) {
      if (!this.visible(o.x, o.y, o.r + 90)) continue
      if (o.kind === 'tree') this.drawTreeBase(o)
      else if (o.kind === 'rock') this.drawRock(o)
      else if (o.kind === 'dune') this.drawDune(o)
      else if (o.kind === 'drift') this.drawDrift(o)
      else if (o.kind === 'tumbleweed') this.drawTumbleweed(o)
      else this.drawBush(o, false)
    }
  }

  // Canopies and bush tops render above units: ducks can hide inside bushes.
  private drawObstaclesAbove() {
    const g = this.game
    for (const o of g.obstacles) {
      if (!this.visible(o.x, o.y, o.r + 110)) continue
      if (o.kind === 'tree') this.drawTreeTop(o)
      else if (o.kind === 'bush') this.drawBush(o, true)
    }
  }

  private drawDune(o: Obstacle) {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(30,20,6,.28)'
    ctx.beginPath(); ctx.ellipse(o.x + 6, o.y + o.r * 0.4, o.r * 1.15, o.r * 0.38, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.seed * 0.6 - 0.3)
    ctx.fillStyle = o.seed > 0.5 ? '#a8894e' : '#9c7f47'
    ctx.strokeStyle = '#54421f'; ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-o.r, o.r * 0.3)
    ctx.quadraticCurveTo(-o.r * 0.45, -o.r * 0.75, 0, -o.r * 0.8)
    ctx.quadraticCurveTo(o.r * 0.5, -o.r * 0.7, o.r, o.r * 0.3)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
    // Wind ridges on the sunlit slope.
    ctx.strokeStyle = 'rgba(240,215,150,.3)'; ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const t = 0.25 + i * 0.22, y = o.r * 0.3 - t * o.r * 1.05, w = o.r * (1 - t * 0.8)
      ctx.beginPath(); ctx.moveTo(-w * 0.7, y); ctx.quadraticCurveTo(0, y - o.r * 0.12, w * 0.7, y); ctx.stroke()
    }
    ctx.restore()
  }

  private drawDrift(o: Obstacle) {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(8,14,22,.3)'
    ctx.beginPath(); ctx.ellipse(o.x + 5, o.y + o.r * 0.42, o.r * 1.1, o.r * 0.38, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.seed * 0.5 - 0.25)
    ctx.fillStyle = o.seed > 0.5 ? '#dce8f2' : '#cfdeec'
    ctx.strokeStyle = '#8fa6bd'; ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-o.r, o.r * 0.32)
    ctx.quadraticCurveTo(-o.r * 0.55, -o.r * 0.7, -o.r * 0.1, -o.r * 0.62)
    ctx.quadraticCurveTo(o.r * 0.3, -o.r * 0.9, o.r * 0.62, -o.r * 0.3)
    ctx.quadraticCurveTo(o.r * 0.9, -o.r * 0.05, o.r, o.r * 0.32)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(-o.r * 0.5, -o.r * 0.05); ctx.quadraticCurveTo(0, -o.r * 0.35, o.r * 0.45, -o.r * 0.05); ctx.stroke()
    ctx.restore()
  }

  private drawTumbleweed(o: Obstacle) {
    const ctx = this.ctx
    const roll = this.game.run.elapsed * (0.6 + o.seed * 0.5) * (o.seed > 0.5 ? 1 : -1)
    ctx.fillStyle = 'rgba(30,20,6,.22)'
    ctx.beginPath(); ctx.ellipse(o.x + 3, o.y + o.r * 0.55, o.r * 0.95, o.r * 0.32, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.translate(o.x, o.y - o.r * 0.15); ctx.rotate(roll)
    ctx.strokeStyle = '#7d6434'; ctx.lineWidth = 2.2
    ctx.fillStyle = 'rgba(125,100,52,.18)'
    ctx.beginPath(); ctx.arc(0, 0, o.r * 0.8, 0, Math.PI * 2); ctx.fill()
    // A messy ball of dry twigs.
    for (let i = 0; i < 7; i++) {
      const a = o.seed * 30 + i * 2.4
      const rr = o.r * (0.35 + ((i * 37 + o.seed * 100) % 45) / 100)
      ctx.beginPath()
      ctx.arc(Math.cos(a) * o.r * 0.18, Math.sin(a) * o.r * 0.18, rr, a, a + 3.6 + (i % 3))
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawRock(o: Obstacle) {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(10,18,14,.3)'
    ctx.beginPath(); ctx.ellipse(o.x + 4, o.y + o.r * 0.5, o.r * 1.05, o.r * 0.4, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.seed * 0.8 - 0.4)
    ctx.fillStyle = o.seed > 0.5 ? '#8b8a78' : '#7b7a6a'
    ctx.strokeStyle = '#3a3c30'; ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-o.r, o.r * 0.35)
    ctx.lineTo(-o.r * 0.7, -o.r * 0.55)
    ctx.lineTo(0, -o.r * 0.85)
    ctx.lineTo(o.r * 0.8, -o.r * 0.4)
    ctx.lineTo(o.r, o.r * 0.35)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.strokeStyle = 'rgba(220,215,190,.25)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(-o.r * 0.4, -o.r * 0.15); ctx.lineTo(o.r * 0.3, -o.r * 0.45); ctx.stroke()
    ctx.restore()
  }

  private drawTreeBase(o: Obstacle) {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(10,18,14,.32)'
    ctx.beginPath(); ctx.ellipse(o.x + 5, o.y + 6, o.r * 1.5, o.r * 0.55, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#5d4630'; ctx.strokeStyle = '#332619'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.roundRect(o.x - o.r * 0.45, o.y - o.r * 1.2, o.r * 0.9, o.r * 2.2, 6); ctx.fill(); ctx.stroke()
  }

  private drawTreeTop(o: Obstacle) {
    const ctx = this.ctx
    const sway = Math.sin(this.game.run.elapsed * 0.9 + o.seed * 10) * 3
    ctx.save(); ctx.translate(o.x + sway, o.y - o.r * 1.6)
    ctx.fillStyle = o.seed > 0.5 ? '#3e6b3a' : '#486f3c'
    ctx.strokeStyle = '#22381f'; ctx.lineWidth = 3
    for (const [dx, dy, r] of [[-o.r * 0.8, o.r * 0.25, o.r * 0.95], [o.r * 0.8, o.r * 0.2, o.r * 0.9], [0, -o.r * 0.5, o.r * 1.15]] as const) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    ctx.fillStyle = 'rgba(220,240,170,.12)'
    ctx.beginPath(); ctx.arc(-o.r * 0.35, -o.r * 0.7, o.r * 0.55, 0, Math.PI * 2); ctx.fill()
    if (this.game.arenaId === 'winter') {
      // Snow settled on the canopy.
      ctx.fillStyle = 'rgba(235,244,252,.85)'
      for (const [dx, dy, r] of [[-o.r * 0.8, o.r * 0.25, o.r * 0.95], [o.r * 0.8, o.r * 0.2, o.r * 0.9], [0, -o.r * 0.5, o.r * 1.15]] as const) {
        ctx.beginPath(); ctx.arc(dx, dy - r * 0.45, r * 0.55, Math.PI, Math.PI * 2); ctx.fill()
      }
    }
    ctx.restore()
  }

  private drawBush(o: Obstacle, top: boolean) {
    const ctx = this.ctx
    if (!top) {
      ctx.fillStyle = 'rgba(10,18,14,.25)'
      ctx.beginPath(); ctx.ellipse(o.x, o.y + o.r * 0.5, o.r * 1.05, o.r * 0.4, 0, 0, Math.PI * 2); ctx.fill()
      return
    }
    const sway = Math.sin(this.game.run.elapsed * 1.1 + o.seed * 9) * 2
    ctx.save(); ctx.translate(o.x + sway, o.y)
    ctx.fillStyle = o.seed > 0.5 ? '#547c42' : '#5d8747'
    ctx.strokeStyle = '#2c4224'; ctx.lineWidth = 3
    for (const [dx, dy, r] of [[-o.r * 0.55, 2, o.r * 0.62], [o.r * 0.55, 2, o.r * 0.62], [0, -o.r * 0.35, o.r * 0.78]] as const) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    if (o.seed > 0.72) {
      ctx.fillStyle = '#c96b6b'
      for (let i = 0; i < 4; i++) {
        const a = o.seed * 20 + i * 1.7
        ctx.beginPath(); ctx.arc(Math.cos(a) * o.r * 0.5, Math.sin(a) * o.r * 0.4, 3, 0, Math.PI * 2); ctx.fill()
      }
    }
    ctx.restore()
  }

  private drawFeather(x: number, y: number, phase: number) {
    const ctx = this.ctx
    ctx.save(); ctx.translate(x, y + Math.sin(phase) * 3); ctx.rotate(-0.55 + Math.sin(phase * 0.7) * 0.15)
    ctx.fillStyle = 'rgba(10,20,16,.22)'; ctx.beginPath(); ctx.ellipse(2, 8, 9, 4, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f5dc72'; ctx.strokeStyle = '#554d2e'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(-2, 9); ctx.quadraticCurveTo(-13, -4, 2, -12); ctx.quadraticCurveTo(13, -4, -2, 9); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = '#8f7837'; ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(4, -8); ctx.stroke(); ctx.restore()
  }

  private drawEnemy(e: Enemy) {
    const ctx = this.ctx, def = ENEMIES[e.kind]
    const isBoss = e.kind === 'boss' || e.kind === 'miniboss'
    // Each boss variant gets its own tint.
    const bodyColor = e.kind === 'miniboss' ? ['#e8a04c', '#9fb0c0', '#b9a5d9', '#e0704a'][e.variant] ?? def.color : def.color
    const scale = e.r / 20
    const bob = Math.sin(e.phase) * (isBoss ? 2 : 1.5)
    ctx.save(); ctx.translate(e.x, e.y + bob)
    if (isBoss && (e.state === 1 || e.state === 2 || e.state === 3 || e.state === 4)) {
      const pulse = 0.45 + Math.sin(e.stateTime * 24) * 0.15
      ctx.strokeStyle = `rgba(255,105,73,${pulse})`; ctx.lineWidth = 6
      ctx.beginPath(); ctx.arc(0, 0, e.r + 24 + (0.7 - e.stateTime) * 22, 0, Math.PI * 2); ctx.stroke()
    }
    if (e.kind === 'bomber' && e.state === 1) {
      ctx.fillStyle = `rgba(255,100,54,${0.1 + Math.sin(e.stateTime * 28) * 0.08})`
      ctx.beginPath(); ctx.arc(0, 0, 125, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffad54'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([])
    }
    ctx.fillStyle = 'rgba(10,20,16,.27)'; ctx.beginPath(); ctx.ellipse(0, e.r * 0.78, e.r * 0.9, e.r * 0.34, 0, 0, Math.PI * 2); ctx.fill()
    ctx.scale(scale, scale)
    const facingLeft = Math.cos(e.angle) < 0
    if (facingLeft) ctx.scale(-1, 1)
    const flash = e.hitFlash > 0
    // feet
    ctx.strokeStyle = '#7c512c'; ctx.lineWidth = 3; ctx.lineCap = 'round'
    const step = Math.sin(e.phase * 1.7) * 3
    ctx.beginPath(); ctx.moveTo(-7, 13); ctx.lineTo(-9 + step, 19); ctx.moveTo(7, 13); ctx.lineTo(9 - step, 19); ctx.stroke()
    // body and wing
    ctx.fillStyle = flash ? '#fff8df' : bodyColor; ctx.strokeStyle = '#26372e'; ctx.lineWidth = isBoss ? 3.2 : 2.6
    ctx.beginPath(); ctx.ellipse(-2, 2, 18, 15, -0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.fillStyle = flash ? '#fff8df' : this.shade(bodyColor, -15)
    ctx.beginPath(); ctx.ellipse(-8, 4, 10, 7, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // head
    ctx.fillStyle = flash ? '#fff8df' : bodyColor
    ctx.beginPath(); ctx.arc(10, -10, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // beak
    ctx.fillStyle = '#ed9b3c'; ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(31, -6); ctx.lineTo(18, -3); ctx.closePath(); ctx.fill(); ctx.stroke()
    // angry eye + brow
    ctx.fillStyle = '#1a2621'; ctx.beginPath(); ctx.arc(13, -13, 2.2, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#1a2621'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(7, -18); ctx.lineTo(16, -15); ctx.stroke()
    if (e.kind === 'helmet') {
      ctx.fillStyle = '#778987'; ctx.strokeStyle = '#293b38'; ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.arc(9, -14, 13, Math.PI, Math.PI * 2); ctx.lineTo(23, -11); ctx.lineTo(-4, -11); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#aebdb5'; ctx.fillRect(6, -26, 4, 11)
    }
    if (e.kind === 'shooter') {
      ctx.strokeStyle = '#382d40'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(1, 1); ctx.lineTo(22, 5); ctx.stroke()
      ctx.strokeStyle = '#b8c2b4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(19, 5); ctx.lineTo(29, 5); ctx.stroke()
    }
    if (e.kind === 'bomber') {
      ctx.fillStyle = '#b84e36'; ctx.fillRect(-14, -2, 20, 13)
      ctx.fillStyle = e.state === 1 && Math.sin(e.stateTime * 35) > 0 ? '#fff078' : '#ff553d'
      ctx.beginPath(); ctx.arc(-4, 3, 3.5, 0, Math.PI * 2); ctx.fill()
    }
    if (e.elite && !isBoss) this.drawCrown(6, -28, 0.75)
    if (isBoss) {
      this.drawCrown(4, -30, e.kind === 'boss' ? 1.2 : 0.9)
      ctx.fillStyle = '#782f29'; ctx.beginPath(); ctx.moveTo(-21, -1); ctx.lineTo(-34, -12); ctx.lineTo(-29, 8); ctx.closePath(); ctx.fill(); ctx.stroke()
    }
    ctx.restore()
    if (e.hp < e.maxHp && !isBoss) {
      const width = e.r * 1.8
      ctx.fillStyle = 'rgba(15,25,20,.72)'; ctx.fillRect(e.x - width / 2, e.y - e.r - 17, width, 4)
      ctx.fillStyle = e.elite ? '#f1cb53' : '#cfdf9b'; ctx.fillRect(e.x - width / 2, e.y - e.r - 17, width * Math.max(0, e.hp / e.maxHp), 4)
    }
  }

  private drawCrown(x: number, y: number, scale: number) {
    const ctx = this.ctx
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale)
    ctx.fillStyle = '#f6d44f'; ctx.strokeStyle = '#5c4c24'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(-11, 7); ctx.lineTo(-13, -7); ctx.lineTo(-5, -1); ctx.lineTo(0, -11); ctx.lineTo(5, -1); ctx.lineTo(13, -7); ctx.lineTo(11, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore()
  }

  private drawCat() {
    const ctx = this.ctx, g = this.game, p = g.player
    // Rage aura behind the cat.
    if (p.rageTimer > 0) {
      const pulse = 0.35 + Math.sin(p.rageTimer * 18) * 0.12
      ctx.save()
      ctx.strokeStyle = `rgba(255,120,90,${pulse * Math.min(1, p.rageTimer)})`
      ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(p.x, p.y, 40 + Math.sin(p.rageTimer * 9) * 4, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    ctx.save(); ctx.translate(p.x, p.y)
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 14) % 2 === 0) ctx.globalAlpha = 0.48
    ctx.fillStyle = 'rgba(8,17,14,.34)'; ctx.beginPath(); ctx.ellipse(0, 19, 25, 9, 0, 0, Math.PI * 2); ctx.fill()
    // tail
    ctx.strokeStyle = '#151e1c'; ctx.lineWidth = 10; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-17, 8); ctx.bezierCurveTo(-40, 12, -37, -19, -24, -17 + Math.sin(p.walk) * 5); ctx.stroke()
    const bounce = Math.sin(p.walk * 2) * 1.5
    ctx.translate(0, bounce)
    // body
    ctx.fillStyle = '#1c2724'; ctx.strokeStyle = '#0f1715'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.ellipse(0, 6, 21, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // ears
    ctx.beginPath(); ctx.moveTo(-19, -13); ctx.lineTo(-16, -33); ctx.lineTo(-4, -20); ctx.moveTo(19, -13); ctx.lineTo(16, -33); ctx.lineTo(4, -20); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#805d60'; ctx.beginPath(); ctx.moveTo(-15, -20); ctx.lineTo(-14, -28); ctx.lineTo(-8, -21); ctx.moveTo(15, -20); ctx.lineTo(14, -28); ctx.lineTo(8, -21); ctx.fill()
    // head
    ctx.fillStyle = '#202c29'; ctx.beginPath(); ctx.ellipse(0, -9, 22, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    // muzzle
    ctx.fillStyle = '#37423d'; ctx.beginPath(); ctx.ellipse(0, -2, 10, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#b07875'; ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(3, -6); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill()
    // eyes
    ctx.fillStyle = p.rageTimer > 0 ? '#ff7d5e' : '#d5e86a'
    ctx.beginPath(); ctx.ellipse(-8, -12, 5, 3.4, 0.12, 0, Math.PI * 2); ctx.ellipse(8, -12, 5, 3.4, -0.12, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#14201b'; ctx.fillRect(-8.7, -15, 1.8, 6); ctx.fillRect(6.9, -15, 1.8, 6)
    ctx.strokeStyle = '#0e1614'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-15, -19); ctx.lineTo(-4, -15); ctx.moveTo(15, -19); ctx.lineTo(4, -15); ctx.stroke()
    ctx.restore()
    const scratcher = g.weapons.find(w => w.id === 'scratcher')
    if (scratcher) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(g.run.elapsed * 5)
      ctx.strokeStyle = 'rgba(224,197,139,.5)'; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.arc(0, 0, 118 * g.player.stats.attackSize, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
      for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.fillStyle = '#c9a36d'; ctx.fillRect(103, -5, 25, 10) }
      ctx.restore()
    }
  }

  private drawWeapons() {
    const ctx = this.ctx, g = this.game, player = g.player
    // Every drawn item is the actual WeaponState used by the combat system.
    g.weapons.slice(0, 6).forEach((weapon, index) => {
      const def = WEAPONS[weapon.id], slot = WEAPON_SLOTS[index]
      const melee = weapon.id === 'claws' || weapon.id === 'bat' || weapon.id === 'shovel'
      const maxFlash = weapon.id === 'shovel' ? 0.38 : melee ? 0.26 : weapon.id === 'shotgun' ? 0.2 : 0.11
      const progress = weapon.flash > 0 ? 1 - weapon.flash / maxFlash : 1
      if (melee && weapon.flash > 0) {
        const arc = weapon.id === 'shovel' ? 1.3 : weapon.id === 'bat' ? 1 : 0.85
        const start = weapon.angle - arc, end = start + arc * 2 * Math.min(1, progress)
        ctx.save(); ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.75
        ctx.strokeStyle = def.color; ctx.lineWidth = weapon.id === 'shovel' ? 12 : 8; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.arc(player.x, player.y, def.range * g.player.stats.attackSize * 0.82, start, end); ctx.stroke()
        ctx.globalAlpha *= 0.45; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(player.x, player.y, def.range * g.player.stats.attackSize, start, end); ctx.stroke(); ctx.restore()
      }
      const recoil = weapon.flash > 0 && !melee ? Math.sin(progress * Math.PI) * (weapon.id === 'shotgun' ? 11 : 4) : 0
      const swing = melee && weapon.flash > 0 ? (progress - 0.5) * (weapon.id === 'shovel' ? 2.2 : 1.7) : 0
      const bob = Math.sin(g.run.elapsed * 3 + index * 1.7) * 1.4
      ctx.save()
      ctx.translate(player.x + slot.x - Math.cos(weapon.angle) * recoil, player.y + slot.y + bob - Math.sin(weapon.angle) * recoil)
      ctx.rotate(weapon.angle + swing)
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = '#17231e'; ctx.lineWidth = 2.5
      this.drawWeaponShape(weapon.id, def.color)
      if (weapon.flash > 0 && !melee && !['sardine', 'yarn', 'scratcher'].includes(weapon.id)) {
        ctx.globalAlpha = Math.sin(progress * Math.PI)
        ctx.fillStyle = '#ffe795'; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(42, -7); ctx.lineTo(39, 0); ctx.lineTo(42, 7); ctx.closePath(); ctx.fill()
      }
      ctx.restore()
    })
  }

  private drawWeaponShape(id: GameEngine['weapons'][number]['id'], color: string) {
    const ctx = this.ctx
    if (id === 'pistol') {
      ctx.fillStyle = '#9caaa0'; ctx.fillRect(-12, -5, 31, 10); ctx.strokeRect(-12, -5, 31, 10)
      ctx.fillStyle = '#526158'; ctx.fillRect(-4, 4, 9, 13); ctx.strokeRect(-4, 4, 9, 13)
      ctx.fillStyle = '#d5ded3'; ctx.fillRect(12, -2, 10, 3)
    } else if (id === 'shotgun') {
      ctx.fillStyle = '#7c5336'; ctx.fillRect(-22, -5, 18, 11); ctx.strokeRect(-22, -5, 18, 11)
      ctx.fillStyle = '#7f9187'; ctx.fillRect(-6, -6, 39, 12); ctx.strokeRect(-6, -6, 39, 12)
      ctx.strokeStyle = '#d3dbcf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(34, -2); ctx.moveTo(4, 3); ctx.lineTo(34, 3); ctx.stroke()
    } else if (id === 'rifle') {
      ctx.fillStyle = '#63766a'; ctx.fillRect(-19, -5, 47, 10); ctx.strokeRect(-19, -5, 47, 10)
      ctx.fillStyle = '#303f37'; ctx.fillRect(-3, 4, 10, 13); ctx.strokeRect(-3, 4, 10, 13)
      ctx.fillRect(18, -2, 18, 4); ctx.strokeRect(18, -2, 18, 4)
      ctx.fillStyle = '#a6b7a9'; ctx.fillRect(-6, -10, 15, 4)
    } else if (id === 'claws') {
      ctx.strokeStyle = '#dce5d7'; ctx.lineWidth = 4
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-12, i * 7); ctx.quadraticCurveTo(6, i * 9 - 3, 20, i * 7); ctx.stroke() }
    } else if (id === 'bat') {
      ctx.strokeStyle = '#503c2a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke()
      ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-19, 0); ctx.lineTo(19, 0); ctx.stroke()
      ctx.strokeStyle = '#e0c495'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(20, 0); ctx.stroke()
    } else if (id === 'shovel') {
      ctx.strokeStyle = '#70543a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(15, 0); ctx.stroke()
      ctx.fillStyle = color; ctx.strokeStyle = '#26352e'; ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.moveTo(12, -9); ctx.lineTo(28, -7); ctx.lineTo(32, 0); ctx.lineTo(28, 7); ctx.lineTo(12, 9); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = '#aeb9af'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-25, -6); ctx.lineTo(-25, 6); ctx.stroke()
    } else if (id === 'laser') {
      ctx.fillStyle = '#485b50'; ctx.fillRect(-17, -6, 32, 12); ctx.strokeRect(-17, -6, 32, 12)
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(16, 0, 5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#b7c5b8'; ctx.fillRect(-7, -3, 9, 3)
    } else if (id === 'sardine') {
      ctx.fillStyle = color; ctx.fillRect(-13, -9, 26, 18); ctx.strokeRect(-13, -9, 26, 18)
      ctx.fillStyle = '#e0e6d7'; ctx.fillRect(-9, -4, 18, 3); ctx.beginPath(); ctx.arc(7, 4, 2, 0, Math.PI * 2); ctx.fill()
    } else if (id === 'yarn') {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = '#6d4058'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 1.6); ctx.moveTo(-10, -3); ctx.lineTo(10, 4); ctx.stroke()
    } else if (id === 'scratcher') {
      ctx.fillStyle = '#806445'; ctx.fillRect(-15, -7, 30, 14); ctx.strokeRect(-15, -7, 30, 14)
      ctx.strokeStyle = color; ctx.lineWidth = 3; for (let x = -10; x <= 10; x += 5) { ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 6); ctx.stroke() }
    }
  }

  private drawProjectile(p: GameEngine['projectiles'][number]) {
    const ctx = this.ctx
    if (p.kind === 'laser') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85
      ctx.beginPath(); ctx.moveTo(p.px - p.vx * 0.02, p.py - p.vy * 0.02); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.globalAlpha = 1
      ctx.strokeStyle = '#ffd2bd'; ctx.lineWidth = 1.5; ctx.stroke()
    } else if (p.kind === 'sardine') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx) + p.life * 8)
      ctx.fillStyle = '#7fc6d9'; ctx.strokeStyle = '#29434a'; ctx.lineWidth = 2; ctx.fillRect(-10, -7, 20, 14); ctx.strokeRect(-10, -7, 20, 14)
      ctx.fillStyle = '#d5e3d4'; ctx.fillRect(-7, -4, 14, 2); ctx.restore()
    } else if (p.kind === 'yarn') {
      ctx.fillStyle = p.color; ctx.strokeStyle = '#5c354c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 1.5); ctx.stroke()
    } else if (p.team === 'enemy') {
      ctx.fillStyle = 'rgba(244,119,91,.18)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = p.color; ctx.strokeStyle = '#633b35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    } else {
      ctx.strokeStyle = p.color; ctx.lineWidth = p.r * 1.3; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke()
    }
  }

  private drawParticle(p: GameEngine['particles'][number]) {
    const ctx = this.ctx, alpha = Math.max(0, p.life / p.maxLife)
    ctx.globalAlpha = alpha
    if (p.text) {
      ctx.font = `900 ${p.size}px "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(21,31,26,.75)'; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y)
    } else if (p.kind === 'ring') {
      const growth = 1 - alpha
      ctx.globalAlpha = alpha * 0.7
      ctx.strokeStyle = p.color; ctx.lineWidth = 3 + alpha * 3
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.35 + growth * 0.75), 0, Math.PI * 2); ctx.stroke()
    } else if (p.kind === 'spark') {
      const len = p.size * 3.5
      ctx.strokeStyle = p.color; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - Math.cos(p.angle) * len * (1 - alpha * 0.4), p.y - Math.sin(p.angle) * len * (1 - alpha * 0.4))
      ctx.stroke()
    } else {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  private shade(hex: string, amount: number) {
    const value = parseInt(hex.slice(1), 16)
    const r = Math.max(0, Math.min(255, (value >> 16) + amount)), g = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount)), b = Math.max(0, Math.min(255, (value & 255) + amount))
    return `rgb(${r},${g},${b})`
  }
}
