import { Input } from './Input'
import { GameAudio } from './Audio'
import { SpatialGrid } from './SpatialGrid'
import { WeaponSystem } from './WeaponSystem'
import { Renderer } from './Renderer'
import { ENEMIES, BOSS_VARIANTS, BOSS_WAVE_VARIANTS, eliteChance, endlessCap, endlessPseudoWave, endlessSpawnInterval, enemyCap, isBossWave, isEndlessBossDue, pickEnemy, spawnInterval, waveDuration } from './content/enemies'
import { ARENAS, ARENA_ORDER, generateArena } from './content/arenas'
import type { ArenaId, DecorItem } from './content/arenas'
import { ENDLESS_DIFFICULTIES, CAMPAIGN_DIFFICULTIES } from './content/difficulty'
import type { EndlessDifficulty, EndlessDifficultyDef, CampaignDifficulty, CampaignDifficultyDef } from './content/difficulty'
import { BASE_STATS, ITEMS } from './content/items'
import { TRAINING_MAP } from './content/trainings'
import { rollUpgrades, UPGRADES } from './content/upgrades'
import type { UpgradeOffer } from './content/upgrades'
import { RELIC_MAP, rollRelics } from './content/relics'
import type { RelicOffer } from './content/relics'
import { WEATHERS, weatherForArena } from './content/weather'
import type { WeatherType } from './content/weather'
import { WEAPONS } from './content/weapons'
import type { MetaBonuses } from './content/meta'
import type { Decal, Enemy, Feather, GameMode, ItemId, Obstacle, Offer, Particle, Player, Projectile, RunStats, Settings, Snapshot, WeaponId, WeaponState } from './types'

const BASE_HEIGHT = 720
export const ARENA_W = 2200, ARENA_H = 1400

export interface StartConfig {
  mode: GameMode
  arenaId?: ArenaId
  arenaSeed?: number
  meta: MetaBonuses
  endlessDifficulty?: EndlessDifficulty
  campaignDifficulty?: CampaignDifficulty
  loadout?: { weapons: WeaponId[]; items: ItemId[]; trainings: string[] }
}

const enemyPool = (): Enemy => ({ active: false, id: 0, kind: 'normal', x: 0, y: 0, vx: 0, vy: 0, r: 10, hp: 1, maxHp: 1, speed: 0, damage: 0, armor: 0, reward: 0, xp: 0, hitFlash: 0, attackCd: 0, state: 0, stateTime: 0, phase: 0, angle: 0, seed: 0, elite: false, variant: 0 })
const projectilePool = (): Projectile => ({ active: false, team: 'player', kind: 'bullet', x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: 4, damage: 0, life: 0, pierce: 0, color: '#fff', aoe: 0, bounces: 0, lastHit: -1, crit: false })
const featherPool = (): Feather => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, value: 1, life: 0, phase: 0 })
const particlePool = (): Particle => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 1, color: '#fff', kind: 'dot', angle: 0 })
const decalPool = (): Decal => ({ active: false, x: 0, y: 0, r: 10, life: 0, maxLife: 8, color: '#141d17' })

function segmentDistanceSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq)) : 0
  const x = x1 + dx * t, y = y1 + dy * t
  return (px - x) ** 2 + (py - y) ** 2
}

export class GameEngine {
  readonly player: Player
  readonly enemies = Array.from({ length: 260 }, enemyPool)
  readonly projectiles = Array.from({ length: 800 }, projectilePool)
  readonly feathers = Array.from({ length: 600 }, featherPool)
  readonly particles = Array.from({ length: 420 }, particlePool)
  readonly decals = Array.from({ length: 28 }, decalPool)
  readonly grid = new SpatialGrid()
  readonly weapons: WeaponState[] = []
  obstacles: Obstacle[]
  arenaDecor: DecorItem[]
  decorForRender: DecorItem[]
  arenaId: ArenaId
  arenaSeed: number
  weather: WeatherType = 'clear'
  private weatherArena: WeatherType | null = null
  private weatherTimeLeft = 0
  readonly mode: GameMode
  readonly endlessDiff: EndlessDifficultyDef
  readonly campaignDiff: CampaignDifficultyDef
  viewW = 1280
  viewH = BASE_HEIGHT
  wave = 1
  feathersCount = 0
  timeLeft: number
  paused = false
  acceptPause = true
  shake = 0
  bossHp = 0
  bossMaxHp = 0
  bossName = ''
  private bossesSpawned = 0
  run: RunStats
  offers: Offer[] = []
  levelUpOffers: UpgradeOffer[] = []
  private takenUpgrades: Record<string, number> = {}
  pendingLevels = 0
  levelUpActive = false
  rerollCount = 0
  cameraX: number
  cameraY: number
  private nextEnemyId = 1
  private spawnCd = 0
  private raf = 0
  private lastTime = 0
  private accumulator = 0
  private snapshotCd = 0
  private fps = 60
  ended = false
  private destroyRequested = false
  private resizeObserver?: ResizeObserver
  readonly audio: GameAudio
  private canvas: HTMLCanvasElement
  settings: Settings
  private onSnapshot: (snapshot: Snapshot) => void
  private onLevelUp: (offers: UpgradeOffer[]) => void
  private onWaveEnd: () => void
  private onRunEnd: (stats: RunStats) => void

  constructor(
    canvas: HTMLCanvasElement,
    audio: GameAudio,
    settings: Settings,
    start: StartConfig,
    onSnapshot: (snapshot: Snapshot) => void,
    onLevelUp: (offers: UpgradeOffer[]) => void,
    onWaveEnd: () => void,
    onRunEnd: (stats: RunStats) => void,
  ) {
    this.canvas = canvas
    this.audio = audio
    this.settings = settings
    this.mode = start.mode
    this.endlessDiff = ENDLESS_DIFFICULTIES[start.endlessDifficulty ?? 'normal']
    this.campaignDiff = CAMPAIGN_DIFFICULTIES[start.campaignDifficulty ?? 'normal']
    this.arenaId = start.arenaId ?? ARENA_ORDER[Math.floor(Math.random() * ARENA_ORDER.length)]
    this.arenaSeed = start.arenaSeed ?? Math.floor(Math.random() * 2 ** 31)
    const arena = generateArena(this.arenaId, this.arenaSeed)
    this.weatherArena = weatherForArena(this.arenaId)
    if (this.weatherArena) this.weatherTimeLeft = 15 + Math.random() * 10
    this.obstacles = arena.obstacles
    this.arenaDecor = arena.decor
    this.decorForRender = arena.decor
    this.onSnapshot = onSnapshot
    this.onLevelUp = onLevelUp
    this.onWaveEnd = onWaveEnd
    this.onRunEnd = onRunEnd

    const stats = { ...BASE_STATS }
    const meta = start.meta
    stats.maxHp += meta.maxHp
    stats.damage *= meta.damage
    stats.attackSpeed *= meta.attackSpeed
    stats.speed *= meta.speed
    stats.armor += meta.armor
    stats.pickup *= meta.pickup
    stats.dodge += meta.dodge
    this.player = { x: ARENA_W / 2, y: ARENA_H / 2, vx: 0, vy: 0, r: 23, hp: stats.maxHp, level: 1, xp: 0, xpNext: 24, invulnerable: 0, aim: 0, walk: 0, ninthLives: 0, rageTimer: 0, dashCd: 0, dashTime: 0, dashX: 0, dashY: 0, stats }
    this.applyLoadout(start.loadout)
    this.cameraX = this.player.x
    this.cameraY = this.player.y
    this.run = { kills: 0, damage: 0, taken: 0, feathers: 0, elapsed: 0, wave: 1, victory: false, mode: this.mode, difficulty: this.mode === 'endless' ? this.endlessDiff.id : undefined, campaignDifficulty: this.mode === 'campaign' ? this.campaignDiff.id : undefined }
    this.timeLeft = this.mode === 'endless' ? 0 : waveDuration(1)
    this.input = new Input(canvas)
    this.input.onPause = () => { if (!this.ended && this.acceptPause) this.paused = !this.paused; this.emitSnapshot() }
    this.renderer = new Renderer(canvas, this)
    this.weaponSystem = new WeaponSystem(this)
    this.resize()
    window.addEventListener('resize', this.resize)
    window.visualViewport?.addEventListener('resize', this.resize)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(canvas)
    this.audio.tone('wave')
    this.raf = requestAnimationFrame(this.loop)
  }

  private applyLoadout(loadout?: StartConfig['loadout']) {
    if (!loadout) { this.weapons.push({ id: 'pistol', level: 1, cooldown: 0.2, angle: 0, damageDone: 0, flash: 0 }); return }
    const weaponIds = loadout.weapons.length ? loadout.weapons : ['pistol' as WeaponId]
    for (const id of weaponIds) {
      const owned = this.weapons.find(w => w.id === id)
      if (owned) owned.level = Math.min(4, owned.level + 1)
      else if (this.weapons.length < 6) this.weapons.push({ id, level: 1, cooldown: 0.2, angle: 0, damageDone: 0, flash: 0 })
    }
    if (!this.weapons.length) this.weapons.push({ id: 'pistol', level: 1, cooldown: 0.2, angle: 0, damageDone: 0, flash: 0 })
    for (const id of loadout.items) {
      if (id === 'ninthLife') this.player.ninthLives++
      else { ITEMS[id].apply(this.player.stats); if (id === 'fish' || id === 'pillow') this.player.hp += id === 'pillow' ? 40 : 20 }
    }
    for (const id of loadout.trainings) {
      const training = TRAINING_MAP[id]
      if (training) { training.apply(this.player.stats); if (id === 'trainHp') this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + 30) }
    }
    this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp)
  }

  readonly input: Input
  readonly renderer: Renderer
  readonly weaponSystem: WeaponSystem

  setTouchVector(x: number, y: number) {
    this.input.setTouchVector(x, y)
  }

  private resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const width = Math.max(1, this.canvas.clientWidth)
    const height = Math.max(1, this.canvas.clientHeight)
    this.viewW = BASE_HEIGHT * width / height
    this.viewH = BASE_HEIGHT
    this.canvas.width = Math.round(this.viewW * dpr)
    this.canvas.height = Math.round(this.viewH * dpr)
    this.renderer.setScale(dpr)
  }

  private loop = (now: number) => {
    if (this.destroyRequested) return
    const rawDt = this.lastTime ? Math.min(0.1, (now - this.lastTime) / 1000) : 0
    this.lastTime = now
    this.fps += ((rawDt ? 1 / rawDt : 60) - this.fps) * 0.05
    if (!this.paused && !this.ended) {
      this.accumulator += rawDt
      let steps = 0
      while (this.accumulator >= 1 / 60 && steps++ < 5) {
        this.update(1 / 60)
        this.accumulator -= 1 / 60
      }
    }
    this.renderer.draw()
    this.snapshotCd -= rawDt
    if (this.snapshotCd <= 0) { this.emitSnapshot(); this.snapshotCd = 0.12 }
    this.raf = requestAnimationFrame(this.loop)
  }

  private update(dt: number) {
    this.run.elapsed += dt
    this.updateWeather(dt)
    if (this.mode === 'endless') {
      const pseudo = endlessPseudoWave(this.run.elapsed, this.endlessDiff.pseudoWaveRate)
      this.wave = Math.floor(pseudo)
      this.run.wave = this.wave
      this.spawnCd -= dt
      if (this.spawnCd <= 0) {
        this.spawnEndlessEnemy(pseudo)
        this.spawnCd = endlessSpawnInterval(pseudo) * this.endlessDiff.spawnMul
      }
    } else {
      if (!isBossWave(this.wave)) {
        this.timeLeft -= dt
        if (this.timeLeft <= 0) { this.finishWave(); return }
      } else this.timeLeft += dt
      this.run.wave = this.wave
      this.spawnCd -= dt
      if (this.spawnCd <= 0) {
        this.spawnWaveEnemy()
        this.spawnCd = spawnInterval(this.wave) * this.campaignDiff.spawnMul
      }
    }
    this.player.invulnerable = Math.max(0, this.player.invulnerable - dt)
    this.player.rageTimer = Math.max(0, this.player.rageTimer - dt)
    this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + this.player.stats.regen * dt)
    this.updatePlayer(dt)
    this.grid.clear()
    for (const e of this.enemies) if (e.active) this.grid.insert(e)
    for (const e of this.enemies) if (e.active) this.updateEnemy(e, dt)
    this.weaponSystem.update(dt)
    this.updateProjectiles(dt)
    this.updateFeathers(dt)
    this.updateParticles(dt)
    for (const d of this.decals) if (d.active) { d.life -= dt; if (d.life <= 0) d.active = false }
    this.cameraX += (this.player.x - this.cameraX) * Math.min(1, dt * 7)
    this.cameraY += (this.player.y - this.cameraY) * Math.min(1, dt * 7)
    this.shake = Math.max(0, this.shake - dt * 15)
  }

  private updateWeather(dt: number) {
    if (!this.weatherArena) return
    this.weatherTimeLeft -= dt
    if (this.weatherTimeLeft > 0) return
    if (this.weather === 'clear') {
      this.weather = this.weatherArena
      this.weatherTimeLeft = 14 + Math.random() * 8
      this.addText(this.player.x, this.player.y - 120, WEATHERS[this.weather].name.toUpperCase(), '#cfe3ff', 24)
    } else {
      this.weather = 'clear'
      this.weatherTimeLeft = 18 + Math.random() * 12
    }
    this.audio.tone('wave')
    this.emitSnapshot()
  }

  private updatePlayer(dt: number) {
    this.player.dashCd = Math.max(0, this.player.dashCd - dt)
    if (this.input.dashRequested) {
      this.input.dashRequested = false
      if (this.player.dashCd <= 0 && this.player.dashTime <= 0) this.startDash()
    }
    const axis = this.mouseAxis() ?? this.input.axis()
    const speed = this.player.stats.speed * WEATHERS[this.weather].playerSpeedMul
    if (this.player.dashTime > 0) {
      this.player.dashTime -= dt
      this.player.vx = this.player.dashX
      this.player.vy = this.player.dashY
    } else {
      this.player.vx += (axis.x * speed - this.player.vx) * Math.min(1, dt * 14)
      this.player.vy += (axis.y * speed - this.player.vy) * Math.min(1, dt * 14)
    }
    const nextX = this.player.x + this.player.vx * dt
    const nextY = this.player.y + this.player.vy * dt
    this.player.x = Math.max(45, Math.min(ARENA_W - 45, nextX))
    this.player.y = Math.max(45, Math.min(ARENA_H - 45, nextY))
    this.resolveObstacles(this.player, true)
    this.player.walk += Math.hypot(this.player.vx, this.player.vy) * dt * 0.035
    const target = this.findNearest(this.player.x, this.player.y, 700)
    if (this.mousePoint) {
      // While the left button is held, the cat runs toward (and faces) the cursor.
      this.player.aim = Math.atan2(this.mousePoint.y - this.player.y, this.mousePoint.x - this.player.x)
    } else if (target) this.player.aim = Math.atan2(target.y - this.player.y, target.x - this.player.x)
  }

  // Quick dodge dash: a short burst in the movement direction. When standing
  // still, it retreats away from the nearest duck (never towards the decorative
  // cursor/aim). If there is no direction and no threat, the request is ignored.
  private startDash() {
    const axis = this.mouseAxis() ?? this.input.axis()
    let dx = axis.x, dy = axis.y
    if (Math.hypot(dx, dy) < 0.2) {
      // Direct scan: the spatial grid is not populated yet on the first frame.
      let target: Enemy | null = null
      let bestDist = 700
      for (const e of this.enemies) {
        if (!e.active) continue
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y)
        if (d < bestDist) { bestDist = d; target = e }
      }
      if (!target) return
      dx = this.player.x - target.x; dy = this.player.y - target.y
    }
    const len = Math.hypot(dx, dy) || 1
    this.player.dashTime = 0.16
    this.player.dashX = dx / len * 1250
    this.player.dashY = dy / len * 1250
    this.player.dashCd = 1.8
    this.player.invulnerable = Math.max(this.player.invulnerable, 0.35)
    this.audio.tone('dash')
  }

  // Cursor position in world coordinates (null when the mouse isn't steering).
  private mousePoint: { x: number; y: number } | null = null
  private mouseAxis() {
    if (!this.input.mouseDown) { this.mousePoint = null; return null }
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return null
    const wx = this.cameraX + (this.input.mouseX * (this.viewW / rect.width) - this.viewW / 2)
    const wy = this.cameraY + (this.input.mouseY * (this.viewH / rect.height) - this.viewH / 2)
    const dx = wx - this.player.x, dy = wy - this.player.y
    if (Math.hypot(dx, dy) < 14) { this.mousePoint = { x: wx, y: wy }; return { x: 0, y: 0 } }
    const len = Math.hypot(dx, dy)
    this.mousePoint = { x: wx, y: wy }
    return { x: dx / len, y: dy / len }
  }

  // Circle vs obstacle resolution: rocks and trees are solid, bushes just slow ducks.
  private resolveObstacles(body: { x: number; y: number; r: number }, isPlayer: boolean) {
    for (const o of this.obstacles) {
      if (!o.blocks) continue
      const dx = body.x - o.x, dy = body.y - o.y
      const min = o.r + body.r
      const d2 = dx * dx + dy * dy
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2)
        body.x += dx / d * (min - d)
        body.y += dy / d * (min - d)
        if (!isPlayer) { body.x += dx / d * 0.5; body.y += dy / d * 0.5 }
      }
    }
  }

  pushEnemy(e: Enemy, dx: number, dy: number) {
    e.x += dx; e.y += dy
    this.resolveObstacles(e, false)
  }

  private spawnWaveEnemy() {
    if (isBossWave(this.wave)) {
      const bossAlive = this.enemies.some(e => e.active && (e.kind === 'boss' || e.kind === 'miniboss'))
      if (this.bossHp <= 0 && !bossAlive) {
        const variant = BOSS_WAVE_VARIANTS[this.wave] ?? 0
        this.spawnEnemy(variant === 0 ? 'boss' : 'miniboss', true, undefined, undefined, variant)
      }
      return
    }
    const cap = enemyCap(this.wave) + this.campaignDiff.capBonus
    let count = 0
    for (const e of this.enemies) if (e.active) count++
    if (count >= cap) return
    this.spawnEnemy(pickEnemy(this.wave, Math.random()), Math.random() < eliteChance(this.wave))
    if (this.wave > 12 && Math.random() < 0.28) this.spawnEnemy(pickEnemy(this.wave, Math.random()), false)
  }

  private spawnEndlessEnemy(pseudo: number) {
    const cap = Math.min(230, endlessCap(pseudo) * this.endlessDiff.capMul)
    let count = 0
    for (const e of this.enemies) if (e.active) count++
    if (count >= cap) return
    if (isEndlessBossDue(pseudo, this.bossesSpawned) && this.bossHp <= 0 && !this.enemies.some(e => e.active && e.kind === 'boss')) {
      this.spawnEnemy('boss', true)
      return
    }
    this.spawnEnemy(pickEnemy(this.wave, Math.random()), Math.random() < Math.min(0.14, Math.max(0, (pseudo - 3) * 0.008)))
    if (pseudo > 12 && Math.random() < 0.3) this.spawnEnemy(pickEnemy(this.wave, Math.random()), false)
  }

  spawnEnemy(kind: keyof typeof ENEMIES, elite = false, x?: number, y?: number, variant = 0) {
    const e = this.enemies.find(item => !item.active)
    if (!e) return
    const def = ENEMIES[kind]
    const isBoss = kind === 'boss' || kind === 'miniboss'
    const variantDef = isBoss ? BOSS_VARIANTS[variant] ?? BOSS_VARIANTS[0] : null
    const angle = Math.random() * Math.PI * 2
    const pseudoScale = this.mode === 'endless' ? endlessPseudoWave(this.run.elapsed, this.endlessDiff.pseudoWaveRate) : 0
    const effectiveWave = this.mode === 'endless' ? pseudoScale : this.wave
    const distance = isBoss ? 430 : 590 + Math.random() * 170
    let sx = x ?? Math.max(50, Math.min(ARENA_W - 50, this.player.x + Math.cos(angle) * distance))
    let sy = y ?? Math.max(50, Math.min(ARENA_H - 50, this.player.y + Math.sin(angle) * distance))
    if (!x && this.spawnsInsideObstacle(sx, sy, def.radius)) {
      sx = Math.max(60, Math.min(ARENA_W - 60, sx + Math.cos(angle + 1.5) * 130))
      sy = Math.max(60, Math.min(ARENA_H - 60, sy + Math.sin(angle + 1.5) * 130))
    }
    e.active = true; e.id = this.nextEnemyId++; e.kind = kind
    e.x = sx; e.y = sy
    e.vx = 0; e.vy = 0; e.r = def.radius * (elite && !isBoss ? 1.16 : 1)
    e.variant = variant
    const waveScale = 1 + (effectiveWave - 1) * 0.105
    const bossExtra = kind === 'boss' && this.mode === 'endless' ? 1 + this.bossesSpawned * 0.75 : 1
    const diffHp = this.mode === 'endless' ? this.endlessDiff.hpMul : 1
    // Bosses scale with the wave and their variant; the final boss hits much harder than before.
    const hpScale = waveScale * (variantDef?.hpMul ?? 1)
    e.maxHp = def.hp * diffHp * hpScale * bossExtra * (elite && !isBoss ? 2.4 : 1); e.hp = e.maxHp
    e.speed = def.speed * (1 + Math.min(0.24, effectiveWave * 0.009)) * (elite && !isBoss ? 1.08 : 1)
    e.damage = def.damage * (this.mode === 'endless' ? this.endlessDiff.damageMul : this.campaignDiff.damageMul) * (1 + effectiveWave * 0.025)
    e.armor = def.armor + (elite && !isBoss ? 2 : 0) + (variantDef?.armorBonus ?? 0) + (this.mode === 'campaign' ? this.campaignDiff.armorBonus : 0)
    e.reward = def.reward * (elite && !isBoss ? 3 : 1); e.xp = def.xp * (elite && !isBoss ? 2 : 1)
    e.hitFlash = 0; e.attackCd = 0.5 + Math.random(); e.state = 0; e.stateTime = 0
    e.phase = Math.random() * Math.PI * 2; e.angle = 0; e.seed = Math.random(); e.elite = elite
    if (isBoss) {
      this.bossesSpawned++
      this.bossName = variantDef?.name ?? 'МЕГАУТКА'
      this.bossHp = e.hp; this.bossMaxHp = e.maxHp; this.audio.tone('boss'); this.shake = 14
      this.addText(this.player.x, this.player.y - 150, this.mode === 'endless' ? 'МЕГАУТКА ВЕРНУЛАСЬ' : this.bossName, '#ffd85c', 30)
    }
  }

  private spawnsInsideObstacle(x: number, y: number, r: number) {
    return this.obstacles.some(o => o.blocks && Math.hypot(o.x - x, o.y - y) < o.r + r + 8)
  }

  private updateEnemy(e: Enemy, dt: number) {
    e.hitFlash = Math.max(0, e.hitFlash - dt)
    e.attackCd -= dt; e.stateTime -= dt; e.phase += dt * 5
    const dx = this.player.x - e.x, dy = this.player.y - e.y
    const dist = Math.hypot(dx, dy) || 1
    const nx = dx / dist, ny = dy / dist
    e.angle = Math.atan2(dy, dx)
    const slowed = (this.inBush(e.x, e.y) ? 0.62 : 1) * WEATHERS[this.weather].enemySpeedMul
    if (e.kind === 'boss' || e.kind === 'miniboss') { this.updateBoss(e, dt, dist, nx, ny); this.bossHp = e.hp; return }
    if (e.kind === 'shooter') {
      const direction = dist > 360 ? 1 : dist < 250 ? -0.8 : 0
      e.vx = nx * e.speed * direction * slowed + -ny * Math.sin(e.phase * 0.35) * 25
      e.vy = ny * e.speed * direction * slowed + nx * Math.sin(e.phase * 0.35) * 25
      if (e.attackCd <= 0 && dist < 590) {
        this.spawnProjectile('enemy', 'duckShot', e.x, e.y, nx * 270, ny * 270, e.damage, 7, 3, '#dba4f1')
        e.attackCd = Math.max(0.8, 1.8 - this.wave * 0.025)
      }
    } else if (e.kind === 'bomber') {
      if (e.state === 0) {
        e.vx = nx * e.speed * slowed; e.vy = ny * e.speed * slowed
        if (dist < 92) { e.state = 1; e.stateTime = 0.65; e.vx = 0; e.vy = 0 }
      } else {
        e.vx = 0; e.vy = 0
        if (e.stateTime <= 0) {
          if (dist < 125) this.damagePlayer(e.damage)
          this.explosion(e.x, e.y, '#ffb14e', 18)
          this.addDecal(e.x, e.y, 44, '#1c150c')
          e.hp = 0; this.killEnemy(e, false); return
        }
      }
    } else {
      e.vx = nx * e.speed * slowed; e.vy = ny * e.speed * slowed
    }
    e.x += e.vx * dt; e.y += e.vy * dt
    this.resolveObstacles(e, false)
    if (dist < e.r + this.player.r && e.attackCd <= 0) {
      this.damagePlayer(e.damage); e.attackCd = 0.85
      e.x -= nx * 18; e.y -= ny * 18
    }
    if (e.id % 2 === Math.floor(this.run.elapsed * 60) % 2) {
      this.grid.forNearby(e.x, e.y, e.r * 2, other => {
        if (other === e || !other.active || other.id < e.id) return
        const ox = e.x - other.x, oy = e.y - other.y
        const d2 = ox * ox + oy * oy, min = e.r + other.r
        if (d2 > 0 && d2 < min * min) { const d = Math.sqrt(d2); e.x += ox / d * 0.7; e.y += oy / d * 0.7 }
      })
    }
  }

  inBush(x: number, y: number) {
    for (const o of this.obstacles) if ((o.kind === 'bush' || o.kind === 'tumbleweed') && Math.hypot(o.x - x, o.y - y) < o.r) return true
    return false
  }

  private updateBoss(e: Enemy, dt: number, dist: number, nx: number, ny: number) {
    const variant = e.variant ?? 0
    const def = BOSS_VARIANTS[variant] ?? BOSS_VARIANTS[0]
    const phaseTwo = variant === 0 && e.hp < e.maxHp * 0.5
    const rate = phaseTwo ? 0.7 : 1
    if (e.state === 0) {
      if (variant === 2 && dist < 360) {
        // Sniper keeps its distance and strafes instead of chasing.
        e.vx = -nx * e.speed; e.vy = -ny * e.speed
      } else if (variant === 2) {
        e.vx = -ny * e.speed * 0.8; e.vy = nx * e.speed * 0.8
      } else {
        const sp = e.speed * (phaseTwo ? 1.25 : 1) * (variant === 1 ? 0.8 : 1)
        e.vx = nx * sp; e.vy = ny * sp
      }
      e.x += e.vx * dt; e.y += e.vy * dt
      if (e.attackCd <= 0) {
        e.state = def.attacks[Math.floor(Math.random() * def.attacks.length)]
        e.seed = Math.random(); e.stateTime = e.state === 1 ? 0.9 : 0.75
        e.vx = 0; e.vy = 0
      }
    } else if (e.state === 1) {
      if (e.stateTime <= 0) { e.state = 5; e.stateTime = 0.55; const charge = variant === 1 ? 850 : 650; e.vx = nx * charge; e.vy = ny * charge; this.audio.tone('boss') }
    } else if (e.state === 5) {
      e.x += e.vx * dt; e.y += e.vy * dt
      if (dist < e.r + this.player.r + 12) this.damagePlayer(e.damage * (variant === 1 ? 1.6 : 1.35))
      if (e.stateTime <= 0) this.resetBoss(e, 1.2 * rate)
    } else if (e.state === 2) {
      if (e.stateTime <= 0) {
        if (variant === 1) {
          // Tank slam: a close shockwave plus a weak radial volley.
          this.addRing(e.x, e.y, 170, '#ffb14e'); this.explosion(e.x, e.y, '#ffb14e', 26)
          this.shake = 12; this.audio.tone('explode')
          if (dist < 190) this.damagePlayer(e.damage * 1.2)
          for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.spawnProjectile('enemy', 'featherShot', e.x, e.y, Math.cos(a) * 190, Math.sin(a) * 190, e.damage * 0.5, 8, 3, '#ffb14e') }
        } else {
          const count = variant === 0 ? (phaseTwo ? 24 : 16) : 12
          const color = variant === 3 ? '#ff9a50' : '#ffd37a'
          for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2; this.spawnProjectile('enemy', 'featherShot', e.x, e.y, Math.cos(a) * 230, Math.sin(a) * 230, e.damage * 0.55, 8, 4, color) }
          this.audio.tone('explode')
        }
        this.resetBoss(e, 1.5 * rate)
      }
    } else if (e.state === 3) {
      if (e.stateTime <= 0) {
        if (variant === 3) {
          // Bomber boss calls in kamikaze ducks.
          for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; this.spawnEnemy('bomber', false, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100) }
        } else {
          const minions = phaseTwo ? 8 : 5
          for (let i = 0; i < minions; i++) { const a = i / minions * Math.PI * 2; this.spawnEnemy(i % 3 === 0 ? 'fast' : 'normal', false, e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100) }
        }
        this.resetBoss(e, 1.8 * rate)
      }
    } else if (e.state === 4) {
      if (e.stateTime <= 0) {
        const base = Math.atan2(this.player.y - e.y, this.player.x - e.x)
        const half = variant === 2 ? 4 : 3
        const shotSpeed = variant === 2 ? 390 : 330
        for (let i = -half; i <= half; i++) { const a = base + i * 0.13; this.spawnProjectile('enemy', 'duckShot', e.x, e.y, Math.cos(a) * shotSpeed, Math.sin(a) * shotSpeed, e.damage * 0.65, 8, 3.2, variant === 2 ? '#dba4f1' : '#ff8f72') }
        this.resetBoss(e, 1.1 * rate)
      }
    }
    e.x = Math.max(e.r, Math.min(ARENA_W - e.r, e.x)); e.y = Math.max(e.r, Math.min(ARENA_H - e.r, e.y))
  }

  private resetBoss(e: Enemy, cd: number) { e.state = 0; e.attackCd = cd; e.stateTime = 0 }

  spawnProjectile(team: 'player' | 'enemy', kind: string, x: number, y: number, vx: number, vy: number, damage: number, r: number, life: number, color: string, pierce = 0, aoe = 0, bounces = 0, crit = false, source?: WeaponId) {
    const p = this.projectiles.find(item => !item.active)
    if (!p) return
    p.active = true; p.team = team; p.kind = kind; p.x = x; p.y = y; p.px = x; p.py = y
    p.vx = vx; p.vy = vy; p.damage = damage; p.r = r; p.life = life; p.color = color
    p.pierce = pierce; p.aoe = aoe; p.bounces = bounces; p.lastHit = -1; p.crit = crit; p.source = source
  }

  private obstacleHit(x: number, y: number, r: number) {
    for (const o of this.obstacles) {
      if (!o.blocks) continue
      if (Math.hypot(o.x - x, o.y - y) < o.r + r) return o
    }
    return null
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      if (!p.active) continue
      p.life -= dt; p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt
      if (p.life <= 0 || p.x < -100 || p.y < -100 || p.x > ARENA_W + 100 || p.y > ARENA_H + 100) {
        if (p.active && p.aoe > 0 && p.team === 'player') this.detonate(p)
        p.active = false; continue
      }
      // Rocks and trees stop bullets — cover works for both sides.
      if (this.obstacleHit(p.x, p.y, p.r * 0.5)) {
        if (p.aoe > 0 && p.team === 'player') this.detonate(p)
        else this.spawnParticleAt(p.x, p.y, '#cfc9a8', 2.5, 0.3, 'spark')
        p.active = false; continue
      }
      if (p.team === 'enemy') {
        if (segmentDistanceSq(this.player.x, this.player.y, p.px, p.py, p.x, p.y) < (p.r + this.player.r) ** 2) { this.damagePlayer(p.damage); p.active = false }
      } else {
        const travel = Math.hypot(p.x - p.px, p.y - p.py)
        this.grid.forNearby((p.x + p.px) / 2, (p.y + p.py) / 2, p.r + 80 + travel / 2, e => {
          if (!p.active || !e.active || e.id === p.lastHit) return
          if (segmentDistanceSq(e.x, e.y, p.px, p.py, p.x, p.y) > (p.r + e.r) ** 2) return
          if (p.aoe > 0) { this.detonate(p); p.active = false; return }
          this.damageEnemy(e, p.damage, p.crit, p.source ? this.weapons.find(w => w.id === p.source) : undefined)
          p.lastHit = e.id
          if (p.bounces > 0) {
            const next = this.findNearest(e.x, e.y, 300, e.id)
            if (next) { const a = Math.atan2(next.y - e.y, next.x - e.x); const speed = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed; p.bounces--; p.x = e.x; p.y = e.y }
            else p.bounces = 0
          } else if (p.pierce > 0) p.pierce--
          else p.active = false
        })
      }
    }
  }

  private detonate(p: Projectile) {
    this.explosion(p.x, p.y, p.color, 22)
    this.addRing(p.x, p.y, p.aoe + 30, p.color)
    this.addDecal(p.x, p.y, p.aoe * 0.8, '#1c150c')
    this.audio.tone('explode')
    this.grid.forNearby(p.x, p.y, p.aoe + 80, e => {
      if (!e.active) return
      const d = Math.hypot(e.x - p.x, e.y - p.y)
      if (d < p.aoe + e.r) this.damageEnemy(e, p.damage * (1 - Math.min(0.5, d / (p.aoe * 2))), p.crit, p.source ? this.weapons.find(w => w.id === p.source) : undefined)
    })
  }

  damageEnemy(e: Enemy, amount: number, crit = false, weapon?: WeaponState) {
    if (!e.active) return
    const actual = Math.max(1, amount - e.armor)
    e.hp -= actual; e.hitFlash = 0.08; this.run.damage += actual
    if (weapon) weapon.damageDone += actual
    if (this.settings.damageNumbers && (crit || Math.random() < 0.24)) this.addText(e.x, e.y - e.r, `${Math.round(actual)}`, crit ? '#ffe15b' : '#f2f0dc', crit ? 19 : 13)
    if (Math.random() < 0.18) this.spawnParticleAt(e.x, e.y, '#e7edcf', 3, 0.25, 'dot')
    if (e.hp <= 0) this.killEnemy(e)
  }

  private killEnemy(e: Enemy, reward = true) {
    if (!e.active) return
    e.active = false
    if (reward) {
      this.run.kills++
      this.gainXp(e.xp)
      const drops = e.kind === 'boss' ? 20 : e.kind === 'miniboss' ? 12 : e.elite ? 5 : e.kind === 'fat' ? 3 : 1
      for (let i = 0; i < drops; i++) this.dropFeather(e.x, e.y, Math.ceil(e.reward / drops))
      if (this.player.stats.lifeOnKill > 0) this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + this.player.stats.lifeOnKill)
      if (Math.random() < 0.35) this.audio.tone('death')
    }
    for (let i = 0; i < Math.min(14, 4 + e.r / 3); i++) this.spawnParticleAt(e.x, e.y, ENEMIES[e.kind].color, 3 + Math.random() * 4, 0.45, 'dot')
    if (e.kind === 'boss' || e.kind === 'miniboss') {
      this.addRing(e.x, e.y, 160, '#ffd85c')
      this.addDecal(e.x, e.y, 120, '#1c150c')
      this.bossHp = 0
      if (this.mode === 'campaign') {
        if (e.kind === 'boss') this.finishRun(true)
        else this.finishWave()
      }
    }
  }

  damagePlayer(amount: number) {
    if (this.player.invulnerable > 0 || this.ended) return
    if (Math.random() < this.player.stats.dodge) { this.addText(this.player.x, this.player.y - 35, 'МИМО', '#a9e6c2', 15); return }
    const actual = Math.max(1, amount - this.player.stats.armor)
    this.player.hp -= actual; this.run.taken += actual; this.player.invulnerable = 0.55
    if (this.player.stats.rage) this.player.rageTimer = 4
    this.shake = this.settings.screenShake ? 9 : 0; this.audio.tone('hurt')
    this.addText(this.player.x, this.player.y - 35, `−${Math.round(actual)}`, '#ff806e', 18)
    if (this.player.hp <= 0) {
      if (this.player.ninthLives > 0) {
        this.player.ninthLives--; this.player.hp = 35; this.player.invulnerable = 2
        this.addText(this.player.x, this.player.y - 55, 'ДЕВЯТАЯ ЖИЗНЬ', '#ffe15b', 20)
      } else this.finishRun(false)
    }
  }

  private gainXp(amount: number) {
    this.player.xp += amount * this.player.stats.xpGain
    while (this.player.xp >= this.player.xpNext) {
      this.player.xp -= this.player.xpNext
      this.player.level++
      this.player.xpNext = Math.round(24 * Math.pow(this.player.level, 1.34))
      this.pendingLevels++
      this.addText(this.player.x, this.player.y - 55, `УРОВЕНЬ ${this.player.level}`, '#ffe16b', 20)
    }
    if (this.pendingLevels > 0 && !this.levelUpActive) this.openLevelUp()
  }

  private openLevelUp() {
    this.levelUpActive = true
    this.paused = true
    this.levelUpOffers = rollUpgrades(this.player.level, 3, this.takenUpgrades)
    this.audio.tone('wave')
    this.onLevelUp(this.levelUpOffers.map(offer => ({ ...offer })))
    this.emitSnapshot()
  }

  chooseLevelUp(key: string): UpgradeOffer[] | null {
    if (!this.levelUpActive) return null
    const offer = this.levelUpOffers.find(item => item.key === key)
    const upgrade = UPGRADES.find(item => item.id === offer?.id)
    if (!offer || !upgrade) return this.levelUpOffers
    upgrade.apply(this.player)
    this.takenUpgrades[upgrade.id] = (this.takenUpgrades[upgrade.id] ?? 0) + 1
    this.pendingLevels = Math.max(0, this.pendingLevels - 1)
    this.audio.tone('buy')
    if (this.pendingLevels > 0) {
      this.levelUpOffers = rollUpgrades(this.player.level - this.pendingLevels + 1, 3, this.takenUpgrades)
      return this.levelUpOffers.map(item => ({ ...item }))
    }
    this.levelUpOffers = []
    this.levelUpActive = false
    this.paused = false
    this.emitSnapshot()
    return null
  }

  get takenUpgradeIds(): Record<string, number> { return { ...this.takenUpgrades } }

  // Campaign relic draft: one free pick of three after waves 5, 10 and 15.
  takenRelics: string[] = []
  relicDue() { return this.mode === 'campaign' && !this.ended && this.wave > 0 && this.wave % 5 === 0 && this.wave < 20 }
  rollRelics(): RelicOffer[] { return rollRelics(this.takenRelics, 3, this.wave) }
  applyRelic(id: string) {
    const relic = RELIC_MAP[id]
    if (!relic || this.takenRelics.includes(id)) return false
    relic.apply(this.player)
    this.player.hp = Math.min(this.player.hp, this.player.stats.maxHp)
    this.takenRelics.push(id)
    this.addText(this.player.x, this.player.y - 90, relic.name.toUpperCase(), '#f5dc72', 22)
    this.audio.tone('buy'); this.emitSnapshot()
    return true
  }

  private dropFeather(x: number, y: number, value: number) {
    const f = this.feathers.find(item => !item.active)
    if (!f) { this.feathersCount += value; this.run.feathers += value; return }
    const a = Math.random() * Math.PI * 2
    f.active = true; f.x = x; f.y = y; f.vx = Math.cos(a) * 55; f.vy = Math.sin(a) * 55
    f.value = value; f.life = 35; f.phase = Math.random() * 6
  }

  private updateFeathers(dt: number) {
    const radius = this.player.stats.pickup * WEATHERS[this.weather].pickupMul
    for (const f of this.feathers) {
      if (!f.active) continue
      f.life -= dt; f.phase += dt * 4
      f.vx *= 0.91; f.vy *= 0.91
      const dx = this.player.x - f.x, dy = this.player.y - f.y, dist = Math.hypot(dx, dy) || 1
      if (dist < radius) { const force = 260 + (radius - dist) * 5; f.vx += dx / dist * force * dt; f.vy += dy / dist * force * dt }
      f.x += f.vx * dt; f.y += f.vy * dt
      if (dist < this.player.r + 12) {
        f.active = false; this.feathersCount += f.value; this.run.feathers += f.value
        if (Math.random() < 0.12) this.spawnParticleAt(f.x, f.y, '#f5dc72', 2, 0.3, 'spark')
        if (Math.random() < 0.3) this.audio.tone('pickup')
      } else if (f.life <= 0) f.active = false
    }
  }

  spawnParticleAt(x: number, y: number, color: string, size: number, life: number, kind: Particle['kind'] = 'dot') {
    const p = this.particles.find(item => !item.active)
    if (!p) return
    if (kind === 'ring') { this.addRing(x, y, size * 6, color); return }
    const a = Math.random() * Math.PI * 2, speed = 25 + Math.random() * 90
    p.active = true; p.x = x; p.y = y; p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.text = undefined
    p.kind = kind; p.angle = a
  }
  addRing(x: number, y: number, radius: number, color: string) {
    const p = this.particles.find(item => !item.active)
    if (!p) return
    p.active = true; p.x = x; p.y = y; p.vx = 0; p.vy = 0
    p.life = 0.38; p.maxLife = 0.38; p.size = radius; p.color = color; p.text = undefined
    p.kind = 'ring'; p.angle = 0
  }
  addDecal(x: number, y: number, radius: number, color: string) {
    const d = this.decals.find(item => !item.active)
    if (!d) return
    d.active = true; d.x = x; d.y = y; d.r = radius; d.life = 8; d.maxLife = 8; d.color = color
  }
  addText(x: number, y: number, text: string, color: string, size: number) {
    const p = this.particles.find(item => !item.active)
    if (!p) return
    p.active = true; p.x = x; p.y = y; p.vx = 0; p.vy = -32; p.life = 0.7; p.maxLife = 0.7; p.size = size; p.color = color; p.text = text
    p.kind = 'dot'; p.angle = 0
  }
  explosion(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) this.spawnParticleAt(x, y, color, 4 + Math.random() * 7, 0.35 + Math.random() * 0.25, 'dot')
    this.shake = this.settings.screenShake ? 7 : 0
  }
  private updateParticles(dt: number) {
    for (const p of this.particles) if (p.active) {
      p.life -= dt; if (p.life <= 0) { p.active = false; continue }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96
    }
  }

  findNearest(x: number, y: number, range: number, exclude = -1): Enemy | undefined {
    let best: Enemy | undefined, bestD = range * range
    this.grid.forNearby(x, y, range, e => {
      if (!e.active || e.id === exclude) return
      const d = (e.x - x) ** 2 + (e.y - y) ** 2
      if (d < bestD) { bestD = d; best = e }
    })
    return best
  }

  private finishWave() {
    if (this.ended) return
    for (const f of this.feathers) if (f.active) { this.feathersCount += f.value; this.run.feathers += f.value; f.active = false }
    for (const e of this.enemies) e.active = false
    for (const p of this.projectiles) p.active = false
    this.paused = true
    this.generateOffers()
    this.onWaveEnd()
  }

  continueToNextWave() {
    this.wave++; this.run.wave = this.wave; this.timeLeft = waveDuration(this.wave)
    this.spawnCd = 0.25; this.paused = false; this.rerollCount = 0
    if (this.mode === 'campaign') this.rotateArena()
    this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + this.player.stats.maxHp * 0.08)
    this.audio.tone('wave'); this.emitSnapshot()
  }

  // Campaign arenas change every wave so all themes and weather get played.
  private rotateArena() {
    const choices = ARENA_ORDER.filter(id => id !== this.arenaId)
    this.arenaId = choices[Math.floor(Math.random() * choices.length)]
    this.arenaSeed = Math.floor(Math.random() * 2 ** 31)
    const arena = generateArena(this.arenaId, this.arenaSeed)
    this.obstacles = arena.obstacles
    this.arenaDecor = arena.decor
    this.decorForRender = arena.decor
    this.weatherArena = weatherForArena(this.arenaId)
    this.weather = 'clear'
    this.weatherTimeLeft = this.weatherArena ? 12 + Math.random() * 8 : 0
    this.resolveObstacles(this.player, true)
    this.addText(this.player.x, this.player.y - 140, `АРЕНА: ${ARENAS[this.arenaId].name.toUpperCase()}`, '#e8dcc3', 22)
  }

  private finishRun(victory: boolean) {
    if (this.ended) return
    this.ended = true; this.paused = true; this.run.victory = victory
    this.run.wave = this.mode === 'endless' ? Math.floor(endlessPseudoWave(this.run.elapsed)) : this.wave
    this.onRunEnd({ ...this.run })
  }

  private generateOffers() {
    const weaponIds = Object.keys(WEAPONS) as WeaponId[]
    const itemIds = Object.keys(ITEMS) as ItemId[]
    const trainings = Object.values(TRAINING_MAP)
    const rarities = ['common', 'good', 'rare', 'epic'] as const
    this.offers = Array.from({ length: 4 }, (_, i) => {
      const roll = Math.random()
      const rarityIndex = Math.min(3, Math.floor(Math.random() * (1 + this.wave / 7)))
      const priceScale = (1 + this.wave * 0.13) * (1 + rarityIndex * 0.3)
      if (roll < 0.46) {
        const id = weaponIds[Math.floor(Math.random() * weaponIds.length)]
        const owned = this.weapons.find(w => w.id === id)
        return { key: `${this.wave}-${this.rerollCount}-${i}`, type: 'weapon', id, name: WEAPONS[id].name, description: owned ? `Улучшение до уровня ${Math.min(4, owned.level + 1)}. ${WEAPONS[id].description}` : WEAPONS[id].description, price: Math.round(WEAPONS[id].price * priceScale), rarity: rarities[rarityIndex], level: owned?.level ?? 1, sold: false }
      }
      if (roll < 0.82) {
        const id = itemIds[Math.floor(Math.random() * itemIds.length)]
        return { key: `${this.wave}-${this.rerollCount}-${i}`, type: 'item', id, name: ITEMS[id].name, description: ITEMS[id].description, price: Math.round(ITEMS[id].price * priceScale), rarity: rarities[rarityIndex], sold: false }
      }
      const training = trainings[Math.floor(Math.random() * trainings.length)]
      return { key: `${this.wave}-${this.rerollCount}-${i}`, type: 'stat', id: training.id, name: training.name, description: training.description, price: Math.round(training.price * priceScale), rarity: rarities[rarityIndex], sold: false }
    })
    if (this.wave === 1 && this.rerollCount === 0) {
      this.offers[0] = { key: `${this.wave}-0-starter`, type: 'stat', id: 'trainDamage', name: 'Тренировка злости', description: '+25% к урону. Доступно даже после очень неровной первой волны.', price: 12, rarity: 'common', sold: false }
    }
  }

  buy(key: string) {
    const offer = this.offers.find(o => o.key === key)
    if (!offer || offer.sold || this.feathersCount < offer.price) return false
    this.feathersCount -= offer.price; offer.sold = true
    if (offer.type === 'weapon') {
      const id = offer.id as WeaponId, owned = this.weapons.find(w => w.id === id)
      if (owned) owned.level = Math.min(4, owned.level + 1)
      else if (this.weapons.length < 6) this.weapons.push({ id, level: 1, cooldown: 0.2, angle: 0, damageDone: 0, flash: 0 })
      else {
        const weakest = this.weapons.reduce((a, b) => a.damageDone <= b.damageDone ? a : b)
        weakest.id = id; weakest.level = 1; weakest.cooldown = 0; weakest.damageDone = 0; weakest.flash = 0
        this.addText(this.player.x, this.player.y - 70, 'СЛАБОЕ ОРУЖИЕ ЗАМЕНЕНО', '#ff9a80', 16)
      }
    } else if (offer.type === 'item') {
      const id = offer.id as ItemId
      if (id === 'ninthLife') this.player.ninthLives++
      else { ITEMS[id].apply(this.player.stats); if (id === 'fish') this.player.hp += 20; if (id === 'pillow') this.player.hp += 40 }
    } else {
      const training = TRAINING_MAP[offer.id]
      if (training) {
        training.apply(this.player.stats)
        if (offer.id === 'trainHp') this.player.hp = Math.min(this.player.stats.maxHp, this.player.hp + 30)
      }
    }
    this.audio.tone('buy'); this.emitSnapshot(); return true
  }

  reroll() {
    const cost = this.rerollCost()
    if (this.feathersCount < cost) return false
    this.feathersCount -= cost; this.rerollCount++; this.generateOffers(); this.audio.tone('buy'); return true
  }
  rerollCost() { return 8 + this.wave * 2 + this.rerollCount * 5 }
  togglePause() { if (!this.ended) this.paused = !this.paused; this.emitSnapshot() }
  updateSettings(settings: Settings) { this.settings = settings; this.audio.update(settings) }

  private emitSnapshot() {
    this.onSnapshot({
      hp: this.player.hp, maxHp: this.player.stats.maxHp, level: this.player.level, xp: this.player.xp, xpNext: this.player.xpNext,
      wave: this.wave, time: this.mode === 'endless' ? this.run.elapsed : this.timeLeft,
      feathers: this.feathersCount, kills: this.run.kills, enemies: this.enemies.filter(e => e.active).length,
      weapons: this.weapons.map(w => ({ ...w })), bossHp: this.bossHp, bossMaxHp: this.bossMaxHp, bossName: this.bossName, dashCd: this.player.dashCd,
      paused: this.paused, fps: this.fps, mode: this.mode, weather: this.weather,
    })
  }

  destroy() {
    this.destroyRequested = true; cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.resize)
    window.visualViewport?.removeEventListener('resize', this.resize)
    this.resizeObserver?.disconnect()
    this.input.destroy(); this.renderer.destroy()
  }
}
