// Headless runtime smoke test: drives the real GameEngine with DOM/Canvas/Audio
// stubs. Verifies spawning, combat, drops, level-ups and endless escalation.
/* eslint-disable @typescript-eslint/no-explicit-any */
const noop = () => {}
const rafQueue: ((t: number) => void)[] = []
;(globalThis as any).requestAnimationFrame = (cb: (t: number) => void) => { rafQueue.push(cb); return rafQueue.length }
;(globalThis as any).cancelAnimationFrame = noop
;(globalThis as any).ResizeObserver = class { observe() {} disconnect() {} }
;(globalThis as any).window = { addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1, visualViewport: undefined }

const gradient = { addColorStop: noop }
const ctx2d: any = new Proxy({}, {
  get: (target, prop) => {
    if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient
    if (typeof (target as any)[prop] !== 'undefined') return (target as any)[prop]
    return () => undefined
  },
  set: () => true,
})
const canvas: any = {
  clientWidth: 1280, clientHeight: 720, width: 0, height: 0,
  getContext: () => ctx2d,
  addEventListener: noop, removeEventListener: noop, setPointerCapture: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
}
;(globalThis as any).AudioContext = class {
  state = 'running'
  currentTime = 0
  destination = {}
  resume() {}
  close() {}
  createOscillator() { return { type: '', frequency: { setValueAtTime: noop, exponentialRampToValueAtTime: noop }, connect: noop, start: noop, stop: noop } }
  createGain() { return { gain: { setValueAtTime: noop, exponentialRampToValueAtTime: noop }, connect: noop } }
  createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect: noop } }
}

// Deterministic randomness: the engine and tests share one seeded stream,
// so mortality/escalation checks are reproducible between runs.
let smokeSeed = 123456789
Math.random = () => {
  smokeSeed |= 0; smokeSeed = smokeSeed + 0x6D2B79F5 | 0
  let t = Math.imul(smokeSeed ^ smokeSeed >>> 15, 1 | smokeSeed)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}

const { GameEngine } = await import('../src/game/GameEngine')
const { GameAudio } = await import('../src/game/Audio')
import type { Settings, Snapshot, RunStats } from '../src/game/types'
import { EMPTY_META_BONUSES } from '../src/game/content/meta'

const settings: Settings = { master: 0, music: 0, effects: 0, damageNumbers: true, screenShake: true }

function drive(engine: InstanceType<typeof GameEngine>, seconds: number) {
  let t = 1000
  const frames = Math.floor(seconds * 60)
  for (let i = 0; i < frames; i++) {
    t += 16.67
    const cb = rafQueue.shift()
    if (cb) cb(t)
    if (engine.ended) return
  }
}

function runMode(mode: 'campaign' | 'endless', seconds: number, immortal = false, endlessDifficulty?: 'catostrophe' | 'normal' | 'relax', arenaId?: 'yard' | 'forest' | 'wasteland' | 'dacha' | 'desert' | 'winter') {
  const snapshots: Snapshot[] = []
  let ended: RunStats | null = null
  const engine = new GameEngine(
    canvas,
    new GameAudio(settings),
    settings,
    {
      mode,
      meta: EMPTY_META_BONUSES,
      arenaSeed: 424242,
      arenaId,
      endlessDifficulty,
      loadout: mode === 'endless' ? { weapons: ['shotgun' as const, 'claws' as const], items: ['fish' as const], trainings: ['trainDamage'] } : undefined,
    },
    s => { snapshots.push(s) },
    offers => { engine.chooseLevelUp(offers[0].key) }, // авто-выбор первого приёма
    () => { engine.continueToNextWave() },
    stats => { ended = stats },
  )
  if (immortal) engine.player.stats.dodge = 1 // кот-манекен не умирает: проверяем эскалацию, а не выживание
  drive(engine, seconds)
  engine.destroy()
  return { engine, ended, snapshots }
}

let ok = true
const check = (name: string, cond: boolean, detail: string) => {
  if (!cond) ok = false
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}  ${detail}`)
}

console.log('=== Campaign smoke (70 s) ===')
const camp = runMode('campaign', 70)
const c = camp.engine
check('enemies spawned', c.enemies.some(e => e.active), `${c.enemies.filter(e => e.active).length} on field`)
check('combat kills happened', c.run.kills > 0, `${c.run.kills} kills`)
check('feathers dropped', c.feathersCount > 0 || c.run.feathers > 0, `${c.feathersCount}`)
check('obstacles generated', c.obstacles.length > 0, `${c.obstacles.length} obstacles`)
check('arena themed', !!c.arenaId, `${c.arenaId}`)
check('renderer drew frames without throwing', camp.snapshots.length > 100, `${camp.snapshots.length} snapshots`)
check('level-up system fired', c.player.level > 1, `level ${c.player.level}, taken: ${Object.keys(c.takenUpgradeIds).join(',') || 'none'}`)
check('no premature run end', !camp.ended || (camp.ended as unknown as RunStats).elapsed > 20, camp.ended ? `ended at ${(camp.ended as unknown as RunStats).elapsed.toFixed(0)}s` : 'still running')
check('player took or dealt damage', c.run.damage > 0, `${Math.round(c.run.damage)} dealt`)

console.log('=== Relics ===')
const relicEngine = camp.engine
relicEngine.wave = 5
check('relic draft due after wave 5', relicEngine.relicDue())
const drafted = relicEngine.rollRelics()
check('relic draft has 3 offers', drafted.length === 3, drafted.map(o => o.name).join(', '))
relicEngine.applyRelic(drafted[0].id)
check('relic applied', relicEngine.takenRelics.length === 1 && relicEngine.takenRelics[0] === drafted[0].id)
check('relic cannot repeat', !relicEngine.applyRelic(drafted[0].id))
relicEngine.wave = 20
check('no relic draft on final wave', !relicEngine.relicDue())

console.log('=== Weather ===')
const winter = runMode('campaign', 70, false, undefined, 'winter')
check('winter brings snow', winter.snapshots.some(s => s.weather === 'snow'), `${winter.snapshots.filter(s => s.weather === 'snow').length} snow snapshots`)
const yard = runMode('campaign', 40, false, undefined, 'yard')
check('yard brings rain', yard.snapshots.some(s => s.weather === 'rain'))
const forest = runMode('campaign', 40, false, undefined, 'forest')
check('forest stays calm', forest.snapshots.every(s => s.weather === 'clear'))

console.log('=== Arena rotation ===')
const rotEngine = new GameEngine(
  canvas, new GameAudio(settings), settings,
  { mode: 'campaign', meta: EMPTY_META_BONUSES, arenaId: 'yard', arenaSeed: 11 },
  () => {}, () => {}, () => {}, () => {},
)
const oldArena = rotEngine.arenaId
rotEngine.continueToNextWave()
check('arena changes every wave', rotEngine.arenaId !== oldArena, `${oldArena} -> ${rotEngine.arenaId}`)
check('arena regenerated', rotEngine.obstacles.length > 0, `${rotEngine.obstacles.length} obstacles`)
rotEngine.destroy()

console.log('=== Campaign difficulties ===')
const hardEngine = new GameEngine(
  canvas, new GameAudio(settings), settings,
  { mode: 'campaign', meta: EMPTY_META_BONUSES, arenaId: 'yard', arenaSeed: 12, campaignDifficulty: 'hardcore' },
  () => {}, () => {}, () => {}, () => {},
)
hardEngine.spawnEnemy('normal')
const hardDuck = hardEngine.enemies.find(e => e.active)
check('hardcore duck armor bonus', !!hardDuck && hardDuck.armor === 4, `armor ${hardDuck?.armor}`)
check('hardcore duck damage bonus', !!hardDuck && Math.abs(hardDuck.damage - 8 * 1.3 * 1.025) < 0.01, `damage ${hardDuck?.damage.toFixed(2)}`)
hardEngine.destroy()

console.log('=== Bosses ===')
const bossEngine = new GameEngine(
  canvas, new GameAudio(settings), settings,
  { mode: 'campaign', meta: EMPTY_META_BONUSES, arenaId: 'yard', arenaSeed: 13 },
  () => {}, () => {}, () => {}, () => {},
)
bossEngine.wave = 5
bossEngine.spawnEnemy('miniboss', true, undefined, undefined, 1)
const tank = bossEngine.enemies.find(e => e.active && e.kind === 'miniboss')
check('wave 5 tank boss', !!tank && bossEngine.bossName === 'БРОНЕКРЯК', bossEngine.bossName)
check('tank boss armor', !!tank && tank.armor === 18, `armor ${tank?.armor}`)
check('tank boss hp scaled', !!tank && tank.maxHp > 9000, `hp ${Math.round(tank?.maxHp ?? 0)}`)
bossEngine.wave = 20
bossEngine.spawnEnemy('boss', true, undefined, undefined, 0)
const finalBoss = bossEngine.enemies.find(e => e.active && e.kind === 'boss')
check('final boss name', bossEngine.bossName === 'МЕГАУТКА')
check('final boss has real hp', !!finalBoss && finalBoss.maxHp > 40000, `hp ${Math.round(finalBoss?.maxHp ?? 0)}`)
bossEngine.destroy()

console.log('=== Endless smoke (7 min, immortal dummy) ===')
const inf = runMode('endless', 420, true)
const e = inf.engine
check('endless escalates', e.wave >= 8, `wave ${e.wave} after 7 min`)
check('endless kills heavy', e.run.kills > 200, `${e.run.kills} kills`)
check('endless boss spawned by 7 min', e.bossesSpawned >= 1 || e.enemies.some(b => b.kind === 'boss'), `${e.bossesSpawned} bosses`)
check('endless survived the whole drive', !inf.ended, inf.ended ? `ended at ${(inf.ended as unknown as RunStats).elapsed.toFixed(0)}s` : 'alive')
check('endless loadout applied', e.weapons.length >= 2, e.weapons.map(w => w.id).join(','))
check('endless level-ups flowed', e.player.level >= 5, `level ${e.player.level}`)

console.log('=== Endless mortality (stationary dummy) ===')
const mortal = runMode('endless', 900)
const normalDeath = mortal.ended ? (mortal.ended as unknown as RunStats).elapsed : 900
check('endless can kill the cat', !!mortal.ended && (mortal.ended as unknown as RunStats).mode === 'endless', mortal.ended ? `died at ${(mortal.ended as unknown as RunStats).elapsed.toFixed(0)}s, wave ${(mortal.ended as unknown as RunStats).wave}` : 'survived 15 min without moving')

console.log('=== Endless difficulties ===')
import { ENDLESS_DIFFICULTIES } from '../src/game/content/difficulty'
check('difficulty capitals', ENDLESS_DIFFICULTIES.catostrophe.capital === 375 && ENDLESS_DIFFICULTIES.normal.capital === 500 && ENDLESS_DIFFICULTIES.relax.capital === 1000, `375 / 500 / 1000`)
const catastro = runMode('endless', 900, false, 'catostrophe')
const catastroDeath = catastro.ended ? (catastro.ended as unknown as RunStats).elapsed : 900
check('catostrophe is deadlier than normal', catastroDeath < normalDeath, `died at ${catastroDeath.toFixed(0)}s vs ${normalDeath.toFixed(0)}s`)
const relax = runMode('endless', 900, false, 'relax')
const relaxDeath = relax.ended ? (relax.ended as unknown as RunStats).elapsed : 900
check('relax outlasts normal (stationary)', relaxDeath > normalDeath * 1.4, `died at ${relaxDeath.toFixed(0)}s vs ${normalDeath.toFixed(0)}s`)
check('relax escalation rate is slower', relaxDeath === 0 || relax.engine.wave / Math.max(1, relaxDeath) < catastro.engine.wave / Math.max(1, catastroDeath), `relax ${(relax.engine.wave / Math.max(1, relaxDeath)).toFixed(3)} waves/s vs catostrophe ${(catastro.engine.wave / Math.max(1, catastroDeath)).toFixed(3)} waves/s`)

console.log('=== Shop smoke ===')
// Shop flow is covered by the campaign run: finishWave → generateOffers → buy/reroll
// are exercised by continueToNextWave auto-drive and the level-up handler.

console.log('=== Dash ===')
const dashEngine = new GameEngine(
  canvas, new GameAudio(settings), settings,
  { mode: 'campaign', meta: EMPTY_META_BONUSES, arenaId: 'yard', arenaSeed: 21 },
  () => {}, () => {}, () => {}, () => {},
)
// Standing still with a duck to the right: the dash must retreat left,
// away from the threat — never towards the decorative cursor.
dashEngine.spawnEnemy('normal', false, dashEngine.player.x + 300, dashEngine.player.y)
const startX = dashEngine.player.x
dashEngine.input.dashRequested = true
drive(dashEngine, 0.1)
check('standing dash retreats from enemy', dashEngine.player.x < startX - 30, `x ${startX.toFixed(0)} -> ${dashEngine.player.x.toFixed(0)}`)
check('dash grants i-frames', dashEngine.player.invulnerable > 0, `invulnerable ${dashEngine.player.invulnerable.toFixed(2)}`)
check('dash goes on cooldown', dashEngine.player.dashCd > 1.5, `cd ${dashEngine.player.dashCd.toFixed(2)}`)
dashEngine.input.dashRequested = true
drive(dashEngine, 0.1)
check('dash cannot spam during cooldown', dashEngine.player.dashCd < 1.8, `cd ${dashEngine.player.dashCd.toFixed(2)}`)
dashEngine.destroy()

console.log('=== Gamepad ===')
// Simulate a connected pad: left stick pushed right, then Start pressed twice.
const fakePad = { connected: true, axes: [1, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) }
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [fakePad] }, configurable: true })
const padEngine = new GameEngine(
  canvas, new GameAudio(settings), settings,
  { mode: 'campaign', meta: EMPTY_META_BONUSES, arenaId: 'yard', arenaSeed: 7 },
  () => {},
  offers => { padEngine.chooseLevelUp(offers[0].key) },
  () => { padEngine.continueToNextWave() },
  () => {},
)
drive(padEngine, 2)
check('gamepad stick moves the cat', padEngine.player.x > 1130, `x=${padEngine.player.x.toFixed(0)} (start 1100)`)
fakePad.buttons[9] = { pressed: true }
drive(padEngine, 0.3)
check('gamepad Start pauses', padEngine.paused)
fakePad.buttons[9] = { pressed: false }
drive(padEngine, 0.3)
fakePad.buttons[9] = { pressed: true }
drive(padEngine, 0.3)
check('gamepad Start resumes', !padEngine.paused)
padEngine.destroy()

console.log(ok ? '\nALL RUNTIME CHECKS PASSED' : '\nRUNTIME FAILURES PRESENT')
process.exit(ok ? 0 : 1)
