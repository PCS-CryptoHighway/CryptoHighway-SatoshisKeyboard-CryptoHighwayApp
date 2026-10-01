// One LASER run in continuous time, the same steps as the server's replay (Server sk-lfk/laser-replay.rules.ts
// replayLaser): a target is born exactly at its scheduled moment (or the moment room opens), fades exactly at
// bornAt + life, a combo breaks exactly at windowEnd. The screen calls advance() once a frame and draws what
// happened; a press or a power is applied at its own moment, after every inner event up to that moment (a target
// whose life ends at the press has already faded). Played this way, the ledger the run writes replays on the server
// to the same points, misses, combo and drops, whatever the frame rate. Frame-time spawning would drift a little per
// target and end in LASER_REPLAY_MISMATCH.

import {
  LFA_BASE_BY_ID,
  REFLEX,
  comboWindowMs,
  gradeOf,
  hitPoints,
  loadoutEffects,
  maxTargetsAt,
  reflexQuality,
  rollDrop,
  runGold,
  targetCode,
  targetLifeMs,
  type LfaDrop,
  type LfaEffects,
  type LfaGrade,
  type LfaItemStats,
} from '@ch/sk-core/rules/lfa'
import type { LaserLedger } from '../../api/m4'

// The server's numbers (laser-replay.rules.ts): first target 250 ms in, ledger end at most runMs + 500.
export const LASER_FIRST_SPAWN_MS = 250

export type LaserLoadoutItem = LfaItemStats & { id: string }
export type LaserTarget = { index: number; code: string; bornAt: number; life: number }

// What the screen hears, in the order it happens.
export type LaserSink = {
  spawn?: (tg: LaserTarget) => void
  fade?: (tg: LaserTarget) => void
  // lost = the combo that broke; saved = a Cool Head shield kept it.
  comboBreak?: (lost: number, saved: boolean) => void
  hit?: (tg: LaserTarget, points: number, at: number) => void
  drop?: (drop: LfaDrop) => void
}

export type LaserRunArgs = {
  // The drop seed (the server's run seed; locally the world seed) and the run id: rollDrop(seed, runId, …).
  seed: string
  runId: string
  // targetCode(targetSeed, i, lit). The server sends it (seedHash(`${seed}:${runId}`)); locally the same formula.
  targetSeed: number
  loadout: readonly LaserLoadoutItem[]
  // The account's first LFK drop is an item (prototype firstDropDone; the server reads its own item table).
  forceFirstItem: boolean
  // The presenter's relic, local runs only (a server run never takes it).
  forceRelic?: boolean
}

export type LaserSummary = {
  points: number
  hits: number
  misses: number
  wrong: number
  maxCombo: number
  avgReactionRatio: number
  quality: number
  grade: LfaGrade
  runGold: number
  pouchGold: number
  gold: number
  drops: LfaDrop[]
  spawned: number
}

export class LaserRun {
  readonly effects: LfaEffects
  readonly targets: LaserTarget[] = []
  private readonly args: LaserRunArgs
  private readonly sink: LaserSink
  private now = 0
  private lastLedgerT = -1
  private nextSpawnAt = LASER_FIRST_SPAWN_MS
  private spawnIndex = 0
  combo = 0
  maxCombo = 0
  windowMax: number
  windowEnd = 0
  score = 0
  hits = 0
  misses = 0
  wrong = 0
  private reactionSum = 0
  rolls = 0
  readonly drops: LfaDrop[] = []
  pouchGold = 0
  private dropTier = 0
  slowUntil = 0
  overcharge = 0
  lucky = false
  shield = false
  readonly used = new Set<string>()
  private forceItem: boolean
  private forceRelic: boolean
  private readonly ledger: LaserLedger = { hits: [], misses: [], powers: [], endedMs: 0 }
  private ended = false

  constructor(args: LaserRunArgs, sink: LaserSink = {}) {
    this.args = args
    this.sink = sink
    this.effects = loadoutEffects(args.loadout)
    this.windowMax = comboWindowMs(0, this.effects.windowMs)
    this.forceItem = args.forceFirstItem
    this.forceRelic = args.forceRelic === true
  }

  get over(): boolean {
    return this.ended
  }

  // ── inner events (the prototype loop, in continuous time) ──────────────────

  private breakCombo(t: number) {
    if (this.combo === 0) return
    if (this.shield) {
      this.shield = false
      this.windowEnd = t + this.windowMax
      this.sink.comboBreak?.(this.combo, true)
      return
    }
    const lost = this.combo
    this.combo = 0
    this.windowMax = comboWindowMs(0, this.effects.windowMs)
    this.sink.comboBreak?.(lost, false)
  }

  private spawn(t: number) {
    const code = targetCode(this.args.targetSeed, this.spawnIndex, this.targets.map((x) => x.code))
    const life = targetLifeMs(t, this.effects.lifePct) * (t < this.slowUntil ? 2 : 1)
    const tg: LaserTarget = { index: this.spawnIndex, code, bornAt: t, life }
    this.targets.push(tg)
    this.spawnIndex += 1
    this.nextSpawnAt = t + REFLEX.gapMs
    this.sink.spawn?.(tg)
  }

  private fade(tg: LaserTarget) {
    this.targets.splice(this.targets.indexOf(tg), 1)
    this.misses += 1
    this.windowEnd -= REFLEX.missPenaltyMs
    this.sink.fade?.(tg)
  }

  // The next birth: the first moment from nextSpawnAt on with room (room opens on a hit, a fade or a stage line).
  private birthAt(): number {
    const c = Math.max(this.nextSpawnAt, this.now)
    if (this.targets.length < maxTargetsAt(c)) return c
    for (const b of [REFLEX.runMs / 3, (2 * REFLEX.runMs) / 3]) if (b > c && this.targets.length < maxTargetsAt(b)) return b
    return Infinity
  }

  // Every inner event up to `limit` (inclusive or not), in time order; nothing at or after runMs.
  private step(limit: number, inclusive: boolean) {
    for (;;) {
      let fading: LaserTarget | null = null
      for (const tg of this.targets) if (!fading || tg.bornAt + tg.life < fading.bornAt + fading.life) fading = tg
      const tFade = fading ? fading.bornAt + fading.life : Infinity
      const tBreak = this.combo > 0 ? Math.max(this.windowEnd, this.now) : Infinity
      const tBirth = this.birthAt()
      const t = Math.min(tFade, tBreak, tBirth)
      if (t >= REFLEX.runMs || (inclusive ? t > limit : t >= limit)) return
      this.now = t
      if (t === tFade) this.fade(fading!)
      else if (t === tBreak) this.breakCombo(t)
      else this.spawn(t)
    }
  }

  // Run time t (ms from the run's start): everything that has happened by then. Returns false once the run is over.
  advance(t: number): boolean {
    if (this.ended) return false
    if (t >= REFLEX.runMs) {
      this.step(REFLEX.runMs, false)
      return false
    }
    this.step(t, true)
    this.now = Math.max(this.now, t)
    return true
  }

  // A ledger moment: never at or after runMs, never before the last one (the server orders same-ms events by kind,
  // the client keeps its own order by a microsecond step).
  private moment(t: number): number | null {
    if (this.ended) return null
    const at = Math.max(t, this.lastLedgerT + 0.001, this.now)
    if (at >= REFLEX.runMs) return null
    this.step(at, true)
    this.now = at
    this.lastLedgerT = at
    return at
  }

  private rollForDrop() {
    const drop = rollDrop({
      seed: this.args.seed,
      runId: this.args.runId,
      index: this.rolls++,
      combo: this.combo,
      bonusPct: this.effects.dropPct + (this.lucky ? 100 : 0),
      force: this.forceRelic ? 'relic' : this.forceItem ? 'item' : null,
    })
    this.lucky = false
    this.drops.push(drop)
    if (drop.kind === 'gold') this.pouchGold += drop.gold
    else if (drop.kind === 'item') {
      this.forceItem = false
      this.forceRelic = false
    }
    this.sink.drop?.(drop)
  }

  // A key press: the lit target with this code is hit, or it is a wrong key (the combo breaks).
  press(code: string, t: number): 'hit' | 'wrong' | 'over' {
    const at = this.moment(t)
    if (at == null) return 'over'
    const tg = this.targets.find((x) => x.code === code)
    if (!tg) {
      this.ledger.misses.push(at)
      this.wrong += 1
      this.breakCombo(at)
      return 'wrong'
    }
    this.ledger.hits.push({ i: tg.index, tMs: at })
    this.targets.splice(this.targets.indexOf(tg), 1)
    const reaction = at - tg.bornAt
    this.combo += this.overcharge > 0 ? 2 : 1
    if (this.overcharge > 0) this.overcharge -= 1
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.hits += 1
    this.reactionSum += Math.min(1, reaction / tg.life)
    const points = hitPoints(this.combo, reaction, tg.life, this.effects.pointsPct)
    this.score += points
    this.windowMax = comboWindowMs(this.combo, this.effects.windowMs)
    this.windowEnd = at + this.windowMax / (1 - this.effects.drainPct / 100)
    this.sink.hit?.(tg, points, at)
    const tier = Math.floor(this.combo / REFLEX.dropEvery)
    if (tier > this.dropTier) {
      this.dropTier = tier
      if (this.rolls < REFLEX.maxRolls) this.rollForDrop()
    }
    return 'hit'
  }

  // An item's active power (keys 1/2/3). Lock-on works only in focus sessions and is not spent.
  power(itemId: string, t: number): 'fired' | 'focus-only' | 'spent' | 'unknown' | 'over' {
    const it = this.args.loadout.find((x) => x.id === itemId)
    if (!it) return 'unknown'
    if (this.used.has(it.id)) return 'spent'
    const active = LFA_BASE_BY_ID[it.baseId].active
    if (active.id === 'lock-on') return 'focus-only'
    const at = this.moment(t)
    if (at == null) return 'over'
    this.ledger.powers.push({ itemId, tMs: at })
    this.used.add(it.id)
    if (active.id === 'slow-glow') this.slowUntil = at + active.durationMs
    else if (active.id === 'overcharge') this.overcharge = 8
    else if (active.id === 'lucky-strike') this.lucky = true
    else this.shield = true
    return 'fired'
  }

  // The run's end: the rest of the inner events, the ledger and the preview of what the server will count.
  finish(): { ledger: LaserLedger; summary: LaserSummary } {
    if (!this.ended) {
      this.step(REFLEX.runMs, false)
      this.ended = true
      this.ledger.endedMs = REFLEX.runMs
    }
    const avgReactionRatio = this.hits > 0 ? this.reactionSum / this.hits : 1
    const quality = reflexQuality({ maxCombo: this.maxCombo, hits: this.hits, misses: this.misses, wrong: this.wrong, avgReactionRatio })
    const grade = gradeOf(quality)
    const endGold = this.hits > 0 ? runGold(grade, this.effects.goldPct) : 0
    return {
      ledger: { hits: [...this.ledger.hits], misses: [...this.ledger.misses], powers: [...this.ledger.powers], endedMs: this.ledger.endedMs },
      summary: {
        points: this.score,
        hits: this.hits,
        misses: this.misses,
        wrong: this.wrong,
        maxCombo: this.maxCombo,
        avgReactionRatio,
        quality,
        grade,
        runGold: endGold,
        pouchGold: this.pouchGold,
        gold: Math.round((endGold + this.pouchGold) * 100) / 100,
        drops: [...this.drops],
        spawned: this.spawnIndex,
      },
    }
  }
}
