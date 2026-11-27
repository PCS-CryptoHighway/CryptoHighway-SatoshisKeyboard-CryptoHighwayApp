// Web Blok 325 (orkestra 571a6c0f; onay 29 E-2 + the ⓘ `ch.item.offers.how.1` role words, DERSLER KARAR 104 b).
//   (a) `crowdCount()` is always null in the product build, so `strike:result.ranking` is never drawn. Measured:
//       K1 the ranking's real source is the strike result's own `field` (Server strike.service.ts `sonucGovdesi`: every
//          SETTLED answer carries it, computed in the same request) — Server origin/sk 02904ccb and 313 7e0b755d alike;
//       K2 `crowdCount()` is the WS `onlineCount` frame (`presence`), which the Server does send — the number connected,
//          not a ranking on its way; the build switch VITE_SK_CROWD is set by no deploy script.
//       So the online count no longer chooses the line (tests/crowd-strike-325.test.ts, product project). "Ranking you…"
//       is drawn only while a field is really on its way to that strike (`fieldPending`): J1 the presenter jump's
//       generator branch (this "rules" project) sets it until its field lands, and a build sets it nowhere.
//       S1 StrikeStage reads no crowd count; the two lines and their placeholder stay (nothing removed).
//   (b) KARAR 104 (b): the item bid role says «teklif» (TEKLİF VER), the order-book side says «Alış / Satış» — two roles,
//       two words. "alış teklifi" fuses them. Every web TR line that says it, measured with Python-equivalent Unicode
//       matching (`git grep -i` does not fold Turkish letters): the ⓘ ch.item.offers `what` + `how.1` (the Server's
//       text, mirrored) and transparency `today.queue` (the web's own, the company's buy order on the book).
//       B1 the new TR lines; EN unchanged (the EN has one word per role: "bid" = the item bid, "buy order" = the book).
//       B2 the ⓘ change is a narrowed web override (web-overrides.json): it writes only TR `what` + `how.1`; every other
//          line, EN and TR, is null = the Server's own (TR reading 45 D-4: a whole `how` array froze `how.0` «Trades:»
//          at 02904ccb and would have hidden Server 241's «İşlemler:»). TR state `onayli`: TR reading 45 approved it.
//       B3 TR reading 45 (DENETIM-TR-ONAY-45-RN-WEB-2026-10-15.md #5–#7): all three ONAY, recorded in
//          karne/web/tr-onay-45/okuma.json from the d2ee428 ledger; the ledger is empty again, no named exception.
//       B4 scripts/info-tr-al.ts: a null is the Server's line at that place — at Server 241 f3fd4ccc the page mirrors
//          «İşlemler:» and keeps the two written lines; a narrowed page keeps the Server's line count, and a written
//          value equal to the Server's stops the run (self-closing: the day the Server says the same, the override goes);
//          the `onaysiz` state (KARAR 81: shown, the changed lines listed in tr-onaysiz.json › info) checks the ledger
//          both ways.
//       B5 Web Blok 376 (orkestra 571a6c0f 10-22): the override closed itself. Server origin/sk 16c91987 (⊇ 241 + its TR
//          readings) writes the two lines byte for byte, so info-tr-al stopped on it ("write null") and the page left
//          web-overrides.json: the mirror is the Server's page whole, EN and TR. B4 keeps the mechanism measured at the
//          Server it was written against (02904ccb, f3fd4ccc), with the narrowed page as its input.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const PRESENT = serverPresent(SERVER)
const SK = '02904ccb' // Server origin/sk when 325 was written (the narrowed page's Server; B4 measures the mechanism there)
const SK_NOW = 'a9be23d3' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · c5d9cf2f since Web X224 (Server origin/sk: X223 p18Izleme pencere, no catalog change ⊇ 98d4b2ef) · 98d4b2ef since Web X200 (Server origin/sk: train p18.siradaki NEXT / SIRADAKİ, Onay 280 ⊇ cf94ee4a) · cf94ee4a since Web X145 (Server origin/sk: P18 piyasaPayi X132, no catalog byte ⊇ a2c60f4d) · a2c60f4d since Web X122 (Server origin/sk: train hata.ESZAMANLI, Onay 271 ⊇ 52710750) · 52710750 since Web X110 (Server sk-x110: Onay 266 profile.card ⊇ c75346ae) · c75346ae since Web X121 (Server origin/sk, X120 Onay 269 ⊇ 4eb7a436) · 4eb7a436 since Web X99 (Server origin/sk, X93 + Onay seals ⊇ c0aa922c) · c0aa922c since Web X73-W (Server origin/sk, X73-S + Onay 257/259 seals ⊇ de3ae23c) · de3ae23c since Web Blok 509 (Server origin/sk, Blok 506 ⊇ fa9206fc) · fa9206fc since Web Blok 481 (Server sk-server-zar-481, Blok 481 ⊇ fee80f77) · fee80f77: Server origin/sk (Blok 466), the commit the ⓘ mirror holds (since Web Blok 471; 5453afec since 449-W; ebdff89a since 436-W; 3db04970 since 391; b0455aec since 393; a79230ba since 386; 16c91987 since 376) (src/content/info/source.json)
const KUNYE_313 = '7e0b755d' // Server-kunye-ucu-313
const show = (sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const has = (sha: string) => show(sha, 'package.json') != null

// ── (a) ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Blok 325 (a) · the ranking line follows the strike’s own field, not the online count', () => {
  for (const sha of [SK, KUNYE_313]) {
    it.skipIf(!PRESENT || !has(sha))(`K1 Server ${sha}: every SETTLED result carries its field, in the same answer`, () => {
      const service = show(sha, 'src/features/sk-onboarding/strike.service.ts')!
      expect(service).toMatch(/field: \(Alan & \{ playersLive: number \| null \}\) \| null;/)
      expect(service).toMatch(/field: settled\s*\n\s*\? \{ \.\.\.\(await alanOlc\(s\.userId, s\.pnlPct as number, s\.closedAt as Date\)\), playersLive: await canliOyuncuSayisi\(\) \}\s*\n\s*: null,/)
      // `alanOlc` always answers an Alan (strike.rules strikeAlani returns one, never null).
      expect(show(sha, 'src/features/sk-onboarding/strike.rules.ts')!).toMatch(/export function strikeAlani\([^)]*\): Alan \{/)
    })
    it.skipIf(!PRESENT || !has(sha))(`K2 Server ${sha}: the online count is the WS onlineCount frame to presence subscribers`, () => {
      const ws = show(sha, 'src/sockets/wssOnline.ts')!
      expect(ws).toContain("{ type: 'onlineCount', payload: { count: clients.size } }")
      expect(ws).toMatch(/subscriptions!\.has\('presence'\)/)
    })
  }

  it('K2 the web reads that frame only behind VITE_SK_CROWD=server, which no deploy script sets', () => {
    expect(read('src/api/config.ts')).toContain("export const CROWD_SERVER: boolean = import.meta.env?.VITE_SK_CROWD === 'server'")
    expect(read('src/store/crowd.ts')).toContain("onFrame('onlineCount', (payload) => useCrowd.setState({ online: parseOnlineCount(payload) }))")
    for (const f of readdirSync(join(ROOT, 'scripts'))) if (/\.(sh|mjs|ts)$/.test(f)) expect(read(`scripts/${f}`), f).not.toMatch(/VITE_SK_CROWD\s*=/)
  })

  it('S1 StrikeStage reads no crowd count; both lines stay, with their placeholder', () => {
    const stage = read('src/screens/onboarding/StrikeStage.tsx')
    expect(stage).not.toMatch(/crowdCount|useCrowdCount|store\/crowd/)
    expect(stage).toMatch(/fieldPending === outcome\.strikeId \? t\('strike:result\.ranking', \{ h: STRIKE_WINDOW_HOURS \}\) : t\('strike:result\.noField', \{ h: STRIKE_WINDOW_HOURS \}\)/)
    for (const lang of ['en', 'tr'] as const) for (const k of ['result.ranking', 'result.noField']) expect(cat(lang, 'strike')[k], `${lang} ${k}`).toContain('{{h}}')
  })

  it('J1 the presenter jump’s generator branch: the field is pending for that strike until it lands', async () => {
    const { useOnboarding } = await import('../src/screens/onboarding/onboarding')
    const { jumpToBeat } = await import('../src/screens/onboarding/jump')
    const { usePrices } = await import('../src/store/prices')
    const { clock } = await import('../src/core/clock')
    const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
    expect(SIM_CROWD).toBe(true)
    usePrices.setState({ quotes: { BTCUSDT: { price: 62000, prev: 61990, ts: clock.now(), status: 'live' } as never } })
    expect(jumpToBeat('strike-result')).toBe(true)
    const o = useOnboarding.getState()
    expect(o.outcome?.field).toBeNull()
    expect(o.fieldPending).toBe(o.outcome!.strikeId)
    await new Promise((r) => setTimeout(r, 0))
    expect(useOnboarding.getState().fieldPending).toBeNull()
    expect(useOnboarding.getState().outcome?.field).not.toBeNull()
    useOnboarding.getState().reset()
    expect(useOnboarding.getState().fieldPending).toBeNull()
  })
})

// ── (b) ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const NEW_TR: Record<string, string> = {
  'info:ch.item.offers.what': 'İlanlar, teklifler, takas ve oyunun kendi dükkânı bir arada.',
  'info:ch.item.offers.how.1':
    'Teklif, defterde senin fiyatında bir alış emridir; kendi ilanına teklif veremezsin. Tasarım, henüz oyunda değil: bir ilan üzerinden sana gönderilen teklifler.',
  'transparency:today.queue': "Oyuncuların 1,00'dan satış emirleri şirketin alış emrini veriliş sırasıyla doldurur. Şirket de aynı sırada bekler.",
}
const EN: Record<string, string> = {
  'info:ch.item.offers.what': "Where listings, bids, barter and the game's own shop meet.",
  'info:ch.item.offers.how.1': "A bid is a buy order on the book at your price; you can't bid on your own listing. Design, not in the game yet: offers sent to you on a listing.",
  'transparency:today.queue': "Players' sell orders at 1.00 fill the company's bid in the order they were placed. The company waits in the same queue.",
}
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}
// "alış teklif…" in any case, Turkish-aware (the folding git grep -i cannot do on this Mac).
const FUSED = /al[ıi]ş\s+teklif/u

type Override = Record<string, unknown> & { tr?: Record<string, unknown> & { durum: string } }
const overrides = () => json<{ pages: Record<string, Override> }>('src/content/info/web-overrides.json').pages
const NARROWED = {
  what: null,
  how: [null, null, null, null, null],
  tr: { durum: 'onayli', what: NEW_TR['info:ch.item.offers.what'], how: [null, NEW_TR['info:ch.item.offers.how.1'], null, null, null] },
}

describe('Blok 325 (b) · one role, one word: the item bid «teklif», the book side «alış» (KARAR 104 b)', () => {
  it('B1 the three TR lines say one role each; the EN is unchanged', () => {
    for (const [id, text] of Object.entries(NEW_TR)) {
      expect(value('tr', id), id).toBe(text)
      expect(value('en', id), id).toBe(EN[id])
    }
  })

  it('B1 no web TR line fuses the two roles ("alış teklifi"), Turkish-aware', () => {
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))) {
      for (const [k, v] of Object.entries(json<Record<string, string>>(`src/i18n/tr/${f}`))) if (FUSED.test(v.toLocaleLowerCase('tr'))) hits.push(`${f} ${k}`)
    }
    for (const [id, ov] of Object.entries(overrides())) if (FUSED.test(JSON.stringify(ov.tr ?? {}).toLocaleLowerCase('tr'))) hits.push(`override ${id}`)
    expect(hits).toEqual([])
  })

  it('B2/B5 the ⓘ override closed itself (Web Blok 376): no ch.item.offers page; nothing pending', () => {
    expect(overrides()['ch.item.offers']).toBeUndefined()
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json').info ?? []
    for (const k of ['what', 'how.0', 'how.1', 'how.2', 'how.3', 'how.4']) expect(pending, k).not.toContain(`ch.item.offers.${k}`)
  })

  it.skipIf(!PRESENT || !has(SK_NOW))(`B5 the mirror at Server ${SK_NOW}: the whole page is its EN and approved TR, byte for byte (the two lines included)`, () => {
    const enPage = (JSON.parse(show(SK_NOW, 'src/content/sk/info/ch.icerik.json')!) as { sayfalar: Record<string, { nedir: string; nasil: string[] }> }).sayfalar['ch.item.offers']!
    const trPage = (JSON.parse(show(SK_NOW, 'src/content/sk/info-tr/ch.icerik.tr.json')!) as { sayfalar: Record<string, { nedir: string; nasil: string[] }> }).sayfalar['ch.item.offers']!
    const en = cat('en', 'info')
    const tr = cat('tr', 'info')
    expect(en['ch.item.offers.what']).toBe(enPage.nedir)
    enPage.nasil.forEach((line, i) => expect(en[`ch.item.offers.how.${i}`], `en how.${i}`).toBe(line))
    trPage.nasil.forEach((line, i) => expect(tr[`ch.item.offers.how.${i}`], `tr how.${i}`).toBe(line))
    expect(tr['ch.item.offers.what']).toBe(trPage.nedir)
    expect(trPage.nasil[1]).toBe(NEW_TR['info:ch.item.offers.how.1'])
    expect(trPage.nedir).toBe(NEW_TR['info:ch.item.offers.what'])
  })

  it('B3 TR reading 45 approved the three rows; the ledger is empty, with no named exception', () => {
    const r = json<{ anlik: string; kaynak: string; satirlar: Array<{ id: string; hukum: string }> }>('karne/web/tr-onay-45/okuma.json')
    expect(r.anlik).toBe('d2ee428')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-45-RN-WEB-2026-10-15\.md/)
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(NEW_TR).sort())
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    const snap = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${r.anlik}:src/i18n/tr-onaysiz.json`], { encoding: 'utf8' })) as Record<string, string[]>
    expect(r.satirlar.map((x) => x.id)).toEqual(Object.entries(snap).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)))
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).toEqual({})
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/export const (BLOK_325_ROWS|LATER_ROWS)/)
  })
})

// ── B4 · the mirror script: null = the Server's line, self-closing, and the `onaysiz` ledger ───────────────────────

const SK_241 = 'f3fd4ccc' // Server sk-server-241: ch.item.offers nasil[0] «İşlemler:» (TR reading 25), how.1/what still fused
const TMP = mkdtempSync(join(tmpdir(), 'w-crowd-325-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))
type Run = { status: number | null; stderr: string; tr: Record<string, string>; pending: string[] }
function runIn(overrides: unknown, ledger: unknown, ref = SK): Run {
  rmSync(TMP, { recursive: true, force: true })
  for (const d of ['scripts', 'src/content/info', 'src/i18n/en', 'src/i18n/tr']) mkdirSync(join(TMP, d), { recursive: true })
  cpSync(join(ROOT, 'scripts/info-tr-al.ts'), join(TMP, 'scripts/info-tr-al.ts'))
  cpSync(join(ROOT, 'src/content/info/sheet-labels.json'), join(TMP, 'src/content/info/sheet-labels.json'))
  cpSync(join(ROOT, 'src/i18n/tr-pending.json'), join(TMP, 'src/i18n/tr-pending.json'))
  writeFileSync(join(TMP, 'src/content/info/web-overrides.json'), JSON.stringify(overrides, null, 2))
  writeFileSync(join(TMP, 'src/i18n/tr-onaysiz.json'), JSON.stringify(ledger, null, 2))
  const r = spawnSync(process.execPath, ['scripts/info-tr-al.ts'], { cwd: TMP, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: ref }, encoding: 'utf8' })
  const out = (p: string) => (existsSync(join(TMP, p)) ? JSON.parse(readFileSync(join(TMP, p), 'utf8')) : null)
  return { status: r.status, stderr: r.stderr, tr: out('src/i18n/tr/info.json') ?? {}, pending: out('src/i18n/tr-pending.json')?.info ?? [] }
}

describe.skipIf(!PRESENT || !has(SK))(`B4 info-tr-al: null lines, self-closing, onaysiz (Server ${SK})`, { timeout: 90_000 }, () => {
  const real = json<{ pages: Record<string, Override> }>('src/content/info/web-overrides.json')
  const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
  const withOffers = (page: unknown) => ({ ...real, pages: { ...real.pages, 'ch.item.offers': page } })

  it('the narrowed page at the Server it was written against: TR shown, not pending; the repo’s own inputs --check clean at the mirror', () => {
    const r = runIn(withOffers(NARROWED), ledger)
    expect(r.status, r.stderr).toBe(0)
    expect(r.tr['ch.item.offers.how.1']).toBe(NEW_TR['info:ch.item.offers.how.1'])
    expect(r.tr['ch.item.offers.what']).toBe(NEW_TR['info:ch.item.offers.what'])
    expect(r.pending).not.toContain('ch.item.offers.how.1')
    const c = spawnSync(process.execPath, ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SK_NOW }, encoding: 'utf8' })
    expect(c.status, c.stderr).toBe(0)
  })

  it.skipIf(!has(SK_241))(`D-4 at Server ${SK_241} the null line is the Server's «İşlemler:»; the written lines stay`, () => {
    const r = runIn(withOffers(NARROWED), ledger, SK_241)
    expect(r.status, r.stderr).toBe(0)
    const trPage = (JSON.parse(show(SK_241, 'src/content/sk/info-tr/ch.icerik.tr.json')!) as { sayfalar: Record<string, { nasil: string[] }> }).sayfalar['ch.item.offers']!
    expect(trPage.nasil[0]).toMatch(/^İşlemler: /)
    expect(r.tr['ch.item.offers.how.0']).toBe(trPage.nasil[0])
    expect(r.tr['ch.item.offers.how.1']).toBe(NEW_TR['info:ch.item.offers.how.1'])
    expect(r.tr['ch.item.offers.what']).toBe(NEW_TR['info:ch.item.offers.what'])
  })

  it('a narrowed page that writes the Server’s own line stops the run (self-closing)', () => {
    const trPage = (JSON.parse(show(SK, 'src/content/sk/info-tr/ch.icerik.tr.json')!) as { sayfalar: Record<string, { nedir: string; nasil: string[] }> }).sayfalar['ch.item.offers']!
    const same = runIn(withOffers({ ...NARROWED, tr: { ...NARROWED.tr, how: [trPage.nasil[0], NARROWED.tr.how[1], null, null, null] } }), ledger)
    expect(same.status).toBe(1)
    expect(same.stderr).toContain('ch.item.offers tr.how.0: the override says what the server says')
    const sameWhat = runIn(withOffers({ ...NARROWED, tr: { ...NARROWED.tr, what: trPage.nedir } }), ledger)
    expect(sameWhat.status).toBe(1)
    expect(sameWhat.stderr).toContain('ch.item.offers tr.what: the override says what the server says')
  })

  it('a narrowed list keeps the Server’s line count', () => {
    const r = runIn(withOffers({ ...NARROWED, how: [null, null, null, null], tr: { ...NARROWED.tr, how: [null, NARROWED.tr.how[1], null, null] } }), ledger)
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('4 lines, the server has 5')
  })

  it('onaysiz: shown when its changed lines are listed; unlisted or stale rows write nothing', () => {
    const page = { ...NARROWED, tr: { ...NARROWED.tr, durum: 'onaysiz' } }
    const listed = runIn(withOffers(page), { info: ['ch.item.offers.how.1', 'ch.item.offers.what'] })
    expect(listed.status, listed.stderr).toBe(0)
    expect(listed.tr['ch.item.offers.how.1']).toBe(NEW_TR['info:ch.item.offers.how.1'])
    const unlisted = runIn(withOffers(page), { info: ['ch.item.offers.what'] })
    expect(unlisted.status).toBe(1)
    expect(unlisted.stderr).toContain('ch.item.offers.how.1')
    const stale = runIn(withOffers(page), { info: ['ch.item.offers.how.0', 'ch.item.offers.how.1', 'ch.item.offers.what'] })
    expect(stale.status).toBe(1)
    expect(stale.stderr).toContain('ch.item.offers.how.0')
  })
})
