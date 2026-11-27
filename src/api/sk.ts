import { apiGet, apiPost, inData, type ApiResult, type Parse } from './client'

// The game server's endpoints the web reads, typed after the server's own return statements (Server `origin/sk`
// 07838f36; file and function beside each type). A parser keeps only what the contract promises and answers null
// for anything else, so a changed server shows up as 'malformed', never as a made-up value.
// Field names stay the server's own, Turkish ones included (kaynak izi): one name, one meaning.

// ── shape helpers ───────────────────────────────────────────────────────────

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
function list<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const out: T[] = []
  for (const x of v) {
    const parsed = item(x)
    if (parsed == null) return null
    out.push(parsed)
  }
  return out
}

// ── public: no session needed ───────────────────────────────────────────────

// GET /sk/time → { iso, epochMs, saatOfsetMs } · features/sk/sk.service.ts serverTime (Server issue 436: `epochMs` = wall clock +
// `saatOfsetMs`, the presenter offset, 0 in production). An older server sends no `saatOfsetMs` → 0 (iOS issue 500 `?? 0`).
export type ServerTime = { iso: string; epochMs: number; saatOfsetMs: number }
export const parseServerTime: Parse<ServerTime> = (body) => {
  const b = obj(body)
  const iso = str(b?.iso)
  const epochMs = num(b?.epochMs)
  const saatOfsetMs = num(b?.saatOfsetMs) ?? 0
  return iso != null && epochMs != null ? { iso, epochMs, saatOfsetMs } : null
}
/** iOS SKSunucuZamaniDTO.duvarEpochMs (issue 500): the server's wall instant `epochMs − saatOfsetMs` — the Train clock's source. */
export const wallEpochMs = (t: ServerTime) => t.epochMs - t.saatOfsetMs

// GET /sk/bootstrap → { time, globalFlags, ios } · features/sk/sk.controller.ts bootstrapHandler
export type Bootstrap = { time: ServerTime; globalFlags: Record<string, boolean> }
export const parseBootstrap: Parse<Bootstrap> = (body) => {
  const b = obj(body)
  const time = parseServerTime(b?.time)
  const flags = obj(b?.globalFlags)
  if (!time || !flags) return null
  const globalFlags: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(flags)) if (typeof v === 'boolean') globalFlags[k] = v
  return { time, globalFlags }
}

// GET /market/klines?symbol&interval&limit → { data: { symbol, interval, source, candles[] } } · features/market/klines.*
// 404 while SK_BOOTSTRAP_ENABLED is off, 400 for a coin the server does not list, 503 KLINES_OFFLINE.
export type Kline = { openTime: number; open: number; high: number; low: number; close: number; volume: number; closeTime: number }
export type Klines = { symbol: string; interval: string; source: string; candles: Kline[] }
const parseKline = (v: unknown): Kline | null => {
  const k = obj(v)
  const f = ['openTime', 'open', 'high', 'low', 'close', 'volume', 'closeTime'].map((key) => num(k?.[key]))
  if (f.some((x) => x == null)) return null
  const [openTime, open, high, low, close, volume, closeTime] = f as number[]
  return { openTime, open, high, low, close, volume, closeTime }
}
export const parseKlines: Parse<Klines> = inData((data) => {
  const d = obj(data)
  const symbol = str(d?.symbol)
  const interval = str(d?.interval)
  const source = str(d?.source)
  const candles = list(d?.candles, parseKline)
  return symbol && interval && source && candles ? { symbol, interval, source, candles } : null
})

// The server's interval set (market/klines.schema.ts KLINE_ARALIK_MS); a Train lesson passes its own `IV` constant as a string.
export type KlineInterval = '1m' | '3m' | '5m' | '15m' | '30m' | '1h' | '2h' | '4h' | '6h' | '8h' | '12h' | '1d' | '3d' | '1w'
// `startTime` (ms): R3-PLAN (g), the P05 round replay and the P06 run from the server's start moment; omitted = the last `limit`.
export function fetchKlines(coin: string, interval: KlineInterval | string, limit: number, signal?: AbortSignal, startTime?: number): Promise<ApiResult<Klines>> {
  const q = `symbol=${encodeURIComponent(coin)}&interval=${encodeURIComponent(interval)}&limit=${Math.max(1, Math.min(1_000, Math.round(limit)))}${startTime != null && Number.isFinite(startTime) ? `&startTime=${Math.max(0, Math.round(startTime))}` : ''}`
  return apiGet(`/market/klines?${q}`, parseKlines, { signal })
}
// GET /market/mark-klines?symbol&interval&limit → the perp mark candles (P08 `tasfiye`; Server mark-klines.*). Same shape as klines.
export function fetchMarkKlines(coin: string, interval: KlineInterval | string, limit: number, signal?: AbortSignal): Promise<ApiResult<Klines>> {
  const q = `symbol=${encodeURIComponent(coin)}&interval=${encodeURIComponent(interval)}&limit=${Math.max(1, Math.min(1_000, Math.round(limit)))}`
  return apiGet(`/market/mark-klines?${q}`, parseKlines, { signal })
}

// GET /sk/kaynak-izi → { surum, kayitlar[] } · features/sk/sk.controller.ts kaynakIziHandler (the source trail, DERSLER KARAR 13)
// Server features/sk/kaynak-izi.service.ts OyuncuKaydi (24b2d3c7): `belge.erisim_tarihi` and every
// `gercek_karsilik` field but `metin` may be null.
export type Bilingual = { en: string; tr: string }
export type SourceTrailRecord = {
  kod: string
  kategori: string
  durum: string
  balon: { kisa: Bilingual; kaynak: Bilingual | null; oyunda: Bilingual | null; gercekte: Bilingual | null }
  belge: { url: string; erisim_tarihi: string | null } | null
  olcum: { saat_utc: string; sonuc: Bilingual } | null
  // The real-world counterpart of a game rule (only some records carry one).
  gercek_karsilik: { url: string | null; erisim_tarihi: string | null; metin: Bilingual } | null
  canli: boolean
}
export type SourceTrail = { surum: number; kayitlar: SourceTrailRecord[] }
const bilingual = (v: unknown): Bilingual | null => {
  const b = obj(v)
  const en = str(b?.en)
  const tr = str(b?.tr)
  return en != null && tr != null ? { en, tr } : null
}
const maybeBilingual = (v: unknown): Bilingual | null | undefined => (v == null ? null : (bilingual(v) ?? undefined))
const parseTrailRecord = (v: unknown): SourceTrailRecord | null => {
  const r = obj(v)
  const balon = obj(r?.balon)
  const kod = str(r?.kod)
  const kategori = str(r?.kategori)
  const durum = str(r?.durum)
  const kisa = bilingual(balon?.kisa)
  const kaynak = maybeBilingual(balon?.kaynak)
  const oyunda = maybeBilingual(balon?.oyunda)
  const gercekte = maybeBilingual(balon?.gercekte)
  if (!kod || !kategori || !durum || !kisa || kaynak === undefined || oyunda === undefined || gercekte === undefined) return null
  if (typeof r?.canli !== 'boolean') return null
  const b = obj(r.belge)
  const o = obj(r.olcum)
  const g = obj(r.gercek_karsilik)
  const belgeUrl = str(b?.url)
  const belgeTarih = strOrNull(b?.erisim_tarihi)
  const belge = belgeUrl != null && belgeTarih !== undefined ? { url: belgeUrl, erisim_tarihi: belgeTarih } : null
  const sonuc = o ? bilingual(o.sonuc) : null
  const olcum = o && str(o.saat_utc) != null && sonuc ? { saat_utc: o.saat_utc as string, sonuc } : null
  const metin = g ? bilingual(g.metin) : null
  const gUrl = strOrNull(g?.url)
  const gTarih = strOrNull(g?.erisim_tarihi)
  const gercek_karsilik = metin && gUrl !== undefined && gTarih !== undefined ? { url: gUrl, erisim_tarihi: gTarih, metin } : null
  return { kod, kategori, durum, balon: { kisa, kaynak, oyunda, gercekte }, belge, olcum, gercek_karsilik, canli: r.canli }
}
export const parseSourceTrail: Parse<SourceTrail> = (body) => {
  const b = obj(body)
  const surum = num(b?.surum)
  const kayitlar = list(b?.kayitlar, parseTrailRecord)
  return surum != null && kayitlar ? { surum, kayitlar } : null
}

export const fetchServerTime = (signal?: AbortSignal) => apiGet('/sk/time', parseServerTime, { signal })
export const fetchBootstrap = (signal?: AbortSignal) => apiGet('/sk/bootstrap', parseBootstrap, { signal })
export const fetchSourceTrail = (signal?: AbortSignal) => apiGet('/sk/kaynak-izi', parseSourceTrail, { signal })

// GET /sk/kaynak-izi/:kod/canli → { kod, saat_utc, sonuc, kayitla_ayni } · kaynak-izi.service.ts CanliSonuc
// Measured at the moment of asking (only records with `canli: true`); 503 when the outside source did not answer.
export type SourceTrailLive = { kod: string; saat_utc: string; sonuc: Bilingual; kayitla_ayni: boolean }
export const parseSourceTrailLive: Parse<SourceTrailLive> = (body) => {
  const b = obj(body)
  const kod = str(b?.kod)
  const saat = str(b?.saat_utc)
  const sonuc = bilingual(b?.sonuc)
  return kod && saat != null && sonuc && typeof b?.kayitla_ayni === 'boolean' ? { kod, saat_utc: saat, sonuc, kayitla_ayni: b.kayitla_ayni } : null
}
export const fetchSourceTrailLive = (code: string, signal?: AbortSignal) =>
  apiGet(`/sk/kaynak-izi/${encodeURIComponent(code)}/canli`, parseSourceTrailLive, { signal })

// ── signed-in: 401 without a session, so these are not even asked before W3 identity ──────────────────────────

// GET /sk/terminal/board → { players, rows[≤20], me } · features/sk-terminal/terminal.service.ts tahta (Fun, today 00:00 UTC)
// Behind SK_TERMINAL_ENABLED (404 while off). The ranking is the day's closed Fun trades (PnL ÷ margin). Since S2-b'
// (Server 3eab805d) each row also says what the player holds NOW: `marketId` is the live position's market or null
// (flat or hidden; it no longer means "the last symbol closed"), `state` live · flat · hidden, `position` (entry,
// leverage, the keyboard it was opened on, age, PnL% — null when the price is offline), `copyable`, and `keyboard`
// (the player's equipped keyboard). A hidden row carries nothing live, not even flat or open.
// A row from an older server (no `state`) is read as before: no live claim at all (`state` null).
export type FunBoardState = 'live' | 'flat' | 'hidden'
export type FunBoardPosition = {
  marketId: string
  side: 'long' | 'short'
  entryPrice: number
  leverage: number
  keyboard: { tier: string; plus: number; name: string }
  openedAt: string
  ageMs: number
  pnlPct: number | null
}
export type FunBoardKeyboard = { id: string | null; name: string; tier: string; plus: number; leverage: number }
export type FunBoardRow = {
  id: string
  handle: string
  pnlPct: number
  marketId: string | null
  rank: number
  state: FunBoardState | null
  side: 'long' | 'short' | null
  position: FunBoardPosition | null
  copyable: boolean
  keyboard: FunBoardKeyboard | null
}
const boardSide = (v: unknown): 'long' | 'short' | null => (v === 'long' || v === 'short' ? v : null)
const parseBoardPosition = (v: unknown): FunBoardPosition | null => {
  const p = obj(v)
  const marketId = str(p?.marketId)
  const s = boardSide(p?.side)
  const entryPrice = num(p?.entryPrice)
  const leverage = num(p?.leverage)
  const k = obj(p?.keyboard)
  const tier = str(k?.tier)
  const plus = num(k?.plus)
  const name = str(k?.name)
  const openedAt = str(p?.openedAt)
  const ageMs = num(p?.ageMs)
  const pnlPct = p?.pnlPct === null ? null : num(p?.pnlPct)
  if (!marketId || !s || entryPrice == null || leverage == null || !tier || plus == null || name == null || !openedAt || ageMs == null) return null
  if (p?.pnlPct !== null && pnlPct == null) return null
  return { marketId, side: s, entryPrice, leverage, keyboard: { tier, plus, name }, openedAt, ageMs, pnlPct }
}
const parseBoardKeyboard = (v: unknown): FunBoardKeyboard | null => {
  const k = obj(v)
  const id = strOrNull(k?.id)
  const name = str(k?.name)
  const tier = str(k?.tier)
  const plus = num(k?.plus)
  const leverage = num(k?.leverage)
  return id !== undefined && name != null && tier && plus != null && leverage != null ? { id, name, tier, plus, leverage } : null
}
const parseFunRow = (v: unknown): FunBoardRow | null => {
  const r = obj(v)
  const id = str(r?.id)
  const handle = str(r?.handle)
  const pnlPct = num(r?.pnlPct)
  const marketId = strOrNull(r?.marketId)
  const rank = num(r?.rank)
  if (id == null || handle == null || pnlPct == null || marketId === undefined || rank == null) return null
  if (r?.state === undefined) return { id, handle, pnlPct, marketId: null, rank, state: null, side: null, position: null, copyable: false, keyboard: null }
  const state = r.state === 'live' || r.state === 'flat' || r.state === 'hidden' ? r.state : null
  const side = r.side === null ? null : boardSide(r.side)
  const position = r.position === null ? null : parseBoardPosition(r.position)
  const copyable = typeof r.copyable === 'boolean' ? r.copyable : null
  const keyboard = r.keyboard === null ? null : parseBoardKeyboard(r.keyboard)
  if (!state || (r.side !== null && !side) || (r.position !== null && !position) || copyable == null || (r.keyboard !== null && !keyboard)) return null
  // The three states are exclusive: only 'live' carries a market, a side and a position.
  if (state === 'live' ? !position || !side || marketId == null : position != null || side != null || marketId != null || copyable) return null
  return { id, handle, pnlPct, marketId, rank, state, side, position, copyable, keyboard }
}
export type FunBoard = { players: number; rows: FunBoardRow[]; me: FunBoardRow | null }
export const parseFunBoard: Parse<FunBoard> = (body) => {
  const b = obj(body)
  const players = num(b?.players)
  const rows = list(b?.rows, parseFunRow)
  const me = b?.me === null ? null : parseFunRow(b?.me)
  if (players == null || !rows || (b?.me !== null && me === null)) return null
  return { players, rows, me }
}
export const fetchFunBoard = (signal?: AbortSignal) => apiGet('/sk/terminal/board', parseFunBoard, { auth: true, signal })

// GET /sk/boards?lane&window → BoardDto · features/sk-kesim/kesim.service.ts board (first 100 rows + me)
// Behind SK_CUTOFF_ENABLED (404 while off); a lane with no source yet is 404 LANE_NOT_INSTALLED.
// `reward` (Server Blok 87, KARAR 76 b): what that rank pays on the lane, from the same rule as `boards/me`'s preview
// and the cutoff's payment (KEYS in key units). A server before it sends none: null, and no reward is drawn for the row.
export type BoardReward = { key: number; h2o: number; gold: number }
export type LaneBoardRow = { rank: number; userId: string; handle: string; score: number; you: boolean; reward: BoardReward | null }
export type LaneBoard = {
  lane: string
  lanes: string[]
  window: string
  windowStart: string
  cutoffAt: string
  frozen: boolean
  source: string
  players: number
  rows: LaneBoardRow[]
  me: LaneBoardRow | null
}
const parseLaneRow = (v: unknown): LaneBoardRow | null => {
  const r = obj(v)
  const rank = num(r?.rank)
  const userId = str(r?.userId)
  const handle = str(r?.handle)
  const score = num(r?.score)
  const reward = r?.reward === undefined ? null : parseBoardReward(r.reward)
  if (reward === undefined) return null
  return rank != null && userId != null && handle != null && score != null && typeof r?.you === 'boolean' ? { rank, userId, handle, score, you: r.you, reward } : null
}
// Present means whole: three numbers, or the row is not the contract (undefined).
const parseBoardReward = (v: unknown): BoardReward | undefined => {
  const w = obj(v)
  const key = num(w?.key)
  const h2o = num(w?.h2o)
  const gold = num(w?.gold)
  return key != null && h2o != null && gold != null ? { key, h2o, gold } : undefined
}
export const parseLaneBoard: Parse<LaneBoard> = (body) => {
  const b = obj(body)
  const lane = str(b?.lane)
  const lanes = list(b?.lanes, str)
  const window = str(b?.window)
  const windowStart = str(b?.windowStart)
  const cutoffAt = str(b?.cutoffAt)
  const source = str(b?.source)
  const players = num(b?.players)
  const rows = list(b?.rows, parseLaneRow)
  const me = b?.me === null ? null : parseLaneRow(b?.me)
  if (!lane || !lanes || !window || !windowStart || !cutoffAt || source == null || players == null || !rows) return null
  if (typeof b?.frozen !== 'boolean' || (b?.me !== null && me === null)) return null
  return { lane, lanes, window, windowStart, cutoffAt, frozen: b.frozen, source, players, rows, me }
}
// The server's lane ids (features/sk-kesim/kesim.rules.ts KulvarId).
export type ServerLane =
  | 'tradeAvg' | 'account' | 'team'
  | 'play' | 'arcade' | 'manip' | 'lfa' | 'mergeFall' | 'arena'
  | 'weeklyTradeAvg' | 'weeklyAccount' | 'monthlyTradeAvg' | 'monthlyAccount'
export function fetchLaneBoard(lane: ServerLane, window: 'today' | number = 'today', signal?: AbortSignal): Promise<ApiResult<LaneBoard>> {
  return apiGet(`/sk/boards?lane=${lane}&window=${window}`, parseLaneBoard, { auth: true, signal })
}

// GET /chat/history?channel=world&limit → { data: { channel, messages[] } } · features/chat/chat.controller.ts
// (newest first, ≤ 100, blocked senders already removed). The same message shape arrives live as WS `chat:message`
// with `channel` added (features/chat/chat.socket.ts).
export type ServerChatMessage = { id: string; senderId: string; senderUsername: string | null; body: string; createdAt: string }
export const parseChatMessage = (v: unknown): ServerChatMessage | null => {
  const m = obj(v)
  const id = str(m?.id)
  const senderId = str(m?.senderId)
  const senderUsername = strOrNull(m?.senderUsername)
  const body = str(m?.body)
  const createdAt = str(m?.createdAt)
  return id && senderId && senderUsername !== undefined && body != null && createdAt ? { id, senderId, senderUsername, body, createdAt } : null
}
export type ChatHistory = { channel: string; messages: ServerChatMessage[] }
export const parseChatHistory: Parse<ChatHistory> = inData((data) => {
  const d = obj(data)
  const channel = str(d?.channel)
  const messages = list(d?.messages, parseChatMessage)
  return channel && messages ? { channel, messages } : null
})
export const fetchChatHistory = (limit = 50, signal?: AbortSignal) => apiGet(`/chat/history?channel=world&limit=${limit}`, parseChatHistory, { auth: true, signal })

// WS `chat:sendResult` → { ok: true, messageId, channel, aliciSayisi } | { ok: false, kod, mesaj, bitis? } · chat.socket.ts
export type ChatSendResult = { ok: true; messageId: string; channel: string } | { ok: false; kod: string; mesaj: string; bitis?: string }
export const parseChatSendResult = (v: unknown): ChatSendResult | null => {
  const r = obj(v)
  if (r?.ok === true) {
    const messageId = str(r.messageId)
    const channel = str(r.channel)
    return messageId && channel ? { ok: true, messageId, channel } : null
  }
  if (r?.ok === false) {
    const kod = str(r.kod)
    const mesaj = str(r.mesaj)
    const bitis = str(r.bitis)
    return kod && mesaj != null ? { ok: false, kod, mesaj, ...(bitis ? { bitis } : {}) } : null
  }
  return null
}

// WS `onlineCount` → { count } · sockets/wssOnline.ts presenceYayinYap (to `presence` subscribers)
export const parseOnlineCount = (v: unknown): number | null => {
  const count = num(obj(v)?.count)
  return count != null && count >= 0 ? count : null
}

// GET /sk/flow → { threshold, items[≤20], liq10m, windowMs, at } · features/sk-akis/akis.service.ts akis
// The game's own big positions (anonymous, size as a band), not Jupiter's. Behind SK_FLOW_ENABLED.
export type FlowBand = { minUsd: number; maxUsd: number | null }
export type FlowItem = { id: string; kind: 'open' | 'liquidation'; marketId: string; side: 'long' | 'short'; mode: 'fun' | 'ranked'; leverage: number; band: FlowBand; at: string }
export type Flow = { threshold: { usd: number; op: string; sourceCode: string }; items: FlowItem[]; liq10m: { longs: number; shorts: number; count: number }; windowMs: number; at: string }
const parseFlowItem = (v: unknown): FlowItem | null => {
  const i = obj(v)
  const band = obj(i?.band)
  const minUsd = num(band?.minUsd)
  const maxUsd = band?.maxUsd === null ? null : num(band?.maxUsd)
  const id = str(i?.id)
  const marketId = str(i?.marketId)
  const leverage = num(i?.leverage)
  const at = str(i?.at)
  const kind = i?.kind === 'open' || i?.kind === 'liquidation' ? i.kind : null
  const side = i?.side === 'long' || i?.side === 'short' ? i.side : null
  const mode = i?.mode === 'fun' || i?.mode === 'ranked' ? i.mode : null
  if (!id || !marketId || leverage == null || !at || !kind || !side || !mode || minUsd == null || (band?.maxUsd !== null && maxUsd == null)) return null
  return { id, kind, marketId, side, mode, leverage, band: { minUsd, maxUsd }, at }
}
export const parseFlow: Parse<Flow> = (body) => {
  const b = obj(body)
  const t = obj(b?.threshold)
  const l = obj(b?.liq10m)
  const usd = num(t?.usd)
  const op = str(t?.op)
  const sourceCode = str(t?.sourceCode)
  const items = list(b?.items, parseFlowItem)
  const longs = num(l?.longs)
  const shorts = num(l?.shorts)
  const count = num(l?.count)
  const windowMs = num(b?.windowMs)
  const at = str(b?.at)
  if (usd == null || !op || !sourceCode || !items || longs == null || shorts == null || count == null || windowMs == null || !at) return null
  return { threshold: { usd, op, sourceCode }, items, liq10m: { longs, shorts, count }, windowMs, at }
}
export const fetchFlow = (signal?: AbortSignal) => apiGet('/sk/flow', parseFlow, { auth: true, signal })

// GET /sk/flow/totals → { threshold, open:{count,longs,shorts}, byMarket[], liq10m, windowMs, at } · akis.service.ts akisToplamlari
// Counts only (never a size): the open big positions on each side.
export type FlowTotals = { threshold: Flow['threshold']; open: { count: number; longs: number; shorts: number }; byMarket: Array<{ marketId: string; longs: number; shorts: number }>; liq10m: Flow['liq10m']; windowMs: number; at: string }
const parseFlowThreshold = (v: unknown): Flow['threshold'] | null => {
  const t = obj(v)
  const usd = num(t?.usd)
  const op = str(t?.op)
  const sourceCode = str(t?.sourceCode)
  return usd == null || !op || !sourceCode ? null : { usd, op, sourceCode }
}
const parseFlowMarketCount = (v: unknown) => {
  const m = obj(v)
  const marketId = str(m?.marketId)
  const longs = num(m?.longs)
  const shorts = num(m?.shorts)
  return marketId && longs != null && shorts != null ? { marketId, longs, shorts } : null
}
export const parseFlowTotals: Parse<FlowTotals> = (body) => {
  const b = obj(body)
  const threshold = parseFlowThreshold(b?.threshold)
  const o = obj(b?.open)
  const l = obj(b?.liq10m)
  const count = num(o?.count)
  const longs = num(o?.longs)
  const shorts = num(o?.shorts)
  const byMarket = list(b?.byMarket, parseFlowMarketCount)
  const lLongs = num(l?.longs)
  const lShorts = num(l?.shorts)
  const lCount = num(l?.count)
  const windowMs = num(b?.windowMs)
  const at = str(b?.at)
  if (!threshold || count == null || longs == null || shorts == null || !byMarket || lLongs == null || lShorts == null || lCount == null || windowMs == null || !at) return null
  return { threshold, open: { count, longs, shorts }, byMarket, liq10m: { longs: lLongs, shorts: lShorts, count: lCount }, windowMs, at }
}
export const fetchFlowTotals = (signal?: AbortSignal) => apiGet('/sk/flow/totals', parseFlowTotals, { auth: true, signal })

// GET /sk/flow/liquidations → { threshold, items[≤20 liquidations, 24 h], sinceMs, at } · akis.service.ts akisLikidasyonlari
export type FlowLiquidations = { threshold: Flow['threshold']; items: FlowItem[]; sinceMs: number; at: string }
export const parseFlowLiquidations: Parse<FlowLiquidations> = (body) => {
  const b = obj(body)
  const threshold = parseFlowThreshold(b?.threshold)
  const items = list(b?.items, parseFlowItem)
  const sinceMs = num(b?.sinceMs)
  const at = str(b?.at)
  if (!threshold || !items || sinceMs == null || !at) return null
  return { threshold, items, sinceMs, at }
}
export const fetchFlowLiquidations = (signal?: AbortSignal) => apiGet('/sk/flow/liquidations', parseFlowLiquidations, { auth: true, signal })

// GET /users/:uid/notifications → { data[], cursor, limit } · features/notification/delivery/delivery.service.ts
// getNotificationsDeliveryList (player view: only the caller's SENT deliveries, newest first).
export type ServerNotice = { id: string; title: string; body: string; deepLink: string | null; imageUrl: string | null; sentAt: string | null; openedAt: string | null; topic: string | null }
const parseNotice = (v: unknown): ServerNotice | null => {
  const n = obj(v)
  const id = str(n?.id)
  const title = str(n?.title)
  const body = str(n?.body)
  const rest = (['deepLink', 'imageUrl', 'sentAt', 'openedAt', 'topic'] as const).map((k) => (n?.[k] === undefined ? null : strOrNull(n[k])))
  if (!id || title == null || body == null || rest.some((x) => x === undefined)) return null
  const [deepLink, imageUrl, sentAt, openedAt, topic] = rest as Array<string | null>
  return { id, title, body, deepLink, imageUrl, sentAt, openedAt, topic }
}
export type NoticePage = { items: ServerNotice[]; cursor: string | null }
export const parseNoticePage: Parse<NoticePage> = (body) => {
  const b = obj(body)
  const items = list(b?.data, parseNotice)
  const cursor = b?.cursor == null ? null : str(b.cursor)
  return items ? { items, cursor } : null
}
export const fetchNotices = (uid: string, limit = 20, signal?: AbortSignal) =>
  apiGet(`/users/${encodeURIComponent(uid)}/notifications?limit=${limit}`, parseNoticePage, { auth: true, signal })

// GET /users/:uid/notifications/unread-count → { data: { count } } · same service, getUnreadNotificationCount
export const parseUnreadCount: Parse<number> = inData((data) => {
  const count = num(obj(data)?.count)
  return count != null && count >= 0 ? count : null
})
export const fetchUnreadCount = (uid: string, signal?: AbortSignal) =>
  apiGet(`/users/${encodeURIComponent(uid)}/notifications/unread-count`, parseUnreadCount, { auth: true, signal })

// ── event markets: parimutuel (DERSLER Karar (e), M3 D1–D5) ─────────────────────────────────────────────────────
// No price and no market maker: each side's pool is real stakes, and the odds are what $1 returns if that side wins
// (stake included; null while the side is empty). Only `crypto-line` markets exist. Behind SK_EVENTS_ENABLED.

// GET /sk/events → { markets[], stakes, defaultStake } · features/sk-etkinlik/etkinlik.service.ts piyasalariListele
export type EventSide = 'yes' | 'no'
export type ServerEventMarket = {
  id: string
  kind: string
  symbol: string
  pair: string
  line: number
  listPrice: number
  listPriceAt: string
  openAt: string
  lockAt: string
  resolvesAt: string
  status: 'OPEN' | 'LOCKED' | 'RESOLVED' | 'VOID'
  pools: { yes: number; no: number }
  entries: number
  odds: { yes: number | null; no: number | null }
  live: boolean
  price: number | null
  resolvePrice: number | null
  outcome: 'yes' | 'no' | 'flat' | null
  createdBy: string
  sourceCodes: string[]
}
export type ServerEvents = { markets: ServerEventMarket[]; stakes: number[]; defaultStake: number }

const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))
const STATUSES = ['OPEN', 'LOCKED', 'RESOLVED', 'VOID'] as const
const OUTCOMES = ['yes', 'no', 'flat'] as const

export const parseEventMarket = (v: unknown): ServerEventMarket | null => {
  const m = obj(v)
  const pools = obj(m?.pools)
  const odds = obj(m?.odds)
  const strings = (['id', 'kind', 'symbol', 'pair', 'listPriceAt', 'openAt', 'lockAt', 'resolvesAt', 'createdBy'] as const).map((k) => str(m?.[k]))
  const numbers = [m?.line, m?.listPrice, pools?.yes, pools?.no, m?.entries].map(num)
  const nullable = [odds?.yes, odds?.no, m?.price, m?.resolvePrice].map(numOrNull)
  const status = STATUSES.find((s) => s === m?.status)
  const outcome = m?.outcome === null ? null : OUTCOMES.find((o) => o === m?.outcome)
  const sourceCodes = list(m?.sourceCodes, str)
  if (strings.some((x) => x == null) || numbers.some((x) => x == null) || nullable.some((x) => x === undefined)) return null
  if (!status || outcome === undefined || !sourceCodes || typeof m?.live !== 'boolean') return null
  const [id, kind, symbol, pair, listPriceAt, openAt, lockAt, resolvesAt, createdBy] = strings as string[]
  const [line, listPrice, poolYes, poolNo, entries] = numbers as number[]
  const [oddsYes, oddsNo, price, resolvePrice] = nullable as Array<number | null>
  return {
    id, kind, symbol, pair, line, listPrice, listPriceAt, openAt, lockAt, resolvesAt, status,
    pools: { yes: poolYes, no: poolNo }, entries, odds: { yes: oddsYes, no: oddsNo },
    live: m.live, price, resolvePrice, outcome, createdBy, sourceCodes,
  }
}
export const parseEvents: Parse<ServerEvents> = (body) => {
  const b = obj(body)
  const markets = list(b?.markets, parseEventMarket)
  const stakes = list(b?.stakes, num)
  const defaultStake = num(b?.defaultStake)
  return markets && stakes && defaultStake != null ? { markets, stakes, defaultStake } : null
}
export const fetchEvents = (signal?: AbortSignal) => apiGet('/sk/events', parseEvents, { auth: true, signal })

// The player's position on one side of a market · etkinlik.service.ts EtkinlikPozisyonu (stake in virtual $)
export type ServerEventPosition = {
  id: string
  marketId: string
  side: EventSide
  stake: number
  buys: number
  multiple: number | null
  outcome: 'win' | 'loss' | 'refund' | null
  payout: number | null
  profit: number | null
  settledAt: string | null
}
const POSITION_OUTCOMES = ['win', 'loss', 'refund'] as const
export const parseEventPosition = (v: unknown): ServerEventPosition | null => {
  const p = obj(v)
  const id = str(p?.id)
  const marketId = str(p?.marketId)
  const side = p?.side === 'yes' || p?.side === 'no' ? p.side : null
  const stake = num(p?.stake)
  const buys = num(p?.buys)
  const nullable = [p?.multiple, p?.payout, p?.profit].map(numOrNull)
  const outcome = p?.outcome === null ? null : POSITION_OUTCOMES.find((o) => o === p?.outcome)
  const settledAt = strOrNull(p?.settledAt)
  if (!id || !marketId || !side || stake == null || buys == null || nullable.some((x) => x === undefined) || outcome === undefined || settledAt === undefined) return null
  const [multiple, payout, profit] = nullable as Array<number | null>
  return { id, marketId, side, stake, buys, multiple, outcome, payout, profit, settledAt }
}

// GET /sk/events/positions → { positions[], nextBefore } · etkinlik.service.ts pozisyonlarim (newest first, ≤ 50)
export type EventPositions = { positions: ServerEventPosition[]; nextBefore: string | null }
export const parseEventPositions: Parse<EventPositions> = (body) => {
  const b = obj(body)
  const positions = list(b?.positions, parseEventPosition)
  const nextBefore = strOrNull(b?.nextBefore)
  return positions && nextBefore !== undefined ? { positions, nextBefore } : null
}
export const fetchEventPositions = (limit = 20, signal?: AbortSignal) =>
  apiGet(`/sk/events/positions?limit=${limit}`, parseEventPositions, { auth: true, signal })

// POST /sk/events/:id/position { side, stake } → 201 position + { pools, odds } · etkinlik.service.ts pozisyonAl
// 409: ROUND_LOCKED · MARKET_RESOLVED · NO_FUNDS · PRICE_OFFLINE · ACCOUNT_REQUIRED.
export type EventBuy = ServerEventPosition & { pools: { yes: number; no: number }; odds: { yes: number | null; no: number | null } }
export const parseEventBuy: Parse<EventBuy> = (body) => {
  const position = parseEventPosition(body)
  const b = obj(body)
  const pools = obj(b?.pools)
  const odds = obj(b?.odds)
  const yes = num(pools?.yes)
  const no = num(pools?.no)
  const oddsYes = numOrNull(odds?.yes)
  const oddsNo = numOrNull(odds?.no)
  if (!position || yes == null || no == null || oddsYes === undefined || oddsNo === undefined) return null
  return { ...position, pools: { yes, no }, odds: { yes: oddsYes, no: oddsNo } }
}
export const postEventPosition = (marketId: string, side: EventSide, stake: number) =>
  apiPost(`/sk/events/${encodeURIComponent(marketId)}/position`, { side, stake }, parseEventBuy, { auth: true })
