export interface MetaBonuses {
  maxHp: number
  damage: number
  attackSpeed: number
  speed: number
  armor: number
  pickup: number
  dodge: number
  capitalFeathers: number
}

export interface TalentDef {
  id: string
  name: string
  description: (rank: number) => string
  maxRank: number
  price: (rank: number) => number
  apply: (bonuses: MetaBonuses, rank: number) => void
}

const flat = (per: number) => (bonuses: MetaBonuses, rank: number) => { bonuses.maxHp += per * rank }
const mult = (key: 'damage' | 'attackSpeed' | 'speed' | 'pickup', per: number) => (bonuses: MetaBonuses, rank: number) => { bonuses[key] *= Math.pow(1 + per, rank) }

// Permanent between-run layer. Deliberately modest: a fully upgraded cat starts
// about 15-20% stronger than a fresh one, so campaign balance survives.
export const META_TALENTS: TalentDef[] = [
  { id: 'health', name: 'Крепкое здоровье', description: r => `+${8 * r} максимального HP`, maxRank: 3, price: r => 18 + r * 22, apply: flat(8) },
  { id: 'claw', name: 'Злая лапа', description: r => `+${4 * r}% к урону`, maxRank: 3, price: r => 20 + r * 25, apply: mult('damage', 0.04) },
  { id: 'tail', name: 'Дёрганый хвост', description: r => `+${3 * r}% к скорости атаки`, maxRank: 3, price: r => 20 + r * 25, apply: mult('attackSpeed', 0.03) },
  { id: 'paws', name: 'Лёгкий шаг', description: r => `+${3 * r}% к скорости бега`, maxRank: 3, price: r => 16 + r * 20, apply: mult('speed', 0.03) },
  { id: 'fur', name: 'Густая шерсть', description: r => `+${r} к броне`, maxRank: 3, price: r => 22 + r * 26, apply: (b, r) => { b.armor += r } },
  { id: 'nose', name: 'Охотничий нюх', description: r => `+${10 * r}% к радиусу подбора перьев`, maxRank: 3, price: r => 14 + r * 18, apply: mult('pickup', 0.1) },
  { id: 'whiskers', name: 'Боковое зрение', description: r => `+${2 * r}% к уклонению`, maxRank: 3, price: r => 24 + r * 28, apply: (b, r) => { b.dodge += 0.02 * r } },
  { id: 'lunchbox', name: 'Дорожный припёк', description: r => `+${25 * r} перьев к стартовому капиталу в «Уткарубке»`, maxRank: 3, price: r => 20 + r * 24, apply: (b, r) => { b.capitalFeathers += 25 * r } },
]

export const EMPTY_META_BONUSES: MetaBonuses = {
  maxHp: 0, damage: 1, attackSpeed: 1, speed: 1, armor: 0,
  pickup: 1, dodge: 0, capitalFeathers: 0,
}

export function talentPrice(talent: TalentDef, currentRank: number) {
  return talent.price(currentRank + 1)
}
