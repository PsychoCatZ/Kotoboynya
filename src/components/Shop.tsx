import { ArrowRight, Feather, RefreshCw, ShoppingBag, Check, Crosshair, Package, TrendingUp } from 'lucide-react'
import type { Offer, RunStats } from '../game/types'
import { RARITY_COLORS } from '../game/content/weapons'

interface Props { wave: number; feathers: number; offers: Offer[]; rerollCost: number; run: RunStats; onBuy: (key: string) => void; onReroll: () => void; onNext: () => void; selected?: number }

export function Shop({ wave, feathers, offers, rerollCost, run, onBuy, onReroll, onNext, selected }: Props) {
  return <div className="shop-screen overlay-screen">
    <header className="shop-header"><div><p className="overline">Волна {wave} позади</p><h2>Арсенал кота</h2><p>Оружие, снаряжение и серьёзные тренировки. Перья только в плюс.</p></div><div className="shop-wallet"><Feather size={25}/><b>{feathers}</b><span>перьев</span></div></header>
    <div className="shop-runline"><span>Убито: <b>{run.kills}</b></span><span>Нанесено: <b>{Math.round(run.damage)}</b></span><span>Получено: <b>{Math.round(run.taken)}</b></span></div>
    <div className="shop-grid">{offers.map((offer, index) => {
      const affordable = feathers >= offer.price
      return <article className={`shop-card ${offer.sold ? 'sold' : ''} ${selected === index ? 'selected' : ''}`} key={offer.key} style={{ '--rarity': RARITY_COLORS[['common','good','rare','epic'].indexOf(offer.rarity)] } as React.CSSProperties}>
        <div className="shop-card-top"><span className="offer-type">{offer.type === 'weapon' ? <Crosshair size={17}/> : offer.type === 'item' ? <Package size={17}/> : <TrendingUp size={17}/>}</span><span className="rarity-label">{({common:'Обычное',good:'Хорошее',rare:'Редкое',epic:'Эпическое'} as const)[offer.rarity]}</span></div>
        <h3>{offer.name}</h3><p>{offer.description}</p>
        <button className="button shop-buy" disabled={offer.sold || !affordable} onClick={() => onBuy(offer.key)}>{offer.sold ? <><Check size={18}/> Куплено</> : <><Feather size={17}/>{offer.price}<span>{affordable ? 'Купить' : 'Не хватает'}</span></>}</button>
      </article>
    })}</div>
    <footer className="shop-footer"><button className="button button-secondary" onClick={onReroll} disabled={feathers < rerollCost}><RefreshCw size={18}/> Обновить · {rerollCost} перьев</button><button className="button button-primary" onClick={onNext}><ShoppingBag size={19}/> Дальше <ArrowRight size={20}/></button></footer>
    <p className="shop-pad-hint">Геймпад: <b>← →</b> выбор оффера · <b>A</b> купить · <b>X</b> обновить · <b>B</b> дальше</p>
  </div>
}
