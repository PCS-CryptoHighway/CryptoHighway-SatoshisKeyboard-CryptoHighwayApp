import { apiGet, inData } from './client'
import { onFrame } from './ws'

// The game server is the only price source. The browser never calls an exchange directly.
//   GET  /market/prices           one snapshot of every price the server carries, polled once a second
//   GET  /market/chart?interval=  [ms, price] history: '1s' (last minutes) and '1m' (last hours)
//   WS   market:price_update      pushed prices on the game socket (api/ws.ts), once the player is signed in
// When the server does not answer, nothing is invented: the feed reports OFFLINE.

export type ServerPrices = Record<string, number>
export type ChartPoint = [number, number]
// `partial`: a socket frame carries only the coins that traded since the last flush (Server binance.service
// flushPricesToRedis, 500 ms, "only if a new trade came"): a coin missing from it is quiet, not unknown. A poll answer is
// the server's whole snapshot: a coin missing from it has no source on the server.
type PricesListener = (prices: ServerPrices | null, partial: boolean) => void

export { API_BASE } from './config'

export const POLL_MS = 1_000

// 'BTCUSDT' -> 'BTC'. Symbols the server does not carry (SIM:…) have no coin.
export function coinOf(symbol: string): string | null {
  if (symbol.includes(':')) return null
  const m = /^([A-Z0-9]+?)(USDT|USDC|USD)$/.exec(symbol)
  return m ? m[1] : null
}

function pricesOf(data: unknown): ServerPrices | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const out: ServerPrices = {}
  for (const [coin, v] of Object.entries(data)) {
    const n = Number(v)
    if (n > 0) out[coin] = n
  }
  return out
}

function chartOf(data: unknown): ChartPoint[] | null {
  if (!Array.isArray(data)) return null
  const out: ChartPoint[] = []
  for (const row of data) {
    if (!Array.isArray(row)) continue
    const ts = Number(row[0])
    const price = Number(row[1])
    if (ts > 0 && price > 0) out.push([ts, price])
  }
  return out.sort((a, b) => a[0] - b[0])
}

export async function fetchPrices(signal?: AbortSignal): Promise<ServerPrices | null> {
  const res = await apiGet('/market/prices', inData(pricesOf), { signal })
  return res.ok ? res.data : null
}

export async function fetchChart(coin: string, interval: '1s' | '1m' | '1h', signal?: AbortSignal): Promise<ChartPoint[] | null> {
  const res = await apiGet(`/market/chart?symbol=${encodeURIComponent(coin)}&interval=${interval}`, inData(chartOf), { signal })
  return res.ok ? res.data : null
}

// One shared stream of server prices: a poll every second, or pushed frames while the game socket is open.
// Every listener hears each snapshot; null means the server did not answer.
const listeners = new Set<PricesListener>()
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight = false
let stopFrames: (() => void) | null = null
let lastPushAt = 0

function broadcast(prices: ServerPrices | null, partial = false) {
  for (const l of listeners) l(prices, partial)
}

async function pollOnce() {
  // The socket already delivers; polling resumes the moment it goes quiet.
  if (Date.now() - lastPushAt < POLL_MS * 2) return
  if (inFlight) return
  inFlight = true
  try {
    const prices = await fetchPrices()
    if (listeners.size > 0) broadcast(prices)
  } finally {
    inFlight = false
  }
}

function start() {
  void pollOnce()
  pollTimer = setInterval(() => void pollOnce(), POLL_MS)
  // Pushed to every open socket, no topic needed (Server wssOnline.ts, MARKET_PRICE_UPDATE_CHANNEL fan-out).
  stopFrames = onFrame('market:price_update', (payload) => {
    const prices = pricesFromPayload(payload)
    if (!prices) return
    lastPushAt = Date.now()
    broadcast(prices, true)
  })
}

function stop() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
  stopFrames?.()
  stopFrames = null
  lastPushAt = 0
}

export function subscribeServerPrices(listener: PricesListener): () => void {
  listeners.add(listener)
  if (listeners.size === 1) start()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) stop()
  }
}

// The payload of a market:price_update frame: { prices: { BTC: 84500.5, … } }.
export function pricesFromPayload(payload: unknown): ServerPrices | null {
  const prices = payload && typeof payload === 'object' ? (payload as { prices?: unknown }).prices : null
  const out = pricesOf(prices)
  return out && Object.keys(out).length > 0 ? out : null
}

// Parses one whole socket frame; only market:price_update carries prices.
export function pricesFromFrame(raw: string): ServerPrices | null {
  try {
    const msg = JSON.parse(raw) as { type?: unknown; payload?: unknown }
    return msg.type === 'market:price_update' ? pricesFromPayload(msg.payload) : null
  } catch {
    return null
  }
}
