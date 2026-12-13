import type { ArenaId, Obstacle, ObstacleKind } from '../types'

export type { ArenaId }

export interface ArenaPalette {
  ground: string
  grid: string
  tuft: string
  border: string
  borderDash: string
  vignette: string
}

export interface ArenaTheme {
  id: ArenaId
  name: string
  tagline: string
  palette: ArenaPalette
  obstacles: { kind: ObstacleKind; count: number }
  decor: 'flowers' | 'pebbles' | 'beds' | 'mixed' | 'icy'
}

export const ARENAS: Record<ArenaId, ArenaTheme> = {
  yard: {
    id: 'yard',
    name: 'Родной двор',
    tagline: 'Обычный двор. Обычная бойня.',
    palette: { ground: '#304b3b', grid: 'rgba(166,193,132,.075)', tuft: 'rgba(160,188,116,.19)', border: '#182d25', borderDash: '#79915c', vignette: 'rgba(9,18,15,.38)' },
    obstacles: { kind: 'rock', count: 14 },
    decor: 'flowers',
  },
  forest: {
    id: 'forest',
    name: 'Лесополоса',
    tagline: 'Деревья держат удар. Утки — нет.',
    palette: { ground: '#27402f', grid: 'rgba(140,190,140,.06)', tuft: 'rgba(120,170,110,.16)', border: '#142818', borderDash: '#5f8558', vignette: 'rgba(7,15,10,.44)' },
    obstacles: { kind: 'tree', count: 24 },
    decor: 'mixed',
  },
  wasteland: {
    id: 'wasteland',
    name: 'Пустырь',
    tagline: 'Ничего не растёт. Кроме волн уток.',
    palette: { ground: '#4a4432', grid: 'rgba(200,180,120,.06)', tuft: 'rgba(190,170,110,.14)', border: '#241f14', borderDash: '#8a7c4e', vignette: 'rgba(18,14,6,.4)' },
    obstacles: { kind: 'rock', count: 22 },
    decor: 'pebbles',
  },
  dacha: {
    id: 'dacha',
    name: 'Дача',
    tagline: 'Утки спросили урожай. Кот ответил.',
    palette: { ground: '#3c5236', grid: 'rgba(170,200,120,.07)', tuft: 'rgba(170,195,120,.18)', border: '#1b2a18', borderDash: '#7d9455', vignette: 'rgba(10,18,10,.38)' },
    obstacles: { kind: 'tree', count: 18 },
    decor: 'beds',
  },
  desert: {
    id: 'desert',
    name: 'Пустыня',
    tagline: 'Барханы молчат. Перекати-поле — нет.',
    palette: { ground: '#6d5a35', grid: 'rgba(230,205,140,.06)', tuft: 'rgba(215,190,125,.16)', border: '#2c2312', borderDash: '#a98f52', vignette: 'rgba(24,17,6,.42)' },
    obstacles: { kind: 'dune', count: 20 },
    decor: 'mixed',
  },
  winter: {
    id: 'winter',
    name: 'Морозный двор',
    tagline: 'Сугробы по пушистый живот. Утки не мёрзнут.',
    palette: { ground: '#3e4c59', grid: 'rgba(190,215,240,.06)', tuft: 'rgba(200,220,245,.14)', border: '#1c242e', borderDash: '#8fa8c4', vignette: 'rgba(10,14,22,.42)' },
    obstacles: { kind: 'drift', count: 18 },
    decor: 'icy',
  },
}

export const ARENA_ORDER: ArenaId[] = ['yard', 'forest', 'wasteland', 'dacha', 'desert', 'winter']

export interface DecorItem { x: number; y: number; kind: 'flower' | 'pebble' | 'bed' | 'tuft' | 'ice' | 'snowpile'; seed: number }

// Deterministic per-run arena layout: same seed = same arena.
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const TREE_R = 15
const ROCK_MIN = 17
const ROCK_MAX = 38
const BUSH_R = 26
const DUNE_MIN = 34
const DUNE_MAX = 62
const DRIFT_MIN = 26
const DRIFT_MAX = 46

function mixObstacleKinds(theme: ArenaTheme, rng: () => number): ObstacleKind[] {
  const kinds: ObstacleKind[] = []
  const count = theme.obstacles.count
  if (theme.id === 'yard') {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.65 ? 'rock' : 'bush')
  } else if (theme.id === 'forest') {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.7 ? 'tree' : 'bush')
  } else if (theme.id === 'wasteland') {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.8 ? 'rock' : 'bush')
  } else if (theme.id === 'desert') {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.62 ? 'dune' : 'tumbleweed')
  } else if (theme.id === 'winter') {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.55 ? 'drift' : rng() < 0.6 ? 'rock' : 'bush')
  } else {
    for (let i = 0; i < count; i++) kinds.push(rng() < 0.5 ? 'tree' : rng() < 0.6 ? 'rock' : 'bush')
  }
  return kinds
}

export function generateArena(id: ArenaId, seed: number): { obstacles: Obstacle[]; decor: DecorItem[] } {
  const theme = ARENAS[id]
  const rng = mulberry32(seed)
  const obstacles: Obstacle[] = []
  const kinds = mixObstacleKinds(theme, rng)
  const margin = 90
  for (const kind of kinds) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = margin + rng() * (2200 - margin * 2)
      const y = margin + rng() * (1400 - margin * 2)
      const r = kind === 'tree' ? TREE_R : kind === 'bush' || kind === 'tumbleweed' ? BUSH_R
        : kind === 'dune' ? DUNE_MIN + rng() * (DUNE_MAX - DUNE_MIN)
        : kind === 'drift' ? DRIFT_MIN + rng() * (DRIFT_MAX - DRIFT_MIN)
        : ROCK_MIN + rng() * (ROCK_MAX - ROCK_MIN)
      // Keep the cat's starting ground clear and give obstacles breathing room.
      if (Math.hypot(x - 1100, y - 700) < 320) continue
      if (obstacles.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + 46)) continue
      obstacles.push({ kind, x, y, r, seed: rng(), blocks: kind !== 'bush' && kind !== 'tumbleweed' })
      break
    }
  }
  const decor: DecorItem[] = []
  const decorCount = theme.decor === 'beds' ? 26 : 40
  for (let i = 0; i < decorCount; i++) {
    const x = 40 + rng() * (2200 - 80)
    const y = 40 + rng() * (1400 - 80)
    const kind = theme.decor === 'flowers' ? (rng() < 0.7 ? 'flower' : 'tuft')
      : theme.decor === 'pebbles' ? (rng() < 0.75 ? 'pebble' : 'tuft')
      : theme.decor === 'beds' ? (rng() < 0.45 ? 'bed' : rng() < 0.6 ? 'flower' : 'tuft')
      : theme.decor === 'icy' ? (rng() < 0.4 ? 'ice' : rng() < 0.7 ? 'snowpile' : 'pebble')
      : (rng() < 0.4 ? 'flower' : rng() < 0.7 ? 'pebble' : 'tuft')
    decor.push({ x, y, kind, seed: rng() })
  }
  // Garden beds are laid out in rows for the dacha theme.
  if (theme.decor === 'beds') {
    decor.length = 0
    for (let row = 0; row < 4; row++) {
      const y = 220 + row * 280 + (rng() - 0.5) * 40
      for (let col = 0; col < 4; col++) {
        const x = 320 + col * 480 + (rng() - 0.5) * 90
        decor.push({ x, y, kind: 'bed', seed: rng() })
        decor.push({ x: x + 60 + rng() * 200, y: y + 40 + rng() * 160, kind: rng() < 0.5 ? 'flower' : 'tuft', seed: rng() })
      }
    }
  }
  return { obstacles, decor }
}
