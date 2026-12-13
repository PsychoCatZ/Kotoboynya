import { useCallback, useEffect, useState } from 'react'
import { MainMenu } from './components/MainMenu'
import { GameScreen } from './components/GameScreen'
import { SettingsModal } from './components/SettingsModal'
import { Loadout } from './components/Loadout'
import { loadSettings, loadProgress, saveSettings, saveProgress, recordRun, metaReward, featherReward } from './game/storage'
import type { SavedProgress } from './game/storage'
import { ENDLESS_DIFFICULTIES } from './game/content/difficulty'
import type { EndlessDifficulty } from './game/content/difficulty'
import type { GameMode, ItemId, RunStats, Settings, WeaponId } from './game/types'
import './App.css'

type Screen = 'menu' | 'loadout' | 'game'

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [mode, setMode] = useState<GameMode>('campaign')
  const [runId, setRunId] = useState(0)
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [progress, setProgress] = useState<SavedProgress>(loadProgress)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [difficulty, setDifficulty] = useState<EndlessDifficulty>('normal')
  const [loadout, setLoadout] = useState<{ weapons: WeaponId[]; items: ItemId[]; trainings: string[] }>({ weapons: [], items: [], trainings: [] })

  const playCampaign = useCallback(() => { setMode('campaign'); setRunId(id => id + 1); setScreen('game') }, [])
  const openLoadout = useCallback(() => { setMode('endless'); setScreen('loadout') }, [])
  const beginEndless = useCallback((loadout: { weapons: WeaponId[]; items: ItemId[]; trainings: string[] }) => {
    setLoadout(loadout)
    setRunId(id => id + 1)
    setScreen('game')
  }, [])

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (screen === 'menu' && e.code === 'Enter' && !settingsOpen && !exitOpen) playCampaign()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [screen, settingsOpen, exitOpen, playCampaign])

  const updateSettings = (next: Settings) => { setSettings(next); saveSettings(next) }

  const handleRunEnd = useCallback((run: RunStats, level: number) => {
    setProgress(previous => {
      const next = recordRun(previous, run.mode, { kills: run.kills, wave: run.wave, elapsed: run.elapsed, victory: run.victory, level, difficulty: run.difficulty })
      let fish = metaReward(run.mode, run.kills, run.wave, run.victory, run.difficulty)
      if (run.mode === 'endless' && run.difficulty) fish += featherReward(run.feathers, run.difficulty)
      next.meta.fish += fish
      saveProgress(next)
      return next
    })
  }, [])

  return <>
    {screen === 'menu' && <MainMenu
      progress={progress}
      onPlay={playCampaign}
      onEndless={openLoadout}
      onSettings={() => setSettingsOpen(true)}
      onExit={() => setExitOpen(true)}
      exitOpen={exitOpen}
      onCloseExit={() => setExitOpen(false)}
    />}
    {screen === 'loadout' && <Loadout
      difficulty={difficulty}
      onDifficulty={setDifficulty}
      capital={ENDLESS_DIFFICULTIES[difficulty].capital + (progress.meta.talents.lunchbox ?? 0) * 25}
      onBegin={beginEndless}
      onBack={() => setScreen('menu')}
    />}
    {screen === 'game' && <GameScreen
      key={runId}
      mode={mode}
      settings={settings}
      meta={progress.meta}
      progress={progress}
      loadout={loadout}
      endlessDifficulty={difficulty}
      onSettings={() => setSettingsOpen(true)}
      onMenu={() => setScreen('menu')}
      onRestart={mode === 'campaign' ? playCampaign : openLoadout}
      onRunRecorded={handleRunEnd}
    />}
    {settingsOpen && <SettingsModal settings={settings} onChange={updateSettings} onClose={() => setSettingsOpen(false)} />}
  </>
}
