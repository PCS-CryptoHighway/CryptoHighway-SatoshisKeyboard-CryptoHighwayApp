import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Blok 467 · W-3 (DERSLER KARAR 135 b): on the web the only ledger is the game server. The Daily Streak's gold and its
// day 7/30/100 cosmetics are paid by POST /sk/streak/claim (store/sunucu/ilerleme.ts `claimStreakGold`); the browser's
// own `markStreak` counts the day for this browser's screens and mints nothing. The top bar's streak chip draws the
// server's counter (GET /sk/streak), the same one its ⓘ `bar.streak` reads.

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

const DAY = 86_400_000
const T0 = Date.parse('2026-10-01T12:00:00Z')
const src = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8')

describe('W-3 · markStreak mints no gold and no cosmetic', () => {
  beforeEach(() => {
    memory.clear()
    useGame.setState(useGame.getInitialState(), true)
    useGame.setState({ worldSeed: 'w-defter-467' })
    useGame.getState().connectWallet('passkey', T0 - 10 * DAY)
  })

  it('D1 · a counted day leaves the gold where it was', () => {
    const gold = useGame.getState().balances.gold
    expect(useGame.getState().markStreak(T0)).toBe(1)
    expect(useGame.getState().balances.gold).toBe(gold)
  })

  it('D2 · day 7, 30 and 100 add no cosmetic, no badge and no serial', () => {
    const before = useGame.getState()
    for (let d = 0; d < 100; d++) useGame.getState().markStreak(T0 + d * DAY)
    const after = useGame.getState()
    expect(after.streak.days).toBe(100)
    expect(after.balances.gold).toBe(before.balances.gold)
    expect(after.cosmetics).toEqual(before.cosmetics)
    expect(after.streakMilestones).toEqual([])
    expect(after.serialCounter).toBe(before.serialCounter)
    expect(after.streakPing).toBeNull()
  })

  it('D3 · the same day twice counts once', () => {
    useGame.getState().markStreak(T0)
    expect(useGame.getState().markStreak(T0 + 1000)).toBe(1)
    expect(useGame.getState().markStreak(T0 + DAY)).toBe(2)
    expect(useGame.getState().markStreak(T0 + DAY + 1000)).toBe(2)
    expect(useGame.getState().markStreak(T0 + 3 * DAY)).toBe(1)
  })

  it('D4 · the store no longer pays streak gold anywhere', () => {
    expect(src('src/store/store.ts')).not.toMatch(/streakGold\(|STREAK_MILESTONES|source: 'streak'/)
  })
})

describe('W-3 · the top bar chip is the server streak', () => {
  it('D5 · AppBar reads GET /sk/streak, not the browser counter', () => {
    const bar = src('src/components/layout/AppBar.tsx')
    expect(bar).toMatch(/useServerStreak\(\)/)
    expect(bar).not.toMatch(/useGame\(\(s\) => s\.streak\)/)
  })

  it('D6 · the trial-end card draws the server streak, never the browser counter', () => {
    const fx = src('src/components/fx/TrialEndCinematic.tsx')
    expect(fx).toMatch(/s\.streak\?\.data\?\.currentStreak/)
    expect(fx).not.toMatch(/s\.streak\.days/)
  })
})
