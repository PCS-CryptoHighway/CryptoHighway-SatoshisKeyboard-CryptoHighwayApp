// X176 · P09 scorecard (frames 4-5, iOS SKP09Karnesi / SKP09KarneSunum, I-P09b) + the draft box's «LAST 4H» label.
//   K1 iOS's OWN guard `sk_p09_karne_guard.py` is run, not retyped: its pilot oracle `kahin` (EN, written from the pilot
//      `renderF4` / `renderF5`, Swift-independent), the hand-read TR table `TR_ELLE` and the broken-field table `BOZUK` are cut
//      from the guard at the iOS ref and executed with python3 -I on iOS's fixture `sk_p09_karne_fikstur.json` (the Server's
//      own `rejimEki.karne` on the real BTCUSDT 15m vector). The web pure layer (patterns/regime/karne.ts) must give the same
//      cells, words and roles. The guard's half-rounding case (Z6) is replayed the same way.
//   K2 the guard's literal cases (SERI line · EXPIRED · unknown badge · hasRead) transcribed; the guard's `davranis` block and
//      iOS's P09-SAF block (SKP09Karnesi.swift) are pinned by sha - iOS changes a rule -> red, re-transcribe.
//   K3 the words: every key the scorecard says = the iOS EN + TR byte (cumleSonra plural = the stringsdict forms).
//   K4 drawn: the Scorecard's P09 section EN + TR; the player shows the running campaign's scorecard only once a read exists.
//   K5 the «LAST 4H» label spot = the pilot `plot` rule (:465) on the chart's own scale; doctrine: TrainChart untouched.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Campaign, LessonDetail } from '../src/api/train'
import { P09Scorecard } from '../src/screens/train/patterns/RegimeScorecard'
import { STREAK_LINE_KEY, hasRead, lessonPart, roundPart, streakLine, type Cell, type Line } from '../src/screens/train/patterns/regime/karne'
import { LABEL_PAD, appWords, labelSpot, type Words } from '../src/screens/train/patterns/regime/sunum'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_P09_REF ?? 'origin/sk'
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

const GUARD = git('tools/numbers/sk_p09_karne_guard.py')
const SAF = /\/\/ P09-SAF:BAS\n([\s\S]*?)\/\/ P09-SAF:SON/.exec(git('CryptoHighway/SK/Train/SKP09Karnesi.swift'))![1]!
const FIX_TEXT = git('tools/numbers/sk_p09_karne_fikstur.json')
type State = { ad: string; karne: Record<string, unknown> }
const FIX = JSON.parse(FIX_TEXT) as { sunucu: string; durumlar: State[] }
const EN = appWords('en')
const TR = appWords('tr')

// The guard's oracle block (from the pilot oracle header to `def davranis`), run as-is on the fixture (and its half copy).
const ORACLE = GUARD.slice(GUARD.indexOf('# ── Pilot kâhini'), GUARD.indexOf('def davranis('))
type Oracle = { en: Record<string, unknown>; half: Record<string, unknown>; tr: Record<string, Record<string, Record<string, unknown>>>; bozuk: Record<string, unknown> }
const oracle: Oracle = JSON.parse(
  execFileSync(
    'python3',
    [
      '-I',
      '-c',
      [
        'from __future__ import annotations', 'import json, sys',
        'from decimal import Decimal, ROUND_HALF_UP', 'from pathlib import Path', 'import re',
        ORACLE,
        'f = json.load(sys.stdin)',
        'YARIM = (3.25, 3.75, 0.25, 1.75)',
        'import copy',
        'h = copy.deepcopy(f); i = 0',
        'for v in h["durumlar"]:',
        '    for z in v["karne"]["tur"]["okumalar"]:',
        '        z["yukseklikAtr"] = YARIM[i % len(YARIM)]; i += 1',
        'print(json.dumps({"en": {v["ad"]: kahin(v["karne"]) for v in f["durumlar"]}, "half": {v["ad"]: [r[2] for r in kahin(v["karne"])["tur"]["okumalar"]] for v in h["durumlar"]}, "tr": TR_ELLE, "bozuk": BOZUK}, ensure_ascii=False))',
      ].join('\n'),
    ],
    { input: FIX_TEXT, encoding: 'utf8' },
  ),
)
const cell = (c: Cell) => [c.text, c.role]
const line = (l: Line) => [l.label, l.value, l.role]
const shape = (k: unknown, w: Words) => {
  const t = roundPart(k, null, w)
  const d = lessonPart(k, w)
  return {
    tur: { baslik: t.title, okumalar: t.reads.map((r) => r.map(cell)), sayilar: t.lines.map(line), rozet: cell(t.badge), aciklama: t.note, tumTurlar: t.allRounds },
    ders: { baslik: d.title, dogru: cell(d.right), sayilar: d.lines.map(line), bos: d.empty },
  }
}

describe(`K1 the scorecard = iOS guard sk_p09_karne_guard run on its fixture (iOS ${REF}, ${FIX.sunucu.slice(0, 15)})`, () => {
  it('the oracle ran and the fixture carries every case (6 states, 3 badges, 5 read states, ready and not)', () => {
    expect(Object.keys(oracle.en).sort()).toEqual(['bos', 'ikinci-acik', 'seri', 'tek-sure', 'ucuncu-void', 'void'])
    expect(new Set(FIX.durumlar.flatMap((v) => (v.karne.tur as { okumalar: { st: string }[] }).okumalar.map((z) => z.st)))).toEqual(new Set(['run', 'trend', 'range', 'mixed', 'void']))
  })
  for (const v of FIX.durumlar) {
    it(`${v.ad} EN = the pilot oracle (every cell, word and role)`, () => expect(shape(v.karne, EN)).toEqual(oracle.en[v.ad]))
  }
  for (const [ad, want] of Object.entries(oracle.tr)) {
    it(`${ad} TR = the guard's hand-read table`, () => {
      const got = shape(FIX.durumlar.find((v) => v.ad === ad)!.karne, TR) as unknown as Record<string, Record<string, unknown>>
      for (const part of ['tur', 'ders'] as const) for (const [field, value] of Object.entries(want[part]!)) expect([part, field, got[part]![field]]).toEqual([part, field, value])
    })
  }
  it('Z6 exact halves (3.25 · 3.75 · 0.25 · 1.75) round half up like the oracle', () => {
    let i = 0
    const half = [3.25, 3.75, 0.25, 1.75]
    for (const v of FIX.durumlar) {
      const k = structuredClone(v.karne) as { tur: { okumalar: { yukseklikAtr: number }[] } }
      for (const z of k.tur.okumalar) z.yukseklikAtr = half[i++ % half.length]!
      expect(roundPart(k, null, EN).reads.map((r) => cell(r[2]))).toEqual(oracle.half[v.ad])
    }
    expect(new Set(Object.values(oracle.half).flat().map((c) => (c as string[])[0]))).toEqual(new Set(['3.3', '3.8', '0.3', '1.8']))
  })
  it('broken fields -> «—» (the guard BOZUK table)', () => {
    const k = { tur: { okunan: 1, yer: 'x', rozet: '??', okumalar: [{ n: 1, st: 'zz' }] }, ders: { hazir: true } }
    const t = roundPart(k, null, EN)
    const d = lessonPart(k, EN)
    expect({ baslik: t.title, okuma: t.reads.map((r) => r.map(cell)), sayilar: t.lines.map(line), rozet: cell(t.badge), tumTurlar: t.allRounds, dersBaslik: d.title, dogru: cell(d.right), dersSayilar: d.lines.map(line) }).toEqual(oracle.bozuk)
  })
})

describe('K2 the guard literal cases (davranis block pinned)', () => {
  it('pins: the guard behaviour block and iOS P09-SAF (SKP09Karnesi)', () => {
    expect(sha12(GUARD.slice(GUARD.indexOf('def davranis('), GUARD.indexOf('def iki_dal(')))).toBe('f031c1176f96')
    expect(sha12(ORACLE)).toBe('787631467a2b')
    expect(sha12(SAF)).toBe('af6dde55bfd1')
  })
  const stub = (has: boolean): Words => ({ ...EN, t: (k, v) => (k === STREAK_LINE_KEY && !has ? k : EN.t(k, v)) })
  it('SERI line only with a real gold AND the catalog key; VOID keeps its own line with gold', () => {
    const seri = { tur: { okunan: 3, rozet: 'SERI' } }
    expect([roundPart(seri, 25, EN).note, roundPart(seri, null, EN).note, roundPart(seri, 25, stub(false)).note]).toEqual([EN.t(STREAK_LINE_KEY), null, null])
    expect(roundPart({ tur: { okunan: 3, rozet: 'VOID' } }, 25, EN).note).toBe('A read had a missing candle record. This round gives no streak.')
    expect(streakLine(null, EN)).toBeNull()
  })
  it('EXPIRED badge + line (EN · TR); no line without `sureSatiri`; an unknown badge -> «—», no line', () => {
    const sat = { anahtar: 'train:p09.sure.kapandi', degerler: { p1: { tur: 'sayi', deger: 2, ondalik: 0 }, p2: { tur: 'sayi', deger: 14, ondalik: 0 } } }
    const doldu = { tur: { okunan: 2, rozet: 'SURESI_DOLDU', sureSatiri: sat } }
    const plain = { tur: { okunan: 2, rozet: 'SURESI_DOLDU' } }
    const e = roundPart(doldu, null, EN)
    const t = roundPart(doldu, null, TR)
    expect([cell(e.badge), e.note, roundPart(plain, null, EN).note]).toEqual([['EXPIRED', 'soluk'], 'Round closed with 2/3 reads: no new read for 14 days. No streak.', null])
    expect([cell(t.badge), t.note]).toEqual([['SÜRESİ DOLDU', 'soluk'], 'Tur 2/3 okumayla kapandı: 14 gündür yeni okuma yok. Daily Streak vermez.'])
    // another key in `sureSatiri` → no line (the line is only the Server's own p09.sure.kapandi)
    expect(roundPart({ tur: { ...doldu.tur, sureSatiri: { ...sat, anahtar: 'train:p10.sure.kapandi' } } }, null, EN).note).toBeNull()
    const u = roundPart({ tur: { okunan: 2, rozet: 'YENI' } }, null, EN)
    expect([cell(u.badge), u.note]).toEqual([['—', 'soluk'], null])
  })
  it('hasRead: empty -> no, okunan > 0 -> yes, no scorecard -> no', () => {
    expect(Object.fromEntries([...FIX.durumlar.map((v) => [v.ad, hasRead(v.karne)]), ['nil', hasRead(null)]])).toEqual({ bos: false, 'tek-sure': true, seri: true, void: true, 'ikinci-acik': true, 'ucuncu-void': true, nil: false })
  })
})

describe('K3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/regime/karne.ts') + read('src/screens/train/patterns/RegimeScorecard.tsx')
    return [...new Set([...src.matchAll(/\bt\(\s*'((?:p09|etiket|durum)\.[A-Za-z.]+)'/g), ...src.matchAll(/fromCatalog\(w, '([A-Za-z.0-9]+)'\)/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)?.[1]
      ?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%3\$@/g, '{{p3}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: every key the scorecard says`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = [...said(), 'p09.seriSatiri', 'p09.sure.kapandi', 'durum.suresiDoldu', 'p09.durum.run', 'p09.durum.trend', 'p09.durum.range', 'p09.durum.void']
      expect(keys.length).toBeGreaterThan(30)
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
    it(`${l}: cumleSonra plural = the iOS stringsdict forms`, () => {
      const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
      const i = dict.indexOf('<key>sk.train.p09.cumleSonra</key>')
      expect(i).toBeGreaterThanOrEqual(0)
      const body = dict.slice(i, dict.indexOf('</dict>\n\t</dict>', i))
      const form = (c: string) => new RegExp(`<key>${c}</key>\\s*<string>([^<]*)</string>`).exec(body)?.[1]?.replace(/%(?:\d+\$)?@/g, '{{p1}}') ?? null
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      expect({ one: web['p09.cumleSonra_one'], other: web['p09.cumleSonra_other'] }).toEqual({ one: form('one'), other: form('other') })
    })
  }
})

describe('K4 drawn + the player gate', () => {
  const html = (k: Record<string, unknown>, l: 'en' | 'tr', gold: number | null = null) => {
    setLang(l)
    const campaign = { id: 'c', state: 'ACIK', rounds: [], ...(gold != null ? { reward: { gold, badgeId: null, season: null } } : {}) } as unknown as Campaign
    return renderToStaticMarkup(createElement(P09Scorecard, { lesson: { id: 'P09' } as LessonDetail, campaign, scorecard: k }))
  }
  it('the P09 section is registered', () => expect(SCORECARD_SECTIONS.P09).toBe(P09Scorecard))
  it('seri EN: the table, the counts, the DAILY STREAK chip; ikinci-acik TR: the open badge and its line', () => {
    const seri = FIX.durumlar.find((v) => v.ad === 'seri')!.karne
    const h = html(seri, 'en')
    expect(h.match(/data-p09-karne-row="read"/g)?.length).toBe(3)
    expect(h).toContain('Daily Streak')
    expect(h).toContain(roundPart(seri, null, EN).title)
    expect(h).toContain(lessonPart(seri, EN).title)
    const a = html(FIX.durumlar.find((v) => v.ad === 'ikinci-acik')!.karne, 'tr')
    expect(a).toContain(TR.t('p09.turKapanir'))
    expect(a).toContain('TUR 2 · 2/3 KAPANDI')
  })
  it('void TR: VOID chip + no-streak line + the honest empty line (frame 5 not ready)', () => {
    const h = html(FIX.durumlar.find((v) => v.ad === 'void')!.karne, 'tr')
    expect(h).toContain(TR.t('p09.seriYok'))
    expect(h).toContain('Cümle 3 puanlanmış okumadan sonra')
  })
  it('the gold chip only beside a streak badge with a real reward', () => {
    const seri = FIX.durumlar.find((v) => v.ad === 'seri')!.karne
    expect(html(seri, 'en', 25)).toContain('+25')
    expect(html(seri, 'en', null)).not.toContain('+25')
    expect(html(FIX.durumlar.find((v) => v.ad === 'void')!.karne, 'en', 25)).not.toContain('+25')
    expect(html(FIX.durumlar.find((v) => v.ad === 'ikinci-acik')!.karne, 'en', 25)).not.toContain('+25')
  })
  it('player: a running P09 campaign shows the scorecard only once a read exists (iOS SKDersOynatici Z1)', () => {
    expect(read('src/screens/train/LessonPlayer.tsx')).toContain("(campaign.interimScorecard && ((lesson.pattern !== 'rejim' && lesson.pattern !== 'kabul-ret') || hasRead(campaign.interimScorecard))")
  })
})

describe('K5 the «LAST 4H» label (pilot plot :465) on the chart scale', () => {
  it('inside the band: 4 px right of the band start (midpoint of the bar and the candle before), baseline max(top + 11, bottom - 4)', () => {
    expect(labelSpot(100, 90, 40, 120, 240)).toEqual({ x: 95 + LABEL_PAD, y: 116 })
    expect(labelSpot(100, 90, 120, 40, 240)).toEqual({ x: 99, y: 116 })
    expect(labelSpot(100, 90, 40, 45, 240)).toEqual({ x: 99, y: 51 })
  })
  it('the bar not on screen -> the left edge; the band off the price area -> no label; clipped -> stays in the chart', () => {
    expect(labelSpot(null, null, 40, 120, 240)).toEqual({ x: LABEL_PAD, y: 116 })
    expect([labelSpot(100, 90, -50, -10, 240), labelSpot(100, 90, 250, 300, 240), labelSpot(100, 90, null, 10, 240), labelSpot(100, 90, 1, 2, 0)]).toEqual([null, null, null, null])
    expect(labelSpot(100, 90, 200, 400, 240)!.y).toBe(238)
    expect(labelSpot(100, 90, -100, 5, 240)!.y).toBe(11)
  })
  it('doctrine: drawn by the lesson from onApi at the tick rate; TrainChart and its layers are not edited', () => {
    const v = read('src/screens/train/patterns/Regime.tsx')
    expect(v).toContain('onApi={(a) => (api.current = a)}')
    expect(v).toContain('window.setInterval(read, TICK_MS)')
    expect(v).toContain('data-p09-band-label')
    // X169: the chart is edited by its own slices (the live-tick window); the doctrine is that it carries nothing of P09's
    // label — not that no branch may touch it (a diff against origin/main held only while the P09 slice was open).
    for (const f of ['TrainChart.tsx', 'layers.ts', 'sunum.ts', 'TwoLines.tsx', 'klines.ts']) {
      const c = read(`src/screens/train/chart/${f}`)
      expect(c, f).not.toMatch(/data-p09-band-label|labelSpot|LABEL_PAD|'p09\./)
    }
  })
})
