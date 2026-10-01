import { createRng } from '../core/rng'
import { CURVE, buyCurve, curvePrice, feeBpsAt, marketCap, newCurve, sellCurve, type Curve } from './bonding-curve'
import type { Candle } from './candles'
import { makeHandle } from './handles'
import { seedHash, unitHash } from './hash'
import { SIM_CROWD } from './crowd'

// The launchpad: the crowd launches a virtual token every few minutes, snipers pile in, some tokens
// graduate, most fade, some are rugged. The same seed always tells the same story; the player's own
// trades and the presenter's pushes are replayed at their moments on top of it.

export type Fate = 'moon' | 'fade' | 'rug'

export type TokenDef = {
  id: string
  ticker: string
  name: string
  creator: string
  you: boolean
  launchedAt: number
  fate: Fate
  hype: number
  antiSniper: boolean
  // Percent of the supply locked for the creator.
  vestPct: number
  devBuy: number
  rugAt: number | null
  glyph: number
}

export type TradeKind = 'dev' | 'sniper' | 'crowd' | 'whale' | 'rug' | 'you'

export type TokenTrade = { at: number; side: 'buy' | 'sell'; handle: string; quote: number; tokens: number; price: number; kind: TradeKind }

// Buys spend quote dollars; sells give up tokens. dev = the creator selling their own launch bag.
export type PlayerTokenTrade = { tokenId: string; at: number; side: 'buy' | 'sell'; quote: number; tokens: number; dev: boolean }

// Presenter pushes, replayed like everything else: the creator rugs, or a whale fills the curve.
export type ForcedFlow = { tokenId: string; at: number; kind: 'rug' | 'whale' }

export type TokenState = {
  curve: Curve
  step: number
  trades: TokenTrade[]
  candles: Candle[]
  devTokens: number
  botTokens: number
  holders: number
  // The player's own tokens bought on this launch (the launch bag is devTokens).
  youTokens: number
  graduatedAt: number | null
  ruggedAt: number | null
  peakCap: number
  lastWhaleAt: number | null
}

export const STEP_MS = 5_000
export const LAUNCH_EVERY_MS = 6 * 60_000
const ACTIVE_MS = 6 * 3_600_000
const SNIPE_MS = 15_000

export const stepOf = (ms: number) => Math.floor(ms / STEP_MS)

// A launch-bag sale that leaves the price below this share of where it was is a rug (demo rule).
export const RUG_DROP = 0.8
// Share of their bags the crowd's holders dump into a rug.
const PANIC_SHARE = 0.35

// Tickers of real tokens and of the game's own tokens can't be launched.
export const RESERVED_TICKERS: ReadonlySet<string> = new Set(['BTC', 'ETH', 'SOL', 'JUP', 'USDC', 'USDT', 'BONK', 'PAXG', 'KEYS', 'KEY', 'H2O', 'GOLD', 'PAL', 'SPCX', 'AAPL', 'NVDA'])

const FIRST = ['Hash', 'Nonce', 'Block', 'Genesis', 'Keycap', 'Ember', 'Merkle', 'Halving', 'Mempool', 'Amber', 'Ledger', 'Cold', 'Signal', 'Anvil', 'Phosphor'] as const
const SECOND = ['Cat', 'Frog', 'Dog', 'Bunny', 'Duck', 'Kong', 'Ape', 'Moth', 'Hound', 'Whale', 'Mouse', 'Owl', 'Goat', 'Crab', 'Otter'] as const
const VESTS = [10, 20, 50] as const

function trim<K, V>(map: Map<K, V>, max: number) {
  if (map.size > max) map.delete(map.keys().next().value as K)
}

export function botLaunch(seed: string, slot: number): TokenDef {
  const s = seedHash(`${seed}:launch:${slot}`)
  const u = (i: number) => unitHash(s, i)
  const first = FIRST[Math.floor(u(1) * FIRST.length)]!
  const second = SECOND[Math.floor(u(2) * SECOND.length)]!
  const launchedAt = slot * LAUNCH_EVERY_MS + Math.floor(u(3) * LAUNCH_EVERY_MS * 0.8)
  const vestPct = u(10) < 0.72 ? 0 : VESTS[Math.floor(u(11) * VESTS.length)]!
  const roll = u(4)
  // A vested launch is a little less likely to be a rug.
  const fate: Fate = roll < 0.24 ? 'moon' : roll < (vestPct > 0 ? 0.86 : 0.74) ? 'fade' : 'rug'
  return {
    id: `bot-${slot}`,
    ticker: (first.slice(0, 2) + second.slice(0, 3)).toUpperCase(),
    name: `${first} ${second}`,
    creator: makeHandle(createRng(`${seed}:launch-creator:${slot}`)),
    you: false,
    launchedAt,
    fate,
    hype: 0.4 + u(5) * 0.6,
    antiSniper: u(6) < 0.35,
    vestPct,
    devBuy: Math.round(300 + u(7) * 2_700),
    rugAt: fate === 'rug' ? launchedAt + Math.round((3 + u(8) * 9) * 60_000) : null,
    glyph: Math.floor(u(9) * 3),
  }
}

// Launches in the window, newest first.
export function recentLaunches(seed: string, now: number, windowMs: number): TokenDef[] {
  // KARAR 21: other players' launches come from the game server; none here.
  if (!SIM_CROWD) return []
  const out: TokenDef[] = []
  for (let slot = Math.floor((now - windowMs) / LAUNCH_EVERY_MS) - 1; slot <= Math.floor(now / LAUNCH_EVERY_MS); slot++) {
    const def = botLaunch(seed, slot)
    if (def.launchedAt <= now && def.launchedAt >= now - windowMs) out.push(def)
  }
  return out.sort((a, b) => b.launchedAt - a.launchedAt)
}

// The player's own launch: the crowd decides how much it cares; a rug, if any, is the player's call.
export function playerLaunch(args: { seed: string; id: string; ticker: string; name: string; creator: string; launchedAt: number; antiSniper: boolean; vestPct: number; devBuy: number }): TokenDef {
  const { seed, ...rest } = args
  const s = seedHash(`${seed}:player-launch:${args.id}`)
  const glyph = Math.floor(unitHash(s, 3) * 3)
  // KARAR 29: how much a crowd would care is a generated actor; without one nobody buys but real players.
  if (!SIM_CROWD) return { ...rest, you: true, fate: 'fade', hype: 0, rugAt: null, glyph }
  const moonChance = 0.35 + Math.min(0.2, args.devBuy / 25_000) + (args.antiSniper ? 0.05 : 0) + (args.vestPct > 0 ? 0.05 : 0)
  return { ...rest, you: true, fate: unitHash(s, 1) < moonChance ? 'moon' : 'fade', hype: 0.5 + unitHash(s, 2) * 0.5, rugAt: null, glyph }
}

const tokenHashes = new Map<string, { handles: string[] }>()

function hashesOf(seed: string, def: TokenDef) {
  const key = `${seed}:${def.id}`
  let v = tokenHashes.get(key)
  if (!v) {
    const rng = createRng(`${seed}:token-handles:${def.id}`)
    const taken = new Set<string>()
    v = { handles: Array.from({ length: 36 }, () => makeHandle(rng, taken)) }
    tokenHashes.set(key, v)
    trim(tokenHashes, 600)
  }
  return v
}

// The crowd's dice for one token: when it buys and sells, and whether a buyer is a new holder. Only the generated
// crowd reads them (KARAR 29), so they live apart from the trade handles.
const crowdHashes = new Map<string, { flow: number; holders: number }>()

function crowdOf(seed: string, def: TokenDef) {
  const key = `${seed}:${def.id}`
  let v = crowdHashes.get(key)
  if (!v) {
    v = { flow: seedHash(`${seed}:flow:${def.id}`), holders: seedHash(`${seed}:holders:${def.id}`) }
    crowdHashes.set(key, v)
    trim(crowdHashes, 600)
  }
  return v
}

// KARAR 29: with no generated crowd, holders are the real accounts with tokens in their bag. On the player's own
// launch the creator is the player: one account, whether it holds the launch bag, bought tokens or both.
function realHolders(def: TokenDef, state: TokenState): number {
  const creator = state.devTokens > 0
  const player = state.youTokens > 1e-9
  return def.you ? (creator || player ? 1 : 0) : (creator ? 1 : 0) + (player ? 1 : 0)
}

function touchCandle(candles: Candle[], at: number, price: number) {
  const time = Math.floor(at / 60_000) * 60
  const last = candles[candles.length - 1]
  if (last && last.time === time) {
    last.high = Math.max(last.high, price)
    last.low = Math.min(last.low, price)
    last.close = price
    return
  }
  if (last && last.time > time) return
  const open = last?.close ?? price
  candles.push({ time, open, high: Math.max(price, open), low: Math.min(price, open), close: price })
  if (candles.length > 240) candles.splice(0, candles.length - 240)
}

function record(state: TokenState, trade: TokenTrade) {
  state.trades.push(trade)
  if (state.trades.length > 60) state.trades.splice(0, state.trades.length - 60)
  touchCandle(state.candles, trade.at, trade.price)
  state.peakCap = Math.max(state.peakCap, marketCap(state.curve))
}

export function initialToken(def: TokenDef): TokenState {
  const r = buyCurve(newCurve(def.vestPct), def.devBuy, CURVE.feeBps)
  const price = curvePrice(r.curve)
  return {
    curve: r.curve,
    step: stepOf(def.launchedAt),
    trades: def.devBuy > 0 ? [{ at: def.launchedAt, side: 'buy', handle: def.creator, quote: def.devBuy, tokens: r.out, price, kind: 'dev' }] : [],
    candles: [{ time: Math.floor(def.launchedAt / 60_000) * 60, open: price, high: price, low: price, close: price }],
    devTokens: r.out,
    botTokens: 0,
    holders: def.devBuy > 0 ? 1 : 0,
    youTokens: 0,
    graduatedAt: null,
    ruggedAt: null,
    peakCap: marketCap(r.curve),
    lastWhaleAt: null,
  }
}

type Flow = { side: 'buy' | 'sell'; quote: number; fraction: number; kind: TradeKind }

function flowsAt(seed: string, def: TokenDef, state: TokenState, step: number, feeBps: number, forced: readonly ForcedFlow[]): Flow[] {
  const t = step * STEP_MS
  const out: Flow[] = []
  for (const f of forced) {
    if (stepOf(f.at) !== step) continue
    if (f.kind === 'rug') {
      // Only a crowd creator can be made to rug; the player's own launch bag is the player's call.
      if (!def.you && state.devTokens > 0 && state.ruggedAt == null) out.push({ side: 'sell', quote: 0, fraction: 1, kind: 'rug' }, { side: 'sell', quote: 0, fraction: PANIC_SHARE, kind: 'crowd' })
    } else {
      const toGraduate = (CURVE.graduationQuote - state.curve.raised) / (1 - feeBps / 10_000)
      out.push({ side: 'buy', quote: state.curve.graduated ? 15_000 : toGraduate + 800, fraction: 0, kind: 'whale' })
    }
  }
  // KARAR 29: snipers, the crowd's buys and sells, its whales and a creator's scheduled rug are generated actors.
  // Outside the test runner only real players trade (and the presenter's pushes above, a dev tool).
  if (!SIM_CROWD) return out
  const age = t - def.launchedAt
  if (age <= 0 || age > ACTIVE_MS) return out
  const flow = crowdOf(seed, def).flow
  const u = (i: number) => unitHash(flow, step * 16 + i)
  const activity = Math.exp(-age / (45 * 60_000))
  if (age <= SNIPE_MS) {
    const snipers = def.antiSniper ? (u(1) < 0.3 ? 1 : 0) : 1 + Math.floor(u(1) * 3)
    for (let i = 0; i < snipers; i++) out.push({ side: 'buy', quote: 300 + u(2 + i) * 2_200, fraction: 0, kind: 'sniper' })
    return out
  }
  if (def.rugAt != null && t >= def.rugAt && state.ruggedAt == null && state.devTokens > 0) {
    out.push({ side: 'sell', quote: 0, fraction: 1, kind: 'rug' }, { side: 'sell', quote: 0, fraction: PANIC_SHARE, kind: 'crowd' })
    return out
  }
  const rugged = state.ruggedAt != null
  const graduated = state.curve.graduated
  const base = rugged ? 0.05 : def.fate === 'moon' ? (graduated ? 0.35 : 1.6) : def.fate === 'fade' ? Math.max(0.15, 1.1 * Math.exp(-age / (4 * 60_000))) : 1
  const buyRate = base * def.hype * activity
  const sellRate = (rugged ? 0.6 : def.fate === 'fade' ? 0.35 + Math.min(1, age / (6 * 60_000)) * 0.7 : graduated ? 0.45 : 0.25) * activity
  if (u(3) < Math.min(0.95, buyRate * 0.6)) out.push({ side: 'buy', quote: 40 + u(4) ** 2 * 1_400 * def.hype, fraction: 0, kind: 'crowd' })
  if (u(5) < Math.min(0.9, sellRate * 0.55)) out.push({ side: 'sell', quote: 0, fraction: 0.004 + u(6) * 0.03, kind: 'crowd' })
  if (!rugged && age > 60_000 && u(7) < 0.012 * activity * (def.fate === 'moon' ? 2 : 1)) out.push({ side: 'buy', quote: 4_000 + u(8) * 9_000, fraction: 0, kind: 'whale' })
  return out
}

// Apply one of the player's trades. Returns what it filled.
export function applyPlayerTrade(def: TokenDef, state: TokenState, trade: PlayerTokenTrade, handle: string): { quote: number; tokens: number; fee: number } {
  const feeBps = feeBpsAt(def.launchedAt, def.antiSniper, trade.at)
  if (trade.side === 'buy') {
    const r = buyCurve(state.curve, trade.quote, feeBps)
    state.curve = r.curve
    if (r.graduatedNow && state.graduatedAt == null) state.graduatedAt = trade.at
    state.youTokens += r.out
    if (!SIM_CROWD) state.holders = realHolders(def, state)
    record(state, { at: trade.at, side: 'buy', handle, quote: trade.quote, tokens: r.out, price: curvePrice(state.curve), kind: 'you' })
    return { quote: trade.quote, tokens: r.out, fee: r.fee }
  }
  const amount = trade.dev ? Math.min(trade.tokens, state.devTokens) : trade.tokens
  if (amount <= 0) return { quote: 0, tokens: 0, fee: 0 }
  const before = curvePrice(state.curve)
  const r = sellCurve(state.curve, amount, feeBps)
  state.curve = r.curve
  if (trade.dev) state.devTokens -= amount
  else state.youTokens = Math.max(0, state.youTokens - amount)
  if (!SIM_CROWD) state.holders = realHolders(def, state)
  const after = curvePrice(state.curve)
  const crashed = trade.dev && after < before * RUG_DROP
  record(state, { at: trade.at, side: 'sell', handle, quote: r.out, tokens: amount, price: after, kind: crashed ? 'rug' : trade.dev ? 'dev' : 'you' })
  if (crashed) {
    if (state.ruggedAt == null) state.ruggedAt = trade.at
    // KARAR 29: the panic is a generated crowd; a real holder sells only when they choose.
    if (SIM_CROWD) panicSale(state, trade.at, feeBps)
  }
  return { quote: r.out, tokens: amount, fee: r.fee }
}

// The crowd's holders panic and sell part of their bags into a rug.
function panicSale(state: TokenState, at: number, feeBps: number) {
  const panic = state.botTokens * PANIC_SHARE
  if (panic <= 0) return
  const p = sellCurve(state.curve, panic, feeBps)
  state.curve = p.curve
  state.botTokens -= panic
  state.holders = Math.max(1, state.holders - 3)
  record(state, { at, side: 'sell', handle: 'crowd-panic', quote: p.out, tokens: panic, price: curvePrice(state.curve), kind: 'crowd' })
}

// Runs the crowd forward to a moment, replaying the player's trades and the presenter's pushes where they happened.
export function advanceToken(seed: string, def: TokenDef, state: TokenState, to: number, playerTrades: readonly PlayerTokenTrade[], playerHandle: string, forced: readonly ForcedFlow[] = []): TokenState {
  const target = stepOf(to)
  if (target <= state.step) return state
  const inRange = (at: number) => stepOf(at) > state.step && stepOf(at) <= target
  const mine = playerTrades.filter((p) => p.tokenId === def.id && inRange(p.at)).sort((a, b) => a.at - b.at)
  const pushes = forced.filter((f) => f.tokenId === def.id && inRange(f.at))
  let last = stepOf(def.launchedAt + ACTIVE_MS)
  for (const p of mine) last = Math.max(last, stepOf(p.at))
  for (const f of pushes) last = Math.max(last, stepOf(f.at))
  const end = Math.min(target, last)
  const { handles } = hashesOf(seed, def)
  let next = 0
  for (let step = state.step + 1; step <= end; step++) {
    const t = step * STEP_MS
    const feeBps = feeBpsAt(def.launchedAt, def.antiSniper, t)
    for (const f of flowsAt(seed, def, state, step, feeBps, pushes)) {
      const handle = f.kind === 'rug' ? def.creator : handles[(step + (f.side === 'buy' ? 0 : 7)) % handles.length]!
      if (f.side === 'buy') {
        const r = buyCurve(state.curve, f.quote, feeBps)
        state.curve = r.curve
        state.botTokens += r.out
        // Only the generated crowd's buyers are counted by a die (KARAR 29: holders are real accounts otherwise).
        if (SIM_CROWD && unitHash(crowdOf(seed, def).holders, step) < 0.7) state.holders += 1
        if (r.graduatedNow && state.graduatedAt == null) state.graduatedAt = t
        if (f.kind === 'whale') state.lastWhaleAt = t
        record(state, { at: t, side: 'buy', handle, quote: f.quote, tokens: r.out, price: curvePrice(state.curve), kind: f.kind })
      } else {
        const amount = f.kind === 'rug' ? state.devTokens : state.botTokens * f.fraction
        if (amount <= 0) continue
        const r = sellCurve(state.curve, amount, feeBps)
        state.curve = r.curve
        if (f.kind === 'rug') {
          state.devTokens = 0
          state.ruggedAt = t
        } else {
          state.botTokens -= amount
          if (f.fraction > 0.02) state.holders = Math.max(1, state.holders - 1)
        }
        record(state, { at: t, side: 'sell', handle, quote: r.out, tokens: amount, price: curvePrice(state.curve), kind: f.kind })
      }
    }
    while (next < mine.length && stepOf(mine[next]!.at) === step) {
      applyPlayerTrade(def, state, mine[next]!, playerHandle)
      next++
    }
  }
  state.step = target
  touchCandle(state.candles, to, curvePrice(state.curve))
  return state
}

// Price change over a recent window, from the candles.
export function recentChange(state: TokenState, now: number, windowMs: number): number {
  const from = (now - windowMs) / 1000
  const base = state.candles.find((c) => c.time >= from - 60) ?? state.candles[0]
  const last = state.candles[state.candles.length - 1]
  return base && last && base.open > 0 ? last.close / base.open - 1 : 0
}

// How far a rug took the price: from the last trade before it to now.
export function rugDrop(state: TokenState): number {
  const i = state.trades.findIndex((t) => t.kind === 'rug')
  if (i < 1) return 0
  return curvePrice(state.curve) / state.trades[i - 1]!.price - 1
}

export type TokenStatus = 'new' | 'pumping' | 'dumping' | 'bonding' | 'graduated' | 'rugged'

export function tokenStatus(def: TokenDef, state: TokenState, now: number): TokenStatus {
  if (state.ruggedAt != null) return 'rugged'
  if (state.graduatedAt != null) return 'graduated'
  if (now - def.launchedAt < 2 * 60_000) return 'new'
  const change = recentChange(state, now, 5 * 60_000)
  if (change > 0.15) return 'pumping'
  if (change < -0.15) return 'dumping'
  return 'bonding'
}
