import type { Player } from '../types'
import type { Rarity } from '../types'

export interface RelicDef {
  id: string
  name: string
  description: string
  rarity: Rarity
  apply: (player: Player) => void
}

// Relics are drafted for free every 5th wave of the campaign (after waves 5, 10, 15).
// They are deliberately stronger than shop items: build-defining, one pick per draft.
export const RELICS: RelicDef[] = [
  { id: 'warmSweater', name: 'Тёплый свитер', description: '+20 максимального HP и +1 брони. Кот больше не мёрзнет — только злится.', rarity: 'common', apply: p => { p.stats.maxHp += 20; p.stats.armor += 1; p.hp += 20 } },
  { id: 'meanHowl', name: 'Злая кличка', description: '+15% к урону. Кот впервые в жизни повышает голос.', rarity: 'good', apply: p => { p.stats.damage *= 1.15 } },
  { id: 'lightPaws', name: 'Лёгкие лапы', description: '+10% скорости бега и +8% скорости атаки.', rarity: 'good', apply: p => { p.stats.speed *= 1.1; p.stats.attackSpeed *= 1.08 } },
  { id: 'huntersEye', name: 'Охотничий глаз', description: '+10% шанс критического удара.', rarity: 'good', apply: p => { p.stats.crit += 0.1 } },
  { id: 'ironClaws', name: 'Железные когти', description: 'Все снаряды пробивают +1 цель.', rarity: 'rare', apply: p => { p.stats.pierceBonus += 1 } },
  { id: 'bloodFur', name: 'Кровавая шерсть', description: '+2 HP за каждое убийство.', rarity: 'rare', apply: p => { p.stats.lifeOnKill += 2 } },
  { id: 'bigPaw', name: 'Большая лапа', description: '+25% радиуса атаки и +10% скорости снарядов.', rarity: 'rare', apply: p => { p.stats.attackSize *= 1.25; p.stats.projectileSpeed *= 1.1 } },
  { id: 'secondWind', name: 'Второе дыхание', description: 'Мгновенно восстановить 40% HP и +1 регенерации в секунду.', rarity: 'good', apply: p => { p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.maxHp * 0.4); p.stats.regen += 1 } },
  { id: 'steelHide', name: 'Стальная шкура', description: '+3 брони. Утки снова начинают сомневаться.', rarity: 'rare', apply: p => { p.stats.armor += 3 } },
  { id: 'catHunger', name: 'Котий азарт', description: '+20% получаемого опыта. Уровень растёт быстрее.', rarity: 'good', apply: p => { p.stats.xpGain *= 1.2 } },
  { id: 'critMaster', name: 'Мастер критов', description: '+50% силы критического удара.', rarity: 'epic', apply: p => { p.stats.critDamage += 0.5 } },
  { id: 'ironCat', name: 'Железный кот', description: '+25 максимального HP, +2 брони и +10% урона. Легендарная комплектация.', rarity: 'epic', apply: p => { p.stats.maxHp += 25; p.stats.armor += 2; p.stats.damage *= 1.1; p.hp += 25 } },
  { id: 'windOfChange', name: 'Ветер перемен', description: '+15% скорости атаки всех оружий.', rarity: 'good', apply: p => { p.stats.attackSpeed *= 1.15 } },
  { id: 'featherMagnet', name: 'Магнит перьев', description: '+40% радиуса подбора перьев. Лень — двигатель прогресса.', rarity: 'common', apply: p => { p.stats.pickup *= 1.4 } },
]

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(RELICS.map(r => [r.id, r]))

export interface RelicOffer {
  key: string
  id: string
  name: string
  description: string
  rarity: Rarity
}

// Three random relics the player doesn't have yet.
export function rollRelics(taken: string[], count = 3, salt = 0): RelicOffer[] {
  const pool = RELICS.filter(r => !taken.includes(r.id))
  const picked: RelicDef[] = []
  while (picked.length < count && pool.length > 0) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  return picked.map((r, i) => ({ key: `relic-${salt}-${i}`, id: r.id, name: r.name, description: r.description, rarity: r.rarity }))
}
