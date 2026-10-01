import { beforeEach, describe, expect, it, vi } from 'vitest'

// The store persists to browser storage; an in-memory stand-in keeps it quiet here.
const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { useGame } = await import('../src/store/store')
const { ARENA, royaleCosmetic, royaleGold, royaleSchedule } = await import('@ch/sk-core/rules/arena')

const T0 = Date.parse('2026-09-15T12:03:20Z')

beforeEach(() => {
  memory.clear()
  useGame.setState(useGame.getInitialState(), true)
  useGame.setState({ worldSeed: 'royale-test' })
  useGame.getState().connectWallet('passkey', T0)
  // The Daily Streak pays once a day; count it here so a seat or a duel doesn't move the gold these checks compare.
  useGame.getState().markStreak(T0)
})

describe('battle royale in the store', () => {
  it('runs a whole royale: 19 knockouts, a frozen winner and one reward', () => {
    const goldBefore = useGame.getState().balances.gold
    expect(useGame.getState().joinRoyale(T0)).toBe('ok')
    const seat = useGame.getState().arena.royale!
    expect(seat.startsAt).toBe(royaleSchedule(T0).startsAt)
    expect(useGame.getState().balances.gold).toBeCloseTo(goldBefore - seat.gold)

    useGame.getState().royaleTick(100_000, seat.startsAt)
    expect(useGame.getState().arena.royale!.startPrice).toBe(100_000)
    for (let i = 1; i <= 19; i++) useGame.getState().royaleTick(100_000, seat.startsAt + i * ARENA.eliminationMs)

    const r = useGame.getState().arena.royale!
    expect(r.outs.map((o) => o.place)).toEqual(Array.from({ length: 19 }, (_, i) => 20 - i))
    expect(r.finished).toBe(true)
    expect(new Set([...r.outs.map((o) => o.id), r.winner!.id]).size).toBe(20)
    const place = r.yourPlace!
    expect(place).toBeGreaterThanOrEqual(1)
    const records = useGame.getState().arena.royales
    expect(records).toHaveLength(1)
    expect(records[0]!.place).toBe(place)
    expect(useGame.getState().balances.gold).toBeCloseTo(goldBefore - seat.gold + royaleGold(place))
    expect(useGame.getState().cosmetics.filter((c) => c.source === 'arena')).toHaveLength(royaleCosmetic(place) ? 1 : 0)

    useGame.getState().royaleTick(100_000, seat.startsAt + 30 * ARENA.eliminationMs)
    expect(useGame.getState().arena.royales).toHaveLength(1)
  })

  it('refunds the battery before the start and keeps you seated once it runs', () => {
    const gold = useGame.getState().balances.gold
    useGame.getState().joinRoyale(T0)
    expect(useGame.getState().joinRoyale(T0)).toBe('busy')
    useGame.getState().leaveRoyale(T0 + 1_000)
    expect(useGame.getState().arena.royale).toBeNull()
    expect(useGame.getState().balances.gold).toBeCloseTo(gold)

    useGame.getState().joinRoyale(T0)
    const seat = useGame.getState().arena.royale!
    useGame.getState().leaveRoyale(seat.startsAt + 5_000)
    expect(useGame.getState().arena.royale).not.toBeNull()
  })

  it('starts now and speeds up for the presenter, and never leaves a position open at the end', () => {
    useGame.getState().joinRoyale(T0)
    useGame.getState().startRoyaleNow(T0 + 2_000)
    useGame.getState().setRoyaleFast(true, T0 + 2_000)
    const seat = useGame.getState().arena.royale!
    expect(seat.startsAt).toBe(T0 + 2_000)
    expect(seat.intervalMs).toBe(ARENA.fastEliminationMs)

    useGame.getState().royaleTick(100_000, seat.startsAt)
    useGame.getState().royaleTrade({ action: 'long', price: 100_000, now: seat.startsAt + 500 })
    expect(useGame.getState().arena.royale!.position?.side).toBe('long')

    useGame.getState().royaleTick(100_400, seat.startsAt + 19 * ARENA.fastEliminationMs)
    const r = useGame.getState().arena.royale!
    expect(r.finished).toBe(true)
    expect(r.outs).toHaveLength(19)
    expect(r.position).toBeNull()
  })

  it('counts a royale seat as the day’s position for the Daily Streak', () => {
    useGame.setState({ streak: { days: 0, lastDay: null } })
    expect(useGame.getState().joinRoyale(T0)).toBe('ok')
    expect(useGame.getState().streak.days).toBe(1)
  })
})

describe('duel in the store', () => {
  it('counts a forfeit as a loss that pays nothing, whatever the PnL', () => {
    expect(useGame.getState().startDuel({ market: 'BTC', durationMs: 60_000, price: 100_000, now: T0 })).toBe('ok')
    const elo = useGame.getState().arena.elo
    const gold = useGame.getState().balances.gold
    useGame.getState().duelTrade({ action: 'long', price: 100_000, now: T0 + 1_000 })
    const record = useGame.getState().finishDuel(103_000, T0 + 5_000, true)!
    expect(record.outcome).toBe(0)
    expect(record.forfeit).toBe(true)
    expect(record.gold).toBe(0)
    expect(record.points).toBe(0)
    expect(record.youPct).toBeGreaterThan(0)
    expect(useGame.getState().arena.elo).toBeLessThan(elo)
    expect(useGame.getState().balances.gold).toBeCloseTo(gold)
    expect(useGame.getState().arena.duel).toBeNull()
  })
})
