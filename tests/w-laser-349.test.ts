// Web Blok 349 (KARAR 112 D-3; LASER-PARITE-MIMARI-NOTU-2026-10-15.md §5, §6): "LFA Laser" is one product with two
// layers; its Server layer, the passive harvest, is drawn on every client by the same card. The web had none of it
// (measured at 2b7ffe7 and 2c823c7: no `/v3/tycoon` call, no LFA Laser surface; the web "LASER" is the SK LFK reflex
// run, a third product). The card lives on the wallet page: the harvest is paid into that page's virtual $ balance
// (Server sk-cuzdan `usdCents` = MemoryCore.p1xBalance), the page already holds a session, and the web /lfk page's
// laser targets would put the same word on two things (KARAR 113 D9/D10).
//   K  the contract, read from the Server source (origin/sk 02904ccb): the two routes, the preview's eight fields, the
//      claim's answer, the 403 gate.
//   P  the parsers: every preview field is required; a missing field, a wrong type or a P1X string that is not digits
//      makes the whole answer unreadable (malformed → OFFLINE), never a zero filled in (iOS TycoonOnizleme, RN 340).
//   V  the card's states, without React (iOS LaserHasatGorunumu, RN LaserYieldCard): asking · OFFLINE · ready · none ·
//      capped (hours = the Server's maxHours) · canClaim:false → the reward wall (KARAR 53 d/e, 36) · claimed:false.
//   F  the flow (fetch stubbed, a fake session): the preview read with the token; CLAIM posts once, a paid claim reads
//      the wallet again and the preview again; 403 ACCOUNT_LINK_REQUIRED → the link path; no answer → OFFLINE line.
//   R  the card as drawn, EN and TR: numbers only from the DTO, OFFLINE draws no number, the wall draws no CLAIM.
//   C  the words: iOS `lfa.laser.*` byte for byte (5b2a25ca), EN and TR; the TR lines were listed unapproved and
//      TR read 55 approved them (KARAR 81); no curly ’ (KARAR 91); the reward wall is KARAR 36's one text (terminal:hata.hesapBagla).
//   N  no rate, cap or threshold literal in the card's source (KARAR 112: the client prints no Server constant).
//   S  the surface: the wallet page draws the card; the /lfk page does not.
//   D  D-2 (orkestra KARAR; plan §0.3 Canlı dil "LIVE DATA · VIRTUAL $", KARAR 52 g approved TR «SANAL $»): the wallet
//      balance label above the card says the role term — EN "VIRTUAL $", TR «SANAL $» (iOS currency.p1x.name /
//      sk.rozet.sanal, RN sk.rozet.sanal / caravan.tab.usd say the same); no catalog label says "VIRTUAL DOLLARS" or
//      «SANAL DOLAR» any more (prose "virtual dollars" / «sanal dolar» is a sentence, not the label, and stays).
//   O  TR read 57 (DENETIM-TR-ONAY-57-2026-10-16.md §A.4 #14–#20, KARAR 81 c) approved the seven TR rows D-2, D-2 EK
//      and KARAR 114 (a) listed: the record karne/web/tr-onay-57/okuma.json, the ledger empty, the named exception
//      (BLOK_349_D2_ROWS with its KARAR 114 lfk rows) gone.
//   B  TR read 57 §B-2 (KARAR 114 a + 57, one role one word): the three web lines left out of §L L4 that still named the
//      run "reflex" / «refleks» — lfk:items.empty, livePlay:drops.nextReflexRoll, livePlay:grade.reflex — say LASER,
//      §B bytes, EN and TR; outside the Server's ⓘ mirror (info.json, D-1) no catalog value says reflex/refleks but the
//      named description (agent glossary "for your reflexes" / «reflekslerin için»); the three TR rows listed unapproved.
//   Z  TR read 58 §B-3 (orkestra KARAR; KARAR 57 + 58 b): the drop roll is «atış»; «zar» is the forge's dice (an object).
//      The reflex HUD lines lfk:reflex.nextRoll / rollsDone (beside ⓘ lfa.drops) = iOS laser.hud.nextDrop(.done) §B-3
//      bytes; outside the ⓘ mirror (info.json, D-1) no TR value in the drop-roll role says «zar»: «zar» only in the named
//      forge / pack dice lines (self-closing); the two TR rows were listed and TR read 59 approved them.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ledgerButX151 } from './helpers/tr-onay'
import { API_BASE } from '../src/api/config'
import { setSession } from '../src/api/session'
import { setLang } from '../src/i18n'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SERVER_HERE = serverPresent(SERVER)
const SK = '02904ccb' // Server origin/sk
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS-kesme-317'))
const IOS_HERE = existsSync(join(IOS, '.git'))
const IOS_REF = '5b2a25ca' // iOS sk-ios-kesme-317 (Blok 348 preview + OFFLINE, onay 51 §D «Laser Verimi», onay 53 §L blurb)
const show = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

// ── fixtures: the Server's own shapes (tycoon.service.ts previewPassiveHarvest / claimPassiveHarvest) ──────────────
const PREVIEW = {
  pendingAmount: '4500000',
  offlineHours: 3,
  capped: false,
  baselineAt: '2026-10-15T08:00:00.000Z',
  calculatedAt: '2026-10-15T11:00:00.000Z',
  canClaim: true,
  ratePerHour: '1500000',
  maxHours: 12,
}
const CLAIM = { claimed: true, amount: '4500000', offlineHours: 3, ratePerHour: '1500000', maxHours: 12 }
const WALLET = {
  connected: true,
  account: { guest: false, linked: true },
  keyboard: { equipped: null },
  provider: 'GOOGLE',
  balances: { usdCents: 1000000, gold: 300, h2oCenti: 0, keyUnits: 0 },
  activity: [],
}

const PREVIEW_PATH = '/v3/tycoon/overload/preview'
const CLAIM_PATH = '/v3/tycoon/overload'

// ── K ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe.skipIf(!SERVER_HERE || show(SERVER, SK, 'package.json') == null)(`K · the contract, from the Server source (${SK})`, () => {
  it('K1 the two routes, mounted under /v3/tycoon, both answer { data }', () => {
    expect(show(SERVER, SK, 'src/app.ts')).toContain("app.use('/v3/tycoon', v3TycoonRouter);")
    const route = show(SERVER, SK, 'src/features/v3-tycoon/tycoon.route.ts')!
    expect(route).toContain("router.post('/overload', claimPassiveHarvestHandler);")
    expect(route).toContain("router.get('/overload/preview', previewPassiveHarvestHandler);")
    expect(show(SERVER, SK, 'src/features/v3-tycoon/tycoon.controller.ts')!.match(/res\.json\(\{ data: result \}\)/g)).toHaveLength(2)
  })
  it('K2 the preview carries the eight fields; the claim carries claimed · amount · offlineHours + the rate meta', () => {
    const service = show(SERVER, SK, 'src/features/v3-tycoon/tycoon.service.ts')!
    for (const f of ['pendingAmount: amount.toString()', 'offlineHours:', 'capped,', 'baselineAt: baseline.toISOString()', 'calculatedAt: now.toISOString()', 'canClaim: await pasifHasatUygunMu(userId)', '...RATE_META']) expect(service).toContain(f)
    expect(service).toMatch(/return \{ claimed: false, amount: '0', offlineHours: 0, \.\.\.RATE_META \};/)
    expect(service).toMatch(/claimed: true,\s*\n\s*amount: amount\.toString\(\),/)
  })
  it('K3 the gate refuses with 403 ACCOUNT_LINK_REQUIRED (KARAR 54 a)', () => {
    const service = show(SERVER, SK, 'src/features/v3-tycoon/tycoon.service.ts')!
    expect(service).toContain('pasifHasatUygunMu')
    expect(service).toMatch(/403[\s\S]{0,120}ACCOUNT_LINK_REQUIRED|ACCOUNT_LINK_REQUIRED[\s\S]{0,120}403/)
  })
})

// ── P ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('P · the parsers: unreadable is not empty', () => {
  it('P1 a whole preview reads; each missing or wrong field makes it unreadable', async () => {
    const { parseTycoonPreview } = await import('../src/api/tycoon')
    expect(parseTycoonPreview({ data: PREVIEW })).toEqual(PREVIEW)
    expect(parseTycoonPreview(PREVIEW)).toBeNull() // bare body: the CH routes answer { data }
    for (const k of Object.keys(PREVIEW)) {
      const { [k]: _gone, ...rest } = PREVIEW as Record<string, unknown>
      expect(parseTycoonPreview({ data: rest }), `missing ${k}`).toBeNull()
    }
    expect(parseTycoonPreview({ data: { ...PREVIEW, pendingAmount: 4500000 } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, pendingAmount: '45.5' } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, pendingAmount: '' } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, ratePerHour: 'abc' } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, offlineHours: '3' } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, maxHours: Number.POSITIVE_INFINITY } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, capped: 'no' } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, canClaim: 1 } })).toBeNull()
    expect(parseTycoonPreview({ data: { ...PREVIEW, baselineAt: null } })).toBeNull()
  })
  it('P2 the claim answer: claimed · amount · offlineHours required; the rate meta optional but typed', async () => {
    const { parseTycoonClaim } = await import('../src/api/tycoon')
    expect(parseTycoonClaim({ data: CLAIM })).toEqual(CLAIM)
    expect(parseTycoonClaim({ data: { claimed: false, amount: '0', offlineHours: 0 } })).toEqual({ claimed: false, amount: '0', offlineHours: 0 })
    expect(parseTycoonClaim({ data: { ...CLAIM, claimed: 'yes' } })).toBeNull()
    expect(parseTycoonClaim({ data: { ...CLAIM, amount: 4500000 } })).toBeNull()
    expect(parseTycoonClaim({ data: { ...CLAIM, offlineHours: undefined } })).toBeNull()
    expect(parseTycoonClaim({ data: { ...CLAIM, ratePerHour: 15000 } })).toBeNull()
    expect(parseTycoonClaim({ data: { ...CLAIM, maxHours: '12' } })).toBeNull()
  })
})

// ── V ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('V · the card states (iOS LaserHasatGorunumu, RN LaserYieldCard)', () => {
  it('V1 asking: no number, CLAIM closed', async () => {
    const { laserYieldView } = await import('../src/store/sunucu/tycoon')
    expect(laserYieldView(undefined, null)).toEqual({ asking: true, offline: false, pendingP1x: null, rateP1x: null, maxHours: null, status: null, button: 'closed' })
  })
  it('V2 any failure is OFFLINE: no number, no status, CLAIM closed', async () => {
    const { laserYieldView } = await import('../src/store/sunucu/tycoon')
    for (const reason of ['offline', 'malformed', 'closed', 'refused', 'signed-out'] as const) {
      expect(laserYieldView({ data: null, failure: { reason } }, null), reason).toEqual({ asking: false, offline: true, pendingP1x: null, rateP1x: null, maxHours: null, status: null, button: 'closed' })
    }
  })
  it('V3 ready · none · capped · the wall · claimed:false', async () => {
    const { laserYieldView } = await import('../src/store/sunucu/tycoon')
    const ok = (p: Partial<typeof PREVIEW>) => ({ data: { ...PREVIEW, ...p }, failure: null })
    expect(laserYieldView(ok({}), null)).toEqual({ asking: false, offline: false, pendingP1x: '4500000', rateP1x: '1500000', maxHours: 12, status: { kind: 'ready' }, button: 'open' })
    expect(laserYieldView(ok({ pendingAmount: '0' }), null)).toMatchObject({ status: { kind: 'none' }, button: 'closed', pendingP1x: '0' })
    expect(laserYieldView(ok({ pendingAmount: '000' }), null)).toMatchObject({ status: { kind: 'none' }, button: 'closed' })
    expect(laserYieldView(ok({ capped: true, maxHours: 7 }), null)).toMatchObject({ status: { kind: 'capped', hours: 7 }, button: 'open', maxHours: 7 })
    expect(laserYieldView(ok({ canClaim: false }), null)).toMatchObject({ status: { kind: 'ready' }, button: 'wall', pendingP1x: '4500000' })
    expect(laserYieldView(ok({ canClaim: false, pendingAmount: '0' }), null)).toMatchObject({ button: 'wall' })
    expect(laserYieldView(ok({}), { claimed: false, amount: '0', offlineHours: 0 })).toMatchObject({ status: { kind: 'none' }, button: 'open' })
    expect(laserYieldView(ok({ capped: true }), { claimed: false, amount: '0', offlineHours: 0 })).toMatchObject({ status: { kind: 'none' } })
  })
})

// ── F ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Reply = { status: number; body?: unknown } | 'network'
type Call = { method: string; path: string; auth: string | null }
function serve(routes: Record<string, Reply | Reply[]>): Call[] {
  const calls: Call[] = []
  const turns = new Map<string, number>()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const full = new URL(url, 'http://web.test').pathname
      const path = full.startsWith(API_BASE) ? full.slice(API_BASE.length) : full
      const headers = (init?.headers ?? {}) as Record<string, string>
      calls.push({ method, path, auth: headers.Authorization ?? null })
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
const signIn = () => setSession({ uid: 'u1', token: async () => 'token' })
const ok = (data: unknown) => ({ status: 200, body: { data } })
const refusal = (status: number, code: string) => ({ status, body: { status: 'error', message: code, code } })

afterEach(async () => {
  setSession(null)
  vi.unstubAllGlobals()
  setLang('en')
})

describe('F · the flow', () => {
  it('F0 no session: nothing is asked, the claim is not posted', async () => {
    const calls = serve({})
    const { refreshLaserPreview, claimLaserYield, useLaser } = await import('../src/store/sunucu/tycoon')
    await refreshLaserPreview()
    expect(useLaser.getState().preview).toBeUndefined()
    expect(await claimLaserYield()).toEqual({ kind: 'failed', reason: 'signed-out' })
    expect(calls).toEqual([])
  })
  it('F1 the preview is read with the token; a failure is held as OFFLINE (no number)', async () => {
    const calls = serve({ [`GET ${PREVIEW_PATH}`]: [ok(PREVIEW), { status: 500 }] })
    signIn()
    const { refreshLaserPreview, useLaser, laserYieldView } = await import('../src/store/sunucu/tycoon')
    await refreshLaserPreview()
    expect(calls).toEqual([{ method: 'GET', path: PREVIEW_PATH, auth: 'Bearer token' }])
    expect(useLaser.getState().preview).toEqual({ data: PREVIEW, failure: null })
    await refreshLaserPreview()
    expect(laserYieldView(useLaser.getState().preview, null).offline).toBe(true)
  })
  it('F2 CLAIM posts once with the token; a paid claim reads the wallet and the preview again', async () => {
    const calls = serve({
      [`POST ${CLAIM_PATH}`]: ok(CLAIM),
      [`GET ${PREVIEW_PATH}`]: ok({ ...PREVIEW, pendingAmount: '0', offlineHours: 0 }),
      'GET /sk/wallet': { status: 200, body: WALLET },
    })
    signIn()
    const { claimLaserYield, useLaser } = await import('../src/store/sunucu/tycoon')
    const r = await claimLaserYield()
    expect(r).toEqual({ kind: 'claimed', claim: CLAIM })
    expect(calls.filter((c) => c.method === 'POST')).toEqual([{ method: 'POST', path: CLAIM_PATH, auth: 'Bearer token' }])
    expect(calls.map((c) => `${c.method} ${c.path}`).sort()).toEqual([`GET ${PREVIEW_PATH}`, 'GET /sk/wallet', `POST ${CLAIM_PATH}`].sort())
    expect(useLaser.getState().last).toEqual(CLAIM)
    expect(useLaser.getState().preview?.data?.pendingAmount).toBe('0')
    const { useEconomy } = await import('../src/store/sunucu/ekonomi')
    expect(useEconomy.getState().wallet?.data?.balances.usdCents).toBe(1000000)
  })
  it('F3 claimed:false pays nothing: no wallet read, the preview is read again', async () => {
    const calls = serve({ [`POST ${CLAIM_PATH}`]: ok({ claimed: false, amount: '0', offlineHours: 0 }), [`GET ${PREVIEW_PATH}`]: ok(PREVIEW) })
    signIn()
    const { claimLaserYield } = await import('../src/store/sunucu/tycoon')
    expect(await claimLaserYield()).toEqual({ kind: 'empty', claim: { claimed: false, amount: '0', offlineHours: 0 } })
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([`POST ${CLAIM_PATH}`, `GET ${PREVIEW_PATH}`])
  })
  it('F4 403 ACCOUNT_LINK_REQUIRED → the link path (KARAR 53/36); another refusal → its code; no answer → offline', async () => {
    serve({ [`POST ${CLAIM_PATH}`]: [refusal(403, 'ACCOUNT_LINK_REQUIRED'), refusal(403, 'SOMETHING_ELSE'), 'network', { status: 500 }], [`GET ${PREVIEW_PATH}`]: ok(PREVIEW) })
    signIn()
    const { claimLaserYield } = await import('../src/store/sunucu/tycoon')
    expect(await claimLaserYield()).toEqual({ kind: 'link' })
    expect(await claimLaserYield()).toEqual({ kind: 'failed', reason: 'refused', code: 'SOMETHING_ELSE' })
    expect(await claimLaserYield()).toEqual({ kind: 'failed', reason: 'offline' })
    expect(await claimLaserYield()).toEqual({ kind: 'failed', reason: 'offline' })
  })
  it('F5 a second CLAIM while one is on its way is not posted', async () => {
    const calls = serve({ [`POST ${CLAIM_PATH}`]: ok(CLAIM), [`GET ${PREVIEW_PATH}`]: ok(PREVIEW), 'GET /sk/wallet': { status: 200, body: WALLET } })
    signIn()
    const { claimLaserYield } = await import('../src/store/sunucu/tycoon')
    const [a, b] = await Promise.all([claimLaserYield(), claimLaserYield()])
    expect([a.kind, b.kind].sort()).toEqual(['busy', 'claimed'])
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })
  it('F6 another session forgets the last player preview and claim', async () => {
    serve({ [`GET ${PREVIEW_PATH}`]: ok(PREVIEW) })
    signIn()
    const { refreshLaserPreview, useLaser } = await import('../src/store/sunucu/tycoon')
    await refreshLaserPreview()
    useLaser.setState({ last: CLAIM })
    setSession({ uid: 'u2', token: async () => 'token2' })
    expect(useLaser.getState().preview).toBeUndefined()
    expect(useLaser.getState().last).toBeNull()
  })
})

// ── R ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

const unescape = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

describe('R · the card as drawn', () => {
  async function draw(preview: unknown, last: unknown = null, lang: 'en' | 'tr' = 'en') {
    setLang(lang)
    // The view drawn from a given answer (a server render reads a store's initial state, not one set here).
    const { LaserYieldCardView } = await import('../src/components/wallet/LaserYieldCard')
    const html = renderToStaticMarkup(createElement(LaserYieldCardView, { preview: preview as never, last: last as never, busy: false }))
    return { html, text: unescape(html) }
  }
  it('R1 EN ready: the Server numbers, rate + cap, the status, CLAIM open', async () => {
    const { html, text } = await draw({ data: PREVIEW, failure: null })
    expect(text).toContain('Laser Yield')
    expect(text).toContain('$45,000.00')
    expect(text).toContain('$15,000.00 / HOUR · 12h')
    expect(text).toContain('Tap to harvest what the laser built while you were away.')
    expect(text).toContain('CLAIM LASER YIELD')
    expect(html).toMatch(/<button[^>]*data-laser-claim="open"/)
    expect(text).not.toContain('OFFLINE')
  })
  it('R2 TR ready: the same numbers in the TR form', async () => {
    const { text } = await draw({ data: PREVIEW, failure: null }, null, 'tr')
    expect(text).toContain('Laser Verimi')
    expect(text).toContain('$45.000,00')
    expect(text).toContain('SAATTE $15.000,00 · 12 sa')
    expect(text).toContain('Sen yokken lazerin biriktirdiğini toplamak için dokun.')
    expect(text).toContain('LASER VERİMİNİ TOPLA')
  })
  it('R3 OFFLINE: the badge, no number, no status, CLAIM drawn closed', async () => {
    for (const lang of ['en', 'tr'] as const) {
      const { html, text } = await draw({ data: null, failure: { reason: 'offline' } }, null, lang)
      expect(text).toContain(lang === 'en' ? 'OFFLINE' : 'ÇEVRİMDIŞI')
      expect(text).not.toMatch(/\$\d/)
      expect(text).not.toMatch(/HOUR|SAATTE/)
      expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-laser-claim="closed"|<button[^>]*data-laser-claim="closed"[^>]*disabled=""/)
    }
  })
  it('R4 asking: a dash, no number, CLAIM closed', async () => {
    const { html, text } = await draw(undefined)
    expect(text).toContain('—')
    expect(text).not.toMatch(/\$\d/)
    expect(html).toContain('data-laser-claim="closed"')
  })
  it('R5 none and capped: their lines; capped says the Server hours (plural)', async () => {
    expect((await draw({ data: { ...PREVIEW, pendingAmount: '0' }, failure: null })).text).toContain('Nothing waiting. The laser fills while you are gone.')
    expect((await draw({ data: { ...PREVIEW, capped: true, pendingAmount: '18000000' }, failure: null })).text).toContain('What the laser built while you were gone. It stops filling at 12 hours.')
    expect((await draw({ data: { ...PREVIEW, capped: true, maxHours: 1 }, failure: null })).text).toContain('It stops filling at 1 hour.')
    expect((await draw({ data: { ...PREVIEW, capped: true }, failure: null }, null, 'tr')).text).toContain('Sen yokken lazerin ürettiği. 12 saatte dolmayı bırakır.')
    expect((await draw({ data: { ...PREVIEW, pendingAmount: '0' }, failure: null }, null, 'tr')).text).toContain('Bekleyen bir şey yok. Lazer sen yokken dolar.')
  })
  it('R6 canClaim:false: the amount stays, the wall replaces CLAIM (KARAR 36 one text)', async () => {
    const { html, text } = await draw({ data: { ...PREVIEW, canClaim: false }, failure: null })
    expect(text).toContain('$45,000.00')
    expect(text).toContain('You can keep playing. Connect your account with Apple or Google to collect.')
    expect(html).not.toContain('data-laser-claim')
    expect(text).not.toContain('CLAIM LASER YIELD')
    expect(html).toContain('data-laser-wall')
  })
  it('R7 after a paid claim: OFFLINE HOURS + $ EARNED, the Server amount, EN and TR', async () => {
    const en = (await draw({ data: { ...PREVIEW, pendingAmount: '0' }, failure: null }, CLAIM)).text
    expect(en).toContain('OFFLINE HOURS')
    expect(en).toContain('3.0h')
    expect(en).toContain('$ EARNED')
    expect(en).toContain('+$45,000.00')
    const tr = (await draw({ data: { ...PREVIEW, pendingAmount: '0' }, failure: null }, CLAIM, 'tr')).text
    expect(tr).toContain('ÇEVRİMDIŞI SAATLER')
    expect(tr).toContain('3,0 sa')
    expect(tr).toContain('$ KAZANILDI')
    expect(tr).toContain('+$45.000,00')
  })
})

// ── C ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The card's words, by key (account namespace), = iOS `lfa.laser.*` (en/tr.lproj Localizable.strings + .stringsdict)
// with `%@` → `{{rate}}` and the plural `%#@hours@` → i18next `{{count}}`; the hour unit = iOS SureBirimi.saat.
const EN: Record<string, string> = {
  'lfa.laser.yieldTitle': 'Laser Yield',
  'lfa.laser.claim': 'CLAIM LASER YIELD',
  'lfa.laser.rate': '{{rate}} / HOUR',
  'lfa.laser.status.ready': 'Tap to harvest what the laser built while you were away.',
  'lfa.laser.status.none': 'Nothing waiting. The laser fills while you are gone.',
  'lfa.laser.status.capped_one': 'What the laser built while you were gone. It stops filling at {{count}} hour.',
  'lfa.laser.status.capped_other': 'What the laser built while you were gone. It stops filling at {{count}} hours.',
  'lfa.laser.offlineHours': 'OFFLINE HOURS',
  'lfa.laser.p1xEarned': '$ EARNED',
  'lfa.laser.hours': '{{n}}h',
}
const TR: Record<string, string> = {
  'lfa.laser.yieldTitle': 'Laser Verimi',
  'lfa.laser.claim': 'LASER VERİMİNİ TOPLA',
  'lfa.laser.rate': 'SAATTE {{rate}}',
  'lfa.laser.status.ready': 'Sen yokken lazerin biriktirdiğini toplamak için dokun.',
  'lfa.laser.status.none': 'Bekleyen bir şey yok. Lazer sen yokken dolar.',
  'lfa.laser.status.capped_one': 'Sen yokken lazerin ürettiği. {{count}} saatte dolmayı bırakır.',
  'lfa.laser.status.capped_other': 'Sen yokken lazerin ürettiği. {{count}} saatte dolmayı bırakır.',
  'lfa.laser.offlineHours': 'ÇEVRİMDIŞI SAATLER',
  'lfa.laser.p1xEarned': '$ KAZANILDI',
  'lfa.laser.hours': '{{n}} sa',
}

describe('C · the words', () => {
  it('C1 EN and TR, byte for byte, in the account catalog', () => {
    for (const [k, v] of Object.entries(EN)) expect(cat('en', 'account')[k], `en ${k}`).toBe(v)
    for (const [k, v] of Object.entries(TR)) expect(cat('tr', 'account')[k], `tr ${k}`).toBe(v)
  })
  it('C2 no curly ’ in any of them (KARAR 91)', () => {
    for (const v of [...Object.values(EN), ...Object.values(TR)]) expect(v).not.toContain('’')
    for (const lang of ['en', 'tr'] as const) for (const [k, v] of Object.entries(cat(lang, 'account'))) if (k.startsWith('lfa.laser.')) expect(v, k).not.toContain('’')
  })
  it('C3 TR read 55 approved the ten rows (KARAR 81 c); they left the ledger, the named exception is gone', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-55/okuma.json')
    expect(r.anlik).toBe('fa63b15')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-55-WEB-2026-10-15\.md/)
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(TR).map((k) => `account:${k}`).sort())
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    for (const k of Object.keys(TR)) expect(ledger.account ?? [], k).not.toContain(k)
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/export const BLOK_349_ROWS/)
  })
  it('C4 none is pending (each key has EN and TR)', () => {
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const k of Object.keys(TR)) expect(pending.account ?? [], k).not.toContain(k)
  })
  it('C5 the wall is KARAR 36 one text (the Server terminal catalog), not a new line', () => {
    expect(read('src/components/wallet/LaserYieldCard.tsx')).toContain("t('terminal:hata.hesapBagla')")
    expect(cat('en', 'terminal')['hata.hesapBagla']).toBe('You can keep playing. Connect your account with Apple or Google to collect.')
    expect(cat('tr', 'terminal')['hata.hesapBagla']).toBe('Oynamaya devam edebilirsin. Toplamak için hesabını Apple ya da Google ile bağla.')
  })
  const ios = (lang: 'en' | 'tr', file: string) => show(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/${file}`)
  it.skipIf(!IOS_HERE || ios('en', 'Localizable.strings') == null)(`C6 = iOS lfa.laser.* at ${IOS_REF}, EN and TR`, () => {
    for (const [lang, want] of [['en', EN], ['tr', TR]] as const) {
      const strings = ios(lang, 'Localizable.strings')!
      const line = (k: string) => new RegExp(`^"${k.replace(/\./g, '\\.')}" = "(.*)";$`, 'm').exec(strings)?.[1]
      expect(line('lfa.laser.yieldTitle'), lang).toBe(want['lfa.laser.yieldTitle'])
      expect(line('lfa.laser.claim'), lang).toBe(want['lfa.laser.claim'])
      expect(line('lfa.laser.rate')!.replace('%@', '{{rate}}'), lang).toBe(want['lfa.laser.rate'])
      expect(line('lfa.laser.status.ready'), lang).toBe(want['lfa.laser.status.ready'])
      expect(line('lfa.laser.status.none'), lang).toBe(want['lfa.laser.status.none'])
      expect(line('lfa.laser.offlineHours'), lang).toBe(want['lfa.laser.offlineHours'])
      expect(line('lfa.laser.p1xEarned'), lang).toBe(want['lfa.laser.p1xEarned'])
      const dict = ios(lang, 'Localizable.stringsdict')!
      const block = dict.slice(dict.indexOf('<key>lfa.laser.status.capped</key>'))
      const format = /<key>NSStringLocalizedFormatKey<\/key>\s*<string>([^<]*)<\/string>/.exec(block)![1]!
      const one = /<key>one<\/key>\s*<string>([^<]*)<\/string>/.exec(block)![1]!
      const other = /<key>other<\/key>\s*<string>([^<]*)<\/string>/.exec(block)![1]!
      expect(format.replace('%#@hours@', one.replace('%d', '{{count}}')), `${lang} one`).toBe(want['lfa.laser.status.capped_one'])
      expect(format.replace('%#@hours@', other.replace('%d', '{{count}}')), `${lang} other`).toBe(want['lfa.laser.status.capped_other'])
    }
    const unit = show(IOS, IOS_REF, 'CryptoHighway/Extensions&Enums/SureBirimi.swift')!
    expect(unit).toContain('dil == .tr ? "\\(n) sa" : "\\(n)h"')
  })
})

// ── N ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('N · no Server constant in the client (KARAR 112, iOS TycoonService.swift:40–46)', () => {
  const SOURCES = ['src/api/tycoon.ts', 'src/store/sunucu/tycoon.ts', 'src/components/wallet/LaserYieldCard.tsx']
  it('N1 no rate, cap or threshold literal', () => {
    for (const f of SOURCES) {
      const code = read(f)
        .replace(/\/\/.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
      expect(code, f).not.toMatch(/1_?500_?000|15_?000|\b12\b|\b36\b|0\.01|MAX_OFFLINE|P1X_PER_HOUR/)
    }
  })
  it('N2 the card reads only the tycoon store (not the LFK store, not the browser game)', () => {
    const card = read('src/components/wallet/LaserYieldCard.tsx')
    expect(card).toContain("from '../../store/sunucu/tycoon'")
    expect(card).not.toMatch(/store\/sunucu\/m4|store\/store'|useGame\(/)
  })
})

// ── S ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('S · the surface', () => {
  it('S1 the wallet page draws the card once, with the server wallet; the /lfk page does not', () => {
    const wallet = read('src/screens/Wallet.tsx')
    expect(wallet.match(/<LaserYieldCard\b/g)).toHaveLength(1)
    expect(read('src/screens/Lfa.tsx')).not.toMatch(/LaserYield|tycoon/i)
  })
  it('S2 no new route or page', () => {
    expect(read('src/router.tsx')).not.toMatch(/laser|tycoon/i)
  })
})

// ── D ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('D · D-2: the wallet balance label is the role term', () => {
  it('D1 account:game.usd EN "VIRTUAL $", TR «SANAL $»', () => {
    expect(cat('en', 'account')['game.usd']).toBe('VIRTUAL $')
    expect(cat('tr', 'account')['game.usd']).toBe('SANAL $')
  })
  it('D2 TR read 57 approved the D-2 / D-2 EK rows (KARAR 81 c): read ONAY, no longer listed', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const read57 = json<{ satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-57/okuma.json').satirlar
    for (const id of ['account:game.usd', 'account:wallet.eyebrow', 'liveForge:recipe.usd']) {
      const [ns, k] = id.split(':') as [string, string]
      expect(read57.find((x) => x.id === id)?.hukum, id).toBe('ONAY')
      expect(ledger[ns] ?? [], id).not.toContain(k)
    }
  })
  it('D3 no catalog label says "VIRTUAL DOLLARS" or «SANAL DOLAR» (case-sensitive: the label, not prose)', () => {
    const files = (lang: 'en' | 'tr') => readdirSync(join(ROOT, `src/i18n/${lang}`)).filter((n) => n.endsWith('.json'))
    const hits: string[] = []
    for (const lang of ['en', 'tr'] as const)
      for (const f of files(lang)) for (const [k, v] of Object.entries(cat(lang, f.replace(/\.json$/, '')))) if (/VIRTUAL DOLLARS?|SANAL DOLAR/u.test(v)) hits.push(`${lang}/${f} ${k}`)
    expect(hits).toEqual([])
  })
  it('D5 the role term in TR is «SANAL $»: no TR catalog value writes "VIRTUAL" (the EN term stays EN only)', () => {
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((n) => n.endsWith('.json')))
      for (const [k, v] of Object.entries(cat('tr', f.replace(/\.json$/, '')))) if (/virtual/iu.test(v)) hits.push(`${f} ${k}`)
    expect(hits).toEqual([])
    expect(cat('tr', 'account')['wallet.eyebrow']).toBe('CÜZDAN · SANAL $')
    expect(cat('en', 'account')['wallet.eyebrow']).toBe('WALLET · VIRTUAL $')
    expect(cat('tr', 'liveForge')['recipe.usd']).toBe('Sanal $')
    expect(cat('en', 'liveForge')['recipe.usd']).toBe('Virtual $')
  })
  it.skipIf(!IOS_HERE || show(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/Localizable.strings') == null)(`D4 = iOS currency.p1x.name + sk.rozet.sanal at ${IOS_REF}`, () => {
    for (const [lang, want] of [['en', 'VIRTUAL $'], ['tr', 'SANAL $']] as const) {
      const strings = show(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)!
      for (const k of ['currency.p1x.name', 'sk.rozet.sanal']) expect(new RegExp(`^"${k.replace(/\./g, '\\.')}" = "(.*)";$`, 'm').exec(strings)?.[1], `${lang} ${k}`).toBe(want)
    }
  })
})

// ── L · KARAR 114 (a) ───────────────────────────────────────────────────────────────────────────────────────────────

// DENETIM-ROL-SOZU-4-2026-10-16.md §L L4, byte for byte: the SK LFK run on /lfk has one name, "LASER" (EN = TR, no TR
// suffix: «LASER koşusu»); the second name "REFLEX / Reflex / REFLEKS / Refleks" is 0 in this role. CH "LFA Laser" and
// its card (account:lfa.laser.*) keep their name; lower-case "reflex game" / «refleks oyunu» is a description and stays.
const L4: Record<string, { en: string; tr: string }> = {
  'tab.reflex': { en: 'LASER', tr: 'LASER' },
  'runs.reflex': { en: 'LASER · combo {{combo}}', tr: 'LASER · kombo {{combo}}' },
  'focus.reflexOnly': { en: 'LASER only', tr: 'yalnız LASER' },
  'focus.banner.reflexOnly': { en: '{{item}} WORKS IN LASER RUNS', tr: '{{item}} LASER KOŞULARINDA ÇALIŞIR' },
}
// The ⓘ mirror (info.json) is the Server's (KARAR 114 L1, Server 352). Until it mirrored Server 352 it said the old
// name in four places (lfa.reflex.title, lfa.page.how.0, lfa.drops.how.0, lfa.grade.how.0), named here as a temporary
// exception. Web Blok 376 mirrors Server origin/sk 16c91987 (⊇ 352): the four say LASER, so the exception closed and
// the list is empty (w-ayna-376 A2 pins lfa.reflex.title).
const INFO_UNTIL_SERVER_352: readonly string[] = []
const SECOND_NAME = /\bREFLEX\b|^Reflex\b|\bREFLEKS\b|^Refleks\b|Reflex run|Refleks koşu/u

describe('L · KARAR 114 (a): the SK LFK run says LASER, one name', () => {
  it('L1 lfk.json: the four L4 lines, EN and TR, byte for byte', () => {
    for (const [k, v] of Object.entries(L4)) {
      expect(cat('en', 'lfk')[k], `en ${k}`).toBe(v.en)
      expect(cat('tr', 'lfk')[k], `tr ${k}`).toBe(v.tr)
    }
  })
  it('L2 no web catalog names the run REFLEX / Reflex / REFLEKS / Refleks, but the named ⓘ mirror lines', () => {
    const hits: string[] = []
    for (const lang of ['en', 'tr'] as const)
      for (const f of readdirSync(join(ROOT, `src/i18n/${lang}`)).filter((n) => n.endsWith('.json')))
        for (const [k, v] of Object.entries(cat(lang, f.replace(/\.json$/, '')))) if (SECOND_NAME.test(v)) hits.push(`${lang}/${f.replace(/\.json$/, '')}:${k}`)
    const named = INFO_UNTIL_SERVER_352.flatMap((k) => [`en/info:${k}`, `tr/info:${k}`])
    expect(hits.filter((h) => !named.includes(h))).toEqual([])
    // self-closing: each named line still carries the old name (else the exception is stale)
    expect(hits.filter((h) => named.includes(h)).sort()).toEqual([...named].sort())
  })
  it('L3 TR adds no suffix to LASER (KARAR 57 d / 94); TR read 57 approved the four lines, no longer listed', () => {
    for (const v of Object.values(L4)) expect(v.tr).not.toMatch(/LASER['’]/u)
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const read57 = json<{ satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-57/okuma.json').satirlar
    for (const k of Object.keys(L4)) {
      expect(read57.find((x) => x.id === `lfk:${k}`)?.hukum, k).toBe('ONAY')
      expect(ledger.lfk ?? [], k).not.toContain(k)
    }
  })
  it('L4 the CH LFA Laser card keeps its name; lower-case description stays', () => {
    expect(cat('en', 'account')['lfa.laser.yieldTitle']).toBe('Laser Yield')
    expect(cat('en', 'info')['lfa.page.what']).toContain('a reflex game on the keycaps')
    expect(cat('tr', 'info')['lfa.page.what']).toContain('refleks oyunu')
  })
})

// ── O · TR read 57 ──────────────────────────────────────────────────────────────────────────────────────────────────

describe('O · TR read 57 approved the seven rows (KARAR 81 c); the ledger is empty, the named exception is gone', () => {
  it('O1 the record: snapshot 6e6f983, every row of that ledger in its order, all ONAY', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-57/okuma.json')
    expect(r.anlik).toBe('6e6f983')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-57-2026-10-16\.md/)
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(
      ['account:game.usd', 'account:wallet.eyebrow', 'liveForge:recipe.usd', ...Object.keys(L4).map((k) => `lfk:${k}`)].sort(),
    )
  })
  it('O2 the ledger is empty (TR reads 57-60) and no named row set is left in the helper', () => {
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/export const BLOK_349_(D2_|B2_|B3_|D1_)?ROWS/)
  })
})

// ── B · TR read 57 §B-2 ─────────────────────────────────────────────────────────────────────────────────────────────

// DENETIM-TR-ONAY-57-2026-10-16.md §B-2, byte for byte (EN and TR): the run's name in these three lines is LASER, the
// same role as Server lfa.drops.how.3 / lfa.reflex.title and web m4:items.serverEmpty. Code names (`kind === 'reflex'`,
// the keys) do not change (KARAR 114 c).
const B2: Record<string, { en: string; tr: string }> = {
  'lfk:items.empty': {
    en: "No items yet. Build a combo: a drop rolls the first time a run's combo reaches 10, 20, 30 and 40, and your first LASER roll is a sure item.",
    // TR read 59 D-1 (orkestra KARAR, KARAR 57): after the web head «Henüz eşya yok. », the iOS sentence byte for byte (D1i).
    tr: "Henüz eşya yok. Kombo kur: bir koşunun kombosu ilk kez 10, 20, 30 ve 40'a ulaştığında bir düşüş atılır; ilk LASER atışın kesin eşyadır.",
  },
  // TR read 58 §B-2 (KARAR 57 + 58 b): the drop roll is «atış» (Server ⓘ lfa.drops.how.3 «sonraki LASER düşüş atışın»).
  'livePlay:drops.nextReflexRoll': { en: 'next LASER roll', tr: 'sonraki LASER atışı' },
  'livePlay:grade.reflex': { en: '{{grade}} · LASER run', tr: '{{grade}} · LASER koşusu' },
}
// The description that stays (KARAR 114 a: lower-case "reflex game" / human reflexes is not the run's name), by name.
const REFLEX_DESCRIPTION: readonly string[] = ['en/agent:glossary.lfa', 'tr/agent:glossary.lfa']

describe('B · TR read 57 §B-2: the three lines left out of L4 say LASER', () => {
  const val = (lang: 'en' | 'tr', id: string) => {
    const [ns, k] = id.split(':') as [string, string]
    return cat(lang, ns)[k]
  }
  it('B1 §B-2 bytes, EN and TR; TR adds no suffix to LASER', () => {
    for (const [id, v] of Object.entries(B2)) {
      expect(val('en', id), `en ${id}`).toBe(v.en)
      expect(val('tr', id), `tr ${id}`).toBe(v.tr)
      expect(v.tr).not.toMatch(/LASER['’]/u)
    }
    // grade.reflex TR = the Server ⓘ title byte (lfa.reflex.baslik «LASER koşusu», Server 352)
    expect(B2['livePlay:grade.reflex']!.tr.replace('{{grade}} · ', '')).toBe('LASER koşusu')
  })
  it('B2 outside the ⓘ mirror no web catalog value says reflex / refleks, but the named description', () => {
    const hits: string[] = []
    for (const lang of ['en', 'tr'] as const)
      for (const f of readdirSync(join(ROOT, `src/i18n/${lang}`)).filter((n) => n.endsWith('.json') && n !== 'info.json'))
        for (const [k, v] of Object.entries(cat(lang, f.replace(/\.json$/, '')))) if (/reflex|refleks/iu.test(v)) hits.push(`${lang}/${f.replace(/\.json$/, '')}:${k}`)
    expect(hits.filter((h) => !REFLEX_DESCRIPTION.includes(h))).toEqual([])
    // self-closing: the named description still carries the word (else the exception is stale)
    expect(hits.filter((h) => REFLEX_DESCRIPTION.includes(h)).sort()).toEqual([...REFLEX_DESCRIPTION].sort())
  })
  it('B3 TR read 58: items.empty + grade.reflex ONAY, drops.nextReflexRoll DÜZELT; TR read 59 approved it; none listed', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-58/okuma.json')
    expect(r.anlik).toBe('2e21ed1')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-58-2026-10-16\.md/)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(B2).sort())
    expect(Object.fromEntries(r.satirlar.map((x) => [x.id, x.hukum]))).toEqual({
      'lfk:items.empty': 'ONAY',
      'livePlay:drops.nextReflexRoll': 'DÜZELT',
      'livePlay:grade.reflex': 'ONAY',
    })
    // TR read 59 approved the rewritten DÜZELT row: none of the three is listed any more
    const read59 = json<{ satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-59/okuma.json').satirlar
    expect(read59.find((x) => x.id === 'livePlay:drops.nextReflexRoll')?.hukum).toBe('ONAY')
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const rows = Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))
    // items.empty was listed again as a reworded sentence (TR read 59 D-1) and TR read 60 approved it: none is listed
    for (const x of r.satirlar) expect(rows, x.id).not.toContain(x.id)
  })
  it('B4 none is pending; code names stay (KARAR 114 c)', () => {
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const id of Object.keys(B2)) {
      const [ns, k] = id.split(':') as [string, string]
      expect(pending[ns] ?? [], id).not.toContain(k)
    }
    const play = read('src/content/info/live/play.ts')
    expect(play).toContain("L('drops.nextReflexRoll')")
    expect(play.match(/'grade\.reflex'/g)).toHaveLength(2)
    expect(read('src/screens/lfa/LfaItems.tsx')).toContain("t('items.empty')")
  })
})

// ── Z · TR read 58 §B-3 ─────────────────────────────────────────────────────────────────────────────────────────────

// DENETIM-TR-ONAY-58-2026-10-16.md §B-3, byte for byte (TR; EN unchanged): iOS laser.hud.nextDrop / .done carry the same
// bytes (§B-3: iOS = web). Code names stay (KARAR 114 c).
const B3: Record<string, { en: string; tr: string }> = {
  'reflex.nextRoll': { en: 'NEXT DROP ROLL', tr: 'SIRADAKİ DÜŞÜŞ ATIŞI' },
  'reflex.rollsDone': { en: 'all 4 rolls done', tr: '4 atışın hepsi yapıldı' },
}
// The drop-roll role on the web catalogs (outside the ⓘ mirror): each says «atış», none «zar».
const DROP_ROLL: readonly string[] = [
  'lfk:reflex.nextRoll', 'lfk:reflex.rollsDone', 'lfk:items.empty', 'livePlay:drops.nextReflexRoll', 'lfk:base.sigil.describe',
  // Web Blok 471 (TR read 118 §B, iOS 469 twins): the + roll number is «atış» too (EN "Roll {{roll}}"), not the dice.
  'lfk:toast.plusOkBody', 'lfk:toast.plusFailBody', 'm4:items.log.plusOk', 'm4:items.log.plusFail',
]
// «zar» is free in the forge / pack dice role (KARAR 57: the word's other meaning; onay 58 §D-3), by name.
const FORGE_DICE: readonly string[] = [
  'forge:fairness.title', 'lfk:detail.dice',
  'livePlay:diceNonce', 'm4:code.FORGE_NOT_OPEN',
  'ors:adalet.taahhutyok',
  // Web Blok 475 (TR read 118 §B/§E): liveForge:dice.untilReveal, m4:items.log.checked and packs:recent.meta(.soldBack)
  // count or show the roll, not the dice: they say «atış» now (tests/w-zar-475.test.ts Z3).
  // Web Blok 481 (TR read 120 Y-1): packs:header.blurb(.Server), packs:recent.empty and the mirrored paket:alt,
  // paket:defterBos, paket:defterBosKapi name the roll too (EN «roll» / «rolls»): «atış» (tests/w-zar-481.test.ts).
]
// «zar» as a word stem, not «zarar» (loss): Turkish-aware, letters by Unicode class
const ZAR = /(?<!\p{L})zar(?!ar)/iu

describe('Z · TR read 58 §B-3: the drop roll is «atış», «zar» is the forge dice', () => {
  it('Z1 the HUD lines, §B-3 bytes (TR), EN unchanged', () => {
    for (const [k, v] of Object.entries(B3)) {
      expect(cat('en', 'lfk')[k], `en ${k}`).toBe(v.en)
      expect(cat('tr', 'lfk')[k], `tr ${k}`).toBe(v.tr)
    }
    expect(read('src/screens/lfa/ReflexGame.tsx')).toMatch(/t\('reflex\.nextRoll'\)/)
  })
  it('Z2 outside the ⓘ mirror «zar» is only the named forge / pack dice; the drop-roll lines say «atış»', () => {
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((n) => n.endsWith('.json') && n !== 'info.json'))
      for (const [k, v] of Object.entries(cat('tr', f.replace(/\.json$/, '')))) if (ZAR.test(v)) hits.push(`${f.replace(/\.json$/, '')}:${k}`)
    expect(hits.filter((h) => !FORGE_DICE.includes(h))).toEqual([])
    // self-closing: each named dice line still says «zar»
    expect(hits.filter((h) => FORGE_DICE.includes(h)).sort()).toEqual([...FORGE_DICE].sort())
    for (const id of DROP_ROLL) {
      const [ns, k] = id.split(':') as [string, string]
      // JS case folding maps I to i, not ı (the TR sayım tuzağı): both cases spelled out
      expect(cat('tr', ns)[k], id).toMatch(/atış|Atış|ATIŞ/u)
      expect(cat('tr', ns)[k], id).not.toMatch(ZAR)
    }
  })
  it('Z3 TR read 59 approved the ledger at cebc292 (KARAR 81 c): record in ledger order, all ONAY, none listed', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-59/okuma.json')
    expect(r.anlik).toBe('cebc292')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-59-2026-10-16\.md/)
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(r.satirlar.map((x) => x.id).sort()).toEqual([...Object.keys(B3).map((k) => `lfk:${k}`), 'livePlay:drops.nextReflexRoll'].sort())
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    for (const k of Object.keys(B3)) expect(ledger.lfk ?? [], k).not.toContain(k)
  })
})

// ── D1i · TR read 59 D-1 ────────────────────────────────────────────────────────────────────────────────────────────

// One role, one sentence (KARAR 57; orkestra KARAR): the empty shelf line = the web head + the iOS lfk.items.empty bytes
// at 1ab8b21b (iOS draws the head as its own title lfk.items.empty.title). EN already matched (B1).
const IOS_D1 = '1ab8b21b' // iOS sk-ios-kesme-317, onay 58 §B-1 + §B-3
const ITEMS_HEAD = { en: 'No items yet. ', tr: 'Henüz eşya yok. ' }

describe('D1i · TR read 59 D-1: lfk:items.empty = web head + the iOS sentence', () => {
  it('D1i-1 the web value is the head plus the iOS sentence, EN and TR (B1 pins the bytes)', () => {
    for (const lang of ['en', 'tr'] as const) {
      const v = cat(lang, 'lfk')['items.empty']!
      expect(v.startsWith(ITEMS_HEAD[lang]), lang).toBe(true)
      expect(v.slice(ITEMS_HEAD[lang].length), lang).toBe(B2['lfk:items.empty']![lang].slice(ITEMS_HEAD[lang].length))
    }
    expect(cat('tr', 'lfk')['items.empty']).toContain('kombosu ilk kez 10, 20, 30 ve 40\'a ulaştığında')
  })
  it.skipIf(!IOS_HERE || show(IOS, IOS_D1, 'CryptoHighway/Localization/tr.lproj/SKLfk.strings') == null)(`D1i-2 = iOS lfk.items.empty at ${IOS_D1}, EN and TR`, () => {
    for (const lang of ['en', 'tr'] as const) {
      const strings = show(IOS, IOS_D1, `CryptoHighway/Localization/${lang}.lproj/SKLfk.strings`)!
      const ios = /^"lfk\.items\.empty" = "(.*)";$/m.exec(strings)?.[1]
      expect(ITEMS_HEAD[lang] + ios, lang).toBe(cat(lang, 'lfk')['items.empty'])
    }
  })
  it('D1i-3 TR read 60 approved the row (KARAR 81 c): record at ae2b8cd, ONAY, the ledger empty', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-60/okuma.json')
    expect(r.anlik).toBe('ae2b8cd')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-60-WEB-2026-10-16\.md/)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(r.satirlar).toEqual([expect.objectContaining({ id: 'lfk:items.empty', hukum: 'ONAY' })])
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    expect(ledger.lfk ?? []).not.toContain('items.empty')
  })
})
