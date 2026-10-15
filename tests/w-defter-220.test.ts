// Web Blok 220 (w-defter-220): the Manipulation screen reads the game server's real order book, as iOS does.
//   L  The instrument list is GET /sk/manip/instruments (Server sk-piyasa/manip.service.ts `enstrumanlar`): the tokens
//      players launched. Before this block the web drew its local copy list, which is empty in every real build, so it
//      said "no token on the market yet" whatever the Server held.
//   B  The book is GET /sk/manip/:inst/book (`defter`, DefterDto): only real players' open limit orders, no level
//      invented (KARAR 29, M3 §9 D4). An empty book says iOS SKManipDefterKarti's words: `sk.m3.piyasa.defter.bos`
//      (EN "EMPTY BOOK · NO OPEN LIMIT ORDERS", TR "BOŞ DEFTER · AÇIK LİMİT EMRİ YOK"); the mid row is the curve price
//      with `sk.m3.piyasa.defter.egri` and `.makas` beside the spread.
//   S  No answer = OFFLINE; a 404 (SK_MANIP_ENABLED off) = the closed sentence; never a stand-in book (ServerLine).
//
// The Server is read from git (SK_SERVER_DIR, SK_SERVER_REF); iOS from SK_IOS_DIR (default ../IOS, ref SK_IOS_REF
// default origin/sk). No checkout = that check skipped.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = (rel: string) => JSON.parse(read(rel)) as Record<string, string>
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'origin/sk'
const IOS_PRESENT = existsSync(join(IOS, '.git'))
const show = (dir: string, ref: string, p: string) => execFileSync('git', ['-C', dir, 'show', `${ref}:${p}`], { encoding: 'utf8' })

type Level = { price: number; size: number; orders: number }
type Book = { instrument: string; ticker: string; bids: Level[]; asks: Level[]; curvePriceUsd: number; bestBid: number | null; bestAsk: number | null; spread: number | null; empty: boolean; openOrders: number }
type Instrument = { id: string; ticker: string; name: string; status: string; priceUsd: number; openOrders: number; emptyBook: boolean }
type Api = {
  parseManipBook?: (body: unknown) => Book | null
  parseManipInstruments?: (body: unknown) => Instrument[] | null
  fetchManipBook?: unknown
  fetchManipInstruments?: unknown
}
type View = {
  bookView?: (r: unknown) => { state: string; asks?: Level[]; bids?: Level[] }
  marketView?: (r: unknown) => { state: string; instruments?: Instrument[] }
}
const api = async () => (await import('../src/api/manip')) as unknown as Api
const VIEW = '../src/screens/manipBook'
const view = async () => (await import(/* @vite-ignore */ VIEW).catch(() => null)) as View | null

const level = (price: number, size: number, orders = 1): Level => ({ price, size, orders })
const BOOK: Book = {
  instrument: 'cl1abc',
  ticker: 'KBRD',
  bids: [level(0.0011, 400, 2), level(0.001, 900)],
  asks: [level(0.0013, 250)],
  curvePriceUsd: 0.0012,
  bestBid: 0.0011,
  bestAsk: 0.0013,
  spread: 0.1667,
  empty: false,
  openOrders: 4,
}
const EMPTY: Book = { ...BOOK, bids: [], asks: [], bestBid: null, bestAsk: null, spread: null, empty: true, openOrders: 0 }
const INST = { id: 'cl1abc', ticker: 'KBRD', name: 'Keyboard', glyph: 'K', status: 'ACTIVE', priceUsd: 0.0012, marketCapUsd: 1200, change1h: 0, volumeUsd: 0, openOrders: 4, bestBid: 0.0011, bestAsk: 0.0013, emptyBook: false, myOpenOrders: 0, myPosition: false }

describe('L/B · the web reads the Server book with the Server DTO', () => {
  it('parses DefterDto as the Server writes it, empty book included', async () => {
    const a = await api()
    expect(a.parseManipBook, 'api/manip parseManipBook').toBeTypeOf('function')
    expect(a.parseManipBook!(BOOK)).toEqual(BOOK)
    expect(a.parseManipBook!(EMPTY)).toEqual(EMPTY)
    expect(a.parseManipBook!({ ...BOOK, bids: [{ price: 'x', size: 1, orders: 1 }] })).toBeNull()
    expect(a.parseManipBook!({ ...BOOK, curvePriceUsd: undefined })).toBeNull()
  })

  it('parses the instrument list and asks the same paths as iOS SKPiyasaServisi', async () => {
    const a = await api()
    expect(a.parseManipInstruments, 'api/manip parseManipInstruments').toBeTypeOf('function')
    expect(a.parseManipInstruments!({ instruments: [INST] })).toEqual([{ id: 'cl1abc', ticker: 'KBRD', name: 'Keyboard', status: 'ACTIVE', priceUsd: 0.0012, openOrders: 4, emptyBook: false }])
    expect(a.parseManipInstruments!({ instruments: [] })).toEqual([])
    expect(a.parseManipInstruments!({ instruments: [{ ...INST, id: 3 }] })).toBeNull()
    const src = read('src/api/manip.ts')
    expect(src).toContain("'/sk/manip/instruments'")
    expect(src).toContain('/sk/manip/${encodeURIComponent(instrument)}/book')
  })

  it.skipIf(!PRESENT)('every DefterDto field the Server writes is one the web reads', () => {
    const svc = show(SERVER, REF, 'src/features/sk-piyasa/manip.service.ts')
    const dto = /export interface DefterDto extends Defter \{([^}]*)\}/.exec(svc)?.[1] ?? ''
    const fields = [...dto.matchAll(/^\s*(\w+):/gm)].map((m) => m[1])
    expect(fields).toEqual(['instrument', 'ticker', 'curvePriceUsd', 'bestBid', 'bestAsk', 'spread', 'empty', 'openOrders'])
    expect(svc).toMatch(/return \{ instrument, ticker: f\.ticker, \.\.\.d, curvePriceUsd/)
    const route = show(SERVER, REF, 'src/features/sk-piyasa/piyasa.route.ts')
    expect(route).toContain("router.get('/manip/:inst/book', defterHandler)")
    expect(route).toContain("router.get('/manip/instruments'")
  })
})

describe('B/S · what the book card says', () => {
  it('asking · OFFLINE · closed · empty · levels, never a stand-in book', async () => {
    const v = await view()
    expect(v?.bookView, 'src/screens/manipBook bookView').toBeTypeOf('function')
    expect(v!.bookView!(undefined).state).toBe('asking')
    expect(v!.bookView!({ ok: false, reason: 'offline' }).state).toBe('offline')
    expect(v!.bookView!({ ok: false, reason: 'closed', status: 404 }).state).toBe('closed')
    expect(v!.bookView!({ ok: true, data: EMPTY })).toEqual({ state: 'empty', book: EMPTY })
    const full = v!.bookView!({ ok: true, data: BOOK })
    expect(full.state).toBe('levels')
    expect(full.asks).toEqual(BOOK.asks)
    expect(full.bids).toEqual(BOOK.bids)
  })

  it('the list: a Server answer with tokens is a market, an empty one the empty card, a failure its line', async () => {
    const v = await view()
    expect(v?.marketView, 'src/screens/manipBook marketView').toBeTypeOf('function')
    expect(v!.marketView!(undefined).state).toBe('asking')
    expect(v!.marketView!({ ok: false, reason: 'offline' }).state).toBe('offline')
    expect(v!.marketView!({ ok: true, data: [] }).state).toBe('empty')
    expect(v!.marketView!({ ok: true, data: [{ id: 'a' }] }).state).toBe('market')
  })

  it('the screen reads the Server in the real build and keeps ServerLine for the failures', () => {
    const src = read('src/screens/Manipulation.tsx')
    expect(src).toMatch(/holdPoll\('manip:instruments', SERVER_POLL_MS, fetchManipInstruments, /)
    expect(src).toMatch(/\(signal\) => fetchManipBook\(inst\.id, signal\)/)
    expect(src).toMatch(/<ServerLine /)
    expect(src).toMatch(/t\('book\.empty'\)/)
  })
})

describe('B · iOS words, EN and TR', () => {
  const KEYS: Record<string, string> = { 'book.empty': 'sk.m3.piyasa.defter.bos', 'book.curve': 'sk.m3.piyasa.defter.egri', 'book.spreadLabel': 'sk.m3.piyasa.defter.makas' }
  const EN: Record<string, string> = { 'book.empty': 'EMPTY BOOK · NO OPEN LIMIT ORDERS', 'book.curve': 'CURVE', 'book.spreadLabel': 'SPREAD' }
  const TR: Record<string, string> = { 'book.empty': 'BOŞ DEFTER · AÇIK LİMİT EMRİ YOK', 'book.curve': 'EĞRİ', 'book.spreadLabel': 'MAKAS' }

  it('the web dictionary says them', () => {
    const en = json('src/i18n/en/manipulation.json')
    const tr = json('src/i18n/tr/manipulation.json')
    for (const k of Object.keys(KEYS)) {
      expect(en[k], `en ${k}`).toBe(EN[k])
      expect(tr[k], `tr ${k}`).toBe(TR[k])
    }
  })

  it.skipIf(!IOS_PRESENT)('iOS says the same', () => {
    const pick = (lang: string) => show(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)
    const en = pick('en')
    const tr = pick('tr')
    for (const [k, ios] of Object.entries(KEYS)) {
      expect(en).toContain(`"${ios}" = "${EN[k]}";`)
      expect(tr).toContain(`"${ios}" = "${TR[k]}";`)
    }
  })
})
