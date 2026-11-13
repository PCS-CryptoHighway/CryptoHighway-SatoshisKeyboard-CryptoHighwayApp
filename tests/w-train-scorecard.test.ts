// Web W-D (Blok 574): the scorecard, the teacher's sentence and the pattern key, iOS SKKarne · SKOgretmenCumlesi ·
// SKCumleBicimi · SKKalipKarnesi's twins.
//   K1 the P08 fixture's sentences (iOS tools/numbers/sk_p08_karne_fikstur.json, the server's karne.cumle + the lesson's
//      sonucCumleleri) read as the iOS guard expects them, EN and TR (sk_p08_karne_guard.py EN_CUMLE · TR_ELLE)
//   K2 every value type's form, EN + TR; a null value, an unknown type, an unknown label «—»
//   K3 a `train:` catalog sentence: token order, a gap draws nothing, the plural line counts its raw p1
//   K4 which rows: cumle + bitis, P18 round-then-lesson, a broken row drops; the P02 arrival waits 2.4 s at the end
//   K5 the pattern key = the lessons iOS draws a section for; an unwritten entry is the honest line
//   K6 money: a pattern that buys draws gross → fee → net and the campaign; one that reads the market draws none
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Campaign, LessonDetail, Round } from '../src/api/train'
import type { CumleSatiri } from '../src/api/train-sozlesme'
import { Scorecard } from '../src/screens/train/scorecard/Scorecard'
import { PatternScorecard, SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import { P02_DELAY_MS, arrivalDecision, arrivalOf, sentenceRows, sentenceText, valueText } from '../src/screens/train/scorecard/TeacherLine'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'eeedea9d' // iOS sk (Blok 574 brief)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const ios = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (what: string) => void process.stderr.write(`w-train-scorecard: NOT MEASURED - ${what}\n`)
afterAll(() => setLang('en'))

// sk_p08_karne_guard.py at IOS_REF: EN_CUMLE[0] · [3] and TR_ELLE[0] · [3] «cumle» (the guard's hand-written truth).
const P08_EXPECTED = {
  en: {
    0: ['Closed by the exchange at $83,870.58.', 'At open your line was 1.61% away.', 'That was 3.3 hourly ranges.', 'Price crossed it in 15:35:59.'],
    3: ['You closed at $83,800.80.', 'Closed at +$12.59.', 'Your line at its closest: 6.0 hourly ranges.'],
  },
  tr: {
    0: ['Borsa $83.870,58 fiyatından kapattı.', 'Açılışta çizgin %1,61 uzaktaydı.', 'Bu, 3,3 saatlik aralıktı.', 'Fiyat onu 15:35:59 içinde geçti.'],
    3: ['$83.800,80 fiyatından kapattın.', '+$12,59 ile kapattın.', 'Çizgin en yakın anında 6,0 saatlik aralıktı.'],
  },
} as const

describe('K1 the iOS P08 sentences', () => {
  it(`EN and TR equal the iOS guard's (iOS ${IOS_REF})`, () => {
    const raw = ios('tools/numbers/sk_p08_karne_fikstur.json')
    const guard = ios('tools/numbers/sk_p08_karne_guard.py')
    if (raw === null || guard === null) return notMeasured(`no P08 fixture/guard at ${IOS} @ ${IOS_REF}`)
    for (const l of ['en', 'tr'] as const) for (const lines of Object.values(P08_EXPECTED[l])) for (const s of lines) expect(guard, `the guard still says «${s}»`).toContain(JSON.stringify(s))
    const f = JSON.parse(raw) as { sonucCumleleri: Record<'en' | 'tr', Record<string, string>>; tekil: Array<{ karne: Record<string, unknown> }> }
    for (const l of ['en', 'tr'] as const) {
      setLang(l)
      for (const [i, expected] of Object.entries(P08_EXPECTED[l])) {
        const rows = sentenceRows(f.tekil[Number(i)]!.karne, 'tasfiye')
        expect(rows.flatMap((r) => sentenceText(r, f.sonucCumleleri[l]) ?? []), `${l} tekil[${i}]`).toEqual(expected)
      }
    }
  })
})

const v = (tur: string, deger: number | string | null, ondalik = 0, extra: Partial<CumleSatiri['degerler'][string]> = {}) => ({ tur, deger, ondalik, ...extra })
describe('K2 the value forms', () => {
  it('each type, EN then TR', () => {
    const cases: Array<[ReturnType<typeof v>, string, string]> = [
      [v('para', 1259, 2), '+$12.59', '+$12,59'],
      [v('para', -75, 2), '-$0.75', '-$0,75'],
      [v('para', 0, 2), '$0.00', '$0,00'],
      [v('tutar', 123456, 2), '$1,234.56', '$1.234,56'],
      [v('fiyat', 83870.5843, 2), '$83,870.58', '$83.870,58'],
      [v('fiyat', -5, 0), '-$5', '-$5'],
      [v('yuzde', 1.6086, 2), '1.61%', '%1,61'],
      [v('yuzdeIsaretli', -0.1269, 2), '-0.13%', '-%0,13'],
      [v('yuzdeIsaretli', 0.001, 2), '0.00%', '%0,00'],
      [v('carpan', 126.9, 0), '127x', '127x'],
      [v('kat', 3.2549, 1), '3.3', '3,3'],
      [v('sayi', 1234, 0), '1,234', '1.234'],
      [v('r', 1.5, 2), '1.50', '1,50'],
      [v('sure', 56159988, 0), '15:35:59', '15:35:59'],
      [v('metin', 'ATOMUSDT'), 'ATOMUSDT', 'ATOMUSDT'],
      [v('plan', 'spread'), 'SPREAD', 'PARÇALI'],
      [v('plan', 'yarin'), '—', '—'],
      [v('etiket', 'train:p09.dogru'), 'RIGHT', 'DOĞRU'],
      [v('etiket', 'train:yok.boyle'), '—', '—'],
      [v('sayi', null), '—', '—'],
      [v('sayi', 'on'), '—', '—'],
      [v('yarinki', 1), '—', '—'],
      [v('carpan', 127, 0, { sinir: '>' }), '>127x', '>127x'],
      [v('yuzde', 0.001, 3, { sinir: '<', onEtiket: 'train:p09.dogru' }), 'RIGHT <0.001%', 'DOĞRU <%0,001'],
      [v('yuzde', 2, 0, { onEtiket: 'train:yok.boyle' }), '—', '—'],
    ]
    for (const [i, l] of [[1, 'en'], [2, 'tr']] as const) {
      setLang(l)
      for (const c of cases) expect(valueText(c[0] as CumleSatiri['degerler'][string]), `${l} ${JSON.stringify(c[0])}`).toBe(c[i])
    }
  })
})

describe('K3 the catalog sentence (KARAR 140)', () => {
  it('values in token order; a gap or an unknown key draws nothing; the plural line counts p1', () => {
    setLang('en')
    const row = (anahtar: string, degerler: Record<string, ReturnType<typeof v>>) => ({ anahtar, degerler }) as CumleSatiri
    expect(sentenceText(row('train:p12.cumle.izleniyor', { p1: v('sayi', 1) }), {})).toBe('1 is still on watch.')
    expect(sentenceText(row('train:p12.cumle.izleniyor', { p1: v('sayi', 3) }), {})).toBe('3 are still on watch.')
    expect(sentenceText(row('train:p12.cumle.izleniyor', { p1: v('metin', 'x') }), {})).toBeNull()
    expect(sentenceText(row('train:p12.cumle.izleniyor', { p2: v('sayi', 3) }), {})).toBeNull()
    expect(sentenceText(row('train:yok.boyle', {}), {})).toBeNull()
    setLang('tr')
    expect(sentenceText(row('train:p12.cumle.izleniyor', { p1: v('sayi', 3) }), {})).toBe('3 tanesi hâlâ izleniyor.')
    // a lesson template: no template → no line; every {{name}} filled
    expect(sentenceText(row('yok', {}), { var: 'x' })).toBeNull()
    expect(sentenceText(row('a', { n: v('sayi', 2) }), { a: '{{n}} · {{n}}' })).toBe('2 · 2')
  })
})

describe('K4 which rows, and when', () => {
  it('cumle + bitis; P04 ders.cumle; P18 the round sentence first; a broken row drops', () => {
    const r = (anahtar: string) => ({ anahtar, degerler: {} })
    expect(sentenceRows({ cumle: [r('a')], bitis: [r('b'), { anahtar: 7 }] }, 'sinyal-seferi').map((x) => x.anahtar)).toEqual(['a', 'b'])
    expect(sentenceRows({ ders: { cumle: [r('d')] } }, 'bolge').map((x) => x.anahtar)).toEqual(['d'])
    expect(sentenceRows({ tur: { cumle: [r('t')] }, ders: { cumle: [r('d')] } }, 'akis').map((x) => x.anahtar)).toEqual(['t'])
    expect(sentenceRows({ tur: { cumle: [] }, ders: { cumle: [r('d')] } }, 'akis').map((x) => x.anahtar)).toEqual(['d'])
    expect(sentenceRows(null, 'tp-sl-tur')).toEqual([])
  })
  it('the P02 campaign end is its own arrival, 2.4 s later (iOS SKKarakterGelisi); the others at once', () => {
    expect(P02_DELAY_MS).toBe(2400)
    expect(arrivalOf('sinyal-seferi', 'c', false)).toEqual({ id: 'c·ended', delayMs: 2400 })
    expect(arrivalOf('sinyal-seferi', 'c', true)).toEqual({ id: 'c·open', delayMs: 0 })
    expect(arrivalOf('tp-sl-tur', 'c', false)).toEqual({ id: 'c', delayMs: 0 })
    // the iOS shared-roles fixture's arrival and decision tables (Brief 543, sk_ortak_roller_543_fikstur.json)
    const fx = ios('tools/numbers/sk_ortak_roller_543_fikstur.json')
    if (fx === null) return notMeasured('no sk_ortak_roller_543_fikstur.json')
    const f = JSON.parse(fx) as { gelis: Array<{ kalip: string; seferId: string; seferAcik: boolean; kimlik: string; gecikme: number }>; karar: Array<{ ad: string; gorulen: string | null; kimlik: string; gecikme: number; dolu: boolean; beklenen: string }> }
    expect(f.gelis.length).toBeGreaterThanOrEqual(10)
    for (const g of f.gelis) {
      const a = arrivalOf(g.kalip, g.seferId, g.seferAcik)
      expect([a.id.replace('·open', '·acik').replace('·ended', '·bitti'), a.delayMs], `${g.kalip} ${g.seferAcik}`).toEqual([g.kimlik, Math.round(g.gecikme * 1000)])
    }
    for (const k of f.karar) {
      const id = (x: string | null) => x?.replace('·acik', '·open').replace('·bitti', '·ended') ?? null
      const d = arrivalDecision(id(k.gorulen), { id: id(k.kimlik)!, delayMs: Math.round(k.gecikme * 1000) }, k.dolu)
      const want = k.beklenen === 'gizle' ? { kind: 'hide' } : k.beklenen === 'koru' ? { kind: 'keep' } : { kind: 'show', delayMs: Math.round(Number(k.beklenen.split(':')[1]) * 1000) }
      expect(d, k.ad).toEqual(want)
    }
    const src = ios('CryptoHighway/SK/Bilesen/SKKarakterSatiri.swift')
    if (src === null) return notMeasured('no SKKarakterSatiri.swift')
    expect(src).toMatch(/static let p02Gecikmesi: Double = 2\.4\b/)
  })
})

const lesson = (id: string, pattern: string): LessonDetail => ({
  id,
  title: 't',
  promise: 'p',
  pattern,
  kind: 'KARAR',
  path: null,
  length: null,
  traces: [],
  playerState: 'devam',
  condition: null,
  howItWorks: [],
  constants: {},
  resultSentences: { s: 'Closed at {{pnl}}.' },
})
const round: Round = { id: 'r', seq: 2, pattern: 'tp-sl-tur', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '15m', decision: {}, result: { brutP1x: 420 }, netP1x: 350, feeP1x: 70, createdAt: 'x', closedAt: 'y', fills: [], visible: null }
const campaign = (scorecard: Record<string, unknown> | null): Campaign => ({ id: 'c', lessonId: 'P01', state: 'BITTI', startP1x: 0, balanceP1x: 350, targetRounds: 10, roundsDone: 10, rounds: [round], scorecard, interimScorecard: null, nextRoundAt: null })

describe('K5 the pattern key (iOS SKKalipKarnesi)', () => {
  it('the lessons iOS draws a section for; P01 (Blok 579), P02 (W-9), P03 (W-3), P05 (Blok 580), P06 (W-5), P07 (X170), P09 (X176), P10 (X183), P11 (W-11), P12 (W-12), P14 (W-14), P16 (W-16), P17 (W-17) and P18 (W-18) written, the rest not yet', () => {
    const src = ios('CryptoHighway/SK/Train/SKKalipKarnesi.swift')
    if (src === null) return notMeasured('no SKKalipKarnesi.swift')
    const list = /static func varMi\(_ dersId: String\) -> Bool \{ \[([^\]]+)\]/.exec(src)?.[1]
    expect(list).toBeTruthy()
    expect(Object.keys(SCORECARD_SECTIONS)).toEqual([...list!.matchAll(/"(P\d\d)"/g)].map((m) => m[1]))
    expect(Object.entries(SCORECARD_SECTIONS).filter(([, x]) => x !== null).map(([k]) => k)).toEqual(['P17', 'P01', 'P02', 'P03', 'P05', 'P06', 'P07', 'P09', 'P10', 'P11', 'P12', 'P14', 'P16', 'P18'])
  })
  it('an unwritten entry: the honest line for a lesson the browser cannot play; nothing for a playable one', () => {
    setLang('en')
    const html = (id: string, pattern: string) => renderToStaticMarkup(createElement(PatternScorecard, { lesson: lesson(id, pattern), campaign: campaign({}), scorecard: {} }))
    expect(html('P15', 'sikisma')).toContain('NOT PLAYABLE IN THE BROWSER YET') // P05 has its section since Blok 580, P11 since W-11, P12 since W-12, P16 since W-16
    expect(html('P02', 'sinyal-seferi')).toContain('data-p02-scorecard') // W-9: P02 has its section
  })
})

describe('K6 money', () => {
  it('a pattern that buys: gross → fee → net, the campaign net and the sentence; one that reads the market: none', () => {
    setLang('en')
    const card = (pattern: string, id = 'P01') => renderToStaticMarkup(createElement(Scorecard, { lesson: lesson(id, pattern), campaign: campaign({ cumle: [{ anahtar: 's', degerler: { pnl: { tur: 'para', deger: 350, ondalik: 2 } } }], puan: 7 }), round }))
    const buys = card('tp-sl-tur')
    for (const s of ['GROSS RESULT', '+$4.20', 'FEE · $0.70', 'NET RESULT', '+$3.50', 'CAMPAIGN · NET RESULT', 'VIRTUAL $', 'Closed at +$3.50.']) expect(buys, s).toContain(s)
    expect(buys).toMatch(/SCORECARD<\/span>.*>7</)
    // P09 (a lesson that reads the market); P01's own section is a money pattern's (it would write GROSS)
    const reads = card('rejim', 'P09')
    for (const s of ['GROSS RESULT', 'FEE', 'NET RESULT', 'CAMPAIGN', '$']) expect(reads.replace('Closed at +$3.50.', ''), s).not.toContain(s)
    expect(reads).toContain('Closed at +$3.50.')
  })
  it('LessonPlayer draws the scorecard from here; its own copy is gone; the ledger only where iOS keeps one', () => {
    const player = read('src/screens/train/LessonPlayer.tsx')
    expect(player).toMatch(/import \{ Scorecard \} from '\.\/scorecard\/Scorecard'/)
    expect(player).not.toMatch(/function Scorecard\(/)
    expect(player).toMatch(/\{ledgerShown\(lesson\.pattern\) && <Ledger /)
  })
})
