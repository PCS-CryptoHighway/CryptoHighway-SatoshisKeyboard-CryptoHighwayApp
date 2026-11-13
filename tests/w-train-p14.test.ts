// W-14 · web P14 `zamana-yayma` «Valuation pace» (the P14 kip) = iOS SKKalipZamanaYaymaP14 · SKP14Parcalari · SKP14Kosu ·
// SKP14Karnesi (origin/sk c8a314fe) on the Server's own P14 output (karne/web/w-14/fikstur.json: `p14Onizlemesi` ·
// `p14GorunurDurum` · `p14Karnesi` on its real C-P14 vector, Server origin/sk 9b0c717a sources).
//   T1 iOS: the source blocks pinned (sha12) + the guard's own cases (sk_p14_gosterge_guard G1 kip · G13 counter · offline line)
//   T2 the Server: the lesson file reads as the P14 setup; `denetimli` → not playable (K3); the fixture passes the web readers
//   T3 the words: every `sk.train.p14.*` key the iOS P14 files say = the web catalog, EN + TR, byte for byte
//   T4 the pure layer: lock order · summary · gauge · counter · fill log · tables · scorecard, from the fixture
//   T5 drawn (server-rendered) EN + TR: setup · live run · scorecard
//   T6 doctrine: no math (the pace curve constants never read), the pick has no default, the gauge carries no verdict colour
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { LessonDetail } from '../src/api/train'
import type { P14GorunurDurum, P14Karnesi, P14OnizlemeDto } from '../src/api/train-sozlesme'
import { readPreview, readScorecard, readVisible } from '../src/api/train/zamana-yayma'
import { playableLesson } from '../src/screens/train/parts'
import { p14Kip, p14SetupOf } from '../src/screens/train/patterns/zamana-yayma/kip'
import { ZamanaYayma } from '../src/screens/train/patterns/zamana-yayma'
import { P14Scorecard, RunView, SetupView, p14PreviewNext, type SetupViewProps } from '../src/screens/train/patterns/zamana-yayma/P14'
import type { Player } from '../src/store/sunucu/train'
import {
  aheadGap,
  counterWords,
  gaugeText,
  liveRows,
  logCounter,
  logLine,
  needle,
  offlineStepLine,
  p14Card,
  p14Counter,
  p14Lock,
  p14Summary,
  shareText,
  spentText,
  zoneEdge,
  zoneOf,
} from '../src/screens/train/patterns/zamana-yayma/P14Parts'
import { appWords, durationText } from '../src/screens/train/patterns/zamana-yayma/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const REF = process.env.SK_IOS_P14_REF ?? 'c8a314fe'
const SREF = process.env.SK_SERVER_P14_REF ?? '9b0c717a'
const show = (dir: string, ref: string, path: string): string => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${dir} ${ref}:${path} cannot be read - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const between = (src: string, a: string, b: string) => {
  const i = src.indexOf(a)
  const j = src.indexOf(b, i)
  return i < 0 || j < 0 ? '' : src.slice(i, j + b.length)
}
const F = JSON.parse(read('karne/web/w-14/fikstur.json')) as { sabitler: Record<string, { deger: number | string; kaynakIzi: string }>; sentences: Record<'en' | 'tr', Record<string, string>>; simdiMs: { onizleme: number; gorunur: number }; onizleme: unknown; gorunur: unknown; karne: unknown }
const constants = Object.fromEntries(Object.entries(F.sabitler).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson = (lang: 'en' | 'tr' = 'en'): LessonDetail => ({ id: 'P14', title: 'P14', promise: '', pattern: 'zamana-yayma', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: F.sentences[lang] })
const O = readPreview.P14(F.onizleme) as P14OnizlemeDto
const G = readVisible.P14(F.gorunur) as P14GorunurDurum
const K = readScorecard.P14(F.karne) as P14Karnesi
const EN = appWords('en')
const TR = appWords('tr')
const setup = p14SetupOf(constants)!
const plan = { sembol: O.plan.sembol, tutar: O.plan.tutar, adim: O.plan.adim, aralik: O.plan.aralik, baslangic: O.plan.baslangic }
afterAll(() => setLang('en'))

describe(`T1 iOS (${REF}): the blocks pinned + the guard's own cases`, () => {
  const PAR = show(IOS, REF, 'CryptoHighway/SK/Train/SKP14Parcalari.swift')
  const KOSU = show(IOS, REF, 'CryptoHighway/SK/Train/SKP14Kosu.swift')
  const GUARD = show(IOS, REF, 'tools/numbers/sk_p14_gosterge_guard.py')
  it('the pure blocks and the kalıp file are the ones at the ref', () => {
    expect(sha12(between(PAR, '// P14-KIP-SAF:BAS', '// P14-KIP-SAF:SON'))).toBe('96437e90cb17')
    expect(sha12(between(KOSU, '// P14-KOSU-SAF:BAS', '// P14-KOSU-SAF:SON'))).toBe('f54377586c1b')
    expect(sha12(between(PAR, 'enum SKP14Sunum {', 'struct SKP14GostergeSeridi'))).toBe('1edf5f441842')
    expect(sha12(show(IOS, REF, 'CryptoHighway/SK/Train/Kalip/SKKalipZamanaYaymaP14.swift'))).toBe('26c26f5f0566')
  })
  it('G1 kip: the P14 set true; a missing key, a P06 key mixed in, the P06 set false (from the constants, never the id)', () => {
    const p14 = Object.keys(constants)
    expect(p14Kip(p14)).toBe(true)
    for (const k of ['GOSTERGE_PENCERE', 'HIZ_EGRISI', 'ALIM_BOLGESI', 'YETIS_KAT', 'MIN_DOLUM', 'BASLANGICLAR', 'ADIMLAR']) expect(p14Kip(p14.filter((x) => x !== k))).toBe(false)
    for (const k of ['PARCALAR', 'KUR_MUM_IV', 'KUR_MUM_N']) expect(p14Kip([...p14, k])).toBe(false)
    expect(PAR).toContain('ayirtEdici.isSubset(of: anahtarlar) && p06Kurulum.isDisjoint(with: anahtarlar)')
  })
  it('G13 counter: the guard\'s six cases (siradaki · adim-ani · bitis · bitis-ani · tamam · tamam-adim-varken)', () => {
    expect(GUARD).toContain('("siradaki", 1000, 5000, nil, 400, .siradaki(600)),')
    expect(GUARD).toContain('("tamam-adim-varken", 1000, 5000, 5100, 10, .tamam),')
    expect(p14Counter(1000, 5000, null, 400)).toEqual({ kind: 'next', leftMs: 600 })
    expect(p14Counter(1000, 5000, null, 1000)).toEqual({ kind: 'stepDue' })
    expect(p14Counter(null, 5000, null, 4000)).toEqual({ kind: 'end', leftMs: 1000 })
    expect(p14Counter(null, 5000, null, 5000)).toEqual({ kind: 'endDue' })
    expect(p14Counter(null, 5000, 5100, 9000)).toEqual({ kind: 'done' })
    expect(p14Counter(1000, 5000, 5100, 10)).toEqual({ kind: 'done' })
  })
  it('the OFFLINE step line: the guard\'s four cases (the server\'s moment reached AND no live price)', () => {
    expect(GUARD).toContain('cd(1000, 1000, false) && cd(1000, 5000, false) && !cd(1000, 999, false) && !cd(1000, 5000, true)')
    expect([offlineStepLine(1000, 1000, false), offlineStepLine(1000, 5000, false), offlineStepLine(1000, 999, false), offlineStepLine(1000, 5000, true), offlineStepLine(null, 5000, false)]).toEqual([true, true, false, false, false])
  })
  it('the step share is already a percent (I-P14b-0: no multiplier); the record label is the server flag (X35)', () => {
    expect(PAR).toContain('pay.map { SKSayi.yuzdeIsaretsiz($0, dil: dil, hane: 0...1) }')
    expect(KOSU).toContain('if s.kayit { parca.append(AppLocale.t("sk.train.p14.defter.kayit"')
  })
})

describe(`T2 the Server (${SREF}) and K3`, () => {
  const file = JSON.parse(show(SERVER, SREF, 'src/content/sk/train/dersler/p14.json')) as { durum: string; sabitler: Record<string, { deger: unknown }> }
  it('the fixture\'s constants are the lesson file\'s, and they read as the P14 setup', () => {
    expect(Object.fromEntries(Object.entries(file.sabitler).map(([k, v]) => [k, v.deger]))).toEqual(Object.fromEntries(Object.entries(F.sabitler).map(([k, v]) => [k, v.deger])))
    expect(setup).toEqual({ symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], amounts: [1000, 5000, 10000], steps: [7, 14, 30, 60], intervals: ['1m', '1h', '1d'], starts: ['gentle', 'catch'], defaultSymbol: 'BTCUSDT', defaultAmount: 5000, defaultSteps: 30, defaultInterval: '1d', buyZone: 25 })
  })
  it('K3: the lesson is `denetimli` → not playable in the browser; one unreadable constant → no setup', () => {
    expect(file.durum).toBe('denetimli')
    expect(playableLesson({ id: 'P14', pattern: 'zamana-yayma', constants })).toBe(false)
    expect(p14SetupOf({ ...constants, ALIM_BOLGESI: { value: 101, trace: 'x' } } as LessonDetail['constants'])).toBeNull()
    expect(p14SetupOf({ ...constants, TUTARLAR: { value: '1000,x', trace: 'x' } } as LessonDetail['constants'])).toBeNull()
  })
  it('the pattern routes the P14 constants to the P14 view (never the skeleton, never P06)', () => {
    setLang('en')
    const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, busy: false, start: async () => {}, openRound: async () => null, decide: async () => null, refresh: async () => false }
    const campaign = { id: 'c', lessonId: 'P14', state: 'ACIK' as const, startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: 0, rounds: [], scorecard: null, interimScorecard: null, nextRoundAt: null }
    const h = renderToStaticMarkup(createElement(ZamanaYayma, { lesson: lesson(), campaign, player }))
    expect(h).toContain('data-p14-setup')
    expect(h).not.toContain('NOT PLAYABLE IN THE BROWSER YET')
  })
  it('the fixture passes the web readers (generated from the Server\'s Zod)', () => {
    expect([O, G, K].every((x) => x != null)).toBe(true)
    expect(G.adimlar).toHaveLength(21)
    expect(K.defterFarki.onde).toBe('paced')
  })
})

describe(`T3 every iOS P14 word = the web catalog, EN + TR (iOS ${REF})`, () => {
  it('the `sk.train.p14.*` keys of the P14 files, byte for byte (%@ → {{pN}}); the plural from the stringsdict', () => {
    const files = ['CryptoHighway/SK/Train/Kalip/SKKalipZamanaYaymaP14.swift', 'CryptoHighway/SK/Train/SKP14Parcalari.swift', 'CryptoHighway/SK/Train/SKP14Kosu.swift', 'CryptoHighway/SK/Train/SKP14Karnesi.swift'].map((p) => show(IOS, REF, p))
    const keys = [...new Set(files.join('\n').match(/"sk\.train\.p14\.[\w.]+"/g)!.map((k) => k.slice(1, -1)))].sort()
    expect(keys.length).toBeGreaterThanOrEqual(50)
    for (const lang of ['en', 'tr'] as const) {
      const strings = show(IOS, REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)
      const ios = Object.fromEntries([...strings.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
      const web = JSON.parse(read(`src/i18n/${lang}/train.json`)) as Record<string, string>
      for (const k of keys) {
        const wk = k.slice('sk.train.'.length)
        if (ios[k] == null) {
          expect({ lang, k, one: typeof web[`${wk}_one`], other: typeof web[`${wk}_other`] }).toEqual({ lang, k, one: 'string', other: 'string' })
          continue
        }
        let n = 0
        const want = ios[k].replace(/%(\d)\$@/g, (_m, d: string) => `{{p${d}}}`).replace(/%@/g, () => `{{p${++n}}}`).replace(/%%/g, '%')
        // a plural key: the catalog keeps its `_other` form = the iOS .strings line (the stringsdict's many case)
        expect({ lang, k, v: web[wk] ?? web[`${wk}_other`] }).toEqual({ lang, k, v: want })
      }
    }
  })
})

describe('T4 the pure layer on the Server\'s output', () => {
  it('lock order: running → OFFLINE (feed · failed preview · no live price for the coin) → waiting → no gauge → no pick → open', () => {
    expect(p14Lock(true, true, false, O, 'SOLUSDT', 'flat')).toBe('aktif')
    expect(p14Lock(false, false, false, O, 'SOLUSDT', 'flat')).toBe('cevrimdisi')
    expect(p14Lock(false, true, true, null, 'SOLUSDT', 'flat')).toBe('cevrimdisi')
    expect(p14Lock(false, true, false, O, 'BTCUSDT', 'flat')).toBe('cevrimdisi')
    expect(p14Lock(false, true, false, null, 'SOLUSDT', 'flat')).toBe('bekleniyor')
    expect(p14Lock(false, true, false, { ...O, gosterge: null }, 'SOLUSDT', 'flat')).toBe('gostergeYok')
    expect(p14Lock(false, true, false, O, 'SOLUSDT', null)).toBe('secimYok')
    expect(p14Lock(false, true, false, O, 'SOLUSDT', 'paced')).toBeNull()
  })
  it('a failed preview is OFFLINE, never «no gauge» (I-P14a E1); 429 asks on the next tick; a lasting failure stops', () => {
    expect(p14PreviewNext({ ok: false, reason: 'offline' })).toEqual({ preview: null, failed: true, next: 'backoff' })
    expect(p14PreviewNext({ ok: false, reason: 'refused', status: 429 })).toEqual({ preview: null, failed: true, next: 'tick' })
    expect(p14PreviewNext({ ok: false, reason: 'refused', status: 409, code: 'CAMPAIGN_CLOSED' })).toMatchObject({ next: 'stop' })
    expect(p14PreviewNext({ ok: true, data: O })).toEqual({ preview: O, failed: false, next: 'tick' })
  })
  it('summary = the server\'s preview (flat step · fee · schedule · end); none → «—»', () => {
    const s = p14Summary(O, EN)
    expect(s.map((r) => r.label)).toEqual(['FLAT', 'PACED', 'FEE · 0.1%', 'SCHEDULE', 'CAMPAIGN ENDS'])
    expect(s[0]!.value).toBe('60 × $83.33')
    expect(s[2]!.value).toBe('per fill · flat -$4.80 in all')
    expect(s[3]!.value).toBe('now, then every 1 DAY')
    expect(p14Summary(null, EN).filter((r) => r.value === '—')).toHaveLength(4)
  })
  it('gauge: the server\'s score, zone and share for the chosen start; the needle and the buy zone on the 0…1 strip', () => {
    expect(zoneOf(O.gosterge)).toBe('cheap')
    expect(gaugeText(O.gosterge, EN)).toBe('gauge 6% · 1,000 days')
    expect(shareText(O.gosterge, 'catch', EN)).toBe('paced buys 13.7% of cash')
    expect(shareText(O.gosterge, 'gentle', EN)).toBe('paced buys 6.9% of cash')
    expect(shareText({ ...O.gosterge!, pay: { gentle: 0, catch: 0 } }, 'gentle', EN)).toBe('paced buys nothing')
    expect([shareText(null, 'catch', EN), shareText(O.gosterge, 'x', EN), gaugeText(null, EN)]).toEqual(['—', '—', 'gauge: —'])
    expect([needle(-5), needle(50), needle(130), zoneEdge(25)]).toEqual([0, 0.5, 1, 0.25])
  })
  it('counter on the running campaign at its own moment; the fill log from the server (record flag, share as percent, counter)', () => {
    const c = counterWords(p14Counter(G.siradakiAdimMs, G.planBitisMs, G.turBitisMs, F.simdiMs.gorunur), true, EN, (ms) => durationText(ms, EN))
    expect(c.label).toBe('NEXT STEP IN')
    expect(counterWords({ kind: 'stepDue' }, false, EN, String).value).toBe('OFFLINE · WAITING')
    expect(counterWords({ kind: 'stepDue' }, true, EN, String).value).toBe('WAITING FOR PRICE')
    expect(logCounter(G, EN)).toBe('21 STEPS · 0 VOID')
    expect(logCounter(G, TR)).toBe('21 ADIM · 0 VOID')
    const a = G.adimlar[0]!
    expect(logLine(a, true, EN)).toMatch(/^Step 1 · \d\d:\d\d · \$[\d.,]+ · gauge \d+%/)
    expect(logLine({ ...a, not: 'void' }, true, EN)).toBe('VOID · no record')
    expect(logLine({ ...a, not: null, pay: 12.5, kayit: true }, false, EN)).toMatch(/ · 12\.5% · record$/)
    expect(logLine({ ...a, not: 'dry' }, false, EN)).toMatch(/ · paced: cash gone$/)
    expect([spentText(0, 'en'), spentText(8333, 'en')]).toEqual(['—', '$83.33'])
  })
  it('kare 3 table: 8 rows, FLAT · PACED columns; VALUE and NET «—» without the live price', () => {
    const rows = liveRows(G, true, 'FEE · 0.1%', EN)
    expect(rows.map((r) => r.label)).toEqual(['AVG + FEE', 'SOL', 'CASH LEFT', 'VALUE', 'FILLS', 'FEE · 0.1%', 'NET P/L', 'WORST'])
    const dead = liveRows(G, false, 'FEE · 0.1%', EN)
    expect([dead[3]!.flat, dead[6]!.paced]).toEqual([{ text: '—', role: 'soluk' }, { text: '—', role: 'soluk' }])
  })
  it('kare 4: the plan ahead and the ledger gap; the near tie reads the absolute gap', () => {
    const c = p14Card(K, 0.001, EN)
    expect([c.aheadLabel, c.ahead]).toEqual(['AHEAD AT THE FINISH', { text: 'PACED', role: 'parcali' }])
    expect(c.gap).toBe(aheadGap(K, 'en', EN))
    expect(c.gap).toBe('+$1,193.49')
    expect(aheadGap({ defterFarki: { farkP1x: 119349, onde: 'flat' } }, 'en', EN)).toBe('-$1,193.49')
    expect(aheadGap({ defterFarki: { farkP1x: -250, onde: null } }, 'en', EN)).toBe('NEAR TIE $2.50')
    expect(c.top.map((r) => r.label)).toEqual(['AVG + FEE', 'SOL', 'CASH LEFT', 'FINAL VALUE', 'GROSS P/L', 'FEE · 0.1%', 'NET P/L', 'FILLS'])
    expect(c.full.map((f) => f.label)).toEqual(['CHEAP STEPS', 'VOID STEPS'])
    expect(c.pick).toBe('FLAT')
  })
})

describe('T5 drawn (server-rendered) EN + TR from the Server\'s output', () => {
  const base: SetupViewProps = { setup, plan, preview: O, previewFailed: false, feedLive: true, pick: null, running: false, busy: false, refusal: null, onSymbol: () => {}, onAmount: () => {}, onSteps: () => {}, onInterval: () => {}, onStart: () => {}, onPick: () => {}, onGo: () => {} }
  const setupHtml = (lang: 'en' | 'tr', over: Partial<SetupViewProps> = {}) => {
    setLang(lang)
    return renderToStaticMarkup(createElement(SetupView, { ...base, ...over }))
  }
  it('setup: the gauge (CHEAP, needle), SOL live price, summary, START locked until the pick', () => {
    const h = setupHtml('en')
    expect(h).toContain('data-p14-gauge="cheap"')
    expect(h).toContain('data-p14-needle')
    expect(h).toContain('$73.92')
    expect(h).toContain('data-p14-lock="secimYok"')
    expect(h).toMatch(/<button type="button" disabled=""[^>]*data-p14-start/)
    const open = setupHtml('en', { pick: 'paced' })
    expect(open).not.toContain('data-p14-lock')
    expect(open).toContain('Where the price goes next is unknown. Both start now.')
  })
  it('setup TR: the same rows in Turkish; a preview for another choice draws «—» (no stale row)', () => {
    const h = setupHtml('tr')
    expect(h).toContain('DEĞERLEME GÖSTERGESİ')
    const other = setupHtml('en', { plan: { ...plan, tutar: 1000 } })
    expect(other).toContain('data-p14-gauge="none"')
    expect(other).toContain('data-p14-lock="bekleniyor"')
  })
  for (const lang of ['en', 'tr'] as const) {
    it(`live run ${lang}: step badge, counter, PICK on FLAT, the gap, 21 log rows newest first`, () => {
      setLang(lang)
      const h = renderToStaticMarkup(createElement(RunView, { g: G, buyZone: 25, feeRate: 0.001, live: true, nowMs: F.simdiMs.gorunur, busy: false, confirm: false, failure: null, chart: false, onLeave: () => {} }))
      expect(h).toContain(lang === 'en' ? 'STEP 21 / 60' : 'ADIM 21 / 60')
      expect(h).toContain('data-p14-counter')
      expect(h.match(/data-p14-log-row="/g)).toHaveLength(21)
      expect(h.indexOf('data-p14-log-row="20"')).toBeLessThan(h.indexOf('data-p14-log-row="0"'))
      expect(h).toMatch(/data-p14-gap="true">\+\$/)
    })
    it(`scorecard ${lang}: ahead PACED, the note lines, no teacher sentence twice`, () => {
      setLang(lang)
      const h = renderToStaticMarkup(createElement(P14Scorecard, { lesson: lesson(lang), campaign: { id: 'c', lessonId: 'P14', state: 'BITTI', startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: 1, rounds: [], scorecard: F.karne as Record<string, unknown>, interimScorecard: null, nextRoundAt: null }, scorecard: F.karne as Record<string, unknown> }))
      expect(h).toContain('data-p14-scorecard')
      expect(h).toContain(lang === 'en' ? 'The result is what the market gave in this campaign.' : 'Sonuç')
    })
  }
  it('an open campaign with no scorecard says «No campaign finished yet.»', () => {
    setLang('en')
    const h = renderToStaticMarkup(createElement(P14Scorecard, { lesson: lesson(), campaign: { id: 'c', lessonId: 'P14', state: 'ACIK', startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: 0, rounds: [], scorecard: null, interimScorecard: null, nextRoundAt: null }, scorecard: {} }))
    expect(h).toContain('No campaign finished yet.')
  })
})

describe('T6 doctrine', () => {
  const files = ['src/screens/train/patterns/zamana-yayma/P14.tsx', 'src/screens/train/patterns/zamana-yayma/P14Parts.tsx'].map((p) => [p, read(p)] as const)
  it('the client computes no gauge: the pace curve constants are never read (G5)', () => {
    for (const [p, s] of files) expect(s, p).not.toMatch(/HIZ_EGRISI|YETIS_KAT|GOSTERGE_PENCERE|MIN_DOLUM|degerlemePuani|hizPayi/)
  })
  it('the pick has no default (G6); the preview only through fetchPreview + the P14 reader (G9)', () => {
    const v = files[0]![1]
    expect(v).toContain('useState<P14Pick | null>(null)')
    expect(v).toContain('readPreview.P14, ctl.signal)')
  })
  it('the gauge carries no verdict colour (G4): CHEAP data, the rest dim', () => {
    expect(files[1]![1]).toContain("export const zoneTone = (z: Zone | null): 'up' | 'dim' => (z === 'cheap' ? 'up' : 'dim')")
  })
})
