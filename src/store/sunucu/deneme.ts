import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { DEMO } from '@ch/sk-core/config/demo-params'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import type { ServerGuide, ServerTrial, TrialKeyboard } from '../../api/ilerleme'
import { getSession, subscribeSession, useSession } from '../../api/session'
import { onFrame } from '../../api/ws'
import { clock } from '../../core/clock'
import { useClockNow } from '../../core/useTicker'
import { ensureOnboardingCompleted } from '../../screens/onboarding/complete'
import { refreshGuide, useIlerleme, useServerGuide, type Answer } from './ilerleme'
import { refreshKeyboardSlots } from './terminal'

// The trial as the game server keeps it (GET /sk/path `trial` = Server deneme.service.ts DenemeDurumu, Blok 221):
// the first 30 minutes on the server's clock, the Ancient at 10 and the Legendary at 20 born on the server's read,
// embers at 30, the daily five-minute replay. Nothing is counted here: this file derives the chip's phase from the
// server's instants on the game clock (core/clock.ts carries the server's offset), notices what changed between two
// answers (a new unlock, the end, a replay) for the cinematics, and asks the guide again at the moments the server
// names. This browser's own trial (store.ts grantTrial, engine.ts) keeps running for a server that has not answered a
// trial — null (not started, or SK_TRIAL_ENABLED off), 404, offline; once the server has answered one, it is the only
// source (WEB-TRIAL-MIMARI-NOTU.md §4–§5).

export type TrialPhase = 'none' | 'live' | 'ending' | 'ended' | 'replay'
export type TrialView = {
  phase: TrialPhase
  // The first 30 minutes' end, or the replay keyboard's; null when nothing runs.
  endsAtMs: number | null
  remainingMs: number
  // The newest trial keyboard still out (the server's order: by serial), the one the chip names.
  keyboard: TrialKeyboard | null
  // The next instant the server's answer changes (an unlock, the end): the guide is read again then.
  dueAtMs: number | null
}

const at = (iso: string | null) => (iso == null ? NaN : Date.parse(iso))
const stillOut = (trial: ServerTrial, now: number) => trial.keyboards.filter((k) => at(k.trialEndsAt) > now)

export function trialView(trial: ServerTrial | null, now: number): TrialView {
  if (!trial) return { phase: 'none', endsAtMs: null, remainingMs: 0, keyboard: null, dueAtMs: null }
  const out = stillOut(trial, now)
  const keyboard = out[out.length - 1] ?? null
  if (!trial.ended) {
    const endsAtMs = at(trial.endsAt)
    const remainingMs = Math.max(0, endsAtMs - now)
    const nextAt = trial.next ? at(trial.startedAt) + trial.next.atMs : Number.POSITIVE_INFINITY
    const dueAtMs = Math.min(nextAt, endsAtMs)
    if (remainingMs <= 0) return { phase: 'ended', endsAtMs, remainingMs: 0, keyboard: null, dueAtMs }
    return { phase: remainingMs <= DEMO.trial.endWarnMs ? 'ending' : 'live', endsAtMs, remainingMs, keyboard, dueAtMs }
  }
  if (keyboard) {
    const endsAtMs = at(keyboard.trialEndsAt)
    return { phase: 'replay', endsAtMs, remainingMs: Math.max(0, endsAtMs - now), keyboard, dueAtMs: endsAtMs }
  }
  return { phase: 'ended', endsAtMs: null, remainingMs: 0, keyboard: null, dueAtMs: null }
}

// ── what changed between two answers: the cinematics' cues ─────────────────────────────────────────────────────────

export type ServerUnlockShow = { tier: string; plus: number; keyboardId: string | null; replay: boolean }
export type ServerEndShow = { tiers: string[]; at: number; replay: boolean }
type Shows = { unlockShow: ServerUnlockShow | null; endShow: ServerEndShow | null }
export const useDeneme = create<Shows>()(() => ({ unlockShow: null, endShow: null }))

type Seen = { unlocked: Set<string>; keyboards: Map<string, string>; ended: boolean }
let seen: Seen | null = null

// Each answer against the one before. The first answer of a visit shows nothing: a page opened at minute 12 (or
// after the end) does not replay what already happened — the local rule's `stale` ending, kept.
export function noteServerTrial(trial: ServerTrial | null, now: number): void {
  if (!trial) {
    seen = null
    return
  }
  const out = stillOut(trial, now)
  const next: Seen = { unlocked: new Set(trial.unlocked.map((u) => u.tier)), keyboards: new Map(out.map((k) => [k.id, k.tier])), ended: trial.ended }
  if (seen) {
    const patch: Partial<Shows> = {}
    if (!seen.ended && !trial.ended) {
      // Minute 10 and minute 20 (atMs > 0): the Paragon of minute 0 is the strike's, not a cinematic.
      const fresh = trial.unlocked.filter((u) => u.atMs > 0 && !seen!.unlocked.has(u.tier))
      const u = fresh[fresh.length - 1]
      if (u) patch.unlockShow = { tier: u.tier, plus: u.plus, keyboardId: out.find((k) => k.tier === u.tier)?.id ?? null, replay: false }
    } else if (!seen.ended && trial.ended) {
      const tiers = [...seen.keyboards.values()]
      if (tiers.length > 0) patch.endShow = { tiers, at: now, replay: false }
    } else {
      // After the end: a replay keyboard comes (five minutes) and goes.
      const came = out.filter((k) => !seen!.keyboards.has(k.id))
      const k = came[came.length - 1]
      if (k) patch.unlockShow = { tier: k.tier, plus: k.plus, keyboardId: k.id, replay: true }
      const gone = [...seen.keyboards].filter(([id]) => !next.keyboards.has(id)).map(([, tier]) => tier)
      if (gone.length > 0) patch.endShow = { tiers: gone, at: now, replay: true }
    }
    if (Object.keys(patch).length > 0) useDeneme.setState(patch)
  }
  seen = next
}

export const dismissServerUnlock = () => useDeneme.setState({ unlockShow: null })
export const dismissServerEnd = () => useDeneme.setState({ endShow: null })
export function resetServerTrial(): void {
  seen = null
  useDeneme.setState({ unlockShow: null, endShow: null })
}

// Every guide answer passes through the detector; another player's session starts over.
useIlerleme.subscribe((s, prev) => {
  if (s.guide !== prev.guide) noteServerTrial(s.guide?.data?.trial ?? null, clock.now())
})
subscribeSession(() => resetServerTrial())

// engine.ts: while the server's trial is answered, this browser's own phases pass in silence (no second cinematic).
export const localTrialShows = (): boolean => useIlerleme.getState().guide?.data?.trial == null

// ── the chip's source ──────────────────────────────────────────────────────────────────────────────────────────────

export type ChipTrial = { source: 'server' | 'local'; tier: string; name: string | null; remainingMs: number; ending: boolean }
type LocalKeyboard = { tier: Tier; trialEndsAt: number | null }

// The server's trial when it has answered one (live, ending or a replay; ended = no chip, whatever the local clock
// says); this browser's own trial keyboard only while the server has not answered a trial.
export function chipTrial(guide: Answer<ServerGuide> | undefined, local: ReadonlyArray<LocalKeyboard>, now: number): ChipTrial | null {
  const trial = guide?.data?.trial ?? null
  if (trial) {
    const v = trialView(trial, now)
    if (v.phase === 'none' || v.phase === 'ended') return null
    const tier = v.keyboard?.tier ?? trial.unlocked[trial.unlocked.length - 1]?.tier ?? 'paragon'
    return { source: 'server', tier, name: v.keyboard?.name ?? null, remainingMs: v.remainingMs, ending: v.remainingMs <= DEMO.trial.endWarnMs }
  }
  const trials = local.filter((k) => k.trialEndsAt != null && k.trialEndsAt > now)
  const t = trials[trials.length - 1]
  if (!t || t.trialEndsAt == null) return null
  const remainingMs = t.trialEndsAt - now
  return { source: 'local', tier: t.tier, name: null, remainingMs, ending: remainingMs <= DEMO.trial.endWarnMs }
}

// ── the WS nudge ───────────────────────────────────────────────────────────────────────────────────────────────────

// WS `sk:wallet` reason 'trial' (Server sk-cuzdan/cuzdan.socket.ts): the trial started, or embers — the guide and
// the keyboard slot (the equipped keyboard changes with the embers) are read again. Other reasons are ekonomi.ts's.
export function onTrialNudge(payload: unknown): void {
  if ((payload as { reason?: unknown } | null)?.reason !== 'trial' || !getSession()) return
  void refreshGuide()
  void refreshKeyboardSlots()
}
export function holdTrialNudge(): () => void {
  return onFrame('sk:wallet', onTrialNudge)
}

// ── the hook the top bar and the cinematics read ───────────────────────────────────────────────────────────────────

export function useServerTrial(): TrialView & Shows & { guide: Answer<ServerGuide> | undefined; trial: ServerTrial | null } {
  const guide = useServerGuide()
  const uid = useSession((s) => s.uid)
  const now = useClockNow(500)
  const shows = useDeneme()
  const trial = guide?.data?.trial ?? null
  const view = trialView(trial, now)
  // At the server's own instants (an unlock, the end), once each: the server births the row on its read.
  const asked = useRef<number | null>(null)
  useEffect(() => {
    if (view.dueAtMs == null || view.dueAtMs > now || asked.current === view.dueAtMs) return
    asked.current = view.dueAtMs
    void refreshGuide()
  }, [view.dueAtMs, now])
  useEffect(() => holdTrialNudge(), [])
  useEffect(() => {
    if (uid) void ensureOnboardingCompleted()
  }, [uid])
  return { ...view, ...shows, guide, trial }
}
