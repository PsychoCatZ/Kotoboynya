import type { GameMode, Settings } from './types'
import { EMPTY_META_BONUSES, META_TALENTS } from './content/meta'
import type { MetaBonuses } from './content/meta'

export interface CampaignRecords {
  bestKills: number; maxWave: number; runs: number; totalKills: number
  bestTime: number; victories: number
}

export interface EndlessRecords {
  bestTime: number; bestKills: number; bestLevel: number; runs: number; totalKills: number
}

export interface MetaState {
  fish: number
  talents: Record<string, number>
}

export interface SavedProgress {
  campaign: CampaignRecords
  endless: EndlessRecords
  meta: MetaState
}

const PROGRESS_KEY = 'kotoboynya.progress.v2'
const SETTINGS_KEY = 'kotoboynya.settings.v1'

export const DEFAULT_SETTINGS: Settings = { master: 0.65, music: 0.25, effects: 0.7, damageNumbers: true, screenShake: true }

const DEFAULT_PROGRESS: SavedProgress = {
  campaign: { bestKills: 0, maxWave: 0, runs: 0, totalKills: 0, bestTime: 0, victories: 0 },
  endless: { bestTime: 0, bestKills: 0, bestLevel: 0, runs: 0, totalKills: 0 },
  meta: { fish: 0, talents: {} },
}

function readJson<T>(key: string): Partial<T> | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as Partial<T> : null
  } catch { return null }
}

function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* local-only fallback */ }
}

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...readJson<Settings>(SETTINGS_KEY) }
}
export function saveSettings(settings: Settings) { writeJson(SETTINGS_KEY, settings) }

// Legacy v1 stats (campaign-only) feed the new campaign records so nobody loses progress.
function readLegacyCampaign(): Partial<CampaignRecords> {
  return readJson<CampaignRecords>('kotoboynya.stats.v1') ?? {}
}

export function loadProgress(): SavedProgress {
  const saved = readJson<SavedProgress>(PROGRESS_KEY)
  return {
    campaign: { ...DEFAULT_PROGRESS.campaign, ...readLegacyCampaign(), ...saved?.campaign },
    endless: { ...DEFAULT_PROGRESS.endless, ...saved?.endless },
    meta: { ...DEFAULT_PROGRESS.meta, ...saved?.meta },
  }
}
export function saveProgress(progress: SavedProgress) { writeJson(PROGRESS_KEY, progress) }

export function metaBonuses(talents: Record<string, number>): MetaBonuses {
  const bonuses: MetaBonuses = { ...EMPTY_META_BONUSES }
  for (const talent of META_TALENTS) {
    const rank = Math.min(talent.maxRank, talents[talent.id] ?? 0)
    if (rank <= 0) continue
    talent.apply(bonuses, rank)
  }
  return bonuses
}

export function recordRun(progress: SavedProgress, mode: GameMode, result: { kills: number; wave: number; elapsed: number; victory: boolean; level: number }): SavedProgress {
  const next: SavedProgress = {
    campaign: { ...progress.campaign },
    endless: { ...progress.endless },
    meta: { fish: progress.meta.fish, talents: { ...progress.meta.talents } },
  }
  if (mode === 'campaign') {
    next.campaign.bestKills = Math.max(next.campaign.bestKills, result.kills)
    next.campaign.maxWave = Math.max(next.campaign.maxWave, result.wave)
    next.campaign.runs += 1
    next.campaign.totalKills += result.kills
    next.campaign.bestTime = Math.max(next.campaign.bestTime, result.elapsed)
    next.campaign.victories += result.victory ? 1 : 0
  } else {
    next.endless.bestTime = Math.max(next.endless.bestTime, result.elapsed)
    next.endless.bestKills = Math.max(next.endless.bestKills, result.kills)
    next.endless.bestLevel = Math.max(next.endless.bestLevel, result.level)
    next.endless.runs += 1
    next.endless.totalKills += result.kills
  }
  return next
}

// Fish earned per run: campaign pays for waves, endless pays for surviving longer.
export function metaReward(mode: GameMode, kills: number, wave: number, victory: boolean) {
  const waveScore = mode === 'campaign' ? wave * 2 : wave * 1.5
  return Math.round(waveScore + kills / 25 + (victory ? 25 : 0))
}
