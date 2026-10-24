import { create } from 'zustand'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import type { ArcadeEntry, ArcadeRound, ArcadeStatus } from '../../api/arcade'
import type { GuestFailure } from '../../api/auth'
import type { StrikeFailure, StrikeLive, StrikeOpen, StrikeResult } from '../../api/strike'
import type { Answer } from '../../store/sunucu/ekonomi'

// The first minute's moment-to-moment state. Not persisted: a reload starts the minute again.

// The First Strike as the game server holds it (api/strike.ts): its opening, its latest mark (null until the first
// poll answers) and when its timer ends on THIS device's clock — the server's `remainingMs` from the last answer, never
// the device's reading of the server's `endsAt` (the two clocks differ).
export type StrikeRun = { open: StrikeOpen; live: StrikeLive | null; endsAtMs: number }

// Whether the First Strike keys may be pressed (iOS SKStrikeServisi.acik): a session AND the module open for this
// account (GET /sk/onboarding 200). 'unknown' before it was asked, 'asking' while it is. 'guest': no session yet but
// sign-in is set up on this build — the press makes the guest (api/auth.ts), then asks the gate.
export type StrikeGate = 'unknown' | 'asking' | 'open' | 'closed' | 'guest'

type Fields = {
  beat: BeatId
  origin: string | null
  gate: StrikeGate
  strike: StrikeRun | null
  // The server's result (SETTLED or VOID), drawn as it came.
  outcome: StrikeResult | null
  // The strike whose field is still on its way to this card, or null. The game server sends the field in the same answer
  // as the result (Server strike.service.ts sonucGovdesi), so the product path never waits; only the presenter jump's
  // generator branch (SIM_CROWD, jump.ts) does. While it is set the card says "Ranking you…" (Blok 325: the online
  // count is not a ranking on its way).
  fieldPending: string | null
  // Why the last strike action did not go through (a refused open, a close without a price, no answer).
  strikeNote: StrikeFailure | null
  // Why the press could not make the guest (api/auth.ts ensureGuestSession).
  guestNote: GuestFailure | null
  // A CLOSE NOW is on its way.
  closing: boolean
  strikes: number
  // The Arcade beat as /sk/onboarding/arcade answered it (arcadeFlow.ts): the round on the card (null = not asked yet),
  // the player's entry in it (the POST's answer) and that entry's status (GET entry/:id, as it came).
  arcadeRound: Answer<ArcadeRound> | null
  arcadeEntry: ArcadeEntry | null
  arcadeStatus: ArcadeStatus | null
  // Set by the presenter so a finished player can watch the first minute again.
  replay: boolean
  // The First Strike gold as GET /sk/onboarding answered it for this account (Server 166 ledger row); null = not
  // asked, or a server that does not say.
  firstStrikePaid: { uid: string; rewarded: boolean; gold: number | null } | null
}

type OnboardingState = Fields & {
  patch: (patch: Partial<Fields>) => void
  reset: () => void
}

const INITIAL: Fields = {
  beat: 'intro',
  origin: null,
  gate: 'unknown',
  strike: null,
  outcome: null,
  fieldPending: null,
  firstStrikePaid: null,
  strikeNote: null,
  guestNote: null,
  closing: false,
  strikes: 0,
  arcadeRound: null,
  arcadeEntry: null,
  arcadeStatus: null,
  replay: false,
}

export const useOnboarding = create<OnboardingState>()((set) => ({
  ...INITIAL,
  patch: (patch) => set(patch),
  reset: () => set(INITIAL),
}))
