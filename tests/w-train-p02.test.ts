// W-9 · P02 `sinyal-seferi` rebuilt (web twin of iOS SKKalipSinyal + SKP02Parcalari, R3 I6 · Brif 548; pilot P02-T022 :460
// `curve` · :626 `fillMini` · :650 `k3seq`).
//   T1 the pure block (SignalParts.tsx P02-SAF) answers iOS's probe `sk_p02_parcalari_548_probe.swift` case by case, on
//      iOS's OWN fixture `sk_p02_parcalari_548_fikstur.json` (the Server's `p02Karnesi` output) EN + TR. The probe writes
//      Swift checks, not a table: they are transcribed here, and the probe's main, iOS's P02-SAF block, the view part of
//      SKP02Parcalari, SKKalipSinyal and the SKP02Karnesi struct are pinned by sha at the iOS ref — iOS changes a case or a
//      rule → red, and this file is re-transcribed by hand.
//   T2 the Server (SK_SERVER_DIR): `p02Karnesi` returns every field the parts read; the lesson constants SYM · IV · TOTAL.
//   T3 the words: every `p02.*` key SignalParts / SignalCampaign say = the iOS EN + TR byte.
//   T4 doctrine: no fetch, no literal colour, no `* 100`, the pilot's heights 40 · 96 · 140, one TrainChart whose symbol is
//      not gated on the offer, the trade lines from the one level table, the scorecard entry wired.
//   T5 drawn (server-rendered markup) EN + TR from the iOS fixture: the scorecard (open / ended / bust), the mini card, the
//      result sequence.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Campaign, LessonDetail } from '../src/api/train'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import {
  CURVE_HEIGHT,
  MiniCampaignCard,
  P02Scorecard,
  ResultSequence,
  SEQUENCE_LENGTH,
  curveOf,
  curveX,
  curveY,
  dayDone,
  lastSignal,
  miniCard,
  noSequenceText,
  resultSequence,
} from '../src/screens/train/patterns/SignalParts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// The iOS commit the web mirror was transcribed from (W-9, orchestra brief).
const REF = process.env.SK_IOS_P02_REF ?? '8c359da5'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

const PARTS = git('CryptoHighway/SK/Train/SKP02Parcalari.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipSinyal.swift')
const KARNE = git('CryptoHighway/SK/Train/SKKalipKarnesi.swift')
const PROBE = git('tools/numbers/sk_p02_parcalari_548_probe.swift')
type Obj = Record<string, unknown>
type Fix = {
  karneler: Record<string, Obj>
  egri: Array<{ ad: string; karne: string; toplam: number | null; en: string | null; tr: string | null; dusus: number[] | null; gun: number[]; rol: 'veri' | 'zarar'; alt: number; ust: number; esik: number | null; sayac: string; uzunluk: number }>
  egriYok: Array<{ ad: string; karne: string | null }>
  mini: Array<{ ad: string; karne: string | null; bas: number; bak: number; en: [string | null, string]; tr: [string | null, string] }>
  gun: Array<{ ad: string; karne: string | null; beklenen: string | null }>
  dizi: Array<{ ad: string; kapanan: Array<[number, number]>; beklenen: boolean[] }>
  sonSinyal: Array<{ ad: string; turlar: Array<[number, string]>; beklenen: 'hata' | 'gecerli' | null }>
}
const FIX = JSON.parse(git('tools/numbers/sk_p02_parcalari_548_fikstur.json')) as Fix
const karne = (ad: string | null) => (ad == null ? null : (FIX.karneler[ad] ?? null))
const ROLE = { veri: 'data', zarar: 'loss' } as const

describe(`T1 the pure block = iOS probe sk_p02_parcalari_548 on the iOS fixture (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref (iOS changed a case or a rule -> re-transcribe)', () => {
    expect(sha12(PROBE.slice(PROBE.indexOf('static func main()')))).toBe('0774d928d551')
    expect(sha12(/\/\/ P02-SAF:BAS\n([\s\S]*?)\/\/ P02-SAF:SON/.exec(PARTS)![1]!)).toBe('f09900d0467c')
    expect(sha12(PARTS.slice(PARTS.indexOf('// P02-SAF:SON'), PARTS.indexOf('#if DEBUG')))).toBe('3db3d48cb78f')
    const a = KALIP.indexOf('#if DEBUG')
    expect(sha12(KALIP)).toBe('db9b48241982')
    expect(a).toBeGreaterThan(0)
    const k = KARNE.indexOf('// MARK: - P02')
    expect(sha12(KARNE.slice(k, KARNE.indexOf('// MARK: - P03', k)))).toBe('44362423d2a8')
  })
  it('T1b the fixture is wide enough (iOS V1): ≥ 5 scorecards, the null path, the K4 whole-number refusals, KARAR 39, both day-done ways, > 5 trades', () => {
    expect(Object.keys(FIX.karneler).length).toBeGreaterThanOrEqual(5)
    expect(FIX.egri.some((v) => v.en === null && v.dusus)).toBe(true)
    expect(FIX.egriYok.length).toBeGreaterThan(0)
    expect(FIX.mini.some((v) => v.bas === 0)).toBe(true)
    expect(FIX.gun.some((v) => v.beklenen) && FIX.gun.some((v) => v.beklenen === null && v.karne)).toBe(true)
    expect(FIX.dizi.some((v) => v.kapanan.length > 5)).toBe(true)
  })
  for (const v of FIX.egri) {
    it(`curve ${v.ad}: label EN+TR · drawdown · day dividers · role · scale · threshold · counter · span · points · x/y`, () => {
      const k = karne(v.karne)!
      for (const [l, want] of [['en', v.en], ['tr', v.tr]] as const) {
        const c = curveOf(k, v.toplam, l)
        expect(c, `${v.ad}/${l}`).not.toBeNull()
        expect(c!.dipLabel).toBe(want)
        expect(c!.drawdown ? [c!.drawdown.peak, c!.drawdown.dip, c!.drawdown.peakP1x, c!.drawdown.dipP1x] : null).toEqual(v.dusus)
        expect(c!.days).toEqual(v.gun)
        expect(c!.role).toBe(ROLE[v.rol])
        expect([c!.lo, c!.hi]).toEqual([v.alt, v.ust])
        expect(c!.thresholdP1x).toBe(v.esik)
        expect(c!.counter).toBe(v.sayac)
        expect(c!.span).toBe(v.uzunluk)
        // the points are the server's `egri[]` byte for byte (order · balance) — the client makes up and skips none
        const raw = k.egri as Obj[]
        expect(c!.points.map((p) => [p.islem, p.bakiyeP1x])).toEqual(raw.map((r) => [r.islem, r.bakiyeP1x]))
        expect(curveX(c!, 0)).toBe(0)
        expect(Math.abs(curveX(c!, c!.span) - 1)).toBeLessThan(1e-12)
        if (c!.drawdown && c!.drawdown.dipP1x === c!.lo) expect(Math.abs(curveY(c!, c!.drawdown.dipP1x) - 1)).toBeLessThan(1e-12)
      }
    })
  }
  for (const v of FIX.egriYok) {
    it(`no curve ${v.ad} (outside the contract)`, () => expect(curveOf(karne(v.karne) ?? {}, 30, 'en')).toBeNull())
  }
  for (const v of FIX.mini) {
    it(`mini card ${v.ad} EN+TR`, () => {
      for (const [l, want] of [['en', v.en], ['tr', v.tr]] as const) {
        const m = miniCard(karne(v.karne), v.bas, v.bak, l)
        expect([m.balance, m.change]).toEqual(want)
        expect(m.change === '—').toBe(m.changeValue === null)
      }
    })
  }
  for (const v of FIX.gun) {
    it(`day done ${v.ad}`, () => {
      for (const l of ['en', 'tr'] as const) expect(dayDone(karne(v.karne), l)).toBe(v.beklenen)
    })
  }
  for (const v of FIX.dizi) {
    it(`sequence ${v.ad}`, () => {
      const s = resultSequence(v.kapanan.map(([seq, netP1x]) => ({ seq, netP1x })))
      expect(s).toEqual(v.beklenen)
      expect(noSequenceText(s)).toBe(v.beklenen.length === 0 ? '—' : null)
      expect(s.length).toBeLessThanOrEqual(SEQUENCE_LENGTH)
    })
  }
  for (const v of FIX.sonSinyal) {
    it(`last signal ${v.ad}`, () => {
      const known = ['ACIK', 'BEKLIYOR', 'KAPANDI', 'VOID', 'KACIRILDI_GECERLI', 'KACIRILDI_HATA']
      const s = lastSignal(v.turlar.filter(([, d]) => known.includes(d)).map(([seq, state]) => ({ seq, state })))
      expect(s === 'error' ? 'hata' : s === 'valid' ? 'gecerli' : null).toBe(v.beklenen)
    })
  }
  it('the sequence cap is 5 (pilot slice(-5))', () => expect(SEQUENCE_LENGTH).toBe(5))
})

describe('T2 the Server', () => {
  const f = join(SERVER, 'src/features/sk-train/kalip/sinyal-seferi.ts')
  it('p02Karnesi returns every field the parts read; P02 carries SYM · IV · TOTAL', () => {
    if (!existsSync(f)) return void process.stderr.write(`w-train-p02 T2: NOT MEASURED - no Server checkout at ${SERVER}\n`)
    const ts = readFileSync(f, 'utf8')
    const i = ts.indexOf('export function p02Karnesi(')
    expect(i).toBeGreaterThan(0)
    const body = ts.slice(ts.indexOf('  return {', i), ts.indexOf('\n  }\n', ts.indexOf('  return {', i)))
    for (const k of ['egri', 'degisimYuzde', 'geriCikisYuzde', 'enDerinDususYuzde', 'tepeIslem', 'dususIslem', 'dususTepeP1x', 'dususDipP1x', 'iflasEsigiP1x', 'bugun', 'durum', 'n']) expect(body, k).toMatch(new RegExp(`\\b${k}\\b`))
    for (const k of ['SYM', 'IV', 'TOTAL', 'PER_DAY', 'BUST']) expect(ts).toMatch(new RegExp(`\\n  ${k}: \\{ deger:`))
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/SignalParts.tsx') + read('src/screens/train/patterns/SignalCampaign.tsx')
    return [...new Set([...src.matchAll(/\bt\(\s*[`']((?:p02|etiket|durum|p04)\.[A-Za-z.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)
      ?.[1]?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%3\$@/g, '{{p3}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: every p02 / etiket / durum key the view says (the plural p02.olcum lives in the stringsdict)`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = said().filter((k) => k !== 'p02.olcum' && k !== 'etiket.olcum')
      expect(keys).toEqual(expect.arrayContaining(['p02.egri.baslangic', 'p02.egri.yariSon', 'p02.sonSonuclar', 'p02.sonuc.kazanc', 'p02.sonuc.kayip', 'p02.gunTamam', 'p02.sonSinyal', 'p02.seferBitti', 'p02.cumleBekliyor', 'etiket.sefer', 'p04.kalanSure']))
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
  }
})

describe('T4 doctrine', () => {
  const parts = read('src/screens/train/patterns/SignalParts.tsx')
  const view = read('src/screens/train/patterns/SignalCampaign.tsx')
  const saf = /\/\/ P02-SAF:BAS\n([\s\S]*?)\/\/ P02-SAF:SON/.exec(parts)![1]!
  it('no request, no literal colour, no * 100, no sound or animation in the parts', () => {
    expect(parts).not.toMatch(/\bfetch\(|api\.(get|post)/)
    expect(parts + view).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    expect(parts).not.toMatch(/\* ?100\b/)
    expect(parts).not.toMatch(/playTrain|animate|transition/)
  })
  it('the pure block has no React and no palette (iOS: Foundation only)', () => {
    expect(saf).not.toMatch(/React|use[A-Z]\w*\(|palette|className|<[a-z]+[ >\/]/)
  })
  it('the server reads `degisimYuzde` / `geriCikisYuzde` / `bugun` only in the pure block', () => {
    const outside = parts.replace(saf, '')
    for (const k of ['degisimYuzde', 'geriCikisYuzde', 'bugun', 'enDerinDususYuzde']) expect(outside.match(new RegExp(`\\.${k}\\b`, 'g')) ?? [], k).toEqual([])
  })
  it("the pilot's heights: mini 40 · k4 96 · k5 140", () => expect(CURVE_HEIGHT).toEqual({ mini: 40, open: 96, ended: 140 }))
  it('one TrainChart; its symbol falls back to the lesson SYM (not rebuilt per offer, 544 K2); trade lines from the one level table', () => {
    expect(view.match(/<TrainChart\b/g)).toHaveLength(1)
    expect(view).toMatch(/offer\?\.signal\.symbol \?\? openTrade\?\.symbol \?\? \(typeof sym === 'string' \? sym : null\)/)
    expect(view).toMatch(/const lines = signalLines\(rule, visible, t\)/)
    expect(view).toMatch(/chartLines\(tpSlLevels\(\{ faz: null, giris: visible\.giris\.fiyat, tp: visible\.giris\.tp, sl: visible\.giris\.sl/)
    expect(view).toMatch(/color: palette\.data, style: 'dashed'/)
    expect(view).toMatch(/<MiniCampaignCard /)
    expect(view).toMatch(/<ResultSequence results=\{results\} \/>/)
  })
  it('label and badge roles are capitals like iOS (RDLYazi .etiket / .rozet → .uppercase): LAST RESULTS · DAY DONE · CAMPAIGN OVER', () => {
    expect(parts).toMatch(/\{upper\(t\('p02\.sonSonuclar'\)\)\}/)
    expect(parts).toMatch(/\{upper\(t\('p02\.seferBitti'\)\)\}/)
    expect(view).toMatch(/\{upper\(t\('p02\.gunTamam', \{ p1: done \}\)\)\}/)
  })
  it('the scorecard entry P02 is the P02 part', () => expect(SCORECARD_SECTIONS.P02).toBe(P02Scorecard))
})

const lesson = (): LessonDetail => ({
  id: 'P02',
  title: 'Pick your risk',
  promise: 'p',
  pattern: 'sinyal-seferi',
  kind: 'KARAR',
  path: null,
  length: null,
  traces: [],
  playerState: 'devam',
  condition: null,
  howItWorks: [],
  constants: { TOTAL: { value: 30, trace: 'EP3G0FAK' }, SYM: { value: 'BTCUSDT', trace: 'FKM9T2E7' }, IV: { value: '15m', trace: 'MAVJMJWV' } },
  resultSentences: {},
})
const campaign = (k: Obj, open: boolean): Campaign => ({
  id: 'c',
  lessonId: 'P02',
  state: open ? 'ACIK' : (k.durum as Campaign['state']),
  startP1x: 1_000_000,
  balanceP1x: k.bakiyeP1x as number,
  targetRounds: 30,
  roundsDone: k.n as number,
  rounds: [],
  scorecard: open ? null : k,
  interimScorecard: open ? k : null,
  nextRoundAt: null,
})
const scorecard = (ad: string) => renderToStaticMarkup(createElement(P02Scorecard, { lesson: lesson(), campaign: campaign(karne(ad)!, karne(ad)!.durum === 'ACIK'), scorecard: karne(ad)! }))

describe('T5 drawn (server-rendered) EN + TR from the iOS fixture', () => {
  it('open campaign: CAMPAIGN · the 96 px curve with START · ½ END · the dip label · counter · the waiting character line', () => {
    setLang('en')
    const h = scorecard('acik-3')
    for (const s of ['CAMPAIGN', 'data-p02-curve="96"', 'START', '½ END', '+5.1% ↑', '3 / 30', 'data-p02-dip', 'data-p02-drawdown', 'The sentence comes when your campaign ends, from your own trades.']) expect(h, s).toContain(s)
    expect(h).not.toContain('CAMPAIGN OVER')
    setLang('tr')
    const t = scorecard('acik-3')
    for (const s of ['SEFER', 'BAŞ', '½ SON', '+%5,1 ↑', 'Cümle seferin bitince, senin işlemlerinle gelir.']) expect(t, s).toContain(s)
  })
  it('bust: «Campaign over» loss badge · 140 px · day dividers · no waiting line', () => {
    setLang('en')
    const h = scorecard('iflas-7')
    for (const s of ['CAMPAIGN OVER', 'border-ember', 'data-p02-curve="140"', '+108.2% ↑', '7 / 30']) expect(h, s).toContain(s)
    expect(h.match(/data-p02-day/g)).toHaveLength(3)
    expect(h).not.toContain('The sentence comes')
    setLang('tr')
    expect(scorecard('iflas-7')).toContain('SEFER BİTTİ')
  })
  it('ended up: data line, no drawdown, no dip label, 30 / 30', () => {
    setLang('en')
    const h = scorecard('bitti-yukari')
    expect(h).toContain('data-p02-line="data"')
    expect(h).not.toContain('data-p02-dip')
    expect(h).toContain('30 / 30')
  })
  it('mini card: balance · change (colour by sign) · 40 px curve (no labels)', () => {
    setLang('en')
    const h = renderToStaticMarkup(createElement(MiniCampaignCard, { campaign: campaign(karne('acik-3')!, true), total: 30 }))
    for (const s of ['CAMPAIGN', '$9,800.00', '-2.00%', 'text-ember', 'data-p02-curve="mini"']) expect(h, s).toContain(s)
    expect(h).not.toContain('START')
    setLang('tr')
    const t = renderToStaticMarkup(createElement(MiniCampaignCard, { campaign: campaign(karne('acik-3')!, true), total: 30 }))
    for (const s of ['SEFER', '$9.800,00', '-%2,00']) expect(t, s).toContain(s)
  })
  it('result sequence: label · ✓ / ✕ with their spoken word; empty → «—»', () => {
    setLang('en')
    const h = renderToStaticMarkup(createElement(ResultSequence, { results: [true, false, false, true, false] }))
    expect(h).toContain('LAST RESULTS') // label role: capitals (iOS RDLYazi .etiket .uppercase)
    expect(h.match(/data-p02-result="won"/g)).toHaveLength(2)
    expect(h.match(/aria-label="Lost"/g)).toHaveLength(3)
    expect(renderToStaticMarkup(createElement(ResultSequence, { results: [] }))).toContain('—')
    setLang('tr')
    expect(renderToStaticMarkup(createElement(ResultSequence, { results: [true] }))).toContain('SON SONUÇLAR')
  })
})
