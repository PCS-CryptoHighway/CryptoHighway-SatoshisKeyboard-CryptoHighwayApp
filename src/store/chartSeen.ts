import { create } from 'zustand'

// X144 (iOS `SKGrafikSonNokta.ortak`): the last REAL point a chart has seen, per symbol — a server candle that had surely
// closed (its close + closeTime), or a live tick. A page opened while its coin is quiet (LAST TRADE) has no tick yet: the
// server's price answer leaves a quiet coin out, but the chart's history still holds its last trade. The terminal header
// and the chart's corner line read it then, with its age. Nothing is made up: no history, no tick → nothing.
// One-way (iOS `yaz`): an older observation never replaces a newer one; an equal moment takes the new one.

export type ChartSeen = { price: number; ts: number }

export const useChartSeen = create<Record<string, ChartSeen>>()(() => ({}))

const valid = (s: ChartSeen | null | undefined): s is ChartSeen => s != null && Number.isFinite(s.price) && s.price > 0 && Number.isFinite(s.ts) && s.ts > 0

// The newer of two observations (equal moment → `b`); neither valid → null.
export function newerSeen(a: ChartSeen | null | undefined, b: ChartSeen | null | undefined): ChartSeen | null {
  if (!valid(b)) return valid(a) ? a : null
  if (!valid(a)) return b
  return b.ts >= a.ts ? b : a
}

export function writeChartSeen(symbol: string, seen: ChartSeen | null): void {
  if (!valid(seen)) return
  const prev = useChartSeen.getState()[symbol]
  if (prev && seen.ts < prev.ts) return
  if (prev && prev.ts === seen.ts && prev.price === seen.price) return
  useChartSeen.setState({ [symbol]: { price: seen.price, ts: seen.ts } })
}

export const readChartSeen = (symbol: string): ChartSeen | null => useChartSeen.getState()[symbol] ?? null

// Terminal history (1m candles without closeTime): the answer's LAST candle is the forming one and never a source
// (X166 rule); of the rest, the latest whose minute had closed (time + 60 s ≤ now).
export function closedMinuteSeen(candles: ReadonlyArray<{ time: number; close: number }>, nowMs: number): ChartSeen | null {
  for (let i = candles.length - 2; i >= 0; i--) {
    const closeMs = (candles[i]!.time + 60) * 1000
    if (closeMs <= nowMs) return { price: candles[i]!.close, ts: closeMs }
  }
  return null
}
