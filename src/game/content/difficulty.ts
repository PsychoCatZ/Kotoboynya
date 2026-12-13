// Уткарубка difficulties: starting capital plus an escalation profile.
// Capital is the headline difference; the escalation knobs keep «Релакс»
// genuinely laid-back and «Котострофа» genuinely mean.
export type EndlessDifficulty = 'catostrophe' | 'normal' | 'relax'

export interface EndlessDifficultyDef {
  id: EndlessDifficulty
  name: string
  tagline: string
  capital: number
  /** Seconds of survival per pseudo-wave unit (higher = slower escalation). */
  pseudoWaveRate: number
  /** Multiplier on the spawn interval (higher = fewer ducks per second). */
  spawnMul: number
  hpMul: number
  damageMul: number
  capMul: number
  /** Multiplier on fish earned between runs. */
  fishMul: number
  /** Collected feathers per one bonus fish at the end of a run. */
  feathersPerFish: number
}

export const ENDLESS_DIFFICULTIES: Record<EndlessDifficulty, EndlessDifficultyDef> = {
  catostrophe: {
    id: 'catostrophe',
    name: 'Котострофа',
    tagline: '375 перьев. Утки уже ждут. С нетерпением.',
    capital: 375,
    pseudoWaveRate: 34,
    spawnMul: 0.92,
    hpMul: 1.12,
    damageMul: 1.1,
    capMul: 1.1,
    fishMul: 1.3,
    feathersPerFish: 30,
  },
  normal: {
    id: 'normal',
    name: 'Мясорубка',
    tagline: '500 перьев. Классическая Уткарубка.',
    capital: 500,
    pseudoWaveRate: 40,
    spawnMul: 1,
    hpMul: 1,
    damageMul: 1,
    capMul: 1,
    fishMul: 1,
    feathersPerFish: 35,
  },
  relax: {
    id: 'relax',
    name: 'Релакс',
    tagline: '1000 перьев. Первые минут десять можно просто стоять и быть котом.',
    capital: 1000,
    pseudoWaveRate: 58,
    spawnMul: 1.45,
    hpMul: 0.78,
    damageMul: 0.7,
    capMul: 0.85,
    fishMul: 0.75,
    feathersPerFish: 45,
  },
}

export const ENDLESS_DIFFICULTY_ORDER: EndlessDifficulty[] = ['relax', 'normal', 'catostrophe']
