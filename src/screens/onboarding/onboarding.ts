import { create } from 'zustand'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import type { Round } from '@ch/sk-core/rules/arcade'
import type { StrikeField } from '@ch/sk-core/rules/field'
import type { ClosedTrade, Position } from '@ch/sk-core/rules/perps'

// The first minute's moment-to-moment state. Not persisted: a reload starts the minute again.

export type StrikeRun = { position: Position; startedAt: number; endsAt: number; startPrice: number }

export type StrikeOutcome = {
  trade: ClosedTrade
  gold: number
  won: boolean
  movePct: number
  field: StrikeField | null
}

type Fields = {
  beat: BeatId
  origin: string | null
  strike: StrikeRun | null
  outcome: StrikeOutcome | null
  strikes: number
  arcadeRound: Round | null
  // Set by the presenter so a finished player can watch the first minute again.
  replay: boolean
}

type OnboardingState = Fields & {
  patch: (patch: Partial<Fields>) => void
  reset: () => void
}

const INITIAL: Fields = { beat: 'intro', origin: null, strike: null, outcome: null, strikes: 0, arcadeRound: null, replay: false }

export const useOnboarding = create<OnboardingState>()((set) => ({
  ...INITIAL,
  patch: (patch) => set(patch),
  reset: () => set(INITIAL),
}))
