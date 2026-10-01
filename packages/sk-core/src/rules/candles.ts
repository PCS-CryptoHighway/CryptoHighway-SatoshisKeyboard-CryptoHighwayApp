// One-minute candles: the shape every chart, rule and agent reads, and the fold that builds them from ticks.
// Where the ticks and the history come from is the client's business (web: src/sim/candles.ts, game server feed).

export type Candle = { time: number; open: number; high: number; low: number; close: number }

// Folds a trade tick into the current candle, or starts the next one.
export function applyTick(last: Candle | undefined, price: number, tsMs: number): { candle: Candle; isNew: boolean } | null {
  const time = Math.floor(tsMs / 60_000) * 60
  if (!last || time > last.time) return { candle: { time, open: price, high: price, low: price, close: price }, isNew: true }
  if (time < last.time) return null
  return { candle: { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }, isNew: false }
}
