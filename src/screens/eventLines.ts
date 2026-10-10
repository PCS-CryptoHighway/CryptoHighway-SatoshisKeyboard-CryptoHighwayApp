import { CRYPTO_LINES, cryptoMarket, dayWindow, type EventMarket, type EventWindow } from '@ch/sk-core/rules/events'
import type { ServerEventMarket } from '../api/sk'

type Pair = (typeof CRYPTO_LINES)[number]['symbol']

// A coin's line window (Web Blok 200): the game server's own times when it answered with that coin's open or locked
// market (GET /sk/events: openAt · lockAt · resolvesAt), else the Server rule computed here (sk-core dayWindow =
// sk-etkinlik `gununPiyasasi`).
export function lineWindow(pair: string, now: number, server: readonly ServerEventMarket[] | null | undefined): EventWindow {
  for (const m of server ?? []) {
    if (m.pair !== pair || (m.status !== 'OPEN' && m.status !== 'LOCKED')) continue
    const w = { openAt: Date.parse(m.openAt), lockAt: Date.parse(m.lockAt), resolvesAt: Date.parse(m.resolvesAt) }
    if (Number.isFinite(w.openAt) && Number.isFinite(w.lockAt) && Number.isFinite(w.resolvesAt) && w.resolvesAt > now) return w
  }
  return dayWindow(now)
}

// The line to list for a coin now, or null. Server `piyasalariKur`: one line per UTC day, and none once that day's
// entries have closed (the next one opens at 00:00 UTC). A line the presenter panel settled early lists the next day's.
export function lineToList(symbol: Pair, price: number, now: number, known: ReadonlySet<string>, server: readonly ServerEventMarket[] | null | undefined): EventMarket | null {
  const today = cryptoMarket(symbol, price, now, lineWindow(symbol, now, server))
  if (known.has(today.id)) return cryptoMarket(symbol, price, now, dayWindow(now, 1))
  return now < (today.locksAt ?? today.closesAt) ? today : null
}
