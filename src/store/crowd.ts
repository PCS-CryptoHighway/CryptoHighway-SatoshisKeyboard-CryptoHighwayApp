import { create } from 'zustand'

// KARAR 21: the one crowd source for the whole game. Every other player a screen shows (how many are here, who is
// on a board, who is talking) comes from here and nowhere else.
//   'server' — the game server's own numbers and rows (online count, boards, chat), once the web signs in (H).
//   'none'   — nobody but you. No count, no generated names; each card shows its empty line.
// Until the server connection exists this stays 'none'; the generators in sim/* never answer either way (sim/crowd.ts).
export type CrowdSource = 'server' | 'none'

export const CROWD_SOURCE: CrowdSource = 'none'

// What the server has said about the crowd. null = the server has not said, so nothing is shown.
type CrowdState = { online: number | null }

export const useCrowd = create<CrowdState>()(() => ({ online: null }))

// The number of players to show, or null when there is no real number to show.
export function crowdCount(state: CrowdState = useCrowd.getState()): number | null {
  if (CROWD_SOURCE !== 'server') return null
  return state.online != null && state.online > 0 ? state.online : null
}

export function useCrowdCount(): number | null {
  return useCrowd(crowdCount)
}
