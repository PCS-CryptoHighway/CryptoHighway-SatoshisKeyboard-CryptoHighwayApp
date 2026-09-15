import { describe, expect, it } from 'vitest'
import { seedHash } from '../src/sim/hash'
import {
  MF,
  PAL_TIER,
  cellIndex,
  chainMultiplier,
  dropKeycap,
  emptyCells,
  fallMsPerRow,
  landingRow,
  mergeFallBoard,
  mfDropRoll,
  mfGold,
  rangePct,
  spawnTier,
  tierPoints,
} from '../src/sim/merge-fall'
import { visiblePath } from '../src/sim/trial'
import { buildCutoffRecord } from '../src/store/cutoff'

const bottom = MF.rows - 1

describe('Merge Fall box', () => {
  it('stacks keycaps from the bottom and reports a full column', () => {
    const cells = emptyCells()
    expect(landingRow(cells, 0)).toBe(bottom)
    for (let row = 0; row < MF.rows; row++) cells[cellIndex(0, row)] = { id: row + 1, tier: row % 2 }
    expect(landingRow(cells, 0)).toBe(-1)
    expect(dropKeycap(cells, 0, { id: 99, tier: 0 }).placed).toBe(false)
  })

  it('turns two touching keycaps of a tier into one of the next tier', () => {
    const cells = emptyCells()
    cells[cellIndex(0, bottom)] = { id: 1, tier: 0 }
    const r = dropKeycap(cells, 0, { id: 2, tier: 0 })
    expect(r.events).toEqual([{ col: 0, row: bottom - 1, fromTier: 0, toTier: 1, chain: 1, points: 20 }])
    expect(r.cells[cellIndex(0, bottom)]).toEqual({ id: 2, tier: 1 })
    expect(r.cells[cellIndex(0, bottom - 1)]).toBeNull()
  })

  it('chains merges and multiplies their points', () => {
    const cells = emptyCells()
    cells[cellIndex(0, bottom)] = { id: 1, tier: 1 }
    cells[cellIndex(1, bottom)] = { id: 2, tier: 0 }
    const r = dropKeycap(cells, 1, { id: 3, tier: 0 })
    expect(r.events.map((e) => [e.toTier, e.chain, e.points])).toEqual([
      [1, 1, 20],
      [2, 2, 90],
    ])
    expect(r.cells.filter(Boolean)).toEqual([{ id: 3, tier: 2 }])
  })

  it('stops at Primal Ancient Legendary', () => {
    const cells = emptyCells()
    cells[cellIndex(0, bottom)] = { id: 1, tier: PAL_TIER }
    const r = dropKeycap(cells, 0, { id: 2, tier: PAL_TIER })
    expect(r.events).toHaveLength(0)
    expect(r.cells.filter(Boolean)).toHaveLength(2)
    const birth = emptyCells()
    birth[cellIndex(3, bottom)] = { id: 1, tier: PAL_TIER - 1 }
    expect(dropKeycap(birth, 3, { id: 2, tier: PAL_TIER - 1 }).events[0]?.toTier).toBe(PAL_TIER)
  })

  it('scores tiers on a steep curve', () => {
    expect([1, 2, 6].map(tierPoints)).toEqual([20, 60, 4_860])
    expect(chainMultiplier(3)).toBe(2)
  })

  it('spawns Standard to Legendary, the same for the same seed', () => {
    const s = seedHash('m8')
    const tiers = Array.from({ length: 2_000 }, (_, i) => spawnTier(s, i))
    expect(Math.max(...tiers)).toBe(3)
    expect(tiers.filter((t) => t === 0).length / 2_000).toBeCloseTo(0.46, 1)
    expect(spawnTier(s, 7)).toBe(spawnTier(s, 7))
  })
})

describe('fall speed from BTC', () => {
  it('measures the one-minute range and falls faster when it is wide', () => {
    const now = 1_000_000
    expect(rangePct([{ t: now - 70_000, price: 90 }, { t: now - 30_000, price: 100 }, { t: now, price: 101 }], now)).toBeCloseTo((1 / 101) * 100, 6)
    expect(fallMsPerRow(0.02)).toBeGreaterThan(fallMsPerRow(0.1))
    expect(fallMsPerRow(0.1)).toBeGreaterThan(fallMsPerRow(0.3))
    expect(fallMsPerRow(0)).toBe(760)
    expect(fallMsPerRow(5)).toBe(160)
  })
})

describe('Merge Fall rewards', () => {
  it('drops cosmetics more often for higher merges and always for the first drop', () => {
    const roll = (tier: number, i: number) => mfDropRoll({ seed: 's', gameId: 'g', index: i, tier, guaranteed: false })
    const hits = (tier: number) => Array.from({ length: 2_000 }, (_, i) => roll(tier, i)).filter(Boolean).length
    expect(hits(6)).toBeGreaterThan(hits(3))
    expect(hits(1)).toBe(0)
    expect(mfDropRoll({ seed: 's', gameId: 'g', index: 0, tier: 2, guaranteed: true })).not.toBeNull()
    expect(mfGold(3_999)).toBe(9)
    expect(mfGold(1_000_000)).toBe(MF.goldCap)
  })

  it('ranks today’s best score and pays H2O and gold, never KEYS', () => {
    const dayStart = Date.parse('2026-09-15T00:00:00Z')
    const board = mergeFallBoard({ seed: 's', dayKey: '2026-09-15', dayStart, now: dayStart + 12 * 3_600_000, you: { handle: '@me', tier: 'standard', plus: 0, score: 90_000, games: 1 }, top: 3 })
    expect(board.you?.rank).toBe(1)
    const record = buildCutoffRecord({
      id: 'c',
      cutoffAt: dayStart + 86_400_000,
      windowStart: dayStart,
      scheduled: true,
      craft: null,
      play: { rank: null, value: null },
      mergeFall: { rank: 3 },
      weekly: null,
      monthly: null,
      firstKeysPaid: true,
      solUsd: 150,
      craftTrades: 0,
    })
    const line = record.lines.find((l) => l.lane === 'mergeFall')
    expect(line?.key).toBe(0)
    expect(line?.h2o).toBeGreaterThan(20)
  })

  it('shows the Merge Fall step in the first 30 minutes', () => {
    expect(visiblePath().find((s) => s.id === 'merge-fall')?.route).toBe('/merge-fall')
  })
})
