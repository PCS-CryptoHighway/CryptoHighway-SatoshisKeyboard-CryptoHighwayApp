import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Web Blok 467e · W-5 slice 4 (DERSLER KARAR 135 b: the Arcade's one ledger is the server; KARAR 93 b): the Arcade
// screen's info sheets say what /sk/arcade answered, as the screen draws it (store/sunucu/arcade.ts useArcade), the
// same way 464 moved `perps.flow` (rol kuralı: the screen and its ⓘ pages are one role).
//   I1  today's profit and rounds are the server board's `me` row; none → +$0 · 0.
//   I2  my round / running round / last pool / history read my server entries and the followed entry's status.
//   I3  no answer, closed, signed out, OFFLINE each say ServerLine's own approved line; OFFLINE only for offline.
//   I4  the browser's own Arcade ledger (game.arcade) is not read by any of these pages.
//   I5  arcade.stocks and arcade.thin keep reading the live price and the clock.
//   I6  the onboarding Arcade beat still plays its own round in this browser (its server binding is a later slice):
//       its ⓘ sheets say that round (Info `live`, the StrikeStage way), not the Arcade screen's server entries.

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
const { useArcade } = await import('../src/store/sunucu/arcade')
const { TERMINAL_LIVE } = await import('../src/content/info/live/terminal')
const { liveT } = await import('../src/content/info/live/lt')
const { t } = await import('../src/i18n')

const L = liveT('liveTerminal')
const NOW = Date.UTC(2026, 9, 24, 12, 0, 30)
const iso = (ms: number) => new Date(ms).toISOString()
const LOCK = NOW - 30_000
const CLOSE = LOCK + 60_000

// A browser ledger full of numbers the server never said; a page that reads it shows them.
const DECOY = [
  { id: 'x1', market: 'SOL', side: 'down', stake: 777, lockAt: NOW - 10_000, closeAt: NOW + 290_000, lockPrice: 999, finalPools: { up: 4444, down: 3333 }, settlement: undefined },
  { id: 'x2', market: 'ETH', side: 'up', stake: 555, lockAt: NOW - 600_000, closeAt: NOW - 300_000, lockPrice: 1, finalPools: { up: 4444, down: 3333 }, settlement: { outcome: 'win', profit: 8888 } },
]

const ctx = (quote?: number) =>
  ({
    game: { ...useGame.getState(), arcade: DECOY, competition: { ...useGame.getState().competition, windowStart: NOW - 3_600_000 } },
    now: NOW,
    quote: () => (quote == null ? undefined : { price: quote, status: 'live' }),
    server: {},
  }) as never

const summary = (over: Record<string, unknown>) => ({
  id: 'e1', roundId: 'BTC-1m-r1', poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, status: 'LOCKED', lockAt: iso(LOCK), closeAt: iso(CLOSE),
  outcome: null, payout: null, profit: null, jackpot: null, createdAt: iso(LOCK - 20_000), ...over,
})
const ok = <T,>(data: T) => ({ data, failure: null })
const BOARD = { window: 'today', windowStart: iso(Date.UTC(2026, 9, 24)), rows: [], me: { rank: 3, userId: 'u', handle: 'me', profit: 42.5, rounds: 7, you: true }, players: 9 }
const LOCKED = { status: 'LOCKED', poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: iso(LOCK), closeAt: iso(CLOSE), remainingMs: 30_000, live: true, lockPrice: 100, price: 101, multiple: 1.9, streakDays: null }
const SETTLED = {
  status: 'SETTLED', poolId: 'BTC-1m', market: 'BTC', side: 'down', stake: 10, lockAt: iso(LOCK - 120_000), closeAt: iso(LOCK - 60_000), remainingMs: 0, live: true,
  lockPrice: 100, finalPools: { up: 30, down: 10 }, multiple: 3.8, outcome: 'win', winningSide: 'down', payout: 38, profit: 28, jackpot: false, closePrice: 99, refundedGold: false, streakDays: null,
}

const page = (id: string, quote?: number) => TERMINAL_LIVE[id as keyof typeof TERMINAL_LIVE]!(ctx(quote))
const flat = (rows: Array<[string, string]>) => JSON.stringify(rows)

beforeEach(() => useArcade.setState({ pools: undefined, rounds: {}, results: {}, entries: undefined, board: undefined, followed: {}, busy: false }, true))

describe('I1 · today from the server board', () => {
  it('profit and rounds are the board`s me row', () => {
    useArcade.setState({ board: ok(BOARD) as never })
    const rows = page('arcade.board')
    expect(rows[0]![0]).toBe(L('arcade.profitToday'))
    expect(rows[0]![1]).toContain('42.50')
    expect(rows[1]).toEqual([L('arcade.roundsToday'), '7'])
    expect(rows[2]![0]).toBe(L('cutoffIn'))
    expect(page('arcade.page').map((r) => r[0])).toEqual([L('arcade.profitToday'), L('arcade.roundsToday'), L('cutoffIn'), L('arcade.stockPools')])
  })
  it('no row of mine on the board → nothing today', () => {
    useArcade.setState({ board: ok({ ...BOARD, me: null }) as never })
    const rows = page('arcade.board')
    expect(rows[0]![1]).toMatch(/\$0/)
    expect(rows[1]).toEqual([L('arcade.roundsToday'), '0'])
  })
})

describe('I2 · my entries from the server', () => {
  it('my round: the open or locked entry, its lock price the server`s', () => {
    useArcade.setState({ entries: ok({ entries: [summary({})], nextCursor: null, winsInARow: 0 }) as never, followed: { e1: ok(LOCKED) as never } })
    const rows = page('arcade.round')
    expect(rows[0]![0]).toBe(L('round.yours'))
    expect(rows[0]![1]).toContain('Bitcoin')
    expect(rows[0]![1]).toContain('UP')
    expect(rows[0]![1]).toContain('50')
    expect(rows[1]![0]).toBe(L('lockPrice'))
    expect(rows[1]![1]).toContain('100')
    expect(rows[2]![0]).toBe(L('closesIn'))
  })
  it('my round before its lock says when it locks', () => {
    useArcade.setState({ entries: ok({ entries: [summary({ status: 'OPEN', lockAt: iso(NOW + 5_000), closeAt: iso(NOW + 65_000) })], nextCursor: null, winsInARow: 0 }) as never })
    const rows = page('arcade.round')
    expect(rows[1]![0]).toBe(L('round.locksIn'))
  })
  it('no open entry → no round rows', () => {
    useArcade.setState({ entries: ok({ entries: [summary({ status: 'SETTLED', outcome: 'loss', profit: -50, payout: 0, jackpot: false })], nextCursor: null, winsInARow: 0 }) as never })
    expect(page('arcade.round')).toEqual([])
    expect(page('arcade.running')).toEqual([])
  })
  it('running: the server`s lock price against the live price', () => {
    useArcade.setState({ entries: ok({ entries: [summary({})], nextCursor: null, winsInARow: 0 }) as never, followed: { e1: ok(LOCKED) as never } })
    const rows = page('arcade.running', 99)
    expect(rows[0]![0]).toBe(L('running.yours'))
    expect(rows[0]![1]).toContain('Bitcoin')
    expect(rows[1]![1]).toContain('100')
    expect(rows[2]![1]).toContain('99')
    expect(rows[3]).toEqual([L('running.ahead'), 'DOWN'])
  })
  it('last pool: the newest settled entry`s final pools and the server`s multiple', () => {
    useArcade.setState({
      entries: ok({ entries: [summary({}), summary({ id: 'e0', side: 'down', stake: 10, status: 'SETTLED' })], nextCursor: null, winsInARow: 1 }) as never,
      followed: { e1: ok(LOCKED) as never, e0: ok(SETTLED) as never },
    })
    const rows = page('arcade.pool')
    expect(rows[0]![0]).toBe(L('pool.last'))
    expect(rows[0]![1]).toContain('40')
    expect(rows[1]).toEqual([L('pool.yourSide', { side: 'DOWN' }), expect.stringContaining('10')])
    expect(rows[2]![1]).toContain('3.80')
  })
  it('last pool from the pool`s result row when the entry was not followed here', () => {
    useArcade.setState({
      entries: ok({ entries: [summary({ id: 'e0', roundId: 'BTC-1m-r0', side: 'down', stake: 10, status: 'SETTLED', outcome: 'win', profit: 28, payout: 38, jackpot: false })], nextCursor: null, winsInARow: 1 }) as never,
      results: { 'BTC-1m': ok({ poolId: 'BTC-1m', results: [{ roundId: 'BTC-1m-r0', lockAt: iso(LOCK - 120_000), closeAt: iso(LOCK - 60_000), lockPrice: 100, closePrice: 99, result: 'down', pools: { up: 30, down: 10 }, entries: 2 }], streak: null }) as never },
    })
    const rows = page('arcade.pool')
    expect(rows[0]![1]).toContain('40')
    expect(rows).toHaveLength(3)
  })
  it('history: the entries the server keeps, its wins in a row, their profit', () => {
    useArcade.setState({
      entries: ok({
        entries: [summary({}), summary({ id: 'e0', status: 'SETTLED', outcome: 'win', profit: 28, payout: 38, jackpot: false }), summary({ id: 'e-1', status: 'VOID', outcome: 'refund', profit: null })],
        nextCursor: 'c2',
        // The server counts back past this page: its number, not the page's.
        winsInARow: 4,
      }) as never,
    })
    const rows = page('arcade.history')
    expect(rows[0]).toEqual([L('history.entries'), '3'])
    expect(rows[1]).toEqual([L('history.streak'), '4'])
    expect(rows[2]![1]).toContain('28')
  })
})

describe('I3 · each server state says its own line', () => {
  const PAGES = ['arcade.page', 'arcade.board', 'arcade.round', 'arcade.running', 'arcade.pool', 'arcade.history']
  const offline = String(t('account:server.offline'))
  it('asking · closed · signed out · offline', () => {
    for (const id of PAGES) {
      useArcade.setState({ board: undefined, entries: undefined })
      expect(flat(page(id))).toContain(String(t('account:server.asking')))
      const fail = (failure: object) => useArcade.setState({ board: { data: null, failure } as never, entries: { data: null, failure } as never })
      fail({ reason: 'closed' })
      expect(flat(page(id))).toContain(String(t('account:server.closed')))
      fail({ reason: 'signed-out' })
      expect(flat(page(id))).toContain(String(t('account:server.accountRequired')))
      fail({ reason: 'refused', code: 'ACCOUNT_REQUIRED' })
      expect(flat(page(id))).toContain(String(t('account:server.accountRequired')))
      for (const reason of ['closed', 'signed-out']) {
        fail({ reason })
        expect(flat(page(id))).not.toContain(offline)
      }
      fail({ reason: 'offline' })
      expect(flat(page(id))).toContain(offline)
    }
  })
})

describe('I4 · the browser ledger is not read', () => {
  it('no decoy number reaches any Arcade page', () => {
    useArcade.setState({ board: ok({ ...BOARD, me: null }) as never, entries: ok({ entries: [], nextCursor: null, winsInARow: 0 }) as never })
    for (const id of ['arcade.page', 'arcade.board', 'arcade.round', 'arcade.running', 'arcade.pool', 'arcade.history']) {
      const s = flat(page(id, 101))
      for (const n of ['777', '999', '4,444', '7,777', '8,888', '555']) expect(s, `${id} ${n}`).not.toContain(n)
    }
  })
  it('the source of these pages says useArcade, never game.arcade', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'src', 'content', 'info', 'live', 'terminal.ts'), 'utf8')
    expect(src).not.toMatch(/game\.arcade/)
    expect(src).toMatch(/useArcade/)
  })
})

describe('I5 · live price and clock pages stay', () => {
  it('arcade.stocks and arcade.thin', () => {
    expect(page('arcade.stocks')).toHaveLength(2)
    expect(page('arcade.thin', 2).map((r) => r[1]).every((v) => v.includes('2'))).toBe(true)
  })
})

describe('I6 · the onboarding beat says its own round', () => {
  it('every Arcade ⓘ in ArcadeStage carries its own live rows', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'src', 'screens', 'onboarding', 'ArcadeStage.tsx'), 'utf8')
    const infos = src.match(/<Info\s+id="arcade\.[^"]+"[^>]*>/g) ?? []
    expect(infos.length).toBeGreaterThanOrEqual(3)
    for (const tag of infos) expect(tag, tag).toMatch(/live=\{/)
  })
  it('the stage rows: its entry`s round line, lock and close; its locked pool', async () => {
    const { stageRoundRows, stagePoolRows } = await import('../src/screens/onboarding/arcadeStageInfo')
    const e = { id: 's1', roundId: 'r', market: 'BTC', side: 'up', stake: 50, lockAt: NOW - 1_000, closeAt: NOW + 59_000, lockPrice: 100, finalPools: { up: 30, down: 10 } } as never
    const rows = stageRoundRows(e, NOW)
    expect(rows[0]![0]).toBe(L('round.yours'))
    expect(rows[1]).toEqual([L('lockPrice'), expect.stringContaining('100')])
    expect(stagePoolRows(e)[2]![1]).toContain('1.33')
    expect(stageRoundRows(undefined, NOW)).toEqual([])
    expect(stagePoolRows(undefined)).toEqual([])
  })
})
