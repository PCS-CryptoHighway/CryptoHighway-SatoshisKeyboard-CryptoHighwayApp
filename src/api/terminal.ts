import type { CostBreakdown, Side } from '@ch/sk-core/rules/perps'
import { apiGet, apiPatch, apiPost, type ApiResult, type Parse } from './client'

// The SK terminal on the game server: the server quotes, opens, closes and signs; the web only asks and shows.
// Typed after the server's own return statements (Server `origin/sk` 24b2d3c7, `src/features/sk-terminal/`; file and
// function beside each type; contract M1D-MIMARI-NOTU.md §4.2–§4.3). Every call needs a signed-in player: without a
// session no request leaves (client.ts answers 'signed-out'). A parser keeps only what the contract promises and
// answers null for anything else, so a changed server shows up as 'malformed', never as a made-up value.
// Routes: `/sk/terminal/*` behind the authenticator and SK_TERMINAL_ENABLED (404 while the flag is off).

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
// null stays null; anything that is neither null nor a number is not the contract (undefined).
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
const isoTime = (v: unknown): string | null => {
  const s = str(v)
  return s != null && Number.isFinite(Date.parse(s)) ? s : null
}

export const TERMINAL_MARKETS = ['BTC', 'ETH', 'SOL', 'JUP'] as const
export type TerminalMarketId = (typeof TERMINAL_MARKETS)[number]
const market = (v: unknown): TerminalMarketId | null => TERMINAL_MARKETS.find((m) => m === v) ?? null
const side = (v: unknown): Side | null => (v === 'long' || v === 'short' ? v : null)

// The server's request words: `fun` / `ranked` (terminal.rules.ts TERMINAL_MODLARI). Ranked is 409 RANKED_NOT_OPEN
// while the server has no H2O (K2).
export type TerminalMode = 'fun' | 'ranked'
// A position from before SK (1.3, rulesVersion CH_13) comes back in the same list with mode 'classic'.
export type PositionMode = TerminalMode | 'classic'
const positionMode = (v: unknown): PositionMode | null => (v === 'fun' || v === 'ranked' || v === 'classic' ? v : null)

// SK_1 close reasons the server writes (terminal.adapter.ts TerminalKapanisSebebi), plus the two the S2-b' branch adds
// (trial end, First Strike; same canonical record). Anything else is not the contract.
export const CLOSE_REASONS = ['manual', 'take-profit', 'stop-loss', 'trailing-stop', 'liquidation', 'trial-ended', 'strike-timer'] as const
export type TerminalCloseReason = (typeof CLOSE_REASONS)[number]
const closeReason = (v: unknown): TerminalCloseReason | null => CLOSE_REASONS.find((r) => r === v) ?? null

// ── refusals the terminal explains (terminal.service.ts, terminal.controller.ts ACIK_AYRINTILI) ──────────────────
// 409 PRICE_OFFLINE (no live tick ≤ 5 s; a close leaves the position open) · 409 POSITION_OPEN (one per keyboard) ·
// 402 NO_FUNDS · 409 NO_BATTERY {gold} · 422 TRIGGER_INVALID {field} · 422 MARGIN_TOO_SMALL · 409 RANKED_NOT_OPEN ·
// 409 ACCOUNT_REQUIRED · 409 POSITION_STATE_CHANGED (closed elsewhere first) · 404 POSITION_NOT_FOUND ·
// 503 SIGNING_KEY_MISSING · 503 FEED_UNAVAILABLE.
export const TERMINAL_CODES = [
  'PRICE_OFFLINE',
  'POSITION_OPEN',
  'NO_FUNDS',
  'NO_BATTERY',
  'TRIGGER_INVALID',
  'MARGIN_TOO_SMALL',
  'RANKED_NOT_OPEN',
  'ACCOUNT_REQUIRED',
  'POSITION_STATE_CHANGED',
  'POSITION_NOT_FOUND',
  'SIGNING_KEY_MISSING',
  'FEED_UNAVAILABLE',
] as const
export type TerminalCode = (typeof TERMINAL_CODES)[number]
export const terminalCode = (code: string | undefined): TerminalCode | null => TERMINAL_CODES.find((c) => c === code) ?? null

// ── GET /sk/terminal/signing-key → { keyId, publicKey, alg } · terminal.imza.ts acikAnahtarGovdesi ─────────────────
// publicKey: the raw 32-byte Ed25519 key, base64. keyId = sha256(raw key) first 16 hex. 503 SIGNING_KEY_MISSING.
export type SigningKey = { keyId: string; publicKey: string; alg: 'ed25519' }
export const parseSigningKey: Parse<SigningKey> = (body) => {
  const b = obj(body)
  const keyId = str(b?.keyId)
  const publicKey = str(b?.publicKey)
  return keyId && publicKey && b?.alg === 'ed25519' ? { keyId, publicKey, alg: 'ed25519' } : null
}
export const fetchSigningKey = (signal?: AbortSignal) => apiGet('/sk/terminal/signing-key', parseSigningKey, { auth: true, signal })

// ── POST /sk/terminal/quote { marketId, side, margin, mode } · terminal.service.ts kotasyon ───────────────────────
// perps.rules.ts quote() at the server's own tick + the leverage it will use, the battery it will take, the tick.
export type Battery = { gold: number; h2o: number; networkFeeH2o: number }
export type ServerQuote = {
  size: number
  qty: number
  entryPrice: number
  openFee: number
  impactFee: number
  slippageUsd: number
  closeFee: number
  borrowPerHour: number
  collateral: number
  liqPrice: number
  openCosts: number
  leverage: number
  battery: Battery
  markPrice: number
  priceAt: string
}
const QUOTE_NUMBERS = ['size', 'qty', 'entryPrice', 'openFee', 'impactFee', 'slippageUsd', 'closeFee', 'borrowPerHour', 'collateral', 'liqPrice', 'openCosts', 'leverage', 'markPrice'] as const
export const parseQuote: Parse<ServerQuote> = (body) => {
  const b = obj(body)
  const n = QUOTE_NUMBERS.map((k) => num(b?.[k]))
  const bat = obj(b?.battery)
  const battery = [bat?.gold, bat?.h2o, bat?.networkFeeH2o].map(num)
  const priceAt = isoTime(b?.priceAt)
  if (n.some((x) => x == null) || battery.some((x) => x == null) || !priceAt) return null
  const [size, qty, entryPrice, openFee, impactFee, slippageUsd, closeFee, borrowPerHour, collateral, liqPrice, openCosts, leverage, markPrice] = n as number[]
  const [gold, h2o, networkFeeH2o] = battery as number[]
  return { size, qty, entryPrice, openFee, impactFee, slippageUsd, closeFee, borrowPerHour, collateral, liqPrice, openCosts, leverage, markPrice, priceAt, battery: { gold, h2o, networkFeeH2o } }
}
export type QuoteRequest = { marketId: TerminalMarketId; side: Side; margin: number; mode: TerminalMode }
export const postQuote = (q: QuoteRequest, signal?: AbortSignal) => apiPost('/sk/terminal/quote', q, parseQuote, { auth: true, signal })

// ── PositionDTO · terminal.service.ts pozisyonDto (SK_1) and ch13Dto (CH_13: the SK fields are null) ─────────────
export type FeeSnapshot = { openFeeBps: number; closeFeeBps: number; borrowPctPerHour: number; slippageBps: number; impactUsdPerBps: number }
export type ServerPosition = {
  id: string
  // SK_1: one of the terminal's markets. CH_13: the 1.3 row's own symbol, as the server stored it.
  marketId: string
  side: Side
  mode: PositionMode
  rulesVersion: 'SK_1' | 'CH_13'
  leverage: number
  marginUsd: number
  collateralUsd: number | null
  sizeUsd: number
  qty: number | null
  entryPrice: number | null
  markAtOpen: number | null
  openedAt: string
  tp: number | null
  sl: number | null
  trailPct: number | null
  trailAnchor: number | null
  feeSnapshot: FeeSnapshot | null
  costsSoFar: { open: number; impact: number; slipEntry: number } | null
  liqPrice: number | null
  status: string
}
const parseFeeSnapshot = (v: unknown): FeeSnapshot | null | undefined => {
  if (v === null) return null
  const f = obj(v)
  const n = [f?.openFeeBps, f?.closeFeeBps, f?.borrowPctPerHour, f?.slippageBps, f?.impactUsdPerBps].map(num)
  if (n.some((x) => x == null)) return undefined
  const [openFeeBps, closeFeeBps, borrowPctPerHour, slippageBps, impactUsdPerBps] = n as number[]
  return { openFeeBps, closeFeeBps, borrowPctPerHour, slippageBps, impactUsdPerBps }
}
const parseCostsSoFar = (v: unknown): ServerPosition['costsSoFar'] | undefined => {
  if (v === null) return null
  const c = obj(v)
  const n = [c?.open, c?.impact, c?.slipEntry].map(num)
  if (n.some((x) => x == null)) return undefined
  const [open, impact, slipEntry] = n as number[]
  return { open, impact, slipEntry }
}
export const parsePosition = (v: unknown): ServerPosition | null => {
  const p = obj(v)
  const id = str(p?.id)
  const rulesVersion = p?.rulesVersion === 'SK_1' || p?.rulesVersion === 'CH_13' ? p.rulesVersion : null
  const marketId = rulesVersion === 'SK_1' ? market(p?.marketId) : str(p?.marketId)
  const s = side(p?.side)
  const mode = positionMode(p?.mode)
  const leverage = num(p?.leverage)
  const marginUsd = num(p?.marginUsd)
  const sizeUsd = num(p?.sizeUsd)
  const openedAt = isoTime(p?.openedAt)
  const status = str(p?.status)
  const nullable = [p?.collateralUsd, p?.qty, p?.entryPrice, p?.markAtOpen, p?.tp, p?.sl, p?.trailPct, p?.trailAnchor, p?.liqPrice].map(numOrNull)
  const feeSnapshot = parseFeeSnapshot(p?.feeSnapshot)
  const costsSoFar = parseCostsSoFar(p?.costsSoFar)
  if (!id || !marketId || !s || !mode || !rulesVersion || leverage == null || marginUsd == null || sizeUsd == null || !openedAt || !status) return null
  if (nullable.some((x) => x === undefined) || feeSnapshot === undefined || costsSoFar === undefined) return null
  const [collateralUsd, qty, entryPrice, markAtOpen, tp, sl, trailPct, trailAnchor, liqPrice] = nullable as Array<number | null>
  // An SK_1 row always carries its frozen rules; without them it cannot be drawn honestly.
  if (rulesVersion === 'SK_1' && (collateralUsd == null || qty == null || entryPrice == null || markAtOpen == null || !feeSnapshot || !costsSoFar || liqPrice == null)) return null
  return { id, marketId, side: s, mode, rulesVersion, leverage, marginUsd, collateralUsd, sizeUsd, qty, entryPrice, markAtOpen, openedAt, tp, sl, trailPct, trailAnchor, feeSnapshot, costsSoFar, liqPrice, status }
}

// GET /sk/terminal/positions → { open: PositionDTO[] } · terminal.service.ts pozisyonlar (one list: SK_1 + CH_13)
export const parsePositions: Parse<ServerPosition[]> = (body) => {
  const b = obj(body)
  if (!Array.isArray(b?.open)) return null
  const out: ServerPosition[] = []
  for (const x of b.open) {
    const p = parsePosition(x)
    if (!p) return null
    out.push(p)
  }
  return out
}
export const fetchPositions = (signal?: AbortSignal) => apiGet('/sk/terminal/positions', parsePositions, { auth: true, signal })

// POST /sk/terminal/positions → 201 PositionDTO (200 = the same clientKey again: the same row, nothing opened twice)
export type OpenRequest = QuoteRequest & { tp: number | null; sl: number | null; trailPct: number | null; clientKey: string }
export const postOpen = (o: OpenRequest) => apiPost('/sk/terminal/positions', o, parsePosition, { auth: true })

// PATCH /sk/terminal/positions/:id/triggers { tp?, sl?, trailPct? } → PositionDTO · terminal.service.ts tetikleriGuncelle
// A field left out is left as it is; null removes it. At least one field.
export type TriggerPatch = Partial<{ tp: number | null; sl: number | null; trailPct: number | null }>
export const patchTriggers = (id: string, patch: TriggerPatch) =>
  apiPatch(`/sk/terminal/positions/${encodeURIComponent(id)}/triggers`, patch, parsePosition, { auth: true })

// ── ClosedTradeDTO · terminal.service.ts kapanisDto (§4.3, KARAR 10 report card) ──────────────────────────────────
// The numbers are the SIGNED record's numbers, not rounded: the canonical text is rebuilt from them (core/imza.ts).
// No key on the server when it closed (K4): the three signature fields are null together.
export type ServerTrade = {
  id: string
  marketId: TerminalMarketId
  side: Side
  mode: TerminalMode
  leverage: number
  marginUsd: number
  sizeUsd: number
  entryPrice: number
  exitPrice: number
  openedAt: string
  closedAt: string
  reason: TerminalCloseReason
  payoutUsd: number
  pnlNetUsd: number
  pnlPct: number
  gross: number
  costs: CostBreakdown
  breakEvenMovePct: number
  movePct: number
  atr15m: number | null
  signature: string | null
  signatureKeyId: string | null
  signatureVersion: string | null
}
const TRADE_NUMBERS = ['leverage', 'marginUsd', 'sizeUsd', 'entryPrice', 'exitPrice', 'payoutUsd', 'pnlNetUsd', 'pnlPct', 'gross', 'breakEvenMovePct', 'movePct'] as const
const COST_KEYS = ['open', 'impact', 'slippage', 'borrow', 'close', 'total'] as const
export const parseTrade = (v: unknown): ServerTrade | null => {
  const t = obj(v)
  const id = str(t?.id)
  const marketId = market(t?.marketId)
  const s = side(t?.side)
  const mode = t?.mode === 'fun' || t?.mode === 'ranked' ? t.mode : null
  const openedAt = isoTime(t?.openedAt)
  const closedAt = isoTime(t?.closedAt)
  const reason = closeReason(t?.reason)
  const n = TRADE_NUMBERS.map((k) => num(t?.[k]))
  const c = obj(t?.costs)
  const costs = COST_KEYS.map((k) => num(c?.[k]))
  const atr15m = numOrNull(t?.atr15m)
  const sig = [t?.signature, t?.signatureKeyId, t?.signatureVersion].map(strOrNull)
  if (!id || !marketId || !s || !mode || !openedAt || !closedAt || !reason || n.some((x) => x == null) || costs.some((x) => x == null)) return null
  if (atr15m === undefined || sig.some((x) => x === undefined)) return null
  const [signature, signatureKeyId, signatureVersion] = sig as Array<string | null>
  // All three or none (K4): a half-signed record is not the contract.
  if (!(signature == null && signatureKeyId == null && signatureVersion == null) && !(signature != null && signatureKeyId != null && signatureVersion != null)) return null
  const [leverage, marginUsd, sizeUsd, entryPrice, exitPrice, payoutUsd, pnlNetUsd, pnlPct, gross, breakEvenMovePct, movePct] = n as number[]
  const [open, impact, slippage, borrow, close, total] = costs as number[]
  return {
    id, marketId, side: s, mode, leverage, marginUsd, sizeUsd, entryPrice, exitPrice, openedAt, closedAt, reason,
    payoutUsd, pnlNetUsd, pnlPct, gross, costs: { open, impact, slippage, borrow, close, total }, breakEvenMovePct, movePct,
    atr15m, signature, signatureKeyId, signatureVersion,
  }
}

// POST /sk/terminal/positions/:id/close { clientKey } → ClosedTradeDTO · terminal.service.ts pozisyonuKapatUc
export const postClose = (id: string, clientKey: string) =>
  apiPost(`/sk/terminal/positions/${encodeURIComponent(id)}/close`, { clientKey }, parseTrade, { auth: true })

// GET /sk/terminal/trades?cursor&limit≤50 → { items, next, monthCostsUsd } · terminal.service.ts islemler (newest first)
export type TradePage = { items: ServerTrade[]; next: string | null; monthCostsUsd: number }
export const parseTradePage: Parse<TradePage> = (body) => {
  const b = obj(body)
  const monthCostsUsd = num(b?.monthCostsUsd)
  const next = strOrNull(b?.next)
  if (!Array.isArray(b?.items) || monthCostsUsd == null || next === undefined) return null
  const items: ServerTrade[] = []
  for (const x of b.items) {
    const t = parseTrade(x)
    if (!t) return null
    items.push(t)
  }
  return { items, next, monthCostsUsd }
}
export function fetchTrades(limit = 20, cursor?: string, signal?: AbortSignal): Promise<ApiResult<TradePage>> {
  const q = `limit=${Math.max(1, Math.min(50, Math.round(limit)))}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
  return apiGet(`/sk/terminal/trades?${q}`, parseTradePage, { auth: true, signal })
}

// WS `positionClosedDetail` (sockets/wssOnline.ts): an SK_1 close carries the signed report card as `trade`, at once.
export const parseClosedDetail = (payload: unknown): ServerTrade | null => {
  const p = obj(payload)
  return p?.rulesVersion === 'SK_1' ? parseTrade(p.trade) : null
}
