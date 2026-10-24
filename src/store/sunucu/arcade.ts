import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiFailure, ApiResult } from '../../api/client'
import {
  fetchArcadeBoard,
  fetchArcadeEntries,
  fetchArcadeEntry,
  fetchArcadePools,
  fetchArcadeResults,
  fetchArcadeRound,
  postArcadeEntry,
  type ArcadeBoard,
  type ArcadeEntries,
  type ArcadeEntry,
  type ArcadeEntryRequest,
  type ArcadePoolCard,
  type ArcadePoolList,
  type ArcadeResults,
  type ArcadeRound,
  type ArcadeStatus,
} from '../../api/arcade'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import { answerOf, type Answer } from './ekonomi'

// W-5 (DERSLER KARAR 135 b): the Arcade on the web, only as the game server keeps it (api/arcade.ts). The pools hold
// only real entries, the board ranks only real settled entries, an entry is one POST and its result is what
// GET /sk/arcade/entry/:id says. Nothing is entered, settled, paid or counted in this browser (store/store.ts keeps
// the old in-browser Arcade and is not read here). undefined = not answered yet; a 404 is 'closed' (SK_ARCADE_ENABLED
// off), no answer 'offline' (KARAR 93 b).

type ArcadeState = {
  pools?: Answer<ArcadePoolList>
  // Keyed by pool id.
  rounds: Record<string, Answer<ArcadeRound>>
  results: Record<string, Answer<ArcadeResults>>
  entries?: Answer<ArcadeEntries>
  board?: Answer<ArcadeBoard>
  // The player's entries being followed to their result, keyed by entry id.
  followed: Record<string, Answer<ArcadeStatus>>
  busy: boolean
}

const EMPTY: ArcadeState = { rounds: {}, results: {}, followed: {}, busy: false }
export const useArcade = create<ArcadeState>()(() => ({ ...EMPTY }))

// Another session (or none) must not see the last player's entries.
subscribeSession(() => useArcade.setState({ ...EMPTY }, true))

export const POOLS_MS = 5_000
export const ROUND_MS = 2_000
export const RESULTS_MS = 30_000
export const ENTRIES_MS = 10_000
export const BOARD_MS = 10_000
// A followed entry is asked often: asking is what settles it on the server at its lock and its close.
export const ENTRY_MS = 2_000

// ── reads ───────────────────────────────────────────────────────────────────

const setPools = (r: ApiResult<ArcadePoolList>) => useArcade.setState({ pools: answerOf(r) })
const setRound = (poolId: string) => (r: ApiResult<ArcadeRound>) => useArcade.setState((s) => ({ rounds: { ...s.rounds, [poolId]: answerOf(r) } }))
const setResults = (poolId: string) => (r: ApiResult<ArcadeResults>) => useArcade.setState((s) => ({ results: { ...s.results, [poolId]: answerOf(r) } }))
const setEntries = (r: ApiResult<ArcadeEntries>) => useArcade.setState({ entries: answerOf(r) })
const setBoard = (r: ApiResult<ArcadeBoard>) => useArcade.setState({ board: answerOf(r) })
const setFollowed = (id: string) => (r: ApiResult<ArcadeStatus>) => useArcade.setState((s) => ({ followed: { ...s.followed, [id]: answerOf(r) } }))

// One read for whoever holds the session when it was asked; an answer for another session is dropped.
async function once<T>(run: () => Promise<ApiResult<T>>, apply: (r: ApiResult<T>) => void): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) return
  const r = await run()
  if (getSession()?.uid === uid) apply(r)
}

export const refreshArcadePools = () => once(() => fetchArcadePools(), setPools)
export const refreshArcadeRound = (poolId: string) => once(() => fetchArcadeRound(poolId), setRound(poolId))
export const refreshArcadeResults = (poolId: string) => once(() => fetchArcadeResults(poolId, RESULT_ROWS), setResults(poolId))
export const refreshArcadeEntries = () => once(() => fetchArcadeEntries({ limit: ENTRY_ROWS }), setEntries)
export const refreshArcadeBoard = () => once(() => fetchArcadeBoard(), setBoard)
export const refreshArcadeEntry = (id: string) => once(() => fetchArcadeEntry(id), setFollowed(id))

// The strip's last rounds and the history's rows, as many as the screen drew before.
export const RESULT_ROWS = 6
export const ENTRY_ROWS = 12

function usePoll<T>(key: string | null, everyMs: number, run: (signal: AbortSignal) => Promise<ApiResult<T>>, apply: (r: ApiResult<T>) => void) {
  useEffect(() => (key ? holdPoll(key, everyMs, run, apply, true) : undefined), [key])
}

export function useArcadePools(): Answer<ArcadePoolList> | undefined {
  usePoll('sk/arcade/pools', POOLS_MS, fetchArcadePools, setPools)
  return useArcade((s) => s.pools)
}

export function useArcadeRound(poolId: string | null): Answer<ArcadeRound> | undefined {
  usePoll(poolId && `sk/arcade/round:${poolId}`, ROUND_MS, (signal) => fetchArcadeRound(poolId!, signal), setRound(poolId!))
  return useArcade((s) => (poolId ? s.rounds[poolId] : undefined))
}

export function useArcadeResults(poolId: string | null): Answer<ArcadeResults> | undefined {
  usePoll(poolId && `sk/arcade/results:${poolId}`, RESULTS_MS, (signal) => fetchArcadeResults(poolId!, RESULT_ROWS, signal), setResults(poolId!))
  return useArcade((s) => (poolId ? s.results[poolId] : undefined))
}

export function useArcadeEntries(): Answer<ArcadeEntries> | undefined {
  usePoll('sk/arcade/entries', ENTRIES_MS, (signal) => fetchArcadeEntries({ limit: ENTRY_ROWS }, signal), setEntries)
  return useArcade((s) => s.entries)
}

export function useArcadeBoard(): Answer<ArcadeBoard> | undefined {
  usePoll('sk/arcade/board', BOARD_MS, fetchArcadeBoard, setBoard)
  return useArcade((s) => s.board)
}

export const isFinal = (s: ArcadeStatus | null | undefined) => s?.status === 'SETTLED' || s?.status === 'VOID'

// Follows one entry until the server has settled it; a settled entry is not asked again.
export function useArcadeEntryStatus(id: string | null): Answer<ArcadeStatus> | undefined {
  const answer = useArcade((s) => (id ? s.followed[id] : undefined))
  const done = isFinal(answer?.data)
  usePoll(id && !done ? `sk/arcade/entry:${id}` : null, ENTRY_MS, (signal) => fetchArcadeEntry(id!, signal), setFollowed(id!))
  return answer
}

// ── entering ────────────────────────────────────────────────────────────────

export type EnterOutcome =
  | { kind: 'entered'; entry: ArcadeEntry }
  // 409: the server's code (api/arcade.ts ENTRY_REFUSALS, or one this build does not know).
  | { kind: 'refused'; code: string }
  | { kind: 'busy' }
  | { kind: 'failed'; reason: ApiFailure; code?: string }

// One entry at a time; the server is the one gate (stake and gold leave the wallet there, in one transaction).
export async function enterArcade(body: ArcadeEntryRequest): Promise<EnterOutcome> {
  const uid = getSession()?.uid
  if (!uid) return { kind: 'failed', reason: 'signed-out' }
  if (useArcade.getState().busy) return { kind: 'busy' }
  useArcade.setState({ busy: true })
  try {
    const r = await postArcadeEntry(body)
    if (getSession()?.uid !== uid) return { kind: 'failed', reason: 'signed-out' }
    const poolId = r.ok ? r.data.poolId : body.poolId
    if (r.ok) {
      await Promise.all([refreshArcadePools(), ...(poolId ? [refreshArcadeRound(poolId)] : []), refreshArcadeEntries(), refreshArcadeEntry(r.data.id)])
      return { kind: 'entered', entry: r.data }
    }
    await refreshArcadePools()
    if (r.reason === 'refused' && r.status === 409 && r.code) return { kind: 'refused', code: r.code }
    return { kind: 'failed', reason: r.reason, ...(r.code ? { code: r.code } : {}) }
  } finally {
    if (getSession()?.uid === uid) useArcade.setState({ busy: false })
  }
}

// The toast line for a refusal: only approved catalog lines. ROUND_LOCKED says toast.roundLocked, the bytes of its
// RN/iOS twin uyanis.arcade.hata.kilit (TR onay 115); a code this build does not know says the server's refusal.
export type RefusalLine = { key: string; vars?: Record<string, string> }
export function refusalLine(code: string): RefusalLine {
  switch (code) {
    case 'NO_GOLD':
      return { key: 'arcadeScreen:toast.noGold' }
    case 'NO_FUNDS':
      return { key: 'events:hata.bakiye' }
    case 'ALREADY_IN':
      return { key: 'arcadeScreen:toast.alreadyIn' }
    case 'ROUND_LOCKED':
      return { key: 'arcadeScreen:toast.roundLocked' }
    case 'PRICE_OFFLINE':
      return { key: 'arcade:fiyatYok' }
    case 'ACCOUNT_REQUIRED':
      return { key: 'account:server.accountRequired' }
    default:
      return { key: 'account:server.refused', vars: { code } }
  }
}

// ── which web pools the server runs ─────────────────────────────────────────

// The server's card for a web pool; 'closed' when the server's list leaves it out (it lists only the announced coins:
// stocks, SIM markets, KEYS and H2O stay closed, KARAR 135 b + 93 b); null while there is no list to tell.
export function serverPool(list: Answer<ArcadePoolList> | undefined, poolId: string): ArcadePoolCard | 'closed' | null {
  if (!list?.data) return null
  return list.data.pools.find((p) => p.id === poolId) ?? 'closed'
}
