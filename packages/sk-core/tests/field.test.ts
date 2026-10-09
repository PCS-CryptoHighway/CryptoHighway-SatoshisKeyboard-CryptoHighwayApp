import { describe, expect, it } from 'vitest'
import { playBoard, strikeField } from '../src/rules/field'

const args = { seed: 'world', minuteKey: 42, marketMovePct: 0.05, playersLive: 3_000 }

describe('demo player field', () => {
  it('is deterministic for the same minute', () => {
    expect(strikeField({ ...args, playerPnlPct: 0.3 })).toEqual(strikeField({ ...args, playerPnlPct: 0.3 }))
  })

  it('ranks a better result higher', () => {
    const low = strikeField({ ...args, playerPnlPct: -1 })!
    const high = strikeField({ ...args, playerPnlPct: 1 })!
    expect(high.percentile!).toBeGreaterThan(low.percentile!)
    expect(high.rankAfter).toBeLessThan(low.rankAfter)
    expect(high.rankAfter).toBeLessThanOrEqual(high.rankAtZero)
  })

  it('places you among the live players on the daily board', () => {
    const board = playBoard({
      seed: 'world',
      dayKey: '2026-09-15',
      dayStart: 0,
      now: 43_200_000,
      playersLive: 3_000,
      you: { handle: '@amber_ghost', tier: 'paragon', plus: 30, pnlPct: 2 },
    })
    expect(board.rows).toHaveLength(8)
    expect(board.rows[0].pnlPct).toBeGreaterThanOrEqual(board.rows[7].pnlPct)
    expect(board.you?.rank).toBeGreaterThan(0)
    expect(board.total).toBe(3_001)
  })
})
