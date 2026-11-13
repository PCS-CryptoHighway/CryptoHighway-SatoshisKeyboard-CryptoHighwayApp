// X169 · web TrainChart: a run chart read from the server's start moment (`startMs`, P06) takes the live tick only while
// "now" is inside its window [startMs, startMs + candleCount × interval). Before: a campaign whose start is in the past
// (a fixture, or a run long over) got today's tick appended as a new candle at the right edge — a vertical drop from the
// run's last close to today's price (W-11 kare 3; X167 side finding). The last-N chart (no `startMs`, every other lesson)
// is today's market by definition: its tick rule is unchanged.
//   C1 the gate (pure, sunum.ts): inside / before / after the window; no startMs → always; bad input → closed.
//   C2 the real (today's) run: a run started minutes ago widens the forming candle and opens the next one exactly as
//      `tick` alone did (the iOS-pinned rule) — the gate changes nothing there.
//   C3 the past run: the tick neither widens nor appends; the candles stay the server's.
//   C4 the wiring: both TrainChart tick paths (spot feed · perp mark) ask the gate before `tick`.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { liveTickOpen, tick, type Candle } from '../src/screens/train/chart/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const MIN = 60
// A fixed clock: the test owns its moments, the wall clock is never read.
const NOW = 1_763_020_800 // a 1m boundary
const candle = (openSec: number, close: number): Candle => ({ time: openSec, open: close, high: close, low: close, close, volume: 3, closeTime: openSec + MIN - 0.001 })
// What TrainChart's `apply` does, with the gate: the gate first, then the iOS tick rule.
const applyTick = (candles: Candle[], price: number, nowSec: number, startMs: number | null, count: number, iv: number) => {
  if (!liveTickOpen(nowSec, startMs, count, iv)) return { kind: 'none' as const, candles }
  const last = candles[candles.length - 1] ?? null
  const r = tick(last, price, nowSec, iv)
  if (r.kind === 'none') return { kind: r.kind, candles }
  if (r.kind === 'update') return { kind: r.kind, candles: [...candles.slice(0, -1), r.candle] }
  return { kind: r.kind, candles: [...candles, r.candle].slice(-count) }
}

describe('C1 the gate', () => {
  const start = (NOW - 10 * MIN) * 1000
  it('no startMs (the last-N chart): always open', () => {
    expect(liveTickOpen(NOW, null, 40, MIN)).toBe(true)
    expect(liveTickOpen(NOW + 1e9, null, 40, MIN)).toBe(true)
  })
  it('inside the window: open (its first second and its last second)', () => {
    expect(liveTickOpen(NOW, start, 500, MIN)).toBe(true)
    expect(liveTickOpen(start / 1000, start, 500, MIN)).toBe(true)
    expect(liveTickOpen(start / 1000 + 500 * MIN - 1, start, 500, MIN)).toBe(true)
  })
  it('at or past the window end, or before its start: closed', () => {
    expect(liveTickOpen(start / 1000 + 500 * MIN, start, 500, MIN)).toBe(false)
    expect(liveTickOpen(start / 1000 + 500 * MIN + 86_400 * 3, start, 500, MIN)).toBe(false)
    expect(liveTickOpen(start / 1000 - 1, start, 500, MIN)).toBe(false)
  })
  it('a window it cannot measure is closed (not finite, no interval, no candles)', () => {
    expect(liveTickOpen(NOW, Number.NaN, 500, MIN)).toBe(false)
    expect(liveTickOpen(NOW, start, 500, 0)).toBe(false)
    expect(liveTickOpen(NOW, start, 0, MIN)).toBe(false)
    expect(liveTickOpen(Number.NaN, start, 500, MIN)).toBe(false)
  })
})

describe("C2 today's run: the tick behaves exactly as before", () => {
  const startSec = NOW - 3 * MIN
  const run = [candle(startSec, 100), candle(startSec + MIN, 101), candle(startSec + 2 * MIN, 102)]
  it('inside the forming candle: widened, same as tick alone', () => {
    const r = applyTick(run, 103, NOW - 30, startSec * 1000, 500, MIN)
    expect(r.kind).toBe('update')
    expect(r.candles).toEqual([...run.slice(0, -1), (tick(run[2]!, 103, NOW - 30, MIN) as { candle: Candle }).candle])
    expect(r.candles.at(-1)).toMatchObject({ time: startSec + 2 * MIN, high: 103, close: 103, volume: 3 })
  })
  it('the next interval: a new candle at its own open, same as tick alone', () => {
    const r = applyTick(run, 99, NOW + 5, startSec * 1000, 500, MIN)
    expect(r.kind).toBe('new')
    expect(r.candles).toHaveLength(4)
    expect(r.candles.at(-1)).toEqual((tick(run[2]!, 99, NOW + 5, MIN) as { candle: Candle }).candle)
    expect(r.candles.at(-1)).toMatchObject({ time: NOW, open: 99, close: 99, volume: 0 })
  })
  it('the last-N chart (no startMs) is untouched: same as tick alone', () => {
    const r = applyTick(run, 99, NOW + 5, null, 40, MIN)
    expect(r.kind).toBe('new')
    expect(r.candles.at(-1)).toEqual((tick(run[2]!, 99, NOW + 5, MIN) as { candle: Candle }).candle)
  })
})

describe('C3 a past run: no candle of today', () => {
  // A run that started 3 days ago at 1m: its 500-candle window ended long before NOW.
  const startSec = NOW - 3 * 86_400
  const run = Array.from({ length: 500 }, (_, i) => candle(startSec + i * MIN, 100 + (i % 7)))
  it('without the gate the iOS tick rule would open a candle at today (the vertical drop)', () => {
    const r = tick(run[499]!, 50, NOW, MIN)
    expect(r.kind).toBe('new')
    expect((r as { candle: Candle }).candle.time).toBe(NOW)
  })
  it('with the gate: nothing written, the candles stay the server’s', () => {
    const r = applyTick(run, 50, NOW, startSec * 1000, 500, MIN)
    expect(r.kind).toBe('none')
    expect(r.candles).toBe(run)
    expect(r.candles.at(-1)!.time).toBe(startSec + 499 * MIN)
  })
  it('a short past run (still under 500 candles read) is closed by the window too, not by the candle count', () => {
    const short = run.slice(0, 12)
    expect(applyTick(short, 50, NOW, startSec * 1000, 500, MIN).kind).toBe('none')
  })
})

describe('C4 the wiring (TrainChart.tsx)', () => {
  const src = readFileSync(join(ROOT, 'src/screens/train/chart/TrainChart.tsx'), 'utf8')
  it('both tick paths ask the gate before tick()', () => {
    const gated = src.match(/if \(!liveTickOpen\(nowSec, startMs, candleCount, intervalSec\)\) return\n\s*const last = candlesRef\.current\[candlesRef\.current\.length - 1\] \?\? null\n\s*const r = tick\(last, (price|perpLive), nowSec, intervalSec\)/g) ?? []
    expect(gated).toHaveLength(2)
    expect(src.match(/tick\(last, /g)).toHaveLength(2)
  })
  it('the spot path re-subscribes when the window changes', () => {
    expect(src).toMatch(/\}, \[active, key, symbol, intervalSec, perp, candleCount, startMs\]\)/)
  })
})
