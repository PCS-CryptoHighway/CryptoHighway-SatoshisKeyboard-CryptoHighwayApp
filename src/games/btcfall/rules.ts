// BTC Fall rules — a byte-for-byte port of the CH MergeFall Unity game (1.3 line).
// Every number here was read from the Unity project (prefabs, scene, ScriptableObjects,
// ProjectSettings); none is tuned. The server's consistency check (M4 note 4.4) reads the
// same tables, so this file is pure: no DOM, no time, no randomness beyond the seed.

import { seedHash, unitHash } from '../../sim/hash'

// Tier ladder: two of a tier that touch become one of the next. T9 never merges.
// Unity: Tier.cs TIER_1..TIER_9; prefabs Tier_N_MergeItem; sprites CryptoLogos/*.
export const TIER_COUNT = 9
export const MAX_TIER = 9

export type Tier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export type TierSpec = {
  tier: Tier
  // Logo file key (the art is the identity; the coin name is never written in copy).
  logo: 'pepe' | 'doge' | 'usdt' | 'xrp' | 'neo' | 'sol' | 'eth' | 'btc' | 'pix'
  // Root transform scale. Collider radius 0.5 x scale, mass 2 x scale (MergeItem.Awake).
  scale: number
  // MergeVisual child scale: the 2-unit sprite (2048 px @ 1024 ppu) drawn at 2 x visual x scale.
  visual: number
  // ItemDataSO.tierColor as Unity floats (particles and the selection ring).
  color: readonly [number, number, number]
}

export const TIERS: readonly TierSpec[] = [
  { tier: 1, logo: 'pepe', scale: 0.6, visual: 0.7, color: [0, 1, 0.33333334] },
  { tier: 2, logo: 'doge', scale: 0.8, visual: 0.8, color: [1, 0.88235295, 0] },
  { tier: 3, logo: 'usdt', scale: 0.95, visual: 0.7, color: [0.14901961, 0.6313726, 0.48235294] },
  { tier: 4, logo: 'xrp', scale: 1.15, visual: 0.7, color: [0.56078434, 0.45882353, 1] },
  { tier: 5, logo: 'neo', scale: 1.45, visual: 0.7, color: [0, 1, 0.78431374] },
  { tier: 6, logo: 'sol', scale: 1.8, visual: 0.68, color: [0.8784314, 0.24313726, 0.2627451] },
  { tier: 7, logo: 'eth', scale: 2.2, visual: 0.66, color: [0, 0.63529414, 1] },
  { tier: 8, logo: 'btc', scale: 2.6, visual: 0.66, color: [0.9333334, 0.3529412, 0.003921569] },
  { tier: 9, logo: 'pix', scale: 3.1, visual: 0.66, color: [0.8509804, 0, 1] },
]

export function tierSpec(tier: number): TierSpec {
  const spec = TIERS[tier - 1]
  if (!spec) throw new Error(`btcfall: no tier ${tier}`)
  return spec
}

export const tierRadius = (tier: number) => 0.5 * tierSpec(tier).scale
export const tierMass = (tier: number) => 2 * tierSpec(tier).scale

// Points for the tier that is born (server mergefall.config.ts: TIER_2 = 2 ... TIER_9 = 256).
// Unity submits `nextTier` on every merge and on every burn/sweep removal (tier + 1).
export function tierPoints(bornTier: number): number {
  if (bornTier < 2 || bornTier > 10) return 0
  return 2 ** (bornTier - 1)
}

// Physics (ProjectSettings/Physics2DSettings, TimeManager, BaseMergeItem prefab, scene materials).
export const PHYSICS = {
  gravity: -9.81,
  gravityScale: 2,
  fixedStep: 0.02,
  velocityIterations: 8,
  positionIterations: 3,
  angularDrag: 0.05,
  // No material on the coins: Unity's default friction 0.4, bounciness 0.
  coinFriction: 0.4,
  // SlipperyWall2D on the two side walls: friction 0, bounciness 0. The floor is default.
  wallFriction: 0,
  floorFriction: 0.4,
  restitution: 0,
  // Box2D linear slop and Baumgarte factor, which Unity 2D uses unchanged.
  linearSlop: 0.005,
  baumgarte: 0.2,
} as const

// World layout in Unity units (y up). Camera at z -10, FOV 60 (perspective, so the play plane
// z = 0 shows +/-5.774 vertically around CameraHolder y = 1). The Container's x scale fits the
// screen width: HorizontalScreenScaler, padding 0.5, reference collider width 6.
export const WORLD = {
  cameraY: 1,
  halfHeight: 10 * Math.tan((60 / 2) * (Math.PI / 180)),
  containerY: -0.3,
  boxScaleX: 0.65,
  boxScaleY: 0.7,
  boxSprite: { w: 10.24, h: 15.36 },
  // Side walls (BoxColl/LeftHitbox, RightHitbox): local (+/-3.8, -0.8), size 0.5 x 8.930582.
  wall: { x: 3.8, y: -0.8, w: 0.5, h: 8.930582 },
  // Floor (BottomHitbox): local (0, -5.1), size 9 x 0.5.
  floor: { y: -5.1, w: 9, h: 0.5 },
  // CapacitySensor: local (0, 4.35), scale (8, 0.2); unit box collider.
  sensor: { y: 4.35, w: 8, h: 0.2, waitS: 0.2, gameOverS: 2 },
  // SpawnTransform: local (0, 5.35); LeftPoint/RightPoint +/-3.9 under it.
  spawn: { y: 5.35, pointX: 3.9 },
  // Area (initial dump bounds): local (0, -1), collider offset (0, 0.7960152), size 6 x 4.59203, padding 0.25.
  area: { y: -1, offsetY: 0.7960152, w: 6, h: 4.59203, padding: 0.25 },
  // OutOfContainer: root object at y -5, scale (20, 1). Any dropped coin entering it ends the run.
  outY: -5,
  outH: 1,
  scaler: { padding: 0.5, referenceWidth: 6 },
} as const

// Timings (scene and prefab values; the scene overrides the 1.5 s code default with 0.65 s).
export const TIMING = {
  nextItemS: 0.65,
  spawnTweenS: 0.25,
  mergeTweenS: 0.1,
  dumpDelayS: 0.02,
  dumpCount: 12,
  powerCooldownS: 5,
  powerResumeS: 0.2,
  collisionSoundCooldownS: 0.2,
  collisionSoundMinSpeed: 6,
} as const

// Container x scale for a canvas aspect (width / height), as Unity computes it for the screen.
export function containerScaleX(aspect: number): number {
  const frustumHeight = 2 * WORLD.halfHeight
  const screenWidth = frustumHeight * aspect
  return (screenWidth - WORLD.scaler.padding) / WORLD.scaler.referenceWidth
}

// Static geometry for one container scale, in world units.
export type Layout = {
  scaleX: number
  wallInnerX: number
  wallOuterX: number
  wallTop: number
  wallBottom: number
  floorTop: number
  floorBottom: number
  floorHalfW: number
  sensorY: number
  sensorHalfW: number
  sensorHalfH: number
  spawnY: number
  spawnPointX: number
  areaMinX: number
  areaMaxX: number
  areaMinY: number
  areaMaxY: number
  outTop: number
  boxCenterY: number
  boxW: number
  boxH: number
}

export function layoutFor(aspect: number): Layout {
  const sx = containerScaleX(aspect)
  const bx = WORLD.boxScaleX * sx
  const by = WORLD.boxScaleY
  const cy = WORLD.containerY
  const wallCenterX = WORLD.wall.x * bx
  const wallHalfW = (WORLD.wall.w / 2) * bx
  const wallCenterY = WORLD.wall.y * by + cy
  const wallHalfH = (WORLD.wall.h / 2) * by
  const floorCenterY = WORLD.floor.y * by + cy
  const floorHalfH = (WORLD.floor.h / 2) * by
  const areaCenterY = (WORLD.area.y + WORLD.area.offsetY) * by + cy
  return {
    scaleX: sx,
    wallInnerX: wallCenterX - wallHalfW,
    wallOuterX: wallCenterX + wallHalfW,
    wallTop: wallCenterY + wallHalfH,
    wallBottom: wallCenterY - wallHalfH,
    floorTop: floorCenterY + floorHalfH,
    floorBottom: floorCenterY - floorHalfH,
    floorHalfW: (WORLD.floor.w / 2) * bx,
    sensorY: WORLD.sensor.y * by + cy,
    sensorHalfW: (WORLD.sensor.w / 2) * bx,
    sensorHalfH: (WORLD.sensor.h / 2) * by,
    spawnY: WORLD.spawn.y * by + cy,
    spawnPointX: WORLD.spawn.pointX * bx,
    areaMinX: -(WORLD.area.w / 2) * bx + WORLD.area.padding,
    areaMaxX: (WORLD.area.w / 2) * bx - WORLD.area.padding,
    areaMinY: areaCenterY - (WORLD.area.h / 2) * by + WORLD.area.padding,
    areaMaxY: areaCenterY + (WORLD.area.h / 2) * by - WORLD.area.padding,
    outTop: WORLD.outY + WORLD.outH / 2,
    boxCenterY: cy,
    boxW: WORLD.boxSprite.w * bx,
    boxH: WORLD.boxSprite.h * by,
  }
}

// Droppable tiers and weights (EvolutionItem.asset spawnableItemDataList): T1 5, T2 3, T3 2.
export const DROP_WEIGHTS: readonly (readonly [Tier, number])[] = [
  [1, 5],
  [2, 3],
  [3, 2],
]

// Opening dump (scene SpawnManager.startingItemDataList): T1 4, T2 3, T3 2, T4 1; 12 coins.
export const DUMP_WEIGHTS: readonly (readonly [Tier, number])[] = [
  [1, 4],
  [2, 3],
  [3, 2],
  [4, 1],
]

function weighted(weights: readonly (readonly [Tier, number])[], u: number): Tier {
  const total = weights.reduce((sum, [, w]) => sum + w, 0)
  let r = Math.floor(u * total)
  for (const [tier, w] of weights) {
    r -= w
    if (r < 0) return tier
  }
  return weights[0]![0]
}

// The seed is the server's (M4 note 4.4). Unity used UnityEngine.Random; the seeded sequence
// is what makes the move ledger checkable. Both sides compute the same function:
//   u = unitHash(seedHash(`${seed}:drop`), i)        -> weighted 5/3/2 over T1..T3
//   u = unitHash(seedHash(`${seed}:dump`), j)        -> weighted 4/3/2/1 over T1..T4, j < 12
// (seedHash = FNV-1a 32, unitHash = murmur3 finalizer; both in src/sim/hash.ts.)
export function spawnTier(seed: string, index: number): Tier {
  return weighted(DROP_WEIGHTS, unitHash(seedHash(`${seed}:drop`), index))
}

export function dumpTier(seed: string, index: number): Tier {
  return weighted(DUMP_WEIGHTS, unitHash(seedHash(`${seed}:dump`), index))
}

// Where an opening coin lands and how it is turned (SpawnManager.SpawnSingleItem: random x, y in
// the padded Area bounds and a random angle). Seeded so a run is reproducible on this device.
export function dumpPlacement(seed: string, index: number, layout: Layout): { x: number; y: number; angle: number } {
  const h = seedHash(`${seed}:pos`)
  const ux = unitHash(h, index * 3)
  const uy = unitHash(h, index * 3 + 1)
  const ua = unitHash(h, index * 3 + 2)
  return {
    x: layout.areaMinX + (layout.areaMaxX - layout.areaMinX) * ux,
    y: layout.areaMinY + (layout.areaMaxY - layout.areaMinY) * uy,
    angle: ua * Math.PI * 2,
  }
}

export function dumpTiers(seed: string): Tier[] {
  return Array.from({ length: TIMING.dumpCount }, (_, j) => dumpTier(seed, j))
}

// The four powers (PowerUpManager + PowerUpSO subclasses). Stock is a CH account item
// (/users/{uid}/items/game/mergefall); the client never invents stock.
export type PowerId = 'TOKEN_BURN' | 'PUMP_IT' | 'P2P_SWAP' | 'DUST_SWEEP'

export const POWERS: readonly { id: PowerId; targets: 0 | 1 | 2 }[] = [
  { id: 'TOKEN_BURN', targets: 1 },
  { id: 'PUMP_IT', targets: 1 },
  { id: 'P2P_SWAP', targets: 2 },
  { id: 'DUST_SWEEP', targets: 0 },
]

// DOTween eases used by the coins.
export function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  const x = Math.min(1, Math.max(0, t))
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
}

export function easeInBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  const x = Math.min(1, Math.max(0, t))
  return c3 * x * x * x - c1 * x * x
}

export function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - 2 ** (-10 * t)
}
