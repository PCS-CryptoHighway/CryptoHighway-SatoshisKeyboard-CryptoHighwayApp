import { createRng } from '../core/rng'

// One-minute candles: history from Binance's public klines, then built live from trade ticks.

export type Candle = { time: number; open: number; high: number; low: number; close: number }

const KLINES = 'https://data-api.binance.vision/api/v3/klines'

export async function fetchCandles(symbol: string, limit = 300, signal?: AbortSignal): Promise<Candle[] | null> {
  try {
    const res = await fetch(`${KLINES}?symbol=${symbol}&interval=1m&limit=${limit}`, { signal })
    if (!res.ok) return null
    const rows = (await res.json()) as Array<[number, string, string, string, string]>
    return rows.map(([t, o, h, l, c]) => ({ time: Math.floor(t / 1000), open: +o, high: +h, low: +l, close: +c }))
  } catch {
    return null
  }
}

// Closed rounds straight from Binance klines: a round went up when its candle closed above its open.
export async function fetchRoundResults(symbol: string, interval: '1m' | '5m' | '15m', limit: number, now: number, signal?: AbortSignal): Promise<Array<{ closeAt: number; result: 'up' | 'down' | 'flat' }> | null> {
  try {
    const res = await fetch(`${KLINES}?symbol=${symbol}&interval=${interval}&limit=${limit + 1}`, { signal })
    if (!res.ok) return null
    const rows = (await res.json()) as Array<[number, string, string, string, string, string, number]>
    return rows
      .filter((r) => r[6] < now)
      .slice(-limit)
      .map((r) => ({ closeAt: r[6] + 1, result: +r[4] > +r[1] ? 'up' : +r[4] < +r[1] ? 'down' : 'flat' }))
  } catch {
    return null
  }
}

// Folds a trade tick into the current candle, or starts the next one.
export function applyTick(last: Candle | undefined, price: number, tsMs: number): { candle: Candle; isNew: boolean } | null {
  const time = Math.floor(tsMs / 60_000) * 60
  if (!last || time > last.time) return { candle: { time, open: price, high: price, low: price, close: price }, isNew: true }
  if (time < last.time) return null
  return { candle: { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }, isNew: false }
}

// History for SIM mode, walking backwards from the current price.
export function simCandles(lastPrice: number, count: number, endMs: number, seed: string): Candle[] {
  const rng = createRng(`${seed}:candles`)
  const end = Math.floor(endMs / 60_000) * 60
  const out: Candle[] = []
  let close = lastPrice
  for (let i = 0; i < count; i++) {
    const open = close * (1 + rng.normal() * 0.0012)
    const high = Math.max(open, close) * (1 + Math.abs(rng.normal()) * 0.0006)
    const low = Math.min(open, close) * (1 - Math.abs(rng.normal()) * 0.0006)
    out.push({ time: end - i * 60, open, high, low, close })
    close = open
  }
  return out.reverse()
}
