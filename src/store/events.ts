import { useEffect } from 'react'
import { create } from 'zustand'
import { holdPoll } from '../api/poll'
import { subscribeSession } from '../api/session'
import { fetchEventPositions, fetchEvents, postEventPosition, type EventPositions, type EventSide, type ServerEventMarket, type ServerEvents } from '../api/sk'
import type { Said } from './crowd'
import { CROWD_SOURCE } from './crowd'

// Event markets from the game server (DERSLER Karar (e)): parimutuel, so the screen shows odds and real pools, never a
// price from the client's chance formula (sim/events.ts lineYesCents). The pools are other players' stakes, so the
// crowd source decides (KARAR 21): with 'server' the markets are the server's, for a signed-in player only.

type EventsState = { events?: Said<ServerEvents>; positions?: Said<EventPositions> }

export const useServerEventsState = create<EventsState>()(() => ({}))

subscribeSession(() => useServerEventsState.setState({ events: undefined, positions: undefined }))

export const EVENTS_MS = 10_000

// Open and locked markets while a screen shows them: undefined until the server answers, null when there is nothing to
// show (no session, SK_EVENTS_ENABLED off, no answer).
export function useServerEvents(): ServerEvents | null | undefined {
  useEffect(() => {
    if (CROWD_SOURCE !== 'server') return
    return holdPoll('sk/events', EVENTS_MS, fetchEvents, (r) => useServerEventsState.setState({ events: { data: r.ok ? r.data : null } }), true)
  }, [])
  return useServerEventsState((s) => (CROWD_SOURCE === 'server' ? s.events?.data : null))
}

export function useServerEventPositions(): EventPositions | null | undefined {
  useEffect(() => {
    if (CROWD_SOURCE !== 'server') return
    return holdPoll(
      'sk/events/positions',
      EVENTS_MS,
      (signal) => fetchEventPositions(20, signal),
      (r) => useServerEventsState.setState({ positions: { data: r.ok ? r.data : null } }),
      true,
    )
  }, [])
  return useServerEventsState((s) => (CROWD_SOURCE === 'server' ? s.positions?.data : null))
}

// The share of the market's real stakes on YES, for the bar; null while nobody has entered.
export function yesShare(m: Pick<ServerEventMarket, 'pools'>): number | null {
  const total = m.pools.yes + m.pools.no
  return total > 0 ? m.pools.yes / total : null
}

// The screen's answers, in the same words as the local market (store.ts buyEvent) plus what only a server can say.
export type EventBuyResult = 'ok' | 'closed' | 'no-funds' | 'signed-out' | 'offline' | 'refused'

export async function buyServerEvent(marketId: string, side: EventSide, stake: number): Promise<EventBuyResult> {
  const r = await postEventPosition(marketId, side, stake)
  if (r.ok) {
    // The pools moved: this market's odds and the player's position change at once, not at the next poll.
    useServerEventsState.setState((s) => {
      const events = s.events?.data
      if (!events) return {}
      const markets = events.markets.map((m) => (m.id === marketId ? { ...m, pools: r.data.pools, odds: r.data.odds } : m))
      return { events: { data: { ...events, markets } } }
    })
    return 'ok'
  }
  if (r.code === 'ROUND_LOCKED' || r.code === 'MARKET_RESOLVED' || r.reason === 'closed') return 'closed'
  if (r.code === 'NO_FUNDS') return 'no-funds'
  if (r.code === 'PRICE_OFFLINE' || r.reason === 'offline') return 'offline'
  return r.reason === 'signed-out' ? 'signed-out' : 'refused'
}
