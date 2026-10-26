// Web Blok 472 · the trial path's «Arcade result» step reads the game server (DERSLER KARAR 135 b: on the web the only
// Arcade ledger is the server). The step is done when the server has settled (or voided) one of the player's entries:
// the entries list (/sk/arcade/entries), an entry being followed (/sk/arcade/entry/:id) or the onboarding beat's entry.
// The browser's old local ledger (game.arcade) is not read; no answer is not done.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArcadeEntrySummary, ArcadeStatus } from '../src/api/arcade'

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
const { pathCheck } = await import('../src/store/progress')
const { useArcade } = await import('../src/store/sunucu/arcade')
const { useOnboarding } = await import('../src/screens/onboarding/onboarding')
const { setSession } = await import('../src/api/session')

const summary = (status: ArcadeEntrySummary['status']): ArcadeEntrySummary => ({
  id: `e-${status}`, roundId: 'r1', poolId: 'p1', market: 'SOL', side: 'up', stake: 10, status,
  lockAt: '2026-10-26T10:00:00.000Z', closeAt: '2026-10-26T10:01:00.000Z', outcome: null, payout: null, profit: null, jackpot: null,
  createdAt: '2026-10-26T09:59:00.000Z',
})
const entries = (...st: ArcadeEntrySummary['status'][]) => ({ data: { entries: st.map(summary), nextCursor: null, winsInARow: 0 }, failure: null } as const)
const status = (st: ArcadeStatus['status']) => ({ status: st } as ArcadeStatus)
const settled = () => pathCheck(useGame.getState()).arcadeSettled

beforeEach(() => {
  setSession({ uid: 'u1', token: 't' } as never)
  useArcade.setState({ entries: undefined, followed: {} })
  useOnboarding.setState({ arcadeStatus: null })
  useGame.setState({ arcade: [] })
})
afterEach(() => setSession(null))

describe('Arcade result step (472)', () => {
  it('does not read the local ledger', () => {
    useGame.setState({ arcade: [{ settlement: {} }] as never })
    expect(settled()).toBe(false)
  })
  it('is done when the server settled or voided an entry in the list', () => {
    useArcade.setState({ entries: entries('OPEN', 'LOCKED') })
    expect(settled()).toBe(false)
    useArcade.setState({ entries: entries('LOCKED', 'SETTLED') })
    expect(settled()).toBe(true)
    useArcade.setState({ entries: entries('VOID') })
    expect(settled()).toBe(true)
  })
  it('is not done without an answer', () => {
    useArcade.setState({ entries: { data: null, failure: { reason: 'offline' } } as never })
    expect(settled()).toBe(false)
  })
  it('counts a followed entry the server settled', () => {
    useArcade.setState({ followed: { a: { data: status('LOCKED'), failure: null } } })
    expect(settled()).toBe(false)
    useArcade.setState({ followed: { a: { data: status('SETTLED'), failure: null } } })
    expect(settled()).toBe(true)
  })
  it("counts the onboarding beat's entry once the server's answer is final", () => {
    useOnboarding.setState({ arcadeStatus: status('LOCKED') })
    expect(settled()).toBe(false)
    useOnboarding.setState({ arcadeStatus: status('VOID') })
    expect(settled()).toBe(true)
  })
  it("another session does not see the last player's entries", () => {
    useArcade.setState({ entries: entries('SETTLED') })
    setSession({ uid: 'u2', token: 't' } as never)
    expect(settled()).toBe(false)
  })
})
