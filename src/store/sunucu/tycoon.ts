import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiFailure } from '../../api/client'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import { fetchTycoonPreview, needsAccountLink, postTycoonClaim, type TycoonClaim, type TycoonPreview } from '../../api/tycoon'
import { answerOf, refresh, type Answer } from './ekonomi'

// LFA Laser, the Server layer (Web Blok 349 · KARAR 112 D-3): the passive harvest's preview and its claim. The card on
// the wallet page draws only `laserYieldView` of what is held here (iOS LaserHasatGorunumu, RN LaserYieldCard): the
// same states on every client. Nothing is counted in this browser; without a session nothing is asked.

type LaserState = {
  /** The preview's answer; undefined = not answered yet. */
  preview?: Answer<TycoonPreview>
  /** The last claim's answer this session (null = none yet): the result block, and claimed:false → "nothing waiting". */
  last: TycoonClaim | null
  busy: boolean
}

export const useLaser = create<LaserState>()(() => ({ last: null, busy: false }))

// Another session (or none) must not see the last player's harvest.
subscribeSession(() => useLaser.setState({ preview: undefined, last: null, busy: false }, true))

// The preview grows with time; read again once a minute while the card is on screen (and after every claim).
export const LASER_PREVIEW_MS = 60_000

export async function refreshLaserPreview(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) return
  const r = await fetchTycoonPreview()
  if (getSession()?.uid !== uid) return
  useLaser.setState({ preview: answerOf(r) })
}

export function useLaserPreview(): Answer<TycoonPreview> | undefined {
  useEffect(
    () => holdPoll('v3/tycoon:preview', LASER_PREVIEW_MS, (signal) => fetchTycoonPreview(signal), (r) => useLaser.setState({ preview: answerOf(r) }), true),
    [],
  )
  return useLaser((s) => s.preview)
}

export type LaserClaimOutcome =
  | { kind: 'claimed'; claim: TycoonClaim }
  /** The Server paid nothing (the window was empty or already taken): no celebration. */
  | { kind: 'empty'; claim: TycoonClaim }
  /** 403 ACCOUNT_LINK_REQUIRED: the link path (KARAR 53/36). */
  | { kind: 'link' }
  | { kind: 'busy' }
  | { kind: 'failed'; reason: ApiFailure; code?: string }

// One claim at a time; the Server is the one gate (its window is idempotent), this only spares a second request.
export async function claimLaserYield(): Promise<LaserClaimOutcome> {
  const uid = getSession()?.uid
  if (!uid) return { kind: 'failed', reason: 'signed-out' }
  if (useLaser.getState().busy) return { kind: 'busy' }
  useLaser.setState({ busy: true })
  try {
    const r = await postTycoonClaim()
    if (getSession()?.uid !== uid) return { kind: 'failed', reason: 'signed-out' }
    if (r.ok) {
      useLaser.setState({ last: r.data })
      // The money landed on the Server: the wallet is read again, never patched here.
      await Promise.all([...(r.data.claimed ? [refresh('wallet')] : []), refreshLaserPreview()])
      return r.data.claimed ? { kind: 'claimed', claim: r.data } : { kind: 'empty', claim: r.data }
    }
    await refreshLaserPreview()
    if (needsAccountLink(r)) return { kind: 'link' }
    return { kind: 'failed', reason: r.reason, ...(r.code ? { code: r.code } : {}) }
  } finally {
    if (getSession()?.uid === uid) useLaser.setState({ busy: false })
  }
}

// ── the card's states, without React ───────────────────────────────────────────────────────────────────────────────

export type LaserStatus = { kind: 'ready' } | { kind: 'none' } | { kind: 'capped'; hours: number }
export type LaserYieldView = {
  asking: boolean
  /** Unreadable (any failure): the OFFLINE badge, no number, CLAIM closed. */
  offline: boolean
  /** P1X strings and hours, the Server's; null = not drawn. */
  pendingP1x: string | null
  rateP1x: string | null
  maxHours: number | null
  status: LaserStatus | null
  /** 'wall': KARAR 53 (d/e) — a CLAIM the Server would refuse is not drawn; the reward wall stands there. */
  button: 'open' | 'closed' | 'wall'
}

const somethingWaiting = (p1x: string) => /[1-9]/.test(p1x)

export function laserYieldView(preview: Answer<TycoonPreview> | undefined, last: TycoonClaim | null): LaserYieldView {
  const empty = { pendingP1x: null, rateP1x: null, maxHours: null, status: null, button: 'closed' as const }
  if (preview === undefined) return { asking: true, offline: false, ...empty }
  if (preview.data === null) return { asking: false, offline: true, ...empty }
  const p = preview.data
  const waiting = somethingWaiting(p.pendingAmount)
  const status: LaserStatus = last && !last.claimed ? { kind: 'none' } : p.capped ? { kind: 'capped', hours: p.maxHours } : waiting ? { kind: 'ready' } : { kind: 'none' }
  const button = !p.canClaim ? 'wall' : waiting ? 'open' : 'closed'
  return { asking: false, offline: false, pendingP1x: p.pendingAmount, rateP1x: p.ratePerHour, maxHours: p.maxHours, status, button }
}
