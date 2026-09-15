// Live prices from Binance's free public streams, with automatic fallbacks:
// stream.binance.com -> data-stream.binance.vision -> simulated walk (clearly labeled SIM).

export type FeedStatus = 'connecting' | 'live' | 'sim'
export type PriceTick = { symbol: string; price: number; ts: number; status: FeedStatus }
type Listener = (tick: PriceTick) => void

const WS_ENDPOINTS = ['wss://stream.binance.com:9443/stream?streams=', 'wss://data-stream.binance.vision/stream?streams=']
const REST_PRICE = 'https://data-api.binance.vision/api/v3/ticker/price?symbol='
const STALE_MS = 15_000
const RETRY_LIVE_MS = 30_000
const SIM_ANCHORS: Record<string, number> = { BTCUSDT: 100_000, ETHUSDT: 4_000, SOLUSDT: 200, JUPUSDT: 1 }

class SymbolFeed {
  readonly symbol: string
  price = 0
  status: FeedStatus = 'connecting'
  private listeners = new Set<Listener>()
  private ws: WebSocket | null = null
  private endpoint = 0
  private failures = 0
  private lastMessage = 0
  private staleTimer: ReturnType<typeof setInterval> | null = null
  private simTimer: ReturnType<typeof setInterval> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null

  constructor(symbol: string) {
    this.symbol = symbol
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    if (this.price > 0) listener({ symbol: this.symbol, price: this.price, ts: Date.now(), status: this.status })
    if (this.listeners.size === 1) this.start()
    return () => {
      this.listeners.delete(listener)
      if (this.listeners.size === 0) this.stop()
    }
  }

  private emit(price: number, ts: number) {
    this.price = price
    const tick = { symbol: this.symbol, price, ts, status: this.status }
    for (const l of this.listeners) l(tick)
  }

  private start() {
    void this.fetchSnapshot()
    this.connect()
    this.staleTimer = setInterval(() => {
      if (this.status === 'live' && Date.now() - this.lastMessage > STALE_MS) this.goSim()
    }, 2_000)
  }

  private stop() {
    this.ws?.close()
    this.ws = null
    if (this.staleTimer) clearInterval(this.staleTimer)
    if (this.simTimer) clearInterval(this.simTimer)
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.staleTimer = null
    this.simTimer = null
    this.retryTimer = null
    this.status = 'connecting'
  }

  private async fetchSnapshot() {
    try {
      const res = await fetch(REST_PRICE + this.symbol)
      if (!res.ok) return
      const json = (await res.json()) as { price?: string }
      const price = Number(json.price)
      if (price > 0 && this.price === 0) this.emit(price, Date.now())
    } catch {
      // snapshot is optional; the stream or the simulation takes over
    }
  }

  private connect() {
    const url = WS_ENDPOINTS[this.endpoint] + `${this.symbol.toLowerCase()}@aggTrade`
    let ws: WebSocket
    try {
      ws = new WebSocket(url)
    } catch {
      this.onFailure()
      return
    }
    this.ws = ws
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as { data?: { p?: string; T?: number } }
        const price = Number(msg.data?.p)
        if (!(price > 0)) return
        this.lastMessage = Date.now()
        this.failures = 0
        if (this.status !== 'live') {
          this.status = 'live'
          if (this.simTimer) clearInterval(this.simTimer)
          this.simTimer = null
        }
        this.emit(price, msg.data?.T ?? Date.now())
      } catch {
        // ignore malformed frames
      }
    }
    ws.onerror = () => ws.close()
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.ws = null
      if (this.listeners.size > 0) this.onFailure()
    }
  }

  private onFailure() {
    this.failures += 1
    this.endpoint = (this.endpoint + 1) % WS_ENDPOINTS.length
    if (this.failures >= WS_ENDPOINTS.length) {
      this.goSim()
      this.retryTimer = setTimeout(() => {
        this.failures = 0
        this.connect()
      }, RETRY_LIVE_MS)
    } else {
      this.retryTimer = setTimeout(() => this.connect(), 1_000)
    }
  }

  private goSim() {
    if (this.status === 'sim') return
    this.status = 'sim'
    let price = this.price > 0 ? this.price : (SIM_ANCHORS[this.symbol] ?? 100)
    this.simTimer = setInterval(() => {
      price *= 1 + (Math.random() - 0.5) * 0.0006
      this.emit(price, Date.now())
    }, 250)
  }
}

const feeds = new Map<string, SymbolFeed>()

export function subscribePrice(symbol: string, listener: Listener): () => void {
  let feed = feeds.get(symbol)
  if (!feed) {
    feed = new SymbolFeed(symbol)
    feeds.set(symbol, feed)
  }
  return feed.subscribe(listener)
}
