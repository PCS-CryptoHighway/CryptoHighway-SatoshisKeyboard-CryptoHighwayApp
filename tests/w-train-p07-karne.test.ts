// X170 · P07 frames 3 · 4 + scorecard (web twin of iOS SKP07KarneSunum / SKP07TurDefteri / SKP07Karnesi, I-P07b).
//   K1 iOS's fixture `sk_p07_karne_fikstur.json` = the Server S-P07 pattern's own output on REAL Binance vector books (9
//      rounds; 8 carry the pilot P07-A017 page's own screen text, read from its DOM). The web pure layer
//      (patterns/liquidity/karne.ts) must print exactly what the pilot printed (EN; the pilot glyphs × / − → x / -, the
//      iOS guard's `pilot()` rule), card by card: order = the round's display order · SPREAD · PTS (EN one/other) + role ·
//      the six rows · ROUND SCORE · ORDER.
//   K2 the iOS guard's own TR expectations (TR_TUR1 · TR_OZET1 · PILOT_SATIRLARI read from the guard with python) and the
//      inline ones it writes in `davranis` (title / filled / lock / done EN + TR, the trace scale, BTC's trace, row roles,
//      the book-out case, ≥ $100 without cents, TOTAL SCORE) — the transcribed block and iOS's P07-SAF block are pinned by
//      sha at the ref: iOS changes a case or the rule → red, re-transcribe.
//   K3 the words: the p07.karne.* lines = iOS EN + TR; the PTS plural = iOS stringsdict (TR Onay 203), SPREAD = iOS / Server
//      m3 `piyasa.defter.makas` (Server byte pinned in w-train-518 T5).
//   K4 drawn: the round book and the trace in the scorecard of a closed P07 round, the TOTAL SCORE section (EN + TR).
// iOS read with `git show` (SK_IOS_DIR, SK_IOS_P07_REF, default the transcribed iOS commit 55264499); no checkout → red.
// X329: the default was the moving origin/sk; iOS X275 566bc9b7 (the round strip counts the round the player is in; the P07
// card number = SKTrainRolSunum.karneTurNo, not tur.sira — VOID spends a sira) landed on iOS only and rewrote the P07-SAF
// block's `tur` doc line, so the pin went red on the web base 6148e2ec. The web is that ref's twin; the X275 web twin
// (strip counter + card number) is open parity work. Re-transcribe → move this pin.
// X334 twin landed: the web mirrors iOS 727bfc7a (X302 + X252 + X275); the pin moved there.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, setLang } from '../src/i18n'
import { parseCampaign, type LessonDetail } from '../src/api/train'
import { ladderOf, roundBook, scorecardRows, type RoundBook, type Words } from '../src/screens/train/patterns/liquidity/karne'
import { P07Scorecard, RoundBookView } from '../src/screens/train/patterns/LiquidityScorecard'
import { Scorecard } from '../src/screens/train/scorecard/Scorecard'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
// X334: iOS 727bfc7a carries X275 566bc9b7 (the card number follows the strip's rule, karneTurNo) — the web twin landed here.
const REF = process.env.SK_IOS_P07_REF ?? '727bfc7a'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) — the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

type Turn = { ad: string; sira: number; sembol: string; sonuc: Record<string, unknown>; beklenen?: { puanlar: Record<string, number>; puanMetni: string; sira: boolean; ekran: Record<string, Record<string, string>> } }
const FIX = JSON.parse(git('tools/numbers/sk_p07_karne_fikstur.json')) as { sabitler: Record<string, unknown>; turlar: Turn[]; karne: Record<string, unknown> }
const GUARD = git('tools/numbers/sk_p07_karne_guard.py')
const SAF = git('CryptoHighway/SK/Train/SKP07Karnesi.swift')
const guardData = (() => {
  const i = GUARD.indexOf('PILOT_SATIRLARI = ')
  const j = GUARD.indexOf('# Cümle değer türü vektörleri')
  if (i < 0 || j < 0) throw new Error('guard: data block bounds not found')
  const py = `${GUARD.slice(i, j)}\nimport json\nprint(json.dumps({"rows": PILOT_SATIRLARI, "tr": TR_TUR1, "trSummary": TR_OZET1}, ensure_ascii=False))`
  return JSON.parse(execFileSync('python3', ['-I', '-c', py], { encoding: 'utf8' })) as { rows: string[]; tr: Record<string, string[]>; trSummary: [string, string][] }
})()
const pilot = (s: string) => s.replace(/×/g, 'x').replace(/−/g, '-').replace(/\d{4,}(?=x)/g, (m) => Number(m).toLocaleString('en-US'))

const words = (l: 'en' | 'tr'): Words => {
  const t = i18n.getFixedT(l, 'train')
  return { lang: l, t: (key, opts) => t(key, opts) as string }
}
const S = FIX.sabitler
const book = (turn: Turn, l: 'en' | 'tr'): RoundBook =>
  roundBook(turn.sonuc, { seq: turn.sira, symbol: turn.sembol, targetRounds: S.TUR as number, campaignScores: [turn.sonuc.puan as number], slipFloor: S.KAYMA_TABAN as number, lockSec: S.KILIT_SN as number, steps: ladderOf(S.MERDIVEN), timeZone: 'UTC' }, words(l))!
const text = (r: { parts: { text: string }[] }) => r.parts.map((p) => p.text).join('')

describe(`K1 the pilot's own screen, EN (iOS fixture @ ${REF}: Server S-P07 on real Binance books)`, () => {
  it('K1a 9 rounds, 8 with the pilot screen; each prints', () => {
    expect(FIX.turlar.length).toBe(9)
    expect(FIX.turlar.filter((t) => t.beklenen).length).toBe(8)
    for (const t of FIX.turlar) expect(book(t, 'en'), t.ad).not.toBeNull()
  })
  for (const turn of FIX.turlar.filter((t) => t.beklenen)) {
    it(`K1 ${turn.ad}`, () => {
      const b = turn.beklenen!
      const d = book(turn, 'en')
      const got: unknown[] = []
      const want: unknown[] = []
      const eq = (name: string, w: unknown, g: unknown) => (want.push([name, w]), got.push([name, g]))
      eq('order', turn.sembol.split(','), d.pairs.map((p) => p.symbol))
      for (const p of d.pairs) {
        const e = b.ekran[p.symbol]!
        const n = b.puanlar[p.symbol]!
        eq(`${p.symbol} SPREAD`, pilot(e.makas!), p.spread)
        eq(`${p.symbol} PTS`, n === 1 ? `${n} PT` : `${n} PTS`, p.score.text)
        eq(`${p.symbol} PTS role`, n >= 85 ? 'veri' : n >= 50 ? 'vurgu' : 'zarar', p.score.role)
        guardData.rows.forEach((label, i) => {
          eq(`${p.symbol} ${label} label`, label, p.rows[i]?.label)
          eq(`${p.symbol} ${label}`, pilot(e[label]!), p.rows[i] && text(p.rows[i]!))
        })
      }
      eq('ROUND SCORE', b.puanMetni, text(d.overview[0]!))
      eq('ORDER', b.sira ? 'right' : 'wrong', text(d.overview[1]!))
      expect(got).toEqual(want)
    })
  }
})

describe('K2 the iOS guard TR expectations and its inline cases', () => {
  it('K2a the transcribed guard block and iOS P07-SAF block are the ones at the ref', () => {
    const i = GUARD.indexOf('def davranis(')
    const j = GUARD.indexOf('def cagri(')
    expect(sha12(GUARD.slice(i, j))).toBe('21e14bef557d')
    const saf = /\/\/ P07-SAF:BAS\n([\s\S]*?)\/\/ P07-SAF:SON/.exec(SAF)
    expect(saf).not.toBeNull()
    expect(sha12(saf![1]!)).toBe('e6d0f6c64ce4')
  })
  const en1 = () => book(FIX.turlar[0]!, 'en')
  const tr1 = () => book(FIX.turlar[0]!, 'tr')
  it('K2b TR round 1: cards (TR_TUR1) and summary (TR_OZET1), read from the guard', () => {
    const d = tr1()
    for (const p of d.pairs.filter((x) => x.symbol in guardData.tr)) expect([p.spread, p.score.text, ...p.rows.map(text)], p.symbol).toEqual(guardData.tr[p.symbol])
    expect(d.overview.map((r) => [r.label, text(r)])).toEqual(guardData.trSummary)
  })
  it('K2c title · filled · lock · done, EN + TR (UTC)', () => {
    const e = en1()
    const t = tr1()
    expect([e.title, e.filled, e.lock, e.done]).toEqual(['Round 1 · fill', 'FILLED 23:01:09', 'Guesses 23:01:04 · fill from the book 3 s later', 'ROUND 1/3 DONE'])
    expect([t.title, t.filled, t.lock, t.done]).toEqual(['Tur 1 · dolum', 'DOLUM 23:01:09', 'Tahmin 23:01:04 · dolum 3 sn sonraki emir defterinden', 'TUR 1/3 TAMAM'])
  })
  it('K2d the trace scale = frame 2 axis (EN .01 · .1 · 1% at 0.25 · 0.5 · 0.75 · TR %0,01 · %0,1 · %1); BTC trace 0 · 0; roles', () => {
    const e = en1()
    expect(e.scale.map((o) => [o.text, Math.round(o.at * 1e6) / 1e6])).toEqual([['.01', 0.25], ['.1', 0.5], ['1%', 0.75]])
    expect(tr1().scale.map((o) => o.text)).toEqual(['%0,01', '%0,1', '%1'])
    const btc = e.pairs.find((p) => p.symbol === 'BTCUSDT')!
    expect([btc.trace!.guess, btc.trace!.fill].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([0, 0])
    expect([btc.rows[0]!.parts.map((p) => p.role), btc.rows[4]!.parts.map((p) => p.role)]).toEqual([['vurgu', 'metin', 'zarar'], ['metin', 'veri']])
  })
  it('K2e book out (the last round, real A1 book, a large amount): ≥-…, BOOK OUT (loss role), break-even «—», ATOM ≥ $100 without cents', () => {
    const last = FIX.turlar.at(-1)!
    const out = new Set((last.sonuc.semboller as { sym: string; out: boolean }[]).filter((x) => x.out).map((x) => x.sym))
    expect(out).toEqual(new Set(['ATOMUSDT', 'QUICKUSDT']))
    for (const l of ['en', 'tr'] as const) {
      for (const p of book(last, l).pairs.filter((x) => out.has(x.symbol))) {
        expect(text(p.rows[0]!)).toMatch(/→ ≥-/)
        expect(text(p.rows[2]!).endsWith(l === 'en' ? ' · BOOK OUT' : ' · EMİR DEFTERİ BİTTİ')).toBe(true)
        expect(text(p.rows[5]!)).toBe('—')
        expect(p.rows[2]!.parts.map((x) => x.role)).toEqual(['zarar'])
      }
    }
    expect(text(book(last, 'en').pairs.find((p) => p.symbol === 'ATOMUSDT')!.rows[3]!)).toBe('$109,634 · $427 · $110,061')
  })
  it('K2f TOTAL SCORE EN + TR', () => {
    expect(scorecardRows(FIX.karne, words('en')).map((r) => [r.label, text(r)])).toEqual([['TOTAL SCORE', '506/900']])
    expect(scorecardRows(FIX.karne, words('tr')).map((r) => [r.label, text(r)])).toEqual([['TOPLAM PUAN', '506/900']])
    expect(scorecardRows({}, words('en'))).toEqual([])
  })
})

describe('K3 the words = iOS bytes', () => {
  const KEYS = ['tahminGercek', 'sapma', 'kademe', 'defterBitti', 'kaymaUcretToplam', 'turPuani', 'sira', 'dogru', 'yanlis', 'fazla', 'az', 'baslik', 'dolum', 'kilit', 'tamam', 'izBaslik', 'izTahmin', 'izGercek', 'toplamPuan']
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: p07.karne.* (${KEYS.length}) · SPREAD · PTS plural`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const ios = (k: string) => new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm').exec(strings)?.[1]?.replace(/%1\$@/g, '{{p1}}').replace(/%2\$@/g, '{{p2}}').replace(/%@/g, '{{p1}}') ?? null
      const train = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const screen = JSON.parse(read(`src/i18n/${l}/trainScreen.json`)) as Record<string, string>
      expect(KEYS.filter((k) => train[`p07.karne.${k}`] !== ios(`sk.train.p07.karne.${k}`)).map((k) => [k, train[`p07.karne.${k}`], ios(`sk.train.p07.karne.${k}`)])).toEqual([])
      expect(screen['p07.makas']).toBe(ios('sk.m3.piyasa.defter.makas'))
      const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
      const at = dict.indexOf('<key>sk.train.p07.karne.puan</key>')
      expect(at).toBeGreaterThanOrEqual(0)
      const body = dict.slice(at, dict.indexOf('</dict>\n\t</dict>', at))
      const form = (c: string) => new RegExp(`<key>${c}</key>\\s*<string>([^<]*)</string>`).exec(body)?.[1]?.replace(/%(?:\d+\$)?@/g, '{{count}}') ?? null
      expect({ one: screen['p07.karne.puan_one'], other: screen['p07.karne.puan_other'] }).toEqual({ one: form('one'), other: form('other') })
    })
  }
})

describe('K4 drawn', () => {
  const lesson = { id: 'P07', title: 'P07', promise: '', pattern: 'likidite', kind: 'ALGI', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { value: v, trace: 'test' }])), resultSentences: {} } as unknown as LessonDetail
  const turn = FIX.turlar[0]!
  const round = { id: 'r1', sira: 1, kalip: 'likidite', durum: 'KAPANDI', sembol: turn.sembol, aralik: '-', karar: {}, sonuc: turn.sonuc, netP1x: -2998, ucretP1x: 2998, olusturuldu: '2026-10-01T23:01:04.000Z', kapandi: '2026-10-01T23:01:09.000Z', dolumlar: [], gorunurDurum: null }
  const campaign = () => parseCampaign({ id: 'c1', dersId: 'P07', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 997_002, hedefTur: 3, bitenTur: 1, acildi: '2026-10-01T23:00:00.000Z', turlar: [round], karne: null, araKarne: FIX.karne, siradakiTur: null })!
  it('the scorecard of a closed P07 round draws its book above gross → fee → net, and TOTAL SCORE (EN)', () => {
    setLang('en')
    const c = campaign()
    expect(c.rounds[0]?.state).toBe('KAPANDI')
    const h = renderToStaticMarkup(createElement(Scorecard, { lesson, campaign: c, round: c.rounds[0]! }))
    expect(h).toContain('data-p07-book')
    expect([...h.matchAll(/data-p07-book-pair="([A-Z]+)"/g)].map((m) => m[1])).toEqual(['BTCUSDT', 'QUICKUSDT', 'ATOMUSDT'])
    expect(h).toContain('Round 1 · fill')
    expect(h).toContain('Guess vs book')
    expect((h.match(/data-p07-trace="/g) ?? []).length).toBe(3)
    expect(h).toContain('ROUND 1/3 DONE')
    expect(h).toContain('data-p07-scorecard')
    expect(h).toContain('506/900')
    expect(h.indexOf('data-p07-book')).toBeLessThan(h.indexOf('data-p07-scorecard'))
  })
  it('TR: the book view and the section', () => {
    setLang('tr')
    const h = renderToStaticMarkup(createElement(RoundBookView, { d: book(turn, 'tr'), score: '281/300' }))
    expect(h).toContain('Tur 1 · dolum')
    expect(h).toContain('95 PUAN')
    expect(h).toContain('TUR 1/3 TAMAM')
    expect(h).toContain('Tahmin ve emir defteri')
    const s = renderToStaticMarkup(createElement(P07Scorecard, { lesson, campaign: campaign(), scorecard: FIX.karne }))
    expect(s).toContain('TOPLAM PUAN')
  })
})
