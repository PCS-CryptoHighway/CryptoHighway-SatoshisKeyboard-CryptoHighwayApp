import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiResult } from '../../api/client'
import {
  fetchCoinBook,
  fetchCoinHoldings,
  fetchCoinPairs,
  fetchDeskHistory,
  postDeskTrade,
  type CoinBook,
  type CoinHolding,
  type CoinPair,
  type DeskHistory,
  type DeskRequest,
  type DeskTrade,
} from '../../api/coins'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import { answerOf, refresh as refreshEconomy, type Answer } from './ekonomi'

// COINS and the LIVE PRICE DESK on the web, the game server's only (iOS SKCoinServisi's twin). Nothing is asked
// without a session; the desk closed (404, SK_COIN_KASA_ENABLED off) says so; no answer is OFFLINE. Holdings are drawn
// only from rows that carry the coin amount (`quantityE8`), never derived from the desk record (book fills move them
// too: a derived number would be made up).

type CoinsState = {
  pairs?: Answer<CoinPair[]>
  // coin symbol → its book; a book that could not be read is absent (not an empty book).
  books: Record<string, CoinBook>
  history?: Answer<DeskHistory>
  holdings?: Answer<CoinHolding[]>
}

export const useCoins = create<CoinsState>()(() => ({ books: {} }))

subscribeSession(() => useCoins.setState({ pairs: undefined, books: {}, history: undefined, holdings: undefined }, true))

export const PAIRS_MS = 60_000
export const BOOKS_MS = 10_000
export const HISTORY_MS = 30_000
export const HOLDINGS_MS = 30_000

async function readBooks(signal?: AbortSignal): Promise<ApiResult<Record<string, CoinBook>>> {
  const pairs = useCoins.getState().pairs?.data ?? []
  const books: Record<string, CoinBook> = {}
  for (const p of pairs) {
    const r = await fetchCoinBook(p.id, signal)
    if (r.ok) books[p.coinSymbol] = r.data
  }
  return { ok: true, data: books }
}

function fetchHoldings(signal?: AbortSignal) {
  const uid = getSession()?.uid
  return uid ? fetchCoinHoldings(uid, signal) : Promise.resolve<ApiResult<CoinHolding[]>>({ ok: false, reason: 'signed-out' })
}

// While the COINS screen is up: the pairs, each book (10 s), the desk record and the holdings.
export function useCoinsScreen(): CoinsState {
  useEffect(() => {
    const stops = [
      holdPoll('marketplace/pairs', PAIRS_MS, fetchCoinPairs, (r) => {
        useCoins.setState({ pairs: answerOf(r) })
        // The books follow the pairs at once (not at the next 10 s poll).
        if (r.ok) void readBooks().then((b) => b.ok && useCoins.setState({ books: b.data }))
      }, true),
      holdPoll('marketplace/books', BOOKS_MS, readBooks, (r) => r.ok && useCoins.setState({ books: r.data }), true),
      holdPoll('marketplace/vault/history', HISTORY_MS, (s) => fetchDeskHistory(undefined, s), (r) => useCoins.setState({ history: answerOf(r) }), true),
      holdPoll('users/items/coins', HOLDINGS_MS, fetchHoldings, (r) => useCoins.setState({ holdings: answerOf(r) }), true),
    ]
    return () => stops.forEach((s) => s())
  }, [])
  return useCoins()
}

// The server's holding for a coin, or null when the server does not say (older server, signed out, no row).
export function holdingOf(state: Pick<CoinsState, 'holdings'>, coin: string): CoinHolding | null {
  return state.holdings?.data?.find((h) => h.coinSymbol === coin) ?? null
}

// One desk trade. The client key is born with the reviewed numbers (the screen keeps it while they stay the same):
// a lost answer is sent once more with the same key, so the server fills once and charges once.
export async function deskTrade(req: DeskRequest): Promise<ApiResult<DeskTrade>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  let r = await postDeskTrade(req)
  if (!r.ok && r.reason === 'offline') r = await postDeskTrade(req)
  if (r.ok) {
    const trade = r.data
    useCoins.setState((s) => {
      const h = s.history?.data
      return h ? { history: { data: { ...h, items: [trade, ...h.items.filter((x) => x.id !== trade.id)] }, failure: null } } : {}
    })
    // The dollar balance and the holdings moved on the server: read them again.
    void refreshEconomy('wallet')
    void fetchHoldings().then((x) => useCoins.setState({ holdings: answerOf(x) }))
  }
  return r
}

export async function moreDeskHistory(): Promise<void> {
  const h = useCoins.getState().history?.data
  if (!h?.next || !getSession()) return
  const r = await fetchDeskHistory(h.next)
  if (!r.ok) return
  useCoins.setState((s) => {
    const cur = s.history?.data
    if (!cur) return {}
    const seen = new Set(cur.items.map((x) => x.id))
    return { history: { data: { items: [...cur.items, ...r.data.items.filter((x) => !seen.has(x.id))], next: r.data.next }, failure: null } }
  })
}
