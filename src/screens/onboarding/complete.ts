import { fetchOnboardingGate, postOnboardingComplete } from '../../api/strike'
import { getSession } from '../../api/session'
import { refreshGuide } from '../../store/sunucu/ilerleme'
import { useGame } from '../../store/store'

// "Open the terminal": the awakening's end, written to the game server (POST /sk/onboarding/complete, the same call as
// iOS SKUyanisHesapKaydi.tamamlaYaz). On a connected account the server starts the 30-minute trial at this moment
// (Server deneme.service.ts trialBaslat, KARAR 16 · D6: the clock runs only once the keyboards can be used), so the
// guide is read again right after. Fire-and-forget for the player; a lost call is sent again on the next visit
// (ensureOnboardingCompleted). Nothing without a session, nothing for another player's session.
export async function completeOnboardingOnServer(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) return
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
