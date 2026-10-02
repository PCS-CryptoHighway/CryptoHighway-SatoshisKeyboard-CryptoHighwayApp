import { apiGet, apiPost, inData, type Parse } from './client'

// COINS on the web: the coin markets and the LIVE PRICE DESK (DERSLER KARAR 27 (a): a player's first coin comes only
// from a desk trade — the system buys or sells at the live Binance tick, outside the order book, 0.1 % fee). The same
// endpoints iOS reads (`IOS/CryptoHighway/SK/Coin/SKCoinServisi.swift`); types after the server's own (Server `sk`
// f7b4404f, `src/features/marketplace/`; file beside each type). Every call needs a player.
//   GET  /marketplace/pairs                → coin networks (`coinSymbol` set; the general network has null)
//   GET  /marketplace/snapshot/:id         → the network's book (players' own orders only)
//   POST /marketplace/coins/vault/trade    → desk BUY/SELL (behind SK_COIN_KASA_ENABLED: 404 while off)
//   GET  /marketplace/coins/vault/history  → the player's desk record
//   GET  /users/:uid/items?query=item.coinSymbol!=null → holdings (`quantityE8`, Server `sk-coin` 59612be0 — not in
//        `sk` yet: an older server filters coin rows out, so no holding is drawn rather than a made-up zero)
// Coin amounts are TEXT ("0.5", ≤ 8 decimals) both ways; P1X amounts are whole-number text (100 P1X = $1).

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
function list<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const out: T[] = []
  for (const x of v) {
    const p = item(x)
    if (p == null) return null
    out.push(p)
  }
  return out
}

// Server `ILAN_EDILEN_COINLER` order (coin-kapsami.ts). Only for ordering: a coin the server does not send is not drawn.
export const COIN_ORDER = ['BTC', 'ETH', 'SOL', 'JUP', 'PAXG'] as const
const orderOf = (s: string) => {
  const i = (COIN_ORDER as readonly string[]).indexOf(s)
  return i < 0 ? COIN_ORDER.length : i
}

// ── coin amounts and P1X, exact (BigInt): no float ever decides a number the player pays ──────────────────
export const E8 = 100_000_000n
const COIN_TEXT = /^\d+(\.\d{1,8})?$/
// "0.5" → 50_000_000n; null when not a plain decimal with ≤ 8 places (the server's 400 COIN_AMOUNT_INVALID).
export function coinToE8(text: string): bigint | null {
  const t = text.trim().replace(',', '.')
  if (!COIN_TEXT.test(t)) return null
  const [whole, frac = ''] = t.split('.')
  return BigInt(whole!) * E8 + BigInt((frac + '00000000').slice(0, 8))
}
// 50_000_000n → "0.5" (trailing zeros dropped, the server's own text form).
export function e8ToCoin(e8: bigint): string {
  const neg = e8 < 0n
  const a = neg ? -e8 : e8
  const frac = (a % E8).toString().padStart(8, '0').replace(/0+$/, '')
  return `${neg ? '-' : ''}${a / E8}${frac ? `.${frac}` : ''}`
}
// "$1,234.56" from whole P1X (cents).
export function p1xToUsd(p1x: bigint): string {
  const neg = p1x < 0n
  const a = neg ? -p1x : p1x
  const dollars = (a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '-' : ''}$${dollars}.${(a % 100n).toString().padStart(2, '0')}`
}
// A decimal string as an exact fraction: "64012.34" → { n: 6401234n, d: 100n }.
function fraction(text: string): { n: bigint; d: bigint } | null {
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const [whole, frac = ''] = text.split('.')
  return { n: BigInt(whole! + frac), d: 10n ** BigInt(frac.length) }
}
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b

export type DeskSide = 'BUY' | 'SELL'
export type DeskAmount = { grossP1x: bigint; feeP1x: bigint; netP1x: bigint; belowMinimum: boolean }
// The fee in basis points and the minimum exact value (Server coin-kasa.ts KASA_UCRET_BPS 10, KASA_ASGARI_P1X 500).
export const DESK_FEE_BPS = 10n
export const DESK_MINIMUM_P1X = 500n
// Server `kasaTutari`, the same rule in exact integers: exact = amount × price × 100 (P1X); BUY rounds up
// (gross = ⌈exact⌉, net = ⌈exact × 1.001⌉), SELL down (gross = ⌊exact⌋, net = ⌊exact × 0.999⌋); fee = the
// difference. Each side against the player, under 1 P1X. The screen's estimate; the receipt is the server's.
// `priceUsd` is the live tick as the server sent it (a decimal number).
export function deskAmount(amountE8: bigint, priceUsd: number, side: DeskSide): DeskAmount | null {
  if (!(priceUsd > 0) || !Number.isFinite(priceUsd)) return null
  const p = fraction(String(priceUsd))
  if (!p) return null
  // exact P1X = amountE8 / 1e8 × p.n / p.d × 100
  const num_ = amountE8 * p.n * 100n
  const den = E8 * p.d
  const feeNum = 10_000n + (side === 'BUY' ? DESK_FEE_BPS : -DESK_FEE_BPS)
  if (side === 'BUY') {
    const gross = ceilDiv(num_, den)
    const net = ceilDiv(num_ * feeNum, den * 10_000n)
    return { grossP1x: gross, feeP1x: net - gross, netP1x: net, belowMinimum: num_ < DESK_MINIMUM_P1X * den }
  }
  const gross = num_ / den
  const net = (num_ * feeNum) / (den * 10_000n)
  return { grossP1x: gross, feeP1x: gross - net, netP1x: net, belowMinimum: num_ < DESK_MINIMUM_P1X * den }
}

// The player's input against the step (Binance LOT_SIZE, the pair's `minQuantityCoin`) and the minimum value.
export type DeskCheck =
  | { kind: 'empty' }
  | { kind: 'malformed' }
  | { kind: 'belowStep'; step: string }
  | { kind: 'offStep'; step: string }
  | { kind: 'noPrice' }
  | { kind: 'belowMinimum' }
  | { kind: 'ready'; amountE8: bigint; amount: DeskAmount }
export function checkDesk(input: string, step: string | null, priceUsd: number | null, side: DeskSide): DeskCheck {
  if (input.trim() === '') return { kind: 'empty' }
  const amountE8 = coinToE8(input)
  if (amountE8 == null || amountE8 <= 0n) return { kind: 'malformed' }
  const stepE8 = step ? coinToE8(step) : null
  if (step && stepE8) {
    if (amountE8 < stepE8) return { kind: 'belowStep', step }
    if (amountE8 % stepE8 !== 0n) return { kind: 'offStep', step }
  }
  const amount = priceUsd == null ? null : deskAmount(amountE8, priceUsd, side)
  if (!amount) return { kind: 'noPrice' }
  if (amount.belowMinimum) return { kind: 'belowMinimum' }
  return { kind: 'ready', amountE8, amount }
}

// ── GET /marketplace/pairs · trade.pair.service.ts TradePairView (coin rows only) ──────────────────────────
export type CoinPair = { id: string; coinSymbol: string; minQuantityCoin: string | null; status: string }
const parsePairRow = (v: unknown): CoinPair | null | 'general' => {
  const p = obj(v)
  const id = str(p?.id)
  const status = str(p?.status)
  if (!id || !status) return null
  if (p?.coinSymbol === null || p?.coinSymbol === undefined) return 'general'
  const coinSymbol = str(p.coinSymbol)
  const minQuantityCoin = p.minQuantityCoin === null ? null : str(p.minQuantityCoin)
  return coinSymbol && minQuantityCoin !== undefined && (p.minQuantityCoin === null || minQuantityCoin != null) ? { id, coinSymbol, minQuantityCoin, status } : null
}
// The active coin networks in the server's announced order. Empty = the server has no coin network yet.
export const parseCoinPairs: Parse<CoinPair[]> = inData((data) => {
  if (!Array.isArray(data)) return null
  const out: CoinPair[] = []
  for (const row of data) {
    const p = parsePairRow(row)
    if (p == null) return null
    if (p !== 'general' && p.status === 'ACTIVE') out.push(p)
  }
  return out.sort((a, b) => orderOf(a.coinSymbol) - orderOf(b.coinSymbol))
})
export const fetchCoinPairs = (signal?: AbortSignal) => apiGet('/marketplace/pairs', parseCoinPairs, { auth: true, signal })

// ── GET /marketplace/snapshot/:id · market.deployment.types.ts MarketSnapshotView (the book) ────────────────
export type BookLevel = { price: string; quantity: string; orderCount: number }
export type CoinBook = { bestBid: string | null; bestAsk: string | null; bids: BookLevel[]; asks: BookLevel[]; orders: number }
const level = (v: unknown): BookLevel | null => {
  const l = obj(v)
  const price = str(l?.price)
  const quantity = typeof l?.quantity === 'string' ? l.quantity : num(l?.quantity) != null ? String(l?.quantity) : null
  const orderCount = num(l?.orderCount)
  return price && quantity != null && orderCount != null ? { price, quantity, orderCount } : null
}
export const parseCoinBook: Parse<CoinBook> = inData((data) => {
  const d = obj(data)
  const bids = list(d?.bids, level)
  const asks = list(d?.asks, level)
  const bestBid = d?.bestBid === null ? null : str(d?.bestBid)
  const bestAsk = d?.bestAsk === null ? null : str(d?.bestAsk)
  if (!bids || !asks || bestBid === undefined || bestAsk === undefined || (d?.bestBid !== null && bestBid == null) || (d?.bestAsk !== null && bestAsk == null)) return null
  return { bestBid, bestAsk, bids, asks, orders: [...bids, ...asks].reduce((n, x) => n + x.orderCount, 0) }
})
export const fetchCoinBook = (pairId: string, signal?: AbortSignal) => apiGet(`/marketplace/snapshot/${encodeURIComponent(pairId)}`, parseCoinBook, { auth: true, signal })

// ── the desk · coin-kasa.ts KasaIslemiView / KasaSonucu / KasaTarihcesi ─────────────────────────────────────
export type DeskTrade = {
  id: string
  side: DeskSide
  coinSymbol: string
  quantity: string
  priceP1x: string
  tickAt: string
  exactP1x: string
  grossP1x: bigint
  feeP1x: bigint
  netP1x: bigint
  createdAt: string
  replayed: boolean
}
const INT_TEXT = /^\d+$/
export const parseDeskTrade = (v: unknown): DeskTrade | null => {
  const t = obj(v)
  const side = t?.side === 'BUY' || t?.side === 'SELL' ? t.side : null
  const s = [t?.id, t?.coinSymbol, t?.quantity, t?.priceP1x, t?.tickAt, t?.exactP1x, t?.createdAt].map(str)
  const money = [t?.grossP1x, t?.feeP1x, t?.netP1x].map(str)
  if (!side || s.some((x) => x == null) || money.some((x) => x == null || !INT_TEXT.test(x))) return null
  if (t?.counterparty !== undefined && t.counterparty !== 'Vault') return null
  const replayed = t?.replayed === undefined ? false : t.replayed === true
  const [id, coinSymbol, quantity, priceP1x, tickAt, exactP1x, createdAt] = s as string[]
  const [grossP1x, feeP1x, netP1x] = (money as string[]).map((m) => BigInt(m))
  return { id, side, coinSymbol, quantity, priceP1x, tickAt, exactP1x, grossP1x: grossP1x!, feeP1x: feeP1x!, netP1x: netP1x!, createdAt, replayed }
}
export type DeskHistory = { items: DeskTrade[]; next: string | null }
export const parseDeskHistory: Parse<DeskHistory> = inData((data) => {
  const d = obj(data)
  const items = list(d?.items, parseDeskTrade)
  const next = d?.next === null ? null : str(d?.next)
  return items && (d?.next === null || next != null) ? { items, next } : null
})
export const fetchDeskHistory = (cursor?: string, signal?: AbortSignal) =>
  apiGet(`/marketplace/coins/vault/history?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, parseDeskHistory, { auth: true, signal })
export type DeskRequest = { coinSymbol: string; side: DeskSide; quantity: string; clientKey: string }
// 201 new · 200 the same clientKey (the first answer, no second charge). Refusals: 409 PRICE_OFFLINE ·
// COIN_RAIL_NOT_OPEN · INSUFFICIENT_USD · INSUFFICIENT_QUANTITY · COIN_AMOUNT_EXCEEDS_ROW · CLIENT_KEY_REUSED ·
// 400 COIN_NOTIONAL_BELOW_MINIMUM · COIN_AMOUNT_BELOW_MINIMUM · COIN_PRECISION · COIN_AMOUNT_INVALID · INVALID_REQUEST.
export const postDeskTrade = (req: DeskRequest) => apiPost('/marketplace/coins/vault/trade', req, inData(parseDeskTrade), { auth: true })
export const DESK_CODES = [
  'PRICE_OFFLINE',
  'COIN_RAIL_NOT_OPEN',
  'INSUFFICIENT_USD',
  'INSUFFICIENT_QUANTITY',
  'COIN_AMOUNT_EXCEEDS_ROW',
  'CLIENT_KEY_REUSED',
  'COIN_NOTIONAL_BELOW_MINIMUM',
  'COIN_AMOUNT_BELOW_MINIMUM',
  'COIN_PRECISION',
  'COIN_AMOUNT_INVALID',
] as const

// ── holdings · CH user items, coin rows (Server sk-coin: quantityE8 · availableQuantityE8, E8 integer text) ─
export type CoinHolding = { coinSymbol: string; quantityE8: bigint; availableE8: bigint }
const parseHoldingRow = (v: unknown): CoinHolding | null | 'skip' => {
  const r = obj(v)
  if (!r) return null
  // A row without the coin fields is not a coin row this server can count: skipped, never read as zero.
  if (r.coinSymbol === undefined || r.quantityE8 === undefined) return 'skip'
  const coinSymbol = str(r.coinSymbol)
  const q = str(r.quantityE8)
  const a = str(r.availableQuantityE8)
  if (!coinSymbol || !q || !INT_TEXT.test(q) || !a || !INT_TEXT.test(a)) return null
  return { coinSymbol, quantityE8: BigInt(q), availableE8: BigInt(a) }
}
export const parseCoinHoldings: Parse<CoinHolding[]> = (body) => {
  const b = obj(body)
  if (!Array.isArray(b?.data)) return null
  const out: CoinHolding[] = []
  for (const row of b.data) {
    const h = parseHoldingRow(row)
    if (h == null) return null
    if (h !== 'skip') out.push(h)
  }
  return out
}
export const holdingsPath = (uid: string) => `/users/${encodeURIComponent(uid)}/items?query=${encodeURIComponent('item.coinSymbol!=null')}&limit=100`
export const fetchCoinHoldings = (uid: string, signal?: AbortSignal) => apiGet(holdingsPath(uid), parseCoinHoldings, { auth: true, signal })
