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
