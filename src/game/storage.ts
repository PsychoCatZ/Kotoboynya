import type { GameMode, Settings, WeaponId, ItemId } from './types'
import { EMPTY_META_BONUSES, META_TALENTS } from './content/meta'
import type { MetaBonuses } from './content/meta'
import { ENDLESS_DIFFICULTIES } from './content/difficulty'
import type { EndlessDifficulty } from './content/difficulty'

export interface CampaignRecords {
  bestKills: number; maxWave: number; runs: number; totalKills: number
  bestTime: number; victories: number
  /** Highest campaign difficulty unlocked (1 = normal, 2 = hard, 3 = hardcore). */
  unlocked: number
}

export interface EndlessRecords {
  bestTime: number; bestKills: number; bestLevel: number; runs: number; totalKills: number
}

export interface MetaState {
  fish: number
  talents: Record<string, number>
}

export interface HistoryEntry {
  mode: GameMode
  difficulty?: EndlessDifficulty
  elapsed: number
  kills: number
  level: number
  wave: number
  victory: boolean
  date: number
}

export interface SavedProgress {
  campaign: CampaignRecords
  endless: Record<EndlessDifficulty, EndlessRecords>
  meta: MetaState
  history: HistoryEntry[]
}

const PROGRESS_KEY = 'kotoboynya.progress.v2'
const SETTINGS_KEY = 'kotoboynya.settings.v1'

export const DEFAULT_SETTINGS: Settings = { master: 0.65, music: 0.25, effects: 0.7, damageNumbers: true, screenShake: true }

function defaultEndless(): Record<EndlessDifficulty, EndlessRecords> {
  return {
    catostrophe: { bestTime: 0, bestKills: 0, bestLevel: 0, runs: 0, totalKills: 0 },
    normal: { bestTime: 0, bestKills: 0, bestLevel: 0, runs: 0, totalKills: 0 },
    relax: { bestTime: 0, bestKills: 0, bestLevel: 0, runs: 0, totalKills: 0 },
  }
}

const DEFAULT_PROGRESS: SavedProgress = {
  campaign: { bestKills: 0, maxWave: 0, runs: 0, totalKills: 0, bestTime: 0, victories: 0, unlocked: 1 },
  endless: defaultEndless(),
  meta: { fish: 0, talents: {} },
  history: [],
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

function readEndless(raw: unknown): Record<EndlessDifficulty, EndlessRecords> {
  const next = defaultEndless()
  if (!raw || typeof raw !== 'object') return next
  const record = raw as Record<string, unknown>
  for (const id of Object.keys(ENDLESS_DIFFICULTIES) as EndlessDifficulty[]) {
    const value = record[id]
    // Old shape: a single flat EndlessRecords object — treat it as the classic difficulty.
    if (value && typeof value === 'object' && typeof (value as EndlessRecords).bestTime === 'number') {
      next[id] = { ...next[id], ...(value as EndlessRecords) }
    } else if (typeof value === 'object' && value) {
      next[id] = { ...next[id], ...(value as EndlessRecords) }
    }
  }
  // Migration: progress saved before difficulties existed (flat object with bestTime).
  if (typeof record.bestTime === 'number' && !record.normal) {
    next.normal = { ...next.normal, ...(record as unknown as EndlessRecords) }
  }
  return next
}

export function loadProgress(): SavedProgress {
  const saved = readJson<SavedProgress>(PROGRESS_KEY)
  return {
    campaign: { ...DEFAULT_PROGRESS.campaign, ...readLegacyCampaign(), ...saved?.campaign },
    endless: readEndless(saved?.endless),
    meta: { ...DEFAULT_PROGRESS.meta, ...saved?.meta },
    history: Array.isArray(saved?.history) ? saved!.history.slice(0, 10) : [],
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

export function recordRun(progress: SavedProgress, mode: GameMode, result: { kills: number; wave: number; elapsed: number; victory: boolean; level: number; difficulty?: EndlessDifficulty }): SavedProgress {
  const next: SavedProgress = {
    campaign: { ...progress.campaign },
    endless: { ...progress.endless, [result.difficulty ?? 'normal']: { ...progress.endless[result.difficulty ?? 'normal'] } },
    meta: { fish: progress.meta.fish, talents: { ...progress.meta.talents } },
    history: [...progress.history],
  }
  if (mode === 'campaign') {
    next.campaign.bestKills = Math.max(next.campaign.bestKills, result.kills)
    next.campaign.maxWave = Math.max(next.campaign.maxWave, result.wave)
    next.campaign.runs += 1
    next.campaign.totalKills += result.kills
    next.campaign.bestTime = Math.max(next.campaign.bestTime, result.elapsed)
    next.campaign.victories += result.victory ? 1 : 0
  } else {
    const key = result.difficulty ?? 'normal'
    const records = next.endless[key]
    next.endless[key] = {
      bestTime: Math.max(records.bestTime, result.elapsed),
      bestKills: Math.max(records.bestKills, result.kills),
      bestLevel: Math.max(records.bestLevel, result.level),
      runs: records.runs + 1,
      totalKills: records.totalKills + result.kills,
    }
  }
  next.history.unshift({ mode, difficulty: result.difficulty, elapsed: result.elapsed, kills: result.kills, level: result.level, wave: result.wave, victory: result.victory, date: Date.now() })
  next.history = next.history.slice(0, 10)
  return next
}

// Fish earned per run: campaign pays for waves, endless pays for surviving longer.
// Endless reward scales with the chosen difficulty.
export function metaReward(mode: GameMode, kills: number, wave: number, victory: boolean, difficulty?: EndlessDifficulty) {
  const waveScore = mode === 'campaign' ? wave * 2 : wave * 1.5
  const fishMul = mode === 'endless' && difficulty ? ENDLESS_DIFFICULTIES[difficulty].fishMul : 1
  return Math.round((waveScore + kills / 25 + (victory ? 25 : 0)) * fishMul)
}

// Collected feathers convert into bonus fish at the end of an endless run.
export function featherReward(feathers: number, difficulty: EndlessDifficulty) {
  return Math.floor(feathers / ENDLESS_DIFFICULTIES[difficulty].feathersPerFish)
}

// Saved Уткарубка build presets (three slots), kept in localStorage.
export interface LoadoutPreset {
  weapons: WeaponId[]
  items: ItemId[]
  trainings: string[]
}

const LOADOUTS_KEY = 'kotoboynya.loadouts.v1'

export function loadLoadoutPresets(): (LoadoutPreset | null)[] {
  const raw = readJson<(LoadoutPreset | null)[]>(LOADOUTS_KEY)
  return [0, 1, 2].map(i => raw?.[i] ?? null)
}

export function saveLoadoutPreset(slot: number, preset: LoadoutPreset) {
  if (slot < 0 || slot > 2) return
  const next = loadLoadoutPresets()
  next[slot] = preset
  writeJson(LOADOUTS_KEY, next)
}
