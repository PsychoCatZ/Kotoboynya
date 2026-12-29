import { Gem, Sparkles, Zap, Crown } from 'lucide-react'
import type { RelicOffer } from '../game/content/relics'
import { RARITY_COLORS } from '../game/content/weapons'

export function RelicDraft({ wave, offers, onChoose, selected }: { wave: number; offers: RelicOffer[]; onChoose: (id: string) => void; selected?: number }) {
  return <div className="levelup-screen overlay-screen" role="dialog" aria-modal="true" aria-labelledby="relic-title">
    <div className="levelup-inner">
      <div className="levelup-heading"><span className="levelup-icon"><Gem size={28}/></span><div><p className="overline">РЕЛИКТ · ПОСЛЕ ВОЛНЫ {wave}</p><h2 id="relic-title">Кот находит реликвию</h2></div></div>
      <p className="levelup-subtitle">Выбери одну бесплатную реликвию. Она навсегда изменит сборку этого забега.</p>
      <div className="levelup-grid">{offers.map((offer, index) => {
        const rarityIndex = ['common', 'good', 'rare', 'epic'].indexOf(offer.rarity)
        return <button className={`upgrade-card relic-card ${selected === index ? 'selected' : ''}`} key={offer.key} onClick={() => onChoose(offer.id)} style={{ '--rarity': RARITY_COLORS[rarityIndex] } as React.CSSProperties}>
          <span className="upgrade-number">{index + 1}</span>
          <span className="upgrade-icon">{offer.rarity === 'epic' ? <Crown size={25}/> : offer.rarity === 'rare' ? <Sparkles size={25}/> : offer.rarity === 'good' ? <Zap size={25}/> : <Gem size={25}/>}</span>
          <span className="upgrade-rarity">{({ common: 'ОБЫЧНЫЙ', good: 'ХОРОШИЙ', rare: 'РЕДКИЙ', epic: 'ЭПИЧЕСКИЙ' } as const)[offer.rarity]} РЕЛИКТ</span>
          <strong>{offer.name}</strong>
          <span className="upgrade-description">{offer.description}</span>
          <span className="upgrade-action">Взять <Gem size={17}/></span>
        </button>
      })}</div>
      <p className="levelup-hint"><span className="keyboard-control-hint">Можно также нажать 1, 2 или 3</span><span className="touch-control-hint">Коснитесь карточки, чтобы взять реликвию</span></p>
    </div>
  </div>
}
