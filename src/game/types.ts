export type Phase = 'menu' | 'playing' | 'levelUp' | 'relic' | 'waveEnd' | 'shop' | 'results'
export type GameMode = 'campaign' | 'endless'
export type EnemyKind = 'normal' | 'fast' | 'fat' | 'helmet' | 'shooter' | 'bomber' | 'elite' | 'boss' | 'miniboss'
export type WeaponId = 'pistol' | 'claws' | 'shotgun' | 'rifle' | 'laser' | 'sardine' | 'yarn' | 'scratcher' | 'bat' | 'shovel'
export type ItemId = 'fish' | 'box' | 'catnip' | 'slipper' | 'vacuum' | 'laserDot' | 'valerian' | 'ninthLife' | 'thermos' | 'pillow'
export type Rarity = 'common' | 'good' | 'rare' | 'epic'
export type ArenaId = 'yard' | 'forest' | 'wasteland' | 'dacha' | 'desert' | 'winter'
export type ObstacleKind = 'rock' | 'tree' | 'bush' | 'dune' | 'tumbleweed' | 'drift'

export interface Stats {
  maxHp: number
  damage: number
  attackSpeed: number
  speed: number
  armor: number
  crit: number
  critDamage: number
  pickup: number
  dodge: number
  regen: number
  projectiles: number
  projectileSpeed: number
  attackSize: number
  xpGain: number
  lifeOnKill: number
  pierceBonus: number
  knockbackMul: number
  rage: boolean
}

export interface Player {
  x: number; y: number; vx: number; vy: number; r: number
  hp: number; level: number; xp: number; xpNext: number
  invulnerable: number; aim: number; walk: number; ninthLives: number
  rageTimer: number
  /** Dash (dodge roll): cooldown, active time and dash velocity. */
  dashCd: number; dashTime: number; dashX: number; dashY: number
  stats: Stats
}

export interface Obstacle {
  kind: ObstacleKind
  x: number; y: number; r: number
  seed: number
  blocks: boolean
}

export interface Enemy {
  active: boolean; id: number; kind: EnemyKind
  x: number; y: number; vx: number; vy: number; r: number
  hp: number; maxHp: number; speed: number; damage: number
  armor: number; reward: number; xp: number; hitFlash: number
  attackCd: number; state: number; stateTime: number; phase: number
  angle: number; seed: number; elite: boolean
  /** Boss variant: 0 = final Мегаутка, 1–3 = mini-bosses. */
  variant: number
}

export interface Projectile {
  active: boolean; team: 'player' | 'enemy'; kind: string
  x: number; y: number; px: number; py: number; vx: number; vy: number
  r: number; damage: number; life: number; pierce: number; color: string
  aoe: number; bounces: number; lastHit: number; crit: boolean; source?: WeaponId
}

export interface Feather {
  active: boolean; x: number; y: number; vx: number; vy: number
  value: number; life: number; phase: number
}

export interface Particle {
  active: boolean; x: number; y: number; vx: number; vy: number
  life: number; maxLife: number; size: number; color: string; text?: string
  kind: 'dot' | 'ring' | 'spark'
  angle: number
}

export interface Decal {
  active: boolean; x: number; y: number; r: number; life: number; maxLife: number; color: string
}

export interface WeaponState {
  id: WeaponId; level: number; cooldown: number; angle: number; damageDone: number; flash: number
}

export interface RunStats {
  kills: number; damage: number; taken: number; feathers: number
  elapsed: number; wave: number; victory: boolean
  mode: GameMode
  difficulty?: import('./content/difficulty').EndlessDifficulty
  campaignDifficulty?: import('./content/difficulty').CampaignDifficulty
}

export interface Snapshot {
  hp: number; maxHp: number; level: number; xp: number; xpNext: number
  wave: number; time: number; feathers: number; kills: number
  enemies: number; weapons: WeaponState[]; bossHp: number; bossMaxHp: number
  bossName: string
  dashCd: number
  paused: boolean; fps: number
  mode: GameMode
  weather: import('./content/weather').WeatherType
}

export interface Settings {
  master: number; music: number; effects: number
  damageNumbers: boolean; screenShake: boolean
}

export interface Offer {
  key: string; type: 'weapon' | 'item' | 'stat'
  id: WeaponId | ItemId | string; name: string; description: string
  price: number; rarity: Rarity; level?: number; sold: boolean
}

export interface LoadoutEntry {
  type: 'weapon' | 'item' | 'stat'
  id: string
  count: number
}
