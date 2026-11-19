// W-16 · P16 `itki` «Impulse: four paths» (web twin of iOS SKKalipItki · SKP16Parcalari · SKP16Karnesi, I-P16a/b; pilot
// P16-T106 frames 2-5).
//   T1 the pure layer (patterns/impulse/sunum.ts) answers iOS's probe `sk_p16_itki_probe.swift` assertion by assertion, on iOS's
//      OWN fixture `sk_p16_t9_fikstur.json` (format · mode · tab · ✓ · last impulses · counter · bottom line · keys · close line ·
//      range order; frames 4-5 · the waiting line). The probe's ledger (defter) assertions are the existing ledger's
//      (ledger/sunum.ts p16Lines, w-train-ledger), not this slice's. The probe's main + karneVeDefter, P16-SAF, the words
//      extension, the views, P16K-SAF, SKP16Karnesi's view, SKKalipItki and the t9 fixture are pinned by sha at the iOS ref -
//      iOS changes a case → red, re-transcribe.
//   T2 the Server (SK_SERVER_DIR @ SK_SERVER_REF): lesson P16 is `itki` and `denetimli` (K3: written, not playable); the
//      constants the view reads; the path lists; the vector's path names.
//   T3 the words: every `p16.*` (and borrowed) key the view says is the iOS EN + TR byte.
//   T4 doctrine: no request but the scorecard's one preview read, no literal colour, no client measure, one TrainChart.
//   T5 drawn states EN + TR from the Server fixture (karne/web/w-16: the Server's own P16 functions on today's real candles)
//      and from iOS's fixture (OFFLINE · warming up · VOID).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { fmtNumber, fmtPrice, priceDigits } from '@ch/sk-core/core/format'
import { setLang } from '../src/i18n'
import { parseCampaign, type Round } from '../src/api/train'
import { readPreview, readVisible } from '../src/api/train/itki'
import { playablePattern } from '../src/screens/train/parts'
import { ImpulseView, awaitingCall, cardRefs, frozenCard, lessonSetup, type ImpulseViewProps } from '../src/screens/train/patterns/Impulse'
import { P16ScorecardView, placeOf } from '../src/screens/train/patterns/ImpulseParts'
import {
  DASH,
  EMPTY,
  MARKET_ORDER,
  PATHS,
  PICK_ORDER,
  alt,
  altRole,
  altText,
  appWords,
  arrow,
  bodyText,
  callLine,
  callMeasures,
  callRatio,
  candleCell,
  counter,
  frame4,
  frame5,
  gapText,
  impulseRole,
  kap,
  kapText,
  keyRole,
  lastImpulses,
  marketOf,
  measureRows,
  mode,
  pathShort,
  rangeOrder,
  readWatch,
  short,
  tab,
  tabRole,
  tabWord,
  times,
  tripleText,
  waitingLines,
  type Cell,
  type Impulse,
  type KRole,
  type Words,
} from '../src/screens/train/patterns/impulse/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// X334: pinned to the last iOS commit web mirrors (1bf3b1cf0); the moving origin/sk took X347 e828f0c2 and X347b 1cf7c7e7/5b46ad47
// (countdown resolution) whose web twins are open parity debt. Measured: green at 1bf3b1cf0, red at every later P16 commit.
const REF = process.env.SK_IOS_P16_REF ?? '1bf3b1cf0'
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

const PROBE = git('tools/numbers/sk_p16_itki_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP16Parcalari.swift')
const KARNE = git('CryptoHighway/SK/Train/SKP16Karnesi.swift')
type Case<T = unknown> = { ad: string; yanit: T }
type FImpulse = { sembol: string; mumMs: number; yon: number; yol: string | null; j: number | null; cagri: boolean }
type FRow = { sembol: string; buMum: { aralikBirim: number; hacimKati: number; govdeYuzdesi: number } | null; sonItkiler: FImpulse[] }
type FVis = { sym: string; yon: number; ol: { aralikBirim: number; hacimKati: number; govdeYuzdesi: number }; yol: string | null; mumSayisi: number; kayitBekleniyor: boolean }
const FIX = JSON.parse(git('tools/numbers/sk_p16_t9_fikstur.json')) as { izleme: Case<FRow[]>[]; gorunurDurum: Case<FVis>[]; sonuc: Case<Record<string, unknown>>[]; karne: Case<Record<string, unknown>>[]; onizleme: Case[] }
const fx = <T>(k: keyof typeof FIX, ad: string) => (FIX[k] as Case<T>[]).find((c) => c.ad === ad)!.yanit
const dolu = fx<FRow[]>('izleme', 'dolu')
const [acik, secildi, secimsiz] = (['acik', 'secildi', 'secimsiz'] as const).map((a) => fx<FVis>('gorunurDurum', a))
const isabet = fx<Record<string, unknown>>('sonuc', 'isabet')
const kararsiz = fx<Record<string, unknown>>('sonuc', 'kararsiz-secimsiz')
const ara = fx<Record<string, unknown>>('karne', 'ara')
const bitti = fx<Record<string, unknown>>('karne', 'bitti')
const EN = appWords('en')
const TR = appWords('tr')
const imp = (i: FImpulse): Impulse => ({ sembol: short(i.sembol), mumMs: i.mumMs, yon: i.yon, yol: i.yol, cagri: i.cagri, j: i.j })
const card = (g: FVis) => ({ sembol: short(g.sym), yon: g.yon, secim: g.yol, mumSayisi: g.mumSayisi, kayitBekleniyor: g.kayitBekleniyor })
const btcMeasure = dolu.find((r) => r.sembol === 'BTCUSDT')!.buMum

describe(`T1 the pure layer = iOS probe sk_p16_itki_probe (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref', () => {
    expect(sha12(PROBE.slice(PROBE.indexOf('static func main()')))).toBe('2432e6e3478b')
    expect(sha12(PROBE.slice(PROBE.indexOf('static func karneVeDefter'), PROBE.indexOf('static func main()')))).toBe('45d53d39c464')
    expect(sha12(/\/\/ P16-SAF:BAS[^\n]*\n([\s\S]*?)\/\/ P16-SAF:SON/.exec(PARTS)![1]!)).toBe('9484b9cab2ac')
    expect(sha12(PARTS.slice(PARTS.indexOf('extension SKP16Sunum {'), PARTS.indexOf('// MARK: - Sembol sekmeleri')))).toBe('d0eadceeb410')
    expect(sha12(PARTS.slice(PARTS.indexOf('// MARK: - Sembol sekmeleri')))).toBe('82271a83d520')
    expect(sha12(/\/\/ P16K-SAF:BAS[^\n]*\n([\s\S]*?)\/\/ P16K-SAF:SON/.exec(KARNE)![1]!)).toBe('d7297d278620')
    expect(sha12(KARNE.slice(KARNE.indexOf('// MARK: - Görünüm')))).toBe('97585080a8cf')
    expect(sha12(git('CryptoHighway/SK/Train/Kalip/SKKalipItki.swift'))).toBe('dd5a471e4570')
    expect(sha12(git('tools/numbers/sk_p16_t9_fikstur.json'))).toBe('32207495e1cd')
  })
  it('format (pilot base · dirL · xK · pc0)', () => {
    expect([short('BTCUSDT'), short('USDT')]).toEqual(['BTC', 'USDT'])
    expect([arrow(1), arrow(-1), arrow(0)]).toEqual(['↑', '↓', ''])
    expect([times(1.5, 'en'), times(2.35, 'tr')]).toEqual(['1.50x', '2,35x'])
    expect([bodyText(76.4, 'en'), bodyText(70, 'tr')]).toEqual(['76%', '%70'])
    expect(counter(3, 12, 'en')).toBe('3/12')
  })
  it('mode (pilot renderK2 :711): read failed > call > no watch > no row > waiting', () => {
    expect(mode(true, true, true, true)).toBe('cevrimdisi')
    expect(mode(false, false, false, true)).toBe('cagri')
    expect(mode(false, false, false, false)).toBe('cevrimdisi')
    expect(mode(false, true, false, false)).toBe('isinma')
    expect(mode(false, true, true, false)).toBe('bekleme')
  })
  it('tab (pilot :698-705) from the Server visible answers', () => {
    const cards = [acik, secildi, secimsiz].map(card)
    expect(tab('BTC', cards, btcMeasure, 12, 'en')).toEqual({ kind: 'itki', arrow: '↑' })
    expect(tab('ETH', cards, null, 12, 'en')).toEqual({ kind: 'kayit', counter: '3/12' })
    const sol = counter(Math.min(secimsiz.mumSayisi, 12), 12, 'en')
    expect(tab('SOL', cards, null, 12, 'en')).toEqual(secimsiz.kayitBekleniyor ? { kind: 'kayit', counter: sol } : { kind: 'mum', counter: sol })
    expect(tab('BTC', [], btcMeasure, 12, 'en')).toEqual({ kind: 'olcu', text: '1.82x · 76%' })
    expect(tab('BTC', [], btcMeasure, 12, 'tr')).toEqual({ kind: 'olcu', text: '1,82x · %76' })
    expect(tab('ETH', [], dolu.find((r) => r.sembol === 'ETHUSDT')!.buMum, 12, 'en')).toEqual({ kind: 'yok' })
    expect(tab('BTC', [{ sembol: 'BTC', yon: 1, secim: 'DOGRUDAN', mumSayisi: 15, kayitBekleniyor: false }], null, 12, 'en')).toEqual({ kind: 'mum', counter: '12/12' })
    expect([tabRole({ kind: 'itki', arrow: '↑' }), tabRole({ kind: 'mum', counter: '' }), tabRole({ kind: 'kayit', counter: '' }), tabRole({ kind: 'olcu', text: '' }), tabRole({ kind: 'yok' })]).toEqual(['amber', 'amber', 'amber', 'veri', 'soluk'])
  })
  it('this candle ✓ (pilot :713-715; the display exception): ≥ RANGE_K · > VOL_K (strict) · ≥ BODY_MIN', () => {
    const r = (a: string, h: string, g: string, at = false, ht = false, gt = false) => ({ aralik: a, hacim: h, govde: g, aralikTik: at, hacimTik: ht, govdeTik: gt })
    expect(measureRows({ aralikBirim: 1.5, hacimKati: 1.0, govdeYuzdesi: 70 }, 1.5, 1.0, 0.7, 'en')).toEqual(r('1.50x', '1.00x', '70%', true, false, true))
    expect(measureRows(btcMeasure, 1.5, 1.0, 0.7, 'tr')).toEqual(r('1,82x', '2,35x', '%76', true, true, true))
    expect(measureRows(btcMeasure, null, null, null, 'en')).toEqual(r('1.82x', '2.35x', '76%'))
    expect(measureRows({ aralikBirim: 1.0, hacimKati: 0.9, govdeYuzdesi: 65 }, 1.5, 1.0, 0.7, 'en')).toEqual(r('1.00x', '0.90x', '65%'))
    expect(measureRows(null, 1.5, 1.0, 0.7, 'en')).toEqual(r(DASH, DASH, DASH))
    expect(callMeasures(secildi.ol, 'en')).toEqual(r('1.50x', '1.01x', '100%'))
  })
  it('last impulses (pilot :719): the three symbols in one list, newest first, ≤ 3; roles; the server\'s j', () => {
    const all = dolu.map((r) => r.sonItkiler.map(imp))
    const plus = [...all, [{ sembol: 'SOL', mumMs: 1762460000000, yon: -1, yol: 'DOGRUDAN', cagri: true, j: null }]]
    expect(lastImpulses(plus).map((i) => i.mumMs)).toEqual([1762470000000, 1762460000000, 1762380000000])
    expect(lastImpulses([[], []])).toEqual([])
    expect(impulseRole(imp(dolu[0]!.sonItkiler[0]!))).toBe('soluk')
    expect(impulseRole(imp(dolu[0]!.sonItkiler[1]!))).toBe('soluk')
    expect(impulseRole({ sembol: 'SOL', mumMs: 0, yon: 1, yol: 'DOGRUDAN', cagri: true, j: null })).toBe('metin')
    expect(candleCell({ sembol: 'BTC', mumMs: 0, yon: 1, yol: 'DOGRUDAN', cagri: true, j: 3 }, 'en')).toBe('3')
    expect(candleCell({ sembol: 'BTC', mumMs: 0, yon: 1, yol: 'KARARSIZ', cagri: true, j: null }, 'en')).toBe(DASH)
  })
  it('the counter bar (pilot sec/CALL_S, ceil)', () => {
    expect(callRatio(29.2, 60)).toBe(0.5)
    expect(callRatio(-3, 60)).toBe(0)
    expect(callRatio(90, 60)).toBe(1)
    expect(callRatio(10, null)).toBeNull()
  })
  it('the bottom line (pilot :680-686) from the Server visible + result', () => {
    expect(alt(acik.yol, false, null, null, null, acik.mumSayisi, acik.kayitBekleniyor)).toEqual({ kind: 'talimat' })
    expect(alt(secildi.yol, false, null, null, null, secildi.mumSayisi, secildi.kayitBekleniyor)).toEqual({ kind: 'kayit', secim: 'DINLENME' })
    expect(alt('DINLENME', false, null, null, null, 3, false)).toEqual({ kind: 'puan', secim: 'DINLENME', mum: 3 })
    expect(alt(secimsiz.yol, false, null, null, null, 0, false)).toEqual(secimsiz.yol === 'YOK' ? { kind: 'secimsiz' } : { kind: 'talimat' })
    expect(alt(isabet.secim as string, false, null, isabet.yol as string, isabet.isabet as boolean, 12, false)).toEqual({ kind: 'yol', secim: 'GERI_TEST', yol: 'GERI_TEST', isabet: true })
    expect(alt('DOGRUDAN', false, null, 'BASARISIZ', false, 2, false)).toEqual({ kind: 'yol', secim: 'DOGRUDAN', yol: 'BASARISIZ', isabet: false })
    expect(alt('DOGRUDAN', false, null, 'KARARSIZ', null, 12, false)).toEqual({ kind: 'kararsiz', secim: 'DOGRUDAN' })
    expect(alt(kararsiz.secim as string, false, null, kararsiz.yol as string, kararsiz.isabet as boolean | null, 12, false)).toEqual({ kind: 'secimsiz' })
    expect(alt('DOGRUDAN', true, 'offline', null, null, 0, false)).toEqual({ kind: 'void', reason: 'offline' })
    expect(alt(null, true, 'nodata', null, null, 0, false)).toEqual({ kind: 'void', reason: 'nodata' })
    expect(alt(null, true, 'closed', null, null, 0, false)).toEqual({ kind: 'void', reason: null })
    expect(altRole({ kind: 'yol', secim: '', yol: '', isabet: true })).toBe('veri')
    expect(altRole({ kind: 'yol', secim: '', yol: '', isabet: false })).toBe('zarar')
    expect([altRole({ kind: 'kararsiz', secim: '' }), altRole({ kind: 'void', reason: 'offline' }), altRole({ kind: 'talimat' })]).toEqual(['soluk', 'soluk', 'soluk'])
  })
  it('the four paths (Server ITKI_YOLLARI order) + the key role after the lock (pilot :677-679)', () => {
    expect([...PATHS]).toEqual(['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ'])
    expect(keyRole('DOGRUDAN', null, null)).toBe('secilebilir')
    expect(keyRole('DOGRUDAN', null, 'DOGRUDAN')).toBe('secilebilir')
    expect(keyRole('GERI_TEST', 'GERI_TEST', 'GERI_TEST')).toBe('secildiVeDogru')
    expect(keyRole('DOGRUDAN', 'DOGRUDAN', 'BASARISIZ')).toBe('secildi')
    expect(keyRole('BASARISIZ', 'DOGRUDAN', 'BASARISIZ')).toBe('dogru')
    expect(keyRole('DINLENME', 'DOGRUDAN', null)).toBe('soluk')
    expect(keyRole('DOGRUDAN', 'YOK', 'KARARSIZ')).toBe('soluk')
  })
  it('the close line `c-kap` (pilot kapTxt :645-651)', () => {
    expect(kap(null, false, null, null, null, 0, false, 12)).toEqual({ kind: 'kapanis' })
    expect(kap(null, true, 'offline', null, null, 0, false, 12)).toEqual({ kind: 'kapanis' })
    expect(kap('DOGRUDAN', true, 'nodata', null, null, 2, false, 12)).toEqual({ kind: 'void', reason: 'nodata' })
    expect(kap('DOGRUDAN', true, 'closed', null, null, 2, false, 12)).toEqual({ kind: 'void', reason: null })
    expect(kap('DOGRUDAN', false, null, null, null, 4, true, 12)).toEqual({ kind: 'kayit' })
    expect(kap('DOGRUDAN', false, null, null, null, 4, false, 12)).toEqual({ kind: 'okunuyor', mum: 5 })
    expect(kap('DOGRUDAN', false, null, null, null, 0, false, 12)).toEqual({ kind: 'okunuyor', mum: 1 })
    expect(kap('DOGRUDAN', false, null, null, null, 12, false, 12)).toEqual({ kind: 'okunuyor', mum: 12 })
    expect(kap('DOGRUDAN', false, null, 'KARARSIZ', null, 12, false, 12)).toEqual({ kind: 'kararsiz' })
    expect(kap('GERI_TEST', false, null, 'GERI_TEST', 3, 3, false, 12)).toEqual({ kind: 'karar', j: 3 })
    expect(kap('YOK', false, null, 'DINLENME', 7, 7, false, 12)).toEqual({ kind: 'karar', j: 7 })
  })
  it('the call line\'s range order (pilot :668-669)', () => {
    expect(rangeOrder(1, 10, 20)).toEqual([10, 20])
    expect(rangeOrder(-1, 10, 20)).toEqual([20, 10])
  })
})

describe('T1b frames 4-5 = iOS probe karneVeDefter (the Server\'s own ara / bitti scorecards)', () => {
  const h = (text: string, role: KRole): Cell => ({ text, role })
  const n = (x: number) => x
  const market: Record<string, unknown> = { DOGRUDAN: 3, GERI_TEST: 1, DINLENME: 0, BASARISIZ: 6, KARARSIZ: 2, bekleyen: 1, piyasaPayi: { DOGRUDAN: 0.3, GERI_TEST: 0.1, DINLENME: 0, BASARISIZ: 0.6 }, piyasaToplam: n(13) }
  const place = { turNo: 1, yer: 5 }
  it('frame 4 from the Server\'s ara scorecard', () => {
    const k4 = frame4(ara, market, place, 6, ['nodata', 'offline'], EN)
    expect(k4.pickColumns).toEqual(['YOUR PICK', 'N', 'HIT', 'MISS'])
    expect(k4.pickRows[0]).toEqual([h('STRAIGHT ON', 'metin'), h('2', 'metin'), h('1', 'veri'), h('1', 'zarar')])
    expect(k4.pickRows[1]).toEqual([h('RETEST, GO', 'metin'), h('1', 'metin'), h('1', 'veri'), h('0', 'zarar')])
    expect(k4.pickRows[2]).toEqual([h('REST, GO', 'metin'), EMPTY, EMPTY, EMPTY])
    expect(k4.pickRows[3]).toEqual([h('FAILS', 'metin'), h('1', 'metin'), h('0', 'veri'), h('1', 'zarar')])
    expect(k4.pickRows[4]).toEqual([h('NO CHOICE', 'soluk'), h('1', 'soluk'), EMPTY, EMPTY])
    expect(k4.pickRows).toHaveLength(5)
    expect(k4.totals[0]).toEqual({ label: 'HIT RATE', value: h('2/4', 'metin') })
    expect(k4.totals[1]).toEqual({ label: 'VOID · NO DATA', value: h('1', 'soluk') })
    expect(k4.notes).toHaveLength(3)
    expect(k4.notes[0]).toBe('VOID: the exchange record for its candles never came. No score.')
    expect(k4.notes.at(-1)).toBe('Grey rows: time ran out. Not counted toward the round.')
    expect(k4.roundBadge).toBe('ROUND 1 · 5/6')
    expect(k4.marketRows[0]).toEqual([h('STRAIGHT ON', 'metin'), h('3', 'metin'), h('30%', 'soluk')])
    expect(k4.marketRows[3]).toEqual([h('FAILS', 'metin'), h('6', 'metin'), h('60%', 'soluk')])
    expect(k4.marketRows[2]).toEqual([h('REST, GO', 'metin'), h('0', 'metin'), h('0%', 'soluk')])
    expect(k4.marketRows[4]).toEqual([h('UNDECIDED', 'soluk'), h('2', 'metin'), EMPTY])
    expect(k4.marketBadge).toBe('13 · 3 COINS')
    const bad = { ...market, piyasaPayi: { DOGRUDAN: null, GERI_TEST: 1.5, DINLENME: '0.2', BASARISIZ: -0.1 }, piyasaToplam: undefined }
    const k4pb = frame4(ara, bad, null, null, null, EN)
    expect(k4pb.marketRows.map((r) => r[2])).toEqual([EMPTY, EMPTY, EMPTY, EMPTY, EMPTY])
    expect(k4pb.marketBadge).toBe(DASH)
    expect(k4.marketColumns).toEqual(['PATH', 'N', 'SHARE'])
    const k4tr = frame4(ara, market, place, 6, null, TR)
    expect(k4tr.marketRows[0]![2]!.text).toBe('%30')
    expect(k4tr.notes).toEqual([TR.t('p15.griSatir')])
    const k4none = frame4(ara, null, null, 6, ['closed'], EN)
    expect(k4none.marketBadge).toBe(DASH)
    expect(k4none.marketRows[0]).toEqual([h('STRAIGHT ON', 'metin'), EMPTY, EMPTY])
    expect(k4none.roundBadge).toBe(DASH)
    expect(k4none.notes).toHaveLength(1)
    expect(frame4(ara, { ...market, DOGRUDAN: '3' }, null, null, null, EN).marketRows[0]![1]).toEqual(EMPTY)
  })
  it('frame 5 running → «—» + the empty line; the waiting line; the Server\'s ended empty scorecard; a won round; a broken one', () => {
    const k5a = frame5(ara, EN)
    expect(k5a.done).toBe(false)
    expect(k5a.triple.map((s) => s.value)).toEqual([EMPTY, EMPTY, EMPTY])
    expect(k5a.card.map((s) => s.value)).toEqual([EMPTY, EMPTY, EMPTY, EMPTY, EMPTY])
    expect(k5a.empty).toBe('No round finished yet. Rewards come after 6 called impulses.')
    const first = 'The sentence comes after 6 called impulses, from your own calls.'
    expect(waitingLines(true, ara, EN)).toEqual([first, 'Counted so far: 4'])
    expect(waitingLines(false, ara, EN)).toBeNull()
    expect(waitingLines(true, { ...ara, cumle: [] }, EN)).toBeNull()
    const { sayilan: _, ...noCount } = ara
    expect(waitingLines(true, noCount, EN)).toEqual([first, `Counted so far: ${DASH}`])
    const k5b = frame5(bitti, EN)
    expect(k5b.done).toBe(true)
    expect(k5b.triple.map((s) => s.value)).toEqual([h('0', 'metin'), h('0', 'metin'), EMPTY])
    expect(k5b.card[0]!.value).toEqual(EMPTY)
    expect(k5b.card[3]).toEqual({ label: 'ROUND WON', value: h('NO · not above the lazy pick', 'zarar'), wide: true })
    expect(k5b.empty).toBeNull()
    const won = { ...ara, puanlanan: 6, isabet: 4, kararsiz: 1, kazandi: true, tembel: { yol: 'GERI_TEST', isabet: 3 }, void: { n: 2 } }
    const k5c = frame5(won, EN)
    expect(k5c.triple.map((s) => s.value)).toEqual([h('6', 'metin'), h('4', 'kazanc'), h('3', 'vurgu')])
    expect(k5c.card[0]!.value).toEqual(h('4/6', 'metin'))
    expect(k5c.card[1]!.value).toEqual(h('RETEST, GO · 3/6', 'soluk'))
    expect(k5c.card[2]).toEqual({ label: 'UNDECIDED', value: h('1', 'soluk') })
    expect(k5c.card[3]!.value).toEqual(h('YES · beat the lazy pick', 'kazanc'))
    expect(k5c.card[4]!.value).toEqual(h('2', 'soluk'))
    expect(frame5(won, TR).card[0]!.value.text).toBe('4/6')
    const broken = { puanlanan: '6', kazandi: true, secim: [] }
    expect(frame5(broken, EN).done).toBe(false)
    expect(frame4(broken, null, null, null, null, EN).pickRows[0]![1]).toEqual(EMPTY)
    expect(frame4(broken, null, null, null, null, EN).totals[0]!.value).toEqual(EMPTY)
  })
  it('the orders = pilot PATHS + none / + U; the preview\'s market part flat (iOS piyasaOku)', () => {
    expect([...PICK_ORDER]).toEqual(['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ', 'YOK'])
    expect([...MARKET_ORDER]).toEqual(['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ', 'KARARSIZ'])
    const p = readPreview(fx('onizleme', 'dolu'))
    expect(p).not.toBeNull()
    const m = marketOf(p)!
    expect(frame4(ara, m, null, null, null, EN).marketRows.map((r) => r[1]!.text)).toEqual(MARKET_ORDER.map((y) => String((p!.piyasaYollari as Record<string, number>)[y])))
    expect(marketOf(readPreview(fx('onizleme', 'bos')))).toBeNull()
    expect(marketOf(null)).toBeNull()
  })
  it('the watch reader (iOS .bilinmeyen): a path this build does not know → null (no word made up); the symbol in chart form', () => {
    const row = { ...dolu[0]!, sonItkiler: [{ ...dolu[0]!.sonItkiler[1]!, yol: 'YENI_YOL' }, dolu[0]!.sonItkiler[1]!] }
    const w = readWatch([row])
    expect(w?.[0]?.sembol).toBe('BTC')
    expect(w?.[0]?.sonItkiler.map((i) => i.yol)).toEqual([null, 'GERI_TEST'])
    expect(pathShort(w![0]!.sonItkiler[0]!.yol, EN)).toBe(DASH)
  })
})

describe(`T2 the Server (${SREF})`, () => {
  const lesson = JSON.parse(server('src/content/sk/train/dersler/p16.json')) as { kalip: string; durum: string; sabitler: Record<string, { deger: unknown }> }
  const schema = server('src/features/sk-train/train.schema.ts')
  const listOf = (name: string) => JSON.parse(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`).exec(schema)?.[1]?.replace(/'/g, '"') ?? 'null') as string[] | null
  const constants = () => Object.fromEntries(Object.entries(lesson.sabitler).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }]))
  it('lesson P16 is `itki`; the constants the view reads', () => {
    expect(lesson.kalip).toBe('itki')
    expect(lessonSetup(constants())).toEqual({ symbols: ['BTC', 'ETH', 'SOL'], m: 12, callS: 60, rangeK: 1.5, volK: 1, bodyMin: 0.7, interval: '15m' })
  })
  it('K3: `denetimli` → not in the playable set (the registry line: w-train-x81); the vector is P16\'s', () => {
    const v = JSON.parse(server('tests/sk/train/vektorler/p16.json')) as { kalip: string; ders: string; yolAdlari: Record<string, string> }
    expect([v.kalip, v.ders]).toEqual(['itki', 'P16'])
    expect(Object.values(v.yolAdlari)).toEqual([...PATHS, 'KARARSIZ'])
    expect(playablePattern('itki')).toBe(lesson.durum === 'yayinda')
  })
  it('the names = the Server lists', () => {
    expect(listOf('ITKI_YOLLARI')).toEqual([...PATHS])
    expect(schema).toMatch(/export const ITKI_SONUC_YOLLARI = \[\.\.\.ITKI_YOLLARI, 'KARARSIZ'\]/)
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = ['Impulse.tsx', 'ImpulseParts.tsx', 'impulse/sunum.ts'].map((f) => read(`src/screens/train/patterns/${f}`)).join('\n')
    return [...new Set([...src.matchAll(/\bt\(\s*[`']((?:p\d\d|hata|durum|ikiplan)\.[A-Za-z.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)?.[1]
      ?.replace(/%(\d)\$@/g, '{{p$1}}')
      .replace(/%@/g, '{{p1}}')
      .replace(/%%/g, '%') ?? null
  for (const l of ['en', 'tr'] as const) {
    const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
    const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
    it(`${l}: every key the view says, the template keys (yol · yolKisa) and the OFFLINE badge`, () => {
      const keys = [...said(), ...PATHS.flatMap((y) => [`p16.yol.${y}`, `p16.yolKisa.${y}`])]
      expect(keys.length).toBeGreaterThan(50)
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
      expect(web['p07.cevrimdisiKisa']).toBe(iosLine(strings, 'sk.rozet.cevrimdisi'))
    })
  }
  it('no new word: every key is in the catalog in both languages', () => {
    const en = JSON.parse(read('src/i18n/en/train.json')) as Record<string, string>
    const tr = JSON.parse(read('src/i18n/tr/train.json')) as Record<string, string>
    expect(said().filter((k) => en[k] == null || tr[k] == null)).toEqual([])
  })
})

describe('T4 doctrine', () => {
  const strip = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*\*[\s\S]*?\*\//g, '')
  const view = strip(read('src/screens/train/patterns/Impulse.tsx'))
  const parts = strip(read('src/screens/train/patterns/ImpulseParts.tsx'))
  const pure = strip(read('src/screens/train/patterns/impulse/sunum.ts'))
  it('requests: the view none (its one action is player.decide); the scorecard one preview read through api/train.ts', () => {
    expect(view + pure).not.toMatch(/fetch|apiGet|apiPost|XMLHttpRequest/)
    expect(view).toContain('player.decide(r.id, { yol: path })')
    expect(parts.match(/fetchPreview\(/g)).toHaveLength(1)
    expect(parts).not.toMatch(/\bfetch\(|apiGet|apiPost/)
  })
  it('no literal colour; one TrainChart; the four keys only from PATHS', () => {
    expect(view + parts + pure).not.toMatch(/#[0-9a-fA-F]{3,6}\b|rgba?\(/)
    expect(view.match(/<TrainChart /g)?.length).toBe(1)
    expect(view).toContain('PATHS.map((y)')
  })
  it('KARAR 61: no client measure — ATR, the ratios, the body, the path, the hit and j are only read', () => {
    expect(view + parts + pure).not.toMatch(/wilder|\.high\s*-|\.low\b|\/ atr|ortHacim\s*\/|itkiOlc|itkiSinifi/)
    expect(pure).not.toMatch(/isabet\s*=\s*[^=>]|secim\s*===\s*yol\b/)
    // The ✓ is the one display exception (iOS + pilot): a comparison against the lesson's constants only.
    expect(/export function measureRows[\s\S]*?\n\}/.exec(pure)![0]).toMatch(/rangeK != null && o\.aralikBirim >= rangeK/)
    expect(/export function measureRows[\s\S]*?\n\}/.exec(pure)![0]).toMatch(/volK != null && o\.hacimKati > volK/)
    // The unit conversions: the server's 0-1 share → percent (shareCell) and the ✓'s BODY_MIN ratio, both the shared ratePercent.
    expect(pure.match(/ratePercent\(/g)).toHaveLength(2)
    expect(pure).toContain('o.govdeYuzdesi >= ratePercent(bodyMin)')
  })
  it('the countdown is display only; the keys are never locked by the local clock; WINDOW_CLOSED from the server', () => {
    expect(view).toMatch(/const open = live && !p\.busy && g\?\.yol == null/)
    expect(view).toContain("if (f === 'WINDOW_CLOSED') setClosedRound(r.id)")
    expect(view).not.toMatch(/left\s*[<>]=?\s*0[^.]/)
  })
  it('OFFLINE is a failed read only: the decision\'s own refusal (kept in player.failure) does not turn the screen OFFLINE', () => {
    expect(view).toContain('readFailed={player.failure != null && player.failure !== decisionFailure}')
  })
  it('sound: the press is the player\'s action; an accepted pick is `open` once; tabs silent', () => {
    expect(view).toContain("if (f == null) playTrain('open')")
    expect(parts).not.toMatch(/playTrain/)
  })
})

// ── T5 the frames ────────────────────────────────────────────────────────────────────────────────────────────────────
const SRV = JSON.parse(read('karne/web/w-16/fikstur.json')) as { kaynak: { cekildiMs: number; server: string }; sabitler: Record<string, { deger: unknown }>; cagriSonKararMs: number; seferler: Record<'cagri' | 'bekleme' | 'biten', unknown>; onizleme: unknown }
const SETUP = lessonSetup(Object.fromEntries(Object.entries(SRV.sabitler).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))
const campaign = (k: 'cagri' | 'bekleme' | 'biten') => parseCampaign(SRV.seferler[k])!
const NOW = SRV.cagriSonKararMs - 37_000
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/\s+/g, ' ')
function draw(lng: 'en' | 'tr', over: Partial<ImpulseViewProps>): string {
  setLang(lng)
  const p: ImpulseViewProps = {
    setup: SETUP, campaignOpen: true, rounds: [], watch: null, readFailed: false, selected: null, onSelect: () => {}, busy: false, closedRound: null, decisionFailure: null,
    onDecide: () => {}, nowMs: NOW, chart: false, ...over,
  }
  return renderToStaticMarkup(createElement(ImpulseView, p))
}
const fromCampaign = (k: 'cagri' | 'bekleme' | 'biten'): Partial<ImpulseViewProps> => {
  const c = campaign(k)
  return { rounds: c.rounds, watch: readWatch(c.watch?.p16Izleme), campaignOpen: c.state === 'ACIK' }
}
// iOS's fixture visible states as rounds (their own sonuc / VOID).
const iosRound = (id: string, g: unknown, over: Partial<Round> = {}): Round => ({ id, seq: 1, pattern: 'itki', state: 'BEKLIYOR', symbol: 'BTCUSDT', interval: '15m', decision: {}, result: null, netP1x: null, feeP1x: 0, createdAt: 'x', closedAt: null, fills: [], visible: g as Record<string, unknown>, ...over })

describe('T5 drawn states (the Server fixture: its own functions on today\'s real candles)', () => {
  it('the scenes decode (web readers); the Server sha', () => {
    for (const k of ['cagri', 'bekleme', 'biten'] as const) {
      const c = campaign(k)
      expect(c, k).not.toBeNull()
      for (const r of c.rounds) expect(readVisible(r.visible), `${k} ${r.id}`).not.toBeNull()
    }
    expect(readWatch(campaign('cagri').watch?.p16Izleme)).toHaveLength(3)
    expect(readPreview(SRV.onizleme)).not.toBeNull()
    expect(SRV.kaynak.server).toMatch(/^[0-9a-f]{40}$/)
  })
  it('the call (EN): the amber card, the countdown 0:37, the call line, UP/DOWN, three measures, the four keys pickable, the instruction', () => {
    const f = fromCampaign('cagri')
    const call = awaitingCall(f.rounds!)!
    const g = readVisible(call.visible)!
    const h = draw('en', f)
    const t = textOf(h)
    expect(h).toContain('data-p16-mode="cagri"')
    expect(h).toContain('data-p16-call="open"')
    expect(h).toContain('!border-gold')
    expect(t).toContain(`IMPULSE ${arrow(g.yon)} ${short(g.sym)}`)
    expect(h).toMatch(/data-p16-left="true"[^>]*>0:37</)
    expect(t).toContain(callLine(g.itkiMumMs, g.yon, call.decision.kapanis as number, call.decision.alt as number, call.decision.ust as number, EN))
    expect(h).toContain(`data-p16-side="${g.yon > 0 ? 'up' : 'down'}"`)
    expect(t).toContain(times(g.ol.aralikBirim, 'en'))
    // two cards drawn: the live call's four keys are pickable; the frozen (scored) card's are not
    expect(h.match(/data-p16-key-role="secilebilir"/g)).toHaveLength(4)
    expect(h.match(/<button[^>]*data-p16-key=/g)!.filter((k) => !k.includes('disabled=""'))).toHaveLength(4)
    expect(t).toContain(EN.t('p16.secTalimat'))
    expect(t).toContain(EN.t('p16.kapanisNotu', { p1: '12' }))
    // The tab of the call's symbol: IMPULSE ↑/↓ amber.
    expect(t).toContain(EN.t('p16.itki', { p1: arrow(g.yon) }))
  })
  it('the frozen card (TR): the scored card under the call — its pick, CANDLE n/12, «Seçtiğin … · puanlanıyor», keys locked', () => {
    const f = fromCampaign('cagri')
    const fr = frozenCard(f.rounds!)!
    const g = readVisible(fr.visible)!
    const h = draw('tr', f)
    expect(h).toContain('data-p16-call="frozen"')
    // KARAR 145 two colours: the decision awaited amber ● (the call) · the scored card WAITING muted, no dot
    expect(h.match(/rounded-full bg-current/g)).toHaveLength(1)
    expect(h).toMatch(/data-p16-key="GERI_TEST" data-p16-key-role="secildi"/)
    expect(textOf(h)).toContain(altText(alt(g.yol!, false, null, null, null, g.mumSayisi, g.kayitBekleniyor), 12, TR))
    expect(textOf(h)).toContain(TR.t('p16.okunuyor', { p1: String(g.mumSayisi + 1), p2: '12' }))
    expect(textOf(h)).toContain(TR.t('p16.mum', { p1: `${g.mumSayisi}/12` }))
  })
  it('waiting (EN): THIS CANDLE with the server\'s forming measure + ✓ only where it held + LAST IMPULSES ≤ 3 + the frozen scored card', () => {
    const f = fromCampaign('bekleme')
    const h = draw('en', f)
    const t = textOf(h)
    expect(h).toContain('data-p16-mode="bekleme"')
    const row = f.watch!.find((r) => r.sembol === 'BTC')!
    const m = measureRows(row.buMum, 1.5, 1, 0.7, 'en')
    expect(t).toContain(m.aralik)
    expect(h.match(/data-p16-tick/g)?.length ?? 0).toBe([m.aralikTik, m.hacimTik, m.govdeTik].filter(Boolean).length)
    expect(h).toContain(`data-p16-last="${lastImpulses(f.watch!.map((r) => r.sonItkiler)).length}"`)
    const tr = tripleText(row, 'en')
    expect(t).toContain(`${tr.unit} ${EN.t('p15.fiyat')}`.split(' ')[0]!)
    expect(t).toContain(tr.price!)
    expect(h).toContain('data-p16-call="frozen"')
    expect(t).not.toContain(EN.t('p16.cagriYok'))
  })
  it('ended (TR): no tabs, no mode card; the last ended card with its result (HIT/MISS) and the path that played out (data)', () => {
    const f = fromCampaign('biten')
    const h = draw('tr', f)
    expect(h).toContain('data-p16-mode="kapali"')
    expect(h).not.toContain('role="tablist"')
    const fr = frozenCard(f.rounds!)!
    const s = fr.result as Record<string, unknown>
    expect(h).toContain(`data-p16-key="${s.yol}" data-p16-key-role="${s.secim === s.yol ? 'secildiVeDogru' : 'dogru'}"`)
    expect(textOf(h)).toContain(TR.t(s.isabet ? 'p10.isabet' : 'p10.iska'))
    expect(textOf(h)).toContain(TR.t('p16.kararMumu', { p1: String(s.j) }))
  })
  it('OFFLINE (TR, iOS fixture): the badge + the lesson line; warming up (EN): the loading card; no call → the honest line', () => {
    const watch = readWatch(dolu)
    const o = draw('tr', { watch, readFailed: true })
    expect(o).toContain('data-p16-mode="cevrimdisi"')
    expect(textOf(o)).toContain(TR.t('p16.cevrimdisi'))
    expect(textOf(o)).toContain('ÇEVRİMDIŞI')
    const n = draw('tr', { watch: null })
    expect(n).toContain('data-p16-mode="cevrimdisi"')
    const w = draw('en', { watch, selected: 'SOL' })
    expect(w).toContain('data-p16-mode="isinma"')
    expect(textOf(w)).toContain('Loading the last 400 candles')
    expect(textOf(w)).toContain(EN.t('p16.cagriYok'))
  })
  it('the call answers: WINDOW_CLOSED → one line in place of the keys; a refusal above the keys (loss); busy → keys off', () => {
    const r = iosRound('a', { ...acik, sonKararMs: NOW + 20_000 })
    const c = draw('en', { rounds: [r], watch: readWatch(dolu), closedRound: 'a', decisionFailure: 'WINDOW_CLOSED' })
    expect(c).not.toContain('data-p16-key=')
    expect(textOf(c)).toContain(appWords('en').t('hata.WINDOW_CLOSED'))
    const x = draw('en', { rounds: [r], watch: readWatch(dolu), decisionFailure: 'INVALID_DECISION' })
    expect(x).toMatch(/role="status" class="[^"]*text-ember">[^<]+<\/p><div class="flex flex-col gap-2"><button/)
    const b = draw('en', { rounds: [r], watch: readWatch(dolu), busy: true })
    expect(b.match(/<button[^>]*data-p16-key=/g)!.every((k) => k.includes('disabled=""'))).toBe(true)
    const live = draw('en', { rounds: [r], watch: readWatch(dolu) })
    expect(live.match(/<button[^>]*data-p16-key=/g)!.some((k) => k.includes('disabled=""'))).toBe(false)
  })
  it('VOID (EN, iOS fixture shape): the bottom line says its reason; an unknown reason is plain VOID', () => {
    const off = iosRound('v', secildi, { state: 'VOID', result: { void: 'offline' } })
    expect(textOf(draw('en', { rounds: [off], watch: readWatch(dolu) }))).toContain(EN.t('p16.void.offline'))
    const unk = iosRound('v', secildi, { state: 'VOID', result: { void: 'closed' } })
    const h = draw('en', { rounds: [unk], watch: readWatch(dolu) })
    expect(h).toMatch(/data-p16-alt="void"[^>]*>VOID</)
  })
  it('the round place (iOS SKTrainTurYeri = Server gecerliTurYeri): positive integers only', () => {
    expect(placeOf({ turNo: 1, yer: 4 })).toEqual({ turNo: 1, yer: 4 })
    expect([placeOf(null), placeOf({ turNo: 0, yer: 1 }), placeOf({ turNo: 1, yer: 1.5 }), placeOf({ turNo: '1', yer: 1 }), placeOf(7)]).toEqual([null, null, null, null, null])
  })
  it('the cards (iOS kartlar): running only; the frozen card is the scored one, else the latest ended', () => {
    const f = fromCampaign('cagri')
    expect(cardRefs(f.rounds!).map((c) => c.secim)).toEqual(f.rounds!.filter((r) => r.state === 'ACIK' || r.state === 'BEKLIYOR').map((r) => readVisible(r.visible)!.yol))
    const ended = fromCampaign('biten').rounds!
    expect(frozenCard(ended)!.seq).toBe(Math.max(...ended.map((r) => r.seq)))
    expect(awaitingCall(ended)).toBeNull()
  })
  it('frames 4-5 from the Server\'s own scorecards (EN running · TR ended)', () => {
    const run = campaign('cagri')
    const pr = readPreview(SRV.onizleme)!
    setLang('en')
    const h = renderToStaticMarkup(createElement(P16ScorecardView, { scorecard: run.interimScorecard!, open: true, market: marketOf(pr), place: { turNo: 1, yer: 4 }, roundSize: 6, voidReasons: [], w: EN }))
    // FINDING (orkestra report): the Server's interim scorecard (`itkiKarnesi`, the same function while ACIK) carries
    // `kazandi` once a lazy pick exists, so iOS kare5 — «values only on an ended campaign (kazandi set)» — reads a running
    // round as done. The web follows iOS byte for byte (the source); the running empty line shows only before a lazy pick.
    expect(run.interimScorecard!.kazandi).not.toBeNull()
    expect(h).toContain('data-p16-scorecard="done"')
    expect(h).toContain('data-p16-market="on"')
    expect(textOf(h)).toContain(`${pr.piyasaToplam} · 3 COINS`)
    expect(textOf(h)).toContain('ROUND 1 · 4/6')
    const early = renderToStaticMarkup(createElement(P16ScorecardView, { scorecard: ara, open: true, market: null, place: null, roundSize: 6, voidReasons: null, w: EN }))
    expect(early).toContain('data-p16-scorecard="running"')
    expect(textOf(early)).toContain(EN.t('p16.karne.bos'))
    expect(textOf(early)).toContain('Counted so far: 4')
    const end = campaign('biten')
    setLang('tr')
    const k = renderToStaticMarkup(createElement(P16ScorecardView, { scorecard: end.scorecard!, open: false, market: null, place: { turNo: 1, yer: 6 }, roundSize: 6, voidReasons: [], w: TR }))
    expect(k).toContain('data-p16-scorecard="done"')
    expect(k).toContain('data-p16-market="empty"')
    const k5 = frame5(end.scorecard!, TR)
    for (const s of k5.card) expect(textOf(k)).toContain(s.value.text)
    expect(k).toContain('data-p16-wide')
    expect(textOf(k)).toContain(TR.t('p15.griSatir'))
  })
  it('words (pure): tab words, path words, the call line, the range-unit digits by the reference price (KARAR 154)', () => {
    expect(tabWord({ kind: 'kayit', counter: '3/12' }, EN)).toBe(EN.t('p15.sekme.kayit', { p1: '3/12' }))
    expect(tabWord({ kind: 'yok' }, EN)).toBe(DASH)
    expect([pathShort('KARARSIZ', EN), pathShort('YOK', EN), pathShort('X', EN), pathShort(null, EN)]).toEqual(['UNDECIDED', 'NO CHOICE', DASH, DASH])
    // landing X192 (KARAR 154 a): the expected prices come from the digits table (`fmtPrice` / `priceDigits`), never a literal.
    const usd = (n: number) => `$${fmtPrice(n, 'en')}`
    expect(callLine(0, 1, 100, 90, 110, EN, 'UTC')).toBe(EN.t('p16.cagri.satir', { p1: '00:00', p2: usd(100), p3: usd(90), p4: usd(110) }))
    expect(callLine(0, -1, 100, 90, 110, EN, 'UTC')).toBe(EN.t('p16.cagri.satir', { p1: '00:00', p2: usd(100), p3: usd(110), p4: usd(90) }))
    expect(callLine(0, 1, null, null, 110, EN, 'UTC')).toBe(EN.t('p16.cagri.satir', { p1: '00:00', p2: DASH, p3: DASH, p4: usd(110) }))
    expect(gapText(312.7, 69172, 'en')).toBe('$312.70')
    expect(gapText(312.7, 69172, 'tr')).toBe('$312,70')
    expect(gapText(0.512, 150.2, 'en')).toBe(`$${fmtNumber(0.512, 'en', { min: priceDigits(150.2), max: priceDigits(150.2) })}`) // the reference's digits
    expect(gapText(0.512, 150.2, 'en')).not.toBe(`$${fmtNumber(0.512, 'en', { min: priceDigits(0.512), max: priceDigits(0.512) })}`) // not its own
    expect(gapText(1, null, 'en')).toBe('$1.00')
    expect(tripleText(null, 'en')).toEqual({ unit: null, price: null, volume: null })
    expect(kapText({ kind: 'void', reason: 'nodata' }, 12, EN)).toBe(EN.t('p16.void.nodata'))
    expect(kapText({ kind: 'karar', j: null }, 12, EN)).toBe(EN.t('p16.kararMumu', { p1: DASH }))
    expect(altText({ kind: 'yol', secim: 'DOGRUDAN', yol: 'BASARISIZ', isabet: null }, 12, EN)).toBe(`${EN.t('p15.sectin', { p1: 'STRAIGHT ON' })} · ${EN.t('p16.durum.yol', { p1: 'FAILS' })}`)
  })
})

export type { Words }
