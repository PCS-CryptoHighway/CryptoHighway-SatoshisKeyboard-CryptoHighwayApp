// Web Blok 161 (w-kucuk-161): four small corrections found after Blok 160.
//   F  KARAR 3 — one fee rule, 0.1 % per fill (10 bps). The web's local market table (sk-core config/markets.ts) still
//      carried the prototype's 6 bps on every row while the Server table reads SK_UCRET_BPS 10 (sk-cekirdek/sk.config.ts).
//      The web holds one constant, SK_FEE_BPS, mirrored here from the Server source; every row and the presenter's
//      strike read it. The coin desk's own constant mirrors the Server's KASA_UCRET_BPS the same way.
//   G  ⓘ strike.offer's gold row read the local `firstStrikeRewarded` flag, which nothing sets since the First Strike
//      runs on the server (Blok 151). It now reads the server: the strike result the server answered (its `gold`, paid
//      only on the account's first settled strike), or the account's own record (a `first-strike` row in
//      /sk/terminal/trades). No session = no account = nothing struck yet; a session the web knows nothing about = "—".
//   R  KARAR 57 (f): the verb is "reforge" — the wallet beat's line says "Reforge your own" (iOS 155
//      `uyanis.kimlik.ai`), TR "kendininkini reforge et" (the trial-end ⓘ already says so).
//   B  KARAR 22 (a)(b): no third-party brand in the web's own catalogs, not even before the wording table runs: each
//      line carries its role name (brands.json), exactly what the table drew. KARAR 22 (c) kept phrases stay. info.json
//      (a verbatim Server mirror) is not the web's to edit.
//
// The Server is read from git (SK_SERVER_DIR, default ../Server; SK_SERVER_REF, default origin/sk); no Server = skipped.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as markets from '@ch/sk-core/config/markets'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { NAMESPACES, setLang } from '../src/i18n'
import { BRAND_PATTERN, BRAND_PATTERN_SHOUT, KEEP, surfaceText } from '../src/i18n/surface'
import { setSession } from '../src/api/session'
import { DESK_FEE_BPS } from '../src/api/coins'
import { ACCOUNT_LIVE } from '../src/content/info/live/account'
import { serverProgress } from '../src/store/sunucu/ilerleme'
import { useServerTerminal } from '../src/store/sunucu/terminal'
import { useOnboarding } from '../src/screens/onboarding/onboarding'
import { useGame } from '../src/store/store'
import { PRESENTER_FEE_BPS } from '../src/screens/onboarding/jump'
import { serverNote, serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const NOTE = PRESENT ? serverNote(SERVER, REF) : ''
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const SK_FEE_BPS = (markets as Record<string, unknown>).SK_FEE_BPS as number | undefined

// ── F ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('F · one fee rule: 0.1 % per fill (KARAR 3)', () => {
  it('F1 the web holds one constant, 10 bps', () => {
    expect(SK_FEE_BPS, 'sk-core config/markets.ts exports no SK_FEE_BPS').toBe(10)
  })

  it('F2 every row of the local market table opens and closes at that constant', () => {
    for (const m of markets.MARKETS) {
      expect(m.openFeeBps, `${m.id} open`).toBe(SK_FEE_BPS)
      expect(m.closeFeeBps, `${m.id} close`).toBe(SK_FEE_BPS)
    }
  })

  it('F3 no fee number written in the table, and the presenter strike reads the same constant', () => {
    const src = read('packages/sk-core/src/config/markets.ts')
    expect(src.match(/(open|close)FeeBps:\s*\d/g) ?? []).toEqual([])
    expect(PRESENTER_FEE_BPS).toBe(SK_FEE_BPS)
    expect(read('src/screens/onboarding/jump.ts')).not.toMatch(/PRESENTER_FEE_BPS\s*=\s*\d/)
    expect(read('src/screens/onboarding/jump.ts')).not.toMatch(/6 bps/)
  })

  describe.skipIf(!PRESENT)('F4 the Server source says the same', () => {
    it('Server SK_UCRET_BPS = SK_FEE_BPS, and each Server row reads SK_UCRET_BPS on both sides', () => {
      const cfg = show('src/features/sk-cekirdek/sk.config.ts')
      const v = cfg.match(/export const SK_UCRET_BPS = (\d+)/)
      expect(v, NOTE || 'sk.config.ts has no SK_UCRET_BPS').not.toBeNull()
      expect(Number(v![1]), NOTE).toBe(SK_FEE_BPS)
      for (const m of markets.MARKETS) {
        const row = cfg.match(new RegExp(`\\{ id: '${m.id}'[^}]*\\}`))?.[0] ?? ''
        expect(row, `${NOTE} Server row ${m.id}`).toMatch(/openFeeBps: SK_UCRET_BPS, closeFeeBps: SK_UCRET_BPS/)
      }
    })
    it('the coin desk: web DESK_FEE_BPS = Server KASA_UCRET_BPS', () => {
      const kasa = show('src/features/marketplace/coin-kasa.ts').match(/export const KASA_UCRET_BPS = (\d+)/)
      expect(kasa, NOTE).not.toBeNull()
      expect(DESK_FEE_BPS, NOTE).toBe(BigInt(kasa![1]!))
    })
  })
})

// ── G ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

const L = { en: { paid: 'already paid', offer: `+${DEMO.firstStrike.rewardGold.win} win · +${DEMO.firstStrike.rewardGold.loss} otherwise` } }
const goldRow = () => {
  const rows = ACCOUNT_LIVE['strike.offer']!({ game: useGame.getState(), now: Date.UTC(2026, 9, 9, 12), quote: () => undefined, server: serverProgress() })
  return rows.find(([label]) => label === 'Strike gold')?.[1]
}
const RESULT = {
  strikeId: 's1', status: 'SETTLED', side: 'long', openedAt: '2026-10-09T12:00:00.000Z', closedAt: '2026-10-09T12:00:15.000Z', reason: 'strike-timer',
  entryPrice: 62000, exitPrice: 62100, pnlNet: 1, pnlPct: 0.1, won: true, gold: 50, gross: 8, costs: { open: 5, impact: 0.5, slippage: 0.49, borrow: 0.01, close: 1, total: 7 },
  movePct: 0.16, breakEvenMovePct: 0.14, field: null,
}
const trade = (source: 'terminal' | 'first-strike') => ({ id: `t-${source}`, source })
const signIn = () => setSession({ uid: 'u161', token: async () => 'token' })

describe('G · ⓘ strike.offer: the gold row reads the server, not a local flag', () => {
  beforeEach(() => {
    setLang('en')
    setSession(null)
    useOnboarding.getState().reset()
    useServerTerminal.setState({ trades: undefined })
    useGame.setState({ firstStrikeRewarded: false })
  })
  afterEach(() => setSession(null))

  it('G1 no session: no account yet, so nothing struck — the rule stands', () => {
    expect(goldRow()).toBe(L.en.offer)
  })
  it('G2 the server answered a settled strike: paid', () => {
    signIn()
    useOnboarding.setState({ outcome: RESULT as never })
    expect(goldRow()).toBe(L.en.paid)
    useOnboarding.setState({ outcome: { ...RESULT, won: false, gold: 0 } as never }) // a later strike: the first one paid
    expect(goldRow()).toBe(L.en.paid)
  })
  it('G3 a VOID strike pays nothing and proves nothing', () => {
    signIn()
    useOnboarding.setState({ outcome: { ...RESULT, status: 'VOID', exitPrice: null, pnlNet: null, pnlPct: null, won: null, gold: 0, gross: null, costs: null } as never })
    expect(goldRow()).toBe('—')
  })
  it('G4 the account record: a first-strike row = paid; a whole record without one = the rule stands', () => {
    signIn()
    useServerTerminal.setState({ trades: { data: { items: [trade('terminal'), trade('first-strike')], next: null, monthCostsUsd: 0 } } as never })
    expect(goldRow()).toBe(L.en.paid)
    useServerTerminal.setState({ trades: { data: { items: [trade('terminal')], next: null, monthCostsUsd: 0 } } as never })
    expect(goldRow()).toBe(L.en.offer)
    useServerTerminal.setState({ trades: { data: { items: [trade('terminal')], next: 'c2', monthCostsUsd: 0 } } as never })
    expect(goldRow(), 'more pages unread: not known').toBe('—')
  })
  it('G5 a session the web knows nothing about says "—", never a guess', () => {
    signIn()
    expect(goldRow()).toBe('—')
  })
  it('G6 the local flag is not read: set or not, the row is the server’s', () => {
    useGame.setState({ firstStrikeRewarded: true })
    expect(goldRow()).toBe(L.en.offer)
    expect(read('src/content/info/live/account.ts')).not.toMatch(/firstStrikeRewarded/)
  })
})

// ── R ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('R · the wallet beat says "reforge" (KARAR 57 f)', () => {
  const en = json<Record<string, string>>('src/i18n/en/wallet.json')['identity.ai']!
  const tr = json<Record<string, string>>('src/i18n/tr/wallet.json')['identity.ai']!
  it('R1 EN "Reforge your own", TR "reforge et"; the bare verb is gone', () => {
    expect(en).toMatch(/\bReforge your own\b/)
    expect(en).not.toMatch(/\bForge your own\b/)
    expect(tr).toMatch(/kendininkini reforge et/)
    expect(tr).not.toMatch(/(^|\s)forge et/)
  })
  it('R2 the new TR line is listed unapproved (KARAR 81)', () => {
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').wallet).toContain('identity.ai')
  })
})

// ── B ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The web's own catalogs: every namespace but the Server's verbatim ⓘ mirror and the role dictionary itself.
const OWN = NAMESPACES.filter((ns) => ns !== 'info' && ns !== 'brands')
const raw = (lang: 'en' | 'tr', ns: string): Record<string, string> => {
  try {
    return json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
  } catch {
    return {}
  }
}
const strip = (text: string, allow: readonly string[] = []) => allow.reduce((s, p) => s.split(p).join(' '), text)

describe('B · no third-party brand in the web’s own catalogs, as written (KARAR 22)', () => {
  it('B1 EN and TR source strings: 0 brand names outside the KARAR 22 (c) kept phrases', () => {
    const found: string[] = []
    for (const lang of ['en', 'tr'] as const)
      for (const ns of OWN)
        for (const [key, value] of Object.entries(raw(lang, ns))) {
          const text = strip(value, KEEP[lang][`${ns}:${key}`]?.allow)
          for (const p of [BRAND_PATTERN, BRAND_PATTERN_SHOUT]) if (p.test(text)) found.push(`${lang} ${ns}:${key}`)
        }
    expect(found).toEqual([])
  })
  it('B2 the wording table has nothing left to do on them: as written = as drawn', () => {
    const changed: string[] = []
    for (const lang of ['en', 'tr'] as const) {
      const roles = raw(lang, 'brands')
      for (const ns of OWN)
        for (const [key, value] of Object.entries(raw(lang, ns))) if (surfaceText(value, lang, roles, KEEP[lang][`${ns}:${key}`]?.allow) !== value) changed.push(`${lang} ${ns}:${key}`)
    }
    expect(changed).toEqual([])
  })
  it('B3 the named lines carry their role names (M0 Blok 159 words)', () => {
    const acc = raw('en', 'account')
    for (const k of ['walletKind.phantom', 'walletKind.jupiter', 'walletKind.metamask']) expect(acc[k], k).toBe('Browser extension wallet')
    expect(acc['walletKind.jupiterMobile']).toBe('Mobile wallet')
    const w = raw('en', 'wallet')
    expect(w['confirm.passkey.note']).toMatch(/held by the wallet-connection provider’s infrastructure\.$/)
    expect(w['confirm.social.body']).toMatch(/held by the wallet-connection provider’s infrastructure\.$/)
    expect(w['qr.scan']).toBe('Scan with a mobile wallet')
    expect(raw('en', 'launch')['page.intro']).toMatch(/^Bonding-curve launch rules, with virtual dollars\./)
  })
  it('B4 TR says the same role for the three extension kinds; the lines leave "pending" and are listed unapproved', () => {
    const tr = raw('tr', 'account')
    for (const k of ['walletKind.phantom', 'walletKind.jupiter', 'walletKind.metamask']) expect(tr[k], k).toBe('Tarayıcı eklentisi cüzdanı')
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json').account ?? []
    const unapproved = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').account ?? []
    for (const k of ['walletKind.phantom', 'walletKind.jupiter', 'walletKind.metamask']) {
      expect(pending, k).not.toContain(k)
      expect(unapproved, k).toContain(k)
    }
  })
})
