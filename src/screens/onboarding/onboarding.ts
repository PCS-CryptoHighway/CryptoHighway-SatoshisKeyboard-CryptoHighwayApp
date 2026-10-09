import { create } from 'zustand'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import type { Round } from '@ch/sk-core/rules/arcade'
import type { StrikeFailure, StrikeLive, StrikeOpen, StrikeResult } from '../../api/strike'

// The first minute's moment-to-moment state. Not persisted: a reload starts the minute again.

// The First Strike as the game server holds it (api/strike.ts): its opening, its latest mark (null until the first
// poll answers) and when its timer ends on THIS device's clock — the server's `remainingMs` from the last answer, never
// the device's reading of the server's `endsAt` (the two clocks differ).
export type StrikeRun = { open: StrikeOpen; live: StrikeLive | null; endsAtMs: number }

// Whether the First Strike keys may be pressed (iOS SKStrikeServisi.acik): a session AND the module open for this
// account (GET /sk/onboarding 200). 'unknown' before it was asked, 'asking' while it is.
export type StrikeGate = 'unknown' | 'asking' | 'open' | 'closed'

type Fields = {
  beat: BeatId
  origin: string | null
  gate: StrikeGate
  strike: StrikeRun | null
  // The server's result (SETTLED or VOID), drawn as it came.
  outcome: StrikeResult | null
  // Why the last strike action did not go through (a refused open, a close without a price, no answer).
  strikeNote: StrikeFailure | null
  // A CLOSE NOW is on its way.
  closing: boolean
  strikes: number
  arcadeRound: Round | null
  // Set by the presenter so a finished player can watch the first minute again.
  replay: boolean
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
  strikeNote: null,
  closing: false,
  strikes: 0,
  arcadeRound: null,
  replay: false,
}

export const useOnboarding = create<OnboardingState>()((set) => ({
  ...INITIAL,
  patch: (patch) => set(patch),
  reset: () => set(INITIAL),
}))
