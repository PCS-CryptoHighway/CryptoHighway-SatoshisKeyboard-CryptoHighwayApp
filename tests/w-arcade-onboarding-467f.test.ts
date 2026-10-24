// Web Blok 467f · W-5: the onboarding Arcade beat on the game server (DERSLER KARAR 135 b: on the web the only ledger
// is the server; KARAR 93 b: no answer → OFFLINE). The beat asks /sk/onboarding/arcade/{round,entry,entry/:id} (Server
// sk.kimlikli.route.ts: the same handlers as /sk/arcade, the same flag, the same account gate), the way iOS
// SKUyanisArcadeServisi and RN sk/uyanis/servis/istemci.ts do.
//   F  the flow's answers: the round, an entry (one POST of the round on the card), its status; each as the server
//      said it, nothing entered, settled or paid in this browser.
//   G  a visitor the server does not take: no session or 401 / 409 ACCOUNT_REQUIRED → the account sentence, 404 → the
//      closed line, no answer → OFFLINE (iOS SKArcadeHatasi.sinifla + SKArcadeKapaliKarti, the forge ServerLine).
//   P  the presenter jump (DEV only) builds the Server's shapes, never the local ledger.
//   S  the source: no local round, crowd or entry in the stage or the jump.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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
const flow = await import('../src/screens/onboarding/arcadeFlow')
const { useOnboarding } = await import('../src/screens/onboarding/onboarding')
const { useGame } = await import('../src/store/store')

const read = (f: string) => readFileSync(join(import.meta.dirname, '..', f), 'utf8')

type Reply = { status: number; body: unknown }
type Seen = { method: string; path: string; body: unknown }
function serve(routes: Record<string, Reply | 'throw'>) {
  const seen: Seen[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const path = decodeURIComponent(String(url).replace(/^\/sk-api/, '').split('?')[0]!)
    const method = init?.method ?? 'GET'
    seen.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const r = routes[`${method} ${path}`]
    if (r === 'throw') throw new TypeError('Failed to fetch')
    if (!r) return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 })
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } })
  }))
  return seen
}

const T = '2026-10-24T12:00:00.000Z'
const ROUND = { id: 'BTC-1m-1792843260000', poolId: 'BTC-1m', market: 'BTC', openAt: T, lockAt: T, closeAt: T, roundMs: 60_000, callLeadMs: 10_000, entryGold: 1, stakes: [10, 50, 100, 500], defaultStake: 50, pools: { up: 0, down: 0 }, entries: 0, live: true, myEntryId: null }
const ENTRY = { id: 'e1', round: ROUND.id, poolId: 'BTC-1m', side: 'up', stake: 50, lockAt: T, closeAt: T }
const COMMON = { poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: T, closeAt: T, remainingMs: 1000, live: true }
const LOCKED = { ...COMMON, status: 'LOCKED', lockPrice: 100, price: 101, multiple: 1, streakDays: 1 }
const SETTLED = { ...COMMON, status: 'SETTLED', lockPrice: 100, finalPools: { up: 50, down: 0 }, multiple: 1, outcome: 'refund', winningSide: 'up', payout: 50, profit: 0, jackpot: false, closePrice: 101, refundedGold: false, streakDays: 1 }

const R = '/sk/onboarding/arcade/round'
const E = '/sk/onboarding/arcade/entry'

beforeEach(() => {
  useOnboarding.getState().reset()
  setSession({ uid: 'player-1', token: async () => 'token' })
})
afterEach(() => {
  flow.stopArcadeFlow()
  setSession(null)
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', storage())
})

describe('F · the beat holds only what /sk/onboarding/arcade answered', () => {
  it('F1 · the round is the onboarding route’s answer', async () => {
    const seen = serve({ [`GET ${R}`]: { status: 200, body: ROUND } })
    await flow.askStageRound()
    expect(seen.map((s) => `${s.method} ${s.path}`)).toEqual([`GET ${R}`])
    expect(useOnboarding.getState().arcadeRound).toEqual({ data: ROUND, failure: null })
  })

  it('F2 · an entry is one POST of the round on the card; nothing lands in the local ledger', async () => {
    const before = useGame.getState().arcade.length
    const seen = serve({ [`GET ${R}`]: { status: 200, body: ROUND }, [`POST ${E}`]: { status: 201, body: ENTRY }, [`GET ${E}/e1`]: { status: 200, body: LOCKED } })
    await flow.askStageRound()
    const out = await flow.enterStage('up', 50)
    expect(out).toEqual({ kind: 'entered' })
    expect(seen.find((s) => s.method === 'POST')).toEqual({ method: 'POST', path: E, body: { roundId: ROUND.id, side: 'up', stake: 50 } })
    expect(useOnboarding.getState().arcadeEntry).toEqual(ENTRY)
    expect(useGame.getState().arcade.length).toBe(before)
  })

  it('F3 · a 409 keeps the server’s code; the entry stays empty', async () => {
    serve({ [`GET ${R}`]: { status: 200, body: ROUND }, [`POST ${E}`]: { status: 409, body: { code: 'ROUND_LOCKED' } } })
    await flow.askStageRound()
    expect(await flow.enterStage('down', 10)).toEqual({ kind: 'refused', code: 'ROUND_LOCKED' })
    expect(useOnboarding.getState().arcadeEntry).toBeNull()
  })

  it('F4 · no round on the card, no POST', async () => {
    const seen = serve({})
    expect(await flow.enterStage('up', 50)).toEqual({ kind: 'busy' })
    expect(seen).toEqual([])
  })

  it('F5 · the status is GET entry/:id as it came (LOCKED, then SETTLED)', async () => {
    serve({ [`GET ${R}`]: { status: 200, body: ROUND }, [`POST ${E}`]: { status: 201, body: ENTRY }, [`GET ${E}/e1`]: { status: 200, body: LOCKED } })
    await flow.askStageRound()
    await flow.enterStage('up', 50)
    await flow.askStageEntry()
    expect(useOnboarding.getState().arcadeStatus?.status).toBe('LOCKED')
    serve({ [`GET ${E}/e1`]: { status: 200, body: SETTLED } })
    await flow.askStageEntry()
    expect(useOnboarding.getState().arcadeStatus).toMatchObject({ status: 'SETTLED', outcome: 'refund', closePrice: 101 })
  })

  it('F6 · the next round clears the entry and asks again', async () => {
    serve({ [`GET ${R}`]: { status: 200, body: ROUND }, [`POST ${E}`]: { status: 201, body: ENTRY }, [`GET ${E}/e1`]: { status: 200, body: SETTLED } })
    await flow.askStageRound()
    await flow.enterStage('up', 50)
    await flow.askStageEntry()
    flow.clearStageRound()
    const s = useOnboarding.getState()
    expect([s.arcadeRound, s.arcadeEntry, s.arcadeStatus]).toEqual([null, null, null])
  })
})

describe('G · a visitor the server does not take sees the server’s reason', () => {
  it('G1 · no session: the account failure, no request', async () => {
    setSession(null)
    const seen = serve({})
    await flow.askStageRound()
    expect(seen).toEqual([])
    expect(useOnboarding.getState().arcadeRound?.failure?.reason).toBe('signed-out')
  })
  it('G2 · 404 closed · 409 ACCOUNT_REQUIRED · no answer offline', async () => {
    serve({})
    await flow.askStageRound()
    expect(useOnboarding.getState().arcadeRound?.failure?.reason).toBe('closed')
    serve({ [`GET ${R}`]: { status: 409, body: { code: 'ACCOUNT_REQUIRED' } } })
    await flow.askStageRound()
    expect(useOnboarding.getState().arcadeRound?.failure).toMatchObject({ code: 'ACCOUNT_REQUIRED' })
    serve({ [`GET ${R}`]: 'throw' })
    await flow.askStageRound()
    expect(useOnboarding.getState().arcadeRound?.failure?.reason).toBe('offline')
  })
  it('G3 · the stage draws a failure with the forge ServerLine (the Arcade screen’s line) and keeps the way to the terminal', () => {
    const src = read('src/screens/onboarding/ArcadeStage.tsx')
    expect(src).toContain("import { ServerLine } from '../forge/ServerLine'")
    expect(src).toMatch(/<ServerLine failure=\{[^}]*failure/)
    expect(src).toMatch(/strike:arcade\.openTerminal/)
  })
})

describe('P · the presenter jump builds the Server’s shapes', () => {
  it('P1 · arcade-locked: a LOCKED status on the beat, nothing in the local ledger', async () => {
    const { jumpToBeat } = await import('../src/screens/onboarding/jump')
    const { usePrices } = await import('../src/store/prices')
    const { MARKET_BY_ID } = await import('@ch/sk-core/config/markets')
    usePrices.setState({ quotes: { [MARKET_BY_ID.BTC.symbol]: { price: 100, prev: 100, ts: Date.parse(T), status: 'live' } as never } })
    const before = useGame.getState().arcade.length
    expect(jumpToBeat('arcade-locked')).toBe(true)
    const s = useOnboarding.getState()
    expect(s.arcadeEntry).not.toBeNull()
    expect(s.arcadeStatus?.status).toBe('LOCKED')
    expect(useGame.getState().arcade.length).toBe(before)
  })
  it('P2 · arcade-call clears the beat for the server’s round', async () => {
    const { jumpToBeat } = await import('../src/screens/onboarding/jump')
    expect(jumpToBeat('arcade-locked')).toBe(true)
    expect(jumpToBeat('arcade-call')).toBe(true)
    const s = useOnboarding.getState()
    expect([s.beat, s.arcadeRound, s.arcadeEntry, s.arcadeStatus]).toEqual(['arcade-call', null, null, null])
  })
})

describe('S · no local round, crowd or entry on the beat', () => {
  it('S1 · ArcadeStage and jump.ts make no round, crowd or local entry', () => {
    for (const f of ['src/screens/onboarding/ArcadeStage.tsx', 'src/screens/onboarding/jump.ts']) {
      const src = read(f)
      for (const banned of ['makeRound', 'crowdPools', 'enterArcade', '.arcade.find']) expect(src, `${f}: ${banned}`).not.toContain(banned)
    }
    // The stage's stakes, entry gold and clock are the server round's, not the design constants (the presenter's jump
    // reads DEMO.arcade's default stake and round, the values the Server reads too).
    expect(read('src/screens/onboarding/ArcadeStage.tsx')).not.toContain('DEMO.arcade')
  })
  it('S2 · the flow asks only the onboarding routes', () => {
    const src = read('src/api/arcade.ts')
    expect(src).toContain("'/sk/onboarding/arcade/round'")
    expect(src).toContain("'/sk/onboarding/arcade/entry'")
    expect(src).toMatch(/`\/sk\/onboarding\/arcade\/entry\/\$\{encodeURIComponent\(id\)\}`/)
  })
})
