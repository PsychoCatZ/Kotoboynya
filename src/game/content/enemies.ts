import type { EnemyKind } from '../types'

export interface EnemyDef {
  hp: number; speed: number; damage: number; radius: number
  reward: number; xp: number; armor: number; color: string
  name: string; description: string
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  normal: { hp: 24, speed: 82, damage: 8, radius: 19, reward: 2, xp: 3, armor: 0, color: '#e9efcf', name: 'Обычная утка', description: 'Просто прёт. У неё нет плана.' },
  fast: { hp: 15, speed: 148, damage: 6, radius: 14, reward: 2, xp: 3, armor: 0, color: '#e8d957', name: 'Быстрая утка', description: 'Маленькая. Злая. Очень торопится.' },
  fat: { hp: 100, speed: 47, damage: 15, radius: 29, reward: 6, xp: 8, armor: 1, color: '#a7b968', name: 'Жирная утка', description: 'Массовая проблема в прямом смысле.' },
  helmet: { hp: 62, speed: 67, damage: 11, radius: 21, reward: 5, xp: 6, armor: 5, color: '#d7dfc6', name: 'Утка в каске', description: 'Начала понимать ситуацию.' },
  shooter: { hp: 42, speed: 70, damage: 9, radius: 20, reward: 5, xp: 7, armor: 0, color: '#b9a5d9', name: 'Утка-стрелок', description: 'Держит дистанцию и злобу.' },
  bomber: { hp: 35, speed: 105, damage: 24, radius: 20, reward: 5, xp: 7, armor: 0, color: '#e5a34f', name: 'Утка-камикадзе', description: 'Красная лампочка — это не украшение.' },
  elite: { hp: 240, speed: 88, damage: 18, radius: 27, reward: 18, xp: 20, armor: 3, color: '#f3c84b', name: 'Элитная утка', description: 'Кря золотого запаса.' },
  boss: { hp: 4200, speed: 62, damage: 24, radius: 72, reward: 250, xp: 100, armor: 4, color: '#dd684c', name: 'МЕГАУТКА', description: 'Дипломатия окончательно провалилась.' },
  miniboss: { hp: 6000, speed: 66, damage: 20, radius: 46, reward: 150, xp: 80, armor: 8, color: '#e8a04c', name: 'Мини-босс', description: 'Маленькая Мегаутка с большим характером.' },
}

export function pickEnemy(wave: number, random: number): EnemyKind {
  const pool: EnemyKind[] = ['normal', 'normal', 'normal']
  if (wave >= 2) pool.push('fast', 'fast')
  if (wave >= 4) pool.push('fat')
  if (wave >= 6) pool.push('helmet')
  if (wave >= 8) pool.push('shooter', 'shooter')
  if (wave >= 10) pool.push('bomber')
  if (wave >= 12) pool.push('fast', 'fat', 'helmet', 'shooter')
  return pool[Math.floor(random * pool.length)]
}

// Waves are now 3-4x longer than before: enough time for several level-ups
// per wave and for build experimentation mid-combat.
// Boss waves (5, 10, 15 mini-bosses and 20 the final boss) end when the boss falls.
export function isBossWave(wave: number) {
  return wave === 20 || (wave % 5 === 0 && wave < 20)
}

// Which boss variant appears on each boss wave of the campaign.
export const BOSS_WAVE_VARIANTS: Record<number, number> = { 5: 1, 10: 2, 15: 3, 20: 0 }

export interface BossVariantDef {
  name: string
  /** HP multiplier on top of the base enemy stats and wave scaling. */
  hpMul: number
  /** Extra armor on top of base stats. */
  armorBonus: number
  /** Attacks this boss uses (see updateBoss states). */
  attacks: number[]
}

export const BOSS_VARIANTS: Record<number, BossVariantDef> = {
  0: { name: 'МЕГАУТКА', hpMul: 4, armorBonus: 4, attacks: [1, 2, 3, 4] },
  1: { name: 'БРОНЕКРЯК', hpMul: 1.2, armorBonus: 10, attacks: [1, 2] },
  2: { name: 'СНАЙПЕР', hpMul: 1.1, armorBonus: 4, attacks: [4, 2] },
  3: { name: 'БОМБАРДИР', hpMul: 1.3, armorBonus: 6, attacks: [3, 2] },
}

export function waveDuration(wave: number) {
  if (isBossWave(wave)) return 9999 // boss wave: ends when the boss falls
  return Math.min(100, 56 + wave * 2.2)
}

// Slower cadence than the old short waves — roughly 1.6x enemies per wave in total,
// weighted towards the late game where the level-up system has already matured.
export function spawnInterval(wave: number) {
  return Math.max(0.3, 1.35 - wave * 0.05)
}

export function enemyCap(wave: number) {
  return Math.min(170, 40 + wave * 6)
}

export function eliteChance(wave: number) {
  return wave >= 4 ? Math.min(0.13, (wave - 3) * 0.008) : 0
}

// Endless mode: difficulty expressed as a continuously growing pseudo-wave.
// `rate` = seconds of survival per pseudo-wave unit (per difficulty).
export function endlessPseudoWave(elapsed: number, rate = 40) {
  return 1 + elapsed / rate
}

export function endlessSpawnInterval(pseudoWave: number) {
  return Math.max(0.2, 1.15 - pseudoWave * 0.035)
}

export function endlessCap(pseudoWave: number) {
  return Math.min(210, 36 + pseudoWave * 7)
}

export const ENDLESS_BOSS_PSEUDO_WAVE = 9
export const ENDLESS_BOSS_REPEAT = 8

export function isEndlessBossDue(pseudoWave: number, bossesSpawned: number) {
  const threshold = ENDLESS_BOSS_PSEUDO_WAVE + bossesSpawned * ENDLESS_BOSS_REPEAT
  return pseudoWave >= threshold
}
