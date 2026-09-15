import { describe, expect, it } from 'vitest'
import { CURVE, buyCurve, curvePrice, feeBpsAt, graduationProgress, marketCap, newCurve, sellCurve } from '../src/sim/bonding-curve'
import { advanceToken, applyPlayerTrade, botLaunch, initialToken, recentLaunches, rugDrop, type PlayerTokenTrade } from '../src/sim/launchpad'
import { manipBoard } from '../src/sim/manip-board'
import {
  MANIP_BY_ID,
  bookAt,
  crossedLiquidation,
  crowdReaction,
  impactOffset,
  liquidationPrice,
  manipCandles,
  positionPnl,
  priceNow,
  walkBook,
  type Impact,
} from '../src/sim/manip-market'
import { visiblePath } from '../src/sim/trial'
import { buildCutoffRecord } from '../src/store/cutoff'

const SEED = 'm6-seed'
const NOW = Date.parse('2026-09-15T16:00:00Z')

describe('simulated market', () => {
  it('never resets: the price is continuous from one moment to the next', () => {
    const inst = MANIP_BY_ID.RELIC
    const a = priceNow(SEED, inst, NOW, [])
    const b = priceNow(SEED, inst, NOW + 1_000, [])
    expect(Math.abs(Math.log(b / a))).toBeLessThan(0.02)
    expect(priceNow(SEED, inst, NOW, [])).toBe(a)
  })

  it('moves the price with a market order and walks deeper for bigger orders', () => {
    const inst = MANIP_BY_ID.RELIC
    const mid = priceNow(SEED, inst, NOW, [])
    const book = bookAt(SEED, inst, mid, NOW)
    const small = walkBook(book, inst, mid, 'buy', 100)
    const big = walkBook(book, inst, mid, 'buy', 20_000)
    expect(small.avgPrice).toBeGreaterThan(mid)
    expect(big.logImpact).toBeGreaterThan(small.logImpact)
    expect(big.notional).toBeCloseTo(20_000, 6)
    expect(walkBook(book, inst, mid, 'sell', 5_000).lastPrice).toBeLessThan(mid)
  })

  it('fills by units as well as by dollars', () => {
    const inst = MANIP_BY_ID.PARAGON
    const mid = priceNow(SEED, inst, NOW, [])
    const book = bookAt(SEED, inst, mid, NOW)
    const byUsd = walkBook(book, inst, mid, 'buy', 3_000)
    const byQty = walkBook(book, inst, mid, 'buy', byUsd.qty, 'qty')
    expect(byQty.notional).toBeCloseTo(byUsd.notional, 6)
  })

  it('lets a push fade as market makers pull the price back', () => {
    const push: Impact = { instrumentId: 'GOLD', at: NOW, kind: 'you', logImpact: 0.1, rampMs: 0, halfLifeMs: 60_000, size: 1_000 }
    expect(impactOffset(push, NOW)).toBeCloseTo(0.1)
    expect(impactOffset(push, NOW + 60_000)).toBeCloseTo(0.05)
    const inst = MANIP_BY_ID.GOLD
    expect(priceNow(SEED, inst, NOW, [push]) / priceNow(SEED, inst, NOW, [])).toBeCloseTo(Math.exp(0.1), 6)
  })

  it('answers the same order the same way, and ignores small ones', () => {
    const inst = MANIP_BY_ID.RELIC
    expect(crowdReaction(SEED, inst, 'o1', NOW, 0.001)).toBeNull()
    expect(crowdReaction(SEED, inst, 'o2', NOW, 0.05)).toEqual(crowdReaction(SEED, inst, 'o2', NOW, 0.05))
    let follows = 0
    for (let i = 0; i < 400; i++) {
      const r = crowdReaction(SEED, inst, `order-${i}`, NOW, 0.05)
      if (r && r.logImpact > 0) follows++
    }
    expect(follows / 400).toBeGreaterThan(0.3)
    expect(follows / 400).toBeLessThan(0.6)
  })

  it('draws one-minute candles', () => {
    const candles = manipCandles(SEED, MANIP_BY_ID.KEYS, NOW, 30, [])
    expect(candles).toHaveLength(30)
    for (const c of candles) expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close))
  })

  it('liquidates leveraged positions at 90% of the margin', () => {
    expect(liquidationPrice('long', 100, 10)).toBeCloseTo(91)
    expect(liquidationPrice('short', 100, 10)).toBeCloseTo(109)
    expect(crossedLiquidation({ side: 'long', liq: 91 }, 90)).toBe(true)
    expect(positionPnl({ side: 'short', qty: 2, entry: 100 }, 90)).toBe(20)
  })
})

describe('bonding curve', () => {
  it('raises the price as buys come in and pays the creator half the fee', () => {
    const r = buyCurve(newCurve(), 1_000, CURVE.feeBps)
    expect(curvePrice(r.curve)).toBeGreaterThan(curvePrice(newCurve()))
    expect(r.fee).toBeCloseTo(10)
    expect(r.curve.creatorFees).toBeCloseTo(5)
  })

  it('graduates at the target and meets the pool at the same price', () => {
    let c = newCurve()
    const justBefore = buyCurve(c, (CURVE.graduationQuote - 1) / (1 - CURVE.feeBps / 10_000), CURVE.feeBps).curve
    expect(justBefore.graduated).toBe(false)
    const r = buyCurve(c, CURVE.graduationQuote / (1 - CURVE.feeBps / 10_000), CURVE.feeBps)
    c = r.curve
    expect(r.graduatedNow).toBe(true)
    expect(graduationProgress(c)).toBe(1)
    const curveEnd = (CURVE.virtualQuote + CURVE.graduationQuote) ** 2 / (CURVE.virtualQuote * CURVE.virtualTokens)
    expect(curvePrice(c)).toBeCloseTo(curveEnd, 12)
    expect(curvePrice(c) / curvePrice(justBefore)).toBeCloseTo(1, 4)
    expect(CURVE.virtualTokens - (CURVE.virtualQuote * CURVE.virtualTokens) / (CURVE.virtualQuote + CURVE.graduationQuote)).toBeCloseTo(CURVE.curveTokens, 0)
    expect(marketCap(c)).toBeCloseTo(240_000, -2)
  })

  it('prices a vested launch higher for the same raise', () => {
    expect(curvePrice(newCurve(50)) / curvePrice(newCurve())).toBeCloseTo(2, 8)
    const r = buyCurve(newCurve(50), CURVE.graduationQuote / (1 - CURVE.feeBps / 10_000), CURVE.feeBps)
    expect(r.graduatedNow).toBe(true)
    expect(marketCap(r.curve)).toBeCloseTo(480_000, -2)
    expect(newCurve(95).scale).toBeCloseTo(0.2)
  })

  it('gives back what was raised when everything is sold back', () => {
    const bought = buyCurve(newCurve(), 5_000, 0)
    const sold = sellCurve(bought.curve, bought.out, 0)
    expect(sold.out).toBeCloseTo(5_000, 6)
    expect(sold.curve.raised).toBeCloseTo(0, 6)
  })

  it('charges snipers a falling fee in the first minute', () => {
    expect(feeBpsAt(0, true, 0)).toBe(CURVE.sniperStartBps)
    expect(feeBpsAt(0, true, 30_000)).toBeLessThan(CURVE.sniperStartBps)
    expect(feeBpsAt(0, true, 60_000)).toBe(CURVE.feeBps)
    expect(feeBpsAt(0, false, 0)).toBe(CURVE.feeBps)
  })
})

describe('launchpad', () => {
  it('launches the same tokens for the same seed', () => {
    expect(botLaunch(SEED, 42)).toEqual(botLaunch(SEED, 42))
    const list = recentLaunches(SEED, NOW, 60 * 60_000)
    expect(list.length).toBeGreaterThanOrEqual(8)
    for (let i = 1; i < list.length; i++) expect(list[i - 1]!.launchedAt).toBeGreaterThanOrEqual(list[i]!.launchedAt)
  })

  it('tells the same story when replayed, with the player’s trades in place', () => {
    const def = botLaunch(SEED, 4_700_000)
    const trades: PlayerTokenTrade[] = [{ tokenId: def.id, at: def.launchedAt + 42_000, side: 'buy', quote: 500, tokens: 0, dev: false }]
    const end = def.launchedAt + 20 * 60_000
    const once = advanceToken(SEED, def, initialToken(def), end, trades, '@me')
    const stepwise = initialToken(def)
    for (let t = def.launchedAt + 60_000; t <= end; t += 60_000) advanceToken(SEED, def, stepwise, t, trades, '@me')
    expect(stepwise.curve.quote).toBeCloseTo(once.curve.quote, 6)
    const early = advanceToken(SEED, def, initialToken(def), def.launchedAt + 45_000, trades, '@me')
    expect(early.trades.some((t) => t.kind === 'you')).toBe(true)
    const without = advanceToken(SEED, def, initialToken(def), end, [], '@me')
    expect(Math.abs(once.curve.quote - without.curve.quote)).toBeGreaterThan(100)
  })

  it('crashes a rugged token when the creator dumps the launch bag', () => {
    let slot = 4_800_000
    let def = botLaunch(SEED, slot)
    while (def.fate !== 'rug') def = botLaunch(SEED, ++slot)
    const state = advanceToken(SEED, def, initialToken(def), (def.rugAt ?? 0) + 30_000, [], '@me')
    expect(state.ruggedAt).not.toBeNull()
    expect(state.devTokens).toBe(0)
  })

  it('replays presenter pushes: a whale fills the curve, and only a crowd creator can be made to rug', () => {
    const def = { ...botLaunch(SEED, 4_950_000), fate: 'fade' as const, rugAt: null }
    const at = def.launchedAt + 3 * 60_000
    const whale = advanceToken(SEED, def, initialToken(def), at + 10_000, [], '@me', [{ tokenId: def.id, at, kind: 'whale' }])
    expect(whale.graduatedAt).not.toBeNull()
    const crowd = advanceToken(SEED, def, initialToken(def), at + 10_000, [], '@me', [{ tokenId: def.id, at, kind: 'rug' }])
    expect(crowd.ruggedAt).not.toBeNull()
    const mine = { ...def, you: true }
    const safe = advanceToken(SEED, mine, initialToken(mine), at + 10_000, [], '@me', [{ tokenId: def.id, at, kind: 'rug' }])
    expect(safe.ruggedAt).toBeNull()
    expect(safe.devTokens).toBeGreaterThan(0)
  })

  it('turns a big launch bag sold at once into a rug that panics the holders', () => {
    const def = { ...botLaunch(SEED, 4_900_000), you: true, fate: 'moon' as const, rugAt: null, devBuy: 5_000, antiSniper: false }
    const state = advanceToken(SEED, def, initialToken(def), def.launchedAt + 90_000, [], '@me')
    const before = curvePrice(state.curve)
    const holdersBefore = state.botTokens
    applyPlayerTrade(def, state, { tokenId: def.id, at: def.launchedAt + 90_001, side: 'sell', quote: 0, tokens: state.devTokens, dev: true }, '@me')
    expect(state.ruggedAt).not.toBeNull()
    expect(state.trades.some((t) => t.kind === 'rug')).toBe(true)
    expect(state.botTokens).toBeCloseTo(holdersBefore * 0.65, 0)
    expect(curvePrice(state.curve) / before).toBeLessThan(0.7)
    expect(rugDrop(state)).toBeCloseTo(curvePrice(state.curve) / before - 1, 6)
  })

  it('lets the player sell their own launch bag', () => {
    const def = { ...botLaunch(SEED, 4_900_000), you: true, fate: 'moon' as const, rugAt: null }
    const state = advanceToken(SEED, def, initialToken(def), def.launchedAt + 5 * 60_000, [], '@me')
    const bag = state.devTokens
    const fill = applyPlayerTrade(def, state, { tokenId: def.id, at: def.launchedAt + 5 * 60_000 + 1, side: 'sell', quote: 0, tokens: bag, dev: true }, '@me')
    expect(fill.tokens).toBeCloseTo(bag)
    expect(state.devTokens).toBe(0)
    expect(fill.quote).toBeGreaterThan(0)
  })
})

describe('manipulation board and cutoff', () => {
  it('ranks today’s simulated profit and pays H2O and gold, never KEYS', () => {
    const dayStart = Date.parse('2026-09-15T00:00:00Z')
    const board = manipBoard({ seed: SEED, dayKey: '2026-09-15', dayStart, now: dayStart + 12 * 3_600_000, you: { handle: '@me', tier: 'standard', plus: 0, pnlPct: 500, orders: 3 }, top: 5 })
    expect(board.you?.rank).toBe(1)
    expect(board.rows).toHaveLength(5)
    const record = buildCutoffRecord({
      id: 'c1',
      cutoffAt: dayStart + 86_400_000,
      windowStart: dayStart,
      scheduled: true,
      craft: null,
      play: { rank: null, value: null },
      manip: { rank: 1 },
      weekly: null,
      monthly: null,
      firstKeysPaid: true,
      solUsd: 150,
      craftTrades: 0,
    })
    const line = record.lines.find((l) => l.lane === 'manip')
    expect(line?.key).toBe(0)
    expect(line?.h2o).toBeGreaterThan(70)
    expect(line?.gold).toBeGreaterThan(40)
  })

  it('shows the manipulation step in the first 30 minutes', () => {
    const step = visiblePath().find((s) => s.id === 'manipulation')
    expect(step?.route).toBe('/launch')
  })
})
