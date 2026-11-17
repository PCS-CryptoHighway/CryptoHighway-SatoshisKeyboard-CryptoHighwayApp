import { TIERS, type Tier } from '@ch/sk-core/rules/keyboard'
import type { CostBreakdown, Side } from '@ch/sk-core/rules/perps'
import { apiGet, apiPatch, apiPost, apiPut, type ApiResult, type Parse } from './client'
import { parseKeyboard, type SkKeyboard } from './ekonomi'

// The SK terminal on the game server: the server quotes, opens, closes and signs; the web only asks and shows.
// Typed after the server's own return statements (Server `origin/sk` 3eab805d, `src/features/sk-terminal/`; file and
// function beside each type; contract M1D-MIMARI-NOTU.md §4.2–§4.3, S2-b' contract block in Server-terminal-klavye DURUM). Every call needs a signed-in player: without a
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
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)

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
// (trial end, First Strike; same canonical record) and the Keeper's loss (`legend-lost`, efsane #8: a position on the lost
// Satoshi's Keyboard is sold). Anything else is not the contract.
export const CLOSE_REASONS = ['manual', 'take-profit', 'stop-loss', 'trailing-stop', 'liquidation', 'trial-ended', 'legend-lost', 'strike-timer'] as const
export type TerminalCloseReason = (typeof CLOSE_REASONS)[number]
const closeReason = (v: unknown): TerminalCloseReason | null => CLOSE_REASONS.find((r) => r === v) ?? null

// ── refusals the terminal explains (terminal.service.ts, terminal.controller.ts ACIK_AYRINTILI) ──────────────────
// 409 PRICE_OFFLINE (no live tick ≤ 5 s; a close leaves the position open) · 409 POSITION_OPEN (one per keyboard) ·
// 402 NO_FUNDS · 409 NO_BATTERY {gold} · 422 TRIGGER_INVALID {field} · 422 MARGIN_TOO_SMALL · 409 RANKED_NOT_OPEN ·
// 409 ACCOUNT_REQUIRED · 409 POSITION_STATE_CHANGED (closed elsewhere first) · 404 POSITION_NOT_FOUND ·
// 503 SIGNING_KEY_MISSING · 503 FEED_UNAVAILABLE. S2-b' adds: 409 TRIAL_IN_RANKED (a trial keyboard stays in Fun) ·
// 409 KEYBOARD_CHANGED (the equipped keyboard changed under the open: quote again) · 409 COPY_BLOCKED (hidden, or the
// player blocks copying) · 409 NOTHING_TO_COPY (flat) · 404 PLAYER_NOT_FOUND · 409 MATCH_MARKET (a match position on
// another coin).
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
  'TRIAL_IN_RANKED',
  'KEYBOARD_CHANGED',
  'COPY_BLOCKED',
  'NOTHING_TO_COPY',
  'PLAYER_NOT_FOUND',
  'MATCH_MARKET',
] as const
export type TerminalCode = (typeof TERMINAL_CODES)[number]
export const terminalCode = (code: string | undefined): TerminalCode | null => TERMINAL_CODES.find((c) => c === code) ?? null

// ── the keyboard a quote or a position uses · terminal.rules.ts KlavyeOzeti (S2-b') ───────────────────────────────
// `id` null = the default slot (Standard +0, 1.0x), not a keyboard of the player's. `leverage` is the server's for
// that keyboard; the battery is max(1, floor(leverage)) gold. A field this server does not send yet (an older
// server) is absent: null, and nothing is drawn for it — never a stand-in keyboard.
const TIER_IDS: readonly Tier[] = TIERS.map((t) => t.id)
export type KeyboardSummary = {
  id: string | null
  name: string
  tier: Tier
  plus: number
  leverage: number
  serial: number | null
  legend: boolean
  trialEndsAt: string | null
}
export const parseKeyboardSummary = (v: unknown): KeyboardSummary | null => {
  const k = obj(v)
  const id = strOrNull(k?.id)
  const name = str(k?.name)
  const tier = TIER_IDS.find((t) => t === k?.tier) ?? null
  const plus = num(k?.plus)
  const leverage = num(k?.leverage)
  const serial = numOrNull(k?.serial)
  const legend = bool(k?.legend)
  const trialEndsAt = k?.trialEndsAt === null ? null : isoTime(k?.trialEndsAt)
  if (id === undefined || name == null || !tier || plus == null || leverage == null || serial === undefined || legend == null) return null
  if (k?.trialEndsAt !== null && trialEndsAt == null) return null
  return { id, name, tier, plus, leverage, serial, legend, trialEndsAt }
}
// Absent (older server) → null; present → the contract or undefined (= malformed).
const keyboardField = (v: unknown, allowNull: boolean): KeyboardSummary | null | undefined => {
  if (v === undefined) return null
  if (v === null) return allowNull ? null : undefined
  return parseKeyboardSummary(v) ?? undefined
}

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
  // The keyboard this open would use (S2-b'): its leverage is `leverage`. null = an older server that does not say.
  keyboard: KeyboardSummary | null
}
const QUOTE_NUMBERS = ['size', 'qty', 'entryPrice', 'openFee', 'impactFee', 'slippageUsd', 'closeFee', 'borrowPerHour', 'collateral', 'liqPrice', 'openCosts', 'leverage', 'markPrice'] as const
export const parseQuote: Parse<ServerQuote> = (body) => {
  const b = obj(body)
  const n = QUOTE_NUMBERS.map((k) => num(b?.[k]))
  const bat = obj(b?.battery)
  const battery = [bat?.gold, bat?.h2o, bat?.networkFeeH2o].map(num)
  const priceAt = isoTime(b?.priceAt)
  const keyboard = keyboardField(b?.keyboard, false)
  if (n.some((x) => x == null) || battery.some((x) => x == null) || !priceAt || keyboard === undefined) return null
  const [size, qty, entryPrice, openFee, impactFee, slippageUsd, closeFee, borrowPerHour, collateral, liqPrice, openCosts, leverage, markPrice] = n as number[]
  const [gold, h2o, networkFeeH2o] = battery as number[]
  return { size, qty, entryPrice, openFee, impactFee, slippageUsd, closeFee, borrowPerHour, collateral, liqPrice, openCosts, leverage, markPrice, priceAt, battery: { gold, h2o, networkFeeH2o }, keyboard }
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
  // The keyboard the position was OPENED on (it stays there when another is equipped). CH_13 rows: null.
  keyboard: KeyboardSummary | null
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
  const keyboard = keyboardField(p?.keyboard, true)
  if (!id || !marketId || !s || !mode || !rulesVersion || leverage == null || marginUsd == null || sizeUsd == null || !openedAt || !status) return null
  if (nullable.some((x) => x === undefined) || feeSnapshot === undefined || costsSoFar === undefined || keyboard === undefined) return null
  const [collateralUsd, qty, entryPrice, markAtOpen, tp, sl, trailPct, trailAnchor, liqPrice] = nullable as Array<number | null>
  // An SK_1 row always carries its frozen rules; without them it cannot be drawn honestly.
  if (rulesVersion === 'SK_1' && (collateralUsd == null || qty == null || entryPrice == null || markAtOpen == null || !feeSnapshot || !costsSoFar || liqPrice == null)) return null
  return { id, marketId, side: s, mode, rulesVersion, leverage, marginUsd, collateralUsd, sizeUsd, qty, entryPrice, markAtOpen, openedAt, tp, sl, trailPct, trailAnchor, feeSnapshot, costsSoFar, liqPrice, status, keyboard }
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
// `mode`: `fun` · `ranked`, or `classic` for an SK_1 close opened in Classic (skMode null, Marketplace; the server
// signs it with the play rules' word, core/imza.ts — X408, iOS X406).
export type ServerTrade = {
  id: string
  marketId: TerminalMarketId
  side: Side
  mode: PositionMode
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
  // S2-b': where the record comes from, and whether its costs were a gift. A First Strike row is signed like any
  // other (canonical V2, waived=false, the REAL costs: no fee forgiveness, KARAR 3 + 10); `costsGifted` only says the
  // wake-up paid them, not the wallet. null = an older server that does not say.
  source: TradeSource | null
  costsGifted: boolean | null
}
export const TRADE_SOURCES = ['terminal', 'first-strike'] as const
export type TradeSource = (typeof TRADE_SOURCES)[number]
const TRADE_NUMBERS = ['leverage', 'marginUsd', 'sizeUsd', 'entryPrice', 'exitPrice', 'payoutUsd', 'pnlNetUsd', 'pnlPct', 'gross', 'breakEvenMovePct', 'movePct'] as const
const COST_KEYS = ['open', 'impact', 'slippage', 'borrow', 'close', 'total'] as const
export const parseTrade = (v: unknown): ServerTrade | null => {
  const t = obj(v)
  const id = str(t?.id)
  const marketId = market(t?.marketId)
  const s = side(t?.side)
  const mode = positionMode(t?.mode)
  const openedAt = isoTime(t?.openedAt)
  const closedAt = isoTime(t?.closedAt)
  const reason = closeReason(t?.reason)
  const n = TRADE_NUMBERS.map((k) => num(t?.[k]))
  const c = obj(t?.costs)
  const costs = COST_KEYS.map((k) => num(c?.[k]))
  const atr15m = numOrNull(t?.atr15m)
  const sig = [t?.signature, t?.signatureKeyId, t?.signatureVersion].map(strOrNull)
  const source = t?.source === undefined ? null : (TRADE_SOURCES.find((x) => x === t.source) ?? undefined)
  const costsGifted = t?.costsGifted === undefined ? null : (bool(t.costsGifted) ?? undefined)
  if (source === undefined || costsGifted === undefined) return null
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
    atr15m, signature, signatureKeyId, signatureVersion, source, costsGifted,
  }
}

// POST /sk/terminal/positions/:id/close { clientKey } → ClosedTradeDTO · terminal.service.ts pozisyonuKapatUc
export const postClose = (id: string, clientKey: string) =>
  apiPost(`/sk/terminal/positions/${encodeURIComponent(id)}/close`, { clientKey }, parseTrade, { auth: true })

// GET /sk/terminal/trades?cursor&limit≤50 → { items, next, monthCostsUsd } · terminal.service.ts islemler (newest first)
// One card this build cannot read does not take the page down (X408: a single Classic card used to blank the whole
// record). It keeps its place in `rows` as an unreadable row: nothing is filled in, nothing is checked, the screen
// draws «—». `items` holds only the cards read whole, for everything that counts or sums. A page whose own shape is
// not the contract is still malformed as a whole.
export type UnreadableTrade = { unreadable: true; id: string | null }
export type TradeRow = ServerTrade | UnreadableTrade
export const isUnreadable = (r: TradeRow): r is UnreadableTrade => 'unreadable' in r
export type TradePage = { items: ServerTrade[]; rows: TradeRow[]; next: string | null; monthCostsUsd: number }
export const parseTradePage: Parse<TradePage> = (body) => {
  const b = obj(body)
  const monthCostsUsd = num(b?.monthCostsUsd)
  const next = strOrNull(b?.next)
  if (!Array.isArray(b?.items) || monthCostsUsd == null || next === undefined) return null
  const items: ServerTrade[] = []
  const rows: TradeRow[] = []
  for (const x of b.items) {
    const t = parseTrade(x)
    if (t) items.push(t)
    rows.push(t ?? { unreadable: true, id: str(obj(x)?.id) })
  }
  return { items, rows, next, monthCostsUsd }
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

// ── S2-b' · the live board's copy and the player's privacy · terminal.service.ts kopyala / gizlilikOku / gizlilikYaz ──

// POST /sk/terminal/board/:userId/copy → { marketId, side, from: {id, handle}, keyboard } (the copier's own keyboard).
// Only the market and the side are copied; the margin and the key stay the player's. Nothing is opened.
// 409 COPY_BLOCKED · 409 NOTHING_TO_COPY · 404 PLAYER_NOT_FOUND.
export type BoardCopy = { marketId: TerminalMarketId; side: Side; from: { id: string; handle: string }; keyboard: KeyboardSummary }
export const parseBoardCopy: Parse<BoardCopy> = (body) => {
  const b = obj(body)
  const marketId = market(b?.marketId)
  const s = side(b?.side)
  const f = obj(b?.from)
  const id = str(f?.id)
  const handle = str(f?.handle)
  const keyboard = parseKeyboardSummary(b?.keyboard)
  return marketId && s && id && handle != null && keyboard ? { marketId, side: s, from: { id, handle }, keyboard } : null
}
export const postBoardCopy = (userId: string) => apiPost(`/sk/terminal/board/${encodeURIComponent(userId)}/copy`, {}, parseBoardCopy, { auth: true })

// GET /sk/terminal/privacy → { hideLive, blockCopy } (no row = both false) · PUT the same, at least one field.
// hideLive: the board row carries nothing live (not even flat or open) · blockCopy: visible, but copy is refused.
export type TerminalPrivacy = { hideLive: boolean; blockCopy: boolean }
export const parsePrivacy: Parse<TerminalPrivacy> = (body) => {
  const b = obj(body)
  const hideLive = bool(b?.hideLive)
  const blockCopy = bool(b?.blockCopy)
  return hideLive != null && blockCopy != null ? { hideLive, blockCopy } : null
}
export const fetchPrivacy = (signal?: AbortSignal) => apiGet('/sk/terminal/privacy', parsePrivacy, { auth: true, signal })
export const putPrivacy = (patch: Partial<TerminalPrivacy>) => apiPut('/sk/terminal/privacy', patch, parsePrivacy, { auth: true })

// ── S2-b' · equipping a keyboard · sk-klavye/kusanma.service.ts (behind SK_TERMINAL_KLAVYE_ENABLED: 404 while off,
// and then the terminal opens on the default slot, Standard +0, 1.0x) ──────────────────────────────────────────
// GET /sk/keyboard/equipped → { equipped: SkKeyboardDTO|null, keyboards: [SkKeyboardDTO & {openPositionId}],
// openPositionId }. `equipped` null = the default slot. `keyboards` = permanent + running trial + a Keeper's legend
// (an ended trial, a lost legend and Masters are not there). `openPositionId`: the open Fun position on that keyboard
// (one per keyboard; open positions stay on the keyboard that opened them when another is equipped).
// POST /sk/keyboard/equip { keyboardId } → the same body, new state · 400 MASTER_NOT_EQUIPPABLE · 404
// KEYBOARD_NOT_FOUND · 409 TRIAL_ENDED · LEGEND_LOST · EQUIP_BUSY. The same keyboard again → 200, the same answer.
export const KEYBOARD_CODES = ['MASTER_NOT_EQUIPPABLE', 'KEYBOARD_NOT_FOUND', 'TRIAL_ENDED', 'LEGEND_LOST', 'EQUIP_BUSY'] as const
export type SlotKeyboard = SkKeyboard & { openPositionId: string | null }
export type KeyboardSlots = { equipped: SkKeyboard | null; keyboards: SlotKeyboard[]; openPositionId: string | null }
export const parseKeyboardSlots: Parse<KeyboardSlots> = (body) => {
  const b = obj(body)
  if (!b || !Array.isArray(b.keyboards)) return null
  const equipped = b.equipped === null ? null : parseKeyboard(b.equipped)
  const openPositionId = strOrNull(b.openPositionId)
  if ((b.equipped !== null && !equipped) || openPositionId === undefined) return null
  const keyboards: SlotKeyboard[] = []
  for (const x of b.keyboards) {
    const k = parseKeyboard(x)
    const open = strOrNull(obj(x)?.openPositionId)
    if (!k || open === undefined || k.kind !== 'KEYBOARD') return null
    keyboards.push({ ...k, openPositionId: open })
  }
  // The equipped keyboard is one of the list (the server builds both from the same rows).
  if (equipped && !keyboards.some((k) => k.id === equipped.id && k.equipped)) return null
  return { equipped, keyboards, openPositionId }
}
export const fetchKeyboardSlots = (signal?: AbortSignal) => apiGet('/sk/keyboard/equipped', parseKeyboardSlots, { auth: true, signal })
export const postEquip = (keyboardId: string) => apiPost('/sk/keyboard/equip', { keyboardId }, parseKeyboardSlots, { auth: true })
