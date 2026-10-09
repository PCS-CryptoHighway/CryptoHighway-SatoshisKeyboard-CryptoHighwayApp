import { DEMO } from '../config/demo-params'
import { createRng, type Rng } from '../core/rng'
import { SIM_CROWD } from './crowd'
import { makeHandle } from './handles'
import { leverageOf, type Tier } from './keyboard'

// Demo player field: thousands of bot players. Their results come from the real market move plus noise,
// and they pay the same costs as everyone else.

const TIER_MIX: ReadonlyArray<[Tier, number, number]> = [
  ['standard', 0.62, 10],
  ['paragon', 0.27, 80],
  ['ancient', 0.08, 150],
  ['legendary', 0.025, 250],
  ['ancient-legendary', 0.004, 750],
  ['primal', 0.001, 1_250],
]

export function sampleKeyboard(rng: Rng): { tier: Tier; plus: number; leverage: number } {
  let r = rng.next()
  for (const [tier, share, levels] of TIER_MIX) {
    if (r < share) {
      const plus = Math.floor(levels * Math.pow(rng.next(), 2.2))
      return { tier, plus, leverage: leverageOf(tier, plus) }
    }
    r -= share
  }
  return { tier: 'standard', plus: 0, leverage: 1 }
}

// The game server's First Strike field (Server sk-onboarding/strike.rules.ts `Alan` + `playersLive`, strike.service.ts
// StrikeSonucu.field): a row is a handle and a net percent — the server sends no keyboard. `percentile` is null when
// nobody else struck in the window; `playersLive` is null when the online set could not be read. The web parses it in
// src/api/strike.ts; the generator below (SIM_CROWD developer branch) answers the same shape.
export type StrikeTopRow = { handle: string; pnlPct: number }

// The First Strike field's window in hours, as the game server counts it (Server sk-onboarding/strike.rules.ts
// `ALAN_PENCERE_MS` = 24 h; its field DTO says `windowHours`). The board and the result name this window (DERSLER
// KARAR 88 b), never "this minute"; a field from the server carries its own `windowHours`, and this mirror is only the
// words for the lines drawn before (or without) one. tests/w-details-125 S3 holds it to the Server source.
export const STRIKE_WINDOW_HOURS = 24

export type StrikeField = { strikers: number; windowHours: number; percentile: number | null; rankAtZero: number; rankAfter: number; top: StrikeTopRow[]; playersLive: number | null }

// Everyone who took a First Strike in the same minute: the same trial keyboard, the same real costs (KARAR 3).
// Results differ by direction, by which 15 seconds of the minute they caught and by the price path.
// (SIM_CROWD developer branch only; the board it fills names the server's window.)
export function strikeField(args: {
  seed: string
  minuteKey: number
  marketMovePct: number
  playerPnlPct: number
  playersLive: number
}): StrikeField | null {
  // KARAR 21: who else struck this minute is the game server's to say; without it, no field and no percentile.
  if (!SIM_CROWD) return null
  const rng = createRng(`${args.seed}:strike:${args.minuteKey}`)
  const strikers = Math.round(args.playersLive * 0.6)
  const { tier, plus } = DEMO.firstStrike.trial
  const leverage = leverageOf(tier, plus)
  const top: StrikeTopRow[] = []
  let above = 0
  let below = 0
  let aboveZero = 0
  for (let i = 0; i < strikers; i++) {
    const side = rng.chance(0.53) ? 1 : -1
    const windowMovePct = args.marketMovePct * rng.range(0.25, 1) + rng.normal() * 0.03
    const pnl = leverage * side * windowMovePct
    if (pnl > args.playerPnlPct) above++
    else if (pnl < args.playerPnlPct) below++
    if (pnl > 0) aboveZero++
    if (top.length < 3 || pnl > top[top.length - 1].pnlPct) {
      top.push({ handle: '', pnlPct: pnl })
      top.sort((a, b) => b.pnlPct - a.pnlPct)
      if (top.length > 3) top.pop()
    }
  }
  const names = createRng(`${args.seed}:strike-names:${args.minuteKey}`)
  const taken = new Set<string>()
  for (const row of top) row.handle = makeHandle(names, taken)
  return {
    strikers,
    windowHours: STRIKE_WINDOW_HOURS,
    percentile: strikers === 0 ? null : Math.floor((below / strikers) * 100),
    rankAtZero: aboveZero + 1,
    rankAfter: above + 1,
    top,
    playersLive: args.playersLive,
  }
}

export type BoardRow = { rank: number; handle: string; tier: Tier; plus: number; pnlPct: number; you: boolean }

type Bot = { handle: string; tier: Tier; plus: number; drift: number; vol: number; period: number; phase: number }

const botCache = new Map<string, Bot[]>()

function botsFor(seed: string, dayKey: string, count: number): Bot[] {
  const key = `${seed}:${dayKey}:${count}`
  const cached = botCache.get(key)
  if (cached) return cached
  const rng = createRng(`${seed}:bots:${dayKey}`)
  const taken = new Set<string>()
  const bots: Bot[] = []
  for (let i = 0; i < count; i++) {
    const kb = sampleKeyboard(rng)
    bots.push({
      handle: makeHandle(rng, taken),
      tier: kb.tier,
      plus: kb.plus,
      drift: -1.2 + rng.normal() * 6 * Math.sqrt(kb.leverage / 2),
      vol: rng.range(0.4, 3.5) * Math.sqrt(kb.leverage),
      period: rng.range(40_000, 360_000),
      phase: rng.range(0, Math.PI * 2),
    })
  }
  botCache.clear()
  botCache.set(key, bots)
  return bots
}

export function botPnlPct(bot: Bot, dayFrac: number, now: number): number {
  return bot.drift * dayFrac + bot.vol * Math.sqrt(Math.max(dayFrac, 0.02)) * Math.sin(now / bot.period + bot.phase)
}

// Play cryptomarket daily board. Percent PnL for the day, live.
export function playBoard(args: {
  seed: string
  dayKey: string
  dayStart: number
  now: number
  playersLive: number
  you: { handle: string; tier: Tier; plus: number; pnlPct: number } | null
  top?: number
}): { rows: BoardRow[]; you: BoardRow | null; total: number | null } {
  // KARAR 21: no board without real players; not even the player's own rank among nobody.
  if (!SIM_CROWD) return { rows: [], you: null, total: null }
  const bots = botsFor(args.seed, args.dayKey, args.playersLive)
  const dayFrac = Math.min(1, Math.max(0, (args.now - args.dayStart) / 86_400_000))
  const scored = bots.map((b) => ({ b, pnl: botPnlPct(b, dayFrac, args.now) }))
  scored.sort((x, y) => y.pnl - x.pnl)
  const top = args.top ?? 8
  const rows: BoardRow[] = scored.slice(0, top).map(({ b, pnl }, i) => ({ rank: i + 1, handle: b.handle, tier: b.tier, plus: b.plus, pnlPct: pnl, you: false }))
  let you: BoardRow | null = null
  if (args.you) {
    const yourPnl = args.you.pnlPct
    const rank = 1 + scored.filter((s) => s.pnl > yourPnl).length
    you = { rank, handle: args.you.handle, tier: args.you.tier, plus: args.you.plus, pnlPct: yourPnl, you: true }
  }
  return { rows, you, total: bots.length + (args.you ? 1 : 0) }
}
