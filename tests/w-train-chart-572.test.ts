// Web Blok 572 W-B · the Train chart (iOS SKTrainGrafigi twin, TRAIN-ESLIK-PLANI §2 B · §3.3).
//   T1 the pure layer answers iOS's own table (sk_train_grafik_544_guard D: interval · candle · tick · box/clip · colours);
//      the table is pinned by the sha of that guard's D block at the iOS commit, so a changed table turns this red.
//   T2 the layer rules iOS keeps in code (marker tip · last-n start · bar start · marker escape · vertical x · two-line scale).
//   T3 the chart's options are iOS's (log axis, margins, fixed edges, no vertical touch drag, no price-axis drag, 40 candles,
//      4 Hz tick, 0.6 faded), read from the iOS sources at the pinned commit.
//   T4 doctrine: the chart computes no money and draws no literal colour; `/market/klines` lives only in api/sk.ts; no second
//      chart engine is created under screens/train outside chart/.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fetchKlines } from '../src/api/sk'
import { IOS_TWIN } from '../src/screens/train/chart/TrainChart'
import {
  CANDLE_COUNT,
  FADED_OPACITY,
  LINE_LABEL_HEIGHT,
  MARKER_PAD,
  POINT_DIAMETER,
  PRICE_SCALE_MARGINS,
  TICK_MS,
  VOLUME_SCALE_MARGINS,
  barCandles,
  box,
  candleColors,
  candleOf,
  candlesForKey,
  clip,
  intervalOf,
  intervalSeconds,
  lastCandles,
  logBetween,
  markerPrice,
  markerY,
  mix,
  offscreen,
  retryAfterMs,
  tick,
  twoLineScale,
  twoLineX,
  twoLineY,
  verticalX,
  type Candle,
} from '../src/screens/train/chart/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'b71f2f83' // iOS origin/sk at Blok 572 (TRAIN-ESLIK-PLANI measured here)
const show = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const notMeasured = (what: string) => process.stderr.write(`w-train-chart-572: NOT MEASURED - ${what} (no iOS checkout at ${IOS} @ ${IOS_REF})\n`)

// ── T1: the iOS table (tools/numbers/sk_train_grafik_544_guard.py, D block), copied by hand; its sha pins the copy. ──
const T0 = 1_700_000_000_000
const T1 = T0 + 899_999
const A0 = 1_699_999_200
const SON: Candle = { time: A0, open: 100, high: 110, low: 95, close: 105, volume: 12.5, closeTime: A0 + 899.999 }
const kline = (v: number[]) => ({ openTime: v[0]!, open: v[1]!, high: v[2]!, low: v[3]!, close: v[4]!, volume: v[5]!, closeTime: v[6]! })
const flat = (c: Candle | null) => (c ? [c.time, c.open, c.high, c.low, c.close, c.volume, c.closeTime] : null)
const IOS_TABLE_SHA = 'c642937f983c' // D block of the guard at b71f2f83 (2264 bytes); re-copy the table below when this changes

describe('T1 iOS table (sk_train_grafik_544_guard D)', () => {
  it('pins the table it copies', () => {
    const guard = show('tools/numbers/sk_train_grafik_544_guard.py')
    if (!guard) return notMeasured('the guard table sha')
    const block = guard.slice(guard.indexOf('# ── D ·'), guard.indexOf('# ── V ·'))
    expect(block.length).toBeGreaterThan(500)
    expect(sha12(block)).toBe(IOS_TABLE_SHA)
  })
  it('intervalSeconds: 15m 900 · 5m 300 · 1h · 1d · 1w; «1M» month, «0m», «m», «15», «», «-5m» → none', () => {
    const inputs = ['15m', '5m', '1h', '1d', '1w', '1M', 'm', '0m', '15', '', '-5m']
    expect(inputs.map(intervalSeconds)).toEqual([900, 300, 3600, 86400, 604800, null, null, null, null, null, null])
  })
  it('intervalOf keeps only a valid IV', () => {
    expect([null, '15m', '5m', '1M', '15x'].map(intervalOf)).toEqual([null, '15m', '5m', null, null])
  })
  it('candleOf: ms → s; a wick under the close, a low over the open, a negative volume or a zero low drops the candle', () => {
    const rows = [
      [T0, 100, 110, 95, 105, 12.5, T1],
      [T0, 100, 104, 95, 105, 1, T1],
      [T0, 100, 110, 101, 105, 1, T1],
      [T0, 100, 110, 95, 105, -1, T1],
      [T0, 1, 2, 0, 1, 1, T1],
      [T0, 105, 106, 99, 100, 0, T1],
    ]
    expect(rows.map((r) => flat(candleOf(kline(r))))).toEqual([[T0 / 1000, 100, 110, 95, 105, 12.5, T1 / 1000], null, null, null, null, [T0 / 1000, 105, 106, 99, 100, 0, T1 / 1000]])
  })
  it('tick: same interval widens (volume kept) · next interval opens a new candle (floor start, volume 0) · stale, no history, price 0 → none', () => {
    const newCandle = (start: number, f: number, sn: number) => ({ kind: 'new', candle: { time: start, open: f, high: f, low: f, close: f, volume: 0, closeTime: start + sn - 0.001 } })
    expect(tick(SON, 112, A0 + 300, 900)).toEqual({ kind: 'update', candle: { ...SON, high: 112, close: 112 } })
    expect(tick(SON, 90, A0 + 300, 900)).toEqual({ kind: 'update', candle: { ...SON, low: 90, close: 90 } })
    expect(tick(SON, 106, A0 + 900, 900)).toEqual(newCandle(A0 + 900, 106, 900))
    expect(tick(SON, 106, A0 + 3800, 900)).toEqual(newCandle(A0 + 3600, 106, 900))
    expect(tick(null, 106, A0 + 300, 900)).toEqual({ kind: 'none' })
    expect(tick(SON, 0, A0 + 300, 900)).toEqual({ kind: 'none' })
    expect(tick(SON, 106, A0 - 100, 900)).toEqual({ kind: 'none' })
    expect(tick(SON, 101, A0 + 300, 300)).toEqual(newCandle(A0 + 300, 101, 300))
  })
  it('box + clip: partly outside is clipped, wholly outside is not drawn, at least 1 px', () => {
    const rows: Array<[number, number, number]> = [
      [100, 40, 240],
      [10, -30, 240],
      [300, 260, 240],
      [50, 50, 240],
      [230, 250, 240],
    ]
    const out = rows.map(([y1, y2, h]) => {
      const b = box(y1, y2)
      const c = clip(b, h)
      return [b.y, b.height, c ? [c.y, c.height] : null]
    })
    expect(out).toEqual([
      [40, 60, [40, 60]],
      [-30, 40, [0, 10]],
      [260, 40, null],
      [50, 1, [50, 1]],
      [230, 20, [230, 10]],
    ])
  })
  it('colours: live = data/loss, OFFLINE both faded (KARAR 97)', () => {
    expect(candleColors(false, 'V', 'Z', 'S')).toEqual({ up: 'V', down: 'Z' })
    expect(candleColors(true, 'V', 'Z', 'S')).toEqual({ up: 'S', down: 'S' })
  })
})

// ── T2: the rules iOS keeps in code (Brif 545 · 546 · 549, I-P09a, P10 §4 S6) — the web's own table from those sources. ──
describe('T2 layer rules', () => {
  const opens = [100, 200, 300, 400, 500]
  it('offscreen: above / below / neither', () => {
    expect(offscreen({ y: -50, height: 40 }, 240)).toBe('above')
    expect(offscreen({ y: 250, height: 20 }, 240)).toBe('below')
    expect(offscreen({ y: 230, height: 20 }, 240)).toBeNull()
    expect(offscreen({ y: 10, height: 20 }, 0)).toBeNull()
  })
  it('logBetween: y is linear in ln(price); equal ends only answer the end', () => {
    expect(logBetween(100, 10, 200, 1000, 0)).toBeCloseTo(100, 9)
    expect(logBetween(10, 10, 200, 10, 0)).toBe(200)
    expect(logBetween(20, 10, 200, 10, 0)).toBeNull()
    expect(logBetween(-1, 10, 200, 1000, 0)).toBeNull()
  })
  it('markerPrice: the wick tip of the candle opening at the time; no such candle → none', () => {
    const cs = [{ time: 100, high: 11, low: 9 }, { time: 200, high: 12, low: 8 }]
    expect(markerPrice(200, true, cs)).toBe(12)
    expect(markerPrice(200, false, cs)).toBe(8)
    expect(markerPrice(300, true, cs)).toBeNull()
  })
  it('lastCandles: pilot i0 = nClosed − N; too few → null; first of all → no previous', () => {
    expect(lastCandles(2, opens)).toEqual({ first: 400, previous: 300 })
    expect(lastCandles(5, opens)).toEqual({ first: 100, previous: null })
    expect(lastCandles(6, opens)).toBeNull()
    expect(lastCandles(0, opens)).toBeNull()
  })
  it('barCandles: the server bar by equality; unseen → null', () => {
    expect(barCandles(300, opens)).toEqual({ first: 300, previous: 200 })
    expect(barCandles(100, opens)).toEqual({ first: 100, previous: null })
    expect(barCandles(250, opens)).toBeNull()
  })
  it('markerY: pad beyond the tip, stepping out of a price-line label (Denetim K3)', () => {
    expect(markerY(100, true, 8, [], 18)).toBe(92)
    expect(markerY(100, false, 8, [], 18)).toBe(108)
    // a label centred at 90 (half = 9 + 4 = 13) covers 92 → the glyph moves to 90 − 13 = 77
    expect(markerY(100, true, 8, [90], 18)).toBe(77)
    // two labels in a row: the escape is re-tested against the next line
    expect(markerY(100, true, 8, [90, 70], 18)).toBe(57)
  })
  it('candlesForKey: nothing until the loaded key is the current one (Brif 549 d5)', () => {
    expect(candlesForKey([1, 2], 'BTC|15m', 'ETH|15m')).toEqual([])
    expect(candlesForKey([1, 2], 'BTC|15m', 'BTC|15m')).toEqual([1, 2])
  })
  it('verticalX: the moment sits on its candle open and interpolates towards the next candle (pilot xAt)', () => {
    const xOf = (o: number) => (o === 900 ? 10 : o === 1800 ? 30 : null)
    expect(verticalX(900, 900, xOf)).toBe(10)
    expect(verticalX(1350, 900, xOf)).toBe(20)
    expect(verticalX(1800, 900, xOf)).toBe(30)
    // the next candle is not on the scale: the open's x
    expect(verticalX(2250, 900, xOf)).toBe(30)
    expect(verticalX(100, 900, xOf)).toBeNull()
    expect(verticalX(900, 0, xOf)).toBeNull()
  })
  it('twoLineScale: first..last bar across, shared min..max with a 4 % pad; short or ragged input → none', () => {
    const s = twoLineScale([0, 10, 20], [100, 110, 120], [100, 90, 80], 200, 100)
    expect(s).not.toBeNull()
    expect(twoLineX(s!, 10)).toBe(100)
    expect(s!.v0).toBeCloseTo(80 - 1.6, 9)
    expect(s!.v1).toBeCloseTo(120 + 1.6, 9)
    expect(twoLineY(s!, s!.v1)).toBe(0)
    expect(twoLineY(s!, s!.v0)).toBe(100)
    expect(twoLineScale([0], [1], [1], 200, 100)).toBeNull()
    expect(twoLineScale([0, 1], [1], [1, 2], 200, 100)).toBeNull()
  })
  it('retryAfterMs: full/permanent stop; empty 10 s; 429 30 s; errors back off to 30 s', () => {
    expect(retryAfterMs('full', 0)).toBeNull()
    expect(retryAfterMs('permanent', 3)).toBeNull()
    expect(retryAfterMs('empty', 0)).toBe(10_000)
    expect(retryAfterMs('limited', 0)).toBe(30_000)
    expect([0, 1, 2, 3, 4, 9].map((n) => retryAfterMs('error', n))).toEqual([2_000, 4_000, 8_000, 16_000, 30_000, 30_000])
  })
  it('mix: the data colour towards the background by the visible share; a non-hex colour is returned as is', () => {
    expect(mix('#000000', '#ffffff', 0.6)).toBe('#999999')
    expect(mix('#031822', '#53eafd', 1)).toBe('#53eafd')
    expect(mix('#031822', 'rgba(1,2,3,.5)', 0.6)).toBe('rgba(1,2,3,.5)')
  })
  it('fetchKlines carries the interval and the optional startTime as digits', () => {
    const calls: string[] = []
    const g = globalThis as { fetch?: typeof fetch }
    const orig = g.fetch
    g.fetch = ((input: RequestInfo | URL) => {
      calls.push(String(input))
      return Promise.resolve(new Response('{}', { status: 503 }))
    }) as typeof fetch
    try {
      return Promise.all([fetchKlines('BTC', '15m', 40), fetchKlines('BTC', '1d', 40, undefined, 1794522600000.7)]).then(() => {
        expect(calls[0]).toContain('/market/klines?symbol=BTC&interval=15m&limit=40')
        expect(calls[0]).not.toContain('startTime')
        expect(calls[1]).toContain('&startTime=1794522600001')
      })
    } finally {
      g.fetch = orig
    }
  })
})

// ── T3: the options iOS draws with, read from its sources at the pinned commit. ──
describe('T3 iOS options', () => {
  const grafik = show('CryptoHighway/SK/Train/SKTrainGrafigi.swift')
  const chart = show('CryptoHighway/NewComponents/Crypto/TradingChart.swift')
  const terminal = show('CryptoHighway/SK/Terminal/SKFiyatGrafigi.swift')
  const isaret = show('CryptoHighway/SK/Train/SKTrainGrafigi+Isaret.swift')
  const num = (src: string, re: RegExp): number | null => {
    const m = re.exec(src)
    return m ? Number(m[1]) : null
  }
  it('40 candles · 0.25 s tick · 0.6 faded · marker pad 8 · label 18 · 7 pt point', () => {
    if (!grafik || !terminal || !isaret) return notMeasured('iOS constants')
    expect(num(grafik, /static let mumSayisi = (\d+)/)).toBe(CANDLE_COUNT)
    expect(num(terminal, /static let tikAraligi: TimeInterval = ([\d.]+)/)).toBe(TICK_MS / 1000)
    expect(num(terminal, /static let solukGorunurluk = ([\d.]+)/)).toBe(FADED_OPACITY)
    expect(num(isaret, /static let pay: CGFloat = ([\d.]+)/)).toBe(MARKER_PAD)
    expect(num(isaret, /static let etiketYuksekligi: CGFloat = ([\d.]+)/)).toBe(LINE_LABEL_HEIGHT)
    expect(/\.frame\(width: 7, height: 7\)/.test(grafik)).toBe(true)
    expect(POINT_DIAMETER).toBe(7)
  })
  it('log price axis · margins 0.1/0.25 and 0.8/0 · fixed edges · no vertical touch drag · price-axis drag off in Train', () => {
    if (!grafik || !chart) return notMeasured('iOS chart options')
    expect(/mode: \.logarithmic/.test(chart)).toBe(IOS_TWIN.logScale)
    expect(/PriceScaleMargins\(top: 0\.1, bottom: 0\.25\)/.test(chart)).toBe(true)
    expect(PRICE_SCALE_MARGINS).toEqual({ top: 0.1, bottom: 0.25 })
    expect(/PriceScaleMargins\(top: 0\.8, bottom: 0\)/.test(chart)).toBe(true)
    expect(VOLUME_SCALE_MARGINS).toEqual({ top: 0.8, bottom: 0 })
    expect(/fixLeftEdge: true, fixRightEdge: true/.test(chart)).toBe(IOS_TWIN.fixEdges)
    expect(/vertTouchDrag: false/.test(chart)).toBe(!IOS_TWIN.vertTouchDrag)
    expect(/fiyatEkseniOlceklenir: false/.test(grafik)).toBe(!IOS_TWIN.axisPriceDrag)
    expect(/normalize\(240\)/.test(grafik)).toBe(true)
    expect(IOS_TWIN.height).toBe(240)
  })
  it('the web component applies the same options', () => {
    // Code lines only: the header comment quotes the request shape.
    const src = readFileSync(join(ROOT, 'src/screens/train/chart/TrainChart.tsx'), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')
    expect(src).toContain('mode: 1, autoScale: true, scaleMargins: { ...PRICE_SCALE_MARGINS }')
    expect(src).toContain('fixLeftEdge: true, fixRightEdge: true')
    expect(src).toContain("handleScale: { axisPressedMouseMove: { time: true, price: false } }")
    expect(src).toContain('handleScroll: { vertTouchDrag: false }')
    expect(src).toContain("scaleMargins: { ...VOLUME_SCALE_MARGINS }")
    // the candle count is the pure layer's constant, never a literal in the component
    expect(src).not.toMatch(/limit=40/)
    expect(src).toContain('candleCount = CANDLE_COUNT')
  })
})

// ── T4: doctrine ──
describe('T4 doctrine', () => {
  const DIR = join(ROOT, 'src/screens/train')
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]))
  const chartFiles = files(join(DIR, 'chart'))
  const code = (f: string) => readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l)).join('\n')
  it('the chart computes no money and draws no literal colour', () => {
    for (const f of chartFiles) {
      const c = code(f)
      expect(c, f).not.toMatch(/\* ?100\b|\/ ?100\b|P1x ?[-+*/] ?[a-zA-Z0-9]/)
      expect(c, f).not.toMatch(/#[0-9a-fA-F]{6}\b|rgba?\(/)
    }
  })
  it('/market/klines and /market/mark-klines live only in api/sk.ts', () => {
    for (const f of files(join(ROOT, 'src')).filter((p) => !p.endsWith('api/sk.ts') && /\.(ts|tsx)$/.test(p))) {
      expect(code(f), f).not.toMatch(/\/market\/(mark-)?klines/)
    }
  })
  it('no second chart engine under screens/train outside chart/ (K1: one wrapper, patterns pass layers)', () => {
    for (const f of files(DIR).filter((p) => !p.includes('/chart/'))) {
      expect(code(f), f).not.toMatch(/createChart\(|lightweight-charts|<canvas/)
    }
  })
  it('the iOS checkout was read (the pins above are measurements, not skips)', () => {
    expect(existsSync(IOS)).toBe(true)
  })
})
