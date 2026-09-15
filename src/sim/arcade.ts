import type { MarketId } from '../config/markets'
import { createRng } from '../core/rng'

// Up or down rounds in Jupiter Prediction Arcade format. Everyone in a round shares one pool:
// the losers' stakes go to the winners in proportion to what they put in. Entry closes at the lock.

export type ArcadeSide = 'up' | 'down'
export type Round = { id: string; market: MarketId; openAt: number; lockAt: number; closeAt: number }
export type Pools = { up: number; down: number }

export function makeRound(market: MarketId, lockAt: number, roundMs: number): Round {
  return { id: `${market}-${Math.round(roundMs / 1000)}s-${lockAt}`, market, openAt: lockAt - roundMs, lockAt, closeAt: lockAt + roundMs }
}

// Other players' stakes: they grow until the lock and wobble while entry is open, then freeze.
export function crowdPools(seed: string, round: Round, now: number): Pools {
  const rng = createRng(`${seed}:arcade:${round.id}`)
  const finalTotal = rng.range(6_000, 42_000)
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
