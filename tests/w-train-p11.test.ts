// Web W-11: P11 `tp-sl-tur` (kip P11, «Fees inside R») — iOS SKKalipTpSlTur's P11 kip and SKP11Karnesi's twin (pilot P11-T130).
// The lesson is `denetimli` on the Server (TRAIN-ESLIK K3): the view is written and tested, but it is NOT in the playable set
// until the Server lists it; the frames come from the Server-shaped fixture (karne/web/w-11/fikstur.json).
//   Y1 the scorecard (kare 4–5): the pure layer against the iOS I-P11b guard's OWN oracle (`kahin`, read by git show and run by
//      python3 -I on the iOS fixture, EN, every field of the six cases) + its hand-written TR table + the probe's broken
//      inputs; the Server's OWN scorecard halfway (its functions on its real vector) = the iOS fixture's `ara` case
//   Y2 the kip and the body from the Server's lesson file: P11's constants are the P11 kip (stop grid = the Server's own
//      preview grid, candles `IVLER`, default `IV`); no P01/P05 trigger in them (iOS guard sk_tpsl_kip_yok_p11 K2); P11 is
//      `denetimli` → not playable (K3); START's body = Server `p11GovdeCoz` {iv, slAtr}
//   Y3 kare 2 on the Server's preview (real candles): rows EN + TR, the answer of another choice draws «—», no live price →
//      the OFFLINE line, no ATR → LOADING; the loop's step (429 keeps the last answer)
//   Y4 kare 3 on the Server's running round (its dolum fixture TurDto): the ticket EN + TR
//   Y5 the drawn states (SSR): before a round · a running round · VOID · the scorecard section · no kip → the one line
//   Y6 every iOS P11 word (sk.train.p11.* in the two iOS files) = the web catalog, EN + TR
//   Y7 doctrine: no request but the preview, no literal colour, no upper-casing, no Turkish letters, P01/P05 untouched
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail } from '../src/api/train'
import { readPreview, readVisible } from '../src/api/train/tp-sl-tur'
import type { P11OnizlemeDto } from '../src/api/train-sozlesme'
import type { Player } from '../src/store/sunucu/train'
import { PatternSlot } from '../src/screens/train/patterns'
import { playableLesson } from '../src/screens/train/parts'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import { PLAYABLE_KIPS, tpSlKip, tpSlPlayable } from '../src/screens/train/patterns/tp-sl-tur/kip'
import { lastVoid, p11Choice, p11PreviewStep } from '../src/screens/train/patterns/tp-sl-tur/P11'
import {
  P11Scorecard,
  candleName,
  currentPreview,
  kare4,
  ledgerHead,
  openRowNo,
  openSeconds,
  p11Words,
  previewLines,
  previewState,
  sameFeeRows,
  ticketLines,
  waitingLine,
  type Kare4,
  type OpenRound,
} from '../src/screens/train/patterns/tp-sl-tur/P11Parts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'ad621233' // iOS origin/sk with X198 (W-11 was 8c359da5)
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const serverFile = (p: string): string | null => {
  try {
    return readFileSync(join(SERVER, p), 'utf8')
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-train-p11: NOT MEASURED - ${why}\n`)
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
afterAll(() => setLang('en'))

type Obj = Record<string, unknown>
// The Server's own output (karne/web/w-11/fikstur.ts): previews on real candles, the dolum fixture's running round, the scorecards.
const FIX = JSON.parse(read('karne/web/w-11/fikstur.json')) as {
  durum: string
  constants: Record<string, { deger: number | string }>
  sentences: { en: Record<string, string>; tr: Record<string, string> }
  onizleme1m: unknown
  onizleme15m: unknown
  onizlemeCanliYok: unknown
  onizlemeAtrYok: unknown
  acikTur: Obj
  ara: Obj
  bitti: Obj
}
const constants: LessonDetail['constants'] = Object.fromEntries(Object.entries(FIX.constants).map(([k, v]) => [k, { value: v.deger, trace: 'x' }]))
const preview = (x: unknown) => readPreview.P11(x)!

// ── Y1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// The probe's output shape (sk_p11_karne_probe.swift `cevap`): cells as [text, role].
const cell = (c: { text: string; role: string }) => [c.text, c.role]
const probeShape = (k: Kare4) => ({
  rozet: k.badge,
  defter: k.ledger.map((r) => r.cells.map(cell)),
  acikSatir: (() => {
    const i = k.ledger.findIndex((r) => r.open)
    return i < 0 ? null : i + 1
  })(),
  altSatir: k.footer,
  tp: cell(k.tp),
  kayip: cell(k.lost),
  brut: cell(k.gross),
  ucretEtiketi: k.feeLabel,
  ucret: cell(k.fee),
  net: cell(k.net),
  ort1m: cell(k.avg1m),
  ort15m: cell(k.avg15m),
})
type IosFix = { acikGorunur: Obj; durumlar: { ad: string; durum: string; karne: Obj }[] }
type Oracle = { HEDEF: number; SURE: string; TR_ELLE: Record<string, Record<string, unknown>>; en: Record<string, Record<string, unknown>> }
// The guard's own oracle: from `HEDEF = ` to `def yorumsuz(` (constants + the TR table) and from `def q(` to `def davranis(`
// (the helpers + `kahin`), evaluated by python3 alone (-I) on the iOS fixture with the iOS EN strings and stringsdict.
function p11Oracle(fx: string, strings: string, stringsdict: string): Oracle {
  const src = git(IOS, IOS_REF, 'tools/numbers/sk_p11_karne_guard.py')
  if (src == null) throw new Error(`iOS ${IOS_REF}: sk_p11_karne_guard.py not readable`)
  const cut = (a: string, b: string) => {
    const i = src.indexOf(a)
    const j = src.indexOf(b, i)
    if (i < 0 || j < i) throw new Error(`p11 guard: ${a} … ${b} not found`)
    return src.slice(i, j)
  }
  const code = [
    'from __future__ import annotations',
    'import json, sys, re, plistlib',
    'from decimal import ROUND_HALF_UP, Decimal',
    cut('\nHEDEF = ', '\ndef yorumsuz('),
    cut('\ndef q(', '\ndef davranis('),
    'd = json.loads(sys.stdin.read())',
    'f = json.loads(d["fx"])',
    'en = {m.group(1): m.group(2).replace(\'\\\\"\', \'"\') for m in re.finditer(r\'^"([^"]+)"\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)";\', d["strings"], re.M)}',
    'sd = plistlib.loads(d["stringsdict"].encode())',
    'cogul = {a: sd.get(a, {}).get("n", {}) for a in ("sk.train.p11.kalan",)}',
    'out = {x["ad"]: kahin(x["karne"], f["acikGorunur"] if x["durum"] == "ACIK" else None, en, cogul) for x in f["durumlar"]}',
    'sys.stdout.write(json.dumps({"HEDEF": HEDEF, "SURE": SURE, "TR_ELLE": TR_ELLE, "en": out}))',
  ].join('\n')
  return JSON.parse(execFileSync('python3', ['-I', '-c', code], { encoding: 'utf8', input: JSON.stringify({ fx, strings, stringsdict }) })) as Oracle
}
const path = (o: unknown, p: string): unknown => p.split(/\.|\[(\d+)\]/).filter(Boolean).reduce<unknown>((x, k) => (x as Record<string, unknown>)?.[k], o)

describe(`Y1 the scorecard = the iOS I-P11b guard (iOS ${IOS_REF})`, () => {
  const fxText = git(IOS, IOS_REF, 'tools/numbers/sk_p11_karne_fikstur.json')
  const strings = git(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/Localizable.strings')
  const dict = git(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/Localizable.stringsdict')
  if (!fxText || !strings || !dict) throw new Error(`iOS ${IOS_REF}: P11 fixture or catalog not readable`)
  const fx = JSON.parse(fxText) as IosFix
  const g = p11Oracle(fxText, strings, dict)
  const a = fx.acikGorunur
  const open: OpenRound = { iv: a.iv as string, feeRate: a.ucretOrani as number, entryMs: a.girisMs as number }
  const now = (a.girisMs as number) + 3_720_000
  const draw = (karne: Obj, running: boolean, l: 'en' | 'tr') => kare4(karne, { target: g.HEDEF, open: running ? open : null, feeRate: 0.001, nowMs: now }, p11Words(l))
  it('every case, every field, EN (the oracle) — six cases, ten rows each', () => {
    expect(fx.durumlar.map((x) => x.ad).sort()).toEqual(['ara', 'bos', 'hepsiKarda', 'tpYok', 'uzun', 'void2'])
    for (const x of fx.durumlar) {
      const want = g.en[x.ad]!
      const got = probeShape(draw(x.karne, x.durum === 'ACIK', 'en')) as Record<string, unknown>
      got.bekleme = waitingLine({ campaignOpen: x.durum === 'ACIK', scorecard: x.karne, roundsDone: Number(x.karne.n ?? 0), target: g.HEDEF }, p11Words('en'))
      for (const f of Object.keys(want)) expect({ ad: x.ad, f, v: got[f] }).toEqual({ ad: x.ad, f, v: want[f] })
      expect((got.defter as unknown[]).length).toBe(g.HEDEF)
    }
  })
  it('the hand-written TR table (Onay 223 bytes)', () => {
    expect(g.SURE).toBe('1:02:00')
    for (const [ad, fields] of Object.entries(g.TR_ELLE)) {
      const x = fx.durumlar.find((y) => y.ad === ad)!
      const got = probeShape(draw(x.karne, x.durum === 'ACIK', 'tr')) as Record<string, unknown>
      got.bekleme = waitingLine({ campaignOpen: x.durum === 'ACIK', scorecard: x.karne, roundsDone: Number(x.karne.n ?? 0), target: g.HEDEF }, p11Words('tr'))
      for (const [f, v] of Object.entries(fields)) expect({ ad, f, v: path(got, f) }).toEqual({ ad, f, v })
    }
  })
  it('the probe’s broken inputs: text n, unknown candle and exit, a huge and a fractional i, no target, a huge target', () => {
    const en = p11Words('en')
    const bad = kare4({ n: 'x', turlar: [{ i: 1, iv: '7x', res: 'BE', stopYuzde: 'a' }, { i: 1e12, res: 'TP' }, { i: 2.5, res: 'TP' }] }, { target: 10, open, feeRate: null, nowMs: now }, en)
    const s = probeShape(bad)
    expect([s.rozet, s.acikSatir]).toEqual(['—', 2])
    expect(s.defter[0]).toEqual([['1', 'soluk'], ['7x', 'metin'], ['—', 'soluk'], ['—', 'soluk'], ['—', 'soluk'], ['—', 'soluk'], ['—', 'soluk']])
    expect(s.defter.length).toBe(10)
    expect([s.tp, s.net, s.ucretEtiketi]).toEqual([['—', 'soluk'], ['—', 'soluk'], 'FEE · —'])
    const free = probeShape(kare4({ n: 2, turlar: [{ i: 1 }, { i: 2 }] }, { target: null, open, feeRate: 0.001, nowMs: now }, en))
    expect([free.defter.length, free.acikSatir]).toEqual([3, 3])
    expect(kare4({ n: 0 }, { target: 1_000_000, open: null, feeRate: 0.001, nowMs: now }, en).ledger.length).toBe(100)
    expect([openRowNo(4, 3, 10), openRowNo(null, 3, 10), openRowNo(10, 10, 10), openRowNo(9, 9, 10), openRowNo(1e15, 0, null)]).toEqual([5, 4, null, 10, 1])
    expect([openSeconds(0, 1e300), openSeconds(5_000, 1_000), openSeconds(0, 12_999)]).toEqual([1_000_000_000, 0, 12])
    // a cent-zero round (gross or net exactly $0.00): unsigned, the muted role (iOS `para`: direction 0 → soluk); the fee
    // too since X198 (iOS `para(… { -$0 })`, was `.metin`)
    const zero = probeShape(kare4({ n: 1, tp: 1, turlar: [{ i: 1, iv: '1m', res: 'TP', brutP1x: 0, netP1x: 0, stopYuzde: 0.1, ucretOrani: 0.5 }], brutP1x: 0, netP1x: 0, ucretP1x: 0 }, { target: 10, open: null, feeRate: 0.001, nowMs: now }, en))
    expect([zero.defter[0]![5], zero.defter[0]![6], zero.brut, zero.net, zero.ucret]).toEqual([['$0.00', 'soluk'], ['$0.00', 'soluk'], ['$0.00', 'soluk'], ['$0.00', 'soluk'], ['$0.00', 'soluk']])
  })
  it('the Server’s own scorecard halfway (its functions on its vector, 4 closed + 1 VOID) = the iOS fixture’s `ara` case, drawn the same', () => {
    const ara = fx.durumlar.find((x) => x.ad === 'ara')!.karne
    const strip = (k: Obj) => ({ ...k, turlar: (k.turlar as Obj[]).map(({ sureS: _s, ...r }) => r) })
    expect(strip(FIX.ara)).toEqual(strip(ara))
    expect(probeShape(draw(FIX.ara, true, 'en'))).toEqual(probeShape(draw(ara, true, 'en')))
    // the whole campaign: ten rows, no «rounds left», the sentence is the Server's (the waiting line goes)
    const done = probeShape(kare4(FIX.bitti, { target: 10, open: null, feeRate: 0.001, nowMs: now }, p11Words('en')))
    expect([done.rozet, done.altSatir, done.defter.every((r) => r[1]![0] !== '—')]).toEqual(['10 / 10', 'VOID: 1', true])
    expect(waitingLine({ campaignOpen: false, scorecard: FIX.bitti, roundsDone: 10, target: 10 }, p11Words('en'))).toBeNull()
    expect(waitingLine({ campaignOpen: true, scorecard: FIX.bitti, roundsDone: 10, target: 10 }, p11Words('en'))).toBeNull()
  })
})

// ── Y2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type LessonFile = { kalip: string; durum: string; sabitler: Record<string, { deger: number | string | boolean }> }
const lessonFile = (id: string): LessonFile | null => {
  const s = serverFile(`src/content/sk/train/dersler/${id}.json`)
  return s == null ? null : (JSON.parse(s) as LessonFile)
}
const constantsOf = (f: LessonFile): LessonDetail['constants'] => Object.fromEntries(Object.entries(f.sabitler).map(([k, v]) => [k, { value: v.deger, trace: 'x' }]))

describe('Y2 the kip, the body and the playable set = the Server', () => {
  it('P11’s constants are the P11 kip: the stop grid = the Server preview’s own grid, the candles `IVLER`, the default `IV`', () => {
    const f = lessonFile('p11')
    if (!f) return notMeasured(`no Server checkout at ${SERVER}`)
    expect(f.kalip).toBe('tp-sl-tur')
    expect(f.sabitler).toEqual(FIX.constants)
    const k = tpSlKip(constantsOf(f))!
    expect(k.kind).toBe('p11')
    if (k.kind !== 'p11') return
    const o = preview(FIX.onizleme1m)
    expect(k.stop.values).toEqual(o.secenekler!.sl.map((x) => x.kat))
    expect(k.stop.values[k.stop.defaultIndex]).toBe(o.kaydirici.varsayilan)
    expect([k.stop.values[0], k.stop.values.at(-1), k.stop.step]).toEqual([o.kaydirici.min, o.kaydirici.max, o.kaydirici.adim])
    expect([k.intervals, k.defaultInterval, k.tpTimes]).toEqual([String(f.sabitler.IVLER!.deger).split(','), f.sabitler.IV!.deger, f.sabitler.TP_KAT!.deger])
  })
  it('no P01/P05 trigger in P11’s names (iOS sk_tpsl_kip_yok_p11 K2): without `STOP_*` the lesson is no kip, never P01', () => {
    const names = git(IOS, IOS_REF, 'tools/numbers/sk_p11_sabit_adlari.txt')
    if (!names) return notMeasured('no sk_p11_sabit_adlari.txt')
    const list = names.split(/\s+/).filter((x) => /^[A-Z_]+$/.test(x))
    expect(list.length).toBeGreaterThanOrEqual(10)
    for (const x of ['TP_SL_MIN', 'TP_SL_MAX', 'TP_SL_ADIM', 'TP_SL_VARSAYILAN', 'FLAG_MS', 'SERIES', 'SYMS']) expect([x, list.includes(x), x in FIX.constants]).toEqual([x, false, false])
    const noStop = Object.fromEntries(Object.entries(constants).filter(([k2]) => !k2.startsWith('STOP_')))
    expect(tpSlKip(noStop)).toBeNull()
  })
  it('K3: P11 is `denetimli` on the Server → not playable here (the playable set follows the Server listing)', () => {
    const f = lessonFile('p11')
    expect(f?.durum ?? FIX.durum).toBe('denetimli')
    expect(PLAYABLE_KIPS).not.toContain('p11')
    expect(tpSlPlayable(constants)).toBe(false)
    expect(playableLesson({ id: 'P11', pattern: 'tp-sl-tur', constants } as LessonDetail)).toBe(false)
    expect(SCORECARD_SECTIONS.P11).toBe(P11Scorecard)
  })
  it('START’s body = Server `p11GovdeCoz` {iv, slAtr}: the client sends no TP, no ATR', () => {
    const v = read('src/screens/train/patterns/tp-sl-tur/P11.tsx')
    expect(v).toContain("player.openRound('tp-sl-tur', { iv: choice.iv, slAtr: choice.slAtr })")
    expect(v).toContain('fetchPreview(campaign.id, { iv: askIv, slAtr: askSl }, readPreview.P11, ctl.signal)')
    const s = serverFile('src/features/sk-train/kalip/tp-sl-tur.ts')
    if (!s) return notMeasured('no Server tp-sl-tur.ts')
    expect(s).toMatch(/export function p11GovdeCoz\(s: DersSabitleri, govde: unknown\): \{ iv: string; slAtr: number \}/)
    expect(v).not.toMatch(/tpAtr|atr:/)
  })
  it('the choice: a running round’s decision first, then the pick, then the constants’ defaults', () => {
    const k = tpSlKip(constants)
    if (k?.kind !== 'p11') throw new Error('P11 kip')
    expect(p11Choice({ running: null, iv: null, stopIndex: null, defaultInterval: k.defaultInterval, stop: k.stop })).toEqual({ iv: '15m', slAtr: 1 })
    expect(p11Choice({ running: null, iv: '1m', stopIndex: 0, defaultInterval: k.defaultInterval, stop: k.stop })).toEqual({ iv: '1m', slAtr: 0.5 })
    expect(p11Choice({ running: { iv: '1m', slAtr: 0.5 }, iv: '15m', stopIndex: 4, defaultInterval: k.defaultInterval, stop: k.stop })).toEqual({ iv: '1m', slAtr: 0.5 })
    expect(p11Choice({ running: { iv: null, slAtr: 2 }, iv: null, stopIndex: null, defaultInterval: k.defaultInterval, stop: k.stop })).toEqual({ iv: '15m', slAtr: 2 })
    expect(p11Choice({ running: { iv: '1m', slAtr: null }, iv: null, stopIndex: null, defaultInterval: k.defaultInterval, stop: k.stop })).toBeNull()
  })
})

// ── Y3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y3 kare 2 on the Server’s preview (real candles)', () => {
  const o = preview(FIX.onizleme1m)
  it('the rows EN + TR: FEE ÷ R · IF TP / SL HITS (price · net) · the stop exit’s fee · NET TP NEEDS STOP ≥', () => {
    const en = previewLines(o, o, 'en')
    expect([en.feeR, en.tp, en.sl, en.fee, en.threshold, en.offline]).toEqual([
      { text: '89%', role: 'amber' },
      { text: '$80,400.06 · -$66.02', role: 'zarar' },
      { text: '$80,338.41 · -$100.00', role: 'zarar' },
      '$88.66',
      '$80.44 · 3.91x ATR',
      false,
    ])
    expect(en.feeRatio).toBe(o.plan!.ucretOrani)
    const tr = previewLines(o, o, 'tr')
    expect([tr.feeR.text, tr.tp.text, tr.sl.text, tr.fee, tr.threshold]).toEqual(['%89', '$80.400,06 · -$66,02', '$80.338,41 · -$100,00', '$88,66', '$80,44 · 3,91x ATR'])
  })
  it('«same fee, other stops» = the Server’s four rows (the AYNI_UCRET constant), EN + TR', () => {
    const en = sameFeeRows(o.ayniUcret, p11Words('en'))!
    expect(en.map((r) => [r.candle, r.stop, r.feeR, r.tpNet.text, r.tpNet.role])).toEqual([
      ['1M · 1x ATR', '0.03%', '89%', '-$66.02', 'zarar'],
      ['1M · 3x ATR', '0.08%', '72%', '-$16.89', 'zarar'],
      ['15M · 1x ATR', '0.29%', '40%', '+$78.55', 'veri'],
      ['15M · 3x ATR', '0.88%', '18%', '+$144.55', 'veri'],
    ])
    expect(en.map((r) => r.candle.split(' · ')[0])).toEqual(String(FIX.constants.AYNI_UCRET!.deger).split(',').map((x) => (x.startsWith('15m') ? '15M' : '1M')))
    expect(sameFeeRows(o.ayniUcret, p11Words('tr'))!.map((r) => [r.candle, r.stop, r.feeR])).toEqual([
      ['1DK · 1x ATR', '%0,03', '%89'],
      ['1DK · 3x ATR', '%0,08', '%72'],
      ['15DK · 1x ATR', '%0,29', '%40'],
      ['15DK · 3x ATR', '%0,88', '%18'],
    ])
    expect(sameFeeRows(null, p11Words('en'))).toBeNull()
    expect([candleName('5m', p11Words('en')), candleName('15m', p11Words('tr'))]).toEqual(['—', '15DK'])
  })
  it('only the answer of THE SAME choice is drawn; no live price → OFFLINE; no ATR → LOADING', () => {
    expect(currentPreview(o, { iv: '1m', slAtr: 1 }, 0.25)).toBe(o)
    expect(currentPreview(o, { iv: '15m', slAtr: 1 }, 0.25)).toBeNull()
    expect(currentPreview(o, { iv: '1m', slAtr: 1.25 }, 0.25)).toBeNull()
    const none = previewLines(null, o, 'en')
    expect([none.feeR.text, none.tp.text, none.sl.text, none.fee, none.threshold, none.offline]).toEqual(['—', '—', '—', null, '—', false])
    const off = preview(FIX.onizlemeCanliYok)
    expect([off.canli, off.plan, off.esik, off.ayniUcret]).toEqual([null, null, null, null])
    expect(previewLines(off, off, 'en').offline).toBe(true)
    expect(previewState(off, off, null)).toBe('fiyatYok')
    expect(previewState(null, off, null)).toBe('fiyatYok')
    const noAtr = preview(FIX.onizlemeAtrYok)
    expect([noAtr.atr, noAtr.plan, noAtr.esik?.x]).toEqual([null, null, null])
    expect(previewState(noAtr, noAtr, null)).toBe('bekleniyor')
    expect(previewLines(noAtr, noAtr, 'en').threshold).toBe('$80.44')
    expect([previewState(o, o, null), previewState(null, null, null), previewState(null, null, 'sinirli'), previewState(null, null, 'kalici')]).toEqual(['canli', 'bekleniyor', 'sinirli', 'kalici'])
  })
  it('the loop’s step: an answer → drawn · 429 → the last answer stays · a lasting failure → stop · other → back off', () => {
    const ok = p11PreviewStep({ ok: true, data: o } as never)
    expect([ok.keep, ok.preview, ok.next]).toEqual([false, o, 'tick'])
    const lim = p11PreviewStep({ ok: false, reason: 'refused', status: 429 })
    expect([lim.keep, lim.failure?.state, lim.next]).toEqual([true, 'sinirli', 'tick'])
    const gone = p11PreviewStep({ ok: false, reason: 'closed', status: 404, code: 'CAMPAIGN_NOT_FOUND' })
    expect([gone.keep, gone.preview, gone.next]).toEqual([false, null, 'stop'])
    const down = p11PreviewStep({ ok: false, reason: 'offline', status: 503 })
    expect([down.keep, down.preview, down.failure?.state, down.next]).toEqual([false, null, 'ulasilamadi', 'backoff'])
  })
})

// ── Y4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const tur = (o: Obj) => ({ id: 't11', sira: 1, kalip: 'tp-sl-tur', durum: 'ACIK', sembol: 'BTCUSDT', aralik: '1s', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: null, ...o })
const sefer = (turlar: unknown[] = [], extra: Obj = {}): Campaign =>
  parseCampaign({ id: 'c11', dersId: 'P11', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 10, bitenTur: 0, acildi: '2026-11-13T00:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!

describe('Y4 kare 3 on the Server’s running round (its dolum fixture TurDto)', () => {
  const c = sefer([FIX.acikTur])
  const r = c.rounds[0]!
  const g = readVisible(r.visible)
  it('the ticket EN + TR: candle · stop, entry, TP, SL, size, FEE ÷ R, reward / risk net, the fill’s fee', () => {
    expect(g?.ders).toBe('P11')
    const en = ticketLines(r, g, p11Words('en'))
    expect([en.candleStop, en.entry, en.tp, en.sl, en.size, en.feeR.text, en.reward.text, en.risk.text, en.fee]).toEqual([
      '1M · 0.5x ATR',
      '$80,358.96',
      '$80,393.24',
      '$80,341.82',
      '0.562306',
      '90%',
      '-$71.12',
      '-$100.00',
      '$45.19',
    ])
    const tr = ticketLines(r, g, p11Words('tr'))
    expect([tr.candleStop, tr.entry, tr.size, tr.feeR.text, tr.reward.text, tr.fee]).toEqual(['1DK · 0,5x ATR', '$80.358,96', '0,562306', '%90', '-$71,12', '$45,19'])
    const bare = ticketLines({ decision: {}, fills: [] }, null, p11Words('en'))
    expect([bare.candleStop, bare.entry, bare.size, bare.feeR.text, bare.reward.text, bare.fee]).toEqual(['— · —', '—', '—', '—', '—', null])
  })
})

// ── Y5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const lesson = (c: LessonDetail['constants'] = constants) => ({ id: 'P11', pattern: 'tp-sl-tur', constants: c, resultSentences: FIX.sentences.en }) as unknown as LessonDetail
const player = () => ({ failure: null, refusal: null, busy: false, lockedCondition: null, openRound: async () => null, decide: async () => null }) as unknown as Player
const html = (l: 'en' | 'tr', c: Campaign, le = lesson()) => (setLang(l), renderToStaticMarkup(createElement(PatternSlot, { lesson: le, campaign: c, player: player() })))

describe('Y5 the drawn states', () => {
  it('before a round EN + TR: CANDLE (the server’s two), TP = 2R, STOP DISTANCE, the rows «—» until the preview, the same-fee head', () => {
    const en = html('en', sefer())
    for (const s of ['CANDLE', '1M', '15M', 'TP = 2R', 'STOP DISTANCE', '1x ATR', 'FEE ÷ R', 'IF TP HITS · NET', 'IF SL HITS · NET', 'NET TP NEEDS STOP ≥', 'Same fee, other stops', 'F÷R', 'TP · NET', 'LOADING']) expect(en, s).toContain(s)
    expect(en).toContain('data-train-p11')
    expect(en).not.toContain('data-p11-ticket')
    expect(en).not.toContain('Round ledger') // S3: the ledger's one home is the scorecard
    const tr = html('tr', sefer())
    for (const s of ['MUM', '1DK', '15DK', 'STOP MESAFESİ', 'ÜCRET ÷ R', 'YÜKLENİYOR']) expect(tr, s).toContain(s)
  })
  it('a running round: the ticket (locked words, the live result), the candle keys locked, no stepper', () => {
    const en = html('en', sefer([FIX.acikTur]))
    for (const s of ['Round ticket', 'CANDLE · STOP', '1M · 0.5x ATR', 'ENTRY · LONG', '$80,358.96', 'TAKE PROFIT · 2R', 'STOP LOSS', 'SIZE', 'REWARD AT TP · NET', 'RISK AT SL · NET', 'Locked. Only price closes this round.']) expect(en, s).toContain(s)
    expect(en).not.toContain('STOP DISTANCE')
    const radios = en.match(/<button[^>]*role="radio"[^>]*>/g) ?? []
    expect([radios.length, radios.filter((b) => / disabled=""/.test(b)).length]).toEqual([2, 2])
    const before = html('en', sefer()).match(/<button[^>]*role="radio"[^>]*>/g) ?? []
    expect([before.length, before.filter((b) => / disabled=""/.test(b)).length]).toEqual([2, 0])
  })
  it('ara hal 6: the last finished round VOID → its line; a later closed round clears it', () => {
    const v = sefer([tur({ id: 'a', sira: 1, durum: 'KAPANDI', netP1x: 100 }), tur({ id: 'b', sira: 2, durum: 'VOID' })])
    expect(lastVoid(v)).toBe(2)
    expect(html('en', v)).toContain('Round 2 void: the missed trades could not be read.')
    expect(lastVoid(sefer([tur({ id: 'b', sira: 2, durum: 'VOID' }), tur({ id: 'c', sira: 3, durum: 'KAPANDI', netP1x: 1 })]))).toBeNull()
  })
  it('the scorecard section EN + TR: the ledger (10 rows, the running round OPEN), the rows, the waiting line', () => {
    const c = sefer([FIX.acikTur], { bitenTur: 4, araKarne: FIX.ara })
    setLang('en')
    const en = renderToStaticMarkup(createElement(P11Scorecard, { lesson: lesson(), campaign: c, scorecard: FIX.ara }))
    for (const s of ['Round ledger', '4 / 10', 'GROSS', 'TP HITS', '4 / 4', 'TP HITS LOST TO FEES', 'FEE · 0.1%', '-$309.22', 'NET RESULT', '-$127.08', 'FEE ÷ R · 1M AVG', '81% · 3', '66% · 1', 'OPEN', '6 rounds left. The ledger keeps your rounds across days. VOID: 1', 'The sentence comes after round 10']) expect(en, s).toContain(s)
    expect(en.match(/role="group"/g)?.length).toBe(11)
    setLang('tr')
    const tr = renderToStaticMarkup(createElement(P11Scorecard, { lesson: lesson(), campaign: c, scorecard: FIX.ara }))
    for (const s of ['ÜCRET · %0,1', 'AÇIK', '-$309,22']) expect(tr, s).toContain(s)
    expect(ledgerHead(p11Words('en'))).toEqual(['#', 'C', 'STOP', 'F÷R', '⇥', 'GROSS', 'NET'])
  })
  it('constants that say no kip → the one honest line', () => {
    expect(html('en', sefer(), lesson({}))).toContain('No lesson is open to play.')
  })
})

// ── Y6 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe(`Y6 every iOS P11 word = the web catalog, EN + TR (iOS ${IOS_REF})`, () => {
  it('the sk.train.p11.* keys of SKKalipTpSlTur and SKP11Karnesi, byte for byte (placeholders %@ → {{pN}}); the plural from stringsdict', () => {
    const files = ['CryptoHighway/SK/Train/Kalip/SKKalipTpSlTur.swift', 'CryptoHighway/SK/Train/SKP11Karnesi.swift'].map((p) => git(IOS, IOS_REF, p))
    if (files.some((x) => x == null)) return notMeasured('iOS P11 files not readable')
    const keys = [...new Set(files.join('\n').match(/"sk\.train\.p11\.[\w.]+"/g)!.map((k) => k.slice(1, -1)))].sort()
    expect(keys.length).toBeGreaterThanOrEqual(30)
    for (const lang of ['en', 'tr'] as const) {
      const strings = git(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)!
      const ios = Object.fromEntries([...strings.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
      const web = JSON.parse(read(`src/i18n/${lang}/train.json`)) as Record<string, string>
      for (const k of keys) {
        if (k === 'sk.train.p11.kalan') continue
        let n = 0
        const want = ios[k]!.replace(/%(\d)\$@/g, (_m, d: string) => `{{p${d}}}`).replace(/%@/g, () => `{{p${++n}}}`).replace(/%%/g, '%')
        expect({ lang, k, v: web[k.slice('sk.train.'.length)] }).toEqual({ lang, k, v: want })
      }
      const dict = git(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.stringsdict`)!
      const block = dict.slice(dict.indexOf('<key>sk.train.p11.kalan</key>'))
      for (const form of ['one', 'other'] as const) {
        const m = new RegExp(`<key>${form}</key>\\s*<string>([^<]*)</string>`).exec(block)
        expect({ lang, form, v: web[`p11.kalan_${form}`] }).toEqual({ lang, form, v: m![1]!.replace(/%1\$@/g, '{{p1}}') })
      }
    }
  })
})

// ── Y7 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y7 doctrine', () => {
  const dir = 'src/screens/train/patterns/tp-sl-tur/'
  const src = ['P11.tsx', 'P11Parts.tsx'].map((f) => [f, read(dir + f)] as const)
  const code = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
  it('no request but the preview (through api/train.ts); no literal colour; no upper-casing; no Turkish letters', () => {
    for (const [f, s] of src) {
      expect({ f, fetch: /\bfetch\(|apiGet|apiPost|XMLHttpRequest/.test(code(s)) }).toEqual({ f, fetch: false })
      expect({ f, hex: /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(code(s)) }).toEqual({ f, hex: false })
      expect({ f, upper: /toUpperCase|toLocaleUpperCase/.test(s) }).toEqual({ f, upper: false })
      expect({ f, tr: /[çğıöşüÇĞİÖŞÜ]/.test(s) }).toEqual({ f, tr: false })
      expect({ f, math: /\*\s*100\b|\/\s*100\b/.test(code(s)) }).toEqual({ f, math: false })
    }
  })
  it('P11’s sentences wrap at 375 px (iOS SKYuzeyDurumu): no one-line truncated `Line` in the P11 files', () => {
    for (const [f, s] of src) expect({ f, line: /<Line[ >]/.test(s) }).toEqual({ f, line: false })
    setLang('en')
    const run = renderToStaticMarkup(createElement(PatternSlot, { lesson: lesson(), campaign: sefer([FIX.acikTur]), player: player() }))
    const locked = /<p role="status" class="([^"]*)">Locked\./.exec(run)
    expect(locked?.[1]).not.toMatch(/truncate/)
  })
  it('one chart per state; the round ledger is drawn only by the scorecard (S3)', () => {
    const v = read(dir + 'P11.tsx')
    expect(v.match(/<TrainChart /g)?.length).toBe(1)
    expect(v).not.toMatch(/P11ScorecardBody|kare4\(/)
  })
  it('the registry: one kip line in tp-sl-tur/index.tsx and one scorecard line; P11 not in PLAYABLE_KIPS', () => {
    expect(read(dir + 'index.tsx').match(/case 'p11':\n\s+return <P11 \{\.\.\.props\} kip=\{kip\} \/>/)).not.toBeNull()
    expect(read('src/screens/train/scorecard/byPattern.tsx')).toContain('  P11: P11Scorecard,')
    expect(read(dir + 'kip.ts')).toContain("export const PLAYABLE_KIPS: ReadonlyArray<TpSlKip['kind']> = ['p01', 'p05']")
  })
  it('the preview DTO the view reads is the generated contract (Server Zod)', () => {
    const o: P11OnizlemeDto = preview(FIX.onizleme15m)
    expect([o.ders, o.iv, o.slAtr]).toEqual(['P11', '15m', 1])
  })
})
