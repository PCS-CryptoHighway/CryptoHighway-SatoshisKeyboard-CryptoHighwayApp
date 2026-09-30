import type { MarketId } from '../config/markets'
import { createRng } from '../core/rng'
import { seedHash, unitHash } from './hash'
import { leverageOf, type Tier } from './keyboard'
import { SIM_CROWD } from './crowd'

// Everyone's live position on the Play board, and following or copying them. A copy only sets your order
// form: the market and the side. Your keyboard sets the leverage and you press the key.

export const SOCIAL = {
  segmentMs: 12 * 60_000,
  holdChance: 0.72,
  maxFollowing: 20,
  markets: ['BTC', 'ETH', 'SOL', 'JUP'] as readonly MarketId[],
  marketWeights: [0.3, 0.2, 0.4, 0.1] as readonly number[],
}

export type BotPosition = {
  // Stable for one holding period, so the entry can be remembered.
  key: string
  market: MarketId
  side: 'long' | 'short'
  leverage: number
  openedAt: number
  // How far the entry sits from the price the first time the position is seen, as a fraction.
  entryOffset: number
}

// A player's position right now, if they hold one. Holding periods of 12 minutes, shifted per player.
export function botPosition(seed: string, handle: string, tier: Tier, plus: number, now: number): BotPosition | null {
  // KARAR 21: another player's position is the game server's to show.
  if (!SIM_CROWD) return null
  const shift = unitHash(seedHash(`${seed}:pos:${handle}`), 0) * SOCIAL.segmentMs
  const segment = Math.floor((now + shift) / SOCIAL.segmentMs)
  const rng = createRng(`${seed}:pos:${handle}:${segment}`)
  if (!rng.chance(SOCIAL.holdChance)) return null
  const openedAt = segment * SOCIAL.segmentMs - shift + rng.range(0, 0.45) * SOCIAL.segmentMs
  if (openedAt > now) return null
  let roll = rng.next()
  let market = SOCIAL.markets[SOCIAL.markets.length - 1]!
  for (let i = 0; i < SOCIAL.markets.length; i++) {
    roll -= SOCIAL.marketWeights[i] ?? 0
    if (roll < 0) {
      market = SOCIAL.markets[i]!
      break
    }
  }
  const side = rng.chance(0.56) ? 'long' : 'short'
  const leverage = leverageOf(tier, plus)
  // A typical move for the leverage: higher leverage, tighter distance from entry.
  const entryOffset = (rng.normal() * 0.25) / leverage
  return { key: `${handle}:${segment}`, market, side, leverage, openedAt, entryOffset }
}

export function entryFromOffset(p: Pick<BotPosition, 'side' | 'entryOffset'>, price: number): number {
  return p.side === 'long' ? price * (1 - p.entryOffset) : price * (1 + p.entryOffset)
}

export function positionPnlPct(p: Pick<BotPosition, 'side' | 'leverage'>, entry: number, price: number): number {
  return ((price - entry) / entry) * (p.side === 'long' ? 1 : -1) * p.leverage * 100
}

export function toggleFollow<T extends { handle: string }>(following: readonly T[], entry: T): T[] {
  if (following.some((f) => f.handle === entry.handle)) return following.filter((f) => f.handle !== entry.handle)
  return [entry, ...following].slice(0, SOCIAL.maxFollowing)
}
