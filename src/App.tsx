import { useCallback, useEffect, useState } from 'react'
import { MainMenu } from './components/MainMenu'
import { GameScreen } from './components/GameScreen'
import { SettingsModal } from './components/SettingsModal'
import { Loadout } from './components/Loadout'
import { loadSettings, loadProgress, saveSettings, saveProgress, recordRun, metaReward, featherReward } from './game/storage'
import type { SavedProgress } from './game/storage'
import { ENDLESS_DIFFICULTIES, CAMPAIGN_DIFFICULTY_ORDER } from './game/content/difficulty'
import type { EndlessDifficulty, CampaignDifficulty } from './game/content/difficulty'
import type { ArenaId } from './game/content/arenas'
import { uiGamepad } from './game/uiGamepad'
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
  const [campaignDifficulty, setCampaignDifficulty] = useState<CampaignDifficulty>('normal')
  const [endlessArena, setEndlessArena] = useState<'random' | ArenaId>('random')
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

  // Full gamepad navigation across all DOM screens (menus, settings, loadout...).
  useEffect(() => {
    uiGamepad.start()
    return () => uiGamepad.stop()
  }, [])

  const handleRunEnd = useCallback((run: RunStats, level: number) => {
    setProgress(previous => {
      const next = recordRun(previous, run.mode, { kills: run.kills, wave: run.wave, elapsed: run.elapsed, victory: run.victory, level, difficulty: run.difficulty })
      // Beating 20 waves unlocks the next campaign difficulty.
      if (run.mode === 'campaign' && run.victory) {
        const idx = CAMPAIGN_DIFFICULTY_ORDER.indexOf(run.campaignDifficulty ?? 'normal')
        next.campaign.unlocked = Math.max(next.campaign.unlocked, Math.min(3, idx + 2))
      }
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
      campaignDifficulty={campaignDifficulty}
      onCampaignDifficulty={setCampaignDifficulty}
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
      arena={endlessArena}
      onArena={setEndlessArena}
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
      campaignDifficulty={campaignDifficulty}
      endlessArena={endlessArena}
      onSettings={() => setSettingsOpen(true)}
      onMenu={() => setScreen('menu')}
      onRestart={mode === 'campaign' ? playCampaign : openLoadout}
      onRunRecorded={handleRunEnd}
    />}
    {settingsOpen && <SettingsModal settings={settings} onChange={updateSettings} onClose={() => setSettingsOpen(false)} />}
  </>
}
