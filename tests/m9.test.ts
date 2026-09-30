import { describe, expect, it } from 'vitest'
import { fmtOrdinal } from '../src/core/format'
import {
  ARENA,
  arenaBoard,
  botPnlPct,
  duelGold,
  duelOpponent,
  duelOutcome,
  duelPoints,
  eloDelta,
  expectedScore,
  leagueLadder,
  leagueOf,
  nextOut,
  placeForOut,
  royaleBots,
  royaleCosmetic,
  royaleGold,
  royaleMarket,
  royalePoints,
  royaleSchedule,
  type Contender,
} from '../src/sim/arena'
import { visiblePath } from '../src/sim/trial'
import { buildCutoffRecord } from '../src/store/cutoff'

describe('duel and ELO', () => {
  it('rates a win against an equal opponent at +16 and pays more against a stronger one', () => {
    expect(expectedScore(1_200, 1_200)).toBeCloseTo(0.5)
    expect(eloDelta(1_200, 1_200, 1)).toBe(16)
    expect(eloDelta(1_200, 1_200, 0)).toBe(-16)
    expect(eloDelta(1_200, 1_300, 1)).toBeGreaterThan(16)
    expect(eloDelta(1_200, 1_200, 0.5)).toBe(0)
  })

  it('declares the higher percent PnL the winner, with a thin draw band', () => {
    expect(duelOutcome(1.2, 0.8)).toBe(1)
    expect(duelOutcome(-0.5, 0.1)).toBe(0)
    expect(duelOutcome(0.303, 0.3)).toBe(0.5)
    expect([duelGold(1), duelGold(0.5), duelGold(0)]).toEqual([10, 5, 0])
    expect(duelPoints(1, 1_200, 1_320)).toBe(110)
  })

  it('places ratings in leagues', () => {
    expect(leagueOf(1_000).name).toBe('Copper')
    expect(leagueOf(1_200).name).toBe('Iron')
    expect(leagueOf(1_950).name).toBe('Genesis')
    const ladder = leagueLadder('s', 1_234)
    expect(ladder.filter((r) => r.you)).toHaveLength(1)
    for (let i = 1; i < ladder.length; i++) expect(ladder[i - 1]!.elo).toBeGreaterThanOrEqual(ladder[i]!.elo)
  })

  it('finds the same opponent for the same duel, near your rating', () => {
    const a = duelOpponent('s', 'd1', 1_250)!
    expect(a).toEqual(duelOpponent('s', 'd1', 1_250))
    expect(a.elo).toBeGreaterThanOrEqual(1_250 - 120)
    expect(a.elo).toBeLessThanOrEqual(1_250 + 140)
  })

  it('swings a bot’s PnL with its leverage and the side it rides', () => {
    const bot = { ...duelOpponent('s', 'd2', 1_200)!, leverage: 10, bias: 1 as const, skill: 0.5 }
    const up = botPnlPct(bot, 60_000, 0.01)
    const down = botPnlPct({ ...bot, bias: -1 }, 60_000, 0.01)
    expect(up).toBeGreaterThan(down)
    expect(Math.abs(botPnlPct({ ...bot, leverage: 20 }, 60_000, 0.01))).toBeGreaterThan(Math.abs(up) * 1.5)
    expect(botPnlPct({ ...bot, leverage: 250, bias: -1 }, 60_000, 0.2)).toBe(-100)
  })
})

describe('battle royale', () => {
  it('starts on the clock every ten minutes, with a lobby five minutes before', () => {
    const now = Date.parse('2026-09-15T12:03:20Z')
    const s = royaleSchedule(now)
    expect(s.startsAt).toBe(Date.parse('2026-09-15T12:10:00Z'))
    expect(s.lobbyOpensAt).toBe(Date.parse('2026-09-15T12:05:00Z'))
    expect(ARENA.royaleMarkets).toContain(royaleMarket(s.startsAt))
  })

  it('fills the lobby with 19 different players who join before the start', () => {
    const startsAt = Date.parse('2026-09-15T12:10:00Z')
    const bots = royaleBots('s', startsAt)
    expect(bots).toHaveLength(19)
    expect(new Set(bots.map((b) => b.handle)).size).toBe(19)
    for (const b of bots) {
      expect(b.joinsAt).toBeGreaterThanOrEqual(startsAt - ARENA.royaleLobbyMs)
      expect(b.joinsAt).toBeLessThan(startsAt)
    }
    expect(royaleBots('s', startsAt)).toEqual(bots)
  })

  it('knocks out the lowest PnL each minute until one stands', () => {
    const field: Contender[] = [
      { id: 'a', pnlPct: 1.5, out: false },
      { id: 'b', pnlPct: -2, out: false },
      { id: 'c', pnlPct: 0.4, out: false },
      { id: 'd', pnlPct: 0.4, out: false },
    ]
    const order: string[] = []
    for (let id = nextOut(field); id; id = nextOut(field)) {
      order.push(id)
      field.find((c) => c.id === id)!.out = true
    }
    expect(order).toEqual(['b', 'd', 'c'])
    expect(placeForOut(0)).toBe(20)
    expect(placeForOut(19)).toBe(1)
  })

  it('pays the podium most, and the winner an epic cosmetic', () => {
    expect([royaleGold(1), royaleGold(2), royaleGold(3), royaleGold(7), royaleGold(15)]).toEqual([50, 30, 20, 5, 1])
    expect([royaleCosmetic(1), royaleCosmetic(3), royaleCosmetic(4)]).toEqual(['epic', 'rare', null])
    expect(royalePoints(1)).toBeGreaterThan(royalePoints(2))
  })

  it('names places the way the standings show them', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 20, 21, 22].map(fmtOrdinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '20th', '21st', '22nd'])
  })
})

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

  it('shows the duel and the royale in the first 30 minutes', () => {
    const path = visiblePath()
    expect(path.find((s) => s.id === 'duel')?.route).toBe('/arena/duel')
    expect(path.find((s) => s.id === 'royale')?.route).toBe('/arena/royale')
  })
})
