// W-10 · P10 `ikili` «Correlation: moving together» (web twin of iOS SKKalipIkili · SKP10Parcalari, I-P10a; pilot P10-Y014
// frames 1-3; frames 4-5 = I-P10b, SCORECARD_SECTIONS.P10 stays null).
//   T1 the pure layer (patterns/BinaryParts.tsx) answers iOS's probe `sk_p10_tahmin_probe.swift` assertion by assertion.
//      The probe writes Swift assertions, not a table: they are transcribed here, and the probe's main, the t9 model
//      probe's main, iOS's P10-SAF block, SKP10Sunum, the P10 parts, the P10 model block, SKKalipIkili and
//      SKP10KarneSunum.saatMetni are pinned by sha at the iOS ref - iOS changes a case or a rule -> red, re-transcribe.
//   T1b the model (iOS SKTrainIkiliOnizlemeDTO / SKTrainIkiliGorunurDurumu, t9 probe) on iOS's OWN fixture
//      `sk_p10_t9_fikstur.json`: field by field = the raw sample; iOS's refusals (unknown st / bolge / eksikSeri -> the
//      WHOLE state null; an unknown lock reason -> 'unknown', the preview stays).
//   T1c the answers (iOS SKTrainHatasi.sinifla + dersle, t9 `hata` cases in the ikili lesson) through trainFailure /
//      refusalOf -> the P10 answer line.
//   T1d the contract (t9 `sozlesme`): every query / lock body the web builds for A_SYMS x B_SYMS x the steps passes the
//      generated Server readers (IkiliOnizlemeSorgusu · IkiliKararGovdesi, strict).
//   T2 the Server (SK_SERVER_DIR @ SK_SERVER_REF): lesson P10 is `ikili` and `denetimli` (K3: written, not playable);
//      the constants the view reads; the lists = the Server's; the slider limit = `adimSiniri`; the P10 vector exists.
//   T3 the words: every `p10.*` / `hata.*` key the view says is the iOS EN + TR byte.
//   T4 doctrine: no fetch, no literal colour, no chart library, no client correlation; the preview call + its rhythm.
//   T5 drawn states (server-rendered markup) EN + TR from the Server fixture (karne/web/w-10, the Server's own functions on
//      real daily closes) and the iOS fixture.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { trainFailure } from '../src/api/train'
import { readDecision, readPreviewQuery } from '../src/api/train/ikili'
import { refusalOf } from '../src/store/sunucu/train'
import { BinaryView, WAIT_REFRESH_SEC, lessonSetup, type BinaryViewProps } from '../src/screens/train/patterns/Binary'
import {
  LOCK_REASONS,
  MISSING,
  REFUSALS,
  STATES,
  ZONES,
  appWords,
  badgeCoin,
  clock,
  coin,
  counterCells,
  focus,
  list,
  lockBody,
  lockClock,
  missingText,
  newResults,
  pairText,
  previewQuery,
  priceLine,
  readPreview,
  readVisible,
  reason,
  reasonText,
  refreshWaitSec,
  refusalText,
  rText,
  scalePos,
  sound,
  stepLimit,
  stripCount,
  stripPair,
  trace,
  utcDate,
  verticals,
  windowRange,
  windows,
  zoneRole,
  zoneSpan,
  type Guess,
  type Preview,
  type Visible,
} from '../src/screens/train/patterns/BinaryParts'
import { playablePattern } from '../src/screens/train/parts'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// X329: the iOS default was the moving origin/sk; iOS X252 30561428 (KARAR 97 Ek 1: SKKalipIkili.rozetDurumu — the pair
// price on screen → LAST TRADE, OFFLINE first, on its way → connecting, no pair → no word) landed on iOS only, so the
// SKKalipIkili pin went red on the web base 6148e2ec. The web is the twin of the transcribed iOS commit dc887141; the X252
// web twin is open parity work (queue X252 «web + RN paritesi açık»). Re-transcribe → move this pin.
// X334 twin landed: the web mirrors iOS 727bfc7a (X302 + X252 + X275); the pin moved there.
// X334: iOS 727bfc7a carries X252 30561428 (P10 badge: OFFLINE first · LAST TRADE over the preview number) — web twin landed.
const REF = process.env.SK_IOS_P10_REF ?? '727bfc7a'
const SREF = process.env.SK_SERVER_REF ?? 'origin/sk'
const show = (dir: string, ref: string, path: string): string => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${dir} ${ref}:${path} cannot be read - the pin cannot be measured`)
  }
}
const git = (p: string) => show(IOS, REF, p)
const server = (p: string) => show(SERVER, SREF, p)
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

const PROBE = git('tools/numbers/sk_p10_tahmin_probe.swift')
const T9 = git('tools/numbers/sk_p10_t9_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP10Parcalari.swift')
const MODELS = git('CryptoHighway/SK/Train/SKTrainModelleri.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipIkili.swift')
const KARNE = git('CryptoHighway/SK/Train/SKP10Karnesi.swift')
type Sample = { ad: string; yanit: Record<string, unknown> }
type Answer = { ad: string; status: number; govde: { code: string; details?: Record<string, unknown> }; beklenen: string; dersle?: Record<string, string> }
const FIX = JSON.parse(git('tools/numbers/sk_p10_t9_fikstur.json')) as { onizleme: Sample[]; gorunurDurum: Sample[]; hata: Answer[]; sozlesme: { A_SYMS: string; B_SYMS: string; pariteGirdisi: string[]; adimlar: number[]; pencereMs: number } }
const rawPre = (ad: string) => FIX.onizleme.find((o) => o.ad === ad)!.yanit
const rawVis = (ad: string) => FIX.gorunurDurum.find((o) => o.ad === ad)!.yanit
const EN = appWords('en')
const TR = appWords('tr')
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

// The probe's own builders (sk_p10_tahmin_probe.swift `onizleme` / `tahmin` / `gorunur` / `th`).
const onizleme = (a: string, b: string, kilitAcik: boolean, neden: string | null) =>
  readPreview({ kalip: 'ikili', a, b, pencereMs: 1793836800000, okunduMs: 1793883720000, seri: null, eksik: null, kilitAcik, neden, canli: { a: null, b: null } })
const tahmin = (id: string, n: number, st: string, isabet: boolean | null): Guess => {
  const j: Record<string, unknown> = { id, n, a: 'BTC', b: 'ETH', pencereMs: 1, kilitMs: 2, tahminAdim: 4, tahmin: 0.2, deneme: 1, st, olcum: null, bolge: null, tahminBolge: 'GEVSEK', isabet, fark: null, eksikSeri: null, olay: null }
  if (st === 'void') j.eksikSeri = 'b'
  const g = readVisible({ tahminler: [j], sayac: { olculen: 0, boyu: 5, isabet: 0, sonCift: null, sonOlcum: null }, turYeri: null, canli: null })
  return g!.tahminler[0]!
}
const th = (id: string, n: number, a: string, b: string) => ({ id, n, a, b, pencereMs: 1, kilitMs: 2, tahminAdim: 4, tahmin: 0.2, deneme: 1, st: 'bekliyor', olcum: null, bolge: null, tahminBolge: 'GEVSEK', isabet: null, fark: null, eksikSeri: null, olay: null })
const gorunur = (ts: unknown[], sonCift: unknown) => readVisible({ tahminler: ts, sayac: { olculen: 1, boyu: 5, isabet: 0, sonCift, sonOlcum: null }, turYeri: null, canli: null })

describe(`T1 the pure layer = iOS probe sk_p10_tahmin_probe (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref (iOS changed a case or a rule -> re-transcribe)', () => {
    expect(sha12(PROBE.slice(PROBE.indexOf('static func main()')))).toBe('cc5add71bb88')
    expect(sha12(T9.slice(T9.indexOf('static func main()')))).toBe('b2e2ed622aab')
    expect(sha12(/\/\/ P10-SAF:BAS\n([\s\S]*?)\/\/ P10-SAF:SON/.exec(PARTS)![1]!)).toBe('e891c13519c0')
    const s = PARTS.indexOf('enum SKP10Sunum {')
    expect(sha12(PARTS.slice(s, PARTS.indexOf('// MARK: - Kare 1', s)))).toBe('915c8cf2e16f')
    expect(sha12(PARTS.slice(PARTS.indexOf('// MARK: - Kare 1')))).toBe('b31137a86c4f')
    const a = MODELS.indexOf('// MARK: - ikili (P10)')
    expect(sha12(MODELS.slice(a, MODELS.indexOf('// MARK: - ', a + 10)))).toBe('67a2cf941968')
    expect(sha12(KALIP)).toBe('d0e9770c1194')
    const k = KARNE.indexOf('static func saatMetni(')
    expect(sha12(KARNE.slice(k, KARNE.indexOf('\n    }\n', k) + 7))).toBe('3a2134e03c90')
  })
  const tam = onizleme('BTC', 'ETH', true, null)!
  it('the preview sample decodes', () => expect(tam).not.toBeNull())
  it('in-between state order (the first that holds)', () => {
    expect(reason(null, 'ETH', tam, true, true, true)).toEqual({ kind: 'noPair' })
    expect(reason('BTC', 'BTC', tam, true, true, true)).toEqual({ kind: 'gate', neden: 'AYNI_COIN' })
    expect(reason('BTC', 'ETH', tam, true, true, true)).toEqual({ kind: 'gate', neden: 'OFFLINE' })
    expect(reason('BTC', 'ETH', tam, false, true, true)).toEqual({ kind: 'gate', neden: 'BEKLEYEN_VAR' })
    expect(reason('BTC', 'SOL', tam, false, false, true)).toEqual({ kind: 'loading' })
    expect(reason('BTC', 'ETH', null, false, false, true)).toEqual({ kind: 'loading' })
    expect(reason('BTC', 'ETH', onizleme('BTC', 'ETH', false, 'TUR_DOLU'), false, false, true)).toEqual({ kind: 'gate', neden: 'TUR_DOLU' })
    expect(reason('BTC', 'ETH', tam, false, false, false)).toEqual({ kind: 'untouched' })
    expect(reason('BTC', 'ETH', tam, false, false, true)).toBeNull()
  })
  it('lock body: whole step + the preview window, 4 keys; gate closed -> none; the coin code (USDT cut)', () => {
    const g = lockBody('BTC', 'ETH', tam, -7, null)
    expect(g).toEqual({ a: 'BTC', b: 'ETH', pencereMs: 1793836800000, tahminAdim: -7 })
    expect(Object.keys(g!)).toHaveLength(4)
    expect(lockBody('BTC', 'ETH', tam, -7, { kind: 'untouched' })).toBeNull()
    expect(lockBody('BTCUSDT', 'ETH', tam, 0, null)?.a).toBe('BTC')
  })
  it('lists: spaces + USDT + empty item; windows sorted, no repeat', () => {
    expect(list('BTC, ETH,SOLUSDT,')).toEqual(['BTC', 'ETH', 'SOL'])
    expect(windows('120,15,30,90,15')).toEqual([15, 30, 90, 120])
  })
  it('verticals 15/30/90 = t[n-w], 120 not; a window past a short series not; the longest never (left edge)', () => {
    const t = Array.from({ length: 120 }, (_, i) => i * 86_400_000)
    const d = verticals(t, [15, 30, 90, 120])
    expect(d.map((x) => x.day)).toEqual([15, 30, 90])
    expect(d.map((x) => x.timeMs)).toEqual([t[105], t[90], t[30]])
    expect(verticals(t.slice(0, 20), [15, 30, 90, 120]).map((x) => x.day)).toEqual([15])
    expect(verticals(Array.from({ length: 130 }, (_, i) => i), [15, 30, 90, 120]).map((x) => x.day)).toEqual([15, 30, 90])
  })
  it('the window 2026-07-08 -> 2026-11-04 (UTC); the clock hh:mm on the zone', () => {
    const p = windowRange(1793836800000, 120, 86_400_000)
    expect([utcDate(p.startMs), utcDate(p.endMs)]).toEqual(['2026-07-08', '2026-11-04'])
    expect(clock(1793883720000, 'Europe/Istanbul')).toBe('16:02')
  })
  it('the scale position is bounded', () => {
    expect([scalePos(-1), scalePos(1), scalePos(0.5), scalePos(3)]).toEqual([0, 1, 0.75, 1])
  })
  it('events: none on opening; waiting -> measured once; no bell on an instant measure; sounds; focus; repeated id', () => {
    const bek = tahmin('t1', 1, 'bekliyor', null)
    const olc = tahmin('t1', 1, 'olculdu', true)
    const vd = tahmin('t2', 2, 'void', null)
    expect(newResults(null, [olc])).toEqual([])
    expect(newResults({ t1: 'bekliyor' }, [olc]).map((x) => x.id)).toEqual(['t1'])
    expect(newResults({ t1: 'olculdu' }, [olc])).toEqual([])
    expect([sound(olc), sound(tahmin('t3', 3, 'olculdu', false)), sound(vd)]).toEqual(['win', 'loss', 'dismiss'])
    expect(focus([bek, vd])?.id).toBe('t2')
    expect(trace([bek, olc])).toEqual({ t1: 'olculdu' })
  })
  const iki = gorunur([th('t1', 1, 'BTC', 'ETH'), th('t3', 3, 'SOL', 'PAXG'), th('t2', 2, 'JUP', 'BTC')], { a: 'BTC', b: 'ETH' })
  it('P10 KUYRUK K2: the strip pair = the latest lock (not the array first / last); else the server last pair; else none', () => {
    expect(iki).not.toBeNull()
    expect(stripPair(iki)).toEqual({ a: 'SOL', b: 'PAXG' })
    expect(stripPair(gorunur([], { a: 'ETH', b: 'PAXG' }))).toEqual({ a: 'ETH', b: 'PAXG' })
    expect([stripPair(gorunur([], null)), stripPair(null)]).toEqual([null, null])
  })
  it('P10 KUYRUK K14: the badge coin = the focus pair a; else the last pair a; else null', () => {
    expect(badgeCoin(iki)).toBe('SOL')
    expect(badgeCoin(gorunur([], { a: 'ETH', b: 'PAXG' }))).toBe('ETH')
    expect([badgeCoin(gorunur([], null)), badgeCoin(null)]).toEqual([null, null])
  })
  it('P10 KUYRUK K7: the slider limit = round(1/STEP); an invalid STEP -> 0', () => {
    expect([stepLimit(0.05), stepLimit(0.1), stepLimit(0.25)]).toEqual([20, 10, 4])
    expect([stepLimit(0.051), stepLimit(0.07)]).toEqual([20, 14])
    expect([stepLimit(1 / 3), stepLimit(0), stepLimit(-0.05), stepLimit(Number.NaN)]).toEqual([3, 0, 0, 0])
  })
  it('TF 2015 T1: the strip count = the server olculen / boyu; no round 0 / ROUND; unreadable -> null', () => {
    expect(stripCount(iki, true, 9)).toEqual({ n: iki!.sayac.olculen, of: 5 })
    expect(stripCount(null, false, 5)).toEqual({ n: 0, of: 5 })
    expect(stripCount(null, true, 5)).toBeNull()
    expect(stripCount(null, false, null)).toBeNull()
  })
  it('TF 2015 T3: one price line for the chosen pair; an unread coin «—»; no pair -> none', () => {
    const bic = (n: number) => `$${Math.trunc(n)}`
    expect(priceLine('BTC', 'PAXG', { BTC: 76099, PAXG: 4057, ETH: 2237 }, bic)).toBe('BTC $76099 · PAXG $4057')
    expect(priceLine('BTC', 'JUP', { BTC: 76099 }, bic)).toBe('BTC $76099 · JUP —')
    expect(priceLine('BTC', null, { BTC: 1 }, bic)).toBeNull()
  })
  // Web-only edges the probe leaves to the Swift types (mutation fodder).
  it('edges: an unknown server reason stays closed with no line; equal n keeps the first focus; the preview rhythm', () => {
    const u = reason('BTC', 'ETH', { ...tam, neden: 'unknown', kilitAcik: false }, false, false, true)
    expect(u).toEqual({ kind: 'loading' })
    expect(reasonText({ kind: 'gate', neden: 'unknown' }, EN)).toBeNull()
    const x = tahmin('x', 2, 'bekliyor', null)
    const y = tahmin('y', 2, 'bekliyor', null)
    expect(focus([x, y])?.id).toBe('x')
    expect(focus([])).toBeNull()
    expect(refreshWaitSec(1_000_000, 86_400_000, 1_000_000 + 86_400_000 - 1_000)).toBe(5)
    expect(refreshWaitSec(0, 86_400_000, 0)).toBe(86_402)
    expect(verticals([], [15])).toEqual([])
    expect(verticals([1, 2, 3], [])).toEqual([])
    expect(windows('0,-5,abc, 15 ,3.5')).toEqual([15])
    expect(coin('USDT')).toBe('USDT')
    expect(stepLimit(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('T1b the model = iOS SKTrainIkili* (t9 probe, field by field)', () => {
  it('previews (>= 5): every top field = the raw sample; the series first = 100', () => {
    expect(FIX.onizleme.length).toBeGreaterThanOrEqual(5)
    for (const o of FIX.onizleme) {
      const h = o.yanit as Record<string, never>
      const p = readPreview(h) as Preview
      expect(p, o.ad).not.toBeNull()
      expect({ a: p.a, b: p.b, pencereMs: p.pencereMs, okunduMs: p.okunduMs, kilitAcik: p.kilitAcik, neden: p.neden, eksik: p.eksik, seri: p.seri == null, ca: p.canli.a == null, cb: p.canli.b == null, fa: p.canli.a?.fiyat }).toEqual({
        a: h.a, b: h.b, pencereMs: h.pencereMs, okunduMs: h.okunduMs, kilitAcik: h.kilitAcik, neden: h.neden, eksik: h.eksik, seri: h.seri == null,
        ca: (h.canli as Record<string, unknown>).a == null, cb: (h.canli as Record<string, unknown>).b == null, fa: ((h.canli as Record<string, Record<string, unknown> | null>).a)?.fiyat,
      })
      if (p.seri) {
        expect(p.seri.t).toEqual((h.seri as Record<string, unknown>).t)
        expect([p.seri.a[0], p.seri.b[0], p.seri.b.length]).toEqual([100, 100, p.seri.t.length])
      }
    }
  })
  it('an unknown lock reason -> unknown (the preview stays); an unknown eksik -> null; a malformed live point -> null', () => {
    const h = clone(FIX.onizleme.at(-1)!.yanit)
    expect(readPreview({ ...h, neden: 'YENI_NEDEN' })?.neden).toBe('unknown')
    expect(readPreview({ ...h, eksik: 'c' })?.eksik).toBeNull()
    expect(readPreview({ ...h, canli: { a: { fiyat: 'x' }, b: null } })).toBeNull()
    expect(readPreview({ ...h, canli: undefined })).toBeNull()
    const { neden: _n, eksik: _e, seri: _s, ...bare } = h
    expect(readPreview(bare)).toMatchObject({ neden: null, eksik: null, seri: null })
  })
  it('visible states (>= 3): guesses, counter, live, place = the raw sample; all three states seen', () => {
    expect(FIX.gorunurDurum.length).toBeGreaterThanOrEqual(3)
    const seen = new Set<string>()
    for (const o of FIX.gorunurDurum) {
      const h = o.yanit as { tahminler: Record<string, never>[]; sayac: Record<string, never>; canli: unknown; turYeri: unknown }
      const g = readVisible(h) as Visible
      expect(g, o.ad).not.toBeNull()
      expect({ n: g.tahminler.length, o: g.sayac.olculen, b: g.sayac.boyu, i: g.sayac.isabet, c: g.sayac.sonCift, s: g.sayac.sonOlcum, l: g.canli == null, y: g.turYeri == null }).toEqual({
        n: h.tahminler.length, o: h.sayac.olculen, b: h.sayac.boyu, i: h.sayac.isabet, c: h.sayac.sonCift, s: h.sayac.sonOlcum, l: h.canli == null, y: h.turYeri == null,
      })
      g.tahminler.forEach((s, i) => {
        const x = h.tahminler[i]! as Record<string, never>
        seen.add(s.st)
        expect({ ...s, olay: s.olay?.anahtar ?? null }, `${o.ad} #${s.n}`).toEqual({
          id: x.id, n: x.n, a: x.a, b: x.b, pencereMs: x.pencereMs, kilitMs: x.kilitMs, tahminAdim: x.tahminAdim, tahmin: x.tahmin, deneme: x.deneme, st: x.st,
          olcum: x.olcum, bolge: x.bolge, tahminBolge: x.tahminBolge, isabet: x.isabet, fark: x.fark, eksikSeri: x.eksikSeri, olay: (x.olay as { anahtar?: string } | null)?.anahtar ?? null,
        })
      })
    }
    expect([...seen].sort()).toEqual(['bekliyor', 'olculdu', 'void'])
  })
  it('an unknown st / bolge / eksikSeri -> the whole state null (no half list)', () => {
    const first = FIX.gorunurDurum[0]!.yanit as { tahminler: Record<string, unknown>[] }
    for (const [k, v] of [['st', 'breakout'], ['bolge', 'YAKIN'], ['eksikSeri', 'c']] as const) {
      const bad = clone(first)
      bad.tahminler[0]![k] = v
      expect(readVisible(bad), k).toBeNull()
    }
  })
  it('iOS refusals: n < 1, boyu < 1, a non-whole count, a filled unreadable olcum -> null; isabet / fark / olay / sonCift tolerant', () => {
    const base = FIX.gorunurDurum[0]!.yanit as { tahminler: Record<string, unknown>[]; sayac: Record<string, unknown> }
    const with_ = (f: (x: typeof base) => void) => {
      const c = clone(base)
      f(c)
      return readVisible(c)
    }
    expect(with_((c) => (c.tahminler[0]!.n = 0))).toBeNull()
    expect(with_((c) => (c.sayac.boyu = 0))).toBeNull()
    expect(with_((c) => (c.sayac.olculen = 1.5))).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.deneme = 1.5))).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.olcum = { r15: 1 }))).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.tahminBolge = 'YAKIN'))).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.id = 7))).toBeNull()
    expect(with_((c) => ((c as Record<string, unknown>).tahminler = 'x'))).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.isabet = 'yes'))?.tahminler[0]!.isabet).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.fark = 'x'))?.tahminler[0]!.fark).toBeNull()
    expect(with_((c) => (c.tahminler[0]!.olay = { bozuk: 1 }))?.tahminler[0]!.olay).toBeNull()
    expect(with_((c) => (c.sayac.sonCift = { a: 1 }))?.sayac.sonCift).toBeNull()
    expect(with_((c) => (c.sayac.sonOlcum = 'x'))?.sayac.sonOlcum).toBeNull()
    expect(with_((c) => ((c as Record<string, unknown>).canli = 'x'))?.canli).toBeNull()
    expect(with_((c) => ((c as Record<string, unknown>).canli = { a: { fiyat: 1, zamanMs: 2 }, b: 'x' }))?.canli).toEqual({ a: { fiyat: 1, zamanMs: 2 }, b: null })
    expect(readVisible(null)).toBeNull()
  })
})

describe('T1c the answers = iOS SKTrainHatasi.sinifla + dersle (t9 hata cases, the ikili lesson)', () => {
  const answer = (a: Answer) => {
    const r = { ok: false as const, status: a.status, code: a.govde.code, details: a.govde.details ?? null }
    const f = trainFailure(r as never)
    return refusalText(f, refusalOf(r as never), EN)
  }
  // iOS `beklenen` (or the ikili `dersle`) → the P10 line it says (iOS metinAnahtari + kararReddi).
  const LINE: Record<string, { text: string; loss: boolean }> = {
    'ikiliReddi.AYNI_COIN': { text: EN.t('p10.kilit.AYNI_COIN'), loss: true },
    'ikiliReddi.BEKLEYEN_VAR': { text: EN.t('p10.kilit.BEKLEYEN_VAR'), loss: true },
    'ikiliReddi.TUR_DOLU': { text: EN.t('p10.kilit.TUR_DOLU'), loss: true },
    'ikiliReddi.LISTE_DISI': { text: EN.t('hata.INVALID_DECISION'), loss: true },
    'ikiliReddi.ADIM': { text: EN.t('hata.INVALID_DECISION'), loss: true },
    // A P09 reason in the ikili lesson is not a P10 reason: the general 400 line (iOS gecersizKarar has the same key).
    'rejimReddi.MAXO': { text: EN.t('hata.INVALID_DECISION'), loss: true },
    gecersizKarar: { text: EN.t('hata.INVALID_DECISION'), loss: true },
  }
  for (const a of FIX.hata.filter((x) => x.status === 400)) {
    const want = a.dersle?.ikili ?? a.beklenen
    it(`${a.ad} -> ${want}`, () => expect(answer(a)).toEqual(LINE[want]))
  }
  it('every 400 case of the fixture is covered (7) and PENCERE_ESKI is one case', () => {
    expect(FIX.hata.filter((x) => x.status === 400)).toHaveLength(7)
    expect(FIX.hata.filter((x) => x.status === 409).map((x) => x.govde.code)).toEqual(['PENCERE_ESKI'])
  })
  it('the reason lines (iOS SKP10Sunum.sebep): OFFLINE is the general offline line, not the lock line; the roles', () => {
    expect(reasonText({ kind: 'noPair' }, EN)).toBe(EN.t('p10.ciftSec'))
    expect(reasonText({ kind: 'loading' }, EN)).toBe(EN.t('p10.yukleniyor'))
    expect(reasonText({ kind: 'untouched' }, TR)).toBe(TR.t('p10.surguyuKaydir'))
    expect(reasonText({ kind: 'gate', neden: 'OFFLINE' }, TR)).toBe(TR.t('p10.offline'))
    expect(reasonText({ kind: 'gate', neden: 'TUR_DOLU' }, EN)).toBe(EN.t('p10.kilit.TUR_DOLU'))
  })
  it('VOID names the series that never came (the server eksikSeri); absent or both -> the pair', () => {
    expect(missingText({ a: 'ETH', b: 'JUP', eksikSeri: 'b' })).toBe('JUP')
    expect(missingText({ a: 'ETH', b: 'JUP', eksikSeri: 'a' })).toBe('ETH')
    expect(missingText({ a: 'ETH', b: 'JUP', eksikSeri: 'ikisi' })).toBe('ETH/JUP')
    expect(missingText({ a: 'ETH', b: 'JUP', eksikSeri: null })).toBe('ETH/JUP')
  })
  it('PENCERE_ESKI: the new window is muted (not a refused decision); a non-P10 failure -> the player line', () => {
    expect(refusalText('PENCERE_ESKI', null, TR)).toEqual({ text: TR.t('hata.PENCERE_ESKI'), loss: false })
    expect(refusalText('MARKET_OFFLINE', null, EN)).toBeNull()
    expect(refusalText(null, 'AYNI_COIN', EN)).toBeNull()
  })
})

// W-10 · dosya sınırı dışı, orkestra izni 11-13: only 409 PENCERE_ESKI (X175: every other unknown 4xx → 'refused').
describe('T1e 409 PENCERE_ESKI = iOS SKTrainHatasi.pencereEski (api/train.ts · parts.tsx)', () => {
  const SERVIS = git('CryptoHighway/SK/Train/SKTrainServisi.swift')
  it('the iOS lines are the ones at the ref (sinifla 409 case · metinAnahtari · kararReddi false)', () => {
    expect(sha12(SERVIS.split('\n').filter((l) => /pencereEski|PENCERE_ESKI/.test(l)).map((l) => `${l}\n`).join(''))).toBe('76c4f791954e')
    expect(SERVIS).toContain('case (409, "PENCERE_ESKI"): return .pencereEski')
  })
  it('an answer, not a lost request: its own failure, its line (muted), the player line = the same catalog key', () => {
    const r = { ok: false as const, reason: 'refused' as const, status: 409, code: 'PENCERE_ESKI', details: { enGec: 1, enErken: 0 } }
    expect(trainFailure(r as never)).toBe('PENCERE_ESKI')
    expect(refusalOf(r as never)).toBeNull()
    const a = FIX.hata.find((x) => x.govde.code === 'PENCERE_ESKI')!
    expect(refusalText(trainFailure({ ok: false, reason: 'refused', status: a.status, code: a.govde.code } as never), null, TR)).toEqual({ text: TR.t('hata.PENCERE_ESKI'), loss: false })
    // X175: the named 409s are one table (api/train.ts HATA_409), each its own `hata.<KOD>` line.
    expect(read('src/api/train.ts')).toMatch(/export const HATA_409 = \[[^\]]*'PENCERE_ESKI'/)
    expect(read('src/screens/train/parts.tsx')).toContain('if (isHata409(f) || f === \'INVALID_DECISION\') return t(`hata.${f}`)')
  })
  it('the idempotency key is released (only a lost request keeps it); only the 409 answer is PENCERE_ESKI', () => {
    expect(read('src/store/sunucu/train.ts')).toMatch(/const f = trainFailure\(r\)\n[^\n]*\n\s*if \(f !== 'offline'\) pendingKey\.current = null/)
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'PENCERE_ESKI' } as never)).not.toBe('offline')
    expect(trainFailure({ ok: false, reason: 'refused', status: 400, code: 'PENCERE_ESKI' } as never)).toBe('refused')
  })
})

describe('T1d the contract = the Server readers (t9 sozlesme: A_SYMS x B_SYMS x steps)', () => {
  it('every preview query and lock body the web builds passes the generated Server reader; the body has exactly the strict keys', () => {
    const sz = FIX.sozlesme
    const pairs: [string, string][] = []
    for (const a of sz.A_SYMS.split(',')) for (const b of sz.B_SYMS.split(',')) if (a !== b) pairs.push([a, b])
    pairs.push([sz.pariteGirdisi[0]!, sz.pariteGirdisi[1]!])
    expect(pairs.length).toBeGreaterThanOrEqual(10)
    const pre: Preview = { ...readPreview(rawPre('tam'))!, pencereMs: sz.pencereMs }
    let bodies = 0
    for (const [a, b] of pairs) {
      expect(readPreviewQuery(previewQuery(a, b)), `${a}/${b}`).not.toBeNull()
      expect(previewQuery(a, b).a).toMatch(/^[A-Z0-9]{2,10}$/)
      for (const s of sz.adimlar) {
        const body = lockBody(a, b, { ...pre, a, b }, s, null)
        expect(readDecision(body), `${a}/${b} ${s}`).not.toBeNull()
        expect(Number.isInteger(body!.tahminAdim)).toBe(true)
        bodies += 1
      }
    }
    expect(bodies).toBe(pairs.length * sz.adimlar.length)
    // The generated reader checks the fields; the strict key set (Zod `.strict()`) is held here: no extra key is sent.
    expect(Object.keys(lockBody('BTC', 'ETH', pre, 1, null)!).sort()).toEqual(['a', 'b', 'pencereMs', 'tahminAdim'])
  })
})

describe(`T2 the Server (${SREF})`, () => {
  const lesson = JSON.parse(server('src/content/sk/train/dersler/p10.json')) as { kalip: string; durum: string; sabitler: Record<string, { deger: unknown }> }
  const schema = server('src/features/sk-train/train.schema.ts')
  const listOf = (name: string) => JSON.parse(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`).exec(schema)?.[1]?.replace(/'/g, '"') ?? 'null') as string[] | null
  const constants = () => Object.fromEntries(Object.entries(lesson.sabitler).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }]))
  it('lesson P10 is `ikili`; the constants the view reads give a playable setup', () => {
    expect(lesson.kalip).toBe('ikili')
    const s = lessonSetup(constants())!
    expect(s).toMatchObject({ step: 0.05, nmax: 120, ivms: 86_400_000, firsts: ['BTC', 'ETH', 'SOL'], seconds: ['ETH', 'SOL', 'JUP', 'PAXG'], ws: [15, 30, 90, 120], cap: 10, roundSize: 5 })
    expect(lessonSetup({ ...constants(), STEP: { value: 'x', trace: '' } })).toBeNull()
    expect(lessonSetup({ ...constants(), A_SYMS: { value: '', trace: '' } })).toBeNull()
  })
  it('K3: `denetimli` on the Server -> the pattern is NOT in the playable set (the registry line: w-train-x81)', () => {
    const vector = server('tests/sk/train/vektorler/p10.json')
    expect(JSON.parse(vector).kalip).toBe('ikili')
    expect(playablePattern('ikili')).toBe(lesson.durum === 'yayinda')
    expect(SCORECARD_SECTIONS.P10).not.toBeNull() // X183: frames 4–5 written (tests/w-x183-p10-karne.test.ts)
  })
  it('the names = the Server lists', () => {
    expect(listOf('IKILI_BOLGELERI')).toEqual([...ZONES])
    expect(listOf('IKILI_DURUMLARI')).toEqual([...STATES])
    expect(listOf('IKILI_EKSIK_SERI')).toEqual([...MISSING])
    expect(listOf('IKILI_KILIT_NEDENLERI')).toEqual([...LOCK_REASONS])
    expect(listOf('IKILI_RED_NEDENLERI')).toEqual([...REFUSALS])
  })
  it('the lock body keys = IkiliKararGovdesiSemasi (strict); the slider limit = adimSiniri', () => {
    expect(schema).toMatch(/IkiliKararGovdesiSemasi = z\.object\(\{ a: ikiliCoin, b: ikiliCoin, pencereMs: ms, tahminAdim: z\.number\(\)\.int\(\) \}\)\.strict\(\)/)
    expect(server('src/features/sk-train/kalip/ikili.ts')).toContain('export const adimSiniri = (s: Pick<IkiliSabitDegerleri, \'STEP\'>) => Math.round(1 / s.STEP)')
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/Binary.tsx') + read('src/screens/train/patterns/BinaryParts.tsx')
    return [...new Set([...src.matchAll(/\bt\(\s*[`']((?:p10|hata)\.[A-Za-z.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)?.[1]
      ?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%3\$@/g, '{{p3}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
    const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
    it(`${l}: every p10 / hata key the view says`, () => {
      const keys = said()
      expect(keys.length).toBeGreaterThan(25)
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
    it(`${l}: the keys written with a template (zone · kilit · olay) = iOS bytes`, () => {
      const keys = [...ZONES.map((z) => `p10.bolge.${z}`), ...LOCK_REASONS.filter((r) => r !== 'OFFLINE').map((r) => `p10.kilit.${r}`), 'p10.olay.olculdu.isabet', 'p10.olay.olculdu.iska', 'p10.olay.void']
      expect(keys.filter((k) => web[k] !== iosLine(strings, `sk.train.${k}`))).toEqual([])
    })
  }
})

describe('T4 doctrine', () => {
  const strip = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*\*[\s\S]*?\*\//g, '')
  const view = strip(read('src/screens/train/patterns/Binary.tsx'))
  const pure = strip(read('src/screens/train/patterns/BinaryParts.tsx'))
  it('requests only through api/train.ts; no literal colour; no chart library; the two lines once', () => {
    for (const f of [view, pure]) {
      expect(f).not.toMatch(/\bfetch\(|\/sk\/train|lightweight-charts/)
      expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    expect(view.match(/<TwoLines /g)?.length).toBe(1)
    expect(view).not.toContain('<TrainChart')
    expect(view).toContain('fetchPreview(campaign.id, previewQuery(a, b), readPreview, c.signal)')
  })
  it('KARAR 61: no client correlation, average, zone or hit; the only number made is the guess = step x STEP', () => {
    expect(view + pure).not.toMatch(/pearson|Math\.sqrt|\.reduce\(\(s, x\) => s \+|\/ 100\b|\* 100\b(?!\))|BAND\b/)
    expect(view + pure, 'the average of four is the server ort').not.toMatch(/\.r(15|30|90|120)\s*[+\-*/]|\/\s*4\b/)
    expect(pure).toContain('stepValue * step')
    expect((view + pure).match(/\* step\b/g)?.length).toBe(1)
    expect(view + pure).not.toMatch(/isabet\s*=\s*[^=]|bolgeOf|tahminBolge\s*=/)
  })
  it('the rhythm: the preview only open + in front + a pair of two coins; again 2 s past the day edge; lock re-reads', () => {
    expect(view).toContain('const previewOn = open && front && a != null && b != null && a !== b')
    expect(view).toMatch(/refreshWaitSec\(o\.pencereMs, setup\.ivms, Date\.now\(\)\)/)
    expect(view).toContain('setTick((n) => n + 1)')
    expect(WAIT_REFRESH_SEC).toBe(15)
  })
})

// ── T5 the frames ────────────────────────────────────────────────────────────────────────────────────────────────────
type Scene = { ad: string; onizleme: Record<string, unknown>; gorunur: Record<string, unknown> | null }
const SRV = JSON.parse(read('karne/web/w-10/fikstur.json')) as { kaynak: { cekildiMs: number }; constants: Record<string, { deger: unknown }>; scenes: Scene[] }
const SETUP = lessonSetup(Object.fromEntries(Object.entries(SRV.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))!
const scene = (ad: string) => SRV.scenes.find((s) => s.ad === ad)!
const NOW = SRV.kaynak.cekildiMs

function draw(lng: 'en' | 'tr', over: Partial<BinaryViewProps>): string {
  setLang(lng)
  const p: BinaryViewProps = {
    setup: SETUP, campaignOpen: true, hasRound: false, g: null, a: null, b: null, onPair: () => {}, stepValue: null, onStep: () => {}, prices: {},
    preview: null, unreadable: false, serverFail: null, busy: false, onLock: () => {}, failure: null, refusal: null, toast: null, onToastDone: () => {}, nowMs: NOW, ...over,
  }
  return renderToStaticMarkup(createElement(BinaryView, p))
}
const fromScene = (ad: string, step: number | null = null): Partial<BinaryViewProps> => {
  const s = scene(ad)
  const o = readPreview(s.onizleme)!
  return {
    a: o.a, b: o.b, preview: o, g: s.gorunur ? readVisible(s.gorunur) : null, hasRound: s.gorunur != null, stepValue: step,
    prices: { ...(o.canli.a ? { [o.a]: o.canli.a.fiyat } : {}), ...(o.canli.b ? { [o.b]: o.canli.b.fiyat } : {}) },
  }
}
const KEY_OFF = /<button[^>]*disabled=""[^>]*data-p10-key/
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&gt;/g, '>').replace(/\s+/g, ' ')

describe('T5 drawn states', () => {
  it('the Server fixture scenes decode (the Server own functions on real daily closes)', () => {
    for (const s of SRV.scenes) {
      expect(readPreview(s.onizleme), s.ad).not.toBeNull()
      if (s.gorunur) expect(readVisible(s.gorunur), s.ad).not.toBeNull()
    }
  })
  it('frame 1 + 2 before any guess (EN): counter 0/5 · PICK A PAIR line · the measure closed · the empty book with its gate', () => {
    const h = draw('en', {})
    const t = textOf(h)
    expect(t).toContain('LAST PAIR')
    expect(t).toContain('0/5')
    expect(h).toContain('data-p10-chart="empty"')
    expect(h).toContain('data-p10-lock="noPair"')
    expect(t).toContain(EN.t('p10.ciftSec'))
    expect(t).toContain(EN.t('p10.olcumKapali'))
    expect(h).toContain('data-p10-empty')
    expect(t).toContain(EN.t('p10.tahminYok'))
    expect(h).toMatch(KEY_OFF)
  })
  it('frame 2 ready (TR): the two lines of the pair, the window dates, «opened hh:mm», one price line, slider untouched -> «—» and the hint', () => {
    const f = fromScene('hazir')
    const h = draw('tr', f)
    const t = textOf(h)
    expect(h).toContain('data-train-two-lines="on"')
    const p = f.preview!
    const r = windowRange(p.pencereMs, SETUP.nmax, SETUP.ivms)
    expect(t).toContain(`${utcDate(r.startMs)} → ${utcDate(r.endMs)}`)
    expect(t).toContain(TR.t('p10.acildi', { p1: pairText(p.a, p.b), p2: clock(p.okunduMs) }))
    expect(h).toContain('data-p10-prices')
    expect(t).toMatch(/BTC \$[\d.,]+ · PAXG \$[\d.,]+/)
    expect(h).toContain('data-p10-slider="untouched"')
    expect(h).toContain('data-p10-lock="untouched"')
    expect(t).toContain(TR.t('p10.surguyuKaydir'))
  })
  it('frame 2 touched (EN): the value = step x STEP, the key open; LOCKING… while busy', () => {
    const h = draw('en', fromScene('hazir', 8))
    expect(textOf(h)).toContain('+0.40')
    expect(h).toContain('data-p10-lock="open"')
    expect(h).not.toMatch(KEY_OFF)
    expect(textOf(draw('en', { ...fromScene('hazir', 8), busy: true }))).toContain(EN.t('p10.kilitleniyor'))
  })
  it('frame 3 measured (EN): 15/30/90/120/AVG, zone, your guess, gap, HIT / MISS, the scale marks; the book newest first', () => {
    const f = fromScene('olculdu', 3)
    const h = draw('en', f)
    const t = textOf(h)
    const g = f.g!
    const last = focus(g.tahminler)!
    expect(h).toContain('data-p10-measure="open"')
    for (const x of ['15 DAYS', '30 DAYS', '90 DAYS', '120 DAYS', 'AVG', 'AVERAGE OF FOUR', 'ZONE', 'YOUR GUESS', 'GAP']) expect(t).toContain(x)
    expect(t).toContain(rText(last.olcum!.ort, 'en'))
    expect(h).toContain(`data-p10-scale="${last.bolge}"`)
    expect(h).toContain('data-p10-mark="guess"')
    expect(h).toContain('data-p10-mark="measured"')
    expect(t).toContain(`${counterCells(g.sayac, 'en')[2]}`)
    const rows = [...h.matchAll(/data-p10-guess="(\w+)"/g)].map((m) => m[1])
    expect(rows).toEqual(['olculdu', 'olculdu'])
    expect(t.indexOf('#2 ·')).toBeLessThan(t.indexOf('#1 ·'))
    expect(t).toContain('HIT')
    expect(t).toContain('MISS')
    expect(t).toContain(EN.t('p10.kilitlendi', { p1: pairText(last.a, last.b), p2: lockClock(last.kilitMs, 'en', NOW) }))
  })
  it('a guess waiting (TR): BEKLEYEN_VAR line from the gate, «try n / 10» from the server deneme, the key closed', () => {
    const f = fromScene('bekliyor', 3)
    const h = draw('tr', f)
    const t = textOf(h)
    const w = f.g!.tahminler.find((x) => x.st === 'bekliyor')!
    expect(h).toContain('data-p10-lock="BEKLEYEN_VAR"')
    expect(t).toContain(TR.t('p10.kilit.BEKLEYEN_VAR'))
    expect(t).toContain(TR.t('p10.bekliyor', { p1: pairText(w.a, w.b), p2: String(w.deneme), p3: '10' }))
  })
  it('VOID (EN): VOID · NO DATA badge + «no series for <coin>» from the server eksikSeri; muted', () => {
    const f = fromScene('void', 3)
    const h = draw('en', f)
    const t = textOf(h)
    const v = f.g!.tahminler.find((x) => x.st === 'void')!
    expect(t).toContain(EN.t('p10.void'))
    expect(t).toContain(EN.t('p10.voidSeri', { p1: missingText(v) }))
    expect(h).toContain('data-p10-guess="void"')
  })
  it('OFFLINE (EN): no chart, the OFFLINE line, the slider locked, the key closed; a server answer line instead (429)', () => {
    const off = readPreview(rawPre('offline'))!
    const h = draw('en', { a: off.a, b: off.b, preview: off, stepValue: 4 })
    expect(h).toContain('data-p10-chart="empty"')
    expect(h).toContain('data-p10-lock="OFFLINE"')
    expect(textOf(h)).toContain(EN.t('p10.offline'))
    expect(h).toMatch(/role="slider"[^>]*aria-disabled="true"/)
    const s = draw('en', { ...fromScene('hazir', 4), serverFail: 'limited' })
    expect(textOf(s)).not.toContain(EN.t('p10.offline'))
    expect(s).toMatch(KEY_OFF)
  })
  it('another pair chosen than the preview: no lines of the old pair, the loading line, the key closed', () => {
    const h = draw('en', { ...fromScene('hazir', 4), a: 'ETH', b: 'SOL' })
    expect(h).toContain('data-p10-chart="empty"')
    expect(h).not.toContain('data-train-two-lines')
    expect(textOf(h)).toContain(EN.t('p10.yukleniyor'))
    expect(h).toMatch(KEY_OFF)
  })
  it('a refusal answer ABOVE the key (TR): AYNI_COIN loss role; PENCERE_ESKI muted', () => {
    const h = draw('tr', { ...fromScene('hazir', 2), failure: 'INVALID_DECISION', refusal: 'AYNI_COIN' })
    expect(textOf(h)).toContain(TR.t('p10.kilit.AYNI_COIN'))
    expect(h.indexOf('data-p10-answer')).toBeLessThan(h.indexOf('data-p10-key'))
    expect(h).toMatch(/text-ember[^>]*data-p10-answer/)
  })
  it('a closed campaign: no picker, no chart, no lock; the measure and the book stay', () => {
    const f = fromScene('olculdu')
    const h = draw('en', { ...f, campaignOpen: false })
    expect(h).not.toContain('data-p10-pair')
    expect(h).not.toContain('data-p10-lock')
    expect(h).toContain('data-p10-measure="open"')
    expect(h).toContain('data-p10-book="2"')
  })
  it('the role table: TOGETHER data · OPPOSITE loss · LOOSE muted; the zone spans', () => {
    expect([zoneRole('BIRLIKTE'), zoneRole('TERS'), zoneRole('GEVSEK'), zoneRole(null)]).toEqual(['veri', 'zarar', 'soluk', 'soluk'])
    expect([zoneSpan('TERS'), zoneSpan('GEVSEK'), zoneSpan('BIRLIKTE')]).toEqual([[0, 0.25], [0.25, 0.5], [0.75, 0.25]])
    expect([rText(0.62, 'en'), rText(-0.41, 'tr'), rText(0, 'en'), rText(null, 'en')]).toEqual(['+0.62', '-0,41', '0.00', '—'])
    expect(lockClock(Date.UTC(2026, 10, 5, 11, 56), 'tr', Date.UTC(2026, 10, 13, 12), 'Europe/Istanbul')).toBe('5 Kas 14:56')
    expect(lockClock(Date.UTC(2026, 10, 5, 11, 56), 'en', Date.UTC(2026, 10, 5, 12), 'Europe/Istanbul')).toBe('14:56')
    expect(lockClock(Date.UTC(2026, 10, 5, 11, 56), 'en', Date.UTC(2026, 10, 13, 12), 'Europe/Istanbul')).toBe('Nov 5 14:56')
  })
})
