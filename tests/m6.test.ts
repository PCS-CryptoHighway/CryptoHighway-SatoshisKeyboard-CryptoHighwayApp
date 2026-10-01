import { describe, expect, it } from 'vitest'
import { manipBoard } from '@ch/sk-core/rules/manip-board'
import { buildCutoffRecord } from '../src/store/cutoff'

// The rest of the M6 vectors run in @ch/sk-core (packages/sk-core/tests/m6.test.ts). This one stays here:
// it closes the day through store/cutoff.ts, which is the web app's (WEB-MIMARI-NOTU §8 row H).
const SEED = 'm6-seed'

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
})
