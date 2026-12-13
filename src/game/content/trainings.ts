import type { Stats } from '../types'

export interface TrainingDef {
  id: string
  name: string
  description: string
  price: number
  apply: (stats: Stats) => void
}

// Feather-shop "gear" layer: big, chunky stat buys. Deliberately distinct from
// the in-combat Level Up techniques, which are qualitative and small.
export const TRAININGS: TrainingDef[] = [
  { id: 'trainDamage', name: 'Тренировка злости', description: '+25% к урону. Кулак — последний аргумент кота.', price: 55, apply: s => { s.damage *= 1.25 } },
  { id: 'trainArmor', name: 'Стальные когти', description: '+3 брони. Можно чесать что угодно без последствий.', price: 48, apply: s => { s.armor += 3 } },
  { id: 'trainHp', name: 'Сытый кот', description: '+30 максимального HP и сразу +30 HP.', price: 45, apply: s => { s.maxHp += 30 } },
  { id: 'trainAttackSpeed', name: 'Муштра хвоста', description: '+15% к скорости атаки. Дисциплина.', price: 52, apply: s => { s.attackSpeed *= 1.15 } },
  { id: 'trainSpeed', name: 'Марафон по крышам', description: '+12% к скорости передвижения.', price: 40, apply: s => { s.speed *= 1.12 } },
  { id: 'trainCrit', name: 'Курсы снайпера', description: '+10% к шансу критического удара.', price: 50, apply: s => { s.crit += 0.1 } },
]

export const TRAINING_MAP: Record<string, TrainingDef> = Object.fromEntries(TRAININGS.map(t => [t.id, t]))
