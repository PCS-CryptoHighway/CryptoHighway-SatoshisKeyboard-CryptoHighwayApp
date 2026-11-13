// Web W-3: P03 `cagri` plays in the browser — iOS SKKalipCagri and SKP03Parcalari's twin (pilot P03-T014).
//   B1 the pure presenter against the iOS 549 guard's OWN fixture (tools/numbers/sk_p03_parcalari_549_fikstur.json, the
//      Server's real `p03Izleme` / `cagriKarnesi` output + the hand-written expected tables): tab word + role · watch grid
//      state table · distance · percent · countdown ratio · wait start / text · chart symbol · level apart · event marker ·
//      round-end triple · short symbol; and the probe's inline tables (decision pending, next in round)
//   B2 the Server: P03 is `cagri` and live; its constants (SYMS · IV · N · CALL_S · ROUND); the choices are Server
//      CAGRI_SECIMLERI; every fixture watch row passes the generated reader, whose fields are Server `P03IzlemeSatiri`'s
//   B3 the drawn states, EN + TR, from Server-shaped answers: watching (tabs, triple, distance rows, grid, ROUND), OFFLINE
//      (p03Izleme null), the call window (ENTRY LIMIT, countdown, three keys; 409 → one line), the scored call, PATHS NOT
//      TAKEN, the character line, the scorecard section; another `cagri` lesson → the honest skeleton
//   B4 doctrine: no request from the view, no literal colour, one chart, the window not locked by the local clock
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail } from '../src/api/train'
import { readWatchRow } from '../src/api/train/cagri'
import type { Player } from '../src/store/sunucu/train'
import { Breakout, CallWindow, awaitingCall, countdownClass, leftText, playsHere, scoredCall, watchRows } from '../src/screens/train/patterns/Breakout'
import { P03Scorecard, TRIPLE_ROLES, chartSymbol, countdownRatio, decisionPending, distance, levelApart, marker, nextInRound, pct, rowOf, short, tab, tabRole, triple, waitStartMs, waitText, waitingRole, watch, watchRole, type CallRef, type Tab, type Watch, type WatchRow } from '../src/screens/train/patterns/BreakoutParts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? '2fdeb520' // iOS origin/sk 2fdeb520 = X192 landed (KARAR 154 a: the P03 distance vector at referans 96.13 → $0.53; P03 files equal to the branch sha 816a09ff); was 730bf32d at W-3
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')) as { server: { commit: string } }
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-train-p03: NOT MEASURED - ${why}\n`)

afterAll(() => setLang('en'))

// ── B1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Raw = Record<string, unknown>
type Fixture = {
  izleme: Record<string, Raw[] | null>
  turlar: Record<string, Array<{ sembol: string; yon: number | null; secim: string | null }>>
  karneler: Record<string, Raw>
  sekme: Array<{ senaryo: string; sembol: string; dil: 'en' | 'tr'; beklenen: string; rol: string }>
  izlemeBeklenen: Array<{ senaryo: string; sembol: string; dil: 'en' | 'tr'; beklenen: string; rol: string }>
  uzaklik: Array<{ yuzde: number; fiyat: number; referans: number; disarida: boolean; en: string; tr: string }>
  uzaklikYuzde: Array<{ yuzde: number; en: string; tr: string }>
  sayac: Array<{ kalan: number | null; cagri: number | null; oran: number | null }>
  bekleme: Array<{ bitisler: number[]; acildi: number | null; simdi: number; bas: number | null; metin: string | null }>
  grafik: Array<{ cagri: string | null; secili: string | null; puan: string | null; beklenen: string | null }>
  seviye: Array<{ seviye: number | null; ust: number | null; alt: number | null; ayri: boolean }>
  isaret: Array<{ ms: number | null; yon: number | null; zaman: number | null; yukari: boolean | null }>
  uclu: Array<{ karne: string | null; seferAcik?: boolean; cumleVar?: boolean; beklenen: [string, string, string] }>
  kisa: Array<[string, string]>
}
const FIXTURE_PATH = 'tools/numbers/sk_p03_parcalari_549_fikstur.json'
const fixture = (): Fixture | null => {
  const s = git(IOS, IOS_REF, FIXTURE_PATH)
  return s == null ? null : (JSON.parse(s) as Fixture)
}
// The probe's canonical forms (sk_p03_parcalari_549_probe.swift `kanon`).
const tabCanon = (t: Tab) => (t.kind === 'kirilim' || t.kind === 'disarida' ? `${t.kind}|${t.arrow}` : t.kind === 'puan' ? `puan|${t.counter}` : `uzaklik|${t.text}`)
const watchCanon = (w: Watch) => (w.kind === 'izliyor' ? `izliyor|${w.value}` : w.kind === 'puanlaniyor' ? `puanlaniyor|${w.arrow}|${w.choice ?? ''}|${w.counter}` : `${w.kind}|${w.arrow}`)
const rowsOf = (f: Fixture, s: string): WatchRow[] => (f.izleme[s] ?? []).map((r) => rowOf(readWatchRow(r)!))
const find = (f: Fixture, b: { senaryo: string; sembol: string }): [WatchRow, CallRef | null] => {
  const row = rowsOf(f, b.senaryo).find((r) => r.symbol === b.sembol)
  if (!row) throw new Error(`no fixture row ${b.senaryo}/${b.sembol}`)
  const t = f.turlar[b.senaryo]?.find((x) => x.sembol === b.sembol)
  return [row, t ? { symbol: t.sembol, dir: t.yon, choice: t.secim } : null]
}

describe(`B1 the pure presenter = the iOS 549 guard fixture (iOS ${IOS_REF})`, () => {
  it('tab word + role · watch grid state + roles (EN + TR, Server 542 K5 «0/5»)', () => {
    const f = fixture()
    if (!f) return notMeasured(`no ${FIXTURE_PATH} at ${IOS} @ ${IOS_REF}`)
    expect(f.sekme.length).toBe(24)
    expect(f.izlemeBeklenen.length).toBe(24)
    for (const b of f.sekme) {
      const [row, call] = find(f, b)
      const t = tab(row, call, b.dil)
      expect(tabCanon(t), `${b.senaryo}/${b.sembol}/${b.dil}`).toBe(b.beklenen)
      expect(tabRole(t), `${b.senaryo}/${b.sembol}`).toBe(b.rol)
    }
    for (const b of f.izlemeBeklenen) {
      const [row, call] = find(f, b)
      const w = watch(row, call, b.dil)
      expect(watchCanon(w), `${b.senaryo}/${b.sembol}/${b.dil}`).toBe(b.beklenen)
      const r = watchRole(w)
      expect(`${r.word}/${r.value}`, `${b.senaryo}/${b.sembol}`).toBe(b.rol)
    }
    // OFFLINE: the Server gives null → the fixture keeps null (the client makes no row)
    expect(f.izleme.offline).toBeNull()
  })
  it('distance · percent · countdown ratio · wait start and text', () => {
    const f = fixture()
    if (!f) return notMeasured('no fixture')
    for (const u of f.uzaklik)
      for (const [l, want] of [['en', u.en], ['tr', u.tr]] as const) {
        const d = distance(u.yuzde, u.fiyat, u.referans, l)
        expect([d.outside, d.text], `${u.yuzde}/${l}`).toEqual([u.disarida, want])
      }
    for (const u of f.uzaklikYuzde) expect([pct(u.yuzde, 3, 'en'), pct(u.yuzde, 3, 'tr')]).toEqual([u.en, u.tr])
    expect(f.sayac.length).toBe(9)
    for (const c of f.sayac) {
      const o = countdownRatio(c.kalan, c.cagri)
      if (c.oran == null) expect(o, JSON.stringify(c)).toBeNull()
      else expect(o!, JSON.stringify(c)).toBeCloseTo(c.oran, 12)
    }
    for (const b of f.bekleme) {
      const start = waitStartMs(b.bitisler, b.acildi)
      expect(start, JSON.stringify(b)).toBe(b.bas)
      expect(waitText(start, b.simdi), JSON.stringify(b)).toBe(b.metin)
    }
    // the two colours (KARAR 145) and «decision pending» (the probe's inline table)
    expect([waitingRole(true), waitingRole(false)]).toEqual(['amber', 'soluk'])
    for (const [w, s, want] of [[true, null, true], [true, 'YOK', false], [true, 'BEKLE', false], [false, null, false]] as const) expect(decisionPending(w, s), `${w}/${s}`).toBe(want)
  })
  it('chart symbol · level apart · event marker · triple · short · next in round', () => {
    const f = fixture()
    if (!f) return notMeasured('no fixture')
    const symbols = ['BTC', 'ETH', 'SOL']
    for (const g of f.grafik) {
      const rows: WatchRow[] = symbols.map((s) => ({ symbol: s, top: 2, bottom: 1, price: 1.5, upPct: 1, upPrice: 1, downPct: 1, downPrice: 1, state: s === g.puan ? 'puanlaniyor' : 'izliyor', outDir: null, scored: s === g.puan ? 1 : null, scoreCandles: 5, eventCandleMs: null }))
      expect(chartSymbol(g.cagri, g.secili, rows, symbols), JSON.stringify(g)).toBe(g.beklenen)
    }
    for (const v of f.seviye) expect(levelApart(v.seviye, v.ust, v.alt), JSON.stringify(v)).toBe(v.ayri)
    for (const v of f.isaret) {
      const m = marker(v.ms, v.yon)
      expect([m?.timeSec ?? null, m?.up ?? null], JSON.stringify(v)).toEqual([v.zaman, v.yukari])
    }
    expect(f.uclu.length).toBe(7)
    for (const u of f.uclu) {
      const k = (u.karne ? f.karneler[u.karne] : {}) ?? {}
      const nn = (x: unknown) => (typeof x === 'number' ? x : null)
      for (const l of ['en', 'tr'] as const) {
        const r = triple(nn(k.kirilim), nn(k.tuttu), nn(k.geriDondu), u.seferAcik ?? false, u.cumleVar ?? false, l)
        expect([r.breaks, r.held, r.fellBack], `${u.karne}/${u.seferAcik}/${u.cumleVar}/${l}`).toEqual(u.beklenen)
      }
    }
    expect(TRIPLE_ROLES).toEqual({ breaks: 'metin', held: 'veri', fellBack: 'zarar' })
    for (const [a, b] of f.kisa) expect(short(a), a).toBe(b)
    for (const [n, t, want] of [[0, 5, '1/5'], [2, 5, '3/5'], [5, 5, '1/5'], [7, 5, '3/5']] as const) expect(nextInRound(n, t, 'en'), `${n}/${t}`).toBe(want)
    expect(nextInRound(1, null, 'en')).toBe('—')
  })
})

// ── B2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('B2 the Server', () => {
  it(`P03 is the live \`cagri\` lesson; its constants and the choices (Server ${SOURCE.server.commit.slice(0, 8)})`, () => {
    const l = git(SERVER, SOURCE.server.commit, 'src/content/sk/train/dersler/p03.json')
    const src = git(SERVER, SOURCE.server.commit, 'src/features/sk-train/kalip/cagri.ts')
    if (!l || !src) return notMeasured('no p03.json / cagri.ts')
    const d = JSON.parse(l) as { kalip: string; durum: string; sabitler: Record<string, { deger: number | string }> }
    expect(d.kalip).toBe('cagri')
    expect(d.durum).toBe('yayinda')
    expect(playsHere('P03')).toBe(true)
    for (const k of ['SYMS', 'IV', 'N', 'CALL_S', 'ROUND']) expect(d.sabitler[k], k).toBeDefined()
    expect(src).toMatch(/export const CAGRI_SECIMLERI = \['GIR', 'BEKLE', 'GEC'\] as const/)
    expect(src).toMatch(/const CAGRI_SECIM_ANAHTARLARI = \['GIR', 'BEKLE', 'GEC', 'YOK'\] as const/)
    const view = read('src/screens/train/patterns/Breakout.tsx')
    expect(view).toMatch(/const GO = 'GIR'\nconst WAIT = 'BEKLE'\nconst PASS = 'GEC'\nconst NONE = 'YOK'/)
    expect(view).toMatch(/player\.decide\(r\.id, \{ secim: choice \}\)/)
    expect(read('src/screens/train/patterns/BreakoutParts.tsx')).toMatch(/export const CHOICES = \['GIR', 'BEKLE', 'GEC', 'YOK'\] as const/)
  })
  it('every fixture watch row passes the generated reader; its fields are Server P03IzlemeSatiri', () => {
    const f = fixture()
    const src = git(SERVER, SOURCE.server.commit, 'src/features/sk-train/kalip/cagri.ts')
    if (!f || !src) return notMeasured('no fixture / cagri.ts')
    const i = src.indexOf('export interface P03IzlemeSatiri {')
    const body = src.slice(i, src.indexOf('\n}', i))
    const fields = new Set([...body.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]))
    expect(fields.size).toBeGreaterThanOrEqual(10)
    let n = 0
    for (const [s, rows] of Object.entries(f.izleme))
      for (const r of rows ?? []) {
        expect(new Set(Object.keys(r)), s).toEqual(fields)
        expect(readWatchRow(r), s).not.toBeNull()
        n++
      }
    expect(n).toBeGreaterThanOrEqual(12)
    expect(readWatchRow({ ...f.izleme.izliyor![0], hal: 3 })).toBeNull()
  })
})

// ── B3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOW = Date.now()
const lesson = (id = 'P03') =>
  ({ id, pattern: 'cagri', constants: { SYMS: { value: 'BTCUSDT,ETHUSDT,SOLUSDT' }, IV: { value: '15m' }, N: { value: 20 }, CALL_S: { value: 60 }, ROUND: { value: 5 }, M: { value: 5 } } }) as unknown as LessonDetail
const player = (failure: Player['failure'] = null) => ({ failure, busy: false, decide: async () => null }) as unknown as Player
const sefer = (extra: Record<string, unknown>, turlar: unknown[] = []): Campaign =>
  parseCampaign({ id: 'c3', dersId: 'P03', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: 5, bitenTur: 0, acildi: new Date(NOW - 72_000).toISOString(), turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const tur = (o: Record<string, unknown>) => ({ id: 't', sira: 1, kalip: 'cagri', durum: 'BEKLIYOR', sembol: 'BTCUSDT', aralik: '15m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, kararAni: null, dolumlar: [], gorunurDurum: null, ...o })
const vis = (o: Record<string, unknown>) => ({ secim: null, sonKararMs: NOW + 42_000, puanlanan: 0, puanMumu: 5, dogrulandi: null, turYeri: null, ...o })
const render = (l: 'en' | 'tr', c: Campaign, p = player(), id = 'P03') => (setLang(l), renderToStaticMarkup(createElement(Breakout, { lesson: lesson(id), campaign: c, player: p })))

describe('B3 the drawn states', () => {
  it('watching, EN + TR: tabs · range/price triple · TO HIGH / TO LOW · grid · ROUND · the character line', () => {
    const f = fixture()
    if (!f) return notMeasured('no fixture')
    const c = sefer({ p03Izleme: f.izleme.kirilimPuan }, [
      tur({ id: 'e', sembol: 'ETHUSDT', durum: 'ACIK', karar: { yon: -1, ust: 2510.4, alt: 2461.9, seviye: 2461.9, ortHacim: 4419.06 }, gorunurDurum: vis({ secim: 'GIR', puanlanan: 2, turYeri: { turNo: 1, yer: 1 } }) }),
    ])
    expect(watchRows(c)?.map((r) => r.symbol)).toEqual(['BTC', 'ETH', 'SOL'])
    expect(awaitingCall(c)).toBeNull()
    expect(scoredCall(c)?.id).toBe('e')
    const en = render('en', c)
    for (const s of ['RANGE HIGH', 'PRICE', 'RANGE LOW', 'SCORING 2/5', 'Waiting for a break', 'TO HIGH ↑', 'TO LOW ↓', 'watching', 'scoring ↓ ENTER NOW', 'ROUND', 'next break', '2/5', 'VOLUME', 'AVG 20 = 4,419.06 ETH', 'YOUR CHOICE', 'ENTER NOW', 'SCORING · 2/5 CANDLES', 'The sentence comes after 5 counted breaks', 'Counted so far: 1', 'OPEN']) expect(en, s).toContain(s)
    const tr = render('tr', c)
    for (const s of ['ARALIK TEPESİ', 'FİYAT', 'ARALIK DİBİ', 'PUAN 2/5', 'Kırılım bekleniyor', 'ÜSTE ↑', 'ALTA ↓', 'izleniyor', 'puanlanıyor ↓ HEMEN GİR', 'TUR', 'sıradaki kırılım', 'ORT 20 = 4.419,06 ETH', 'SEÇİMİN', 'Şimdiye dek sayılan: 1']) expect(tr, s).toContain(s)
  })
  it('OFFLINE: p03Izleme null → one line, no grid; a read failure → no «watching» line', () => {
    const c = sefer({ p03Izleme: null })
    expect(watchRows(c)).toBeNull()
    const en = render('en', c)
    expect(en).toContain('OFFLINE · no live price, no round opens.')
    expect(en).not.toContain('data-p03-grid')
    expect(en).not.toContain('role="tablist"')
    expect(render('tr', c)).toContain('ÇEVRİMDIŞI · canlı fiyat yok, tur açılmaz.')
    const failed = render('en', c, player('offline'))
    expect(failed).not.toContain('WATCHING FOR A RANGE BREAK')
    expect(failed).toContain('BTCUSDT · ETHUSDT · SOLUSDT · 15M')
  })
  it('the call window, EN + TR: side · ENTRY LIMIT · countdown · level · range · avg volume · three keys; amber edge', () => {
    const r = tur({ id: 'b', karar: { yon: 1, ust: 64250.5, alt: 63010.25, seviye: 64250.5, ortHacim: 812.3 }, gorunurDurum: vis({}) })
    const c = sefer({ p03Izleme: null }, [r])
    const call = awaitingCall(c)!
    expect(call.id).toBe('b')
    const en = render('en', c)
    for (const s of ['LONG', 'BTC', 'ENTRY LIMIT', 'BREAKOUT LEVEL', '$64,250.50', 'RANGE HIGH', 'RANGE LOW', '$63,010.25', 'AVG VOLUME · 20 CANDLES', '812.3', 'ENTER NOW', 'WAIT', 'PASS', 'WAITING', '!border-gold']) expect(en, s).toContain(s)
    expect(en).toMatch(/data-p03-left="true">0:4[12]</)
    const tr = render('tr', c)
    for (const s of ['GİRİŞ SINIRI', 'KIRILIM SEVİYESİ', '$64.250,50', 'ORT. HACİM · 20 MUM', 'HEMEN GİR', 'BEKLE', 'GEÇ', 'BEKLİYOR']) expect(tr, s).toContain(s)
    // 409 WINDOW_CLOSED: the keys give way to one line (the server's word, never the local clock)
    setLang('en')
    const closed = renderToStaticMarkup(createElement(CallWindow, { round: call, callSec: 60, candlesN: 20, closed: true, busy: false, failureLine: null, onDecide: () => {} }))
    expect(closed).toContain('The decision window has closed.')
    expect(closed).not.toContain('data-p03-go')
    // the window is past its end on the local clock: still keys (only the server closes it), countdown at 0:00
    const late = renderToStaticMarkup(createElement(CallWindow, { round: { ...call, visible: vis({ sonKararMs: NOW - 5000 }) }, callSec: 60, candlesN: 20, closed: false, busy: false, failureLine: null, onDecide: () => {} }))
    expect(late).toContain('data-p03-go')
    expect(late).toContain('>0:00<')
    expect([leftText(0.4), leftText(-3), leftText(59.01)]).toEqual(['0:01', '0:00', '1:00'])
    expect([countdownClass(30), countdownClass(61), countdownClass(null)]).toEqual(['text-gold', 'text-fg', 'text-fg'])
  })
  it('a choice written but BEKLIYOR waits for the market (muted, no dot); PATHS NOT TAKEN from the server result', () => {
    const waiting = tur({ id: 'w', durum: 'BEKLIYOR', karar: { yon: -1, ust: 2510.4, alt: 2461.9, seviye: 2461.9 }, gorunurDurum: vis({ secim: 'BEKLE', puanlanan: 0 }) })
    const held = tur({ id: 'h', sira: 0, durum: 'KAPANDI', sembol: 'SOLUSDT', sonuc: { tuttu: true, secim: 'GEC', karsiOlgu: { netP1x: 260 } } })
    const back = tur({ id: 'k', sira: -1, durum: 'KAPANDI', sembol: 'BTCUSDT', sonuc: { tuttu: false, secim: 'YOK', karsiOlgu: { netP1x: -583 } } })
    const c = sefer({ p03Izleme: null }, [back, held, waiting])
    expect(awaitingCall(c)).toBeNull()
    expect(scoredCall(c)?.id).toBe('w')
    const en = render('en', c)
    expect(en).toContain('YOUR CHOICE')
    expect(en).not.toMatch(/border-amber text-amber[^"]*"><span aria-hidden="true" class="h-1.5/)
    for (const s of ['PATHS NOT TAKEN', 'HAD YOU ENTERED AT THE BREAK', 'SOLUSDT · PASS', 'HELD', '+$2.60', 'BTCUSDT · NO CHOICE · NOT COUNTED', 'FELL BACK', '-$5.83']) expect(en, s).toContain(s)
    const tr = render('tr', c)
    for (const s of ['SEÇMEDİKLERİN', 'KIRILIMDA GİRSEYDİN', 'SOLUSDT · GEÇ', 'TUTTU', 'GERİ DÖNDÜ']) expect(tr, s).toContain(s)
    // the sentence came → the waiting character line drops
    expect(render('en', sefer({ p03Izleme: null, araKarne: { cumle: [{ anahtar: 'train:p03.cumle.x', degerler: {} }] } }))).not.toContain('Counted so far')
  })
  it('the scorecard section: the triple (X29), the ledger, the paths not taken — the server numbers, EN + TR', () => {
    const f = fixture()
    if (!f) return notMeasured('no fixture')
    const k = f.karneler.bes!
    const html = (l: 'en' | 'tr', c: Campaign, card: Raw) => (setLang(l), renderToStaticMarkup(createElement(P03Scorecard, { lesson: lesson(), campaign: c, scorecard: card })))
    const done = sefer({ durum: 'BITTI' })
    const en = html('en', done, k)
    for (const s of ['BREAKS', '>5<', 'HELD', '>2<', 'FELL BACK', '>3<', 'Your breakout ledger', 'CHOICE', 'NET P&amp;L', 'ENTER NOW', 'WAIT', 'PASS', 'NO CHOICE', '-$5.83', 'FEE · $6.00', 'GROSS → NET', '+$0.17 → -$5.83', 'Choices you did not take', 'WAIT CHECK BLOCKED', 'PASSED, IF ENTERED · NET', '+$2.60 (1)', 'VOID · NO DATA']) expect(en, s).toContain(s)
    const tr = html('tr', done, k)
    for (const s of ['KIRILIM', 'TUTTU', 'GERİ DÖNDÜ', 'Kırılım defterin', 'SEÇİM', 'NET K/Z', 'HEMEN GİR', 'SEÇİLMEDİ', 'ÜCRET · $6,00', 'BRÜT → NET', 'Seçmediklerin', 'GEÇTİKLERİN, GİRSEYDİN · NET']) expect(tr, s).toContain(s)
    // X29: the campaign runs and no sentence yet → «—» ×3
    const running = html('en', sefer({}), k)
    expect(running).not.toMatch(/text-fg">5</)
    expect(triple(5, 2, 3, true, false, 'en')).toEqual({ breaks: '—', held: '—', fellBack: '—' })
    // no trade → no fee and no gross → net (honest «—»)
    const empty = html('en', done, f.karneler.bos!)
    expect(empty).toContain('FEE · —')
  })
  it('another `cagri` lesson is the honest skeleton (iOS oynanirMi, sk_train_guard T7c)', () => {
    expect(playsHere('P16')).toBe(false)
    expect(render('en', sefer({}), player(), 'P16')).toContain('data-train-pattern-skeleton')
  })
})

// ── B4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('B4 doctrine', () => {
  it('no request, no literal colour, one chart; distance/range arithmetic only in the pure layer', () => {
    for (const f of ['Breakout.tsx', 'BreakoutParts.tsx']) {
      const s = read(`src/screens/train/patterns/${f}`)
      expect(s, f).not.toMatch(/apiGet|apiPost|fetch\(|\/sk\/train|\/market\/|createChart|#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    const view = read('src/screens/train/patterns/Breakout.tsx')
    expect(view.match(/<TrainChart /g)).toHaveLength(1)
    // the view never subtracts the server's prices (KARAR 61): no `ust - …`, `price * …`, `/ 100`
    expect(view).not.toMatch(/(\.top|\.bottom|\.price|ust|alt|seviye)\)?\s*[-+*/]\s*[\w(]|\/\s*100\b/)
    // the window is not locked by the local clock: the keys hang on `busy` and the server's 409 only
    expect(view).toMatch(/disabled=\{busy\} onClick=\{\(\) => onDecide\(GO\)\}/)
    expect(view).not.toMatch(/disabled=\{[^}]*left/)
  })
})
