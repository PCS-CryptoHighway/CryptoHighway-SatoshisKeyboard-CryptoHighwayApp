import { apiGet, apiPost, type Parse } from './client'

// The Arcade as the game server keeps it (DERSLER KARAR 135 b: on the web the only ledger is the server). Seven routes
// under /sk/arcade, behind SK_ARCADE_ENABLED (off → 404 'closed'); a player without an account is refused
// ACCOUNT_REQUIRED. Types follow the server's DTOs (Server `origin/sk` b8b76c6f, features/sk-arcade/arcade.service.ts;
// the interface beside each type). The pools hold only real entries; the board ranks only real settled entries. A
// parser keeps only what the contract promises and answers null for anything else, so a changed server shows up as
// 'malformed', never as a made-up value.

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// undefined = the field is not the contract; null = the server said null.
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))
const boolOrNull = (v: unknown): boolean | null | undefined => (v === null ? null : (bool(v) ?? undefined))
function oneOf<T extends string>(v: unknown, values: readonly T[]): T | null {
  return typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : null
}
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
const numbers = (v: unknown): number[] | null => list(v, num)

export const ARCADE_SIDES = ['up', 'down'] as const
export type ArcadeSide = (typeof ARCADE_SIDES)[number]
export type ArcadePools = { up: number; down: number }
const parsePools = (v: unknown): ArcadePools | null => {
  const p = obj(v)
  const up = num(p?.up)
  const down = num(p?.down)
  return up != null && down != null ? { up, down } : null
}

// The refusals of POST /sk/arcade/entry (409), each with its own line on the screen.
export const ENTRY_REFUSALS = ['ROUND_LOCKED', 'ALREADY_IN', 'NO_GOLD', 'NO_FUNDS', 'PRICE_OFFLINE', 'ACCOUNT_REQUIRED'] as const
export type EntryRefusal = (typeof ENTRY_REFUSALS)[number]

// ── pools and rounds ────────────────────────────────────────────────────────

// GET /sk/arcade/round?pool= → ArcadeTuru. `live` = a fresh tick right now: without it the keys wait.
export type ArcadeRound = {
  id: string
  poolId: string
  market: string
  openAt: string
  lockAt: string
  closeAt: string
  roundMs: number
  callLeadMs: number
  entryGold: number
  stakes: number[]
  defaultStake: number
  pools: ArcadePools
  entries: number
  live: boolean
  myEntryId: string | null
}
export const ROUND_FIELDS = ['id', 'poolId', 'market', 'openAt', 'lockAt', 'closeAt', 'roundMs', 'callLeadMs', 'entryGold', 'stakes', 'defaultStake', 'pools', 'entries', 'live', 'myEntryId'] as const
export const parseArcadeRound: Parse<ArcadeRound> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const poolId = str(b?.poolId)
  const market = str(b?.market)
  const openAt = str(b?.openAt)
  const lockAt = str(b?.lockAt)
  const closeAt = str(b?.closeAt)
  const roundMs = num(b?.roundMs)
  const callLeadMs = num(b?.callLeadMs)
  const entryGold = num(b?.entryGold)
  const stakes = numbers(b?.stakes)
  const defaultStake = num(b?.defaultStake)
  const pools = parsePools(b?.pools)
  const entries = num(b?.entries)
  const live = bool(b?.live)
  const myEntryId = strOrNull(b?.myEntryId)
  if (!id || !poolId || !market || !openAt || !lockAt || !closeAt || roundMs == null || callLeadMs == null || entryGold == null) return null
  if (!stakes || defaultStake == null || !pools || entries == null || live == null || myEntryId === undefined) return null
  return { id, poolId, market, openAt, lockAt, closeAt, roundMs, callLeadMs, entryGold, stakes, defaultStake, pools, entries, live, myEntryId }
}

// One pool and its called round · ArcadeHavuzKarti.
export type ArcadePoolCard = {
  id: string
  market: string
  name: string
  symbol: string
  source: string
  roundMs: number
  stock: boolean
  live: boolean
  round: { id: string; openAt: string; lockAt: string; closeAt: string }
  pools: ArcadePools
  entries: number
  myEntryId: string | null
}
export const POOL_CARD_FIELDS = ['id', 'market', 'name', 'symbol', 'source', 'roundMs', 'stock', 'live', 'round', 'pools', 'entries', 'myEntryId'] as const
const parsePoolCard = (v: unknown): ArcadePoolCard | null => {
  const c = obj(v)
  const id = str(c?.id)
  const market = str(c?.market)
  const name = str(c?.name)
  const symbol = str(c?.symbol)
  const source = str(c?.source)
  const roundMs = num(c?.roundMs)
  const stock = bool(c?.stock)
  const live = bool(c?.live)
  const r = obj(c?.round)
  const round = { id: str(r?.id), openAt: str(r?.openAt), lockAt: str(r?.lockAt), closeAt: str(r?.closeAt) }
  const pools = parsePools(c?.pools)
  const entries = num(c?.entries)
  const myEntryId = strOrNull(c?.myEntryId)
  if (!id || !market || !name || !symbol || !source || roundMs == null || stock == null || live == null) return null
  if (!round.id || !round.openAt || !round.lockAt || !round.closeAt || !pools || entries == null || myEntryId === undefined) return null
  return { id, market, name, symbol, source, roundMs, stock, live, round: { id: round.id, openAt: round.openAt, lockAt: round.lockAt, closeAt: round.closeAt }, pools, entries, myEntryId }
}

// GET /sk/arcade/pools → ArcadeHavuzlari: only the announced coins, BTC-1m first.
export type ArcadePoolList = { pools: ArcadePoolCard[]; entryGold: number; stakes: number[]; defaultStake: number; callLeadMs: number }
export const parseArcadePools: Parse<ArcadePoolList> = (body) => {
  const b = obj(body)
  const pools = list(b?.pools, parsePoolCard)
  const entryGold = num(b?.entryGold)
  const stakes = numbers(b?.stakes)
  const defaultStake = num(b?.defaultStake)
  const callLeadMs = num(b?.callLeadMs)
  if (!pools || entryGold == null || !stakes || defaultStake == null || callLeadMs == null) return null
  return { pools, entryGold, stakes, defaultStake, callLeadMs }
}

// ── entering and following an entry ─────────────────────────────────────────

// POST /sk/arcade/entry → 201 ArcadeGirisi. The stake (virtual $) and the entry gold leave the wallet on the server,
// in one transaction; the browser adds and takes nothing.
export type ArcadeEntry = { id: string; round: string; poolId: string; side: ArcadeSide; stake: number; lockAt: string; closeAt: string }
export const parseArcadeEntry: Parse<ArcadeEntry> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const round = str(b?.round)
  const poolId = str(b?.poolId)
  const side = oneOf(b?.side, ARCADE_SIDES)
  const stake = num(b?.stake)
  const lockAt = str(b?.lockAt)
  const closeAt = str(b?.closeAt)
  if (!id || !round || !poolId || !side || stake == null || !lockAt || !closeAt) return null
  return { id, round, poolId, side, stake, lockAt, closeAt }
}

export const ENTRY_STATUSES = ['OPEN', 'LOCKED', 'SETTLED', 'VOID'] as const
export type ArcadeEntryStatus = (typeof ENTRY_STATUSES)[number]
export const OUTCOMES = ['win', 'loss', 'refund'] as const
export type ArcadeOutcome = (typeof OUTCOMES)[number]

// GET /sk/arcade/entry/:id → ArcadeDurumu. Asking settles what is due (lock and close at those moments' own price).
// VOID: the price could not be measured, stake and gold come back. `refund` with a winning side: a one-sided round,
// the stake comes back, the gold stays (D1).
type StatusCommon = { poolId: string; market: string; side: ArcadeSide; stake: number; lockAt: string; closeAt: string; remainingMs: number; live: boolean }
export type ArcadeOpen = StatusCommon & { status: 'OPEN'; multiple: number }
export type ArcadeLocked = StatusCommon & { status: 'LOCKED'; lockPrice: number; price: number | null; multiple: number | null; streakDays: number | null }
export type ArcadeSettled = StatusCommon & {
  status: 'SETTLED' | 'VOID'
  lockPrice: number | null
  finalPools: ArcadePools
  multiple: number | null
  outcome: ArcadeOutcome | null
  winningSide: ArcadeSide | null
  payout: number | null
  profit: number | null
  jackpot: boolean | null
  closePrice: number | null
  refundedGold: boolean
  streakDays: number | null
}
export type ArcadeStatus = ArcadeOpen | ArcadeLocked | ArcadeSettled
export const parseArcadeStatus: Parse<ArcadeStatus> = (body) => {
  const b = obj(body)
  const status = oneOf(b?.status, ENTRY_STATUSES)
  const poolId = str(b?.poolId)
  const market = str(b?.market)
  const side = oneOf(b?.side, ARCADE_SIDES)
  const stake = num(b?.stake)
  const lockAt = str(b?.lockAt)
  const closeAt = str(b?.closeAt)
  const remainingMs = num(b?.remainingMs)
  const live = bool(b?.live)
  if (!status || !poolId || !market || !side || stake == null || !lockAt || !closeAt || remainingMs == null || live == null) return null
  const common: StatusCommon = { poolId, market, side, stake, lockAt, closeAt, remainingMs, live }
  if (status === 'OPEN') {
    const multiple = num(b?.multiple)
    return multiple == null ? null : { status, ...common, multiple }
  }
  if (status === 'LOCKED') {
    const lockPrice = num(b?.lockPrice)
    const price = numOrNull(b?.price)
    const multiple = numOrNull(b?.multiple)
    const streakDays = numOrNull(b?.streakDays)
    if (lockPrice == null || price === undefined || multiple === undefined || streakDays === undefined) return null
    return { status, ...common, lockPrice, price, multiple, streakDays }
  }
  const lockPrice = numOrNull(b?.lockPrice)
  const finalPools = parsePools(b?.finalPools)
  const multiple = numOrNull(b?.multiple)
  const outcome = b?.outcome === null ? null : oneOf(b?.outcome, OUTCOMES)
  const winningSide = b?.winningSide === null ? null : oneOf(b?.winningSide, ARCADE_SIDES)
  const payout = numOrNull(b?.payout)
  const profit = numOrNull(b?.profit)
  const jackpot = boolOrNull(b?.jackpot)
  const closePrice = numOrNull(b?.closePrice)
  const refundedGold = bool(b?.refundedGold)
  const streakDays = numOrNull(b?.streakDays)
  if (lockPrice === undefined || !finalPools || multiple === undefined || (b?.outcome !== null && !outcome) || (b?.winningSide !== null && !winningSide)) return null
  if (payout === undefined || profit === undefined || jackpot === undefined || closePrice === undefined || refundedGold == null || streakDays === undefined) return null
  return { status, ...common, lockPrice, finalPools, multiple, outcome, winningSide, payout, profit, jackpot, closePrice, refundedGold, streakDays }
}

// One of the player's own entries · ArcadeGirisOzeti.
export type ArcadeEntrySummary = {
  id: string
  roundId: string
  poolId: string
  market: string
  side: ArcadeSide
  stake: number
  status: ArcadeEntryStatus
  lockAt: string
  closeAt: string
  outcome: ArcadeOutcome | null
  payout: number | null
  profit: number | null
  jackpot: boolean | null
  createdAt: string
}
export const SUMMARY_FIELDS = ['id', 'roundId', 'poolId', 'market', 'side', 'stake', 'status', 'lockAt', 'closeAt', 'outcome', 'payout', 'profit', 'jackpot', 'createdAt'] as const
const parseSummary = (v: unknown): ArcadeEntrySummary | null => {
  const e = obj(v)
  const id = str(e?.id)
  const roundId = str(e?.roundId)
  const poolId = str(e?.poolId)
  const market = str(e?.market)
  const side = oneOf(e?.side, ARCADE_SIDES)
  const stake = num(e?.stake)
  const status = oneOf(e?.status, ENTRY_STATUSES)
  const lockAt = str(e?.lockAt)
  const closeAt = str(e?.closeAt)
  const outcome = e?.outcome === null ? null : oneOf(e?.outcome, OUTCOMES)
  const payout = numOrNull(e?.payout)
  const profit = numOrNull(e?.profit)
  const jackpot = boolOrNull(e?.jackpot)
  const createdAt = str(e?.createdAt)
  if (!id || !roundId || !poolId || !market || !side || stake == null || !status || !lockAt || !closeAt || !createdAt) return null
  if ((e?.outcome !== null && !outcome) || payout === undefined || profit === undefined || jackpot === undefined) return null
  return { id, roundId, poolId, market, side, stake, status, lockAt, closeAt, outcome, payout, profit, jackpot, createdAt }
}

// GET /sk/arcade/entries?cursor&limit → ArcadeGirislerim, newest first. `winsInARow`: back from the last settled
// entry to the first loss or refund.
export type ArcadeEntries = { entries: ArcadeEntrySummary[]; nextCursor: string | null; winsInARow: number }
export const parseArcadeEntries: Parse<ArcadeEntries> = (body) => {
  const b = obj(body)
  const entries = list(b?.entries, parseSummary)
  const nextCursor = strOrNull(b?.nextCursor)
  const winsInARow = num(b?.winsInARow)
  if (!entries || nextCursor === undefined || winsInARow == null) return null
  return { entries, nextCursor, winsInARow }
}

// ── results and the board ───────────────────────────────────────────────────

export const ROUND_RESULTS = ['up', 'down', 'flat', 'void'] as const
export type ArcadeRoundResult = (typeof ROUND_RESULTS)[number]
// One real round of a pool · ArcadeSonucSatiri. A round nobody entered leaves no row; no result is made up.
export type ArcadeResultRow = { roundId: string; lockAt: string; closeAt: string; lockPrice: number | null; closePrice: number | null; result: ArcadeRoundResult; pools: ArcadePools; entries: number }
const parseResultRow = (v: unknown): ArcadeResultRow | null => {
  const r = obj(v)
  const roundId = str(r?.roundId)
  const lockAt = str(r?.lockAt)
  const closeAt = str(r?.closeAt)
  const lockPrice = numOrNull(r?.lockPrice)
  const closePrice = numOrNull(r?.closePrice)
  const result = oneOf(r?.result, ROUND_RESULTS)
  const pools = parsePools(r?.pools)
  const entries = num(r?.entries)
  if (!roundId || !lockAt || !closeAt || lockPrice === undefined || closePrice === undefined || !result || !pools || entries == null) return null
  return { roundId, lockAt, closeAt, lockPrice, closePrice, result, pools, entries }
}

// GET /sk/arcade/results?pool=&limit= → ArcadeSonuclari. `streak` ("UP x3") only from real settled rounds; else null.
export type ArcadeResults = { poolId: string; results: ArcadeResultRow[]; streak: { side: 'up' | 'down' | 'flat'; count: number } | null }
export const parseArcadeResults: Parse<ArcadeResults> = (body) => {
  const b = obj(body)
  const poolId = str(b?.poolId)
  const results = list(b?.results, parseResultRow)
  const s = obj(b?.streak)
  const streakSide = oneOf(s?.side, ['up', 'down', 'flat'] as const)
  const streakCount = num(s?.count)
  if (!poolId || !results) return null
  if (b?.streak !== null && (!streakSide || streakCount == null)) return null
  return { poolId, results, streak: b?.streak === null ? null : { side: streakSide!, count: streakCount! } }
}

// One player on today's Arcade board · ArcadeBoardSatiri.
export type ArcadeBoardRow = { rank: number; userId: string; handle: string; profit: number; rounds: number; you: boolean }
const parseBoardRow = (v: unknown): ArcadeBoardRow | null => {
  const r = obj(v)
  const rank = num(r?.rank)
  const userId = str(r?.userId)
  const handle = str(r?.handle)
  const profit = num(r?.profit)
  const rounds = num(r?.rounds)
  const you = bool(r?.you)
  return rank != null && userId && handle != null && profit != null && rounds != null && you != null ? { rank, userId, handle, profit, rounds, you } : null
}

// GET /sk/arcade/board?window=today → ArcadeBoard: today's (UTC) Arcade profit, computed from real settled entries.
export type ArcadeBoard = { window: 'today'; windowStart: string; rows: ArcadeBoardRow[]; me: ArcadeBoardRow | null; players: number }
export const parseArcadeBoard: Parse<ArcadeBoard> = (body) => {
  const b = obj(body)
  const window = b?.window === 'today' ? 'today' : null
  const windowStart = str(b?.windowStart)
  const rows = list(b?.rows, parseBoardRow)
  const me = b?.me === null ? null : parseBoardRow(b?.me)
  const players = num(b?.players)
  if (!window || !windowStart || !rows || (b?.me !== null && !me) || players == null) return null
  return { window, windowStart, rows, me, players }
}

// ── calls ───────────────────────────────────────────────────────────────────

const query = (q: Record<string, string | number | undefined>) => {
  const parts = Object.entries(q).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
  return parts.length ? `?${parts.join('&')}` : ''
}

export const fetchArcadePools = (signal?: AbortSignal) => apiGet('/sk/arcade/pools', parseArcadePools, { auth: true, signal })
export const fetchArcadeRound = (pool?: string, signal?: AbortSignal) => apiGet(`/sk/arcade/round${query({ pool })}`, parseArcadeRound, { auth: true, signal })
export type ArcadeEntryRequest = ({ roundId: string; poolId?: never } | { poolId: string; roundId?: never }) & { side: ArcadeSide; stake: number }
export const postArcadeEntry = (body: ArcadeEntryRequest) => apiPost('/sk/arcade/entry', body, parseArcadeEntry, { auth: true })
export const fetchArcadeEntries = (opts: { cursor?: string; limit?: number } = {}, signal?: AbortSignal) =>
  apiGet(`/sk/arcade/entries${query(opts)}`, parseArcadeEntries, { auth: true, signal })
export const fetchArcadeEntry = (id: string, signal?: AbortSignal) => apiGet(`/sk/arcade/entry/${encodeURIComponent(id)}`, parseArcadeStatus, { auth: true, signal })
export const fetchArcadeResults = (pool: string, limit?: number, signal?: AbortSignal) =>
  apiGet(`/sk/arcade/results${query({ pool, limit })}`, parseArcadeResults, { auth: true, signal })
export const fetchArcadeBoard = (signal?: AbortSignal) => apiGet('/sk/arcade/board?window=today', parseArcadeBoard, { auth: true, signal })

// The awakening's Arcade beat (Server sk.kimlikli.route.ts /sk/onboarding/arcade/*): the same handlers and bodies as
// /sk/arcade, behind the same flag and account gate; the round is the server's default pool (iOS SKUyanisArcadeServisi,
// RN sk/uyanis/servis/istemci.ts).
export const fetchOnboardingArcadeRound = (signal?: AbortSignal) => apiGet('/sk/onboarding/arcade/round', parseArcadeRound, { auth: true, signal })
export const postOnboardingArcadeEntry = (body: { roundId: string; side: ArcadeSide; stake: number }) => apiPost('/sk/onboarding/arcade/entry', body, parseArcadeEntry, { auth: true })
export const fetchOnboardingArcadeEntry = (id: string, signal?: AbortSignal) =>
  apiGet(`/sk/onboarding/arcade/entry/${encodeURIComponent(id)}`, parseArcadeStatus, { auth: true, signal })
