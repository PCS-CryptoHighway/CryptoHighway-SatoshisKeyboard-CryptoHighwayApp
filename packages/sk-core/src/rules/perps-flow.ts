import type { MarketId } from '../config/markets'
import { createRng, type Rng } from '../core/rng'
import { demoAddress } from './handles'
import { SIM_CROWD } from './crowd'

// Demo stand-in for the live Jupiter Perps flow beside the chart: large positions opening, and positions
// liquidated the moment the live price crosses them. In the product the flow is read from the Jupiter
// Perps position accounts on-chain; here the positions are generated and only the prices are real.

export type FlowSide = 'long' | 'short'

export type FlowPosition = {
  id: string
  owner: string
  market: MarketId
  side: FlowSide
  sizeUsd: number
  leverage: number
  entry: number
  liq: number
  openedAt: number
}

export type FlowEvent =
  | { kind: 'open'; id: string; at: number; position: FlowPosition }
  | { kind: 'liquidation'; id: string; at: number; position: FlowPosition; price: number; lossUsd: number }

export type FlowPrices = Partial<Record<MarketId, number>>
// Fractional price change over the last minute, per market.
export type FlowMomentum = Partial<Record<MarketId, number>>

export type FlowState = { book: FlowPosition[]; lastSlot: number; events: FlowEvent[] }

// Jupiter Perps lists SOL, ETH and BTC.
export const FLOW_MARKETS: readonly MarketId[] = ['SOL', 'ETH', 'BTC']

export const PERPS_FLOW = {
  marketWeights: [0.5, 0.25, 0.25],
  slotMs: 3_000,
  openChance: 0.4,
  seedPositions: 40,
  minSizeUsd: 100_000,
  medianSizeUsd: 240_000,
  maxSizeUsd: 9_000_000,
  leverages: [2, 3, 5, 10, 15, 20, 25, 40, 50, 75, 100, 150, 200, 250],
  leverageWeights: [3, 4, 9, 14, 10, 12, 9, 7, 8, 5, 6, 3, 2, 3],
  maintenancePct: 0.2,
  bigUsd: 1_000_000,
  maxBook: 180,
  keep: 40,
  catchUpSlots: 10,
} as const

function pickWeighted<T>(rng: Rng, items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((n, w) => n + w, 0)
  let roll = rng.next() * total
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i] ?? 0
    if (roll < 0) return items[i]!
  }
  return items[items.length - 1]!
}

// Where a position is liquidated: the price move that eats its collateral down to the maintenance margin.
export function liqPrice(side: FlowSide, entry: number, leverage: number): number {
  const move = Math.max(0.0005, 1 / leverage - PERPS_FLOW.maintenancePct / 100)
  return side === 'long' ? entry * (1 - move) : entry * (1 + move)
}

export function crossed(p: Pick<FlowPosition, 'side' | 'liq'>, price: number): boolean {
  return p.side === 'long' ? price <= p.liq : price >= p.liq
}

function drawPosition(rng: Rng, id: string, market: MarketId, entry: number, openedAt: number, longBias = 0): FlowPosition {
  const side: FlowSide = rng.next() < 0.5 + longBias ? 'long' : 'short'
  const leverage = pickWeighted(rng, PERPS_FLOW.leverages, PERPS_FLOW.leverageWeights)
  // Heavy-tailed sizes: mostly a few hundred thousand dollars, a whale now and then.
  const raw = PERPS_FLOW.medianSizeUsd * Math.exp(rng.normal() * 0.95)
  const sizeUsd = Math.round(Math.min(PERPS_FLOW.maxSizeUsd, Math.max(PERPS_FLOW.minSizeUsd, raw)) / 1_000) * 1_000
  return { id, owner: demoAddress(rng), market, side, sizeUsd, leverage, entry, liq: liqPrice(side, entry, leverage), openedAt }
}

// Positions already open when the flow starts, entered around the current price, so early moves liquidate some.
export function seedBook(seed: string, prices: FlowPrices, now: number): FlowPosition[] {
  // KARAR 21: big positions are real players' (Server /sk/terminal/flow); none are made up here.
  if (!SIM_CROWD) return []
  const rng = createRng(`${seed}:perps-book:${Math.floor(now / 600_000)}`)
  const book: FlowPosition[] = []
  for (let i = 0; i < PERPS_FLOW.seedPositions; i++) {
    const market = pickWeighted(rng, FLOW_MARKETS, PERPS_FLOW.marketWeights)
    const price = prices[market]
    if (!price) continue
    const p = drawPosition(rng, `seed-${i}`, market, price * (1 + rng.normal() * 0.004), now - rng.int(60_000, 3_600_000))
    if (!crossed(p, price)) book.push(p)
  }
  return book
}

// The position opened in a time slot, if any: the same for every player in the world.
export function slotOpen(seed: string, slot: number, prices: FlowPrices, momentum: FlowMomentum = {}): FlowPosition | null {
  if (!SIM_CROWD) return null
  const rng = createRng(`${seed}:perps-open:${slot}`)
  if (rng.next() >= PERPS_FLOW.openChance) return null
  const market = pickWeighted(rng, FLOW_MARKETS, PERPS_FLOW.marketWeights)
  const price = prices[market]
  if (!price) return null
  // Traders chase the last minute's move a little.
  const bias = Math.max(-0.15, Math.min(0.15, (momentum[market] ?? 0) * 25))
  return drawPosition(rng, `open-${slot}`, market, price, slot * PERPS_FLOW.slotMs, bias)
}

export function startFlow(seed: string, prices: FlowPrices, now: number): FlowState {
  return { book: seedBook(seed, prices, now), lastSlot: Math.floor(now / PERPS_FLOW.slotMs), events: [] }
}

// One step: new opens for the slots that passed, then every position the live price has crossed is liquidated.
export function stepFlow(seed: string, state: FlowState, prices: FlowPrices, momentum: FlowMomentum, now: number): { state: FlowState; fresh: FlowEvent[] } {
  const fresh: FlowEvent[] = []
  const book = [...state.book]
  const slot = Math.floor(now / PERPS_FLOW.slotMs)
  for (let s = Math.max(state.lastSlot + 1, slot - PERPS_FLOW.catchUpSlots); s <= slot; s++) {
    const p = slotOpen(seed, s, prices, momentum)
    if (!p) continue
    book.push(p)
    fresh.push({ kind: 'open', id: p.id, at: p.openedAt, position: p })
  }
  const survivors: FlowPosition[] = []
  for (const p of book) {
    const price = prices[p.market]
    if (price != null && crossed(p, price)) fresh.push({ kind: 'liquidation', id: `liq-${p.id}`, at: now, position: p, price, lossUsd: Math.round(p.sizeUsd / p.leverage) })
    else survivors.push(p)
  }
  const events = [...[...fresh].reverse(), ...state.events].slice(0, PERPS_FLOW.keep)
  return { state: { book: survivors.slice(-PERPS_FLOW.maxBook), lastSlot: Math.max(state.lastSlot, slot), events }, fresh }
}

// Presenter: a whale's 250x long wiped out at the current price.
export function whaleLiquidation(seed: string, market: MarketId, price: number, now: number): FlowEvent | null {
  if (!SIM_CROWD) return null
  const rng = createRng(`${seed}:perps-whale:${now}`)
  const leverage = 250
  const entry = price / (1 - (1 / leverage - PERPS_FLOW.maintenancePct / 100))
  const sizeUsd = Math.round(rng.range(3_200_000, 6_800_000) / 1_000) * 1_000
  const position: FlowPosition = { id: `whale-${now}`, owner: demoAddress(rng), market, side: 'long', sizeUsd, leverage, entry, liq: price, openedAt: now - rng.int(90_000, 900_000) }
  return { kind: 'liquidation', id: `liq-whale-${now}`, at: now, position, price, lossUsd: Math.round(sizeUsd / leverage) }
}

// Liquidated size by side over a recent window.
export function flowTotals(events: readonly FlowEvent[], now: number, windowMs: number): { longsUsd: number; shortsUsd: number; opens: number } {
  let longsUsd = 0
  let shortsUsd = 0
  let opens = 0
  for (const e of events) {
    if (now - e.at > windowMs) continue
    if (e.kind === 'open') opens += 1
    else if (e.position.side === 'long') longsUsd += e.position.sizeUsd
    else shortsUsd += e.position.sizeUsd
  }
  return { longsUsd, shortsUsd, opens }
}
