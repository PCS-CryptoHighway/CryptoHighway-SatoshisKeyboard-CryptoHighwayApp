import { coinOf, subscribeServerPrices, type ServerPrices } from '../api/priceFeed'

// Live prices from the game server (api/priceFeed.ts). No exchange is called from the browser.
// OFFLINE is honest: when the server is unreachable, or does not carry the symbol, no price moves.
// Symbols starting with SIM: have no source and are always OFFLINE.
// LAST TRADE (X135, iOS SKTerminalTazelik.hal): the server still delivers prices, but this coin has not traded for its
// threshold. The server writes a socket frame only for coins that traded (binance.service, 500 ms flush), so a quiet SOL
// is not a lost connection. It is not LIVE either: every money path that wants LIVE stays shut (the server refuses at the
// same 5 s, 409).

export type FeedStatus = 'connecting' | 'live' | 'lastTrade' | 'offline'
export type PriceTick = { symbol: string; price: number; ts: number; status: FeedStatus }
type Listener = (tick: PriceTick) => void
type StatusListener = (status: FeedStatus) => void

// No fresh server price for this long means OFFLINE. Per coin since the server measured each coin's real trade gaps
// (Server `sk-coin` `COIN_TAZE_MS`, `tools/kaynak-izi/coin-tazelik-olcum.json`: threshold = max(5 s, p99 trade gap rounded up to a second)):
// BTC/ETH/SOL 5 s · JUP 39 s · PAXG 33 s. With 5 s for all, a quiet JUP or PAXG minute showed OFFLINE while the
// server still priced it. Here the clock is "since the server last carried the coin"; beyond it, OFFLINE (no stand-in).
export const STALE_MS = 5_000
export const COIN_STALE_MS: Readonly<Record<string, number>> = { BTC: 5_000, ETH: 5_000, SOL: 5_000, JUP: 39_000, PAXG: 33_000 }
export const staleMsOf = (coin: string | null): number => (coin ? (COIN_STALE_MS[coin] ?? STALE_MS) : STALE_MS)
const CHECK_MS = 1_000

// The server's price flow is alive while any coin's prices reached the browser within 5 s (socket frame or poll answer).
// Server binance.service `wsSessizMi` drops its own exchange socket after the same 5 s of silence: one number both sides.
export const FLOW_STALE_MS = 5_000
export const flowAlive = (flowAgeMs: number | null): boolean => flowAgeMs != null && flowAgeMs <= FLOW_STALE_MS

// The pure state. coinAgeMs: since this coin's last server price (null = none yet) · waitedMs: since the feed started ·
// staleMs: the coin's own threshold · flowAgeMs: since the server last delivered any prices (null = never).
// Thresholds are inclusive: at exactly staleMs the coin is still LIVE, at exactly FLOW_STALE_MS the flow is still alive.
export function feedStatusOf(o: { coinAgeMs: number | null; waitedMs: number; staleMs: number; flowAgeMs: number | null }): FeedStatus {
  const waiting = o.coinAgeMs == null && o.waitedMs <= o.staleMs
  if (!flowAlive(o.flowAgeMs)) return waiting ? 'connecting' : 'offline'
  if (o.coinAgeMs != null && o.coinAgeMs <= o.staleMs) return 'live'
  return waiting ? 'connecting' : 'lastTrade'
}

// Every feed hears every server answer, so the flow's last moment is kept once for all of them. It is forgotten when the
// last feed stops: an answer heard before nobody listened says nothing about the flow now.
let lastFlowAt = 0
let flowFeeds = 0
const flowAgeMs = (now: number): number | null => (lastFlowAt > 0 ? now - lastFlowAt : null)

class SymbolFeed {
  readonly symbol: string
  readonly coin: string | null
  price = 0
  ts = 0
  status: FeedStatus = 'connecting'
  private listeners = new Set<Listener>()
  private statusListeners = new Set<StatusListener>()
  private stopServer: (() => void) | null = null
  private checkTimer: ReturnType<typeof setInterval> | null = null
  private startedAt = 0
  private lastOk = 0
  // The server's whole snapshot came without this coin. A coin the server announces (COIN_STALE_MS) or priced before:
  // dropped as quiet (below), LAST TRADE while the flow lives. Any other: it has no source, OFFLINE whatever the flow.
  private noSource = false
  private serverQuiet = false

  constructor(symbol: string) {
    this.symbol = symbol
    this.coin = coinOf(symbol)
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    if (this.price > 0) listener({ symbol: this.symbol, price: this.price, ts: this.ts, status: this.status })
    this.retain()
    return () => {
      this.listeners.delete(listener)
      this.release()
    }
  }

  subscribeStatus(listener: StatusListener): () => void {
    // Start first, then report: the listener hears the state once, not the start-up change as well.
    this.retain(1)
    this.statusListeners.add(listener)
    listener(this.status)
    return () => {
      this.statusListeners.delete(listener)
      this.release()
    }
  }

  private retain(joining = 0) {
    if (this.listeners.size + this.statusListeners.size + joining === 1) this.start()
  }

  private release() {
    if (this.listeners.size + this.statusListeners.size === 0) this.stop()
  }

  private setStatus(next: FeedStatus) {
    if (this.status === next) return
    this.status = next
    for (const l of this.statusListeners) l(next)
    // Price listeners learn the change with the last real price and its own time: nothing new is drawn.
    if (this.price > 0) this.emit()
  }

  private emit() {
    const tick = { symbol: this.symbol, price: this.price, ts: this.ts, status: this.status }
    for (const l of this.listeners) l(tick)
  }

  private start() {
    this.startedAt = Date.now()
    if (!this.coin) {
      this.setStatus('offline')
      return
    }
    flowFeeds += 1
    this.stopServer = subscribeServerPrices((prices, partial) => this.onPrices(prices, partial))
    this.checkTimer = setInterval(() => this.check(), CHECK_MS)
  }

  private stop() {
    if (this.stopServer) {
      flowFeeds -= 1
      if (flowFeeds === 0) lastFlowAt = 0
    }
    this.stopServer?.()
    this.stopServer = null
    if (this.checkTimer) clearInterval(this.checkTimer)
    this.checkTimer = null
    this.status = 'connecting'
  }

  private onPrices(prices: ServerPrices | null, partial = false) {
    const now = Date.now()
    if (prices) lastFlowAt = now
    const price = prices && this.coin ? prices[this.coin] : undefined
    if (price === undefined) {
      // A socket frame without the coin only says it did not trade since the last flush; the coin's own threshold
      // decides (check()). The server's whole snapshot without it: a coin it priced before was left out because its last
      // trade is past the server's own threshold (Server market.service getPrices, sk-coin COIN_TAZE_MS) — quiet, the
      // poll path's LAST TRADE (576, measured: a quiet JUP read OFFLINE, also on a page opened during its silence, so
      // a coin the server announces counts even before its first price). Any other coin has no source on the server.
      if (prices && !partial) {
        if (this.lastOk || (this.coin != null && this.coin in COIN_STALE_MS)) {
          this.serverQuiet = true
          this.setStatus('lastTrade')
        } else {
          this.noSource = true
          this.setStatus('offline')
        }
      }
      return
    }
    this.noSource = false
    this.serverQuiet = false
    this.lastOk = now
    const moved = price !== this.price
    this.price = price
    this.ts = now
    if (this.status !== 'live') this.setStatus('live')
    else if (moved) this.emit()
  }

  private check() {
    if (this.noSource) return
    const now = Date.now()
    if (this.serverQuiet) {
      this.setStatus(flowAlive(flowAgeMs(now)) ? 'lastTrade' : 'offline')
      return
    }
    this.setStatus(feedStatusOf({ coinAgeMs: this.lastOk ? now - this.lastOk : null, waitedMs: now - this.startedAt, staleMs: staleMsOf(this.coin), flowAgeMs: flowAgeMs(now) }))
  }
}

const feeds = new Map<string, SymbolFeed>()

function feedFor(symbol: string): SymbolFeed {
  let feed = feeds.get(symbol)
  if (!feed) {
    feed = new SymbolFeed(symbol)
    feeds.set(symbol, feed)
  }
  return feed
}

export function subscribePrice(symbol: string, listener: Listener): () => void {
  return feedFor(symbol).subscribe(listener)
}

// Status alone, for symbols that may never get a price (OFFLINE from the start).
export function subscribeFeedStatus(symbol: string, listener: StatusListener): () => void {
  return feedFor(symbol).subscribeStatus(listener)
}
