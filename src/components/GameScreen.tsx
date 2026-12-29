import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Home, RotateCcw, Settings as SettingsIcon, Play, Feather, Skull } from 'lucide-react'
import { GameEngine } from '../game/GameEngine'
import type { StartConfig } from '../game/GameEngine'
import { GameAudio } from '../game/Audio'
import { metaBonuses } from '../game/storage'
import type { MetaState, SavedProgress } from '../game/storage'
import type { GameMode, Offer, Phase, RunStats, Settings, Snapshot, WeaponId, ItemId } from '../game/types'
import { HUD } from './HUD'
import { Shop } from './Shop'
import { Results } from './Results'
import { LevelUp } from './LevelUp'
import { RelicDraft } from './RelicDraft'
import { TouchControls } from './TouchControls'
import type { UpgradeOffer } from '../game/content/upgrades'
import { RELIC_MAP } from '../game/content/relics'
import type { RelicOffer } from '../game/content/relics'
import type { EndlessDifficulty } from '../game/content/difficulty'

const EMPTY_SNAPSHOT: Snapshot = { hp: 100, maxHp: 100, level: 1, xp: 0, xpNext: 24, wave: 1, time: 56, feathers: 0, kills: 0, enemies: 0, weapons: [], bossHp: 0, bossMaxHp: 0, paused: false, fps: 60, mode: 'campaign', weather: 'clear' }

interface Props {
  mode: GameMode
  settings: Settings
  meta: MetaState
  progress: SavedProgress
  loadout: { weapons: WeaponId[]; items: ItemId[]; trainings: string[] }
  endlessDifficulty: EndlessDifficulty
  onSettings: () => void
  onMenu: () => void
  onRestart: () => void
  onRunRecorded: (run: RunStats, level: number) => void
}

export function GameScreen({ mode, settings, meta, progress, loadout, endlessDifficulty, onSettings, onMenu, onRestart, onRunRecorded }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine>(null)
  const audioRef = useRef<GameAudio>(null)
  const [phase, setPhase] = useState<Phase>('playing')
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT)
  const [offers, setOffers] = useState<Offer[]>([])
  const [rerollCost, setRerollCost] = useState(10)
  const [levelOffers, setLevelOffers] = useState<UpgradeOffer[]>([])
  const [relicOffers, setRelicOffers] = useState<RelicOffer[]>([])
  const relicOffersRef = useRef<RelicOffer[]>([])
  const [relics, setRelics] = useState<string[]>([])
  const [padIndex, setPadIndex] = useState(0)
  const padIndexRef = useRef(0)
  const [shopIndex, setShopIndex] = useState(0)
  const shopIndexRef = useRef(0)
  const openShop = () => { shopIndexRef.current = 0; setShopIndex(0); setPhase('shop') }
  const buy = (key: string) => {
    const engine = engineRef.current
    if (engine?.buy(key)) {
      setOffers(engine.offers.map(o => ({ ...o })))
      setRerollCost(engine.rerollCost())
      setSnapshot(s => ({ ...s, feathers: engine.feathersCount }))
    }
  }
  const reroll = () => {
    const engine = engineRef.current
    if (engine?.reroll()) {
      setOffers(engine.offers.map(o => ({ ...o })))
      setRerollCost(engine.rerollCost())
      setSnapshot(s => ({ ...s, feathers: engine.feathersCount }))
    }
  }
  const next = () => { engineRef.current?.continueToNextWave(); setPhase('playing') }
  const [run, setRun] = useState<RunStats | null>(null)
  const [favorite, setFavorite] = useState<string | undefined>(undefined)
  const phaseRef = useRef(phase)
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => { phaseRef.current = phase }, [phase])
  const chooseUpgrade = useCallback((key: string) => {
    const nextOffers = engineRef.current?.chooseLevelUp(key)
    if (nextOffers) setLevelOffers(nextOffers)
    else setPhase('playing')
  }, [])
  const chooseRelic = useCallback((id: string) => {
    const engine = engineRef.current
    if (engine?.applyRelic(id)) {
      setRelics([...engine.takenRelics])
      setRelicOffers([]); relicOffersRef.current = []
      setPhase('waveEnd')
    }
  }, [])

  useEffect(() => {
    if (!canvasRef.current) return
    const audio = new GameAudio(settings)
    audioRef.current = audio
    const start: StartConfig = {
      mode,
      meta: metaBonuses(meta.talents),
      endlessDifficulty: mode === 'endless' ? endlessDifficulty : undefined,
      loadout: mode === 'endless' ? loadout : undefined,
    }
    const engine = new GameEngine(canvasRef.current, audio, settings, start, setSnapshot, levelOffers => {
      setLevelOffers(levelOffers)
      padIndexRef.current = 0; setPadIndex(0)
      setPhase('levelUp')
    }, () => {
      setOffers(engine.offers.map(o => ({ ...o })))
      setRerollCost(engine.rerollCost())
      if (engine.relicDue()) {
        const drafted = engine.rollRelics()
        setRelicOffers(drafted); relicOffersRef.current = drafted
        padIndexRef.current = 0; setPadIndex(0)
        setPhase('relic')
      } else setPhase('waveEnd')
    }, result => {
      setRun(result)
      setFavorite(engine.weapons.slice().sort((a, b) => b.damageDone - a.damageDone)[0]?.id)
      setPhase('results')
      onRunRecorded(result, engine.player.level)
    })
    engineRef.current = engine
    // Gamepad menu navigation: left/right to switch cards, A to confirm.
    engine.input.onPadAction = action => {
      const phase = phaseRef.current
      if (phase === 'levelUp' || phase === 'relic') {
        const offers: { key?: string; id: string }[] = phase === 'levelUp' ? engine.levelUpOffers : relicOffersRef.current
        if (!offers.length) return
        if (action === 'left' || action === 'right') {
          const delta = action === 'left' ? -1 : 1
          const nextIndex = (padIndexRef.current + delta + offers.length) % offers.length
          padIndexRef.current = nextIndex; setPadIndex(nextIndex)
        } else if (action === 'a') {
          const offer = offers[Math.min(padIndexRef.current, offers.length - 1)]
          if (phase === 'levelUp' && offer.key) chooseUpgrade(offer.key)
          else if (phase === 'relic') chooseRelic(offer.id)
        }
      } else if (phase === 'waveEnd' && action === 'a') openShop()
      else if (phase === 'shop') {
        if (action === 'left' || action === 'right') {
          const count = engine.offers.length
          if (!count) return
          const delta = action === 'left' ? -1 : 1
          const nextIndex = (shopIndexRef.current + delta + count) % count
          shopIndexRef.current = nextIndex; setShopIndex(nextIndex)
        } else if (action === 'a') {
          const offer = engine.offers[shopIndexRef.current]
          if (offer) buy(offer.key)
        } else if (action === 'x') reroll()
        else if (action === 'b') next()
      }
    }
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('qa')) {
      ;(window as unknown as { __kotoboynya: GameEngine }).__kotoboynya = engine
    }
    // Auto-pause when the window loses focus mid-run.
    const blur = () => { if (phaseRef.current === 'playing' && !engine.paused && !engine.ended) engine.togglePause() }
    const enter = (e: KeyboardEvent) => keyHandlerRef.current(e)
    window.addEventListener('keydown', enter)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', enter); window.removeEventListener('blur', blur); engine.destroy(); audio.destroy(); engineRef.current = null }
    // Engine lifetime equals one run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && phaseRef.current === 'waveEnd') openShop()
      if (phaseRef.current === 'levelUp' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        const offer = engineRef.current?.levelUpOffers[Number(e.code.slice(-1)) - 1]
        if (offer) chooseUpgrade(offer.key)
      }
      if (phaseRef.current === 'relic' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        const offer = relicOffersRef.current[Number(e.code.slice(-1)) - 1]
        if (offer) chooseRelic(offer.id)
      }
    }
  })

  useEffect(() => {
    engineRef.current?.updateSettings(settings)
    audioRef.current?.update(settings)
  }, [settings])

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.acceptPause = phase === 'playing'
      if (phase !== 'playing') engineRef.current.paused = true
    }
  }, [phase])

  const resume = () => { engineRef.current?.togglePause(); setSnapshot(s => ({ ...s, paused: false })) }

  const shopOpen = phase === 'shop' && offers.length > 0

  return <main className="game-screen">
    <div className="canvas-wrap"><canvas ref={canvasRef} aria-label="Арена боя. Двигайся WASD, стрелками, зажатой левой кнопкой мыши, левым стиком геймпада или джойстиком. Оружие целивается и стреляет само."/><div className="canvas-scanlines"/></div>
    <HUD snapshot={snapshot} difficulty={mode === 'endless' ? endlessDifficulty : undefined} onPause={() => engineRef.current?.togglePause()}/>
    {phase === 'playing' && !snapshot.paused && <TouchControls onVector={(x, y) => engineRef.current?.setTouchVector(x, y)}/>}
    {phase === 'playing' && snapshot.paused && <div className="modal-backdrop pause-backdrop"><section className="modal pause-modal"><p className="overline">{mode === 'endless' ? 'УТКАРУБКА' : 'ВОЛНА НА ПАУЗЕ'}</p><h2>Пауза</h2><p>Утки подождут. Но недолго.</p><button className="button button-primary button-full" onClick={resume}><Play size={19} fill="currentColor"/> Продолжить</button><button className="button button-secondary button-full" onClick={onSettings}><SettingsIcon size={19}/> Настройки</button><button className="button button-secondary button-full" onClick={onRestart}><RotateCcw size={19}/> Начать заново</button><button className="button button-quiet button-full" onClick={onMenu}><Home size={19}/> В главное меню</button><small>ESC или START на геймпаде — продолжить</small></section></div>}
    {phase === 'levelUp' && <LevelUp level={snapshot.level} offers={levelOffers} selected={padIndex} onChoose={chooseUpgrade}/>}
    {phase === 'relic' && <RelicDraft wave={snapshot.wave} offers={relicOffers} selected={padIndex} onChoose={chooseRelic}/>}
    {phase === 'waveEnd' && <div className="wave-end overlay-screen"><div className="wave-end-card"><p className="overline">ПОЛЕ ВРЕМЕННО ОЧИЩЕНО</p><h2>Волна {snapshot.wave} пережита</h2><p>Оставшиеся перья собраны автоматически.<br/>Кот сделал вид, что всё шло по плану.</p><div className="wave-summary"><span><Skull size={19}/><b>{snapshot.kills}</b> уток</span><span><Feather size={19}/><b>{snapshot.feathers}</b> перьев</span></div>{relics.length > 0 && <div className="relic-strip">{relics.map(id => <span key={id}>{RELIC_MAP[id]?.name}</span>)}</div>}<button className="button button-primary" onClick={openShop}>В арсенал <ArrowRight size={20}/></button><small>ENTER — тоже работает</small></div></div>}
    {shopOpen && <Shop wave={snapshot.wave} feathers={snapshot.feathers} offers={offers} rerollCost={rerollCost} run={run ?? { kills: snapshot.kills, damage: 0, taken: 0, feathers: snapshot.feathers, elapsed: 0, wave: snapshot.wave, victory: false, mode }} onBuy={buy} onReroll={reroll} onNext={next} selected={shopIndex}/>}
    {phase === 'results' && run && <Results run={run} level={snapshot.level} favoriteWeapon={favorite} progress={progress} difficulty={endlessDifficulty} relics={relics} onRestart={onRestart} onMenu={onMenu}/>}
    {phase === 'playing' && !snapshot.paused && snapshot.wave === 1 && snapshot.time > 50 && mode === 'campaign' && <div className="controls-toast"><span className="keyboard-control-hint"><b>WASD</b> или <b>стрелки</b> — двигаться · <b>ЛКМ</b> — бежать за курсором · <b>геймпад</b> — левый стик · оружие целится само</span><span className="touch-control-hint"><b>ДЖОЙСТИК</b> — двигаться · оружие целится само</span></div>}
  </main>
}
