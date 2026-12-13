import { useState } from 'react'
import { Play, Settings, LogOut, Feather, Skull, Trophy, X, Swords, Fish, Timer, ChevronUp } from 'lucide-react'
import { MenuArt } from './MenuArt'
import { META_TALENTS, talentPrice } from '../game/content/meta'
import { saveProgress } from '../game/storage'
import type { SavedProgress } from '../game/storage'

interface Props {
  progress: SavedProgress
  onPlay: () => void
  onEndless: () => void
  onSettings: () => void
  onExit: () => void
  exitOpen: boolean
  onCloseExit: () => void
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function MainMenu({ progress, onPlay, onEndless, onSettings, onExit, exitOpen, onCloseExit }: Props) {
  const [talentsOpen, setTalentsOpen] = useState(false)
  const isDesktop = window.kotoboynyaDesktop?.isDesktop === true
  const campaign = progress.campaign
  const endless = progress.endless

  return (
    <main className="main-menu">
      <div className="menu-grain" />
      <header className="menu-topbar"><span><Feather size={17} /> СЕРЬЁЗНАЯ ИГРА ПРО НЕСЕРЬЁЗНУЮ УГРОЗУ</span><span>ВЕРСИЯ 0.6 / ЛОКАЛЬНЫЙ ЗАБЕГ</span></header>
      <section className="menu-content">
        <div className="menu-copy">
          <div className="title-mark"><span /> УТИНЫЙ ВОПРОС</div>
          <h1>КОТО<br/><em>БОЙНЯ</em></h1>
          <p className="menu-tagline">Они пришли толпой.<br/>У тебя есть когти и полный магазин.</p>
          <nav className="menu-actions" aria-label="Главное меню">
            <button className="button button-play" onClick={onPlay}><Play fill="currentColor" size={22}/><span>Кампания — 20 волн</span><kbd>ENTER</kbd></button>
            <button className="button button-endless" onClick={onEndless}><Swords size={21}/><span>Уткарубка — бесконечная мясорубка</span></button>
            <div className="menu-secondary">
              <button className="button button-secondary" onClick={() => setTalentsOpen(true)}><ChevronUp size={19}/> Таланты <b className="fish-count"><Fish size={14}/>{progress.meta.fish}</b></button>
              <button className="button button-secondary" onClick={onSettings}><Settings size={19}/> Настройки</button>
              <button className="button button-quiet" onClick={onExit}><LogOut size={19}/> Выход</button>
            </div>
          </nav>
          <div className="menu-stats">
            <span><Skull size={16}/><b>{campaign.totalKills.toLocaleString('ru-RU')}</b> уток в кампании</span>
            <span><Trophy size={16}/><b>{campaign.maxWave}</b> лучшая волна</span>
            <span><Timer size={16}/><b>{formatTime(endless.bestTime)}</b> в Уткарубке</span>
          </div>
        </div>
        <div className="menu-visual"><MenuArt/><div className="menu-quote">«Причины конфликта<br/>не имеют значения»</div></div>
      </section>
      <footer className="menu-footer"><span><b>WASD</b> / <b>СТРЕЛКИ</b> / <b>МЫШЬ (ЛКМ)</b> / <b>ДЖОЙСТИК</b> — ДВИЖЕНИЕ</span><span>ОРУЖИЕ СТРЕЛЯЕТ САМО</span><span><b>ESC</b> — ПАУЗА</span></footer>
      {talentsOpen && <MetaPanel progress={progress} onClose={() => setTalentsOpen(false)} />}
      {exitOpen && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onCloseExit() }}><section className="modal exit-modal" role="dialog" aria-modal="true" aria-label="Выход из игры"><button className="icon-button modal-close" onClick={onCloseExit} aria-label="Закрыть"><X size={22}/></button><LogOut size={38}/><h2>Уже уходишь?</h2><p>{isDesktop ? 'Можно закрыть игру и продолжить войну с утками позже. Общая статистика уже сохранена.' : 'Браузер не даёт игре закрыть вкладку самостоятельно. Просто закрой её — утки никуда не денутся.'}</p>{isDesktop && <button className="button button-primary button-full" onClick={() => window.kotoboynyaDesktop?.exit()}>Выйти из игры</button>}<button className={`button ${isDesktop ? 'button-secondary' : 'button-primary'} button-full`} onClick={onCloseExit}>Остаться и разобраться</button></section></div>}
    </main>
  )
}

function MetaPanel({ progress, onClose }: { progress: SavedProgress; onClose: () => void }) {
  const [state, setState] = useState(progress.meta)
  const buy = (id: string) => {
    const talent = META_TALENTS.find(t => t.id === id)
    if (!talent) return
    const rank = state.talents[id] ?? 0
    if (rank >= talent.maxRank) return
    const price = talentPrice(talent, rank)
    if (state.fish < price) return
    const next = { fish: state.fish - price, talents: { ...state.talents, [id]: rank + 1 } }
    setState(next)
    saveProgress({ ...progress, meta: next })
  }
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <section className="modal meta-modal" role="dialog" aria-modal="true" aria-labelledby="meta-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X size={22} /></button>
        <p className="overline">МЕЖДУ ЗАБЕГАМИ</p>
        <h2 id="meta-title">Кошачьи таланты</h2>
        <p className="meta-subtitle">Рыбки копятся за каждый забег — и в кампании, и в Уткарубке. Таланты работают всегда, во всех режимах.</p>
        <div className="meta-wallet"><Fish size={22} /><b>{state.fish}</b><span>рыбок в заначке</span></div>
        <div className="meta-grid">
          {META_TALENTS.map(talent => {
            const rank = state.talents[talent.id] ?? 0
            const maxed = rank >= talent.maxRank
            const price = maxed ? 0 : talentPrice(talent, rank)
            return (
              <article className="meta-card" key={talent.id}>
                <h3>{talent.name}</h3>
                <p>{talent.description(Math.max(1, rank))}</p>
                <div className="meta-rank">{'●'.repeat(rank)}{'○'.repeat(talent.maxRank - rank)}</div>
                <button className="button button-primary button-full" disabled={maxed || state.fish < price} onClick={() => buy(talent.id)}>
                  {maxed ? 'Изучено' : <><Fish size={16} /> {price} рыбок</>}
                </button>
              </article>
            )
          })}
        </div>
        <button className="button button-secondary button-full meta-done" onClick={onClose}>Готово</button>
      </section>
    </div>
  )
}
