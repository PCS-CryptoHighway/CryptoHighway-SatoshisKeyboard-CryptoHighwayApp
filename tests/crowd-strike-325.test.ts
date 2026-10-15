// Web Blok 325 (a), "product" project (generators off, as in a build) — onay 29 E-2: `crowdCount()` is always null in
// the product build, so `strike:result.ranking` is never drawn.
//
// Measured (Blok 325): `crowdCount()` (store/crowd.ts) is the WS `onlineCount` frame of the `presence` topic, open only
// with VITE_SK_CROWD=server (api/config.ts), which scripts/deploy.sh never sets. The Server does send that frame
// (wssOnline.ts, sk + 313), but it is how many players are connected — not a ranking on its way. The ranking is the
// strike result's own `field` (Server strike.service.ts `sonucGovdesi`: every SETTLED result carries it, in the same
// answer). So the online count may not choose "Ranking you…": with a live count and no field, that line would promise a
// ranking nobody computes. "Ranking you…" is drawn only while a field is really on its way to this card
// (`fieldPending` = that strike's id); the Server path has no such wait, so there it is the honest "no ranking" line.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import type { StateCreator } from 'zustand'

// react-dom/server reads a store through its server snapshot; here that is the store's current state.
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

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

// The crowd source open, as a build with VITE_SK_CROWD=server would be.
vi.stubEnv('VITE_SK_CROWD', 'server')
vi.resetModules()
const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
const { CROWD_SOURCE, crowdCount, useCrowd } = await import('../src/store/crowd')
const { setLang } = await import('../src/i18n')
const { parseStrikeOpen, parseStrikeResult } = await import('../src/api/strike')
const { useOnboarding } = await import('../src/screens/onboarding/onboarding')
const { ResultCard } = await import('../src/screens/onboarding/StrikeStage')
const { jumpToBeat } = await import('../src/screens/onboarding/jump')
const { usePrices } = await import('../src/store/prices')
const { clock } = await import('../src/core/clock')

afterAll(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
afterEach(() => {
  setLang('en')
  useCrowd.setState({ online: null })
  useOnboarding.getState().reset()
})

const unescape = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
const card = () => unescape(renderToStaticMarkup(createElement(ResultCard)))

const ENDS = '2026-10-09T12:00:15.000Z' // a fixture instant; the result card reads no clock
const OPEN = { strikeId: 's1', side: 'long', marketId: 'BTC', openedAt: '2026-10-09T12:00:00.000Z', endsAt: ENDS, entryPrice: 62000.5, markAtOpen: 62000, margin: 1000, leverage: 5, size: 5000, openFee: 5, feeBps: 10, waived: false }
// A won strike whose answer carries no field (the Server always sends one with SETTLED; this is the card's empty case).
const WON_NO_FIELD = {
  strikeId: 's1',
  status: 'SETTLED',
  side: 'long',
  openedAt: '2026-10-09T12:00:00.000Z',
  closedAt: '2026-10-09T12:00:15.000Z',
  reason: 'strike-timer',
  entryPrice: 62000.5,
  exitPrice: 62100,
  pnlNet: 3,
  pnlPct: 0.3,
  won: true,
  gold: 50,
  gross: 9.99,
  costs: { open: 5, impact: 0.5, slippage: 0.49, borrow: 0.01, close: 1, total: 7 },
  movePct: 0.161,
  breakEvenMovePct: 0.14,
  field: null,
}
const showWonNoField = (extra: Record<string, unknown> = {}) =>
  useOnboarding.getState().patch({ beat: 'strike-result', outcome: parseStrikeResult(WON_NO_FIELD), strike: { open: parseStrikeOpen(OPEN)!, live: null, endsAtMs: 0 }, ...extra })

const RANKING = { en: 'Ranking you against the last 24 h…', tr: 'Son 24 saatin oyuncularıyla sıralanıyorsun…' }
const NO_FIELD = {
  en: 'No ranking for the last 24 h yet: other strikers come from the game server.',
  tr: "Son 24 saatin sıralaması henüz yok: diğer oyuncuların strike'ları oyun sunucusundan gelir.",
}

describe('Blok 325 (a) · the online count does not choose "Ranking you…"', () => {
  it('C0 runs with the generators off and the crowd source open', () => {
    expect(SIM_CROWD).toBe(false)
    expect(CROWD_SOURCE).toBe('server')
  })

  it('C1 a live online count (the WS onlineCount frame) and no field: the card says there is no ranking, EN + TR', () => {
    useCrowd.setState({ online: 7 })
    expect(crowdCount()).toBe(7)
    showWonNoField()
    for (const lang of ['en', 'tr'] as const) {
      setLang(lang)
      const text = card()
      expect(text, lang).toContain(NO_FIELD[lang])
      expect(text, lang).not.toContain(RANKING[lang])
    }
  })

  it('C2 no count and no field: the same line (unchanged from today)', () => {
    expect(crowdCount()).toBeNull()
    showWonNoField()
    expect(card()).toContain(NO_FIELD.en)
    expect(card()).not.toContain(RANKING.en)
  })

  it('C3 "Ranking you…" is drawn while a field is on its way to THIS strike, with or without a count, EN + TR', () => {
    for (const online of [null, 7]) {
      useCrowd.setState({ online })
      showWonNoField({ fieldPending: 's1' })
      for (const lang of ['en', 'tr'] as const) {
        setLang(lang)
        expect(card(), `${lang} ${online}`).toContain(RANKING[lang])
        expect(card(), `${lang} ${online}`).not.toContain(NO_FIELD[lang])
      }
      setLang('en')
    }
  })

  it('C4 a field on its way to another strike does not count', () => {
    showWonNoField({ fieldPending: 'another' })
    expect(card()).toContain(NO_FIELD.en)
  })

  it('C5 in a build the presenter jump waits for no field: nothing is pending, the card says there is no ranking', async () => {
    usePrices.setState({ quotes: { BTCUSDT: { price: 62000, prev: 61990, ts: clock.now(), status: 'live' } as never } })
    expect(jumpToBeat('strike-result')).toBe(true)
    expect(useOnboarding.getState().fieldPending).toBeNull()
    await new Promise((r) => setTimeout(r, 0))
    expect(useOnboarding.getState().outcome?.field).toBeNull()
    expect(useOnboarding.getState().fieldPending).toBeNull()
  })
})
