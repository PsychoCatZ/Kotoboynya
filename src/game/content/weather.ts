import type { ArenaId } from './arenas'

export type WeatherType = 'clear' | 'snow' | 'sandstorm' | 'rain'

export interface WeatherDef {
  id: WeatherType
  name: string
  tagline: string
  /** Multiplier on enemy movement speed (bosses are weatherproof). */
  enemySpeedMul: number
  playerSpeedMul: number
  /** Multiplier on the feather pickup radius. */
  pickupMul: number
}

export const WEATHERS: Record<WeatherType, WeatherDef> = {
  clear: { id: 'clear', name: 'Ясно', tagline: 'Ничего не мешает.', enemySpeedMul: 1, playerSpeedMul: 1, pickupMul: 1 },
  snow: {
    id: 'snow', name: 'Метель',
    tagline: 'Утки замедлились в снегу, но перья хуже подбираются.',
    enemySpeedMul: 0.85, playerSpeedMul: 1, pickupMul: 0.7,
  },
  sandstorm: {
    id: 'sandstorm', name: 'Песчаная буря',
    tagline: 'Ветер гонит уток вперёд — и кота назад.',
    enemySpeedMul: 1.25, playerSpeedMul: 0.9, pickupMul: 1,
  },
  rain: {
    id: 'rain', name: 'Ливень',
    tagline: 'Дождь размягчает траву: утки вязнут, перья мокнут.',
    enemySpeedMul: 0.88, playerSpeedMul: 0.95, pickupMul: 0.85,
  },
}

// Winter, desert and the home yard have weather; other arenas stay calm.
export function weatherForArena(arenaId: ArenaId): WeatherType | null {
  if (arenaId === 'winter') return 'snow'
  if (arenaId === 'desert') return 'sandstorm'
  if (arenaId === 'yard') return 'rain'
  return null
}
