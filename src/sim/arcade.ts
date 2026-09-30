import type { ArcadeMarketId } from '../config/arcade-markets'
import { createRng } from '../core/rng'
import { makeHandle } from './handles'
import { botPlays } from './board-pace'
import { SIM_CROWD } from './crowd'

// Up or down rounds in Jupiter Prediction Arcade format. Everyone in a round shares one pool:
// the losers' stakes go to the winners in proportion to what they put in. Entry closes at the lock.

export type ArcadeSide = 'up' | 'down'
export type Round = { id: string; market: ArcadeMarketId; openAt: number; lockAt: number; closeAt: number }
export type Pools = { up: number; down: number }

export function makeRound(market: ArcadeMarketId, lockAt: number, roundMs: number): Round {
  return { id: `${market}-${Math.round(roundMs / 1000)}s-${lockAt}`, market, openAt: lockAt - roundMs, lockAt, closeAt: lockAt + roundMs }
}

// Other players' stakes: they grow until the lock and wobble while entry is open, then freeze.
export function crowdPools(seed: string, round: Round, now: number, scale = 1): Pools {
  // KARAR 21: the pools hold only real players' stakes (Server sk-arcade: "kimse yoksa 0/0").
  if (!SIM_CROWD) return { up: 0, down: 0 }
  const rng = createRng(`${seed}:arcade:${round.id}`)
  const finalTotal = rng.range(6_000, 42_000) * scale
  const finalUpShare = Math.min(0.92, Math.max(0.08, 0.5 + rng.normal() * 0.17))
  const phase = rng.range(0, Math.PI * 2)
  const progress = Math.min(1, Math.max(0, (now - round.openAt) / (round.lockAt - round.openAt)))
  const growth = 0.18 + 0.82 * Math.pow(progress, 0.8)
  const wobble = (1 - progress) * (0.1 * Math.sin(now / 1_300 + phase) + 0.04 * Math.sin(now / 370 + phase * 2))
  const share = Math.min(0.97, Math.max(0.03, finalUpShare + wobble))
  const total = finalTotal * growth
  return { up: total * share, down: total * (1 - share) }
}

export function withStake(pools: Pools, side: ArcadeSide, stake: number): Pools {
  return side === 'up' ? { up: pools.up + stake, down: pools.down } : { up: pools.up, down: pools.down + stake }
}

// What 1 $ on this side returns if it wins, stake included.
export function payoutMultiple(pools: Pools, side: ArcadeSide): number {
  const sidePool = side === 'up' ? pools.up : pools.down
  return sidePool > 0 ? (pools.up + pools.down) / sidePool : 0
}

export type Settlement = {
  outcome: 'win' | 'loss' | 'refund'
  winningSide: ArcadeSide | null
  payout: number
  profit: number
  jackpot: boolean
}

// finalPools must include the player's own stake.
export function settle(finalPools: Pools, side: ArcadeSide, stake: number, lockPrice: number, closePrice: number): Settlement {
  if (closePrice === lockPrice) return { outcome: 'refund', winningSide: null, payout: stake, profit: 0, jackpot: false }
  const winningSide: ArcadeSide = closePrice > lockPrice ? 'up' : 'down'
  if (side !== winningSide) return { outcome: 'loss', winningSide, payout: 0, profit: -stake, jackpot: false }
  const total = finalPools.up + finalPools.down
  const winPool = winningSide === 'up' ? finalPools.up : finalPools.down
  const payout = stake * (total / winPool)
  return { outcome: 'win', winningSide, payout, profit: payout - stake, jackpot: winPool < total / 2 }
}

// The game server's settlement (Server sk-arcade arcade-tur.rules.ts `uzlas`, D1): settle() as is, plus, when nobody
// is on the winning side, no bet was made, so every stake comes back; the winning side is still written.
export function settleRound(finalPools: Pools, side: ArcadeSide, stake: number, lockPrice: number, closePrice: number): Settlement {
  const s = settle(finalPools, side, stake, lockPrice, closePrice)
  if (s.winningSide) {
    const winPool = s.winningSide === 'up' ? finalPools.up : finalPools.down
    if (winPool === 0) return { outcome: 'refund', winningSide: s.winningSide, payout: stake, profit: 0, jackpot: false }
  }
  return s
}

// Rounds line up on the clock: 1-minute rounds on the minute, 5- and 15-minute rounds on their marks.
export function runningRound(market: ArcadeMarketId, roundMs: number, now: number): Round {
  return makeRound(market, Math.floor(now / roundMs) * roundMs, roundMs)
}

// The only round you can enter: it locks when the running one closes.
export function nextRound(market: ArcadeMarketId, roundMs: number, now: number): Round {
  return makeRound(market, Math.floor(now / roundMs) * roundMs + roundMs, roundMs)
}

export type RoundResult = 'up' | 'down' | 'flat'

// Past results for simulated markets, oldest first.
export function simulatedResults(seed: string, poolId: string, lastCloseAt: number, roundMs: number, count: number): Array<{ closeAt: number; result: RoundResult }> {
  return Array.from({ length: count }, (_, i) => {
    const closeAt = lastCloseAt - (count - 1 - i) * roundMs
    return { closeAt, result: createRng(`${seed}:arcade-result:${poolId}:${closeAt}`).next() < 0.5 ? 'up' : 'down' }
  })
}

// "UP x3": how many of the latest results in a row went the same way.
export function streakOf(results: readonly RoundResult[]): { side: RoundResult; count: number } | null {
  const last = results[results.length - 1]
  if (!last || last === 'flat') return null
  let count = 0
  for (let i = results.length - 1; i >= 0 && results[i] === last; i--) count++
  return { side: last, count }
}

export type ArcadeBoardRow = { rank: number; handle: string; profit: number; rounds: number; you: boolean }

type ArcadeBot = { handle: string; stake: number; z: number; pace: number }
const botCache = new Map<string, ArcadeBot[]>()

function arcadeBots(seed: string, dayKey: string, count: number): ArcadeBot[] {
  const key = `${seed}:${dayKey}:${count}`
  const hit = botCache.get(key)
  if (hit) return hit
  const rng = createRng(`${seed}:arcade-board:${dayKey}`)
  const taken = new Set<string>()
  const bots = Array.from({ length: count }, () => ({ handle: makeHandle(rng, taken), stake: rng.range(10, 400), z: rng.normal(), pace: rng.range(4, 120) }))
  botCache.clear()
  botCache.set(key, bots)
  return bots
}

// Today's Arcade profit in virtual dollars. Bots walk one stake up or down per round they play.
export function arcadeBoard(args: {
  seed: string
  dayKey: string
  dayStart: number
  now: number
  you: { handle: string; profit: number; rounds: number } | null
  top?: number
  bots?: number
}): { rows: ArcadeBoardRow[]; you: ArcadeBoardRow | null; total: number | null } {
  // KARAR 21: no board without real players.
  if (!SIM_CROWD) return { rows: [], you: null, total: null }
  const dayFrac = Math.min(1, Math.max(0, (args.now - args.dayStart) / 86_400_000))
  const scored = arcadeBots(args.seed, args.dayKey, args.bots ?? 1_400).map((b) => {
    const rounds = botPlays(b.handle, b.pace, dayFrac)
    return { handle: b.handle, profit: Math.round(b.stake * b.z * Math.sqrt(rounds) * 100) / 100, rounds, you: false }
  })
  if (args.you) scored.push({ ...args.you, you: true })
  const ranked = scored.filter((r) => r.rounds > 0).sort((a, b) => b.profit - a.profit)
  const rows = ranked.map((r, i) => ({ ...r, rank: i + 1 }))
  return { rows: rows.slice(0, args.top ?? 10), you: rows.find((r) => r.you) ?? null, total: rows.length }
}

// Presenter override: the chosen side becomes the smaller one, so a win is a jackpot.
export function jackpotPools(pools: Pools, side: ArcadeSide): Pools {
  const total = pools.up + pools.down
  const small = total * 0.12
  return side === 'up' ? { up: small, down: total - small } : { up: total - small, down: small }
}

