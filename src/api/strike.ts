import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import type { StrikeField, StrikeTopRow } from '@ch/sk-core/rules/field'
import type { GuestFailure } from './auth'
import { apiGet, apiPost, type ApiFailure, type ApiResult, type Parse } from './client'

// The First Strike, on the game server (Server Blok 136 9a2ed6a2, features/sk-onboarding/strike.service.ts). The
// server opens the position with the live BTC price, marks it, closes it at `endsAt`'s price and writes the gold; the
// web draws what it says (MIMARI-NOT-WEB-FIRST-STRIKE-2026-10-09 §1). Same calls as iOS SKUyanisStrikeServisi and
// RN sk/uyanis/servis/istemci.ts:
//   GET  /sk/onboarding                   → the module's gate for THIS account (the flag is per user; /sk/bootstrap only
//                                           says the global value)
//   POST /sk/onboarding/strike { side }   → 201 StrikeAcilisi
//   GET  /sk/onboarding/strike/:id        → 200 StrikeCanli (OPEN) or StrikeSonucu (SETTLED / VOID; the server closes
//                                           an expired strike first)
//   POST /sk/onboarding/strike/:id/close  → 200 StrikeSonucu (again: the same result)
// Field names are the server's interface names; a parser keeps exactly them and answers null for anything else.

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// A field the server types `T | null`: null stays null; undefined = broken.
function orNull<T>(v: unknown, read: (x: unknown) => T | null): T | null | undefined {
  if (v === null) return null
  const r = read(v)
  return r == null ? undefined : r
}

export type StrikeSide = 'long' | 'short'
const side = (v: unknown): StrikeSide | null => (v === 'long' || v === 'short' ? v : null)

// StrikeAcilisi (strike.service.ts :48-66). `waived` is always false: the server forgives no fee (DERSLER KARAR 3).
export type StrikeOpen = {
  strikeId: string
  side: StrikeSide
  marketId: string
  openedAt: string
  endsAt: string
  entryPrice: number
  markAtOpen: number
  margin: number
  leverage: number
  size: number
  openFee: number
  feeBps: number
  waived: false
}

// StrikeCanli (:68-79). `live=false`: no fresh price right now, the three numbers are null (never made up).
export type StrikeLive = {
  strikeId: string
  status: 'OPEN'
  side: StrikeSide
  endsAt: string
  remainingMs: number
  live: boolean
  price: number | null
  pnlNet: number | null
  pnlPct: number | null
}

// perps.rules.ts CostBreakdown.
export type StrikeCosts = { open: number; impact: number; slippage: number; borrow: number; close: number; total: number }

// StrikeSonucu (:81-102). VOID: no price at the close — no numbers, no breakdown, no field, no gold.
export type StrikeResult = {
  strikeId: string
  status: 'SETTLED' | 'VOID'
  side: StrikeSide
  openedAt: string
  closedAt: string
  reason: string
  entryPrice: number
  exitPrice: number | null
  pnlNet: number | null
  pnlPct: number | null
  won: boolean | null
  gold: number
  gross: number | null
  costs: StrikeCosts | null
  movePct: number | null
  breakEvenMovePct: number | null
  field: StrikeField | null
}

export type StrikeState = StrikeLive | StrikeResult

export const parseStrikeOpen: Parse<StrikeOpen> = (body) => {
  const b = obj(body)
  if (!b || b.waived !== false) return null
  const s = side(b.side)
  const strikeId = str(b.strikeId)
  const marketId = str(b.marketId)
  const openedAt = str(b.openedAt)
  const endsAt = str(b.endsAt)
  const n = ['entryPrice', 'markAtOpen', 'margin', 'leverage', 'size', 'openFee', 'feeBps'].map((k) => num(b[k]))
  if (!s || strikeId == null || marketId == null || openedAt == null || endsAt == null || n.some((x) => x == null)) return null
  const [entryPrice, markAtOpen, margin, leverage, size, openFee, feeBps] = n as number[]
  return { strikeId, side: s, marketId, openedAt, endsAt, entryPrice, markAtOpen, margin, leverage, size, openFee, feeBps, waived: false }
}

const parseStrikeLive = (b: Obj): StrikeLive | null => {
  const s = side(b.side)
  const strikeId = str(b.strikeId)
  const endsAt = str(b.endsAt)
  const remainingMs = num(b.remainingMs)
  const live = bool(b.live)
  const price = orNull(b.price, num)
  const pnlNet = orNull(b.pnlNet, num)
  const pnlPct = orNull(b.pnlPct, num)
  if (b.status !== 'OPEN' || !s || strikeId == null || endsAt == null || remainingMs == null || live == null) return null
  if (price === undefined || pnlNet === undefined || pnlPct === undefined) return null
  return { strikeId, status: 'OPEN', side: s, endsAt, remainingMs, live, price, pnlNet, pnlPct }
}

const parseCosts = (v: unknown): StrikeCosts | null => {
  const c = obj(v)
  const n = ['open', 'impact', 'slippage', 'borrow', 'close', 'total'].map((k) => num(c?.[k]))
  if (n.some((x) => x == null)) return null
  const [open, impact, slippage, borrow, close, total] = n as number[]
  return { open, impact, slippage, borrow, close, total }
}

// strike.rules.ts AlanSatiri { handle, pnlPct }: no tier, no plus — the server does not send a keyboard.
const parseTopRow = (v: unknown): StrikeTopRow | null => {
  const r = obj(v)
  const handle = str(r?.handle)
  const pnlPct = num(r?.pnlPct)
  return handle != null && pnlPct != null ? { handle, pnlPct } : null
}

// Alan & { playersLive } (strike.rules.ts :126-134): percentile null when nobody else struck; playersLive null when the
// online set could not be read.
const parseField = (v: unknown): StrikeField | null => {
  const f = obj(v)
  if (!f || !Array.isArray(f.top)) return null
  const top: StrikeTopRow[] = []
  for (const row of f.top) {
    const r = parseTopRow(row)
    if (!r) return null
    top.push(r)
  }
  const n = ['strikers', 'windowHours', 'rankAfter', 'rankAtZero'].map((k) => num(f[k]))
  const percentile = orNull(f.percentile, num)
  const playersLive = orNull(f.playersLive, num)
  if (n.some((x) => x == null) || percentile === undefined || playersLive === undefined) return null
  const [strikers, windowHours, rankAfter, rankAtZero] = n as number[]
  return { strikers, windowHours, percentile, rankAfter, rankAtZero, top, playersLive }
}

export const parseStrikeResult: Parse<StrikeResult> = (body) => {
  const b = obj(body)
  if (!b || (b.status !== 'SETTLED' && b.status !== 'VOID')) return null
  const s = side(b.side)
  const strikeId = str(b.strikeId)
  const openedAt = str(b.openedAt)
  const closedAt = str(b.closedAt)
  const reason = str(b.reason)
  const entryPrice = num(b.entryPrice)
  const gold = num(b.gold)
  const exitPrice = orNull(b.exitPrice, num)
  const pnlNet = orNull(b.pnlNet, num)
  const pnlPct = orNull(b.pnlPct, num)
  const won = orNull(b.won, bool)
  const gross = orNull(b.gross, num)
  const costs = orNull(b.costs, parseCosts)
  const movePct = orNull(b.movePct, num)
  const breakEvenMovePct = orNull(b.breakEvenMovePct, num)
  const field = orNull(b.field, parseField)
  if (!s || strikeId == null || openedAt == null || closedAt == null || reason == null || entryPrice == null || gold == null) return null
  const maybe = [exitPrice, pnlNet, pnlPct, won, gross, costs, movePct, breakEvenMovePct, field]
  if (maybe.some((x) => x === undefined)) return null
  return {
    strikeId,
    status: b.status,
    side: s,
    openedAt,
    closedAt,
    reason,
    entryPrice,
    exitPrice: exitPrice!,
    pnlNet: pnlNet!,
    pnlPct: pnlPct!,
    won: won!,
    gold,
    gross: gross!,
    costs: costs!,
    movePct: movePct!,
    breakEvenMovePct: breakEvenMovePct!,
    field: field!,
  }
}

// GET /sk/onboarding/strike/:id: OPEN → the live mark, otherwise the result.
export const parseStrikeState: Parse<StrikeState> = (body) => {
  const b = obj(body)
  if (!b) return null
  return b.status === 'OPEN' ? parseStrikeLive(b) : parseStrikeResult(b)
}

// GET /sk/onboarding → onboarding.service.ts onboardingDurumu (iOS reads only `completed`). Since Server Blok 166 it
// also answers whether the First Strike gold was paid (`firstStrikeRewarded`, `firstStrikeGold`: the economy ledger's
// row, ilkStrike); a server without them gives null for both, and the web keeps its earlier proofs.
export type OnboardingGate = { completed: boolean; firstStrikeRewarded: boolean | null; firstStrikeGold: number | null }
export const parseOnboardingGate: Parse<OnboardingGate> = (body) => {
  const b = obj(body)
  const completed = bool(b?.completed)
  if (completed == null) return null
  const rewarded = bool(b?.firstStrikeRewarded)
  return { completed, firstStrikeRewarded: rewarded, firstStrikeGold: rewarded ? num(b?.firstStrikeGold) : null }
}

export const fetchOnboardingGate = (signal?: AbortSignal): Promise<ApiResult<OnboardingGate>> => apiGet('/sk/onboarding', parseOnboardingGate, { auth: true, signal })
// POST /sk/onboarding/complete {} → 201 first time · 200 already · onboarding.service.ts onboardingTamamla: "Open the
// terminal" (iOS SKUyanisHesapKaydi.tamamlaYaz). On a connected account the server starts the trial here (Blok 221).
export const postOnboardingComplete = (): Promise<ApiResult<OnboardingGate>> => apiPost('/sk/onboarding/complete', {}, parseOnboardingGate, { auth: true })
// POST /sk/onboarding/beat { beat } → 200 onboardingDurumu + advanced · onboarding.service.ts beatKaydet (iOS vurusYaz, Blok 247).
// Monotone on the server: a beat behind the furthest one reached is not written, so a repeat is harmless. The first beat
// births the account's skOnboarding row, without which /complete is 409 ONBOARDING_NOT_STARTED. The web's beat ids ARE
// the Server SK_BEATS names (onboarding.rules.ts; tests/w-beat-247.test.ts K2), so no map is needed.
export const postOnboardingBeat = (beat: BeatId): Promise<ApiResult<OnboardingGate>> => apiPost('/sk/onboarding/beat', { beat }, parseOnboardingGate, { auth: true })
export const postStrike = (s: StrikeSide): Promise<ApiResult<StrikeOpen>> => apiPost('/sk/onboarding/strike', { side: s }, parseStrikeOpen, { auth: true })
export const fetchStrike = (id: string, signal?: AbortSignal): Promise<ApiResult<StrikeState>> =>
  apiGet(`/sk/onboarding/strike/${encodeURIComponent(id)}`, parseStrikeState, { auth: true, signal })
export const postStrikeClose = (id: string): Promise<ApiResult<StrikeResult>> => apiPost(`/sk/onboarding/strike/${encodeURIComponent(id)}/close`, {}, parseStrikeResult, { auth: true })

// The service's refusal codes (strike.service.ts HttpError … 'CODE'); tests/w-strike-sunucu K3 holds them to the source.
export const STRIKE_CODES = ['ACCOUNT_REQUIRED', 'PRICE_OFFLINE', 'STRIKE_OPEN', 'STRIKE_NOT_FOUND'] as const

// What a refusal means to the player — iOS SKStrikeHatasi.sinifla / RN cekirdek/kurallar.ts strikeHatasi, one to one
// (names kept: kaynak izi). No result is ever made up from a refusal.
export type StrikeFailure = 'fiyatYok' | 'acikStrikeVar' | 'modulKapali' | 'ulasilamadi'
export function strikeFailure(r: { ok?: false; reason?: ApiFailure; status?: number; code?: string }): StrikeFailure {
  if (r.status === 409 && r.code === 'PRICE_OFFLINE') return 'fiyatYok'
  if (r.status === 409 && r.code === 'STRIKE_OPEN') return 'acikStrikeVar'
  // 404: the flag is off for this account (or the strike is not this account's) · 401 / no session · no account row.
  if (r.status === 404 || r.status === 401 || r.reason === 'signed-out' || (r.status === 409 && r.code === 'ACCOUNT_REQUIRED')) return 'modulKapali'
  return 'ulasilamadi'
}
export const STRIKE_NOTE_KEY: Record<StrikeFailure, string> = {
  fiyatYok: 'strike:error.price',
  acikStrikeVar: 'strike:error.open',
  modulKapali: 'strike:offer.closed',
  ulasilamadi: 'strike:error.net',
}

// The strike press makes the guest first (api/auth.ts ensureGuestSession, Blok 152). One player line per reason; a role
// that already has its words keeps them: no sign-in on this build = the wallet's line, no answer = the strike's own.
export const GUEST_NOTE_KEY: Record<GuestFailure, string> = {
  unconfigured: 'wallet:closed.build',
  offline: 'strike:error.net',
  closed: 'strike:guest.closed',
  'signed-out': 'strike:guest.signedOut',
  refused: 'strike:guest.refused',
  malformed: 'strike:guest.malformed',
}

// One poll a second; the last one wakes at the server's `remainingMs`, so the result never waits a whole interval.
// Unknown (no answer) or ≤ 0 (the server has not closed it yet) → the interval: no tight loop. iOS SKStrikeYoklama.
export const STRIKE_POLL_MS = 1000
export function nextPollMs(remainingMs?: number | null): number {
  if (remainingMs == null || !(remainingMs > 0)) return STRIKE_POLL_MS
  return Math.min(STRIKE_POLL_MS, remainingMs)
}
