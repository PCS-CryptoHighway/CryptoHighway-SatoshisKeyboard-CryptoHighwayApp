// Web Blok 467 · W-5 slice 2 (DERSLER KARAR 135 b: the Arcade's only ledger is the server; KARAR 93 b: no answer →
// OFFLINE, a closed surface → its closed line). store/sunucu/arcade.ts holds what /sk/arcade answered and nothing else.
//   S  the store's answers: pools · one pool's round · its results · my entries · today's board · one entry followed;
//      each `{ data, failure }` (store/sunucu/ekonomi.ts Answer), a 404 'closed', no answer 'offline'.
//   E  entering: the POST is the only write; nothing is added in this browser before or after it. 201 → the entry is
//      followed and the pools, round and my entries are read again; a 409 keeps the server's code; one entry at a time.
//   R  the refusal lines: every ENTRY_REFUSALS code has a line, and each is an existing catalog line (no new byte):
//      NO_GOLD · NO_FUNDS · ALREADY_IN the old toasts, PRICE_OFFLINE `arcade:fiyatYok`, ACCOUNT_REQUIRED the account
//      sentence; ROUND_LOCKED its own line `toast.roundLocked` (TR onay 115: the RN/iOS twin's bytes, not pending).
//   L  the open markets: a web pool is open only when the server lists it; the rest are closed, never filled in.
//   X  another player's session sees none of these answers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const memory = new Map<string, string>()
const storage = () => ({
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})
vi.stubGlobal('localStorage', storage())

const { setSession } = await import('../src/api/session')
const { ENTRY_REFUSALS } = await import('../src/api/arcade')
const store = await import('../src/store/sunucu/arcade')
const en = (await import('../src/i18n/en/arcadeScreen.json')).default as Record<string, string>

type Reply = { status: number; body: unknown }
type Seen = { method: string; path: string; query: string; body: unknown }
function serve(routes: Record<string, Reply | (() => Reply)>) {
  const seen: Seen[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const [rawPath, query = ''] = String(url).replace(/^\/sk-api/, '').split('?')
    const path = decodeURIComponent(rawPath!)
    const method = init?.method ?? 'GET'
    seen.push({ method, path, query, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const route = routes[`${method} ${path}`]
    const r = typeof route === 'function' ? route() : route
    if (!r) return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 })
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } })
  }))
  return seen
}

const T = '2026-10-24T12:00:00.000Z'
const round = { id: 'BTC-1m-1792843260000', openAt: T, lockAt: T, closeAt: T }
const card = { id: 'BTC-1m', market: 'BTC', name: 'Bitcoin', symbol: 'BTC', source: 'binance', roundMs: 60_000, stock: false, live: true, round, pools: { up: 50, down: 10 }, entries: 2, myEntryId: null }
const POOLS = { pools: [card, { ...card, id: 'SOL-5m', market: 'SOL', roundMs: 300_000 }], entryGold: 1, stakes: [10, 50, 100, 500], defaultStake: 50, callLeadMs: 10_000 }
const ROUND = { id: round.id, poolId: 'BTC-1m', market: 'BTC', openAt: T, lockAt: T, closeAt: T, roundMs: 60_000, callLeadMs: 10_000, entryGold: 1, stakes: [10, 50, 100, 500], defaultStake: 50, pools: { up: 0, down: 0 }, entries: 0, live: true, myEntryId: null }
const ENTRY = { id: 'e1', round: round.id, poolId: 'BTC-1m', side: 'up', stake: 50, lockAt: T, closeAt: T }
const ENTRIES = { entries: [], nextCursor: null, winsInARow: 0 }
const OPEN = { poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: T, closeAt: T, remainingMs: 1000, live: true, status: 'OPEN', multiple: 1.8 }
const RESULTS = { poolId: 'BTC-1m', results: [], streak: null }
const BOARD = { window: 'today', windowStart: T, rows: [], me: null, players: 0 }

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0))
}

beforeEach(() => setSession({ uid: 'player-1', token: async () => 'token' }))
afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', storage())
})

describe('S · the store holds only what the server answered', () => {
  it('S1 · every read lands as { data, failure: null }', async () => {
    serve({
      'GET /sk/arcade/pools': { status: 200, body: POOLS },
      'GET /sk/arcade/round': { status: 200, body: ROUND },
      'GET /sk/arcade/results': { status: 200, body: RESULTS },
      'GET /sk/arcade/entries': { status: 200, body: ENTRIES },
      'GET /sk/arcade/board': { status: 200, body: BOARD },
      'GET /sk/arcade/entry/e1': { status: 200, body: OPEN },
    })
    await Promise.all([store.refreshArcadePools(), store.refreshArcadeRound('BTC-1m'), store.refreshArcadeResults('BTC-1m'), store.refreshArcadeEntries(), store.refreshArcadeBoard(), store.refreshArcadeEntry('e1')])
    const s = store.useArcade.getState()
    expect(s.pools).toEqual({ data: POOLS, failure: null })
    expect(s.rounds['BTC-1m']).toEqual({ data: ROUND, failure: null })
    expect(s.results['BTC-1m']).toEqual({ data: RESULTS, failure: null })
    expect(s.entries).toEqual({ data: ENTRIES, failure: null })
    expect(s.board).toEqual({ data: BOARD, failure: null })
    expect(s.followed.e1).toEqual({ data: OPEN, failure: null })
  })

  it('S2 · 404 closed · no answer offline · a changed body malformed; nothing is filled in', async () => {
    serve({ 'GET /sk/arcade/board': { status: 200, body: { ...BOARD, players: 'many' } } })
    await Promise.all([store.refreshArcadePools(), store.refreshArcadeBoard()])
    expect(store.useArcade.getState().pools).toEqual({ data: null, failure: { reason: 'closed' } })
    expect(store.useArcade.getState().board).toEqual({ data: null, failure: { reason: 'malformed' } })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    await store.refreshArcadeEntries()
    expect(store.useArcade.getState().entries).toEqual({ data: null, failure: { reason: 'offline' } })
  })

  it('S3 · without a session nothing is asked and nothing is kept', async () => {
    setSession(null)
    const seen = serve({})
    await store.refreshArcadePools()
    expect(seen).toEqual([])
    expect(store.useArcade.getState().pools).toBeUndefined()
  })
})

describe('E · entering is one POST to the server', () => {
  it('E1 · 201: the entry is followed; pools, round and my entries are read again; no local entry', async () => {
    const seen = serve({
      'POST /sk/arcade/entry': { status: 201, body: ENTRY },
      'GET /sk/arcade/pools': { status: 200, body: POOLS },
      'GET /sk/arcade/round': { status: 200, body: ROUND },
      'GET /sk/arcade/entries': { status: 200, body: ENTRIES },
      'GET /sk/arcade/entry/e1': { status: 200, body: OPEN },
    })
    const out = await store.enterArcade({ poolId: 'BTC-1m', side: 'up', stake: 50 })
    expect(out).toEqual({ kind: 'entered', entry: ENTRY })
    expect(seen[0]).toMatchObject({ method: 'POST', path: '/sk/arcade/entry', body: { poolId: 'BTC-1m', side: 'up', stake: 50 } })
    expect(seen.slice(1).map((s) => `${s.method} ${s.path}`).sort()).toEqual(['GET /sk/arcade/entries', 'GET /sk/arcade/entry/e1', 'GET /sk/arcade/pools', 'GET /sk/arcade/round'])
    expect(store.useArcade.getState().followed.e1).toEqual({ data: OPEN, failure: null })
    expect(store.useArcade.getState().busy).toBe(false)
  })

  it('E2 · 409 keeps the code; the pools are read again; nothing else changes', async () => {
    for (const code of ENTRY_REFUSALS) {
      serve({ 'POST /sk/arcade/entry': { status: 409, body: { status: 'error', message: 'x', code } }, 'GET /sk/arcade/pools': { status: 200, body: POOLS } })
      expect(await store.enterArcade({ poolId: 'BTC-1m', side: 'down', stake: 10 })).toEqual({ kind: 'refused', code })
    }
    expect(store.useArcade.getState().followed).toEqual({})
  })

  it('E3 · one entry at a time; no session → signed-out, nothing posted', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const seen = serve({ 'POST /sk/arcade/entry': { status: 201, body: ENTRY } })
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>
    const original = fetchMock.getMockImplementation() as (url: string, init?: RequestInit) => Promise<Response>
    fetchMock.mockImplementationOnce(async (...a: unknown[]) => { await gate; return original(...(a as [string, RequestInit])) })
    const first = store.enterArcade({ poolId: 'BTC-1m', side: 'up', stake: 50 })
    expect(await store.enterArcade({ poolId: 'BTC-1m', side: 'up', stake: 50 })).toEqual({ kind: 'busy' })
    release()
    await first
    setSession(null)
    const before = seen.length
    expect(await store.enterArcade({ poolId: 'BTC-1m', side: 'up', stake: 50 })).toEqual({ kind: 'failed', reason: 'signed-out' })
    expect(seen.length).toBe(before)
  })
})

describe('R · every refusal has an existing line', () => {
  it('R1 · NO_GOLD · NO_FUNDS · ALREADY_IN · PRICE_OFFLINE · ACCOUNT_REQUIRED · ROUND_LOCKED', () => {
    expect(store.refusalLine('NO_GOLD')).toEqual({ key: 'arcadeScreen:toast.noGold' })
    expect(store.refusalLine('NO_FUNDS')).toEqual({ key: 'events:hata.bakiye' })
    expect(store.refusalLine('ALREADY_IN')).toEqual({ key: 'arcadeScreen:toast.alreadyIn' })
    expect(store.refusalLine('PRICE_OFFLINE')).toEqual({ key: 'arcade:fiyatYok' })
    expect(store.refusalLine('ACCOUNT_REQUIRED')).toEqual({ key: 'account:server.accountRequired' })
    expect(store.refusalLine('ROUND_LOCKED')).toEqual({ key: 'arcadeScreen:toast.roundLocked' })
    expect(store.refusalLine('SOMETHING_NEW')).toEqual({ key: 'account:server.refused', vars: { code: 'SOMETHING_NEW' } })
    expect(en['toast.noGold']).toBeTruthy()
  })

  it('R2 · toast.roundLocked: the approved bytes (onay 115), right under toast.alreadyIn, not pending', async () => {
    const { createHash } = await import('node:crypto')
    const { readFileSync } = await import('node:fs')
    const sha12 = (v: string) => createHash('sha256').update(Buffer.from(v, 'utf8')).digest('hex').slice(0, 12)
    const file = (lang: string) => readFileSync(new URL(`../src/i18n/${lang}/arcadeScreen.json`, import.meta.url), 'utf8')
    for (const [lang, bytes, sha] of [['en', 'The round is already locked.', 'e1875eba6358'], ['tr', 'Tur çoktan kilitlendi.', '2152ef3175b2']] as const) {
      const cat = JSON.parse(file(lang)) as Record<string, string>
      expect(cat['toast.roundLocked'], lang).toBe(bytes)
      expect(sha12(cat['toast.roundLocked']!), lang).toBe(sha)
      const keys = Object.keys(cat)
      expect(keys.indexOf('toast.roundLocked'), lang).toBe(keys.indexOf('toast.alreadyIn') + 1)
    }
    const pending = JSON.parse(readFileSync(new URL('../src/i18n/tr-pending.json', import.meta.url), 'utf8')) as Record<string, string[]>
    expect(pending.arcadeScreen ?? []).not.toContain('toast.roundLocked')
  })
})

describe('L · a web pool is open only when the server lists it', () => {
  it('L1 · listed → its card; unlisted → closed; no list → unknown (null)', () => {
    const list = { data: POOLS, failure: null } as const
    expect(store.serverPool(list, 'BTC-1m')).toMatchObject({ id: 'BTC-1m' })
    expect(store.serverPool(list, 'AAPL-5m')).toBe('closed')
    expect(store.serverPool(list, 'KEYS-15m')).toBe('closed')
    expect(store.serverPool(undefined, 'BTC-1m')).toBeNull()
    expect(store.serverPool({ data: null, failure: { reason: 'offline' } }, 'BTC-1m')).toBeNull()
  })
})

describe('X · another session sees nothing of the last one', () => {
  it('X1 · a session change forgets every answer', async () => {
    serve({ 'GET /sk/arcade/pools': { status: 200, body: POOLS } })
    await store.refreshArcadePools()
    expect(store.useArcade.getState().pools).toBeDefined()
    setSession({ uid: 'player-2', token: async () => 'token2' })
    await flush()
    expect(store.useArcade.getState().pools).toBeUndefined()
    expect(store.useArcade.getState().followed).toEqual({})
  })
})
