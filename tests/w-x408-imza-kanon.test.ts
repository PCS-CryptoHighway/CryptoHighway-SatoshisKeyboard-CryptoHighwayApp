// X408 (iOS X406 2a52806d twin; audit DENETIM-TUR32-X406 §6): the signed trade record and its Classic cards.
// The server signs a Classic SK_1 close (skMode null, Marketplace) with the play rules' word (terminal.adapter
// skdenMod: RANKED → craft, anything else → play), while the card says `classic` (terminal.service modAdi).
// Before X408 the web parser accepted only fun/ranked: one Classic card made parseTradePage return null, so the whole
// SIGNED TRADE RECORD (and the Profile record) showed the refusal line instead of any trade.
//   K1 the server's own vector (dev DB Classic aeb300a1 + FUN 9627c3b4 → Server eec40cce satirdanKapanis → imzaliKayit
//      → canonicalTrade; fixed-seed TEST key, not in production — the same bytes as iOS x406_imza_kanon_guard and RN
//      imza.test Z6): the canonical text is the server's byte for byte, Verify is valid, a changed number is invalid.
//      The version and the canonical text are unchanged (KARAR 2 A); nothing says the mode is signed.
//   K2 one card the web cannot read keeps the page: it stays in its place as an unreadable row («—», KARAR 149's
//      unknown-value rule), nothing filled in, nothing checked; the Classic card shows the CLASSIC badge.
//   K3 the Profile's whole record still never shows a part as the whole: a page with an unreadable row fails it.
//   K4 the CLASSIC badge is iOS's own word for the same role (SKModRozeti → sk.kabuk.classic, EN and TR bytes).
//   K5 the Profile row names a Classic card «classic» (EN = TR), as its siblings «fun» / «ranked» (TUR34 KARAR, SM Design
//      Mini Course 12:15–12:19: one form for one role); «—» stays the word of an unknown value only (KARAR 149).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiResult } from '../src/api/client'
import { parseTrade, parseTradePage, type SigningKey, type TradePage } from '../src/api/terminal'
import { canonicalOf, verifyServerTrade } from '../src/core/imza'
import { setLang } from '../src/i18n'
import { fetchFullRecord } from '../src/store/sunucu/profil'
import en from '../src/i18n/en/terminalScreen.json'
import tr from '../src/i18n/tr/terminalScreen.json'
import enAccount from '../src/i18n/en/account.json'
import trAccount from '../src/i18n/tr/account.json'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

vi.mock('../src/components/info/Info', () => ({ Info: () => null }))

const subtle = globalThis.crypto.subtle
const TEST_PUBLIC = 'T9HVvWGPp8zuoq/Z/sj3VI0ACof3WJ53VGZjULLOcvg=' // sha256("x406-test-anahtari-uretimde-yok") seed; not in production
const KEY: SigningKey = { keyId: createHash('sha256').update(Buffer.from(TEST_PUBLIC, 'base64')).digest('hex').slice(0, 16), publicKey: TEST_PUBLIC, alg: 'ed25519' }

type Vector = { id: string; mode: string; entry: number; exit: number; opened: string; closed: string; margin: number; payout: number; net: number; pct: number; costs: number; signature: string; canonical: string }
const CLASSIC: Vector = {
  id: 'aeb300a1-9551-4d39-bf15-8a1129757a9e', mode: 'classic', entry: 64388.928249, exit: 64364.602896000004,
  opened: '2026-11-17T08:53:17.268Z', closed: '2026-11-17T08:53:51.156Z', margin: 5, payout: 4.98, net: -0.02, pct: -0.4, costs: 0.01099848,
  signature: 'wrVVHHKmaF2J8MDNvXjfRXLtBRtHaSaJIXNQjmBf456TF/SOyx5zx4J3XjmoBU4/dd3G2rDnnnnzT2lEK5tuCg==',
  canonical:
    'id=aeb300a1-9551-4d39-bf15-8a1129757a9e|marketId=BTC|side=long|leverage=1.00000000|margin=5.00000000|size=5.00000000|entryPrice=64388.92824900|exitPrice=64364.60289600|openedAt=1794905597268.00000000|closedAt=1794905631156.00000000|reason=manual|payout=4.98000000|pnlNet=-0.02000000|mode=play|waived=false|pnlPct=-0.40000000|costs=0.01099848',
}
const FUN: Vector = {
  id: '9627c3b4-f15c-4245-9b11-99df92fe7f3b', mode: 'fun', entry: 64447.954151, exit: 64423.417014,
  opened: '2026-11-17T08:45:55.679Z', closed: '2026-11-17T08:46:46.804Z', margin: 10, payout: 9.97, net: -0.03, pct: -0.3, costs: 0.02199751,
  signature: '8z1+L7SqWFEVUKvi21IsorS+7RF035bnQ3Jqesjvw+3R7WBr12Li5R+0IdI0b/lssunZnJgK0yf5B6QBq3FaBg==',
  canonical:
    'id=9627c3b4-f15c-4245-9b11-99df92fe7f3b|marketId=BTC|side=long|leverage=1.00000000|margin=10.00000000|size=10.00000000|entryPrice=64447.95415100|exitPrice=64423.41701400|openedAt=1794905155679.00000000|closedAt=1794905206804.00000000|reason=manual|payout=9.97000000|pnlNet=-0.03000000|mode=play|waived=false|pnlPct=-0.30000000|costs=0.02199751',
}

// The card as GET /sk/terminal/trades writes it (terminal.service kapanisDto): only the signed fields carry the vector.
const card = (v: Vector, over: Record<string, unknown> = {}) => ({
  id: v.id, marketId: 'BTC', side: 'long', mode: v.mode, leverage: 1, marginUsd: v.margin, sizeUsd: v.margin, entryPrice: v.entry, exitPrice: v.exit,
  openedAt: v.opened, closedAt: v.closed, reason: 'manual', payoutUsd: v.payout, pnlNetUsd: v.net, pnlPct: v.pct, gross: 0,
  costs: { open: 0, impact: 0, slippage: 0, borrow: 0, close: 0, total: v.costs }, breakEvenMovePct: 0, movePct: 0, atr15m: null,
  signature: v.signature, signatureKeyId: KEY.keyId, signatureVersion: 'v2-ed25519', source: 'terminal', costsGifted: false, ...over,
})

describe('K1 · the server vector: a Classic card is checked with the word the server signed (play)', () => {
  it.each([['Classic aeb300a1', CLASSIC], ['FUN 9627c3b4', FUN]] as const)('%s: canonical = the server bytes, valid; a changed number is invalid', async (_n, v) => {
    const t = parseTrade(card(v))
    expect(t?.mode).toBe(v.mode)
    expect(canonicalOf(t!)).toBe(v.canonical)
    expect(await verifyServerTrade(t!, KEY, subtle)).toBe('valid')
    expect(await verifyServerTrade({ ...t!, pnlNetUsd: 0.5 }, KEY, subtle)).toBe('invalid')
    expect(await verifyServerTrade({ ...t!, mode: 'ranked' }, KEY, subtle)).toBe('invalid')
  })

  it('a mode the contract does not name is not read (it never gets a made-up word); unsigned stays unsigned', async () => {
    expect(parseTrade(card(CLASSIC, { mode: 'pro' }))).toBeNull()
    expect(parseTrade(card(CLASSIC, { mode: 'play' }))).toBeNull()
    const unsigned = parseTrade(card(CLASSIC, { signature: null, signatureKeyId: null, signatureVersion: null }))
    expect(await verifyServerTrade(unsigned!, KEY, subtle)).toBe('unsigned')
  })
})

describe('K2 · one card the web cannot read does not take the record page down', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('the page keeps every card in its place; the unreadable one is a «—» row, the Classic one says CLASSIC', async () => {
    const page = parseTradePage({ items: [card(CLASSIC), { id: 'broken-1' }, card(FUN)], next: null, monthCostsUsd: 0.03 })
    expect(page?.items.map((t) => t.id)).toEqual([CLASSIC.id, FUN.id])
    expect(page?.rows.map((r) => r.id)).toEqual([CLASSIC.id, 'broken-1', FUN.id])

    // renderToStaticMarkup reads a zustand store's initial state (server snapshot): the two stores answer through mocks.
    vi.stubEnv('VITE_SK_TERMINAL', 'server')
    vi.resetModules()
    const state = { trades: { data: page! }, verdicts: {} }
    vi.doMock('../src/api/session', async (orig) => ({ ...(await orig<object>()), useSession: (pick: (s: { uid: string }) => unknown) => pick({ uid: 'u408' }) }))
    vi.doMock('../src/store/sunucu/terminal', async (orig) => ({ ...(await orig<object>()), useServerTerminal: (pick: (s: typeof state) => unknown) => pick(state) }))
    const i18n = await import('../src/i18n')
    i18n.setLang('en')
    const { TradeHistory } = await import('../src/screens/terminal/TradeHistory')
    const html = renderToStaticMarkup(createElement(TradeHistory))
    expect(html).toContain('SIGNED TRADE RECORD')
    expect(html.match(/<tr /g)?.length).toBe(3) // three cards (the header row carries no attributes)
    const rows = html.split('<tr ').slice(1)
    expect(rows[0]).toContain('>CLASSIC</span>')
    expect(rows[1]).toContain('data-unreadable')
    expect(rows[1]!.match(/>—</g)?.length).toBe(5)
    expect(rows[2]).toContain('>FUN</span>')
    // Both signed cards carry their short code and the Verify button; the unreadable row carries none.
    expect(html.match(/>Verify</g)?.length).toBe(2)
    expect(rows[1]).not.toContain('Verify')
    vi.doUnmock('../src/api/session')
    vi.doUnmock('../src/store/sunucu/terminal')
    setLang('en')
  })

  it('a page whose own shape is not the contract is still malformed as a whole', () => {
    expect(parseTradePage({ items: [card(CLASSIC)], monthCostsUsd: 0 })).toBeNull()
    expect(parseTradePage({ items: 'x', next: null, monthCostsUsd: 0 })).toBeNull()
  })
})

describe('K3 · the Profile record: a part is never shown as the whole', () => {
  it('a page with an unreadable row fails the whole record (malformed); a Classic card is read', async () => {
    const ok = parseTradePage({ items: [card(CLASSIC), card(FUN)], next: null, monthCostsUsd: 0 })!
    const bad = parseTradePage({ items: [card(CLASSIC), { id: 'broken-1' }], next: null, monthCostsUsd: 0 })!
    const answer = (p: TradePage): ApiResult<TradePage> => ({ ok: true, data: p })
    expect((await fetchFullRecord(async () => answer(ok))).data?.map((t) => t.mode)).toEqual(['classic', 'fun'])
    expect(await fetchFullRecord(async () => answer(bad))).toEqual({ data: null, failure: { reason: 'malformed' } })
  })
})

describe('K4 · the CLASSIC badge is iOS’s word for the same role', () => {
  it('EN and TR say CLASSIC, as iOS sk.kabuk.classic (SKModRozeti, the trade record’s mode badge)', () => {
    expect(en['mode.classic']).toBe('CLASSIC')
    expect(tr['mode.classic']).toBe('CLASSIC')
    const ios = process.env.SK_IOS_DIR
    if (!ios) return console.warn('NOT MEASURED: SK_IOS_DIR unset, iOS sk.kabuk.classic not read')
    for (const lang of ['en', 'tr'] as const) {
      const strings = execFileSync('git', ['-C', ios, 'show', `HEAD:CryptoHighway/Localization/${lang}.lproj/Localizable.strings`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      expect(strings, lang).toContain('"sk.kabuk.classic" = "CLASSIC";')
    }
    const badge = execFileSync('git', ['-C', ios, 'show', 'HEAD:CryptoHighway/SK/Terminal/SKPozisyonPaneli.swift'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    expect(badge).toContain('if ham == "classic" { return AppLocale.t("sk.kabuk.classic") }')
  })
})

describe('K5 · the Profile row: a Classic card says «classic», like fun / ranked', () => {
  it('EN = TR «classic»; the row reads the catalogue for every mode (no «—» branch for a known mode)', () => {
    for (const cat of [enAccount, trAccount] as Array<Record<string, string>>) {
      expect([cat['profile.mode.fun'], cat['profile.mode.ranked'], cat['profile.mode.classic']]).toEqual(['fun', 'ranked', 'classic'])
    }
    const profile = readFileSync(join(import.meta.dirname, '..', 'src/screens/Profile.tsx'), 'utf8')
    expect(profile).toContain('<span className="text-amber-dim">{t(`profile.mode.${tr.mode}`)}</span>')
    expect(profile).not.toMatch(/mode === 'classic' \? '—'/)
  })
})
