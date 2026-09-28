import { useEffect } from 'react'
import { create } from 'zustand'
import { subscribeFeedStatus, subscribePrice, type FeedStatus } from '../sim/prices'

// Live quotes for every watched symbol, coalesced to one store update per frame.
// `status` is kept apart from quotes: a symbol can be OFFLINE before it ever had a price.

export type Quote = { price: number; prev: number; ts: number; status: FeedStatus }

export const usePrices = create<{ quotes: Record<string, Quote>; status: Record<string, FeedStatus> }>()(() => ({ quotes: {}, status: {} }))

const watchers = new Map<string, { count: number; stop: () => void }>()
const pending = new Map<string, Quote>()
let scheduled = false

function flush() {
  scheduled = false
  if (pending.size === 0) return
  const quotes = { ...usePrices.getState().quotes }
  for (const [symbol, q] of pending) quotes[symbol] = q
  pending.clear()
  usePrices.setState({ quotes })
}

// Next frame while the page paints; a timer keeps prices and triggers moving when frames pause.
function schedule() {
  if (scheduled) return
  scheduled = true
  const run = () => {
    if (scheduled) flush()
  }
  if (!document.hidden) requestAnimationFrame(run)
  window.setTimeout(run, document.hidden ? 250 : 50)
}

export function watchSymbol(symbol: string): () => void {
  const existing = watchers.get(symbol)
  if (existing) {
    existing.count += 1
  } else {
    const stopPrice = subscribePrice(symbol, (tick) => {
      const before = pending.get(symbol) ?? usePrices.getState().quotes[symbol]
      const prev = before && before.price !== tick.price ? before.price : (before?.prev ?? tick.price)
      pending.set(symbol, { price: tick.price, prev, ts: tick.ts, status: tick.status })
      schedule()
    })
    const stopStatus = subscribeFeedStatus(symbol, (status) => {
      if (usePrices.getState().status[symbol] === status) return
      usePrices.setState((s) => ({ status: { ...s.status, [symbol]: status } }))
    })
    watchers.set(symbol, {
      count: 1,
      stop: () => {
        stopPrice()
        stopStatus()
      },
    })
  }
  let released = false
  return () => {
    if (released) return
    released = true
    const w = watchers.get(symbol)
    if (!w) return
    w.count -= 1
    if (w.count <= 0) {
      w.stop()
      watchers.delete(symbol)
    }
  }
}

export function getQuote(symbol: string): Quote | undefined {
  return usePrices.getState().quotes[symbol]
}

export function useQuote(symbol: string): Quote | undefined {
  return usePrices((s) => s.quotes[symbol])
}

export function useFeedStatus(symbol: string): FeedStatus {
  return usePrices((s) => s.status[symbol] ?? 'connecting')
}

export function useWatchSymbols(symbols: readonly string[]) {
  const key = symbols.join(',')
  useEffect(() => {
    const stops = key
      .split(',')
      .filter(Boolean)
      .map((s) => watchSymbol(s))
    return () => stops.forEach((stop) => stop())
  }, [key])
}
