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

// Campaign difficulties. Differences are in duck count, duck armor and how
// lethal ducks are to the cat — never in shop prices.
export type CampaignDifficulty = 'normal' | 'hard' | 'hardcore'

export interface CampaignDifficultyDef {
  id: CampaignDifficulty
  name: string
  tagline: string
  /** Multiplier on the spawn interval (lower = more ducks). */
  spawnMul: number
  /** Flat bonus to the enemy field cap. */
  capBonus: number
  /** Flat armor bonus for every duck. */
  armorBonus: number
  /** Multiplier on damage dealt to the cat. */
  damageMul: number
}

export const CAMPAIGN_DIFFICULTIES: Record<CampaignDifficulty, CampaignDifficultyDef> = {
  normal: { id: 'normal', name: 'Обычный', tagline: 'Классическая Котобойня.', spawnMul: 1, capBonus: 0, armorBonus: 0, damageMul: 1 },
  hard: { id: 'hard', name: 'Сложный', tagline: 'Больше уток, больше брони, больнее удары.', spawnMul: 0.85, capBonus: 25, armorBonus: 2, damageMul: 1.15 },
  hardcore: { id: 'hardcore', name: 'Хардкор', tagline: 'Утиный ад. Кот — расходный материал.', spawnMul: 0.7, capBonus: 50, armorBonus: 4, damageMul: 1.3 },
}

export const CAMPAIGN_DIFFICULTY_ORDER: CampaignDifficulty[] = ['normal', 'hard', 'hardcore']
