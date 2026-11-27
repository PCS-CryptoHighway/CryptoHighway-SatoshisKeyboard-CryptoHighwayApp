// Web Blok 151 (w-strike-sunucu, MIMARI-NOT-WEB-FIRST-STRIKE-2026-10-09 §4): First Strike goes to the game server.
// The server opens, marks and closes the strike (Server sk-onboarding/strike.service.ts); the web only draws it.
//   K  the contract, read from the Server source (SK_SERVER_DIR, pinned 9a2ed6a2):
//      K1 the parsers keep exactly the Server's field names (StrikeAcilisi · StrikeCanli · StrikeSonucu · Alan + playersLive
//         · CostBreakdown) · K2 a field the Server types `| null` may be null, any other null is malformed · K3 the refusal
//         codes are the service's codes, the paths are the route table's · K4 one poll a second, the last one aligned to
//         `remainingMs` (iOS SKStrikeYoklama.sonrakiBeklemeMs).
//   A  the flow (fetch stubbed, a fake session): A0 no session = closed keys + reason, no request · A1 the gate is
//      GET /sk/onboarding · A2 open → 1/s polls → result · A3 `live=false` (or no answer) = OFFLINE, no number · A4 CLOSE
//      409 PRICE_OFFLINE keeps the strike open · A5 VOID = no result, no gold, no breakdown · A6 refusals go back to the
//      offer with the server's reason (iOS SKStrikeHatasi / RN strikeHatasi) · A7 the gold is the server's, never local.
//   R  the result card and the board: R1 percentile null → "you're first", a number → "You beat" · R2 the board draws the
//      Server's tier-less rows · R3 playersLive null = no line · R4 own row: the session handle, else YOU / SEN · R5 no
//      fee forgiveness anywhere on the product path (KARAR 3) · R6 no "this minute".
//   D  D1 the KARAR 10 breakdown is the server's numbers (gross · costs · net · move · break-even), nothing computed ·
//      D2 the new TR lines are listed unapproved (KARAR 81), EN key order.
//   I  the words are the iOS canon (SKUyanis.strings en/tr, IOS-k88 b139eef4), byte for byte but the placeholder.
//   J  the presenter jump builds the Server shape (real costs, no local gold), never the product path.
//   G  Blok 152's contract (sk-w3-kimlik 7c4596c, src/api/auth.ts): with sign-in set up and no session the keys open,
//      and the press makes the guest (`ensureGuestSession`) before the gate and the strike; each refusal reason is one
//      player line (unconfigured = the wallet's own "not set up on this build" line, offline = "Couldn't reach the game
//      server."); a build without sign-in keeps the keys closed and says so.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StateCreator } from 'zustand'
import { resources, setLang } from '../src/i18n'
import { setSession } from '../src/api/session'
import { API_BASE } from '../src/api/config'
import {
  fetchOnboardingGate,
  fetchStrike,
  nextPollMs,
  parseStrikeOpen,
  parseStrikeResult,
  parseStrikeState,
  postStrike,
  postStrikeClose,
  STRIKE_CODES,
  STRIKE_POLL_MS,
  strikeFailure,
} from '../src/api/strike'
import { useOnboarding } from '../src/screens/onboarding/onboarding'
import { closeStrike, loadStrikeGate, startStrike, stopStrikeFlow, TRANSFORM_MS } from '../src/screens/onboarding/strikeFlow'
import { ResultCard, StrikeLive, StrikeOffer } from '../src/screens/onboarding/StrikeStage'
import { LeaderboardSlide } from '../src/screens/onboarding/LeaderboardSlide'
import { jumpToBeat, PRESENTER_FEE_BPS } from '../src/screens/onboarding/jump'
import { useGame } from '../src/store/store'
import { useAuth } from '../src/api/auth'
import { usePrices } from '../src/store/prices'
import { ledgerAsWritten } from './helpers/tr-onay'

// The cards are rendered with react-dom/server, which reads a store through its server snapshot (zustand: the INITIAL
// state). Here every store's server snapshot is its current state, so a render shows what the flow wrote.
vi.mock('zustand', async (importOriginal) => {
  const z = await importOriginal<typeof import('zustand')>()
  const make = (init: StateCreator<unknown>) => {
    const api = z.createStore(init)
    const live = { ...api, getInitialState: () => api.getState() }
    const hook = (selector?: (s: unknown) => unknown) => z.useStore(live as never, selector as never)
    return Object.assign(hook, live)
  }
  const create = ((init?: StateCreator<unknown>) => (init ? make(init) : make)) as unknown as typeof z.create
  return { ...z, create }
})

// The press's guest (api/auth.ts ensureGuestSession): Firebase is not reached here; each test says what it answers.
const guest = vi.hoisted(() => ({ calls: 0, answer: (): Promise<unknown> => Promise.resolve({ ok: false, reason: 'unconfigured' }) }))
vi.mock('../src/api/auth', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ensureGuestSession: () => {
    guest.calls++
    return guest.answer()
  },
}))

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = process.env.SK_SERVER_REF ?? '9a2ed6a2' // Server Blok 136; the strike contract of MIMARI-NOT-WEB-FIRST-STRIKE §1
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_SHA = 'b139eef4' // IOS-k88, the iOS canon the architecture note measured
const gitShow = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const server = (path: string) => gitShow(SERVER, SHA, path)
const SERVICE = server('src/features/sk-onboarding/strike.service.ts')
const RULES = server('src/features/sk-onboarding/strike.rules.ts')
const ROUTES = server('src/features/sk/sk.kimlikli.route.ts')
const PERPS = server('src/features/sk-piyasa/perps.rules.ts')
const SERVER_PRESENT = SERVICE != null && RULES != null && ROUTES != null && PERPS != null
const iosStrings = (lang: 'en' | 'tr') => gitShow(IOS, IOS_SHA, `CryptoHighway/Localization/${lang}.lproj/SKUyanis.strings`)
const IOS_PRESENT = iosStrings('en') != null

// ── Server-shaped bodies ────────────────────────────────────────────────────────────────────────────────────────────

const OPENED = '2026-10-09T12:00:00.000Z'
const ENDS = '2026-10-09T12:00:15.000Z'
const OPEN = { strikeId: 's1', side: 'long', marketId: 'BTC', openedAt: OPENED, endsAt: ENDS, entryPrice: 62000.5, markAtOpen: 62000, margin: 1000, leverage: 5, size: 5000, openFee: 5, feeBps: 10, waived: false }
const LIVE = { strikeId: 's1', status: 'OPEN', side: 'long', endsAt: ENDS, remainingMs: 9000, live: true, price: 62010, pnlNet: -4.2, pnlPct: -0.42 }
const LIVE_OFF = { ...LIVE, live: false, price: null, pnlNet: null, pnlPct: null }
const FIELD = {
  strikers: 3,
  windowHours: 24,
  percentile: 75,
  rankAfter: 2,
  rankAtZero: 3,
  top: [
    { handle: 'neo_trader', pnlPct: 1.2 },
    { handle: 'cold_wallet', pnlPct: 0.5 },
    { handle: 'hodl_gal', pnlPct: -0.1 },
  ],
  playersLive: 3,
}
const EMPTY_FIELD = { strikers: 0, windowHours: 24, percentile: null, rankAfter: 1, rankAtZero: 1, top: [], playersLive: null }
// gross is NOT net + costs.total on purpose: the card must say the server's number, never its own sum.
const COSTS = { open: 5, impact: 0.5, slippage: 0.49, borrow: 0.01, close: 1, total: 7 }
const RESULT = {
  strikeId: 's1',
  status: 'SETTLED',
  side: 'long',
  openedAt: OPENED,
  closedAt: ENDS,
  reason: 'strike-timer',
  entryPrice: 62000.5,
  exitPrice: 62100,
  pnlNet: 3,
  pnlPct: 0.3,
  won: true,
  gold: 50,
  gross: 9.99,
  costs: COSTS,
  movePct: 0.161,
  breakEvenMovePct: 0.14,
  field: FIELD,
}
const LOST = { ...RESULT, pnlNet: -4, pnlPct: -0.4, won: false, gold: 25, gross: 3, field: { ...FIELD, percentile: 0, rankAfter: 4 } }
const VOID = {
  ...RESULT,
  status: 'VOID',
  reason: 'price-offline',
  exitPrice: null,
  pnlNet: null,
  pnlPct: null,
  won: null,
  gold: 0,
  gross: null,
  costs: null,
  movePct: null,
  breakEvenMovePct: null,
  field: null,
}
const refusal = (status: number, code: string) => ({ status, body: { status: 'error', message: code, code } })

// ── fetch stub: `METHOD /path` → one answer, or a list answered in turn (the last repeats) ──────────────────────────

type Reply = { status: number; body?: unknown } | 'network'
type Call = { method: string; path: string; body: unknown; auth: string | null }
function serve(routes: Record<string, Reply | Reply[]>): Call[] {
  const calls: Call[] = []
  const turns = new Map<string, number>()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const full = new URL(url, 'http://web.test').pathname
      // The client prefixes API_BASE (dev: the Vite proxy /sk-api); the route is the server's own path.
      const path = full.startsWith(API_BASE) ? full.slice(API_BASE.length) : full
      const headers = (init?.headers ?? {}) as Record<string, string>
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined, auth: headers.Authorization ?? null })
      const key = `${method} ${path}`
      const route = routes[key]
      if (route === undefined) return new Response(JSON.stringify({ status: 'error', message: 'no route' }), { status: 404 })
      const list = Array.isArray(route) ? route : [route]
      const n = turns.get(key) ?? 0
      turns.set(key, n + 1)
      const reply = list[Math.min(n, list.length - 1)]!
      if (reply === 'network') throw new TypeError('network')
      return new Response(reply.body === undefined ? '' : JSON.stringify(reply.body), { status: reply.status })
    }),
  )
  return calls
}
const signIn = (handle?: string) => setSession({ uid: 'u1', ...(handle ? { handle } : {}), token: async () => 'token' })
const ok = (body: unknown, status = 200) => ({ status, body })
const GATE = { 'GET /sk/onboarding': ok({ completed: false, lastBeat: null }) }

const unescape = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const text = (el: Parameters<typeof renderToStaticMarkup>[0]) => unescape(html(el))
const KB = { current: null }

beforeEach(() => {
  useOnboarding.getState().reset()
  useAuth.setState({ status: 'unconfigured' })
  guest.calls = 0
  guest.answer = () => Promise.resolve({ ok: false, reason: 'unconfigured' })
})
afterEach(() => {
  stopStrikeFlow()
  setSession(null)
  vi.unstubAllGlobals()
  vi.useRealTimers()
  setLang('en')
})

// ── K · the contract from the Server source ─────────────────────────────────────────────────────────────────────────

type Fields = Map<string, { nullable: boolean }>
function blockFields(src: string, head: RegExp): Fields {
  const m = head.exec(src)
  if (!m) throw new Error(`no ${head}`)
  const body = src.slice(m.index + m[0].length, src.indexOf('\n}', m.index))
  const out: Fields = new Map()
  for (const line of body.split('\n')) {
    const f = /^ {2}(\w+)\??: (.+?);?$/.exec(line)
    if (f) out.set(f[1]!, { nullable: /\|\s*null\b/.test(f[2]!) })
  }
  return out
}
const sorted = (xs: Iterable<string>) => [...xs].sort()

describe.skipIf(!SERVER_PRESENT)(`K · the strike contract is the Server's (${SHA})`, () => {
  const acilis = () => blockFields(SERVICE!, /export interface StrikeAcilisi \{/)
  const canli = () => blockFields(SERVICE!, /export interface StrikeCanli \{/)
  const sonuc = () => blockFields(SERVICE!, /export interface StrikeSonucu \{/)
  const alan = () => blockFields(RULES!, /export type Alan = \{/)
  const satir = () => /export type AlanSatiri = \{ (.+) \}/.exec(RULES!)![1]!.split(';').map((s) => s.trim().split(':')[0]!)
  const costs = () => /export type CostBreakdown = \{ (.+) \}/.exec(PERPS!)![1]!.split(';').map((s) => s.trim().split(':')[0]!)

  it('K1 the parsers keep the Server field names, every one (iOS sk_strike_sozlesme_guard S1)', () => {
    expect(sorted(Object.keys(OPEN))).toEqual(sorted(acilis().keys()))
    expect(sorted(Object.keys(parseStrikeOpen(OPEN)!))).toEqual(sorted(acilis().keys()))
    expect(sorted(Object.keys(LIVE))).toEqual(sorted(canli().keys()))
    expect(sorted(Object.keys(parseStrikeState(LIVE)!))).toEqual(sorted(canli().keys()))
    expect(sorted(Object.keys(RESULT))).toEqual(sorted(sonuc().keys()))
    const r = parseStrikeResult(RESULT)!
    expect(sorted(Object.keys(r))).toEqual(sorted(sonuc().keys()))
    expect(sorted(Object.keys(r.field!))).toEqual(sorted([...alan().keys(), 'playersLive']))
    expect(SERVICE).toContain('field: (Alan & { playersLive: number | null }) | null')
    expect(sorted(Object.keys(r.field!.top[0]!))).toEqual(sorted(satir()))
    expect(sorted(Object.keys(r.costs!))).toEqual(sorted(costs()))
    expect(parseStrikeState(RESULT)).toEqual(r)
    expect(parseStrikeState(LIVE)).toEqual(LIVE)
  })

  it('K2 a field the Server types `| null` may be null; any other null is a broken answer', () => {
    const cases: Array<[string, Fields, Record<string, unknown>, (b: unknown) => unknown]> = [
      ['StrikeAcilisi', acilis(), OPEN, parseStrikeOpen],
      ['StrikeCanli', canli(), LIVE, parseStrikeState],
      ['StrikeSonucu', sonuc(), RESULT, parseStrikeResult],
    ]
    let nullable = 0
    for (const [name, fields, body, parse] of cases) {
      for (const [key, { nullable: canBeNull }] of fields) {
        const out = parse({ ...body, [key]: null }) as Record<string, unknown> | null
        if (canBeNull) {
          nullable++
          expect(out, `${name}.${key} null`).not.toBeNull()
          expect(out![key], `${name}.${key}`).toBeNull()
        } else expect(out, `${name}.${key} null is malformed`).toBeNull()
      }
    }
    // StrikeCanli price · pnlNet · pnlPct; StrikeSonucu exitPrice · pnlNet · pnlPct · won · gross · costs · movePct ·
    // breakEvenMovePct · field (9a2ed6a2). A new nullable field on the Server turns this red until the web reads it.
    expect(nullable).toBe(3 + 9)
    for (const [key, { nullable: canBeNull }] of alan()) {
      const out = parseStrikeResult({ ...RESULT, field: { ...FIELD, [key]: null } })
      if (canBeNull) expect(out?.field?.[key as 'percentile'], key).toBeNull()
      else expect(out, `field.${key} null is malformed`).toBeNull()
    }
    expect(parseStrikeResult({ ...RESULT, field: { ...FIELD, playersLive: null } })?.field?.playersLive).toBeNull()
    expect(parseStrikeResult({ ...RESULT, field: { ...FIELD, top: [{ handle: 'x', tier: 'paragon', plus: 1, pnlPct: 1 }] } })?.field?.top).toEqual([{ handle: 'x', pnlPct: 1 }])
    expect(parseStrikeOpen({ ...OPEN, waived: true })).toBeNull() // KARAR 3: the server never forgives the fee
    expect(parseStrikeResult({ ...RESULT, status: 'OPEN' })).toBeNull()
  })

  it('K3 the refusal codes are the service’s, the paths are the route table’s', async () => {
    const codes = new Set([...SERVICE!.matchAll(/new HttpError\(\s*\d+,[^)]*?'([A-Z_]+)'\s*\)/g)].map((m) => m[1]!))
    expect(sorted(codes)).toEqual(sorted(STRIKE_CODES))
    expect(ROUTES).toContain("router.post('/onboarding/strike', validator(strikeAcSchema), strikeAcHandler)")
    expect(ROUTES).toContain("router.get('/onboarding/strike/:id', strikeDurumuHandler)")
    expect(ROUTES).toContain("router.post('/onboarding/strike/:id/close', strikeKapatHandler)")
    expect(ROUTES).toContain("router.get('/onboarding', onboardingDurumuHandler)")
    signIn()
    const calls = serve({ ...GATE, 'POST /sk/onboarding/strike': ok(OPEN, 201), 'GET /sk/onboarding/strike/s1': ok(LIVE), 'POST /sk/onboarding/strike/s1/close': ok(RESULT) })
    expect((await fetchOnboardingGate()).ok).toBe(true)
    expect(await postStrike('short')).toEqual({ ok: true, data: OPEN })
    expect((await fetchStrike('s1')).ok).toBe(true)
    expect((await postStrikeClose('s1')).ok).toBe(true)
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /sk/onboarding', 'POST /sk/onboarding/strike', 'GET /sk/onboarding/strike/s1', 'POST /sk/onboarding/strike/s1/close'])
    expect(calls[1]!.body).toEqual({ side: 'short' })
    expect(calls.every((c) => c.auth === 'Bearer token')).toBe(true)
  })

  it('K3 refusals map as iOS SKStrikeHatasi.sinifla and RN strikeHatasi do', () => {
    const r = (status: number, code?: string) => ({ ok: false as const, reason: (status === 404 ? 'closed' : status === 401 ? 'signed-out' : 'refused') as never, status, ...(code ? { code } : {}) })
    expect(strikeFailure(r(409, 'PRICE_OFFLINE'))).toBe('fiyatYok')
    expect(strikeFailure(r(409, 'STRIKE_OPEN'))).toBe('acikStrikeVar')
    expect(strikeFailure(r(409, 'ACCOUNT_REQUIRED'))).toBe('modulKapali')
    expect(strikeFailure(r(404))).toBe('modulKapali')
    expect(strikeFailure(r(404, 'STRIKE_NOT_FOUND'))).toBe('modulKapali')
    expect(strikeFailure(r(401))).toBe('modulKapali')
    expect(strikeFailure({ ok: false, reason: 'signed-out' })).toBe('modulKapali')
    expect(strikeFailure(r(400))).toBe('ulasilamadi')
    expect(strikeFailure({ ok: false, reason: 'offline' })).toBe('ulasilamadi')
    expect(strikeFailure({ ok: false, reason: 'malformed', status: 200 })).toBe('ulasilamadi')
  })
})

describe('K4 · one poll a second; the last one aligned to remainingMs (iOS SKStrikeYoklama)', () => {
  it('nextPollMs', () => {
    expect(STRIKE_POLL_MS).toBe(1000)
    for (const unknown of [undefined, null, 0, -5]) expect(nextPollMs(unknown)).toBe(1000)
    expect(nextPollMs(400)).toBe(400)
    expect(nextPollMs(1000)).toBe(1000)
    expect(nextPollMs(9000)).toBe(1000)
  })

  it.skipIf(!IOS_PRESENT)('iOS says the same cadence', () => {
    const swift = gitShow(IOS, IOS_SHA, 'CryptoHighway/SK/Uyanis/SKUyanisStrikeServisi.swift')!
    expect(swift).toMatch(/static let aralikMs = 1000\b/)
    expect(swift).toMatch(/return min\(aralikMs, k\)/)
  })
})

// ── A · the flow ─────────────────────────────────────────────────────────────────────────────────────────────────────

const o = () => useOnboarding.getState()
const count = (calls: Call[], key: string) => calls.filter((c) => `${c.method} ${c.path}` === key).length

async function opened(routes: Record<string, Reply | Reply[]>, handle?: string): Promise<Call[]> {
  signIn(handle)
  const calls = serve({ ...GATE, 'POST /sk/onboarding/strike': ok(OPEN, 201), ...routes })
  await loadStrikeGate()
  expect(o().gate).toBe('open')
  o().patch({ beat: 'strike-offer' })
  vi.useFakeTimers()
  startStrike('long')
  await vi.advanceTimersByTimeAsync(TRANSFORM_MS)
  return calls
}

describe('A · First Strike runs on the server', () => {
  it('A0 no session and no sign-in on this build: the keys are closed and say why; nothing is asked', async () => {
    const calls = serve({})
    await loadStrikeGate()
    expect(o().gate).toBe('closed')
    o().patch({ beat: 'strike-offer' })
    startStrike('long')
    expect(o().beat).toBe('strike-offer')
    expect(await postStrike('long')).toEqual({ ok: false, reason: 'signed-out' })
    expect(calls).toHaveLength(0)
    expect(guest.calls).toBe(0)
    const offer = html(createElement(StrikeOffer, { kbRef: KB }))
    expect(unescape(offer)).toContain("Sign-in isn't set up on this build.")
    expect(offer.match(/<button[^>]*disabled=""/g)?.length).toBe(2)
    setLang('tr')
    expect(text(createElement(StrikeOffer, { kbRef: KB }))).toContain('Giriş bu sürümde kurulu değil.')
  })

  it('A1 the gate is GET /sk/onboarding for this account: 200 opens it, 404 closes it', async () => {
    signIn()
    serve({ 'GET /sk/onboarding': refusal(404, 'NOT_FOUND') })
    await loadStrikeGate()
    expect(o().gate).toBe('closed')
    expect(text(createElement(StrikeOffer, { kbRef: KB }))).toContain('First Strike is closed right now.')
    serve(GATE)
    await loadStrikeGate()
    expect(o().gate).toBe('open')
    const offer = html(createElement(StrikeOffer, { kbRef: KB }))
    expect(offer).not.toMatch(/disabled=""/)
    expect(unescape(offer)).not.toContain('is closed right now')
  })

  it('A2 open → the server’s numbers → one poll a second → the server’s result', async () => {
    const before = { gold: useGame.getState().balances.gold, rewarded: useGame.getState().firstStrikeRewarded }
    const calls = await opened({ 'GET /sk/onboarding/strike/s1': [ok(LIVE), ok({ ...LIVE, remainingMs: 5000 }), ok(RESULT)] })
    expect(o().beat).toBe('strike-live')
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ side: 'long' })
    expect(o().strike?.open).toEqual(OPEN)
    expect(o().strike?.live).toBeNull()
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(0)
    await vi.advanceTimersByTimeAsync(999)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(1)
    expect(o().strike?.live).toEqual(LIVE)
    // The countdown is the server's remainingMs on this device's clock, not the device's idea of endsAt.
    expect(o().strike!.endsAtMs - Date.now()).toBe(9000)
    const live = text(createElement(StrikeLive, { kbRef: KB }))
    expect(live).toContain('-$4.20')
    expect(live).toContain('entry $62,000.50')
    expect(live).toContain('Real costs: 0.10% per fill · opening paid $5.00')
    expect(live).toContain('TRIAL PARAGON 5.0x')
    await vi.advanceTimersByTimeAsync(1000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(2)
    await vi.advanceTimersByTimeAsync(1000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(3)
    expect(o().beat).toBe('strike-result')
    expect(o().outcome).toEqual(RESULT)
    expect(o().strikes).toBe(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(3) // settled: no more polls
    // A7: the gold is the server's ledger; the local store gains nothing, the server balance is asked again.
    expect(useGame.getState().balances.gold).toBe(before.gold)
    expect(useGame.getState().firstStrikeRewarded).toBe(before.rewarded)
    expect(count(calls, 'GET /sk/wallet')).toBe(1)
  })

  it('A2 the last poll is aligned to remainingMs, never later', async () => {
    const calls = await opened({ 'GET /sk/onboarding/strike/s1': [ok({ ...LIVE, remainingMs: 400 }), ok(RESULT)] })
    await vi.advanceTimersByTimeAsync(1000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(1)
    await vi.advanceTimersByTimeAsync(399)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(2)
    expect(o().beat).toBe('strike-result')
  })

  it('A3 live=false: the card says OFFLINE and draws no number; no answer is the same', async () => {
    const calls = await opened({ 'GET /sk/onboarding/strike/s1': [ok(LIVE), 'network', ok(LIVE_OFF), ok(LIVE)] })
    await vi.advanceTimersByTimeAsync(1000)
    expect(text(createElement(StrikeLive, { kbRef: KB }))).not.toContain('Price offline')
    // No answer: the last mark is not kept; the strike runs on at the server and the card draws no number.
    await vi.advanceTimersByTimeAsync(1000)
    expect(o().strike?.live).toMatchObject({ live: false, price: null, pnlNet: null, pnlPct: null })
    let live = text(createElement(StrikeLive, { kbRef: KB }))
    expect(live).toContain('Price offline — the strike keeps running on the server.')
    expect(live).not.toMatch(/[+-]\$\d/)
    // The server says live=false itself.
    await vi.advanceTimersByTimeAsync(1000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(3)
    expect(o().strike?.live).toEqual(LIVE_OFF)
    expect(text(createElement(StrikeLive, { kbRef: KB }))).not.toMatch(/[+-]\$\d/)
    expect(o().beat).toBe('strike-live')
    await vi.advanceTimersByTimeAsync(1000)
    expect(o().strike?.live).toEqual(LIVE)
    setLang('tr')
    o().patch({ strike: { ...o().strike!, live: LIVE_OFF as never } })
    live = text(createElement(StrikeLive, { kbRef: KB }))
    expect(live).toContain('Fiyat çevrimdışı — strike sunucuda sürüyor.')
  })

  it('A4 CLOSE NOW without a price: 409 PRICE_OFFLINE keeps the strike open, says why, polls on', async () => {
    const calls = await opened({
      'GET /sk/onboarding/strike/s1': ok(LIVE),
      'POST /sk/onboarding/strike/s1/close': [refusal(409, 'PRICE_OFFLINE'), ok(RESULT)],
    })
    await vi.advanceTimersByTimeAsync(1000)
    await closeStrike()
    expect(o().beat).toBe('strike-live')
    expect(o().strikeNote).toBe('fiyatYok')
    expect(o().closing).toBe(false)
    expect(o().outcome).toBeNull()
    expect(text(createElement(StrikeLive, { kbRef: KB }))).toContain('No price to close at — it closes when the timer ends.')
    await vi.advanceTimersByTimeAsync(1000)
    expect(count(calls, 'GET /sk/onboarding/strike/s1')).toBe(2)
    await closeStrike()
    expect(count(calls, 'POST /sk/onboarding/strike/s1/close')).toBe(2)
    expect(o().beat).toBe('strike-result')
    expect(o().outcome).toEqual(RESULT)
    expect(o().strikeNote).toBeNull()
  })

  it('A4 a second CLOSE while one is in flight is one request', async () => {
    const calls = await opened({ 'GET /sk/onboarding/strike/s1': ok(LIVE), 'POST /sk/onboarding/strike/s1/close': ok(RESULT) })
    await Promise.all([closeStrike(), closeStrike()])
    expect(count(calls, 'POST /sk/onboarding/strike/s1/close')).toBe(1)
  })

  it('A5 VOID: no result, no gold, no breakdown; the card says so', async () => {
    await opened({ 'GET /sk/onboarding/strike/s1': ok(VOID) })
    await vi.advanceTimersByTimeAsync(1000)
    expect(o().beat).toBe('strike-result')
    expect(o().outcome?.status).toBe('VOID')
    const card = text(createElement(ResultCard))
    expect(card).toContain('No price at the close — no result, no gold. This strike is void.')
    expect(card).not.toContain('Market gave')
    expect(card).not.toContain('gold +')
    expect(card).not.toMatch(/\+\d+ gold/)
    expect(card).toContain('Again?')
  })

  it('A6 a refused open goes back to the offer with the server’s reason', async () => {
    for (const [reply, note, words] of [
      [refusal(409, 'STRIKE_OPEN'), 'acikStrikeVar', 'A strike is still running; it closes within 15 seconds.'],
      [refusal(409, 'PRICE_OFFLINE'), 'fiyatYok', 'No live price right now — the keys wait.'],
      ['network', 'ulasilamadi', "Couldn't reach the game server."],
      [refusal(409, 'ACCOUNT_REQUIRED'), 'modulKapali', 'First Strike is closed right now.'],
    ] as const) {
      useOnboarding.getState().reset()
      const calls = await opened({ 'POST /sk/onboarding/strike': reply })
      expect(o().beat, note).toBe('strike-offer')
      expect(o().strikeNote, note).toBe(note)
      expect(o().strike, note).toBeNull()
      expect(text(createElement(StrikeOffer, { kbRef: KB })), note).toContain(words)
      expect(count(calls, 'GET /sk/onboarding/strike/s1'), note).toBe(0)
      if (note === 'modulKapali') expect(o().gate).toBe('closed')
      stopStrikeFlow()
      vi.useRealTimers()
    }
  })

  it('A7 the product path opens nothing locally: no sk-core position, no local gold, no generated field', () => {
    for (const file of ['src/screens/onboarding/StrikeStage.tsx', 'src/screens/onboarding/strikeFlow.ts']) {
      const src = read(file)
      for (const banned of ['openPosition', 'closePosition', 'markPosition', 'finishFirstStrike', 'callSim', 'strikeField', 'waived']) expect(src, `${file} ${banned}`).not.toContain(banned)
    }
  })
})

// ── R · the result card and the board ───────────────────────────────────────────────────────────────────────────────

function settled(result: Record<string, unknown>, beat: 'strike-result' | 'leaderboard' = 'strike-result') {
  useOnboarding.getState().patch({ beat, outcome: parseStrikeResult(result), strike: { open: parseStrikeOpen(OPEN)!, live: null, endsAtMs: 0 } })
}

describe('R · the card and the board draw the server’s field', () => {
  it('R1 a number → "You beat"; null → "you’re first" (iOS uyanis.sonuc.alan.bos), never an empty percent', () => {
    settled(RESULT)
    expect(text(createElement(ResultCard))).toContain('You beat 75% of players (last 24 h)')
    settled({ ...RESULT, field: EMPTY_FIELD })
    const card = text(createElement(ResultCard))
    expect(card).toContain("No one else has struck in the last 24 h — you're first.")
    expect(card).not.toMatch(/beat\s+%/)
    setLang('tr')
    expect(text(createElement(ResultCard))).toContain('Son 24 saatte senden başka strike yapan yok — ilk sensin.')
    expect(text(createElement(ResultCard))).not.toMatch(/Oyuncuların\s+%\s/)
  })

  it('R1 the window is the field’s own windowHours', () => {
    settled({ ...RESULT, field: { ...EMPTY_FIELD, windowHours: 12 } })
    expect(text(createElement(ResultCard))).toContain('in the last 12 h')
  })

  it('R2 the board draws the Server’s tier-less rows without breaking', () => {
    settled(RESULT, 'leaderboard')
    const board = text(createElement(LeaderboardSlide))
    for (const h of ['neo_trader', 'cold_wallet', 'hodl_gal']) expect(board).toContain(h)
    expect(board).toContain('FIRST STRIKE · LAST 24 H')
    expect(board).not.toMatch(/Paragon|Standard|undefined/)
    expect(read('src/screens/onboarding/LeaderboardSlide.tsx')).not.toContain('tierName')
  })

  it('R2 an empty field is an honest empty board: no rows, why, and how it works', () => {
    settled({ ...RESULT, field: EMPTY_FIELD }, 'leaderboard')
    const board = text(createElement(LeaderboardSlide))
    expect(board).toContain('No other strikes yet.')
    expect(board).toContain("The board fills only with real players' strikes from the last 24 h.")
    expect(board).toContain('How it works')
    setLang('tr')
    const tr = text(createElement(LeaderboardSlide))
    expect(tr).toContain('Henüz başka strike yok.')
    expect(tr).toContain("Tablo yalnız gerçek oyuncuların son 24 saatteki strike'larıyla dolar.")
    expect(tr).toContain('Nasıl işler')
  })

  it('R3 players live is the field’s playersLive; null hides the line', () => {
    settled(RESULT, 'leaderboard')
    expect(text(createElement(LeaderboardSlide))).toContain('3 players live')
    settled({ ...RESULT, field: { ...FIELD, playersLive: null } }, 'leaderboard')
    expect(text(createElement(LeaderboardSlide))).not.toContain('players live')
    expect(read('src/screens/onboarding/LeaderboardSlide.tsx')).not.toContain('useCrowdCount')
  })

  it('R4 the own row: the session’s handle, else YOU / SEN — never the locally made wallet name', () => {
    useGame.setState({ wallet: { kind: 'passkey', handle: '@local_made', address: '0x0', connectedAt: 0, sessionExpiresAt: 0 } as never })
    settled(RESULT, 'leaderboard')
    let board = text(createElement(LeaderboardSlide))
    expect(board).toContain('YOU')
    expect(board).not.toContain('@local_made')
    signIn('satoshi_fan')
    board = text(createElement(LeaderboardSlide))
    expect(board).toContain('satoshi_fan')
    expect(board).not.toContain(' YOU ')
    setSession(null)
    setLang('tr')
    expect(text(createElement(LeaderboardSlide))).toContain('SEN')
    useGame.setState({ wallet: null as never })
  })

  it('R7 the chat line stays behind SIM_CROWD (KARAR 21): a build never voices another player', () => {
    const slide = read('src/screens/onboarding/LeaderboardSlide.tsx')
    const gate = slide.indexOf('if (!SIM_CROWD) return () => window.clearTimeout(up)')
    expect(gate).toBeGreaterThan(0)
    expect(slide.indexOf('makeHandle(rng)')).toBeGreaterThan(gate)
  })

  it('R5 no fee forgiveness on the product path (KARAR 3): no "on us", no giftedCosts, no waived: true', () => {
    for (const lang of ['en', 'tr'] as const) {
      const ns = resources[lang].strike as Record<string, string>
      for (const [k, v] of Object.entries(ns)) expect(v, `${lang} ${k}`).not.toMatch(/on us|bizden|would have cost|tutardı/i)
      expect(ns['live.costs'], lang).toBeUndefined()
    }
    for (const file of ['src/screens/onboarding/StrikeStage.tsx', 'src/screens/onboarding/LeaderboardSlide.tsx', 'src/screens/onboarding/jump.ts', 'src/screens/onboarding/onboarding.ts', 'src/screens/onboarding/strikeFlow.ts', 'src/api/strike.ts']) {
      expect(read(file), file).not.toContain('giftedCosts')
      expect(read(file), file).not.toMatch(/waived: true/)
    }
    settled(RESULT)
    expect(text(createElement(ResultCard))).not.toMatch(/on us/i)
    setLang('tr')
    expect(text(createElement(ResultCard))).not.toMatch(/bizden/i)
  })

  it('R6 no "this minute" / "bu dakika" anywhere the strike speaks', () => {
    settled(RESULT, 'leaderboard')
    for (const lang of ['en', 'tr'] as const) {
      setLang(lang)
      expect(text(createElement(ResultCard)) + text(createElement(LeaderboardSlide))).not.toMatch(/this minute|bu dakika/i)
    }
  })
})

// ── D · the KARAR 10 breakdown and the ledger ──────────────────────────────────────────────────────────────────────

describe('D · the breakdown is the server’s numbers', () => {
  it('D1 market gave · costs · net · BTC moved · break-even: each the server’s value, none summed here', () => {
    settled(RESULT)
    const card = text(createElement(ResultCard))
    expect(card).toMatch(/Market gave \+\$9\.99/)
    expect(card).toMatch(/Costs .*-\$7\.00/)
    expect(card).toMatch(/Net \+\$3\.00/)
    expect(card).toMatch(/BTC moved \+0\.161%/)
    expect(card).toMatch(/Break-even move 0\.140%/)
    expect(card).toContain('+$3.00 (+0.30%)')
    expect(card).toContain('+50 gold')
    expect(card).not.toContain('$10.00')
    setLang('tr')
    const tr = text(createElement(ResultCard))
    expect(tr).toMatch(/Piyasanın verdiği \+\$9,99/)
    expect(tr).toMatch(/Başa baş hareketi %0,140/)
  })

  it('D1 a lost strike keeps the breakdown and offers revenge', () => {
    settled(LOST)
    const card = text(createElement(ResultCard))
    expect(card).toMatch(/Market gave \+\$3\.00/)
    expect(card).toContain('Revenge?')
    expect(card).toContain('+25 gold')
  })

  it('D2 every new TR line is listed unapproved (KARAR 81); the TR file keeps the EN order; none pending', () => {
    const en = json<Record<string, string>>('src/i18n/en/strike.json')
    const tr = json<Record<string, string>>('src/i18n/tr/strike.json')
    expect(Object.keys(tr)).toEqual(Object.keys(en))
    const ledger = ledgerAsWritten().strike ?? []
    for (const k of NEW_KEYS) {
      expect(en[k], k).toBeTruthy()
      expect(tr[k], k).toBeTruthy()
      expect(ledger, k).toContain(k)
    }
    // Exactly Blok 141's four (w-details-125 T5) and this slice's, in the EN order.
    const blok141 = ['board.title', 'result.beat', 'result.ranking', 'result.noField', 'offer.closed'] // offer.closed: left the iOS canon at #521 Paket 3 A3, still in the ledger
    expect(ledger).toEqual(Object.keys(en).filter((k) => blok141.includes(k) || NEW_KEYS.includes(k) || GUEST_KEYS.includes(k)))
    expect(json<Record<string, string[]>>('src/i18n/tr-pending.json').strike ?? []).toEqual([])
  })
})

// ── I · the iOS canon words ────────────────────────────────────────────────────────────────────────────────────────

const CANON: Record<string, string> = {
  // 'offer.closed' left the iOS canon: #521 Paket 3 A3 (Reader 2026-11-27) words it «First Strike is closed right now.»
  'error.price': 'uyanis.strike.hata.fiyat',
  'error.open': 'uyanis.strike.hata.acik',
  'error.net': 'uyanis.strike.hata.ag',
  'live.fee': 'uyanis.strike.ucret',
  'live.offline': 'uyanis.strike.canli.yok',
  'live.noClose': 'uyanis.strike.kapanmadi',
  'live.closing': 'uyanis.strike.kapaniyor',
  'costs.feeRate': 'uyanis.strike.ucret.oran',
  'costs.openPaid': 'uyanis.strike.ucret.acilis',
  'result.first': 'uyanis.sonuc.alan.bos',
  'result.void': 'uyanis.sonuc.void',
  'result.gross': 'uyanis.sonuc.brut',
  'result.costs': 'uyanis.sonuc.maliyet',
  'result.net': 'uyanis.sonuc.net',
  'result.moved': 'uyanis.sonuc.hareket',
  'result.breakEven': 'uyanis.sonuc.basabas',
  'board.empty': 'uyanis.tablo.bos',
  'board.empty.why': 'uyanis.tablo.bos.sebep',
  'board.how': 'uyanis.tablo.nasil',
}
const NEW_KEYS = Object.keys(CANON)
// The web draws this one in the role of its CLOSE NOW key, in capitals (plan §0.3 role rule); the words are the canon's.
const CAPS = new Set(['live.closing'])
const iosLine = (file: string, key: string) => {
  const m = new RegExp(`^"${key.replace(/\./g, '\\.')}" = "(.*)";$`, 'm').exec(file)
  return m ? m[1]!.replace(/\\"/g, '"') : null
}

describe.skipIf(!IOS_PRESENT)(`I · the words are the iOS canon (SKUyanis.strings @ ${IOS_SHA})`, () => {
  it('EN and TR, byte for byte but the placeholder', () => {
    let n = 0
    for (const lang of ['en', 'tr'] as const) {
      const ios = iosStrings(lang)!
      const web = json<Record<string, string>>(`src/i18n/${lang}/strike.json`)
      for (const [k, iosKey] of Object.entries(CANON)) {
        const canon = iosLine(ios, iosKey)
        expect(canon, `${lang} ${iosKey}`).not.toBeNull()
        const mine = web[k]?.replace(/\{\{\w+\}\}/g, '%@')
        expect(mine, `${lang} ${k}`).toBe(CAPS.has(k) ? canon!.toLocaleUpperCase(lang) : canon)
        n++
      }
    }
    expect(n).toBe(2 * NEW_KEYS.length)
  })
})

// ── J · the presenter jump ─────────────────────────────────────────────────────────────────────────────────────────

describe('J · the presenter jump builds the Server shape (DEV only), with real costs and no local gold', () => {
  it('strike-result: SETTLED, gross = net + costs, costs paid, gold 0, field null', () => {
    usePrices.setState({ quotes: { BTCUSDT: { price: 62000, prev: 61990, ts: Date.now(), status: 'live' } as never } })
    const gold = useGame.getState().balances.gold
    expect(jumpToBeat('strike-result')).toBe(true)
    const out = o().outcome!
    expect(out.status).toBe('SETTLED')
    expect(out.costs!.total).toBeGreaterThan(0)
    expect(out.gross).toBeCloseTo(out.pnlNet! + out.costs!.total, 9)
    expect(out.gold).toBe(0)
    expect(out.field).toBeNull()
    expect(o().replay).toBe(true)
    expect(useGame.getState().balances.gold).toBe(gold)
    expect(read('src/screens/onboarding/jump.ts')).not.toContain('finishFirstStrike')
    expect(text(createElement(ResultCard))).toContain('Market gave')
    expect(o().strike?.open.feeBps).toBe(PRESENTER_FEE_BPS)
    expect(o().strike?.open.waived).toBe(false)
  })

  it.skipIf(!SERVER_PRESENT)('the presenter’s fee is the Server’s KARAR 3 rate (sk.config SK_UCRET_BPS)', () => {
    const config = server('src/features/sk-cekirdek/sk.config.ts')!
    expect(Number(/export const SK_UCRET_BPS = (\d+)/.exec(config)?.[1])).toBe(PRESENTER_FEE_BPS)
  })

  it('strike-live: a still card in the Server shape, its numbers from the jump instant', () => {
    usePrices.setState({ quotes: { BTCUSDT: { price: 62000, prev: 61990, ts: Date.now(), status: 'live' } as never } })
    expect(jumpToBeat('strike-live')).toBe(true)
    expect(o().strike?.live).toMatchObject({ status: 'OPEN', live: true, price: 62000 })
    expect(o().strike!.live!.pnlNet!).toBeLessThan(0) // opened and marked at the same price: the costs alone
    expect(text(createElement(StrikeLive, { kbRef: KB }))).toContain('Real costs: 0.10% per fill')
  })
})

// ── G · the press makes the guest (Blok 152 contract) ──────────────────────────────────────────────────────────────

const GUEST_LINES: Record<string, [string, string]> = {
  unconfigured: ["Sign-in isn't set up on this build.", 'Giriş bu sürümde kurulu değil.'],
  offline: ["Couldn't reach the game server.", 'Oyun sunucusuna ulaşılamadı.'],
  closed: ['Guest accounts are closed right now.', 'Misafir hesapları şu an kapalı.'],
  'signed-out': ["The game server didn't accept this sign-in. Try again.", 'Oyun sunucusu bu girişi kabul etmedi. Yeniden dene.'],
  refused: ["The game server didn't open a guest account.", 'Oyun sunucusu misafir hesabı açmadı.'],
  malformed: ["The game server's answer couldn't be read.", 'Oyun sunucusunun cevabı okunamadı.'],
}
const GUEST_KEYS = ['guest.closed', 'guest.signedOut', 'guest.refused', 'guest.malformed']

describe('G · with sign-in set up, the press makes the guest, then the gate, then the strike', () => {
  it('G1 no session, sign-in set up: the keys open and nothing is asked before the press', async () => {
    useAuth.setState({ status: 'signed-out' })
    const calls = serve({})
    await loadStrikeGate()
    expect(o().gate).toBe('guest')
    expect(calls).toHaveLength(0)
    const offer = html(createElement(StrikeOffer, { kbRef: KB }))
    expect(offer).not.toMatch(/disabled=""/)
    expect(unescape(offer)).not.toMatch(/is closed right now|isn't set up/)
  })

  it('G2 the press: one guest, then GET /sk/onboarding, then POST the strike', async () => {
    useAuth.setState({ status: 'signed-out' })
    guest.answer = async () => {
      signIn()
      return { ok: true }
    }
    const calls = serve({ ...GATE, 'POST /sk/onboarding/strike': ok(OPEN, 201) })
    await loadStrikeGate()
    o().patch({ beat: 'strike-offer' })
    vi.useFakeTimers()
    startStrike('short')
    expect(o().beat).toBe('strike-live')
    await vi.advanceTimersByTimeAsync(TRANSFORM_MS)
    expect(guest.calls).toBe(1)
    expect(calls.map((c) => `${c.method} ${c.path}`).slice(0, 2)).toEqual(['GET /sk/onboarding', 'POST /sk/onboarding/strike'])
    expect(calls[1]!.body).toEqual({ side: 'short' })
    expect(o().strike?.open).toEqual(OPEN)
  })

  it('G2 a session already there: no second guest', async () => {
    const calls = await opened({})
    expect(guest.calls).toBe(0)
    expect(count(calls, 'POST /sk/onboarding/strike')).toBe(1)
  })

  it('G3 every refusal reason is one player line, EN and TR; nothing is opened', async () => {
    for (const [reason, [en, tr]] of Object.entries(GUEST_LINES)) {
      useOnboarding.getState().reset()
      useAuth.setState({ status: 'signed-out' })
      guest.answer = async () => ({ ok: false, reason })
      const calls = serve({ ...GATE, 'POST /sk/onboarding/strike': ok(OPEN, 201) })
      await loadStrikeGate()
      o().patch({ beat: 'strike-offer' })
      vi.useFakeTimers()
      startStrike('long')
      await vi.advanceTimersByTimeAsync(TRANSFORM_MS)
      expect(o().beat, reason).toBe('strike-offer')
      expect(o().guestNote, reason).toBe(reason)
      expect(calls, reason).toHaveLength(0)
      if (reason === 'unconfigured') expect(o().gate).toBe('closed')
      expect(text(createElement(StrikeOffer, { kbRef: KB })), reason).toContain(en)
      setLang('tr')
      expect(text(createElement(StrikeOffer, { kbRef: KB })), reason).toContain(tr)
      setLang('en')
      stopStrikeFlow()
      vi.useRealTimers()
    }
  })

  it('G4 a guest made, the module closed for it: back to the offer, "isn’t open yet", no strike', async () => {
    useAuth.setState({ status: 'signed-out' })
    guest.answer = async () => {
      signIn()
      return { ok: true }
    }
    const calls = serve({ 'GET /sk/onboarding': refusal(404, 'NOT_FOUND') })
    await loadStrikeGate()
    o().patch({ beat: 'strike-offer' })
    vi.useFakeTimers()
    startStrike('long')
    await vi.advanceTimersByTimeAsync(TRANSFORM_MS)
    expect(o().beat).toBe('strike-offer')
    expect(o().strikeNote).toBe('modulKapali')
    expect(count(calls, 'POST /sk/onboarding/strike')).toBe(0)
    expect(text(createElement(StrikeOffer, { kbRef: KB }))).toContain('First Strike is closed right now.')
  })

  it('G5 one line per role: unconfigured is the wallet’s line, offline the strike’s; the new lines are listed unapproved, live words only', () => {
    const src = read('src/api/strike.ts') + read('src/screens/onboarding/StrikeStage.tsx')
    expect(src).toContain("unconfigured: 'wallet:closed.build'")
    expect(src).toContain("offline: 'strike:error.net'")
    const en = json<Record<string, string>>('src/i18n/en/strike.json')
    const tr = json<Record<string, string>>('src/i18n/tr/strike.json')
    const ledger = ledgerAsWritten().strike ?? []
    for (const k of GUEST_KEYS) {
      expect(ledger, k).toContain(k)
      expect(`${en[k]} ${tr[k]}`, k).not.toMatch(/offline|çevrimdışı|simulat|simüle|stale|bayat|demo\b/i)
    }
  })
})
