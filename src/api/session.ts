import { create } from 'zustand'

// Who is signed in, as the game server sees it. Nobody until W3 (identity) plugs a session in; from then on every
// call that needs a player carries `Authorization: Bearer <Firebase ID token>`, and the socket opens with the same token.
// Without a session, nothing that needs a player is asked for: the server would only answer 401.
export type Session = {
  uid: string
  // The player's name on the server (`username`), when W3 has read it; others see this name in chat and on boards.
  handle?: string
  // Firebase `getIdToken(forceRefresh)`. Asked again with `true` once when the server refuses a token.
  token: (forceRefresh: boolean) => Promise<string | null>
}

let current: Session | null = null

export const useSession = create<{ uid: string | null; handle: string | null }>()(() => ({ uid: null, handle: null }))

const listeners = new Set<(session: Session | null) => void>()

export function setSession(next: Session | null): void {
  if (next === current) return
  current = next
  useSession.setState({ uid: next?.uid ?? null, handle: next?.handle ?? null })
  for (const l of [...listeners]) l(next)
}

// The server's name for the signed-in player, read after the session exists (api/auth.ts). The same session, so the
// listeners are not woken: a woken listener resets the stores, and a name is not a new player.
export function setSessionHandle(handle: string | null): void {
  if (!current) return
  current.handle = handle ?? undefined
  useSession.setState({ handle })
}

export function getSession(): Session | null {
  return current
}

export function subscribeSession(listener: (session: Session | null) => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export async function sessionToken(forceRefresh = false): Promise<string | null> {
  const s = current
  if (!s) return null
  try {
    return (await s.token(forceRefresh)) || null
  } catch {
    return null
  }
}
