// Web W-2 (Blok 580): P05 plays in the browser — iOS SKKalipTpSlTur's P05 kip and SKP05Parcalari's twin; and the 429 line.
//   Q1 the pure presenter against the iOS guard's OWN table (tools/numbers/sk_p05_sunum_546_guard.py GIRDI → BEKLENEN):
//      threshold · meters · badge · key · live trail · static trail · replay request · replay candle · lines · exit · place · note
//   Q2 the Server: P05's constants pick the P05 kip and it plays; the decision body is `{secim: gir | birak}`; every P05 vector
//      record (tests/sk/train/vektorler/p05.json) gives its static trail, replay lines, exit role and a replay request that
//      reaches the exit candle
//   Q3 the drawn states, EN + TR, from Server-shaped answers: waiting (meters through the generated reader; null → OFFLINE),
//      the flag window (ENTRY LIMIT · SIGNAL CLOSE · if you entered now · GO / SKIP; no fresh price → locked), the scorecard
//   Q4 the three new trainScreen lines are byte-equal to iOS (approved there): 429, «no candles yet», «you»; P01's 429 line
//   Q5 doctrine: the kip never reads the name; the replay reads klines through api/sk; no literal colour; one chart engine
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail, type Round } from '../src/api/train'
import { readVisible } from '../src/api/train/tp-sl-tur'
import { tpSlKip, tpSlPlayable } from '../src/screens/train/patterns/tp-sl-tur/kip'
import { FlagWindow, lastReplay, meterRows, phaseOfRound } from '../src/screens/train/patterns/tp-sl-tur/P05'
import { P05Scorecard, THRESHOLD_MARK, badgeRole, candlePlace, exitRole, liveTrail, markRole, meters, offlineOf, p05Badge, p05Key, phaseOf, replayCandle, replayLines, replayNote, replayRequest, staticTrail, type MoveTrailData, type P05Badge } from '../src/screens/train/patterns/tp-sl-tur/P05Parts'
import { PreviewRows } from '../src/screens/train/patterns/tp-sl-tur/P01'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'ad621233' // iOS origin/sk with X198 (Blok 580 was f6cc6510)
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
const notMeasured = (why: string) => void process.stderr.write(`w-train-p05: NOT MEASURED - ${why}\n`)
const r4 = (x: number) => Math.round(x * 10_000) / 10_000
const j = (x: number | null) => (x == null ? null : r4(x))

afterAll(() => setLang('en'))

// ── Q1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Dict = Record<string, unknown>
function guardTables(): { g: Record<string, Dict[] | unknown[][]>; b: Record<string, unknown> } | null {
  const src = git(IOS, IOS_REF, 'tools/numbers/sk_p05_sunum_546_guard.py')
  if (src === null) return null
  const iv = /\nIV = ([\d_.]+)\n/.exec(src)?.[1]
  const m = /\nGIRDI = \{[\s\S]*?\nBEKLENEN = \{[\s\S]*?\n\}\n/.exec(src)
  if (!iv || !m) throw new Error('sk_p05_sunum_546_guard.py: IV / GIRDI … BEKLENEN block not found')
  const out = execFileSync('python3', ['-I', '-c', `import json\nIV = ${iv}\n${m[0]}\nprint(json.dumps({"g": GIRDI, "b": BEKLENEN}))`], { encoding: 'utf8' })
  return JSON.parse(out)
}
const badgeRow = (b: P05Badge) => (b.kind === 'hareket' ? ['hareket', b.long, b.symbol, badgeRole(b)] : [b.kind, badgeRole(b)])
const trailRow = (t: MoveTrailData | null) =>
  t && { dolgu: j(t.fill), isaretler: t.marks.map((m) => [m.kind, r4(m.place), m.label.kind === 'yok' ? 'yok' : [m.label.kind, r4(m.label.value)], markRole(m.kind)]) }
const n = (v: unknown) => (typeof v === 'number' ? v : null)

describe('Q1 the pure presenter = the iOS 546 guard table', () => {
  it(`every case (iOS ${IOS_REF})`, () => {
    const t = guardTables()
    if (!t) return notMeasured(`no 546 guard at ${IOS} @ ${IOS_REF}`)
    const b = t.b as Record<string, unknown[]>
    const got: Record<string, unknown> = {}
    got.esik = r4(THRESHOLD_MARK)
    got.olcer = (t.g.olcer as Dict[]).map((v) =>
      meters(v.semboller as string[], (v.satirlar as Array<[string, number, number, boolean, boolean]> | null)?.map(([symbol, moveAtr, ratio, atThreshold, top]) => ({ symbol, moveAtr, ratio, atThreshold, top })) ?? null).map((m) => [m.symbol, j(m.fill), m.role, j(m.moveAtr), m.top]),
    )
    got.rozet = (t.g.rozet as Dict[]).map((v) => {
      const ph = phaseOf(v.faz as string | null)
      return badgeRow(p05Badge(v.acik as boolean, ph, offlineOf(ph, v.olcer as boolean, v.canli as boolean), v.long as boolean, v.sembol as string))
    })
    got.tus = (t.g.tus as Dict[]).map((v) => {
      const ph = phaseOf(v.faz as string | null)
      const k = p05Key(v.acik as boolean, ph, offlineOf(ph, v.olcer as boolean, v.canli as boolean), n(v.bitisMs))
      return k == null ? null : k.kind === 'bitis' || k.kind === 'geriGosterim' ? [k.kind, k.ms] : [k.kind]
    })
    got.canliIz = (t.g.canliIz as Dict[]).map((v) => trailRow(liveTrail({ long: v.long as boolean, origin: v.origin as number, flagP: v.flagP as number, now: n(v.simdi), decP: n(v.decP), bestP: n(v.enIyiP), flagAtr: n(v.isaretteAtr), nowAtr: n(v.simdiAtr) })))
    got.statikIz = (t.g.statikIz as Dict[]).map((v) => trailRow(staticTrail(n(v.pct), n(v.flagPct))))
    got.replay = (t.g.replay as number[][]).map(([o, e, iv, now]) => {
      const r = replayRequest(o!, e!, iv!, now!)
      return r && [r.startMs, r.limit]
    })
    got.mumu = (t.g.mumu as number[][]).map(([a, e]) => replayCandle(a!, e!))
    got.cizgi = (t.g.cizgi as Dict[]).map((v) => replayLines(v.mode as string, v.origin as number, n(v.decP), n(v.tp)).map((l) => [l.title, r4(l.price), l.role, l.style]))
    got.cikis = (t.g.cikis as Array<[string, number | null]>).map(([mode, net]) => exitRole(mode, net))
    got.konum = (t.g.konum as Dict[]).map((v) => j(candlePlace(v.t as number, v.acilislar as number[], v.aralik as number)))
    got.not = (t.g.not as Array<[boolean, number | null]>).map(([e, s]) => replayNote(e, s))
    let cases = 0
    for (const [k, want] of Object.entries(b)) {
      if (Array.isArray(want)) want.forEach((w, i) => (cases++, expect((got[k] as unknown[])[i], `${k}[${i}]`).toEqual(w)))
      else expect(got[k], k).toEqual(want)
    }
    expect(cases).toBe(66)
  })
})

// ── Q2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Kayit = { mode: string; origin: number; originT: number; exitT: number; exitP: number | null; decP?: number; tp?: number; pct?: number; flagPct?: number; flagT: number; dir: number }
describe('Q2 the Server', () => {
  it(`P05's constants pick the P05 kip and it plays; the body is {secim} (Server ${SOURCE.server.commit.slice(0, 8)})`, () => {
    const t = git(SERVER, SOURCE.server.commit, 'src/content/sk/train/dersler/p05.json')
    const src = git(SERVER, SOURCE.server.commit, 'src/features/sk-train/kalip/tp-sl-tur.ts')
    if (!t || !src) return notMeasured('no p05.json / tp-sl-tur.ts')
    const l = JSON.parse(t) as { durum: string; sabitler: Record<string, { deger: number | string; kaynakIzi: string }> }
    const c = Object.fromEntries(Object.entries(l.sabitler).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }]))
    expect(tpSlKip(c)?.kind).toBe('p05')
    expect(tpSlPlayable(c)).toBe(true)
    expect(l.durum).toBe('yayinda')
    expect(src).toMatch(/P05OyuncuKarariSemasi = z\.object\(\{ secim: z\.enum\(\['gir', 'birak'\]\) \}\)\.strict\(\)/)
    const view = read('src/screens/train/patterns/tp-sl-tur/P05.tsx')
    expect(view).toMatch(/const SKIP = 'birak'\nconst GO = 'gir'/)
    expect(view).toMatch(/player\.decide\(r\.id, \{ secim: choice \}\)/)
  })
  it('every P05 vector record: static trail, replay lines, exit role, a replay request reaching the exit', () => {
    const raw = git(SERVER, SOURCE.server.commit, 'tests/sk/train/vektorler/p05.json')
    if (!raw) return notMeasured('no p05 vectors')
    const v = JSON.parse(raw) as { vakalar: Array<{ ad: string; beklenen: { kayit: Kayit; kapanis?: { net: number } } }> }
    expect(v.vakalar.length).toBe(7)
    const IVMS = 900_000
    for (const x of v.vakalar) {
      const k = x.beklenen.kayit
      const st = staticTrail(k.pct ?? null, k.flagPct ?? null)
      if (k.pct == null) expect(st, x.ad).toBeNull()
      else {
        expect(st!.marks.map((m) => m.kind), x.ad).toEqual(['bas', 'isaret', 'sen', 'zirve'])
        expect(st!.fill, x.ad).toBeCloseTo(Math.min(100, Math.max(0, k.pct)) / 100, 12)
      }
      const lines = replayLines(k.mode, k.origin, k.decP ?? null, k.tp ?? null).map((l) => l.title)
      expect(lines, x.ad).toEqual(k.mode === 'enter' ? ['bas', 'giris', 'tp'] : k.mode === 'pass' ? ['bas', 'birak'] : ['bas'])
      const req = replayRequest(k.originT, k.exitT, IVMS, k.exitT + 3_600_000)!
      expect(req.startMs + req.limit * IVMS, x.ad).toBeGreaterThan(k.exitT)
      expect(req.startMs, x.ad).toBeLessThanOrEqual(k.originT - 4 * IVMS + IVMS)
    }
    expect(exitRole('enter', -1)).toBe('zarar')
  })
})

// ── Q3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const sefer = (extra: Record<string, unknown>, turlar: unknown[] = []): Campaign =>
  parseCampaign({ id: 'c5', dersId: 'P05', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, turlar, karne: null, araKarne: null, siradakiTur: '2026-11-13T06:00:00.000Z', ...extra })!
describe('Q3 the drawn states', () => {
  it('waiting: the meters through the generated reader; null or absent → OFFLINE and the locked key', () => {
    const rows = [
      { sembol: 'BTCUSDT', hareketAtr: 2.1, oran: 0.84, yon: 'LONG', esikteMi: false, ust: false },
      { sembol: 'ETHUSDT', hareketAtr: 3.0, oran: 1.2, yon: 'SHORT', esikteMi: true, ust: true },
      { sembol: 'SOLUSDT', hareketAtr: 0.5, oran: 0.2, yon: 'LONG', esikteMi: false, ust: false },
    ]
    const c = sefer({ p05Olcer: rows })
    expect(meterRows(c)?.map((r) => r.symbol)).toEqual(['BTCUSDT', 'ETHUSDT', 'SOLUSDT'])
    expect(meters(['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], meterRows(c)).map((m) => m.role)).toEqual(['veri', 'amber', 'veri'])
    for (const off of [sefer({ p05Olcer: null }), sefer({})]) {
      expect(meterRows(off)).toBeNull()
      expect(offlineOf(null, meterRows(off) != null, false)).toBe(true)
      expect(p05Key(true, null, true, null)).toEqual({ kind: 'cevrimdisi' })
    }
  })
  it('the flag window, EN + TR: ENTRY LIMIT · SIGNAL CLOSE · ATR · if you entered now · GO / SKIP; locked → no keys', () => {
    const flag = { sembol: 'BTCUSDT', dir: -1, atr: 173.66, th: 2.5, origin: 83620.01, originT: 1790641800000, flagT: 1790643600000, flagP: 83185.69 }
    const g = readVisible({
      ders: 'P05', faz: 'isaret', sembol: 'BTCUSDT', yon: 'SHORT', atr: 173.66, giris: null, girisMs: null, tp: null, sl: null, bitisMs: null, pencereBitisMs: 1790644500000, baslangic: 83620.01,
      iz: { originT: 1790641800000, origin: 83620.01, flagT: 1790643600000, flagP: 83185.69, decT: null, decP: null, enIyiP: 83183 },
      plan: null,
      canli: { fiyat: 83141.34, zamanMs: 1790643620999, acik: null, simdiGirersen: { delayS: 20.999, delayC: 0, pastATR: 0.256, stopATR: 2.756, chase: false, pct: 56.7, stopIsaretteAtr: 2.5, riskP1x: 776, ucretP1x: 166 }, birakSonrasiAtr: null },
      iv: null, ucretOrani: null, kapatIstegiMs: null, olay: null,
    })
    expect(g).not.toBeNull()
    const round: Round = { id: 't1', seq: 1, pattern: 'tp-sl-tur', state: 'BEKLIYOR', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P05', isaret: flag }, result: null, netP1x: null, feeP1x: 0, createdAt: 'x', closedAt: null, fills: [], visible: g }
    expect(phaseOfRound(round, g)).toBe('isaret')
    const html = (l: 'en' | 'tr', locked = false) => (setLang(l), renderToStaticMarkup(createElement(FlagWindow, { round, flag, visible: g, atrN: 14, locked, busy: false, long: false, onDecide: () => {} })))
    const en = html('en')
    for (const s of ['SHORT', 'BTCUSDT', 'ENTRY LIMIT', 'SIGNAL CLOSE', '$83,185.69', 'ATR · 14 CANDLES', 'ENTRY DELAY', '0:20', 'STOP AT FLAG', '2.5x ATR', 'STOP NOW', '2.76x ATR', 'AT RISK NOW', '$7.76', 'FEE · $1.66', 'OPEN SHORT', 'SKIP']) expect(en, s).toContain(s)
    const tr = html('tr')
    for (const s of ['GİRİŞ SINIRI', 'SİNYAL KAPANIŞI', 'GİRİŞ GECİKMESİ', 'İŞARETTE STOP', 'ŞİMDİ STOP', 'ŞİMDİ RİSK', 'SHORT AÇ']) expect(tr, s).toContain(s)
    const locked = html('en', true)
    expect(locked).not.toContain('OPEN SHORT')
    expect(locked).not.toContain('SKIP')
    // no fresh price: the entry delay block is the one OFFLINE line
    setLang('en')
    const off = renderToStaticMarkup(createElement(FlagWindow, { round, flag, visible: { ...g!, canli: null }, atrN: 14, locked: true, busy: false, long: false, onDecide: () => {} }))
    expect(off).toContain('OFFLINE · no live price')
  })
  it('a closed P05 round is replayed; the scorecard section draws the server numbers, EN + TR', () => {
    const closed = { id: 'k', sira: 1, kalip: 'tp-sl-tur', durum: 'KAPANDI', sembol: 'BTCUSDT', aralik: '15m', karar: {}, sonuc: { ders: 'P05', mode: 'enter', originT: 1, exitT: 2 }, netP1x: -500, ucretP1x: 100, olusturuldu: 'x', kapandi: 'y', dolumlar: [] }
    expect(lastReplay(sefer({}, [closed]))?.id).toBe('k')
    expect(lastReplay(sefer({}, [{ ...closed, sonuc: { ders: 'P01' } }]))).toBeNull()
    const k = { n: 4, past: 1.32, delay: 167.749, stop: 3.82, brutP1x: -438, ucretP1x: 799, netP1x: -1237, basaBas: { p: 0.2, x: 1.15 }, early: { n: 2, win: 2, R: 0.25, stop: 2.75 }, late: { n: 2, win: 0, R: -0.55, stop: 4.89 } }
    const lesson = { id: 'P05', pattern: 'tp-sl-tur' } as LessonDetail
    const html = (l: 'en' | 'tr') => (setLang(l), renderToStaticMarkup(createElement(P05Scorecard, { lesson, campaign: sefer({}), scorecard: k })))
    const en = html('en')
    for (const s of ['Late entry · your numbers', 'ENTRIES', 'AVG PAST FLAG', '1.3x ATR', 'AVG DELAY', '2:47', 'AVG STOP', '3.8x ATR', 'GROSS', '-$4.38', 'FEE · $7.99', 'NET', '-$12.37', 'BREAK-EVEN · AVG', 'NEAR FLAG', 'CHASING', 'GREEN', 'AVG NET R', '0.25R', '-0.55R', 'AVG STOP ATR', '4.9x']) expect(en, s).toContain(s)
    const tr = html('tr')
    for (const s of ['Geç giriş · senin sayıların', 'ORT. İŞARET ÖTESİ', 'YAKIN', 'KOVALAMA', '0,25R']) expect(tr, s).toContain(s)
  })
})

// ── Q4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Q4 the new trainScreen lines are iOS bytes', () => {
  it('429 · no candles yet · you (EN + TR, iOS Localizable)', () => {
    const strings = (l: string) => git(IOS, IOS_REF, `CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
    const [en, tr] = [strings('en'), strings('tr')]
    if (!en || !tr) return notMeasured('no iOS Localizable.strings')
    const line = (s: string, k: string) => new RegExp(`^"${k.replace(/\./g, '\\.')}" = "(.*)";$`, 'm').exec(s)?.[1]
    const pairs: Record<string, string> = { rateLimited: 'errors.backend.rateLimited', replayEmpty: 'sk.m3.piyasa.grafik.bos', you: 'sk.m3.piyasa.sen' }
    for (const [lang, src] of [['en', en], ['tr', tr]] as const) {
      const web = JSON.parse(read(`src/i18n/${lang}/trainScreen.json`)) as Record<string, string>
      for (const [k, ios] of Object.entries(pairs)) expect(web[k], `${lang} ${k}`).toBe(line(src, ios))
    }
  })
  it('P01: a 429 preview draws its line (the key still starts, iOS `.sinirli`)', () => {
    for (const [l, s] of [['en', 'Too many attempts. Give it a minute and try again.'], ['tr', 'Çok fazla deneme oldu. Bir dakika bekle, tekrar dene.']] as const) {
      setLang(l)
      expect(renderToStaticMarkup(createElement(PreviewRows, { preview: null, failure: null, limited: true, tpKat: 1, slKat: 1, step: 0.25, atrN: 14 }))).toContain(s)
    }
  })
})

// ── Q5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Q5 doctrine', () => {
  it('no name read, klines through api/sk, no literal colour, one chart engine', () => {
    for (const f of ['P05.tsx', 'P05Parts.tsx', 'shared.tsx']) {
      const s = read(`src/screens/train/patterns/tp-sl-tur/${f}`)
      expect(s, f).not.toMatch(/apiGet|apiPost|\/sk\/train|\/market\/|createChart|#[0-9a-fA-F]{3,8}\b|rgba?\(|['"]P05['"]\s*\)/)
    }
    expect(read('src/screens/train/patterns/tp-sl-tur/P05Parts.tsx')).toMatch(/import \{ fetchKlines \} from '..\/..\/..\/..\/api\/sk'/)
    expect(read('src/screens/train/patterns/tp-sl-tur/P05.tsx').match(/<TrainChart /g)).toHaveLength(1)
  })
})
