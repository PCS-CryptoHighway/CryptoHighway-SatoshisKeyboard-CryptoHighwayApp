import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Blok 467 · W-5 (DERSLER KARAR 135 b): on the web the only ledger is the game server; the Arcade reads and writes
// `/sk/arcade/*` (Server features/sk-arcade, seven routes behind SK_ARCADE_ENABLED). Three guards:
//   A. every route is asked with the player's token, and without a session nothing is asked;
//   B. a parser keeps only the contract: a body missing a promised field is 'malformed', never a made-up value;
//   C. the server's source at the contract commit still produces every field the parsers read.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { setSession } = await import('../src/api/session')
const api = await import('../src/api/arcade')

type Reply = { status: number; body: unknown }
type Seen = { method: string; path: string; query: string; auth: string | null; body: unknown }
function serve(routes: Record<string, Reply>) {
  const seen: Seen[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const [rawPath, query = ''] = String(url).replace(/^\/sk-api/, '').split('?')
    const path = decodeURIComponent(rawPath!)
    const method = init?.method ?? 'GET'
    const headers = (init?.headers ?? {}) as Record<string, string>
    seen.push({ method, path, query, auth: headers.Authorization ?? null, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const r = routes[`${method} ${path}`]
    if (!r) throw new Error(`unexpected request ${method} ${path}`)
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })
  }))
  return seen
}

const T = '2026-10-24T12:00:00.000Z'
const round = { id: 'BTC-1m-1792843260000', openAt: T, lockAt: T, closeAt: T }
const card = { id: 'BTC-1m', market: 'BTC', name: 'Bitcoin', symbol: 'BTC', source: 'binance', roundMs: 60_000, stock: false, live: true, round, pools: { up: 50, down: 10 }, entries: 2, myEntryId: null }
const POOLS = { pools: [card], entryGold: 1, stakes: [10, 50, 100, 500], defaultStake: 50, callLeadMs: 10_000 }
const ROUND = { id: round.id, poolId: 'BTC-1m', market: 'BTC', openAt: T, lockAt: T, closeAt: T, roundMs: 60_000, callLeadMs: 10_000, entryGold: 1, stakes: [10, 50, 100, 500], defaultStake: 50, pools: { up: 0, down: 0 }, entries: 0, live: true, myEntryId: 'e1' }
const ENTRY = { id: 'e1', round: round.id, poolId: 'BTC-1m', side: 'up', stake: 50, lockAt: T, closeAt: T }
const SUMMARY = { id: 'e1', roundId: round.id, poolId: 'BTC-1m', market: 'BTC', side: 'down', stake: 10, status: 'SETTLED', lockAt: T, closeAt: T, outcome: 'win', payout: 18.5, profit: 8.5, jackpot: false, createdAt: T }
const ENTRIES = { entries: [SUMMARY], nextCursor: null, winsInARow: 3 }
const common = { poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: T, closeAt: T, remainingMs: 0, live: true }
const OPEN = { ...common, status: 'OPEN', multiple: 1.8 }
const LOCKED = { ...common, status: 'LOCKED', lockPrice: 67000.5, price: null, multiple: null, streakDays: null }
const SETTLED = { ...common, status: 'SETTLED', lockPrice: 67000.5, finalPools: { up: 50, down: 10 }, multiple: 1.2, outcome: 'win', winningSide: 'up', payout: 60, profit: 10, jackpot: false, closePrice: 67010, refundedGold: false, streakDays: 4 }
const VOID = { ...common, status: 'VOID', lockPrice: null, finalPools: { up: 50, down: 10 }, multiple: null, outcome: null, winningSide: null, payout: null, profit: null, jackpot: null, closePrice: null, refundedGold: true, streakDays: null }
const RESULTS = { poolId: 'BTC-1m', results: [{ roundId: round.id, lockAt: T, closeAt: T, lockPrice: 1, closePrice: 2, result: 'up', pools: { up: 1, down: 1 }, entries: 2 }, { roundId: 'x', lockAt: T, closeAt: T, lockPrice: null, closePrice: null, result: 'void', pools: { up: 0, down: 5 }, entries: 1 }], streak: { side: 'up', count: 1 } }
const BOARD = { window: 'today', windowStart: T, rows: [{ rank: 1, userId: 'u1', handle: 'ada', profit: 12.5, rounds: 3, you: true }], me: { rank: 1, userId: 'u1', handle: 'ada', profit: 12.5, rounds: 3, you: true }, players: 1 }

beforeEach(() => setSession({ uid: 'player-1', token: async () => 'token' }))
afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k), clear: () => memory.clear(), key: () => null, length: 0 })
})

describe('A · the seven routes, each with the player', () => {
  it('A1 · GET /sk/arcade/pools · /round?pool= · /entries?cursor&limit · /entry/:id · /results?pool&limit · /board?window=today', async () => {
    const seen = serve({
      'GET /sk/arcade/pools': { status: 200, body: POOLS },
      'GET /sk/arcade/round': { status: 200, body: ROUND },
      'GET /sk/arcade/entries': { status: 200, body: ENTRIES },
      'GET /sk/arcade/entry/e1': { status: 200, body: SETTLED },
      'GET /sk/arcade/results': { status: 200, body: RESULTS },
      'GET /sk/arcade/board': { status: 200, body: BOARD },
    })
    expect(await api.fetchArcadePools()).toEqual({ ok: true, data: POOLS })
    expect(await api.fetchArcadeRound('SOL-5m')).toEqual({ ok: true, data: ROUND })
    expect(await api.fetchArcadeEntries({ cursor: 'c1', limit: 5 })).toEqual({ ok: true, data: ENTRIES })
    expect(await api.fetchArcadeEntry('e1')).toEqual({ ok: true, data: SETTLED })
    expect(await api.fetchArcadeResults('BTC-1m', 20)).toEqual({ ok: true, data: RESULTS })
    expect(await api.fetchArcadeBoard()).toEqual({ ok: true, data: BOARD })
    expect(seen.map((s) => s.query)).toEqual(['', 'pool=SOL-5m', 'cursor=c1&limit=5', '', 'pool=BTC-1m&limit=20', 'window=today'])
    expect(seen.every((s) => s.auth === 'Bearer token')).toBe(true)
  })

  it('A2 · POST /sk/arcade/entry carries roundId or poolId, side and stake; 201 is the entry', async () => {
    const seen = serve({ 'POST /sk/arcade/entry': { status: 201, body: ENTRY } })
    expect(await api.postArcadeEntry({ roundId: round.id, side: 'up', stake: 50 })).toEqual({ ok: true, data: ENTRY })
    expect(await api.postArcadeEntry({ poolId: 'BTC-1m', side: 'down', stake: 10 })).toEqual({ ok: true, data: ENTRY })
    expect(seen.map((s) => s.body)).toEqual([{ roundId: round.id, side: 'up', stake: 50 }, { poolId: 'BTC-1m', side: 'down', stake: 10 }])
  })

  it('A3 · a refusal keeps the server code (ROUND_LOCKED · NO_GOLD · PRICE_OFFLINE …); 404 is closed; no answer is offline', async () => {
    serve({ 'POST /sk/arcade/entry': { status: 409, body: { status: 'error', message: 'x', code: 'NO_GOLD' } }, 'GET /sk/arcade/pools': { status: 404, body: { message: 'Not found' } } })
    expect(await api.postArcadeEntry({ poolId: 'BTC-1m', side: 'up', stake: 50 })).toMatchObject({ ok: false, reason: 'refused', code: 'NO_GOLD' })
    expect(await api.fetchArcadePools()).toMatchObject({ ok: false, reason: 'closed' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    expect(await api.fetchArcadePools()).toEqual({ ok: false, reason: 'offline' })
  })

  it('A4 · without a session nothing is asked', async () => {
    setSession(null)
    const seen = serve({})
    expect(await api.fetchArcadePools()).toEqual({ ok: false, reason: 'signed-out' })
    expect(await api.postArcadeEntry({ poolId: 'BTC-1m', side: 'up', stake: 50 })).toEqual({ ok: false, reason: 'signed-out' })
    expect(seen).toEqual([])
  })
})

describe('B · parsers keep only the contract', () => {
  it('B1 · every answer parses as the server wrote it', () => {
    expect(api.parseArcadePools(POOLS)).toEqual(POOLS)
    expect(api.parseArcadeRound(ROUND)).toEqual(ROUND)
    expect(api.parseArcadeEntry(ENTRY)).toEqual(ENTRY)
    expect(api.parseArcadeEntries(ENTRIES)).toEqual(ENTRIES)
    for (const s of [OPEN, LOCKED, SETTLED, VOID]) expect(api.parseArcadeStatus(s)).toEqual(s)
    expect(api.parseArcadeResults(RESULTS)).toEqual(RESULTS)
    expect(api.parseArcadeResults({ ...RESULTS, streak: null })).toEqual({ ...RESULTS, streak: null })
    expect(api.parseArcadeBoard(BOARD)).toEqual(BOARD)
    expect(api.parseArcadeBoard({ ...BOARD, rows: [], me: null, players: 0 })).toEqual({ ...BOARD, rows: [], me: null, players: 0 })
  })

  it('B2 · one missing or mistyped field is malformed', () => {
    const drop = <T extends Record<string, unknown>>(o: T, k: keyof T) => { const { [k]: _gone, ...rest } = o; return rest }
    expect(api.parseArcadePools(drop(POOLS, 'entryGold'))).toBeNull()
    expect(api.parseArcadePools({ ...POOLS, pools: [drop(card, 'myEntryId')] })).toBeNull()
    expect(api.parseArcadePools({ ...POOLS, pools: [{ ...card, pools: { up: 1 } }] })).toBeNull()
    expect(api.parseArcadeRound({ ...ROUND, live: 'yes' })).toBeNull()
    expect(api.parseArcadeEntry({ ...ENTRY, side: 'sideways' })).toBeNull()
    expect(api.parseArcadeEntries(drop(ENTRIES, 'winsInARow'))).toBeNull()
    expect(api.parseArcadeEntries({ ...ENTRIES, entries: [{ ...SUMMARY, status: 'DONE' }] })).toBeNull()
    expect(api.parseArcadeStatus(drop(OPEN, 'multiple'))).toBeNull()
    expect(api.parseArcadeStatus(drop(LOCKED, 'lockPrice'))).toBeNull()
    expect(api.parseArcadeStatus(drop(SETTLED, 'refundedGold'))).toBeNull()
    expect(api.parseArcadeStatus({ ...SETTLED, outcome: 'draw' })).toBeNull()
    expect(api.parseArcadeResults({ ...RESULTS, results: [{ ...RESULTS.results[0], result: 'maybe' }] })).toBeNull()
    expect(api.parseArcadeResults({ ...RESULTS, streak: { side: 'up' } })).toBeNull()
    expect(api.parseArcadeBoard({ ...BOARD, window: 'week' })).toBeNull()
    expect(api.parseArcadeBoard({ ...BOARD, rows: [drop(BOARD.rows[0]!, 'you')] })).toBeNull()
  })
})

// ── C ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const ARCADE_CONTRACT_SHA = 'b8b76c6f'
const SERVER = process.env.SK_SERVER_DIR ? resolve(process.env.SK_SERVER_DIR) : join(import.meta.dirname, '..', '..', 'Server')
const hasCommit = (() => {
  if (!existsSync(join(SERVER, '.git'))) {
    if (process.env.SK_SERVER_DIR) throw new Error(`SK_SERVER_DIR=${process.env.SK_SERVER_DIR} is not a Server checkout: the contract would be skipped, not measured.`)
    return false
  }
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${ARCADE_CONTRACT_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${ARCADE_CONTRACT_SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |interface |\/\/ ──)/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}
const expectFields = (text: string, fields: readonly string[], where: string) => {
  for (const f of fields) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\??:`))
}

describe.skipIf(!hasCommit)(`C · the server's source at ${ARCADE_CONTRACT_SHA} still produces what the arcade parsers read`, () => {
  it('C1 · seven routes under /sk/arcade, behind SK_ARCADE_ENABLED', () => {
    const route = serverFile('src/features/sk-arcade/arcade.route.ts')
    for (const r of ["get('/pools'", "get('/round'", "post('/entry'", "get('/entries'", "get('/entry/:id'", "get('/results'", "get('/board'"]) expect(route).toContain(`router.${r}`)
    expect(serverFile('src/features/sk/sk.kimlikli.route.ts')).toMatch(/router\.use\('\/arcade', skModulKapisi\(SK_ARCADE_BAYRAGI\), arcadeRouter\)/)
    const controller = serverFile('src/features/sk-arcade/arcade.controller.ts')
    expect(controller).toMatch(/res\.status\(201\)\.json\(g\)/)
    expect(controller).toMatch(/req\.body\.roundId, poolId: req\.body\.poolId/)
  })

  it('C2 · the DTOs (arcade.service.ts) carry every field the parsers read', () => {
    const s = serverFile('src/features/sk-arcade/arcade.service.ts')
    expectFields(block(s, /export interface ArcadeTuru /), api.ROUND_FIELDS, 'ArcadeTuru')
    expectFields(block(s, /export interface ArcadeHavuzKarti /), api.POOL_CARD_FIELDS, 'ArcadeHavuzKarti')
    expectFields(block(s, /export interface ArcadeHavuzlari /), ['pools', 'entryGold', 'stakes', 'defaultStake', 'callLeadMs'], 'ArcadeHavuzlari')
    expectFields(block(s, /export interface ArcadeGirisi /), ['id', 'round', 'poolId', 'side', 'stake', 'lockAt', 'closeAt'], 'ArcadeGirisi')
    expectFields(block(s, /interface DurumOrtak /), ['status', 'poolId', 'market', 'side', 'stake', 'lockAt', 'closeAt', 'remainingMs', 'live'], 'DurumOrtak')
    expectFields(block(s, /export interface ArcadeAcik /), ['multiple'], 'ArcadeAcik')
    expectFields(block(s, /export interface ArcadeKilitli /), ['lockPrice', 'price', 'multiple', 'streakDays'], 'ArcadeKilitli')
    expectFields(block(s, /export interface ArcadeSonuc /), ['lockPrice', 'finalPools', 'multiple', 'outcome', 'winningSide', 'payout', 'profit', 'jackpot', 'closePrice', 'refundedGold', 'streakDays'], 'ArcadeSonuc')
    expect(block(s, /export interface ArcadeSonuc /)).toMatch(/outcome: 'win' \| 'loss' \| 'refund' \| null/)
    expectFields(block(s, /export interface ArcadeGirisOzeti /), api.SUMMARY_FIELDS, 'ArcadeGirisOzeti')
    expect(block(s, /export interface ArcadeGirisOzeti /)).toMatch(/status: 'OPEN' \| 'LOCKED' \| 'SETTLED' \| 'VOID'/)
    expectFields(block(s, /export interface ArcadeGirislerim /), ['entries', 'nextCursor', 'winsInARow'], 'ArcadeGirislerim')
    expectFields(block(s, /export interface ArcadeSonucSatiri /), ['roundId', 'lockAt', 'closeAt', 'lockPrice', 'closePrice', 'result', 'pools', 'entries'], 'ArcadeSonucSatiri')
    expectFields(block(s, /export interface ArcadeSonuclari /), ['poolId', 'results', 'streak'], 'ArcadeSonuclari')
    expectFields(block(s, /export interface ArcadeBoardSatiri /), ['rank', 'userId', 'handle', 'profit', 'rounds', 'you'], 'ArcadeBoardSatiri')
    expectFields(block(s, /export interface ArcadeBoard /), ['window', 'windowStart', 'rows', 'me', 'players'], 'ArcadeBoard')
    // The refusal codes the screen names.
    for (const c of api.ENTRY_REFUSALS) expect(s, c).toContain(`'${c}'`)
  })

  it('C3 · stakes and sides the client offers are the server rule', () => {
    const rules = serverFile('src/features/sk-arcade/arcade-tur.rules.ts')
    expect(rules).toMatch(/export const ARCADE_TARAFLARI = \['up', 'down'\] as const/)
    expect(rules).toMatch(/export const ARCADE_MIKTARLAR: readonly number\[\] = DEMO\.arcade\.stakes/)
    // Web Blok 472: the closed desk draws these two (arcadeView CLOSED_DESK = DEMO.arcade.stakes / entryGold).
    expect(rules).toMatch(/export const ARCADE_GIRIS_GOLD: number = DEMO\.arcade\.entryGold/)
  })
})
