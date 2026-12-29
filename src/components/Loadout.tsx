import { useMemo, useState } from 'react'
import { ArrowRight, Check, Crosshair, Feather, Fish, Package, TrendingUp, X } from 'lucide-react'
import { WEAPONS } from '../game/content/weapons'
import { ITEMS } from '../game/content/items'
import { TRAININGS } from '../game/content/trainings'
import { RARITY_COLORS } from '../game/content/weapons'
import { ENDLESS_DIFFICULTIES, ENDLESS_DIFFICULTY_ORDER } from '../game/content/difficulty'
import type { EndlessDifficulty } from '../game/content/difficulty'
import { ARENAS, ARENA_ORDER } from '../game/content/arenas'
import type { ArenaId } from '../game/content/arenas'
import { loadLoadoutPresets, saveLoadoutPreset } from '../game/storage'
import type { LoadoutPreset } from '../game/storage'
import type { ItemId, Rarity, WeaponId } from '../game/types'

interface Props {
  difficulty: EndlessDifficulty
  onDifficulty: (difficulty: EndlessDifficulty) => void
  arena: 'random' | ArenaId
  onArena: (arena: 'random' | ArenaId) => void
  capital: number
  onBegin: (loadout: { weapons: WeaponId[]; items: ItemId[]; trainings: string[] }) => void
  onBack: () => void
}

interface CatalogCard {
  key: string
  type: 'weapon' | 'item' | 'stat'
  id: string
  name: string
  description: string
  basePrice: number
  rarity: Rarity
  icon: React.ReactNode
  maxCount: number
  priceFor: (count: number) => number
}

const CATALOG: CatalogCard[] = [
  ...Object.entries(WEAPONS).map(([id, def]) => ({
    key: `weapon-${id}`, type: 'weapon' as const, id, name: def.name, description: def.description,
    basePrice: def.price, rarity: 'good' as Rarity, icon: <Crosshair size={17} />, maxCount: 4,
    priceFor: (count: number) => Math.round(def.price * (count + 1)), // каждый следующий уровень дороже
  })),
  ...Object.entries(ITEMS).map(([id, def]) => ({
    key: `item-${id}`, type: 'item' as const, id, name: def.name, description: def.description,
    basePrice: def.price, rarity: (def.unique ? 'rare' : 'common') as Rarity, icon: <Package size={17} />,
    maxCount: def.unique ? 1 : 2, priceFor: (count: number) => Math.round(def.price * (1 + count * 0.5)),
  })),
  ...TRAININGS.map(def => ({
    key: `stat-${def.id}`, type: 'stat' as const, id: def.id, name: def.name, description: def.description,
    basePrice: def.price, rarity: 'common' as Rarity, icon: <TrendingUp size={17} />, maxCount: 2,
    priceFor: (count: number) => Math.round(def.price * (1 + count * 0.6)),
  })),
]

export const ENDLESS_BASE_CAPITAL = 350

export function Loadout({ difficulty, onDifficulty, arena, onArena, capital, onBegin, onBack }: Props) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [presets, setPresets] = useState<(LoadoutPreset | null)[]>(loadLoadoutPresets)
  const spent = useMemo(() => CATALOG.reduce((sum, card) => {
    const count = counts[card.key] ?? 0
    let total = 0
    for (let i = 0; i < count; i++) total += card.priceFor(i)
    return sum + total
  }, 0), [counts])
  const remaining = capital - spent
  const weaponSlots = Object.entries(WEAPONS).filter(([id]) => (counts[`weapon-${id}`] ?? 0) > 0).length

  const change = (card: CatalogCard, delta: number) => {
    const count = counts[card.key] ?? 0
    const next = Math.max(0, Math.min(card.maxCount, count + delta))
    if (next === count) return
    if (delta > 0) {
      const price = card.priceFor(count)
      if (price > remaining) return
      if (card.type === 'weapon' && weaponSlots >= 6 && count === 0) return
    }
    setCounts(previous => ({ ...previous, [card.key]: next }))
  }

  const buildLoadout = (): LoadoutPreset => {
    const weapons: WeaponId[] = []
    const items: ItemId[] = []
    const trainings: string[] = []
    for (const card of CATALOG) {
      const count = counts[card.key] ?? 0
      if (!count) continue
      for (let i = 0; i < count; i++) {
        if (card.type === 'weapon') weapons.push(card.id as WeaponId)
        else if (card.type === 'item') items.push(card.id as ItemId)
        else trainings.push(card.id)
      }
    }
    return { weapons, items, trainings }
  }

  const savePreset = (slot: number) => {
    saveLoadoutPreset(slot, buildLoadout())
    setPresets(loadLoadoutPresets())
  }

  const applyPreset = (slot: number) => {
    const preset = presets[slot]
    if (!preset) return
    const next: Record<string, number> = {}
    for (const id of preset.weapons) next[`weapon-${id}`] = (next[`weapon-${id}`] ?? 0) + 1
    for (const id of preset.items) next[`item-${id}`] = (next[`item-${id}`] ?? 0) + 1
    for (const id of preset.trainings) next[`stat-${id}`] = (next[`stat-${id}`] ?? 0) + 1
    setCounts(next)
  }

  const begin = () => {
    onBegin(buildLoadout())
  }

  return <div className="loadout-screen overlay-screen">
    <header className="loadout-header">
      <div>
        <p className="overline">УТКАРУБКА · ПОДГОТОВКА</p>
        <h2>Собери кота</h2>
        <p>Один забег. Одна волна. Ни одного магазина дальше. Дальше — только уровни и приёмы.</p>
      </div>
      <div className="loadout-wallet"><Feather size={24}/><b>{remaining}</b><span>из {capital} перьев</span></div>
    </header>
    <div className="loadout-toolbar">
      <div className="difficulty-picker" role="radiogroup" aria-label="Сложность Уткарубки">
        {ENDLESS_DIFFICULTY_ORDER.map(id => {
          const def = ENDLESS_DIFFICULTIES[id]
          return <button
            key={id}
            className={`difficulty-option ${difficulty === id ? 'active' : ''}`}
            onClick={() => onDifficulty(id)}
            title={def.tagline}
          >
            <b>{def.name}</b><span>{def.capital} перьев</span>
          </button>
        })}
      </div>
      <span>Слоты оружия: <b>{weaponSlots} / 6</b> · Повторная покупка оружия повышает его уровень (до 4)</span>
    </div>
    <div className="loadout-arena">
      <span>Арена:</span>
      <div className="difficulty-picker" role="radiogroup" aria-label="Арена Уткарубки">
        <button className={`difficulty-option ${arena === 'random' ? 'active' : ''}`} onClick={() => onArena('random')} title="Арена выбирается случайно">
          <b>Случайная</b>
        </button>
        {ARENA_ORDER.map(id => (
          <button key={id} className={`difficulty-option ${arena === id ? 'active' : ''}`} onClick={() => onArena(id)} title={ARENAS[id].tagline}>
            <b>{ARENAS[id].name}</b>
          </button>
        ))}
      </div>
    </div>
    <div className="loadout-presets">
      <span>Пресеты сборки:</span>
      {[0, 1, 2].map(slot => (
        <div className="preset-slot" key={slot}>
          <button
            className="button button-secondary preset-load"
            disabled={!presets[slot]}
            onClick={() => applyPreset(slot)}
            title={presets[slot] ? `Загрузить пресет ${slot + 1}` : `Слот ${slot + 1} пуст — сначала сохраните сборку`}
          >
            Слот {slot + 1}{presets[slot] ? ' ✓' : ''}
          </button>
          <button className="button button-quiet preset-save" onClick={() => savePreset(slot)} title={`Сохранить текущую сборку в слот ${slot + 1}`}>Сохранить</button>
        </div>
      ))}
    </div>
    <div className="loadout-grid">
      {CATALOG.map(card => {
        const count = counts[card.key] ?? 0
        const price = card.priceFor(count)
        const affordable = price <= remaining && count < card.maxCount
        const blocked = card.type === 'weapon' && count === 0 && weaponSlots >= 6
        const isWeapon = card.type === 'weapon'
        const nextHint = isWeapon
          ? count === 0
            ? `Взять: ${price} перьев · повторные покупки поднимут уровень (до 4)`
            : count >= card.maxCount
              ? `Максимальный уровень (${card.maxCount})`
              : `Следующий уровень (${count + 1} из ${card.maxCount}): +${price} перьев`
          : count >= card.maxCount
            ? 'Куплено по максимуму'
            : `Ещё ${card.maxCount - count}: следующий за ${price} перьев`
        return <article className={`shop-card loadout-card ${count > 0 ? 'owned' : ''}`} key={card.key} style={{ '--rarity': RARITY_COLORS[['common', 'good', 'rare', 'epic'].indexOf(card.rarity)] } as React.CSSProperties}>
          <div className="shop-card-top"><span className="offer-type">{card.icon}</span><span className="rarity-label">{({ common: 'Обычное', good: 'Хорошее', rare: 'Редкое', epic: 'Эпическое' } as const)[card.rarity]}</span></div>
          <h3>{card.name}{isWeapon && count > 0 && <span className="weapon-level-badge">ур. {count}</span>}</h3>
          <p>{card.description}</p>
          <div className="loadout-controls">
            <button className="button button-secondary loadout-step" onClick={() => change(card, -1)} disabled={count === 0} aria-label={`Убрать ${card.name}`}>−</button>
            <span className="loadout-count">{count > 0 && <Check size={15} />}{count > 0 ? `×${count}` : '—'}</span>
            <button className="button button-primary loadout-step" onClick={() => change(card, 1)} disabled={!affordable || blocked} title={nextHint} aria-label={`Взять ${card.name}: ${nextHint}`}>
              {blocked ? 'Нет слота' : <><Feather size={15} />{isWeapon && count > 0 ? `ур. ${count + 1} · ${price}` : price}</>}
            </button>
          </div>
          {count > 0 && isWeapon && count < card.maxCount && <p className="next-level-hint">Следующий уровень ({count + 1}): +{price} перьев</p>}
        </article>
      })}
    </div>
    <footer className="loadout-footer">
      <button className="button button-quiet" onClick={onBack}><X size={18}/> Назад</button>
      <button className="button button-primary" onClick={begin}><Fish size={18}/> В мясорубку <ArrowRight size={19}/></button>
    </footer>
  </div>
}
