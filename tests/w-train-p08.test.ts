// W-7 · P08 `tasfiye` (web twin of iOS SKKalipTasfiye · SKP08Parcalari, I-P08a; pilot P08-T004 frames 1-3).
//   T1 the pure layer (patterns/liquidation/sunum.ts + the shared slider widget) answers iOS's probe
//      `sk_p08_pozisyon_probe.swift` D1-D13 case by case, on iOS's OWN fixture `sk_p08_pozisyon_fikstur.json` read
//      through the web readers. The probe writes Swift assertions, not a table: they are transcribed here, and the probe's
//      D1-D13 block, iOS's P08-SAF block, the P08-IKINCI-KATMAN block, the P08 model block and SKTasfiyeKurulumu are
//      pinned by sha at the iOS ref - iOS changes a case or a rule -> red, and this file is re-transcribed by hand.
//   T2 the Server (SK_SERVER_DIR): lesson P08 is `tasfiye`, its constants carry every key the setup reads (the defaults in
//      range), the open body keys = `P08IstemciAcisSemasi`, the decision bodies = `P08IstemciKararSemasi`, the 409 reasons
//      the view names are the Server's `PIYASA_KAPALI_NEDENLERI`.
//   T3 the words: every `sk.train.p08.*` / `sk.train.tasfiye.*` the view says is the iOS EN + TR byte (%@ -> {{p1}}).
//   T4 doctrine: no fetch, no literal colour, no chart library but TrainChart with the perp mark source, no money math.
//   T5 drawn states (server-rendered markup) EN + TR from the iOS fixture: the box, the position live / OFFLINE /
//      liquidating / funding pending, the gate's reason lines, the second-layer rows.
// iOS is read with `git show` (SK_IOS_DIR, SK_IOS_P08_REF, default the transcribed iOS commit dc887141). X329: the default
// was the moving origin/sk; iOS X252 c1b3ef3f + 30561428 (KARAR 97 Ek 1: SKP08Saf.canli returns a feed state — open
// position live / offline, a failed GET /sefer offline; no position: matched preview → LAST TRADE, none / unreadable /
// not requestable → offline, on its way → connecting; probe D12) landed on iOS only, so the probe D1-D13 and P08-SAF pins
// went red on the web base 6148e2ec. The web is that ref's twin; the X252 web twin is open parity work (queue X252 «web +
// RN paritesi açık»). Re-transcribe → move this pin.
// X334 twin landed: the web mirrors iOS 727bfc7a (X252 c1b3ef3f + 30561428, SKP08Saf.canli → liquidation/sunum.p08Badge); the pin moved there.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Round } from '../src/api/train'
import { horizontalFirst, sliderRatio, sliderValue, stepBy } from '../src/screens/train/widgets/Slider'
import { LiquidationView } from '../src/screens/train/patterns/Liquidation'
import {
  HOUR_SETTLE_SEC,
  POSITION_REFRESH_SEC,
  SLIDER_PREVIEW_SEC,
  appWords,
  closeBody,
  gaugeShare,
  leverageBody,
  leverageNote,
  leverageSends,
  liveBadge,
  lineText,
  liveOf,
  margins,
  matches,
  midState,
  notchShare,
  offlineReasonOf,
  openBody,
  openWait,
  readPreview,
  readVisible,
  secondLayerOpen,
  secondLayerPosition,
  setupOf,
  type LeveragePreview,
  type OpenPreview,
  type Setup,
  type Visible,
} from '../src/screens/train/patterns/liquidation/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// X334: iOS 727bfc7a carries X252 c1b3ef3f + 30561428 (the badge tells the state of the number on screen) — web twin landed.
const REF = process.env.SK_IOS_P08_REF ?? '727bfc7a'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const server = (p: string) => readFileSync(join(SERVER, p), 'utf8')
afterAll(() => setLang('en'))

const PROBE = git('tools/numbers/sk_p08_pozisyon_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP08Parcalari.swift')
const MODELS = git('CryptoHighway/SK/Train/SKTrainModelleri.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipTasfiye.swift')
const FIX = JSON.parse(git('tools/numbers/sk_p08_pozisyon_fikstur.json')) as { gorunur: Record<string, unknown>; bozuk: Record<string, unknown>; onizleme: Record<string, unknown> }
const near = (a: number | null | undefined, b: number, e = 1e-9) => a != null && Math.abs(a - b) <= e

const vis = (k: string) => readVisible(FIX.gorunur[k])
const pre = (k: string) => readPreview(FIX.onizleme[k])
const open = (k: string) => {
  const p = pre(k)
  if (!p || p.dal !== 'acilis') throw new Error(`fixture ${k}: no open branch`)
  return p as OpenPreview
}
const lev = (k: string) => {
  const p = pre(k)
  if (!p || p.dal !== 'kaldirac') throw new Error(`fixture ${k}: no leverage branch`)
  return p as LeveragePreview
}

describe(`T1 the pure layer = iOS probe D1-D13 on the iOS fixture (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref (iOS changed a case or a rule -> re-transcribe)', () => {
    const i = PROBE.indexOf('// D1 · görünür')
    const j = PROBE.indexOf('static func son()')
    expect(i >= 0 && j > i).toBe(true)
    expect(sha12(PROBE.slice(i, j))).toBe('e328222c170c')
    expect(sha12(/\/\/ P08-SAF:BAS\n([\s\S]*?)\/\/ P08-SAF:SON/.exec(PARTS)![1]!)).toBe('d80175e741de')
    expect(sha12(/\/\/ P08-IKINCI-KATMAN:BAS[^\n]*\n([\s\S]*?)\/\/ P08-IKINCI-KATMAN:SON/.exec(PARTS)![1]!)).toBe('29e75823b8ad')
    const a = MODELS.indexOf('// MARK: - tasfiye (P08)')
    expect(sha12(MODELS.slice(a, MODELS.indexOf('// MARK: - ', a + 10)))).toBe('5ac81b0eff0f')
    expect(sha12(KALIP.slice(KALIP.indexOf('struct SKTasfiyeKurulumu')))).toBe('9e3e41a01db2')
  })
  it('D1 visible state, live (S-P08 schema)', () => {
    const c = vis('canli')!
    expect(c).not.toBeNull()
    expect([c.yon, c.kaldirac, c.teminatP1x, c.buyuklukP1x]).toEqual(['long', 50, 10_000, 500_000])
    expect(near(c.tasfiyeFiyati, (64000 * (1 - 1 / 50)) / (1 - 0.004), 1e-6)).toBe(true)
    expect([liveOf(c), c.markFiyat, c.sonIslem]).toEqual([true, 64640, 64641.5])
    expect([c.kzNetP1x, c.ucretP1x]).toEqual([3995, 1005])
    expect([c.bant, c.uyari, c.tasfiyeBekliyor]).toEqual(['veri', false, false])
    expect([c.atr.deger, c.atr.kesik, c.esikAtr.uyari, c.esikAtr.veri, c.olcekAtr]).toEqual([320.5, false, 1, 3, 6])
    expect([c.funding.netP1x, c.funding.satirlar.length, c.funding.sonrakiMs]).toEqual([0, 0, 1_762_070_400_000])
  })
  it('D2 no live -> the skeleton stays, the live fields null', () => {
    const o = vis('cevrimdisi')!
    expect([o.kaldirac, o.giris]).toEqual([50, 64000])
    expect([liveOf(o), o.markFiyat, o.mesafe, o.bant, o.kzNetP1x, o.tasfiyeBekliyor]).toEqual([false, null, null, null, null, null])
  })
  it('D3 short liquidating · funding rows · cut ATR · band without ATR · half live is OFFLINE · null input', () => {
    const t = vis('tasfiye')!
    expect([t.yon, t.tasfiyeBekliyor, t.bant, t.uyari, t.kzNetP1x]).toEqual(['short', true, 'zarar', true, -10_500])
    const fu = vis('funding')!
    expect([fu.funding.satirlar.length, fu.funding.netP1x, fu.funding.satirlar[0]!.tutarP1x, fu.funding.satirlar.at(-1)!.kaynak, fu.atr.kesik]).toEqual([2, -125, -50, 'funding:1762070400000', true])
    const az = vis('atrsiz')!
    expect([az.bant, liveOf(az), az.mesafe?.atr]).toEqual([null, true, null])
    const yc = vis('yarimCanli')!
    expect([yc.markFiyat != null, liveOf(yc)]).toEqual([true, false])
    expect(readVisible(null)).toBeNull()
  })
  it('D4 broken -> null (nothing invented)', () => {
    const names = ['yonYok', 'kaldiracKesirli', 'olcekSifir', 'esikYok', 'fundingSatirBozuk', 'fundingAniYok', 'atrYok']
    expect(Object.keys(FIX.bozuk).sort()).toEqual([...names].sort())
    expect(names.filter((n) => readVisible(FIX.bozuk[n]) != null)).toEqual([])
  })
  it('D5 preview branches', () => {
    const a = open('acilis')
    expect([a.secim, a.buyuklukP1x, a.acilisUcretiP1x, a.bakiyeP1x]).toEqual([{ yon: 'long', kaldirac: 25, teminat: 100 }, 250_000, 250, 100_000])
    expect([a.secenekler.kaldiracMin, a.secenekler.kaldiracMax, a.secenekler.teminatlar, a.varsayilan]).toEqual([1, 50, [50, 100, 250], a.secim])
    expect([a.canli?.sonIslem, a.canli?.mark, a.mesafe?.atr, a.bakiyeYeter, a.red, a.atr]).toEqual([64210.5, 64205.2, 2.31, true, false, 1000])
    const ao = open('acilisOff')
    expect([ao.canli, ao.tasfiyeFiyati, ao.mesafe, ao.adet, ao.bakiyeYeter]).toEqual([null, null, null, null, null])
    expect(open('acilisBir').tasfiyeFiyati).toBe(0)
    const ks = lev('kisildi')
    expect([ks.istenen, ks.kaldirac, ks.kisildi, ks.red, ks.ekTeminatP1x, ks.mevcut.kaldirac, ks.teminatP1x]).toEqual([1, 4, true, false, 52_500, 25, 62_500])
    const kr = lev('red')
    expect([kr.red, kr.istenen, kr.mesafe, kr.ekTeminatP1x]).toEqual([true, 50, null, -5_000])
    const km = lev('markYok')
    expect([km.red, km.canli]).toEqual([null, null])
    expect(['yanlisKalip', 'bilinmezDal', 'acilisEksik', 'teminatBozuk', 'kaldiracEksik'].filter((n) => pre(n) != null)).toEqual([])
  })
  it('D6 the OPEN gate (KARAR 97 order) + the pick match', () => {
    const [a, ao, ay, a1, ar] = ['acilis', 'acilisOff', 'acilisYetmez', 'acilisBir', 'acilisRed'].map(open) as [OpenPreview, OpenPreview, OpenPreview, OpenPreview, OpenPreview]
    expect(openWait(null, false)).toBe('noPreview')
    expect([openWait(ao, false), openWait(ao, true)]).toEqual(['offline', 'offline'])
    expect([openWait(ar, false), openWait(ar, true)]).toEqual(['refused', 'refused'])
    expect([openWait(a, true), openWait(ay, true), openWait(ay, false)]).toEqual(['hourSettling', 'hourSettling', 'notEnough'])
    expect([openWait(a, false), openWait(a1, false)]).toEqual([null, null])
    // iOS `o.bakiyeYeter != true`: a live preview whose balance answer is missing (null) waits too - no fixture case, the rule's own edge.
    expect(openWait({ ...a, bakiyeYeter: null }, false)).toBe('notEnough')
    expect([matches(a, 'long', 25, 100), matches(a, 'short', 25, 100), matches(a, 'long', 26, 100), matches(a, 'long', 25, 250)]).toEqual([true, false, false, false])
  })
  it('D7 in-between states (§3 lesson 4)', () => {
    const [c, t, fu, o] = ['canli', 'tasfiye', 'funding', 'cevrimdisi'].map(vis) as [Visible, Visible, Visible, Visible]
    expect([midState(t, 0), midState(t, 9e12)]).toEqual(['liquidating', 'liquidating'])
    expect([midState(c, 1_762_070_400_000), midState(c, 1_762_070_399_999)]).toEqual(['fundingPending', null])
    expect([midState(o, 1_762_070_400_001), midState(fu, 1_762_070_400_001), midState(c, NaN)]).toEqual(['fundingPending', null, null])
  })
  it('D8 the gauge (pilot gauge)', () => {
    expect([gaugeShare(null, 6), gaugeShare(40, 6), gaugeShare(0.01, 6), gaugeShare(-1, 6), gaugeShare(3, 0)]).toEqual([0, 1, 0.02, 0.02, 0])
    expect(near(gaugeShare(3, 6), 0.5)).toBe(true)
    expect(near(notchShare(1, 6), 1 / 6) && near(notchShare(3, 6), 0.5)).toBe(true)
    expect([notchShare(6, 6), notchShare(0, 6)]).toEqual([null, null])
  })
  it('D9 the slider (widgets/Slider = SKKaldiracKaydirici) + the margins constant', () => {
    expect([sliderValue(0, 1, 50, 1), sliderValue(1, 1, 50, 1)]).toEqual([1, 50])
    expect([25, 26]).toContain(sliderValue(0.5, 1, 50, 1))
    expect([sliderValue(1.7, 1, 50, 1), sliderValue(-0.3, 1, 50, 1), sliderValue(0.5, 0, 50, 5)]).toEqual([50, 1, 25])
    expect([sliderValue(1, 0, 10, 4), sliderValue(0.9, 0, 10, 4)]).toEqual([8, 8])
    expect([sliderValue(NaN, 1, 50, 1), sliderValue(0.5, 50, 1, 1), sliderValue(0.5, 1, 50, 0)]).toEqual([null, null, null])
    expect(near(sliderRatio(25, 1, 50), 24 / 49) && sliderRatio(5, 5, 5) === 0).toBe(true)
    expect([stepBy(50, 1, 1, 50, 1), stepBy(1, -1, 1, 50, 1), stepBy(25, 1, 1, 50, 1)]).toEqual([50, 1, 26])
    expect([horizontalFirst(12, 3), horizontalFirst(-12, 3)]).toEqual([true, true])
    expect([horizontalFirst(3, 12), horizontalFirst(2, -40), horizontalFirst(8, 8), horizontalFirst(NaN, 0)]).toEqual([false, false, false, false])
    expect(margins('250, 50,100')).toEqual([50, 100, 250])
    expect([margins('50,x,100'), margins(''), margins('50,-1')]).toEqual([null, null, null])
    // iOS `Int("2.5")` / `Int("1e2")` are nil: a non-whole margin refuses the list.
    expect([margins('50,2.5'), margins('1e2,50')]).toEqual([null, null])
  })
  it('D10 the leverage note + the decision gate', () => {
    const [ks, kr, km, rk] = [lev('kisildi'), lev('red'), lev('markYok'), lev('redKisildi')]
    expect(leverageNote(rk, 1)).toEqual({ kind: 'refused' })
    expect([leverageNote(ks, 1), leverageNote(kr, 50), leverageNote(km, 1)]).toEqual([{ kind: 'cut', lev: 4 }, { kind: 'refused' }, { kind: 'cut', lev: 4 }])
    expect([leverageNote(ks, 2), leverageNote(null, 1), leverageNote(ks, null)]).toEqual([null, null, null])
    expect([leverageSends(kr, 50, 25), leverageSends(null, 25, 25)]).toEqual([false, false])
    expect([leverageSends(ks, 1, 25), leverageSends(km, 1, 25), leverageSends(null, 40, 25), leverageSends(kr, 40, 25)]).toEqual([true, true, true, true])
  })
  it('D11 bodies = the Server strict schemas', () => {
    expect(openBody('short', 50, 250)).toEqual({ yon: 'short', kaldirac: 50, teminat: 250 })
    expect(leverageBody(40)).toEqual({ islem: 'kaldirac', kaldirac: 40 })
    expect(closeBody()).toEqual({ islem: 'kapat' })
  })
  it('D12 the live badge', () => {
    expect([liveBadge(vis('canli')), liveBadge(vis('cevrimdisi')), liveBadge(null)]).toEqual([true, false, null])
  })
  it('D13 rhythms', () => {
    expect(SLIDER_PREVIEW_SEC >= 0.25).toBe(true)
    expect([POSITION_REFRESH_SEC, HOUR_SETTLE_SEC]).toEqual([1, 5])
  })
})

// The lesson constants as the Server ships them (src/content/sk/train/dersler/p08.json).
const P08 = JSON.parse(server('src/content/sk/train/dersler/p08.json')) as Record<string, unknown>
const constants = (): Record<string, { value: unknown }> => {
  const s = (P08.sabitler ?? {}) as Record<string, { deger: unknown }>
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { value: v.deger }]))
}

describe('T2 the Server', () => {
  it('lesson P08 is `tasfiye` and its constants make a setup (defaults in range)', () => {
    expect(P08.kalip).toBe('tasfiye')
    const k = setupOf(constants())
    expect(k).not.toBeNull()
    expect([k!.symbol, k!.base, k!.margins.includes(k!.marginDefault), k!.levMin <= k!.levDefault && k!.levDefault <= k!.levMax]).toEqual(['BTCUSDT', 'BTC', true, true])
    expect(k!.mmr).not.toBeNull()
    const c = constants()
    delete c.KALDIRAC_ADIM
    expect(setupOf(c)).toBeNull()
  })
  it('bodies = P08IstemciAcisSemasi / P08IstemciKararSemasi keys; 409 reasons are the Server names', () => {
    const t = server('src/features/sk-train/kalip/tasfiye.ts')
    const acis = /export const P08IstemciAcisSemasi = z([\s\S]*?)\n\n/.exec(t)![1]!
    for (const key of Object.keys(openBody('long', 1, 50))) expect(acis).toContain(`${key}:`)
    const karar = /export const P08IstemciKararSemasi = z\.discriminatedUnion\('islem', \[([\s\S]*?)\]\)/.exec(t)![1]!
    expect(karar).toContain("islem: z.literal('kapat')")
    expect(karar).toContain("islem: z.literal('kaldirac')")
    const nedenler = server('src/features/sk-train/train.schema.ts')
    expect(nedenler).toMatch(/PIYASA_KAPALI_NEDENLERI = \[[^\]]*'SAAT_OTURUYOR'[^\]]*'?\]/)
    expect(nedenler).toMatch(/PIYASA_KAPALI_NEDENLERI = \[[^\]]*'FUNDING_BEKLIYOR'/)
    expect([offlineReasonOf('SAAT_OTURUYOR'), offlineReasonOf('FUNDING_BEKLIYOR'), offlineReasonOf('CANLI_BAYAT'), offlineReasonOf(null)]).toEqual(['hourSettling', 'fundingPending', 'noFeed', 'noFeed'])
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/Liquidation.tsx') + read('src/screens/train/patterns/liquidation/sunum.ts')
    return [...new Set([...src.matchAll(/t\('((?:p08|tasfiye)\.[A-Za-z.]+)'/g)].map((m) => m[1]!))].sort()
  }
  for (const l of ['en', 'tr'] as const) {
    it(`T3 ${l}: every p08 / tasfiye key the view says`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const ios = (k: string) =>
        new RegExp(`^"sk\\.train\\.${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
          .exec(strings)?.[1]
          ?.replace(/%1\$@/g, '{{p1}}')
          .replace(/%2\$@/g, '{{p2}}')
          .replace(/%@/g, '{{p1}}') ?? null
      const keys = said()
      expect(keys.length).toBeGreaterThan(25)
      expect(keys.filter((k) => web[k] == null || web[k] !== ios(k)).map((k) => [k, web[k], ios(k)])).toEqual([])
    })
  }
})

describe('T4 doctrine', () => {
  const strip = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
  const view = strip(read('src/screens/train/patterns/Liquidation.tsx'))
  const pure = strip(read('src/screens/train/patterns/liquidation/sunum.ts'))
  it('requests only through api/train.ts; no literal colour; the chart is TrainChart on the perp mark source', () => {
    for (const f of [view, pure]) {
      expect(f).not.toMatch(/\bfetch\(|\/sk\/train|lightweight-charts/)
      expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    expect(view).toContain("source={{ kind: 'perpMark', live: g?.markFiyat ?? null }}")
    expect(view.match(/<TrainChart /g)?.length).toBe(1)
  })
  it('options only from the constants (no buried list, range or default)', () => {
    expect(view + pure).not.toMatch(/\[\s*50\s*,\s*100\s*,\s*250\s*\]|\bmax=\{50\}|\bmin=\{1\}/)
    expect(view).toContain('useState(k.levDefault)')
    expect(view).toContain('useState(k.marginDefault)')
    expect(view).toContain('k.margins.map(')
  })
  it('no math on the server numbers (KARAR 61): no sum, no formula, only the cent step and the funding countdown', () => {
    expect(view + pure).not.toMatch(/\.reduce\(|\+=/)
    expect(pure).not.toMatch(/1\s*\/\s*k\.|\*\s*\(?1\s*-|mmr\s*\*|fee\s*\*/)
    // The only arithmetic on a server number: the funding countdown (moment - now) and the gauge place (distance / scale).
    expect(pure).toContain('duration(g.funding.sonrakiMs - nowMs)')
    expect(pure).toContain('Math.max(0.02, Math.min(1, distance / scale))')
  })
})

describe('T5 drawn states', () => {
  const k = setupOf(constants())!
  const noop = () => {}
  const box = (preview: OpenPreview | null, wait = preview ? openWait(preview, false) : 'noPreview') => ({ side: 'long' as const, lev: 25, margin: 100, preview, wait, previewFailure: null, onSide: noop, onMargin: noop, onLev: noop, onOpen: noop })
  const row = { draft: null, note: null, previewLine: null, onDrag: noop, onRelease: noop, onClose: noop }
  const round = { id: 'r1' } as Round
  const html = (p: { g?: Visible | null; preview?: OpenPreview | null; wait?: ReturnType<typeof openWait>; l?: 'en' | 'tr'; nowMs?: number; k?: Setup }) => {
    setLang(p.l ?? 'en')
    return renderToStaticMarkup(createElement(LiquidationView, { k: p.k ?? k, round: p.g === undefined ? null : round, g: p.g ?? null, campaignOpen: true, box: box(p.preview ?? null, p.wait), row, busy: false, failure: null, reason: null, readFailed: false, nowMs: p.nowMs ?? 1_762_070_000_000 }))
  }
  it('frame 1 the box from the preview: SIZE · LIQ · FEE, OPEN open (EN) / closed with its reason (TR)', () => {
    const h = html({ preview: open('acilis') })
    expect(h).toContain('data-train-p08="box"')
    expect(h).toContain('NEW POSITION')
    expect(h).toContain('$2,500.00 · 0.0389 BTC')
    expect(h).toContain('$61,889.30 · 3.60% · 2.3 ATR')
    expect(h).toContain('FEE · 0.1%')
    expect(h).toContain('-$2.50')
    expect(h).toMatch(/<button type="button"[^>]*data-p08-primary="open">OPEN LONG 25x</)
    const t = html({ preview: open('acilisOff'), l: 'tr' })
    expect(t).toContain('ÇEVRİMDIŞI: canlı fiyat yok, AÇ bekliyor.')
    expect(t).toMatch(/disabled=""[^>]*data-p08-primary="open">LONG 25x AÇ</)
    expect(html({ preview: open('acilisRed') })).toContain('That leverage would liquidate you now.')
    expect(html({ preview: open('acilis'), wait: 'hourSettling' })).toContain('The hourly candle is settling. Opening in a few seconds.')
    expect(html({ preview: open('acilisYetmez') })).toContain('NOT ENOUGH VIRTUAL $')
    expect(html({ preview: null })).not.toContain('data-p08-reason')
  })
  it('frames 2-3 the live position (EN) and OFFLINE (TR)', () => {
    const h = html({ g: vis('canli') })
    expect(h).toContain('data-p08-live="yes"')
    expect(h).toContain('BTC 50x')
    expect(h).toContain('+$39.95')
    expect(h).toContain('$64,640.00')
    expect(h).toContain('$62,971.89')
    expect(h).toContain('2.58%')
    expect(h).toContain('5.2 ATR')
    expect(h).toContain('-$10.05')
    expect(h).toContain('>$0.00 · next in 06:40<')
    expect(h).toContain('Size stays. Margin moves in or out.')
    expect(h).toMatch(/<button type="button"[^>]*data-p08-primary="close">CLOSE POSITION</)
    const t = html({ g: vis('cevrimdisi'), l: 'tr' })
    expect(t).toContain('data-p08-live="no"')
    expect(t).toContain('Fiyat akışı yok. Mesafe durakladı.')
    expect(t).toMatch(/disabled=""[^>]*data-p08-primary="close">POZİSYONU KAPAT</)
  })
  it('in-between: liquidating locks CLOSE + the line; funding pending says it; a cut ATR is said', () => {
    const l = html({ g: vis('tasfiye') })
    expect(l).toContain('Mark price crossed your line. The exchange is closing it.')
    expect(l).toMatch(/disabled=""[^>]*data-p08-primary="close">LIQUIDATING…</)
    expect(html({ g: vis('canli'), nowMs: 1_762_070_400_000 })).toContain('Funding record is pending.')
    expect(html({ g: vis('funding'), l: 'tr' })).toContain('ATR durdu: bir saatlik mum eksik.')
  })
  it('the second layer: only the server fields, YOURS formula in place, none without live (EN + TR)', () => {
    const w = appWords('en')
    const r = secondLayerOpen(open('acilis'), k, w)
    expect(r.map((x) => x[0])).toEqual(['MARGIN', 'SIZE', 'LIQ', 'TO LIQUIDATION', 'OPEN FEE', 'YOURS', 'FEE · 0.1%'])
    expect(r[5]![1]).toBe('$64,210.50 × (1 - 1/25) ÷ (1 - 0.4%) = $61,889.30')
    expect(r[6]![1]).toBe('$2,500.00 × 0.1% = $2.50')
    expect(secondLayerOpen(open('acilisOff'), k, w)).toEqual([])
    const tr = secondLayerPosition(vis('tasfiye')!, true, k, appWords('tr'))
    expect(tr.find((x) => x[0] === 'SENİNKİ')?.[1]).toMatch(/× \(1 \+ 1\/\d+\) ÷ \(1 \+ %0,4\) = \$/)
    expect(secondLayerPosition(vis('canli')!, false, k, w)).toEqual([])
  })
  it('the line 0 (1x LONG) is NONE, never a price (iOS SKP08Sunum.cizgi)', () => {
    expect(lineText(0, appWords('en'))).toBe('NONE')
    expect(lineText(0, appWords('tr'))).toBe('YOK')
    expect(html({ preview: open('acilisBir') })).toMatch(/data-p08-cell="liq"[\s\S]*?NONE/)
  })
})
