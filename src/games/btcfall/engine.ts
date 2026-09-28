// The run: dropper, opening dump, merges, capacity sensor, out-of-box, powers, ledger.
// Mirrors GameManager + SpawnManager + DropperController + MergeResolver + CapacitySensor +
// OutOfContainer + PowerUpManager from the Unity project, on top of physics.ts.
// Pure: the screen feeds it seconds and pointer positions and drains its events.

import { emptyLedger, type Ledger } from './ledger'
import { circleOverlapsRect, liveRadius, makeBody, raycastDown, stepWorld, type Body, type Rect } from './physics'
import {
  MAX_TIER,
  PHYSICS,
  POWERS,
  TIMING,
  WORLD,
  dumpPlacement,
  dumpTier,
  easeOutBack,
  spawnTier,
  tierMass,
  tierPoints,
  tierRadius,
  tierSpec,
  type Layout,
  type PowerId,
  type Tier,
} from './rules'

export type Phase = 'idle' | 'live' | 'over'

export type Anim =
  | { kind: 'spawn'; elapsed: number }
  | { kind: 'merge'; elapsed: number; fromX: number; fromY: number; toX: number; toY: number }

export type Coin = Body & { anim: Anim | null; soundAt: number }

export type EngineEvent =
  | { type: 'spawn' }
  | { type: 'drop' }
  | { type: 'collision'; speed: number }
  | { type: 'merge'; tier: Tier; x: number; y: number }
  | { type: 'burst'; tier: Tier; x: number; y: number }
  | { type: 'score'; delta: number; total: number; x: number; y: number }
  | { type: 'over'; reason: 'sensor' | 'out' }

export type PowerStock = Record<PowerId, number>

export type Snapshot = {
  phase: Phase
  score: number
  merges: number
  highest: Tier
  drops: number
  nextTier: Tier | null
  heldTier: Tier | null
  sensorProgress: number
  // 0..1 while the timer runs (Unity: the danger line lerps from clear to red).
  elapsedS: number
  selecting: PowerId | null
  selectedIds: number[]
}

export class BtcFallEngine {
  readonly seed: string
  readonly layout: Layout
  readonly rects: Rect[]
  readonly ledger: Ledger
  readonly bodies: Coin[] = []
  phase: Phase = 'idle'
  score = 0
  merges = 0
  highest: Tier = 1
  drops = 0
  timeS = 0
  private accumulator = 0
  private events: EngineEvent[] = []
  private held: Coin | null = null
  private spawnIndex = 0
  private nextTimer: number | null = null
  private dumpLeft = 0
  private dumpTimer = 0
  private dumpIndex = 0
  private merging: { a: Coin; b: Coin; elapsed: number; x: number; y: number }[] = []
  private sensorT: number | null = null
  private dropperActive = true
  private dropperResumeAt: number | null = null
  private dragging = false
  private pointerX = 0
  private stock: PowerStock
  private lastPowerAt = -Infinity
  private selecting: PowerId | null = null
  private selected: Coin[] = []
  private touching = new Set<string>()

  constructor(seed: string, layout: Layout, startedAt: number, stock?: Partial<PowerStock>) {
    this.seed = seed
    this.layout = layout
    this.ledger = emptyLedger(seed, startedAt)
    this.stock = { TOKEN_BURN: 0, PUMP_IT: 0, P2P_SWAP: 0, DUST_SWEEP: 0, ...stock }
    const L = layout
    this.rects = [
      { minX: -L.wallOuterX, maxX: -L.wallInnerX, minY: L.wallBottom, maxY: L.wallTop, friction: PHYSICS.wallFriction },
      { minX: L.wallInnerX, maxX: L.wallOuterX, minY: L.wallBottom, maxY: L.wallTop, friction: PHYSICS.wallFriction },
      { minX: -L.floorHalfW, maxX: L.floorHalfW, minY: L.floorBottom, maxY: L.floorTop, friction: PHYSICS.floorFriction },
    ]
  }

  // SpawnManager.StartGame: opening dump starts, the first coin goes to the dropper at once.
  start() {
    if (this.phase !== 'idle') return
    this.phase = 'live'
    this.dumpLeft = TIMING.dumpCount
    this.dumpTimer = 0
    this.spawnHeld()
  }

  drain(): EngineEvent[] {
    const out = this.events
    this.events = []
    return out
  }

  snapshot(): Snapshot {
    return {
      phase: this.phase,
      score: this.score,
      merges: this.merges,
      highest: this.highest,
      drops: this.drops,
      nextTier: this.phase === 'live' ? spawnTier(this.seed, this.spawnIndex) : null,
      heldTier: this.held ? (this.held.tier as Tier) : null,
      sensorProgress: this.sensorProgress(),
      elapsedS: this.timeS,
      selecting: this.selecting,
      selectedIds: this.selected.map((c) => c.id),
    }
  }

  get heldCoin(): Coin | null {
    return this.held
  }

  get powerStock(): PowerStock {
    return { ...this.stock }
  }

  // ---- input -------------------------------------------------------------

  // Finger/mouse down or move at world x (DropperController.MoveItemWithFinger).
  pointerAt(worldX: number) {
    this.pointerX = worldX
    if (this.phase !== 'live' || !this.dropperActive || !this.held) return
    this.dragging = true
    this.moveHeld(worldX)
  }

  // Finger up: drops if a drag (or tap) was in progress (DropperController.Update).
  pointerUp() {
    if (!this.dragging) return
    this.dragging = false
    this.drop()
  }

  // Keyboard helpers (web only; they do not exist in the touch original, nothing is removed).
  nudge(dxWorld: number) {
    if (!this.held) return
    this.moveHeld(this.held.x + dxWorld)
  }

  drop() {
    if (this.phase !== 'live' || !this.dropperActive || !this.held) return
    const coin = this.held
    coin.held = false
    coin.px = coin.x
    coin.py = coin.y
    this.held = null
    this.dragging = false
    this.ledger.events.push({ type: 'drop', i: this.spawnIndex - 1, x: round3(coin.x), t: this.ms() })
    this.drops++
    this.nextTimer = TIMING.nextItemS
    this.events.push({ type: 'drop' })
  }

  private moveHeld(x: number) {
    const coin = this.held!
    const r = tierRadius(coin.tier)
    const min = -this.layout.spawnPointX + r
    const max = this.layout.spawnPointX - r
    coin.x = Math.min(max, Math.max(min, x))
    coin.px = coin.x
  }

  guideEndY(): number | null {
    if (!this.held || !this.dropperActive) return null
    return raycastDown(this.held.x, this.held.y - liveRadius(this.held), this.bodies, this.rects)
  }

  // ---- powers ------------------------------------------------------------

  // PowerUpManager.SelectPowerUp: needs stock and no cooldown; 0-target powers fire at once.
  selectPower(id: PowerId): boolean {
    if (this.phase !== 'live' || this.selecting) return false
    if (this.timeS < this.lastPowerAt + TIMING.powerCooldownS) return false
    if (this.stock[id] <= 0) return false
    const spec = POWERS.find((p) => p.id === id)!
    if (spec.targets === 0) {
      this.executePower(id, [])
      return true
    }
    this.selecting = id
    this.selected = []
    this.dropperActive = false
    this.dropperResumeAt = null
    return true
  }

  // A tap while selecting (PowerUpManager.HandleInput): a dropped, non-max coin under the finger.
  selectAt(worldX: number, worldY: number): boolean {
    if (!this.selecting) return false
    const spec = POWERS.find((p) => p.id === this.selecting)!
    const hit = this.bodies.find((b) => !b.held && !b.merging && b.tier < MAX_TIER && Math.hypot(b.x - worldX, b.y - worldY) <= liveRadius(b))
    if (!hit || this.selected.includes(hit)) return false
    this.selected.push(hit)
    if (this.selected.length >= spec.targets) this.executePower(this.selecting, this.selected)
    return true
  }

  cancelPower() {
    if (!this.selecting) return
    this.selecting = null
    this.selected = []
    this.resumeDropper()
  }

  private resumeDropper() {
    this.dropperResumeAt = this.timeS + TIMING.powerResumeS
  }

  private executePower(id: PowerId, targets: Coin[]) {
    const touched: number[] = []
    switch (id) {
      case 'TOKEN_BURN': {
        const c = targets[0]!
        touched.push(c.tier)
        this.remove(c)
        this.events.push({ type: 'burst', tier: c.tier as Tier, x: c.x, y: c.y })
        this.addScore(tierPoints(c.tier + 1), c.x, c.y)
        break
      }
      case 'PUMP_IT': {
        const c = targets[0]!
        touched.push(c.tier)
        this.remove(c)
        this.born((c.tier + 1) as Tier, c.x, c.y)
        this.addScore(tierPoints(c.tier + 1), c.x, c.y)
        break
      }
      case 'P2P_SWAP': {
        const [a, b] = targets as [Coin, Coin]
        touched.push(a.tier, b.tier)
        ;[a.x, a.y, b.x, b.y] = [b.x, b.y, a.x, a.y]
        a.px = a.x
        a.py = a.y
        b.px = b.x
        b.py = b.y
        break
      }
      case 'DUST_SWEEP': {
        const dropped = this.bodies.filter((b) => !b.held && !b.merging)
        if (dropped.length === 0) break
        const lowest = Math.min(...dropped.map((b) => b.tier))
        if (lowest >= MAX_TIER) break
        for (const c of dropped.filter((b) => b.tier === lowest)) {
          touched.push(c.tier)
          this.remove(c)
          this.events.push({ type: 'burst', tier: c.tier as Tier, x: c.x, y: c.y })
          this.addScore(tierPoints(c.tier + 1), c.x, c.y)
        }
        break
      }
    }
    this.stock[id]--
    this.lastPowerAt = this.timeS
    this.ledger.events.push({ type: 'power', id, targets: touched, t: this.ms() })
    this.selecting = null
    this.selected = []
    this.resumeDropper()
  }

  // ---- time --------------------------------------------------------------

  // Advance by real seconds; runs whole fixed steps and keeps the remainder.
  advance(dtS: number) {
    if (this.phase === 'idle') return
    this.accumulator += Math.min(dtS, 0.1)
    while (this.accumulator >= PHYSICS.fixedStep) {
      this.step()
      this.accumulator -= PHYSICS.fixedStep
    }
  }

  // Fraction of the next step already elapsed, for render interpolation.
  get alpha(): number {
    return this.accumulator / PHYSICS.fixedStep
  }

  step() {
    const dt = PHYSICS.fixedStep
    this.timeS += dt

    if (this.dropperResumeAt !== null && this.timeS >= this.dropperResumeAt) {
      this.dropperActive = true
      this.dropperResumeAt = null
    }

    // Opening dump: one coin every 0.02 s into the Area bounds (SpawnManager.StartingRoutine).
    if (this.dumpLeft > 0) {
      this.dumpTimer -= dt
      while (this.dumpLeft > 0 && this.dumpTimer <= 0) {
        const tier = dumpTier(this.seed, this.dumpIndex)
        const p = dumpPlacement(this.seed, this.dumpIndex, this.layout)
        const coin = this.make(tier, p.x, p.y, p.angle)
        coin.anim = { kind: 'spawn', elapsed: 0 }
        this.bodies.push(coin)
        this.dumpIndex++
        this.dumpLeft--
        this.dumpTimer += TIMING.dumpDelayS
      }
    }

    // Next coin 0.65 s after a drop (DropperController.TimerRoutine).
    if (this.nextTimer !== null && this.phase === 'live') {
      this.nextTimer -= dt
      if (this.nextTimer <= 0) {
        this.nextTimer = null
        this.spawnHeld()
      }
    }

    // Spawn tweens scale the collider with the sprite (Unity scales the transform).
    for (const c of this.bodies) {
      if (c.anim?.kind === 'spawn') {
        c.anim.elapsed += dt
        c.radiusScale = easeOutBack(c.anim.elapsed / TIMING.spawnTweenS)
        if (c.anim.elapsed >= TIMING.spawnTweenS) {
          c.radiusScale = 1
          c.anim = null
        }
      }
    }

    // Merges in flight (MergeResolver.MergeRoutine): 0.1 s, then the next tier is born.
    for (const m of this.merging.slice()) {
      m.elapsed += dt
      if (m.elapsed >= TIMING.mergeTweenS) {
        this.merging.splice(this.merging.indexOf(m), 1)
        this.remove(m.a)
        this.remove(m.b)
        const tier = (m.a.tier + 1) as Tier
        this.born(tier, m.x, m.y)
        this.merges++
        if (tier > this.highest) this.highest = tier
        this.ledger.events.push({ type: 'merge', tier, t: this.ms() })
        this.events.push({ type: 'merge', tier, x: m.x, y: m.y })
        this.addScore(tierPoints(tier), m.x, m.y)
      }
    }

    const { contacts } = stepWorld(this.bodies, this.rects, dt)

    // Contact begin: same tier -> merge; hard hit -> collision sound (MergeItem.OnCollisionEnter2D).
    const touchingNow = new Set<string>()
    for (const c of contacts) {
      const a = c.a as Coin
      const b = c.b as Coin | null
      const key = b ? `${a.id}:${b.id}` : `${a.id}:r${this.rects.indexOf(c.rect!)}`
      touchingNow.add(key)
      if (this.touching.has(key)) continue
      if (c.approach >= TIMING.collisionSoundMinSpeed) {
        if (this.timeS >= a.soundAt + TIMING.collisionSoundCooldownS) {
          a.soundAt = this.timeS
          this.events.push({ type: 'collision', speed: c.approach })
        }
      }
      if (b && a.tier === b.tier && a.tier < MAX_TIER && !a.merging && !b.merging) this.beginMerge(a, b)
    }
    this.touching = touchingNow

    if (this.phase !== 'live') return

    // Capacity sensor: 0.2 s grace, then 2 s of danger; empty zone resets (CapacitySensor).
    const L = this.layout
    let inZone = 0
    for (const c of this.bodies) {
      if (c.held || c.merging) continue
      if (circleOverlapsRect(c, -L.sensorHalfW, L.sensorHalfW, L.sensorY - L.sensorHalfH, L.sensorY + L.sensorHalfH)) inZone++
    }
    if (inZone === 0) this.sensorT = null
    else {
      this.sensorT = (this.sensorT ?? 0) + dt
      if (this.sensorT >= WORLD.sensor.waitS + WORLD.sensor.gameOverS) this.gameOver('sensor')
    }

    // Out of the box: a dropped coin reaching the catcher below the floor ends the run at once.
    for (const c of this.bodies) {
      if (c.held || c.merging) continue
      if (c.y - liveRadius(c) <= L.outTop) {
        this.gameOver('out')
        break
      }
    }
  }

  sensorProgress(): number {
    if (this.sensorT === null || this.sensorT < WORLD.sensor.waitS) return 0
    return Math.min(1, (this.sensorT - WORLD.sensor.waitS) / WORLD.sensor.gameOverS)
  }

  // ---- internals ---------------------------------------------------------

  private ms() {
    return Math.round(this.timeS * 1000)
  }

  private make(tier: Tier, x: number, y: number, angle = 0): Coin {
    const b = makeBody(tier, tierRadius(tier), tierMass(tier), x, y, angle) as Coin
    b.anim = null
    b.soundAt = -Infinity
    return b
  }

  private spawnHeld() {
    if (this.phase !== 'live') return
    const tier = spawnTier(this.seed, this.spawnIndex)
    this.spawnIndex++
    const coin = this.make(tier, 0, this.layout.spawnY)
    coin.held = true
    coin.anim = { kind: 'spawn', elapsed: 0 }
    coin.radiusScale = 0
    this.bodies.push(coin)
    this.held = coin
    if (this.dragging) this.moveHeld(this.pointerX)
    this.events.push({ type: 'spawn' })
  }

  private born(tier: Tier, x: number, y: number) {
    const coin = this.make(tier, x, y)
    coin.anim = { kind: 'spawn', elapsed: 0 }
    coin.radiusScale = 0
    this.bodies.push(coin)
  }

  private beginMerge(a: Coin, b: Coin) {
    a.merging = true
    b.merging = true
    a.vx = a.vy = a.w = 0
    b.vx = b.vy = b.w = 0
    const x = (a.x + b.x) / 2
    const y = (a.y + b.y) / 2
    a.anim = { kind: 'merge', elapsed: 0, fromX: a.x, fromY: a.y, toX: x, toY: y }
    b.anim = { kind: 'merge', elapsed: 0, fromX: b.x, fromY: b.y, toX: x, toY: y }
    this.merging.push({ a, b, elapsed: 0, x, y })
  }

  private remove(c: Coin) {
    const i = this.bodies.indexOf(c)
    if (i >= 0) this.bodies.splice(i, 1)
    const s = this.selected.indexOf(c)
    if (s >= 0) this.selected.splice(s, 1)
  }

  private addScore(delta: number, x: number, y: number) {
    if (delta <= 0) return
    this.score += delta
    this.events.push({ type: 'score', delta, total: this.score, x, y })
  }

  private gameOver(reason: 'sensor' | 'out') {
    if (this.phase !== 'live') return
    this.phase = 'over'
    this.ledger.finishedAt = this.ledger.startedAt + this.ms()
    if (this.held) {
      this.remove(this.held)
      this.held = null
    }
    this.dragging = false
    this.selecting = null
    this.selected = []
    this.events.push({ type: 'over', reason })
  }
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

export const tierColorCss = (tier: number, alpha = 1, gain = 1) => {
  const [r, g, b] = tierSpec(tier).color
  const ch = (v: number) => Math.round(Math.min(1, v * gain) * 255)
  return `rgba(${ch(r)}, ${ch(g)}, ${ch(b)}, ${alpha})`
}
