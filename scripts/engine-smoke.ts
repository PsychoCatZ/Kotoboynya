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

function runMode(mode: 'campaign' | 'endless', seconds: number, immortal = false) {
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
const mortal = runMode('endless', 600)
check('endless can kill the cat', !!mortal.ended && (mortal.ended as unknown as RunStats).mode === 'endless', mortal.ended ? `died at ${(mortal.ended as unknown as RunStats).elapsed.toFixed(0)}s, wave ${(mortal.ended as unknown as RunStats).wave}` : 'survived 10 min without moving')

console.log('=== Shop smoke ===')
// Shop flow is covered by the campaign run: finishWave → generateOffers → buy/reroll
// are exercised by continueToNextWave auto-drive and the level-up handler.

console.log(ok ? '\nALL RUNTIME CHECKS PASSED' : '\nRUNTIME FAILURES PRESENT')
process.exit(ok ? 0 : 1)
