import { describe, expect, it } from 'vitest'
import { arenaBoard } from '@ch/sk-core/rules/arena'
import { buildCutoffRecord } from '../src/store/cutoff'

// The rest of the M9 vectors run in @ch/sk-core (packages/sk-core/tests/m9.test.ts). This one stays here:
// it closes the day through store/cutoff.ts, which is the web app's (WEB-MIMARI-NOTU §8 row H).
describe('Arena board and cutoff', () => {
  it('ranks today’s arena points and pays H2O and gold, never KEYS', () => {
    const dayStart = Date.parse('2026-09-15T00:00:00Z')
    const board = arenaBoard({ seed: 's', dayKey: '2026-09-15', dayStart, now: dayStart + 12 * 3_600_000, you: { handle: '@me', tier: 'standard', plus: 0, points: 50_000, matches: 3 }, top: 3 })
    expect(board.you?.rank).toBe(1)
    const record = buildCutoffRecord({
      id: 'c',
      cutoffAt: dayStart + 86_400_000,
      windowStart: dayStart,
      scheduled: true,
      craft: null,
      play: { rank: null, value: null },
      arena: { rank: 2 },
      weekly: null,
      monthly: null,
      firstKeysPaid: true,
      solUsd: 150,
      craftTrades: 0,
    })
    const line = record.lines.find((l) => l.lane === 'arena')
    expect(line?.key).toBe(0)
    expect(line?.h2o).toBeGreaterThan(30)
  })
})
