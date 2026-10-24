import type { ApiFailure } from '../../api/client'
import { fetchOnboardingArcadeEntry, fetchOnboardingArcadeRound, postOnboardingArcadeEntry, type ArcadeSide } from '../../api/arcade'
import { getSession } from '../../api/session'
import { answerOf } from '../../store/sunucu/ekonomi'
import { useOnboarding } from './onboarding'

// The awakening's Arcade beat on the game server (DERSLER KARAR 135 b; the same steps as iOS SKUyanisArcadeServisi and
// RN sk/uyanis/servis/istemci.ts):
//   round  — GET /sk/onboarding/arcade/round; the card draws only this answer. No session, a 401 or a 409
//            ACCOUNT_REQUIRED says the account sentence, a 404 the closed line, no answer OFFLINE (KARAR 93 b).
//   enter  — one POST of the round on the card (`roundId`: a round that has gone is ROUND_LOCKED on the server).
//   follow — GET entry/:id; asking is what locks and settles it on the server. The beat moves on the server's status.
// Nothing is entered, settled or paid in this browser; no round or pool is made here.

// Each clear begins a new run; an answer that comes back for an older run (or another session) is dropped.
let run = 0
let entering = false

const o = () => useOnboarding.getState()

export function stopArcadeFlow(): void {
  run++
  entering = false
}

// The next round: the beat forgets this one and asks the server again.
export function clearStageRound(): void {
  stopArcadeFlow()
  o().patch({ arcadeRound: null, arcadeEntry: null, arcadeStatus: null })
}

export async function askStageRound(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) {
    o().patch({ arcadeRound: { data: null, failure: { reason: 'signed-out' } } })
    return
  }
  const mine = run
  const r = await fetchOnboardingArcadeRound()
  if (mine !== run || getSession()?.uid !== uid) return
  o().patch({ arcadeRound: answerOf(r) })
}

export type StageEnter = { kind: 'entered' } | { kind: 'refused'; code: string } | { kind: 'busy' } | { kind: 'failed'; reason: ApiFailure; code?: string }

export async function enterStage(side: ArcadeSide, stake: number): Promise<StageEnter> {
  const round = o().arcadeRound?.data
  if (!round || o().arcadeEntry || entering) return { kind: 'busy' }
  const uid = getSession()?.uid
  if (!uid) return { kind: 'failed', reason: 'signed-out' }
  const mine = run
  entering = true
  try {
    const r = await postOnboardingArcadeEntry({ roundId: round.id, side, stake })
    if (mine !== run || getSession()?.uid !== uid) return { kind: 'busy' }
    if (r.ok) {
      o().patch({ arcadeEntry: r.data })
      return { kind: 'entered' }
    }
    if (r.reason === 'refused' && r.status === 409 && r.code) return { kind: 'refused', code: r.code }
    return { kind: 'failed', reason: r.reason, ...(r.code ? { code: r.code } : {}) }
  } finally {
    if (mine === run) entering = false
  }
}

export async function askStageEntry(): Promise<void> {
  const entry = o().arcadeEntry
  const uid = getSession()?.uid
  if (!entry || !uid) return
  const mine = run
  const r = await fetchOnboardingArcadeEntry(entry.id)
  if (mine !== run || getSession()?.uid !== uid || o().arcadeEntry?.id !== entry.id) return
  // A failed ask keeps the last status: the next ask settles it (the server settles on asking).
  if (r.ok) o().patch({ arcadeStatus: r.data })
}
