// Web Blok 200 (w-parite-200): the web says what the Server and iOS say in two places (M0 187/189 measured the gaps).
//   E  Events close on the Server's day, not the web's hour. Server sk-etkinlik `gununPiyasasi`: a coin's line opens at
//      00:00 UTC, entries close (`lockAt`) at 12:00 UTC, the line resolves (`resolvesAt`) at 00:00 UTC the next day;
//      `piyasalariKur` lists no line once that day's entries have closed. iOS SKEventKarti: "closes in" counts to
//      `lockAt`, a locked line shows LOCKED, the question names the `resolvesAt` hour. The web reads the times from the
//      game server's market when it has one for that coin (GET /sk/events), else computes them with the same rule.
//   B  The order book badge is iOS's: `sk.m3.piyasa.defter` + `sk.m3.piyasa.defter.gercek` (EN "ORDER BOOK" ·
//      "REAL ORDERS ONLY", TR "EMİR DEFTERİ" · "YALNIZ GERÇEK EMİRLER"). It is true where the book holds only real
//      players' orders (KARAR 29: SIM_CROWD off, no invented depth); the presenter build's generated book keeps
//      "IN-GAME".
//
// The Server is read from git (SK_SERVER_DIR, SK_SERVER_REF); no Server = that check skipped.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerEventMarket } from '../src/api/sk'
import { serverPresent } from './helpers/server'

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const json = <T,>(rel: string) => JSON.parse(read(rel)) as T

type Window = { openAt: number; lockAt: number; resolvesAt: number }
type Market = { id: string; closesAt: number; locksAt?: number; line: { symbol: string; price: number } | null }
type Events = {
  dayWindow?: (now: number, laterDays?: number) => Window
  entryClosesAt?: (m: Pick<Market, 'closesAt' | 'locksAt'>) => number
  cryptoMarket: (symbol: string, price: number, now: number, window?: Window) => Market
}
type Lines = {
  lineWindow: (pair: string, now: number, server: readonly ServerEventMarket[] | null | undefined) => Window
  lineToList: (symbol: string, price: number, now: number, known: ReadonlySet<string>, server: readonly ServerEventMarket[] | null | undefined) => Market | null
}
const events = async () => (await import('@ch/sk-core/rules/events')) as unknown as Events
const LINES = '../src/screens/eventLines'
const lines = async () => (await import(/* @vite-ignore */ LINES).catch(() => null)) as Lines | null

const at = (iso: string) => Date.parse(iso)
const H = 3_600_000

const serverMarket = (pair: string, openAt: string, lockAt: string, resolvesAt: string, status: ServerEventMarket['status'] = 'OPEN'): ServerEventMarket => ({
  id: `crypto-line-${pair.replace(/USDT$/, '')}-${Date.parse(resolvesAt)}`,
  kind: 'crypto-line',
  symbol: pair.replace(/USDT$/, ''),
  pair,
  line: 81_750,
  listPrice: 81_700,
  listPriceAt: openAt,
  openAt,
  lockAt,
  resolvesAt,
  status,
  pools: { yes: 0, no: 0 },
  entries: 0,
  odds: { yes: null, no: null },
  live: true,
  price: 81_700,
  resolvePrice: null,
  outcome: null,
  createdBy: 'system',
  sourceCodes: ['FKWJ4FXX', 'EK4RZ0KA'],
})

describe('E · Events close on the Server day', () => {
  it.skipIf(!PRESENT)('E1 the Server rule the web copies: 00:00 open, +12 h lock, +12 h resolve; no listing after the lock', () => {
    const show = (p: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${p}`], { encoding: 'utf8' })
    const rules = show('src/features/sk-etkinlik/etkinlik.rules.ts')
    expect(rules).toMatch(/export const ETKINLIK_PENCERE_MS = 12 \* SAAT_MS/)
    expect(rules).toMatch(/const openAt = utcMidnight\(now\)/)
    expect(rules).toMatch(/const lockAt = openAt \+ ETKINLIK_PENCERE_MS/)
    expect(rules).toMatch(/const resolvesAt = lockAt \+ ETKINLIK_PENCERE_MS/)
    expect(show('src/features/sk-etkinlik/etkinlik.service.ts')).toMatch(/if \(now\.getTime\(\) >= g\.lockAt\) \{\s*sonuc\.atlanan\.push\(\{ symbol: s\.symbol, sebep: 'locked' \}\)/)
  })

  it('E2 dayWindow = Server gununPiyasasi at any hour of the UTC day', async () => {
    const { dayWindow } = await events()
    expect(dayWindow).toBeTypeOf('function')
    for (const now of [at('2026-10-11T00:00:00Z'), at('2026-10-11T07:30:12Z'), at('2026-10-11T11:59:59Z'), at('2026-10-11T12:00:00Z'), at('2026-10-11T23:59:59Z')]) {
      expect(dayWindow!(now), new Date(now).toISOString()).toEqual({ openAt: at('2026-10-11T00:00:00Z'), lockAt: at('2026-10-11T12:00:00Z'), resolvesAt: at('2026-10-12T00:00:00Z') })
    }
    expect(dayWindow!(at('2026-10-11T07:30:00Z'), 1).lockAt).toBe(at('2026-10-12T12:00:00Z'))
  })

  it('E3 a crypto line: entries close at 12:00 UTC, it resolves at 00:00 UTC next day, the question names 00:00', async () => {
    const { cryptoMarket, entryClosesAt } = await events()
    const now = at('2026-10-11T07:30:12Z')
    const m = cryptoMarket('BTCUSDT', 81_700, now)
    expect(m.locksAt).toBe(at('2026-10-11T12:00:00Z'))
    expect(m.closesAt).toBe(at('2026-10-12T00:00:00Z'))
    expect(entryClosesAt).toBeTypeOf('function')
    expect(entryClosesAt!(m)).toBe(at('2026-10-11T12:00:00Z'))
    // A market stored before this slice (no locksAt) keeps its own close.
    expect(entryClosesAt!({ closesAt: 5 * H })).toBe(5 * H)
    expect(cryptoMarket('BTCUSDT', 81_900, now + 3 * H).id).toBe(m.id)
    const { eventQuestion } = await import('../src/screens/eventQuestion')
    expect(eventQuestion(m as never, 'en')).toBe('Bitcoin above $81,750.00 at 00:00 UTC?')
    expect(eventQuestion(m as never, 'tr')).toBe("Bitcoin, 00:00 UTC'de $81.750,00 üstünde mi?")
  })

  it('E4 the game server’s times win when it has that coin’s market', async () => {
    const l = await lines()
    expect(l).not.toBeNull()
    const now = at('2026-10-11T07:30:00Z')
    const s = serverMarket('ETHUSDT', '2026-10-11T00:00:00.000Z', '2026-10-11T12:00:00.000Z', '2026-10-12T00:00:00.000Z')
    const odd = serverMarket('BTCUSDT', '2026-10-11T00:00:00.000Z', '2026-10-11T11:00:00.000Z', '2026-10-11T23:00:00.000Z')
    expect(l!.lineWindow('BTCUSDT', now, [s, odd])).toEqual({ openAt: at('2026-10-11T00:00:00Z'), lockAt: at('2026-10-11T11:00:00Z'), resolvesAt: at('2026-10-11T23:00:00Z') })
    // No server market for the coin, no answer, or a resolved one: the Server rule.
    const rule = { openAt: at('2026-10-11T00:00:00Z'), lockAt: at('2026-10-11T12:00:00Z'), resolvesAt: at('2026-10-12T00:00:00Z') }
    expect(l!.lineWindow('SOLUSDT', now, [s])).toEqual(rule)
    expect(l!.lineWindow('SOLUSDT', now, null)).toEqual(rule)
    expect(l!.lineWindow('BTCUSDT', now, [{ ...odd, status: 'RESOLVED' }])).toEqual(rule)
  })

  it('E5 listing: before 12:00 the day’s line; after it nothing (Server: locked); a line settled early → the next day’s', async () => {
    const l = await lines()
    expect(l).not.toBeNull()
    const morning = l!.lineToList('BTCUSDT', 81_700, at('2026-10-11T09:00:00Z'), new Set(), null)
    expect(morning?.locksAt).toBe(at('2026-10-11T12:00:00Z'))
    expect(l!.lineToList('BTCUSDT', 81_700, at('2026-10-11T12:00:00Z'), new Set(), null)).toBeNull()
    expect(l!.lineToList('BTCUSDT', 81_700, at('2026-10-11T18:00:00Z'), new Set(), null)).toBeNull()
    const next = l!.lineToList('BTCUSDT', 81_700, at('2026-10-11T09:00:00Z'), new Set([morning!.id]), null)
    expect(next?.locksAt).toBe(at('2026-10-12T12:00:00Z'))
    expect(next?.closesAt).toBe(at('2026-10-13T00:00:00Z'))
  })

  describe('E6 the store takes no entry after the lock and settles at the resolve', () => {
    beforeEach(() => memory.clear())
    it('buyEvent: ok before 12:00, closed from 12:00; engine resolves at 00:00 (closesAt)', async () => {
      const { useGame } = await import('../src/store/store')
      const { cryptoMarket } = await events()
      useGame.setState(useGame.getInitialState(), true)
      const T = at('2026-10-11T09:00:00Z')
      useGame.getState().connectWallet('passkey', T)
      const m = cryptoMarket('BTCUSDT', 81_700, T) as never as { id: string }
      useGame.getState().listEventMarkets([m as never])
      const buy = (now: number) => useGame.getState().buyEvent({ marketId: m.id, side: 'yes', usd: 10, priceCents: 50, now })
      expect(buy(at('2026-10-11T11:59:59Z'))).toBe('ok')
      expect(buy(at('2026-10-11T12:00:00Z'))).toBe('closed')
      expect(buy(at('2026-10-11T20:00:00Z'))).toBe('closed')
    })
  })

  it('E7 the card: "closes in" counts to the entry close; a locked line shows LOCKED and takes no side', () => {
    const src = read('src/screens/Events.tsx')
    expect(src).toMatch(/fmtDuration\(entryClosesAt\(m\) - now\)/)
    expect(src).toMatch(/t\('events:kilitli'\)/)
    expect(src).toMatch(/disabled=\{!wallet \|\| locked\}/)
    expect(src).toMatch(/lineToList\(/)
    expect(src).toMatch(/useServerEvents\(\)/)
    expect(read('src/store/store.ts')).toMatch(/now >= entryClosesAt\(market\)/)
    expect(json<Record<string, string>>('src/i18n/en/events.json').kilitli).toBe('LOCKED')
  })

  it('E8 the ⓘ says the Server day, EN and TR (no hourly close left)', () => {
    const EN_RULE = 'entries close at 12:00 UTC and each line resolves at 00:00 UTC the next day'
    const TR_RULE = "girişler 12:00 UTC'de kapanır, her çizgi ertesi gün 00:00 UTC'de sonuçlanır"
    const en = json<Record<string, string>>('src/i18n/en/info.json')['events.page.connects.here']
    const tr = json<Record<string, string>>('src/i18n/tr/info.json')['events.page.connects.here']
    expect(en).toContain(EN_RULE)
    expect(tr).toContain(TR_RULE)
    for (const v of [en, tr]) expect(v).not.toMatch(/full hour after next|saat başı/)
    expect(read('packages/sk-core/src/rules/events.ts')).not.toMatch(/full hour after next/)
  })
})

describe('B · the order book badge is iOS’s', () => {
  const en = () => json<Record<string, string>>('src/i18n/en/manipulation.json')
  const tr = () => json<Record<string, string>>('src/i18n/tr/manipulation.json')
  it('B1 EN "ORDER BOOK · REAL ORDERS ONLY" (iOS sk.m3.piyasa.defter + .gercek)', () => expect(en()['book.title']).toBe('ORDER BOOK · REAL ORDERS ONLY'))
  it('B2 TR "EMİR DEFTERİ · YALNIZ GERÇEK EMİRLER" (iOS tr.lproj)', () => expect(tr()['book.title']).toBe('EMİR DEFTERİ · YALNIZ GERÇEK EMİRLER'))
  it('B3 the presenter build’s generated book keeps "IN-GAME" (EN + TR, the old approved words)', () => {
    expect(en()['book.titleSim']).toBe('ORDER BOOK · IN-GAME')
    expect(tr()['book.titleSim']).toBe('EMİR DEFTERİ · OYUN İÇİ')
    expect(read('src/screens/Manipulation.tsx')).toMatch(/t\(SIM_CROWD \? 'book\.titleSim' : 'book\.title'\)/)
  })
  it('B4 no surface says "ORDER BOOK · IN-GAME" outside the presenter key', () => {
    for (const [lang, cat] of [['en', en()], ['tr', tr()]] as const) {
      const hits = Object.entries(cat).filter(([k, v]) => k !== 'book.titleSim' && /ORDER BOOK · IN-GAME|EMİR DEFTERİ · OYUN İÇİ/.test(v))
      expect(hits, lang).toEqual([])
    }
  })
})
