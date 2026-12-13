import type { Player, Rarity } from '../types'

export interface UpgradeDef {
  id: string
  name: string
  description: string
  rarity: Rarity
  weight: number
  // Once per run: the offer is removed from the pool after being picked.
  unique?: boolean
  apply: (player: Player) => void
}

export interface UpgradeOffer {
  key: string
  id: string
  name: string
  description: string
  rarity: Rarity
}

// In-combat layer: "приёмы" — techniques that change HOW the cat fights
// (pierce, crits, life steal, rage, knockback), not flat shopping stats.
// Small stat nudges stay only to keep early levels from feeling empty.
export const UPGRADES: UpgradeDef[] = [
  // — common: лёгкие приёмы и микро-статы —
  { id: 'damage', name: 'Острые аргументы', description: '+8% ко всему наносимому урону.', rarity: 'common', weight: 95, apply: p => { p.stats.damage *= 1.08 } },
  { id: 'attackSpeed', name: 'Дёрганый хвост', description: '+8% к скорости атаки всего оружия.', rarity: 'common', weight: 95, apply: p => { p.stats.attackSpeed *= 1.08 } },
  { id: 'moveSpeed', name: 'Мокрые пятки', description: '+4% к скорости передвижения.', rarity: 'common', weight: 85, apply: p => { p.stats.speed *= 1.04 } },
  { id: 'maxHp', name: 'Рыбный запас', description: '+10 максимального HP и сразу +10 HP.', rarity: 'common', weight: 85, apply: p => { p.stats.maxHp += 10; p.hp = Math.min(p.stats.maxHp, p.hp + 10) } },
  { id: 'heal', name: 'Передышка', description: 'Восстановить 30% максимального HP.', rarity: 'common', weight: 70, apply: p => { p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.maxHp * 0.3) } },
  { id: 'crit', name: 'Охотничий азарт', description: '+5% к шансу критического удара.', rarity: 'common', weight: 80, apply: p => { p.stats.crit += 0.05 } },
  { id: 'armor', name: 'Плотная шерсть', description: '+1 броня. Каждая единица снижает получаемый урон.', rarity: 'common', weight: 80, apply: p => { p.stats.armor += 1 } },
  { id: 'pickup', name: 'Магнитная личность', description: '+15% к радиусу притяжения перьев.', rarity: 'common', weight: 75, apply: p => { p.stats.pickup *= 1.15 } },
  { id: 'regen', name: 'Мурчание', description: '+0.35 восстановления HP в секунду.', rarity: 'common', weight: 55, apply: p => { p.stats.regen += 0.35 } },

  // — good: характерные приёмы —
  { id: 'dodge', name: 'Не сегодня', description: '+5% к шансу уклонения (не выше 60% от приёма).', rarity: 'good', weight: 55, apply: p => { p.stats.dodge = Math.max(p.stats.dodge, Math.min(0.6, p.stats.dodge + 0.05)) } },
  { id: 'projectileSpeed', name: 'Быстрые лапы', description: '+12% к скорости снарядов.', rarity: 'good', weight: 55, apply: p => { p.stats.projectileSpeed *= 1.12 } },
  { id: 'attackSize', name: 'Шире размах', description: '+12% к размеру снарядов и радиусу атак.', rarity: 'good', weight: 55, apply: p => { p.stats.attackSize *= 1.12 } },
  { id: 'xp', name: 'Опытный кошак', description: '+12% к получаемому опыту.', rarity: 'good', weight: 50, apply: p => { p.stats.xpGain *= 1.12 } },
  { id: 'knockback', name: 'Тяжёлая поступь', description: '+35% к отбрасыванию ударов. Толпу можно вести за собой.', rarity: 'good', weight: 45, apply: p => { p.stats.knockbackMul *= 1.35 } },
  { id: 'critDamage', name: 'Точный прикус', description: '+50% к урону критических ударов.', rarity: 'good', weight: 45, apply: p => { p.stats.critDamage += 0.5 } },
  { id: 'lifeOnKill', name: 'Кровожадность', description: '+0.5 HP за каждого уничтоженного врага.', rarity: 'good', weight: 40, apply: p => { p.stats.lifeOnKill += 0.5 } },

  // — rare: сильные приёмы, один раз за забег —
  { id: 'projectile', name: 'Лишний аргумент', description: '+1 снаряд для стреляющего и метательного оружия.', rarity: 'rare', weight: 30, unique: true, apply: p => { p.stats.projectiles += 1 } },
  { id: 'pierce', name: 'Пробивной укус', description: 'Снаряды пробивают +1 цель насквозь.', rarity: 'rare', weight: 30, unique: true, apply: p => { p.stats.pierceBonus += 1 } },
  { id: 'rage', name: 'Кошачья ярость', description: 'После получения урона — +35% скорости атаки на 4 секунды.', rarity: 'rare', weight: 28, unique: true, apply: p => { p.stats.rage = true } },

  // — epic: ломают правила —
  { id: 'glassCannon', name: 'Кошачья наглость', description: '+25% урона, но −5 максимального HP.', rarity: 'epic', weight: 12, apply: p => { p.stats.damage *= 1.25; p.stats.maxHp = Math.max(20, p.stats.maxHp - 5); p.hp = Math.min(p.hp, p.stats.maxHp) } },
  { id: 'frenzy', name: 'Утиный переполох', description: '+18% скорости атаки и +10% урона. Всё сразу и навсегда.', rarity: 'epic', weight: 10, apply: p => { p.stats.attackSpeed *= 1.18; p.stats.damage *= 1.1 } },
]

export function rollUpgrades(level: number, count = 3, taken: Record<string, number> = {}): UpgradeOffer[] {
  const result: UpgradeOffer[] = []
  const available = UPGRADES.filter(upgrade => !(upgrade.unique && (taken[upgrade.id] ?? 0) > 0))
  while (result.length < count && available.length) {
    let total = 0
    for (const upgrade of available) total += upgrade.weight
    let roll = Math.random() * total
    let selected = available[0]
    let index = 0
    for (let i = 0; i < available.length; i++) {
      roll -= available[i].weight
      if (roll <= 0) { selected = available[i]; index = i; break }
    }
    available.splice(index, 1)
    result.push({ key: `${level}-${result.length}-${selected.id}`, id: selected.id, name: selected.name, description: selected.description, rarity: selected.rarity })
  }
  return result
}
