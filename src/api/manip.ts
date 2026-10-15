import { apiGet, type Parse } from './client'
import { parseKeyboardSummary, type KeyboardSummary } from './terminal'

// ── GET /sk/manip/positions → { positions: PozisyonDto[] } · sk-piyasa/manip.service.ts pozisyonlarim ──────────────
// Server Blok 73 (KARAR 75 b): a manipulation position is opened on the equipped keyboard, the terminal's rule, and
// carries it (`keyboard`: the terminal's KlavyeOzeti, `id` null = the default slot; null on a row from before the rule);
// the trial's end closes the ones on a trial keyboard (`closeReason: 'trial-ended'`) and losing Satoshi's Keyboard the ones
// on it (`'legend-lost'`, Server Blok 87: manip-market.rules MANIP_KAPANIS_SEBEPLERI). Behind SK_MANIP_ENABLED on the
// server (404 while off). Only what the web reads is kept: the row, its status, its keyboard and why it closed.
export const MANIP_CLOSE_REASONS = ['manual', 'liquidation', 'trial-ended', 'legend-lost'] as const
export type ManipCloseReason = (typeof MANIP_CLOSE_REASONS)[number]
export type ManipStatus = 'OPEN' | 'CLOSED' | 'LIQUIDATED'
export type ServerManipPosition = { id: string; instrument: string; status: ManipStatus; keyboard: KeyboardSummary | null; closeReason: ManipCloseReason | null }

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const STATUSES: readonly ManipStatus[] = ['OPEN', 'CLOSED', 'LIQUIDATED']

const parseManipPosition = (v: unknown): ServerManipPosition | null => {
  const p = obj(v)
  const id = typeof p?.id === 'string' ? p.id : null
  const instrument = typeof p?.instrument === 'string' ? p.instrument : null
  const status = STATUSES.find((s) => s === p?.status) ?? null
  // Absent (a server before Blok 73) or null (a row from before the rule): no keyboard, never a stand-in one.
  const keyboard = p?.keyboard == null ? null : parseKeyboardSummary(p.keyboard)
  const closeReason = p?.closeReason == null ? null : (MANIP_CLOSE_REASONS.find((r) => r === p.closeReason) ?? undefined)
  if (!id || !instrument || !status || (p?.keyboard != null && !keyboard) || closeReason === undefined) return null
  return { id, instrument, status, keyboard, closeReason }
}

export const parseManipPositions: Parse<ServerManipPosition[]> = (body) => {
  const list = obj(body)?.positions
  if (!Array.isArray(list)) return null
  const out: ServerManipPosition[] = []
  for (const x of list) {
    const p = parseManipPosition(x)
    if (!p) return null
    out.push(p)
  }
  return out
}

export const fetchManipPositions = (signal?: AbortSignal) => apiGet('/sk/manip/positions', parseManipPositions, { auth: true, signal })

// ── GET /sk/manip/instruments → { instruments: EnstrumanDto[] } · sk-piyasa/manip.service.ts enstrumanlar ──────────
// KARAR 29 (M3 §9 D4): an instrument is a token a player launched (SkTokenLaunch ACTIVE · GRADUATED · RUGGED), newest
// trade first. iOS SKPiyasaServisi.enstrumanlar reads the same path. Only what the web draws is kept.
export type ServerManipInstrument = { id: string; ticker: string; name: string; status: string; priceUsd: number; openOrders: number; emptyBook: boolean }

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

const parseManipInstrument = (v: unknown): ServerManipInstrument | null => {
  const r = obj(v)
  const id = str(r?.id)
  const ticker = str(r?.ticker)
  const name = str(r?.name)
  const status = str(r?.status)
  const priceUsd = num(r?.priceUsd)
  const openOrders = num(r?.openOrders)
  const emptyBook = typeof r?.emptyBook === 'boolean' ? r.emptyBook : null
  if (id == null || ticker == null || name == null || status == null || priceUsd == null || openOrders == null || emptyBook == null) return null
  return { id, ticker, name, status, priceUsd, openOrders, emptyBook }
}

export const parseManipInstruments: Parse<ServerManipInstrument[]> = (body) => {
  const list = obj(body)?.instruments
  if (!Array.isArray(list)) return null
  const out: ServerManipInstrument[] = []
  for (const x of list) {
    const r = parseManipInstrument(x)
    if (!r) return null
    out.push(r)
  }
  return out
}

export const fetchManipInstruments = (signal?: AbortSignal) => apiGet('/sk/manip/instruments', parseManipInstruments, { auth: true, signal })

// ── GET /sk/manip/:inst/book → DefterDto · sk-piyasa/manip.service.ts defter ─────────────────────────────────────────
// Only real players' open limit orders: no level is invented, so with none both sides are empty and `empty` is true
// (iOS SKManipDefterKarti "EMPTY BOOK"). Each level is the price, the total size in tokens and how many orders make it.
export type ServerBookLevel = { price: number; size: number; orders: number }
export type ServerManipBook = {
  instrument: string
  ticker: string
  bids: ServerBookLevel[]
  asks: ServerBookLevel[]
  curvePriceUsd: number
  bestBid: number | null
  bestAsk: number | null
  spread: number | null
  empty: boolean
  openOrders: number
}

const parseLevels = (v: unknown): ServerBookLevel[] | null => {
  if (!Array.isArray(v)) return null
  const out: ServerBookLevel[] = []
  for (const x of v) {
    const l = obj(x)
    const price = num(l?.price)
    const size = num(l?.size)
    const orders = num(l?.orders)
    if (price == null || size == null || orders == null) return null
    out.push({ price, size, orders })
  }
  return out
}

const nullableNum = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))

export const parseManipBook: Parse<ServerManipBook> = (body) => {
  const b = obj(body)
  const instrument = str(b?.instrument)
  const ticker = str(b?.ticker)
  const bids = parseLevels(b?.bids)
  const asks = parseLevels(b?.asks)
  const curvePriceUsd = num(b?.curvePriceUsd)
  const bestBid = nullableNum(b?.bestBid)
  const bestAsk = nullableNum(b?.bestAsk)
  const spread = nullableNum(b?.spread)
  const empty = typeof b?.empty === 'boolean' ? b.empty : null
  const openOrders = num(b?.openOrders)
  if (instrument == null || ticker == null || !bids || !asks || curvePriceUsd == null || bestBid === undefined || bestAsk === undefined || spread === undefined || empty == null || openOrders == null) return null
  return { instrument, ticker, bids, asks, curvePriceUsd, bestBid, bestAsk, spread, empty, openOrders }
}

export const fetchManipBook = (instrument: string, signal?: AbortSignal) =>
  apiGet(`/sk/manip/${encodeURIComponent(instrument)}/book`, parseManipBook, { auth: true, signal })
