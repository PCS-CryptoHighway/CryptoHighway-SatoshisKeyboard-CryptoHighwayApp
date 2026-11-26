// W-6 · P07 `likidite` (web twin of iOS SKKalipLikidite · SKP07Parcalari, I-P07a; pilot P07-A017 frame 2).
//   L1 the pure layer (patterns/liquidity/sunum.ts) answers iOS's probe `sk_p07_tanima_probe.swift` D1–D10 · D13–D15 case
//      by case. The probe writes its expectations as Swift assertions, not a table: they are transcribed here, and the
//      probe's D1–D15 block and iOS's P07-SAF block are pinned by sha at the iOS ref — iOS changes a case or the rule →
//      red, and this file is re-transcribed by hand. The ladder M and the step table B are READ from the probe.
//   L2 the iOS fixture (`sk_p07_tanima_fikstur.json`, Server S-P07 shape) through the web readers = the probe's D11 · D12.
//   L3 the words: every `sk.train.p07.*` the view says is the iOS EN + TR byte (web train.json, %@ → {{p1}}).
//   L4 doctrine: order only from `sira` (Round.symbol never read) · the open body `{}` · the lock body `{tahminler}` · the
//      requests only through api/train.ts · no chart library and no literal colour in the P07 files · no sum on the book.
//   L5 drawn states (server-rendered markup): head PLAY / NEXT / VOID · the recognition round with the fixture's order ·
//      a missing book → OFFLINE in the ladder + the reason line, LOCK closed · the server's guesses after the lock.
// iOS is read with `git show` (SK_IOS_DIR, SK_IOS_P07_REF, default the transcribed iOS commit 01775320); no checkout → red
// (not a pass). X329: the default was the moving origin/sk; iOS X302 727bfc7a (P07 round opens CONNECTING until the first
// book: SKP07Saf.Bekleme.baglaniyor, bekleme(baglaniyor:)) and X252 30561428 (P07 badge: frozen book → LAST TRADE, in
// SKKalipLikidite) landed on iOS only, so the P07-SAF pin went red on the web base 6148e2ec. The web is that ref's twin;
// the X302 + X252 web twin is open parity work (queue X252 «web + RN paritesi açık»). Re-transcribe → move this pin.
// X334 twin landed: the web mirrors iOS 727bfc7a (X302 + X252 + X275); the pin moved there.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type LessonDetail } from '../src/api/train'
import { readPreview } from '../src/api/train/likidite'
import type { Player } from '../src/store/sunucu/train'
import { Liquidity, RoundView } from '../src/screens/train/patterns/Liquidity'
import { FILL_POLL_LIMIT, axisLabel, axisLabelPick, bookLive, counterPhase, guessDigits, lockBody, localTargetMs, nearestStep, place, readVisible, setupOf, step, stepX, waitReason, type Step } from '../src/screens/train/patterns/liquidity/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
// X334: iOS 727bfc7a carries X302 (CONNECTING before the first book) + X252 (badge) + X275 — the web twin landed here.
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

const PROBE = git('tools/numbers/sk_p07_tanima_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP07Parcalari.swift')
const FIX = JSON.parse(git('tools/numbers/sk_p07_tanima_fikstur.json')) as Record<string, unknown>
const literal = (name: string): unknown => {
  const i = PROBE.indexOf(`let ${name}: `)
  if (i < 0) throw new Error(`probe: no ${name}`)
  const s = PROBE.indexOf('= [', i) + 2
  let d = 0
  let e = s
  for (; e < PROBE.length; e++) {
    if (PROBE[e] === '[') d++
    else if (PROBE[e] === ']' && --d === 0) break
  }
  return JSON.parse(PROBE.slice(s, e + 1).replace(/\(/g, '[').replace(/\)/g, ']'))
}
const M = literal('M') as number[]
const B: Step[] = (literal('B') as [number, number][]).map(([yuzde, x]) => ({ yuzde, x }))

describe(`L1 the pure layer = iOS probe D1–D10 · D13–D15 (iOS ${REF})`, () => {
  it('L1a the transcribed blocks are the ones at the ref (iOS changed a case or the rule → re-transcribe)', () => {
    const i = PROBE.indexOf('// D1–D5')
    const j = PROBE.indexOf('// D11 · görünür')
    expect(i >= 0 && j > i).toBe(true)
    expect(sha12(PROBE.slice(i, j))).toBe('2b889efae1cd')
    const saf = /\/\/ P07-SAF:BAS\n([\s\S]*?)\/\/ P07-SAF:SON/.exec(PARTS)
    expect(saf).not.toBeNull()
    expect(sha12(saf![1]!)).toBe('3aea65fd363f')
    expect(M).toEqual([0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10])
    expect(B.map((b) => b.yuzde)).toEqual(M)
  })
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9
  it('D1–D2 place: origin bottom-left, 4 px headroom, out of range sticks, NaN/∞ to the origin, no negative headroom', () => {
    const p = (x: number, y: number, w = 100, h = 74) => place(x, y, w, h)
    expect(near(p(0, 0).x, 0) && near(p(0, 0).y, 74)).toBe(true)
    expect(near(p(1, 1).x, 100) && near(p(1, 1).y, 4)).toBe(true)
    expect(near(p(0.5, 0.5).x, 50) && near(p(0.5, 0.5).y, 39)).toBe(true)
    expect(near(p(1.7, -0.3).x, 100) && near(p(1.7, -0.3).y, 74)).toBe(true)
    expect(near(p(NaN, Infinity).x, 0) && near(p(NaN, Infinity).y, 74)).toBe(true)
    expect(near(place(0, 1, 10, 2).y, 2)).toBe(true)
  })
  it('D3 step x · D5 nearest step', () => {
    expect(stepX(0.1, B)).toBe(0.5)
    expect(stepX(10, B)).toBe(1)
    expect(stepX(0.3, B)).toBeNull()
    const cases: [number, Step[], number | null][] = [[0.5, B, 0.1], [0.53, B, 0.1], [0.55, B, 0.2], [0.13, B, 0.005], [1.4, B, 10], [-0.2, B, 0.001], [0.5, [{ yuzde: 1, x: 0.4 }, { yuzde: 2, x: 0.6 }], 1], [0.5, [], null], [NaN, B, null]]
    expect(cases.map(([r, s]) => nearestStep(r, s))).toEqual(cases.map((c) => c[2]))
  })
  it('D6 ▲▼ step: middle first, stops at the ends, off-ladder → middle, short ladder, dir 0 → null', () => {
    const cases: [number | null, number, number[], number | null][] = [[null, 1, M, 0.1], [null, -1, M, 0.1], [0.1, 1, M, 0.2], [0.1, -1, M, 0.05], [10, 1, M, 10], [0.001, -1, M, 0.001], [0.3, 1, M, 0.1], [null, 1, [1, 2, 3, 4], 3], [0.1, 0, M, null]]
    expect(cases.map(([g, d, l]) => step(g, d, l))).toEqual(cases.map((c) => c[3]))
  })
  it('D7 guess digits', () => {
    expect([0.005, 0.01, 0.05, 0.1, 0.5, 1, 10].map(guessDigits)).toEqual([3, 2, 2, 1, 1, 0, 0])
  })
  const S = ['QUICKUSDT', 'BTCUSDT', 'ATOMUSDT']
  const full = { QUICKUSDT: 0.5, BTCUSDT: 0.001, ATOMUSDT: 0.05 }
  const all = new Set(S)
  it('D8 the LOCK gate: OFFLINE before a missing guess; an off-ladder guess is missing', () => {
    expect(waitReason(S, full, all, M)).toBeNull()
    expect(waitReason(S, full, new Set(['QUICKUSDT', 'ATOMUSDT']), M)).toBe('offline')
    expect(waitReason(S, {}, new Set(), M)).toBe('offline')
    expect(waitReason(S, { QUICKUSDT: 0.5, BTCUSDT: 0.001 }, all, M)).toBe('missingGuess')
    expect(waitReason(S, { QUICKUSDT: 0.5, BTCUSDT: 0.001, ATOMUSDT: 0.03 }, all, M)).toBe('missingGuess')
    expect(waitReason([], {}, new Set(), M)).toBe('offline')
  })
  it('D9 the lock body: only the order, only steps', () => {
    const g = lockBody(S, { ...full, ETHUSDT: 0.1 }, M)
    expect(g).toEqual(full)
    expect(lockBody(S, { QUICKUSDT: 0.5 }, M)).toBeNull()
    expect(lockBody(S, { ...full, BTCUSDT: 0.003 }, M)).toBeNull()
    expect(lockBody([], {}, M)).toBeNull()
  })
  it('D10 counter phase · poll limit 15 · D13 local target · D14 live book · D15 axis label pick', () => {
    const c = (n: number) => ({ kind: 'counting', n })
    const r = { kind: 'reading' }
    expect([3_000, 2_001, 2_000, 1, 0, -4_000, NaN].map(counterPhase)).toEqual([c(3), c(3), c(2), c(1), r, r, r])
    expect(FILL_POLL_LIMIT).toBe(15)
    expect(localTargetMs(1_000_000, 3)).toBe(1_003_000)
    expect(counterPhase(localTargetMs(5, 0) - 5)).toEqual(r)
    expect(bookLive(new Set(['A', 'B', 'C']), ['A', 'B', 'C'])).toBe(true)
    expect(bookLive(new Set(['A', 'C']), ['A', 'B', 'C'])).toBe(false)
    expect(bookLive(new Set(), [])).toBe(false)
    expect(axisLabelPick(3, 110, 160)).toEqual([0, 2])
    expect(axisLabelPick(3, 300, 160)).toEqual([0, 1, 2])
    expect(axisLabelPick(3, 160, 160)).toEqual([0, 1, 2])
    expect(axisLabelPick(2, 50, 160)).toEqual([0, 1])
    expect(axisLabelPick(0, 50, 160)).toEqual([])
  })
  it('d2 B2 axis label (iOS SKP07Sunum.eksenEtiketi, rule in iOS source): EN .01 · .1 · 1% · TR %0,01 · %0,1 · %1', () => {
    expect([0.01, 0.1, 1].map((y, i) => axisLabel(y, i === 2, 'en'))).toEqual(['.01', '.1', '1%'])
    expect([0.01, 0.1, 1].map((y, i) => axisLabel(y, i === 2, 'tr'))).toEqual(['%0,01', '%0,1', '%1'])
    const src = PARTS.replace(/\s+/g, '')
    expect(src).toContain('lettam=SKSayi.bps(yuzde*100,dil:dil)')
    expect(src).toContain('letkisa=tam.hasPrefix("0.")?String(tam.dropFirst()):tam')
    expect(src).toContain('returnson?kisa:String(kisa.dropLast())')
  })
})

describe('L2 the iOS fixture through the web readers (probe D11 · D12)', () => {
  const v = (k: string) => readVisible(FIX[k])
  it('D11 visible state: order AS IS · stage · null keys · refusals', () => {
    const t = v('tahmin')
    expect(t?.sira).toEqual(['QUICKUSDT', 'BTCUSDT', 'ATOMUSDT'])
    expect(t?.asama).toBe('tahmin')
    expect(t?.tahminler ?? null).toBeNull()
    expect(t?.merdiven).toEqual(M)
    const d = v('dolum')
    expect(d?.asama).toBe('dolum-bekliyor')
    expect(d?.sira).toEqual(['ATOMUSDT', 'QUICKUSDT', 'BTCUSDT'])
    expect(d?.tahminler).toEqual({ ATOMUSDT: 0.05, QUICKUSDT: 0.5, BTCUSDT: 0.001 })
    expect([d?.kilitMs, d?.dolumEnErkenMs]).toEqual([1_761_800_000_000, 1_761_800_003_000])
    expect(['bozuk_cift', 'bozuk_asama', 'bozuk_merdiven', 'bozuk_tahmin'].map(v)).toEqual([null, null, null, null])
    expect(readVisible(null)).toBeNull()
    const n = v('tahmin_null')
    expect([n?.asama, n?.sira, n?.tahminler, n?.kilitMs, n?.dolumEnErkenMs]).toEqual(['tahmin', ['BTCUSDT', 'QUICKUSDT', 'ATOMUSDT'], null, null, null])
  })
  it('D12 preview: scale · steps = ladder · display order · a pair without a book · no volume · line in [0, 1]', () => {
    const o = readPreview(FIX.onizleme)!
    expect(o).not.toBeNull()
    expect([o.olcek.tutarY, o.olcek.basamaklar.length, o.olcek.etiketler.map((e) => e.yuzde)]).toEqual([0.5, 13, [0.01, 0.1, 1]])
    expect(o.olcek.basamaklar.map((b) => b.yuzde)).toEqual(M)
    expect(o.pariteler.map((p) => p.sembol)).toEqual(['BTCUSDT', 'QUICKUSDT', 'ATOMUSDT'])
    expect([o.pariteler[1]!.defter, o.pariteler[1]!.defterYok]).toEqual([null, 'OFFLINE'])
    expect(o.pariteler[2]!.hacim == null && o.pariteler[2]!.defter != null).toBe(true)
    const line = o.pariteler[0]!.defter!.cizgi
    expect(line.length === 6 && line.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)).toBe(true)
    expect(o.pariteler[0]!.hacim!.hacimUsd).toBe(1_843_000_000)
    expect(readPreview(FIX.onizleme_bozuk)).toBeNull()
    const withBook = new Set(o.pariteler.filter((p) => p.defter != null).map((p) => p.sembol))
    expect(waitReason(o.pariteler.map((p) => p.sembol), full(), withBook, M)).toBe('offline')
  })
  const full = () => ({ QUICKUSDT: 0.5, BTCUSDT: 0.001, ATOMUSDT: 0.05 })
})

describe('L3 the words = iOS EN + TR bytes', () => {
  const USED = ['baslik', 'alt', 'merdivenNotu', 'ipucu', 'hacim', 'tahmin', 'gercek', 'daha', 'dahaAz', 'kilitle', 'satiliyor', 'cevrimdisi', 'cevrimdisiKisa', 'sayac', 'sayacNotu', 'okunuyor', 'oyna', 'sonraki', 'void']
  for (const l of ['en', 'tr'] as const) {
    it(`L3 ${l}: ${USED.length} sk.train.p07.* lines`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const ios = (k: string) => new RegExp(`^"sk\\.train\\.p07\\.${k}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm').exec(strings)?.[1]?.replace(/%@/g, '{{p1}}') ?? null
      expect(USED.filter((k) => web[`p07.${k}`] !== ios(k)).map((k) => [k, web[`p07.${k}`], ios(k)])).toEqual([])
    })
  }
  it('L3 every p07 key the P07 files say is in USED (no unlisted word)', () => {
    const src = read('src/screens/train/patterns/Liquidity.tsx') + read('src/screens/train/patterns/DepthLadder.tsx')
    const said = [...new Set([...src.matchAll(/t\('p07\.([A-Za-z]+)'/g)].map((m) => m[1]!))].sort()
    expect(said).toEqual([...USED].sort())
  })
})

describe('L3b the plural LOCK line = the iOS stringsdict bytes (EN Onay 199; trainScreen mirror, tr-onay «OK ios2»)', () => {
  // iOS `sk.train.p07.tahminGir` in Localizable.stringsdict: the forms one / other, `%1$@` → `{{count}}`, nothing else.
  const forms = (l: 'en' | 'tr') => {
    const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
    const i = dict.indexOf('<key>sk.train.p07.tahminGir</key>')
    expect(i, `${l} stringsdict sk.train.p07.tahminGir`).toBeGreaterThanOrEqual(0)
    const body = dict.slice(i, dict.indexOf('</dict>\n\t</dict>', i))
    const form = (c: string) => new RegExp(`<key>${c}</key>\\s*<string>([^<]*)</string>`).exec(body)?.[1]?.replace(/%(?:\d+\$)?@/g, '{{count}}') ?? null
    return { one: form('one'), other: form('other') }
  }
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: p07.tahminGir_one / _other = iOS forms byte for byte`, () => {
      const web = JSON.parse(read(`src/i18n/${l}/trainScreen.json`)) as Record<string, string>
      const f = forms(l)
      expect(f.one && f.other).toBeTruthy()
      expect({ one: web['p07.tahminGir_one'], other: web['p07.tahminGir_other'] }).toEqual(f)
    })
  }
  it('drawn: books for all three, guesses missing → SET 3 GUESSES (closed) · TR 3 TAHMİN GİR; three guesses → LOCK & SELL (open)', () => {
    const real = JSON.parse(read('karne/web/w-6/onizleme.json')) as { snapshots: { order: string[]; preview: unknown }[] }
    const s0 = real.snapshots[0]!
    const preview = readPreview(s0.preview)!
    const g = readVisible({ asama: 'tahmin', sira: s0.order, merdiven: M })!
    const k = setupOf({ TUTAR: { value: 10_000 }, YENILEME_TUR_MS: { value: 3_000 }, KILIT_SN: { value: 3 } })!
    const draw = (guesses: Record<string, number>, l: 'en' | 'tr') => {
      setLang(l)
      const wait = waitReason(g.sira, guesses, new Set(s0.order), g.merdiven)
      return renderToStaticMarkup(createElement(RoundView, { k, g, preview, guesses, pickOn: true, onPick: () => {}, failure: null, lockShown: true, lockOn: wait == null, busy: false, onLock: () => {}, targetMs: null }))
    }
    expect(draw({}, 'en')).toMatch(/<button[^>]*disabled=""[^>]*data-p07-primary="lock"[^>]*>SET 3 GUESSES</)
    expect(draw({ BTCUSDT: 0.1 }, 'tr')).toMatch(/data-p07-primary="lock"[^>]*>3 TAHMİN GİR</)
    const full = draw({ BTCUSDT: 0.1, QUICKUSDT: 0.5, ATOMUSDT: 0.05 }, 'en')
    expect(full).toMatch(/<button(?![^>]*disabled="")[^>]*data-p07-primary="lock"[^>]*>LOCK &amp; SELL</)
    expect(full).not.toContain('data-p07-reason')
  })
})

describe('L4 doctrine', () => {
  const view = read('src/screens/train/patterns/Liquidity.tsx').replace(/\/\/[^\n]*/g, '')
  const files = ['Liquidity.tsx', 'DepthLadder.tsx', 'liquidity/sunum.ts'].map((f) => read(`src/screens/train/patterns/${f}`).replace(/\/\/[^\n]*/g, ''))
  it('order only from sira; Round.symbol never read', () => {
    expect(view).toMatch(/g\.sira\.map\(/)
    expect(view).not.toMatch(/round\.symbol|\.symbol\b(?!\s*=)/)
  })
  it('open `{}` · lock `{tahminler: body}` from lockBody', () => {
    expect(view).toContain("player.openRound('likidite', {})")
    expect(view).toMatch(/const body = lockBody\(g\.sira, guesses, g\.merdiven\)/)
    expect(view).toContain('player.decide(round.id, { tahminler: body })')
  })
  it('requests only through api/train.ts; no chart library; no literal colour; no sum on the book', () => {
    for (const f of files) {
      expect(f).not.toMatch(/\bfetch\(|\/sk\/train/)
      expect(f).not.toMatch(/lightweight-charts|TrainChart/)
      expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
      expect(f).not.toMatch(/\.reduce\(|kumulatifUsd|yMaxUsd|xMinYuzde|xMaxYuzde/)
    }
  })
})

describe('L5 drawn states', () => {
  const lesson = (constants: Record<string, number>): LessonDetail =>
    ({ id: 'P07', title: 'P07', promise: '', pattern: 'likidite', kind: 'ALGI', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants: Object.fromEntries(Object.entries(constants).map(([k, v]) => [k, { value: v, trace: 'test' }])), resultSentences: {} }) as LessonDetail
  const L = lesson({ TUTAR: 10_000, YENILEME_TUR_MS: 3_000, KILIT_SN: 3 })
  const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => null, decide: async () => null, refresh: async () => true }
  const round = (state: string, visible: unknown) => ({ id: 'r1', sira: 1, kalip: 'likidite', durum: state, sembol: 'BTCUSDT,ETHUSDT,ATOMUSDT', aralik: '1m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: '2026-11-13T00:00:00.000Z', kapandi: null, dolumlar: [], gorunurDurum: visible })
  const campaign = (turlar: unknown[]) => parseCampaign({ id: 'c1', dersId: 'P07', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, acildi: '2026-11-13T00:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null })!
  const html = (turlar: unknown[], l: 'en' | 'tr' = 'en', les = L) => {
    setLang(l)
    return renderToStaticMarkup(createElement(Liquidity, { lesson: les, campaign: campaign(turlar), player }))
  }
  it('a constant missing → the skeleton', () => {
    expect(setupOf(lesson({ TUTAR: 10_000, YENILEME_TUR_MS: 3_000 }).constants)).toBeNull()
    expect(html([], 'en', lesson({ TUTAR: 10_000 }))).toContain('data-train-pattern-skeleton')
  })
  it('head: PLAY ROUND · after a round NEXT ROUND · VOID line (EN + TR)', () => {
    expect(campaign([round('BEKLIYOR', FIX.tahmin)]).rounds.length).toBe(1)
    const h = html([])
    expect(h).toContain('Sell 10,000 in each')
    expect(h).toContain('PLAY ROUND')
    expect(html([round('KAPANDI', null)])).toContain('NEXT ROUND')
    const v = html([round('VOID', null)], 'tr')
    expect(v).toContain('Dolumda ÇEVRİMDIŞI · tur puanlanmadı')
    expect(v).toContain('SONRAKİ TUR')
  })
  // X334 (iOS X302 727bfc7a): before the first preview answer the reason line says CONNECTING, not OFFLINE.
  it('recognition: three columns in the server order; no preview yet → no ladders, LOCK waits, the reason line says CONNECTING', () => {
    const h = html([round('BEKLIYOR', FIX.tahmin)])
    expect([...h.matchAll(/data-p07-column="([A-Z]+)"/g)].map((m) => m[1])).toEqual(['QUICKUSDT', 'BTCUSDT', 'ATOMUSDT'])
    expect((h.match(/data-p07-ladder="connecting"/g) ?? []).length).toBe(3)
    expect(h).toMatch(/<button[^>]*disabled=""[^>]*data-p07-primary="lock"[^>]*>LOCK &amp; SELL/)
    expect(h).toContain('data-p07-reason="connecting">CONNECTING<')
    expect(h).not.toContain('OFFLINE: no live book, LOCK &amp; SELL waits.')
    expect(h).toContain('data-p07-book="missing"')
    expect(h).toContain('Stair: bids below mid · dashed: 10,000')
  })
  it('after the lock: the SERVER guesses, SELLING…, the counter to the server fill moment (TR)', () => {
    const h = html([round('ACIK', FIX.dolum)], 'tr')
    expect([...h.matchAll(/data-p07-guess-text="?[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['-%0,05', '-%0,5', '-%0,001'])
    expect(h).toContain('SATILIYOR…')
    expect(h).toContain('data-p07-counter="reading"')
    expect(h).toContain('EMİR DEFTERİ OKUNUYOR…')
  })
})
