import { RotateCcw, Home, Skull, Clock, Swords, HeartCrack, Feather, Trophy, Timer, ChevronUp, Crown, Fish } from 'lucide-react'
import type { RunStats } from '../game/types'
import { WEAPONS } from '../game/content/weapons'
import { featherReward } from '../game/storage'
import type { SavedProgress } from '../game/storage'
import { ENDLESS_DIFFICULTIES, CAMPAIGN_DIFFICULTIES, CAMPAIGN_DIFFICULTY_ORDER } from '../game/content/difficulty'
import type { EndlessDifficulty, CampaignDifficulty } from '../game/content/difficulty'
import { RELIC_MAP } from '../game/content/relics'

interface Props {
  run: RunStats
  level: number
  favoriteWeapon?: string
  progress?: SavedProgress
  difficulty?: EndlessDifficulty
  campaignDifficulty?: CampaignDifficulty
  relics?: string[]
  onRestart: () => void
  onMenu: () => void
}

export function Results({ run, level, favoriteWeapon, progress, difficulty, campaignDifficulty, relics, onRestart, onMenu }: Props) {
  const minutes = Math.floor(run.elapsed / 60), seconds = Math.floor(run.elapsed % 60)
  const endless = run.mode === 'endless'
  const diffKey = difficulty ?? 'normal'
  const record = endless
    ? progress && run.elapsed >= progress.endless[diffKey].bestTime && run.elapsed > 0
    : progress && run.wave >= progress.campaign.maxWave && run.wave > 0
  const bonusFish = endless && difficulty ? featherReward(run.feathers, difficulty) : 0
  const campaignIdx = CAMPAIGN_DIFFICULTY_ORDER.indexOf(campaignDifficulty ?? 'normal')
  const justUnlocked = !endless && run.victory && !!progress && progress.campaign.unlocked > campaignIdx + 1
  const unlockedName = justUnlocked ? CAMPAIGN_DIFFICULTIES[CAMPAIGN_DIFFICULTY_ORDER[Math.min(2, campaignIdx + 1)]].name : ''
  return <div className="results-screen overlay-screen"><div className="results-inner">
    <p className="overline">{endless ? `УТКАРУБКА · ${ENDLESS_DIFFICULTIES[diffKey].name.toUpperCase()}` : run.victory ? 'УТИНЫЙ ВОПРОС ЗАКРЫТ' : 'ЗАБЕГ ОКОНЧЕН'}</p>
    <h2>{endless ? 'Кот вышел из мясорубки. Сам.' : run.victory ? 'Кот был не в настроении.' : 'Кот устал. Утки — нет.'}</h2>
    {record && <p className="record-banner"><Crown size={18}/> НОВЫЙ ЛИЧНЫЙ РЕКОРД</p>}
    {justUnlocked && <p className="record-banner"><Trophy size={18}/> ОТКРЫТА СЛОЖНОСТЬ «{unlockedName.toUpperCase()}»</p>}
    <div className="results-kills"><Skull size={38}/><span>УТОК УНИЧТОЖЕНО:</span><b>{run.kills.toLocaleString('ru-RU')}</b></div>
    {endless && bonusFish > 0 && <p className="feather-fish-banner"><Fish size={17}/> Собранные перья обменяны на рыбок: {run.feathers.toLocaleString('ru-RU')} перьев → <b>+{bonusFish}</b></p>}
    <div className="results-grid">
      {endless
        ? <>
          <Stat icon={<Timer/>} label="Продержался" value={`${minutes}:${seconds.toString().padStart(2, '0')}`}/>
          <Stat icon={<ChevronUp/>} label="Достигнутый уровень" value={String(level)}/>
          <Stat icon={<Swords/>} label="Нанесено урона" value={Math.round(run.damage).toLocaleString('ru-RU')}/>
          <Stat icon={<HeartCrack/>} label="Получено урона" value={Math.round(run.taken).toLocaleString('ru-RU')}/>
          <Stat icon={<Feather/>} label="Собрано перьев" value={run.feathers.toLocaleString('ru-RU')}/>
          <Stat icon={<Swords/>} label="Любимое оружие" value={favoriteWeapon ? WEAPONS[favoriteWeapon as keyof typeof WEAPONS].name : 'Пистолет'}/>
        </>
        : <>
          <Stat icon={<Trophy/>} label="Достигнутая волна" value={`${run.wave} / 20`}/>
          <Stat icon={<Clock/>} label="Время забега" value={`${minutes}:${seconds.toString().padStart(2, '0')}`}/>
          <Stat icon={<Swords/>} label="Нанесено урона" value={Math.round(run.damage).toLocaleString('ru-RU')}/>
          <Stat icon={<HeartCrack/>} label="Получено урона" value={Math.round(run.taken).toLocaleString('ru-RU')}/>
          <Stat icon={<Feather/>} label="Собрано перьев" value={run.feathers.toLocaleString('ru-RU')}/>
          <Stat icon={<Swords/>} label="Любимое оружие" value={favoriteWeapon ? WEAPONS[favoriteWeapon as keyof typeof WEAPONS].name : 'Пистолет'}/>
        </>}
    </div>
    {relics && relics.length > 0 && <div className="relic-strip results-relics">{relics.map(id => <span key={id}>{RELIC_MAP[id]?.name ?? id}</span>)}</div>}
    <div className="results-actions"><button className="button button-primary" onClick={onRestart}><RotateCcw size={19}/> Ещё забег</button><button className="button button-secondary" onClick={onMenu}><Home size={19}/> Главное меню</button></div>
  </div></div>
}
function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="result-stat"><span>{icon}{label}</span><b>{value}</b></div> }
