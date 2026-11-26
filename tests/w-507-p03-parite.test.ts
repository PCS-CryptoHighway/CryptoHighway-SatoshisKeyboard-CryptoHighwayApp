// issue 507 · P03 parity with iOS origin/sk + the Train clock in the refresh rhythms.
//   S1 the decision-moment lines (iOS issue 422): WAIT's condition + FEE · rate with «−(SIZE×FEE) in, ≈ out», under the range
//      rows and above the keys, EN + TR; the side picks above / below; no FEE / SIZE → no fee line (no made-up number)
//   S2 the shut window with no choice (iOS issue 438): the fee line is issue 427's «no fill · $0.00», never the estimate
//   S3 the words are the iOS catalog's bytes (Localizable.strings @ origin/sk → the web train.json, EN + TR)
//   S4 the fee after the choice in four states (iOS issue 427 secimUcreti)
//   S5 the frozen card (iOS issue 467): no running call → the newest scored call stays, badge HELD / FELL BACK, the break
//      moment from `sonuc.acildiMs`, real entry + exit fees, no SCORING n/5; a running call comes first; VOID has no card
//   S6 the Train clock in the rhythms: BinaryView's own now is trainNow (behaviour); every device-clock read left in Train carries an
//      issue 507 reason on the line above; the iOS counterparts of the switched sites read SKTrainZaman.simdi
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { i18n, setLang } from '../src/i18n'
import { setTrainOffset } from '../src/core/clock'
import { parseCampaign, type Campaign, type LessonDetail, type Round } from '../src/api/train'
import type { Player } from '../src/store/sunucu/train'
import { Breakout, CallWindow, choiceFee, conditionLine, feeEstimate, frozenCall, settled } from '../src/screens/train/patterns/Breakout'
import { BinaryView, lessonSetup, type BinaryViewProps } from '../src/screens/train/patterns/Binary'
import { lockClock, readPreview, readVisible } from '../src/screens/train/patterns/BinaryParts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'origin/sk'
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const git = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-507: NOT MEASURED - ${why}\n`)
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&gt;/g, '>').replace(/\s+/g, ' ')

// A fixed instant (no wall clock in tests, w-saat-test C2): 2026-11-26 12:00 local — far from a day edge.
const T0 = new Date(2026, 10, 26, 12, 0, 0).getTime()
afterEach(() => {
  setTrainOffset(0)
  vi.useRealTimers()
})
afterAll(() => setLang('en'))

const CONSTS = { SYMS: { value: 'BTCUSDT,ETHUSDT,SOLUSDT' }, IV: { value: '15m' }, N: { value: 20 }, CALL_S: { value: 60 }, ROUND: { value: 5 }, M: { value: 5 }, FEE: { value: 0.001 }, SIZE: { value: 1000 } }
const lesson = () => ({ id: 'P03', pattern: 'cagri', constants: CONSTS }) as unknown as LessonDetail
const player = () => ({ failure: null, busy: false, decide: async () => null }) as unknown as Player
const sefer = (turlar: unknown[]): Campaign =>
  parseCampaign({ id: 'c3', dersId: 'P03', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: 5, bitenTur: 0, acildi: new Date(T0 - 72_000).toISOString(), turlar, karne: null, araKarne: null, siradakiTur: null, p03Izleme: null })!
const tur = (o: Record<string, unknown>) => ({ id: 't', sira: 1, kalip: 'cagri', durum: 'BEKLIYOR', sembol: 'BTCUSDT', aralik: '15m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, kararAni: null, dolumlar: [], gorunurDurum: null, ...o })
const vis = (o: Record<string, unknown>) => ({ secim: null, sonKararMs: T0 + 42_000, puanlanan: 0, puanMumu: 5, dogrulandi: null, turYeri: null, ...o })
const dolum = (fiyat: string, yon: 'BUY' | 'SELL', ucretP1x: number) => ({ zaman: new Date(T0 - 3_600_000).toISOString(), fiyat, adet: '0.0155', yon, ucretP1x, kaynak: 'binance' })
const UP = { yon: 1, ust: 64250.5, alt: 63010.25, seviye: 64250.5, ortHacim: 812.3 }
const DOWN = { yon: -1, ust: 2510.4, alt: 2461.9, seviye: 2461.9, ortHacim: 4419.06 }
const roundOf = (o: Record<string, unknown>): Round => sefer([tur(o)]).rounds[0]!
const windowHtml = (l: 'en' | 'tr', r: Round, o: { closed?: boolean; nowMs?: number; rate?: number | null; size?: number | null } = {}) => {
  setLang(l)
  return renderToStaticMarkup(createElement(CallWindow, { round: r, callSec: 60, candlesN: 20, rate: o.rate === undefined ? 0.001 : o.rate, size: o.size === undefined ? 1000 : o.size, closed: o.closed ?? false, busy: false, failureLine: null, nowMs: o.nowMs ?? T0, onDecide: () => {} }))
}
const render = (l: 'en' | 'tr', c: Campaign) => (setLang(l), renderToStaticMarkup(createElement(Breakout, { lesson: lesson(), campaign: c, player: player() })))
const tr = (k: string, o?: Record<string, string>) => i18n.t(`train:${k}`, o ?? {})

describe('S1 the decision-moment lines (iOS issue 422)', () => {
  it('EN + TR: the WAIT condition and FEE · 0.1% with «-$1.00 in, ≈-$1.00 out», under RANGE LOW and above the keys', () => {
    const r = roundOf({ id: 'b', karar: UP, gorunurDurum: vis({}) })
    const en = windowHtml('en', r)
    const t = textOf(en)
    expect(t).toContain('Wait = candle closes above $64,250.50 and volume > 812.3 BTC')
    expect(t).toContain('FEE · 0.1% -$1.00 in, ≈-$1.00 out')
    const [low, cond, fee, go] = ['RANGE LOW', 'data-p03-condition', 'FEE · 0.1%', 'data-p03-go'].map((s) => en.indexOf(s))
    expect(low).toBeGreaterThan(-1)
    expect(low < cond && cond < fee && fee < go).toBe(true)
    const trT = textOf(windowHtml('tr', r))
    expect(trT).toContain('Bekle = mum $64.250,50 üstünde kapanır ve hacim > 812,3 BTC')
    expect(trT).toContain('ÜCRET · %0,1 -$1,00 giriş, ≈-$1,00 çıkış')
  })
  it('a down break says below; no FEE or no SIZE → no fee line; no level / volume / side → no condition', () => {
    const d = roundOf({ id: 'd', sembol: 'ETHUSDT', karar: DOWN, gorunurDurum: vis({}) })
    expect(textOf(windowHtml('en', d))).toContain('Wait = candle closes below $2,461.90 and volume > 4,419.06 ETH')
    expect(windowHtml('en', d, { rate: null })).not.toContain('in, ≈')
    expect(windowHtml('en', d, { size: null })).not.toContain('in, ≈')
    setLang('en')
    expect([conditionLine(null, 1, 1, 'BTCUSDT', 'en', tr), conditionLine(1, null, 1, 'BTCUSDT', 'en', tr), conditionLine(1, 1, null, 'BTCUSDT', 'en', tr)]).toEqual([null, null, null])
    expect([feeEstimate(null, 1000, 'en', tr), feeEstimate(0.001, null, 'en', tr), feeEstimate(0, 1000, 'en', tr)]).toEqual([null, null, null])
    expect(feeEstimate(0.001, 1000, 'en', tr)).toEqual({ label: 'FEE · 0.1%', value: '-$1.00 in, ≈-$1.00 out' })
  })
})

describe('S2 the shut window (iOS issue 438)', () => {
  it('past sonKararMs or on 409 the fee line is «no fill · $0.00», the estimate and the keys leave; the condition stays', () => {
    const r = roundOf({ id: 'b', karar: UP, gorunurDurum: vis({}) })
    for (const h of [windowHtml('en', r, { nowMs: T0 + 42_000 }), windowHtml('en', r, { closed: true })]) {
      const t = textOf(h)
      expect(t).toContain('FEE · 0.1% no fill · $0.00')
      expect(t).not.toContain('≈')
      expect(h).not.toContain('data-p03-go')
      expect(t).toContain('The decision window has closed.')
      expect(t).toContain('Wait = candle closes above')
    }
    // one ms before the boundary the estimate stands
    expect(textOf(windowHtml('en', r, { nowMs: T0 + 41_999 }))).toContain('-$1.00 in, ≈-$1.00 out')
    // no FEE: iOS SKUcretSatiri.etiket(nil) → «FEE», the value still «no fill · $0.00»
    expect(textOf(windowHtml('en', r, { closed: true, rate: null }))).toContain('FEE no fill · $0.00')
    expect(textOf(windowHtml('tr', r, { closed: true }))).toContain('ÜCRET · %0,1 dolum yok · $0,00')
  })
})

describe(`S3 the words are the iOS catalog's bytes (iOS ${IOS_REF})`, () => {
  it('sartSatiri.ust|alt · ucretTahmin · ucretDogrulanirsa · ucretDolumYok · ucretCikisBekliyor · ucretGercek · ucret · p12.ucret', () => {
    const keys = ['p03.sartSatiri.ust', 'p03.sartSatiri.alt', 'etiket.ucretTahmin', 'etiket.ucretDogrulanirsa', 'etiket.ucretDolumYok', 'etiket.ucretCikisBekliyor', 'etiket.ucretGercek', 'etiket.ucret', 'p12.ucret']
    for (const l of ['en', 'tr'] as const) {
      const s = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      if (!s) return notMeasured(`no ${l} Localizable.strings at ${IOS} @ ${IOS_REF}`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      for (const k of keys) {
        const m = new RegExp(`^"sk\\.train\\.${k.replace(/\./g, '\\.')}" = "(.*)";$`, 'm').exec(s)
        expect(m, `${l} ${k}`).not.toBeNull()
        let i = 0
        const ios = m![1]!.replace(/%(\d)\$@/g, (_, n: string) => `{{p${n}}}`).replace(/%@/g, () => `{{p${++i}}}`)
        expect(web[k], `${l} ${k}`).toBe(ios)
      }
    }
  })
})

describe('S4 the fee after the choice (iOS issue 427 secimUcreti)', () => {
  it('WAIT unconfirmed · no fill · one fill · two fills; a needed constant absent → null', () => {
    setLang('en')
    expect(choiceFee('BEKLE', null, [], 0.001, 1000, 5, 'en', tr)).toEqual({ text: '-$1.00 in if confirmed', filled: false })
    expect(choiceFee('BEKLE', false, [], 0.001, 1000, 5, 'en', tr)).toEqual({ text: 'no fill · $0.00', filled: false })
    expect(choiceFee('GEC', null, [], null, null, null, 'en', tr)).toEqual({ text: 'no fill · $0.00', filled: false })
    expect(choiceFee('GIR', null, [100], 0.001, 1000, 5, 'en', tr)).toEqual({ text: '-$1.00 in, out at candle 5', filled: true })
    expect(choiceFee('GIR', true, [100, 102], 0.001, 1000, 5, 'en', tr)).toEqual({ text: '-$1.00 in, -$1.02 out', filled: true })
    expect([choiceFee('BEKLE', null, [], null, 1000, 5, 'en', tr), choiceFee('GIR', null, [100], 0.001, 1000, null, 'en', tr)]).toEqual([null, null])
    setLang('tr')
    expect(choiceFee('GIR', true, [100, 102], 0.001, 1000, 5, 'tr', tr)?.text).toBe('-$1,00 giriş, -$1,02 çıkış')
  })
})

describe('S5 the frozen card (iOS issue 467)', () => {
  const opened = T0 - 30 * 60_000
  const held = tur({ id: 'h', sira: 2, durum: 'KAPANDI', karar: UP, sonuc: { tuttu: true, secim: 'GIR', acildiMs: opened, karsiOlgu: { netP1x: 260 } }, dolumlar: [dolum('64300', 'BUY', 100), dolum('64900', 'SELL', 102)], gorunurDurum: vis({ secim: 'GIR', puanlanan: 5, dogrulandi: true }) })
  const back = tur({ id: 'k', sira: 1, durum: 'KACIRILDI_GECERLI', sembol: 'ETHUSDT', karar: DOWN, sonuc: { tuttu: false, secim: 'YOK', acildiMs: opened - 3_600_000 }, gorunurDurum: vis({ secim: 'YOK', puanlanan: 5 }) })
  it('no running call → the newest scored call stays: HELD (data), its break time, real «in, out» fees, no SCORING', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(T0)
    const c = sefer([back, held])
    expect(frozenCall(c)?.id).toBe('h')
    expect(settled(c.rounds.find((r) => r.id === 'h')!)).toBe(true)
    const en = render('en', c)
    const card = en.slice(en.indexOf('data-p03-scored') - 400, en.indexOf('data-p03-paths'))
    expect(card).toContain('border-data text-data')
    expect(textOf(card)).toContain('HELD')
    expect(card).toContain(`data-p03-opened="true">${lockClock(opened, 'en', T0)}<`)
    expect(lockClock(opened, 'en', T0)).toMatch(/^\d\d:\d\d$/)
    expect(textOf(card)).toContain('FEE · 0.1% -$1.00 in, -$1.02 out')
    expect(card).toContain('text-ember">-$1.00 in, -$1.02 out')
    expect(card).not.toContain('SCORING')
    expect(textOf(render('tr', c))).toContain('ÜCRET · %0,1 -$1,00 giriş, -$1,02 çıkış')
  })
  it('FELL BACK in the loss colour; a running call comes first; an awaiting call takes the place; VOID has no frozen card', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(T0)
    const fell = render('en', sefer([back]))
    expect(fell).toContain('border-ember text-ember')
    expect(textOf(fell)).toContain('FELL BACK')
    expect(textOf(fell)).toContain('NO CHOICE · NOT COUNTED')
    expect(textOf(fell)).toContain('no fill · $0.00')
    const running = sefer([held, tur({ id: 'w', sira: 3, sembol: 'SOLUSDT', karar: DOWN, gorunurDurum: vis({ secim: 'BEKLE', puanlanan: 1 }) })])
    const r = render('en', running)
    expect(r).toContain('SCORING · 1/5 CANDLES')
    expect(r).not.toContain('data-p03-opened')
    expect(textOf(r)).toContain('-$1.00 in if confirmed')
    const awaiting = render('en', sefer([held, tur({ id: 'a', sira: 3, karar: UP, gorunurDurum: vis({}) })]))
    expect(awaiting).not.toContain('data-p03-scored')
    expect(awaiting).toContain('data-p03-condition')
    const voided = sefer([tur({ id: 'v', durum: 'VOID', sonuc: { void: 'VERI_YOK' } })])
    expect(frozenCall(voided)).toBeNull()
    expect(render('en', voided)).not.toContain('data-p03-scored')
  })
})

describe('S6 the Train clock in the rhythms (issue 507)', () => {
  it('BinaryView (P10) reads trainNow when no now is passed: a +3 day Train offset turns «HH:MM» into the dated form', () => {
    const SRV = JSON.parse(read('karne/web/w-10/fikstur.json')) as { constants: Record<string, { deger: unknown }>; scenes: Array<{ ad: string; onizleme: unknown; gorunur: unknown }> }
    const setup = lessonSetup(Object.fromEntries(Object.entries(SRV.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))!
    const s = SRV.scenes.find((x) => x.ad === 'olculdu')!
    const o = readPreview(s.onizleme)!
    const g = readVisible(s.gorunur)!
    const lockMs = g.tahminler[0]!.kilitMs
    const draw = () => {
      setLang('en')
      const p: BinaryViewProps = { setup, campaignOpen: true, hasRound: true, g, a: o.a, b: o.b, onPair: () => {}, stepValue: null, onStep: () => {}, prices: {}, preview: o, unreadable: false, serverFail: null, busy: false, onLock: () => {}, failure: null, refusal: null, toast: null, onToastDone: () => {} }
      return textOf(renderToStaticMarkup(createElement(BinaryView, p)))
    }
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(lockMs + 60_000)
    const sameDay = lockClock(lockMs, 'en', lockMs + 60_000)
    const later = lockClock(lockMs, 'en', lockMs + 3 * 86_400_000)
    expect(sameDay).not.toBe(later)
    expect(draw()).toContain(` ${sameDay} `)
    setTrainOffset(3 * 86_400_000)
    expect(draw()).toContain(later)
  })
  it('the switched sites call trainNow; every device-clock read left in Train has an issue 507 reason right above', () => {
    const switched: Array<[string, RegExp]> = [
      ['patterns/Regime.tsx', /refreshWait\(r\.data\.sonrakiKapanisMs, trainNow\(\), 0\)/],
      ['patterns/Binary.tsx', /refreshWaitSec\(o\.pencereMs, setup\.ivms, trainNow\(\)\)/],
      ['patterns/Binary.tsx', /const now = p\.nowMs \?\? trainNow\(\)/],
      ['patterns/BinaryScorecard.tsx', /frame4\(scorecard, w, trainNow\(\)\)/],
      ['patterns/Liquidity.tsx', /setLockAt\(trainNow\(\)\)/],
      ['patterns/Liquidity.tsx', /setNow\(trainNow\(\)\), 250\)/],
      ['patterns/Liquidation.tsx', /useState\(\(\) => pinned \?\? trainNow\(\)\)/],
      ['patterns/Zones.tsx', /windowStartMs\(trainNow\(\), ivSec, CANDLE_COUNT\)/],
      ['patterns/AcceptReject.tsx', /windowStartMs\(trainNow\(\), ivSec, CANDLE_COUNT\)/],
      ['patterns/Flow.tsx', /rhythm\(active\?\.durum \?\? null, active\?\.W \?\? null, setup\.winMs, trainNow\(\)\)/],
      ['patterns/tp-sl-tur/P11Parts.tsx', /setNow\(trainNow\(\)\), 1000\)/],
    ]
    for (const [f, re] of switched) expect(read(`src/screens/train/${f}`), f).toMatch(re)
    const walk = (d: string): string[] => readdirSync(join(ROOT, d)).flatMap((e) => (statSync(join(ROOT, d, e)).isDirectory() ? walk(`${d}/${e}`) : /\.tsx?$/.test(e) ? [`${d}/${e}`] : []))
    let left = 0
    for (const f of walk('src/screens/train')) {
      const lines = read(f).split('\n')
      lines.forEach((l, i) => {
        if (!/\bDate\.now\(\)/.test(l) || /^\s*(\/\/|\*)/.test(l)) return
        left++
        // the reason is on one of the three lines above (one comment covers a useState + its interval)
        expect(lines.slice(Math.max(0, i - 3), i).some((x) => /issue 507/.test(x)), `${f}:${i + 1}`).toBe(true)
      })
    }
    expect(left).toBe(11)
  })
  it(`the iOS counterparts of the switched sites read SKTrainZaman.simdi; the device-clock exceptions read the device clock (iOS ${IOS_REF})`, () => {
    const train: Array<[string, RegExp]> = [
      ['Kalip/SKKalipRejim.swift', /tazelemeBeklemesi\(sonrakiKapanisMs: o\.sonrakiKapanisMs,\s*simdiMs: SKTrainZaman\.simdi\(Date\(\)\)/],
      ['Kalip/SKKalipIkili.swift', /let simdiMs = SKTrainZaman\.simdi\(Date\(\)\)\.timeIntervalSince1970 \* 1_000\n\s*bekle = Swift\.max\(5, \(o\.pencereMs \+ ivms - simdiMs\)/],
      ['SKP10Karnesi.swift', /kare4\(karne, soz: \.uygulama, tz: \.current, simdi: SKTrainZaman\.simdi\(Date\(\)\)\)/],
      ['Kalip/SKKalipLikidite.swift', /kilitAniMs = SKTrainZaman\.simdi\(Date\(\)\)/],
      ['SKP07Parcalari.swift', /sayacEvresi\(kalanMs: hedefMs - SKTrainZaman\.simdi\(an\.date\)/],
      ['SKP08Parcalari.swift', /let simdiMs = SKTrainZaman\.simdi\(Date\(\)\)\.timeIntervalSince1970 \* 1_000\n\s*let ara = SKP08Saf\.araHal/],
      ['Kalip/SKKalipBolge.swift', /pencereBasMs\(simdiMs: SKTrainZaman\.simdi\(Date\(\)\)/],
      ['Kalip/SKKalipKabulRet.swift', /pencereBasMs\(simdiMs: SKTrainZaman\.simdi\(Date\(\)\)/],
      ['Kalip/SKKalipAkis.swift', /let simdi = Int\(SKTrainZaman\.simdi\(Date\(\)\)\.timeIntervalSince1970 \* 1000\)\n\s*guard let winMs, winMs > 0 else \{ return \}\n\s*pencere = SKP18Kapi\.pencereBasi/],
      ['SKP11Karnesi.swift', /govde\(simdiMs: SKTrainZaman\.simdi\(an\.date\)/],
      ['Kalip/SKKalipCagri.swift', /SKP10KarneSunum\.saatMetni\(ms, \.current, dil: dil, simdi: SKTrainZaman\.simdi\(Date\(\)\)\)/],
    ]
    const device: Array<[string, RegExp]> = [
      ['SKP05Parcalari.swift', /replayIstegi\(originT: originT, exitT: exitT, aralikMs: ms,\s*simdiMs: Date\(\)\.timeIntervalSince1970 \* 1000\)/],
      ['SKP05Parcalari.swift', /SKM3Bicim\.kalan\(bitis, simdi: an\.date\)/],
      ['Kalip/SKKalipSinyal.swift', /SKPiyasaBicim\.once\(Date\(\)\.timeIntervalSince\(an\)\)/],
      ['SKTrainGrafigi.swift', /let simdi = Date\(\)\.timeIntervalSince1970/],
    ]
    for (const [f, re] of [...train, ...device]) {
      const s = git(`CryptoHighway/SK/Train/${f}`)
      if (!s) return notMeasured(`no ${f} at ${IOS} @ ${IOS_REF}`)
      expect(s, f).toMatch(re)
    }
  })
})
