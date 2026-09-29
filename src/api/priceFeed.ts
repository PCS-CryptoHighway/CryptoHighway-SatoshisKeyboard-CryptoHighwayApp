// The game server is the only price source. The browser never calls an exchange directly.
//   GET  /market/prices           one snapshot of every price the server carries, polled once a second
//   GET  /market/chart?interval=  [ms, price] history: '1s' (last minutes) and '1m' (last hours)
//   WS   market:price_update      pushed prices, once a signed-in token exists (setPriceStreamToken)
// When the server does not answer, nothing is invented: the feed reports OFFLINE.

export type ServerPrices = Record<string, number>
export type ChartPoint = [number, number]
type PricesListener = (prices: ServerPrices | null) => void

// Dev: Vite proxies /sk-api to the local server. A deployed build sets VITE_SK_API_BASE.
export const API_BASE: string = (import.meta.env?.VITE_SK_API_BASE as string | undefined) ?? '/sk-api'

export const POLL_MS = 1_000
const REQUEST_TIMEOUT_MS = 4_000

// 'BTCUSDT' -> 'BTC'. Symbols the server does not carry (SIM:…) have no coin.
export function coinOf(symbol: string): string | null {
  if (symbol.includes(':')) return null
  const m = /^([A-Z0-9]+?)(USDT|USDC|USD)$/.exec(symbol)
  return m ? m[1] : null
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS)
  const onAbort = () => timeout.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(`${API_BASE}${path}`, { signal: timeout.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const body = (await res.json()) as { data?: T }
    return body.data ?? null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

export async function fetchPrices(signal?: AbortSignal): Promise<ServerPrices | null> {
  const data = await getJson<Record<string, unknown>>('/market/prices', signal)
  if (!data || typeof data !== 'object') return null
  const out: ServerPrices = {}
  for (const [coin, v] of Object.entries(data)) {
    const n = Number(v)
    if (n > 0) out[coin] = n
  }
  return out
}

export async function fetchChart(coin: string, interval: '1s' | '1m' | '1h', signal?: AbortSignal): Promise<ChartPoint[] | null> {
  const data = await getJson<unknown[]>(`/market/chart?symbol=${encodeURIComponent(coin)}&interval=${interval}`, signal)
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

// One shared stream of server prices: a poll every second, or pushed frames while the socket is open.
// Every listener hears each snapshot; null means the server did not answer.
const listeners = new Set<PricesListener>()
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight = false
let socket: WebSocket | null = null
let token: string | null = null
let lastPushAt = 0

function broadcast(prices: ServerPrices | null) {
  for (const l of listeners) l(prices)
}

async function pollOnce() {
  // A live socket already delivers; polling resumes the moment it goes quiet.
  if (socket && Date.now() - lastPushAt < POLL_MS * 2) return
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
  openSocket()
}

function stop() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
  closeSocket()
}

export function subscribeServerPrices(listener: PricesListener): () => void {
  listeners.add(listener)
  if (listeners.size === 1) start()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) stop()
  }
}

function socketUrl(t: string): string {
  const base = new URL(API_BASE, typeof location !== 'undefined' ? location.href : 'http://localhost/')
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  base.search = `?token=${encodeURIComponent(t)}`
  return base.toString()
}

// Parses one socket frame; only market:price_update carries prices.
export function pricesFromFrame(raw: string): ServerPrices | null {
  try {
    const msg = JSON.parse(raw) as { type?: string; payload?: { prices?: Record<string, unknown> } }
    if (msg.type !== 'market:price_update' || !msg.payload?.prices) return null
    const out: ServerPrices = {}
    for (const [coin, v] of Object.entries(msg.payload.prices)) {
      const n = Number(v)
      if (n > 0) out[coin] = n
    }
    return Object.keys(out).length > 0 ? out : null
  } catch {
    return null
  }
}

function openSocket() {
  if (!token || socket || listeners.size === 0 || typeof WebSocket === 'undefined') return
  let ws: WebSocket
  try {
    ws = new WebSocket(socketUrl(token))
  } catch {
    return
  }
  socket = ws
  ws.onmessage = (event) => {
    const prices = pricesFromFrame(String(event.data))
    if (!prices) return
    lastPushAt = Date.now()
    broadcast(prices)
  }
  ws.onerror = () => ws.close()
  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    lastPushAt = 0
    // Polling carries on; the socket is retried while someone still listens.
    setTimeout(openSocket, 5_000)
  }
}

function closeSocket() {
  const ws = socket
  socket = null
  lastPushAt = 0
  ws?.close()
}

// The server's socket needs a signed-in token; without one the feed polls.
export function setPriceStreamToken(next: string | null) {
  if (next === token) return
  token = next
  closeSocket()
  openSocket()
}
