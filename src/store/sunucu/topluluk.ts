import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiResult } from '../../api/client'
import { CROWD_SERVER } from '../../api/config'
import { holdPoll } from '../../api/poll'
import { subscribeSession } from '../../api/session'
import * as api from '../../api/topluluk'

// W6 · the community screens read here and nowhere else: the keeper, the council, the vote, the Hall, invites, gifts
// and the ledger page are the game server's answers (api/topluluk.ts). Nothing on these screens is generated: no seeded
// proposal, no seeded champion, no demo link or code. Without an answer a screen draws its honest line.
// Every surface needs a signed-in player, so without a session nothing is asked (the server would only answer 401).
// The same build switch as the crowd (VITE_SK_CROWD=server, api/config.ts) opens it, born closed with the web's
// sign-in (W3): while it is closed every surface is 'signed-out' and not one request leaves.

// undefined = not answered yet; otherwise the server's answer or the honest reason there is none.
export type Answer<T> = ApiResult<T> | undefined

type ToplulukState = {
  legend?: ApiResult<api.Legend>
  council?: ApiResult<api.Council>
  councilMe?: ApiResult<api.CouncilMe>
  vote?: ApiResult<api.VoteWeek>
  voteResults?: ApiResult<api.VoteResults>
  hall?: ApiResult<api.Hall>
  invite?: ApiResult<api.InviteStatus>
  gifts?: ApiResult<api.GiftList>
  ledger?: ApiResult<api.Ledger>
  // GET /sk/transparency/day/:day, by day, once asked.
  ledgerDays: Record<string, ApiResult<api.LedgerDay>>
}
type Surface = Exclude<keyof ToplulukState, 'ledgerDays'>

export const useTopluluk = create<ToplulukState>()(() => ({ ledgerDays: {} }))

export const SIGNED_OUT = { ok: false, reason: 'signed-out' } as const satisfies ApiResult<never>

// Another player's session saw other rows: nothing carries over. Registered before any poll, so it clears first.
subscribeSession(() => useTopluluk.setState({ legend: undefined, council: undefined, councilMe: undefined, vote: undefined, voteResults: undefined, hall: undefined, invite: undefined, gifts: undefined, ledger: undefined, ledgerDays: {} }, false))

// How often each surface is asked again while a screen shows it.
export const EVERY_MS: Record<Surface, number> = {
  legend: 15_000,
  council: 60_000,
  councilMe: 60_000,
  vote: 15_000,
  voteResults: 300_000,
  hall: 300_000,
  invite: 30_000,
  gifts: 30_000,
  ledger: 60_000,
}

const FETCH: { [K in Surface]: (signal: AbortSignal) => Promise<NonNullable<ToplulukState[K]>> } = {
  legend: api.fetchLegend,
  council: api.fetchCouncil,
  councilMe: api.fetchCouncilMe,
  vote: api.fetchVoteWeek,
  voteResults: api.fetchVoteResults,
  hall: api.fetchHall,
  invite: api.fetchInvite,
  gifts: api.fetchGifts,
  ledger: api.fetchLedger,
}

// Holds one surface for as long as the caller (a screen) is mounted. One poll per surface however many hold it.
export function holdSurface(surface: Surface): () => void {
  if (!CROWD_SERVER) return () => {}
  const run = FETCH[surface] as (signal: AbortSignal) => Promise<ApiResult<unknown>>
  return holdPoll(`sk/topluluk/${surface}`, EVERY_MS[surface], run, (r) => useTopluluk.setState({ [surface]: r } as Partial<ToplulukState>), true)
}

type DataOf<K extends Surface> = NonNullable<ToplulukState[K]> extends ApiResult<infer T> ? T : never

function useSurface<K extends Surface>(surface: K): Answer<DataOf<K>> {
  useEffect(() => holdSurface(surface), [surface])
  return useTopluluk((s) => (CROWD_SERVER ? (s[surface] as Answer<DataOf<K>>) : SIGNED_OUT))
}

export const useServerLegend = () => useSurface('legend')
export const useServerCouncil = () => useSurface('council')
export const useServerCouncilMe = () => useSurface('councilMe')
export const useServerVote = () => useSurface('vote')
export const useServerVoteResults = () => useSurface('voteResults')
export const useServerHall = () => useSurface('hall')
export const useServerInvite = () => useSurface('invite')
export const useServerGifts = () => useSurface('gifts')
export const useServerLedger = () => useSurface('ledger')

// One day of the ledger, asked once when a screen picks it (it does not change once the day is signed).
export function useServerLedgerDay(day: string | null): Answer<api.LedgerDay> {
  useEffect(() => {
    if (!CROWD_SERVER || !day || useTopluluk.getState().ledgerDays[day]) return
    const controller = new AbortController()
    void api.fetchLedgerDay(day, controller.signal).then((r) => {
      if (!controller.signal.aborted) useTopluluk.setState((s) => ({ ledgerDays: { ...s.ledgerDays, [day]: r } }))
    })
    return () => controller.abort()
  }, [day])
  return useTopluluk((s) => (!CROWD_SERVER ? SIGNED_OUT : day ? s.ledgerDays[day] : undefined))
}

// After a write the surfaces it changed are asked again at once, so the screen shows the server's new state.
async function refresh(...surfaces: Surface[]): Promise<void> {
  await Promise.all(
    surfaces.map(async (surface) => {
      const r = await (FETCH[surface] as (signal: AbortSignal) => Promise<ApiResult<unknown>>)(new AbortController().signal)
      useTopluluk.setState({ [surface]: r } as Partial<ToplulukState>)
    }),
  )
}

async function write<T>(call: () => Promise<ApiResult<T>>, ...changes: Surface[]): Promise<ApiResult<T>> {
  if (!CROWD_SERVER) return SIGNED_OUT
  const r = await call()
  if (r.ok) void refresh(...changes)
  return r
}

// A refused handoff: the legend is asked again so its reason (claim.reasonText) is the one the refusal had.
export async function refreshServerLegend(): Promise<ApiResult<api.Legend> | undefined> {
  if (!CROWD_SERVER) return undefined
  await refresh('legend')
  return useTopluluk.getState().legend
}

// The server picks the first eligible Primal Ancient Legendary when no keyboard is named.
export const claimThroneOnServer = (keyboardId?: string) => write(() => api.claimLegend(keyboardId), 'legend', 'vote')
export const castVoteOnServer = (optionId: string, lockKeyUnits: number) => write(() => api.castVote(optionId, lockKeyUnits), 'vote', 'legend')
export const acceptInviteOnServer = (code: string) => write(() => api.acceptInvite(code), 'invite')
export const claimGiftOnServer = (code: string) => write(() => api.claimGift(code), 'gifts')
// The item is chosen where it lives (the inventory); the friend from the player's friends on the server.
export const sendGiftOnServer = (gift: { toUserId: string; itemCode: string; qty: number; level?: number }) => write(() => api.sendGift(gift), 'gifts')
