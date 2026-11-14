// X144 (web follow-ups of 576 · X135-w): a quiet coin (LAST TRADE) on the Train chart and on a page opened while it is quiet.
//   G1 the shared «chart last point» (iOS SKGrafikSonNokta.ortak): one-way, real points only; the terminal history's
//      forming candle is never a source.
//   G2 TrainChart: LAST TRADE corner line (the terminal PriceChart's words), no fade; OFFLINE unchanged.
//   G3 the terminal header's big value: no tick yet on a quiet coin → the chart's last real point, dimmed (not «—»);
//      the chart corner reads the same point; no point → «—» (nothing made up).
//   G4 one role, one word: every client-feed reader that writes the OFFLINE feed word writes LAST TRADE too, and no
//      feed-gated «live» state counts a quiet coin as OFFLINE (P12 = P11).
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { closedMinuteSeen, newerSeen, readChartSeen, useChartSeen, writeChartSeen } from '../src/store/chartSeen'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

describe('G1 · the chart’s last real point', () => {
  beforeEach(() => useChartSeen.setState({}, true))

  it('one-way: an older observation never replaces a newer one; an equal moment takes the new price', () => {
    writeChartSeen('SOLUSDT', { price: 140, ts: 2_000 })
    writeChartSeen('SOLUSDT', { price: 139, ts: 1_000 })
    expect(readChartSeen('SOLUSDT')).toEqual({ price: 140, ts: 2_000 })
    writeChartSeen('SOLUSDT', { price: 141, ts: 2_000 })
    expect(readChartSeen('SOLUSDT')).toEqual({ price: 141, ts: 2_000 })
    writeChartSeen('SOLUSDT', { price: 142, ts: 3_000 })
    expect(readChartSeen('SOLUSDT')).toEqual({ price: 142, ts: 3_000 })
  })

  it('nothing made up: null, zero, NaN or a missing moment write nothing; symbols do not mix', () => {
    writeChartSeen('JUPUSDT', null)
    writeChartSeen('JUPUSDT', { price: 0, ts: 5 })
    writeChartSeen('JUPUSDT', { price: Number.NaN, ts: 5 })
    writeChartSeen('JUPUSDT', { price: 0.5, ts: Number.NaN })
    expect(readChartSeen('JUPUSDT')).toBeNull()
    writeChartSeen('BTCUSDT', { price: 90_000, ts: 9 })
    expect(readChartSeen('JUPUSDT')).toBeNull()
  })

  it('newerSeen: the newer wins, equal moment → the second (the tick), invalid → the other or null', () => {
    const a = { price: 1, ts: 10 }
    const b = { price: 2, ts: 20 }
    expect(newerSeen(a, b)).toBe(b)
    expect(newerSeen(b, a)).toBe(b)
    expect(newerSeen({ price: 1, ts: 20 }, b)).toBe(b)
    expect(newerSeen(null, a)).toBe(a)
    expect(newerSeen(a, undefined)).toBe(a)
    expect(newerSeen({ price: 0, ts: 1 }, null)).toBeNull()
  })

  it('terminal history: the forming (last) candle is never a source; the latest closed minute is, at its close', () => {
    const now = 1_800_000_000_000
    const m = Math.floor(now / 60_000) * 60 // the forming minute, in seconds
    const candles = [
      { time: m - 180, close: 10 },
      { time: m - 120, close: 11 },
      { time: m - 60, close: 12 },
      { time: m, close: 13 },
    ]
    expect(closedMinuteSeen(candles, now)).toEqual({ price: 12, ts: m * 1000 })
    expect(closedMinuteSeen([{ time: m, close: 13 }], now)).toBeNull()
    expect(closedMinuteSeen([], now)).toBeNull()
    // X166 case: the cache ends at a candle that was forming when it was filled; its minute has passed now — still not a
    // source (its close is the cache moment's price), the one before it is.
    expect(closedMinuteSeen([{ time: m - 120, close: 11 }, { time: m - 60, close: 12 }], now)).toEqual({ price: 11, ts: (m - 60) * 1000 })
    // A minute not closed yet by this clock is skipped (the cache may run ahead of the device clock).
    expect(closedMinuteSeen([{ time: m - 60, close: 12 }, { time: m, close: 13 }, { time: m + 60, close: 14 }], now)).toEqual({ price: 12, ts: m * 1000 })
  })
})

describe('G2 · TrainChart says LAST TRADE for a quiet coin', () => {
  const src = read('src/screens/train/chart/TrainChart.tsx')

  it('quiet = the spot feed’s lastTrade; the corner line is the terminal chart’s own words with price and age', () => {
    expect(src).toContain("const quiet = !perp && feed === 'lastTrade'")
    expect(src).toContain(
      "else if (quiet && hasCandles) line = shownSeen ? `${t('terminalScreen:feed.lastTrade')} ${t('terminalScreen:chart.offline.lastPrice', { price: fmtPrice(shownSeen.price, lang), age: fmtAgoT(now - shownSeen.ts) })}` : null",
    )
    // The age keeps counting while quiet, as while offline.
    expect(src).toContain('if (!offline && !quiet) return')
    expect(src).toContain('}, [offline, quiet])')
  })

  it('a quiet coin does not fade: the faded veil and the faded colours stay OFFLINE’s alone', () => {
    expect(src).toContain('const colors = candleColors(offline, palette.chart.up')
    expect(src).toContain("{offline && hasCandles && note !== 'signed-out' && <div")
    expect(src).not.toMatch(/candleColors\([^)]*quiet/)
  })

  it('the chart shares its last point (spot only) with the terminal header', () => {
    const i = src.indexOf('if (!perp && r.candles.length) {')
    const j = src.indexOf('writeChartSeen(symbol, seenRef.current.seen)')
    expect(i).toBeGreaterThan(0)
    expect(j).toBeGreaterThan(i)
    expect(j - i).toBeLessThan(400)
  })
})

describe('G3 · a page opened while the coin is quiet', () => {
  it('the terminal history writes its last closed minute', () => {
    const src = read('src/screens/terminal/PriceChart.tsx')
    expect(src).toContain('writeChartSeen(symbol, closedMinuteSeen(candles, Date.now()))')
  })

  it('the chart corner reads the newer of the tick and the chart’s point', () => {
    const src = read('src/screens/terminal/PriceChart.tsx')
    expect(src).toContain('const point = useChartSeen((s) => s[symbol])')
    expect(src).toContain('const quote = newerSeen(point, tick)')
  })

  it('the header’s big value: LAST TRADE → the newer of tick and chart point, dimmed; otherwise the tick alone', () => {
    const src = read('src/screens/Terminal.tsx')
    expect(src).toContain('const live = quiet ? newerSeen(point, tick) : tick')
    expect(src).toContain("${quiet ? 'text-amber-dim' : down ? 'text-ember' : 'text-data'}")
    // Nothing at all → still «—».
    expect(src).toContain("{live ? `$${fmtPrice(live.price, currentLang())}` : '—'}")
  })
})

describe('G4 · one role, one word', () => {
  // Readers of the client's own feed status (useFeedStatus / subscribeFeedStatus). P01 / P05 / LaserYield write OFFLINE
  // from the SERVER's answer (preview fiyatYok · meter null · yield offline), not from this feed: not in this list.
  const FEED_WORD = [
    'src/components/layout/StatusBadge.tsx',
    'src/screens/terminal/MarketList.tsx',
    'src/screens/terminal/PriceChart.tsx',
    'src/screens/train/chart/TrainChart.tsx',
    'src/screens/Arcade.tsx',
  ]

  it('every feed reader that writes the OFFLINE feed word writes LAST TRADE too', () => {
    for (const f of FEED_WORD) {
      const s = read(f)
      expect((s.match(/feed\.offline'/g) ?? []).length, f).toBeGreaterThan(0)
      expect((s.match(/feed\.lastTrade'/g) ?? []).length, f).toBeGreaterThan(0)
    }
  })

  it('P12’s open round counts a quiet coin as a living feed, like P11', () => {
    expect(read('src/screens/train/patterns/tp-sl-tur/P12.tsx')).toContain("feedLive: !live && !offlineAnswer && (feed === 'live' || feed === 'lastTrade')")
    expect(read('src/screens/train/patterns/tp-sl-tur/shared.tsx')).toContain("if (feed === 'live' || feed === 'lastTrade') return <Line>{t('p11.kayitOkunuyor')}</Line>")
  })
})
