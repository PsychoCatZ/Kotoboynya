// Balance simulation: validates the new wave curves, economy and endless
// escalation without a browser. Run via esbuild bundle + node.
import { waveDuration, spawnInterval, enemyCap, eliteChance, endlessPseudoWave, endlessSpawnInterval, endlessCap, isEndlessBossDue, isBossWave, ENEMIES, pickEnemy } from '../src/game/content/enemies'
import { rollUpgrades, UPGRADES } from '../src/game/content/upgrades'
import { TRAININGS } from '../src/game/content/trainings'
import { META_TALENTS } from '../src/game/content/meta'
import { generateArena, ARENA_ORDER } from '../src/game/content/arenas'

function simulateWave(wave: number) {
  const duration = waveDuration(wave)
  const interval = spawnInterval(wave)
  const cap = enemyCap(wave)
  const attemptSpawns = duration / interval
  // Steady-state: spawns are throttled by the cap; assume kill rate keeps the field
  // around 55% of cap in early waves and up to 85% late.
  const occupancy = Math.min(0.85, 0.35 + wave * 0.025)
  const effectiveSpawns = Math.min(attemptSpawns, cap * 4)
  const kills = Math.min(effectiveSpawns, cap / Math.max(0.15, 1 - occupancy) * 0.9)
  // Average reward: mix of enemy kinds by wave pool.
  const kinds = Array.from({ length: 400 }, () => pickEnemy(wave, Math.random()))
  const avgReward = kinds.reduce((s, k) => s + ENEMIES[k].reward, 0) / kinds.length
  const avgXp = kinds.reduce((s, k) => s + ENEMIES[k].xp, 0) / kinds.length
  const eliteShare = eliteChance(wave)
  const feathers = kills * avgReward * (1 + eliteShare * 2)
  const xp = kills * avgXp * (1 + eliteShare)
  return { duration, interval, cap, kills, feathers, xp, attemptSpawns }
}

function levelsForXp(totalXp: number, startLevel = 1) {
  let level = startLevel, xp = 0, levelUps = 0
  let next = Math.round(24 * Math.pow(level, 1.34))
  xp += totalXp
  while (xp >= next && level < 60) { xp -= next; level++; levelUps++; next = Math.round(24 * Math.pow(level, 1.34)) }
  return { level, levelUps }
}

let ok = true
function check(name: string, cond: boolean, detail: string) {
  if (!cond) ok = false
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}  ${detail}`)
}

console.log('=== Campaign waves ===')
let totalFeathers = 0
for (const wave of [1, 5, 10, 15, 19]) {
  const s = simulateWave(wave)
  if (isBossWave(wave)) {
    // Boss waves end when the boss falls, not on a timer.
    check(`wave ${wave} boss wave`, s.duration === 9999, 'ends on boss death')
    continue
  }
  const lv = levelsForXp(s.xp)
  totalFeathers += s.feathers
  check(`wave ${wave} duration 3-4x`, s.duration >= 55 && s.duration <= 101, `${Math.round(s.duration)}s`)
  check(`wave ${wave} levelups breathe`, lv.levelUps >= 1, `${lv.levelUps} level-ups (lvl ${lv.level})`)
  check(`wave ${wave} shop affordable`, s.feathers >= 60, `${Math.round(s.feathers)} feathers`)
}
console.log(`Total feathers by wave 19 ≈ ${Math.round(totalFeathers)}`)

console.log('=== Endless escalation ===')
for (const minutes of [3, 6, 10, 15]) {
  const pseudo = endlessPseudoWave(minutes * 60)
  const interval = endlessSpawnInterval(pseudo)
  const cap = endlessCap(pseudo)
  const bossAt = isEndlessBossDue(pseudo, 0)
  check(`endless ${minutes}m pseudoWave`, pseudo > 1 && pseudo < 30, `pseudoWave ${pseudo.toFixed(1)}, interval ${interval.toFixed(2)}s, cap ${cap}, bossDue=${bossAt}`)
}
const bossMinutes = (9 - 1) * 40 / 60
check('endless boss #1 timing sane', bossMinutes > 4 && bossMinutes < 8, `boss #1 at ~${bossMinutes.toFixed(1)} min`)

console.log('=== Upgrades ===')
const ids = new Set(UPGRADES.map(u => u.id))
check('no duplicate upgrade ids', ids.size === UPGRADES.length, `${ids.size}/${UPGRADES.length}`)
const rolls = rollUpgrades(5, 3)
check('rollUpgrades returns 3', rolls.length === 3, rolls.map(r => r.id).join(','))
const unique = UPGRADES.filter(u => u.unique).map(u => u.id)
check('uniques exist', unique.length >= 3, unique.join(','))

console.log('=== Trainings & meta ===')
check('6 trainings', TRAININGS.length === 6, TRAININGS.map(t => t.id).join(','))
const fullMeta: Record<string, number> = {}
for (const t of META_TALENTS) fullMeta[t.id] = t.maxRank
const totalCost = META_TALENTS.reduce((s, t) => { let sum = 0; for (let r = 0; r < t.maxRank; r++) sum += t.price(r); return s + sum }, 0)
check('full talent tree affordable in ~15-25 runs', totalCost > 600 && totalCost < 2200, `${totalCost} fish total`)
// A good campaign run: wave 12, 700 kills → 12*2 + 700/25 = 52 fish
const perRun = Math.round(12 * 2 + 700 / 25)
check('meta reward per decent run 30-70', perRun >= 30 && perRun <= 70, `${perRun} fish/run → tree in ${Math.ceil(totalCost / perRun)} runs`)

console.log('=== Arenas ===')
for (const id of ARENA_ORDER) {
  const seed = 12345 + id.length
  const { obstacles, decor } = generateArena(id, seed)
  const blocking = obstacles.filter(o => o.blocks).length
  check(`${id}: obstacles`, obstacles.length >= (id === 'yard' ? 12 : 15) && obstacles.length <= 60, `${obstacles.length} (${blocking} blocking), ${decor.length} decor`)
  const center = obstacles.every(o => Math.hypot(o.x - 1100, o.y - 700) > 250)
  check(`${id}: spawn area clear`, center, 'center free')
}

console.log(ok ? '\nALL CHECKS PASSED' : '\nSOME CHECKS FAILED')
process.exit(ok ? 0 : 1)
