import { coinOf, fetchChart, type ChartPoint } from '../api/priceFeed'

// One-minute candles: history from the game server's price record, then built live from price ticks.
// The server keeps prices, not candles: minutes with second-level prices get their real high and low;
// older minutes hold one price, so their candle opens at the previous minute's close.

export type Candle = { time: number; open: number; high: number; low: number; close: number }

// Folds [ms, price] points into one-minute candles. Pure; exported for tests.
export function candlesFromPoints(minutePoints: readonly ChartPoint[], secondPoints: readonly ChartPoint[]): Candle[] {
  const firstSecond = secondPoints.length > 0 ? Math.floor(secondPoints[0][0] / 60_000) * 60 : Infinity
  const points = [...minutePoints.filter(([ts]) => Math.floor(ts / 60_000) * 60 < firstSecond), ...secondPoints].sort((a, b) => a[0] - b[0])
  const out: Candle[] = []
  let last: Candle | undefined
  for (const [ts, price] of points) {
    const next = applyTick(last, price, ts)
    if (!next) continue
    if (next.isNew) {
      // A minute opens where the previous one closed: the price did not jump in between.
      const open = last ? last.close : price
      next.candle = { ...next.candle, open, high: Math.max(open, price), low: Math.min(open, price) }
      out.push(next.candle)
    } else {
      out[out.length - 1] = next.candle
    }
    last = next.candle
  }
  return out
}

export async function fetchCandles(symbol: string, limit = 300, signal?: AbortSignal): Promise<Candle[] | null> {
  const coin = coinOf(symbol)
  if (!coin) return null
  const [minutes, seconds] = await Promise.all([fetchChart(coin, '1m', signal), fetchChart(coin, '1s', signal)])
  if (!minutes && !seconds) return null
  const candles = candlesFromPoints(minutes ?? [], seconds ?? [])
  return candles.length > 0 ? candles.slice(-limit) : null
}

// Closed rounds from the same record: a round went up when its last minute closed above its first minute's open.
// A round is counted only when every minute of it is on record.
export function roundResultsFromCandles(
  candles: readonly Candle[],
  interval: '1m' | '5m' | '15m',
  limit: number,
  now: number,
): Array<{ closeAt: number; result: 'up' | 'down' | 'flat' }> {
  const size = interval === '1m' ? 60 : interval === '5m' ? 300 : 900
  const buckets = new Map<number, Candle[]>()
  for (const c of candles) {
    const start = Math.floor(c.time / size) * size
    const list = buckets.get(start)
    if (list) list.push(c)
    else buckets.set(start, [c])
  }
  const out: Array<{ closeAt: number; result: 'up' | 'down' | 'flat' }> = []
  for (const [start, list] of [...buckets].sort((a, b) => a[0] - b[0])) {
    const closeAt = (start + size) * 1000
    if (closeAt > now || list.length !== size / 60) continue
    const open = list[0].open
    const close = list[list.length - 1].close
    out.push({ closeAt, result: close > open ? 'up' : close < open ? 'down' : 'flat' })
  }
  return out.slice(-limit)
}

export async function fetchRoundResults(symbol: string, interval: '1m' | '5m' | '15m', limit: number, now: number, signal?: AbortSignal): Promise<Array<{ closeAt: number; result: 'up' | 'down' | 'flat' }> | null> {
  const candles = await fetchCandles(symbol, 1_000, signal)
  if (!candles) return null
  return roundResultsFromCandles(candles, interval, limit, now)
}

// Folds a trade tick into the current candle, or starts the next one.
export function applyTick(last: Candle | undefined, price: number, tsMs: number): { candle: Candle; isNew: boolean } | null {
  const time = Math.floor(tsMs / 60_000) * 60
  if (!last || time > last.time) return { candle: { time, open: price, high: price, low: price, close: price }, isNew: true }
  if (time < last.time) return null
  return { candle: { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }, isNew: false }
}
