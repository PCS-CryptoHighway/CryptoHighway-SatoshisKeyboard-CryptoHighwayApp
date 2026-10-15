// LFA Laser: the Server's passive harvest (Web Blok 349 · DERSLER KARAR 112 D-3 · 54 · 53 · 73; iOS TycoonService.swift
// + TycoonOnizleme.swift, RN 340 tycoon.service.ts).
//
//   GET  /v3/tycoon/overload/preview → { data: { pendingAmount, offlineHours, capped, baselineAt, calculatedAt,
//                                                canClaim, ratePerHour, maxHours } }   (reads only, writes nothing)
//   POST /v3/tycoon/overload         → { data: { claimed, amount, offlineHours, ratePerHour?, maxHours? } }
//
// The amount, the rate, the cap, the threshold and the gate are the Server's alone (tycoon.service.ts `hesaplaBirikim`,
// one formula): the web writes none of them, every number drawn is the answer's. Amounts are P1X digit strings; the
// card draws them as virtual $ (P1X ÷ 100). Refusals: 401 · 403 ACCOUNT_LINK_REQUIRED (KARAR 54 a: collecting needs
// Apple or Google; what was built stays) · 5xx.
//
// Unreadable is not empty: a missing field, a wrong type or an amount that is not digits makes the whole answer
// unreadable ('malformed' → the card says OFFLINE); nothing is filled in with a zero. The P1X → virtual $ text is the
// repo's one P1X formatter (api/coins.ts p1xToUsd, KARAR 52 h).
import { apiGet, apiRequest, inData, type ApiResult, type Parse } from './client'

export type TycoonPreview = {
  /** What a claim would pay now, P1X (the Server's string; the claim pays the same). */
  pendingAmount: string
  offlineHours: number
  /** The raw time reached the Server's cap: a fact, not urgency. */
  capped: boolean
  baselineAt: string
  calculatedAt: string
  /** KARAR 54 (b): false → what was built is shown, and the reward wall stands where CLAIM would. */
  canClaim: boolean
  /** P1X per hour, the Server's RATE_META. */
  ratePerHour: string
  /** The cap in hours, the Server's RATE_META. */
  maxHours: number
}

export type TycoonClaim = { claimed: boolean; amount: string; offlineHours: number; ratePerHour?: string; maxHours?: number }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
/** A P1X amount: digits only (the Server's `amount.toString()`). */
export const isP1x = (v: unknown): v is string => isString(v) && /^\d+$/.test(v)

export const parseTycoonPreview: Parse<TycoonPreview> = inData((v) => {
  if (!isObject(v)) return null
  const { pendingAmount, offlineHours, capped, baselineAt, calculatedAt, canClaim, ratePerHour, maxHours } = v
  if (!isP1x(pendingAmount) || !isNumber(offlineHours) || !isBool(capped) || !isString(baselineAt) || !isString(calculatedAt)) return null
  if (!isBool(canClaim) || !isP1x(ratePerHour) || !isNumber(maxHours)) return null
  return { pendingAmount, offlineHours, capped, baselineAt, calculatedAt, canClaim, ratePerHour, maxHours }
})

export const parseTycoonClaim: Parse<TycoonClaim> = inData((v) => {
  if (!isObject(v) || !isBool(v.claimed) || !isP1x(v.amount) || !isNumber(v.offlineHours)) return null
  const claim: TycoonClaim = { claimed: v.claimed, amount: v.amount, offlineHours: v.offlineHours }
  // The rate meta is optional (iOS reads it optional); when it is there, its type must hold.
  if (v.ratePerHour != null) {
    if (!isP1x(v.ratePerHour)) return null
    claim.ratePerHour = v.ratePerHour
  }
  if (v.maxHours != null) {
    if (!isNumber(v.maxHours)) return null
    claim.maxHours = v.maxHours
  }
  return claim
})

export const fetchTycoonPreview = (signal?: AbortSignal): Promise<ApiResult<TycoonPreview>> =>
  apiGet('/v3/tycoon/overload/preview', parseTycoonPreview, { auth: true, signal })

/** No body: the window, the amount and the gate are the Server's (`claimPassiveHarvest`). */
export const postTycoonClaim = (): Promise<ApiResult<TycoonClaim>> => apiRequest('/v3/tycoon/overload', parseTycoonClaim, { auth: true, method: 'POST' })

/** 403 ACCOUNT_LINK_REQUIRED: KARAR 53/54 reward gate → the link path. */
export const needsAccountLink = (r: ApiResult<unknown>): boolean => !r.ok && r.status === 403 && r.code === 'ACCOUNT_LINK_REQUIRED'
