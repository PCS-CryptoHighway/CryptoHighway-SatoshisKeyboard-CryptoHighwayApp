import { create } from 'zustand'
import type { ServerNotice, SourceTrailRecord } from '../api/sk'

// What the game server has said about itself (filled by api/sync.ts). null = not said yet, or not reachable:
// nothing here is guessed or carried over from a default.
type ServerState = {
  // GET /sk/bootstrap globalFlags: which SK surfaces the server has open (SK_TERMINAL_ENABLED, SK_CUTOFF_ENABLED …).
  flags: Record<string, boolean> | null
  // GET /sk/time, measured with half the round trip; also applied to the game clock (core/clock.ts).
  offsetMs: number | null
  // GET /sk/kaynak-izi: the source trail of every real-world number and rule (KARAR 13), by code.
  trail: Record<string, SourceTrailRecord> | null
  // The player's server notifications (signed in only): newest first, and how many are unread.
  notices: ServerNotice[] | null
  unread: number | null
}

export const useServer = create<ServerState>()(() => ({ flags: null, offsetMs: null, trail: null, notices: null, unread: null }))

// A server flag as the server reported it; null when the server has not said.
export function serverFlag(name: string, state: ServerState = useServer.getState()): boolean | null {
  const v = state.flags?.[name]
  return typeof v === 'boolean' ? v : null
}

export function useSourceTrail(code: string): SourceTrailRecord | null {
  return useServer((s) => s.trail?.[code] ?? null)
}
