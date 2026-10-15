import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import { fetchOnboardingGate, postOnboardingBeat, postOnboardingComplete } from '../../api/strike'
import { getSession } from '../../api/session'
import { refreshGuide } from '../../store/sunucu/ilerleme'
import { useGame } from '../../store/store'
import { useOnboarding } from './onboarding'

// "Open the terminal": the awakening's end, written to the game server (POST /sk/onboarding/complete, the same call as
// iOS SKUyanisHesapKaydi.tamamlaYaz). On a connected account the server starts the 30-minute trial at this moment
// (Server deneme.service.ts trialBaslat, KARAR 16 · D6: the clock runs only once the keyboards can be used), so the
// guide is read again right after. Fire-and-forget for the player; a lost call is sent again on the next visit
// (ensureOnboardingCompleted). Nothing without a session, nothing for another player's session.
//
// Ordering (Blok 247): the server refuses a completion with 409 ONBOARDING_NOT_STARTED while the account has no beat row
// (onboarding.service.ts onboardingTamamla), and an account that signed in late (the guest is made at the First Strike
// press, or a visit that only re-sends the completion) may have none. So the last beat is written and AWAITED first,
// then the completion. Chosen over "retry once on 409": one fixed order, no error-code parsing, and the beat is true at
// this moment (the player is at the round's result); the server is monotone, so an earlier beat already there is kept.
// Its answer is not read: if it failed, the completion fails the same way and is sent again on the next visit.
export const LAST_BEAT: BeatId = 'arcade-result'
export async function completeOnboardingOnServer(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) return
  await postOnboardingBeat(LAST_BEAT)
  if (getSession()?.uid !== uid) return
  const r = await postOnboardingComplete()
  if (getSession()?.uid !== uid || !r.ok) return
  await refreshGuide()
}

// Once a visit: this browser finished the awakening but the server still says it did not (the completion was lost,
// iOS h.52) → send it again. The gate is the server's own GET /sk/onboarding.
let ensuredFor: string | null = null
export async function ensureOnboardingCompleted(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid || ensuredFor === uid || !useGame.getState().onboardingDone) return
  ensuredFor = uid
  const r = await fetchOnboardingGate()
  if (getSession()?.uid !== uid || !r.ok || r.data.completed) return
  await completeOnboardingOnServer()
}

// Every beat the player enters goes to the game server (iOS vurusYaz): fire-and-forget, only with a session, and the
// answer is not waited for. A patch that does not move the beat posts nothing. The server keeps the furthest beat
// (monotone), so a replay or a presenter jump back writes nothing new. The local awakening does not depend on it.
export async function postBeatOnServer(beat: BeatId): Promise<void> {
  if (!getSession()) return
  await postOnboardingBeat(beat)
}
useOnboarding.subscribe((s, prev) => {
  if (s.beat !== prev.beat) void postBeatOnServer(s.beat)
})
