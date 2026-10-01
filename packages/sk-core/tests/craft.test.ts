import { describe, expect, it } from 'vitest'
import { closesMonth, closesWeek, nextCutoffAt, weekKey } from '../src/rules/competition'
import { PLAYER_TEAM_ID, craftBoards, periodBoard } from '../src/rules/craft-field'
import { LANE_POOL_KEYS, laneReward, rentInKeys, teamSplit } from '../src/rules/rewards'

describe('lane rewards', () => {
  it('pays 625 KEYS across the top 100 on the 1/rank curve', () => {
    let total = 0
    for (let r = 1; r <= 100; r++) total += laneReward(r)
    expect(total).toBeCloseTo(LANE_POOL_KEYS, 9)
    expect(laneReward(1)).toBeCloseTo(120.49, 1)
    expect(laneReward(2)).toBeCloseTo(60.25, 1)
    expect(laneReward(10)).toBeCloseTo(12.05, 1)
    expect(laneReward(100)).toBeCloseTo(1.2, 1)
    expect(laneReward(101)).toBe(0)
  })

  it('splits a team reward by contribution and gives negatives nothing', () => {
    expect(teamSplit([3, 1, -2, 0, 1])).toEqual([0.6, 0.2, 0, 0, 0.2])
    expect(teamSplit([-1, -2])).toEqual([0, 0])
  })

  it('prices the first-reward token account rent in KEYS', () => {
    expect(rentInKeys(150, 1)).toBeCloseTo(0.305892, 6)
  })
})

describe('competition windows', () => {
  it('closes the day at the next 00:00 UTC', () => {
    expect(nextCutoffAt(Date.parse('2026-09-15T13:00:00Z'))).toBe(Date.parse('2026-09-16T00:00:00Z'))
  })

  it('closes weeks on Monday and months on the 1st', () => {
    expect(closesWeek(Date.parse('2026-09-21T00:00:00Z'))).toBe(true)
    expect(closesWeek(Date.parse('2026-09-22T00:00:00Z'))).toBe(false)
    expect(closesMonth(Date.parse('2026-10-01T00:00:00Z'))).toBe(true)
    expect(weekKey(Date.parse('2026-09-17T10:00:00Z'))).toBe('2026-09-14')
  })
})

describe('Craft boards', () => {
  const windowStart = Date.parse('2026-09-15T00:00:00Z')
  const player = {
    handle: '@amber_ghost',
    tier: 'paragon' as const,
    plus: 12,
    startBalance: 10_000,
    teamId: PLAYER_TEAM_ID,
    trades: [
      { pnlPct: 8, pnlNet: 40, notional: 1_500, closedAt: windowStart + 3_600_000 },
      { pnlPct: 2, pnlNet: 10, notional: 1_500, closedAt: windowStart + 7_200_000 },
    ],
  }

  it('is deterministic and places the player on every lane', () => {
    const now = windowStart + 12 * 3_600_000
    const a = craftBoards({ seed: 'world', windowStart, now, player })
    const b = craftBoards({ seed: 'world', windowStart, now, player })
    expect(a).toEqual(b)
    expect(a.tradeAvg.you?.value).toBeCloseTo(5, 9)
    expect(a.account.you?.value).toBeCloseTo(0.5, 9)
    expect(a.tradeAvg.rows[0].value).toBeGreaterThanOrEqual(a.tradeAvg.rows[9].value)
    expect(a.tradeAvg.ghost?.rank).toBe((a.tradeAvg.you?.rank ?? 0) - 1)
  })

  it('pays the lane reward for the player’s rank and a team share of at most one', () => {
    const boards = craftBoards({ seed: 'world', windowStart, now: windowStart + 20 * 3_600_000, player })
    const rank = boards.account.you!.rank
    expect(boards.account.yourReward).toBeCloseTo(laneReward(rank), 9)
    expect(boards.team.you?.teamId).toBe(PLAYER_TEAM_ID)
    expect(boards.team.yourShare).toBeGreaterThanOrEqual(0)
    expect(boards.team.yourShare).toBeLessThanOrEqual(1)
    expect(boards.team.topFive.length).toBeLessThanOrEqual(5)
  })

  it('ranks the player on a period board', () => {
    const board = periodBoard({ seed: 'world', periodKey: '2026-09-14', days: 3, lane: 'account', pool: 1_250, player: { handle: '@me', tier: 'standard', plus: 3, value: 50, trades: 9 } })
    expect(board.you?.rank).toBeGreaterThan(0)
    expect(board.ranked).toBe(1_501)
  })
})
