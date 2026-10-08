import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiFailure, ApiResult } from '../../api/client'
import {
  deleteArenaQueue,
  fetchArenaBoard,
  fetchArenaMe,
  fetchDuel,
  fetchFocus,
  fetchLfkMe,
  fetchMfBoard,
  fetchMfGames,
  fetchRoyale,
  fetchRoyaleStatus,
  parseSkMatchFrame,
  postArenaQueue,
  postDuelForfeit,
  postFocusEnd,
  postFocusPower,
  postFocusStart,
  postLaserFinish,
  postLaserStart,
  postLfkEquip,
  postLfkForge,
  fetchLfkForgeLog,
  type LfkForgeResult,
  postMatchClose,
  postMatchOpen,
  postMfFinish,
  postMfStart,
  postRoyaleJoin,
  postRoyaleLeave,
  clientKey,
  skMatchRoom,
  type ArenaMe,
  type DuelView,
  type FocusSessionDto,
  type LaserLedger,
  type LaserResult,
  type LaserStart,
  type LfkItem,
  type LfkMe,
  type M4Board,
  type MatchClose,
  type MatchPosition,
  type MfGame,
  type MfMove,
  type MfResult,
  type MfStart,
  type RoyaleStatus,
  type RoyaleView,
} from '../../api/m4'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession, useSession } from '../../api/session'
import { refresh as refreshEconomy } from './ekonomi'
import { onFrame, sendFrame, useSocket, wantTopic } from '../../api/ws'
import { CROWD_SOURCE, type Said } from '../crowd'
import { LFA_AFFIXES, LFA_BASE_BY_ID, type LfaAffixId, type LfaBaseId, type LfaItemStats } from '@ch/sk-core/rules/lfa'

// The M4 games as the game server keeps them (W8): LFK (LASER, LSA focus, items), SK Merge Fall, the arena and its
// board. Screens read here and nowhere else for a signed-in player's server runs; with nobody signed in nothing is
// asked (the server would only answer 401) and every screen keeps its local game, saying the score stays in this
// browser. No row is filled in when the server does not answer (D3): a missing answer is `null`, never a guess.
//
//   own games (your runs, your scores, your items)  — a session
//   other players (boards, opponents, royale seats) — a session and the server crowd source (KARAR 21, store/crowd.ts)

export function m4Own(uid: string | null): boolean {
  return uid != null
}

export function m4Crowd(uid: string | null): boolean {
  return uid != null && CROWD_SOURCE === 'server'
}

export function useM4Own(): boolean {
  return useSession((s) => m4Own(s.uid))
}

export function useM4Crowd(): boolean {
  return useSession((s) => m4Crowd(s.uid))
}

// One honest line for any refusal: the reason (no session, surface closed, no answer, a shape the client does not
// know) or the server's own code for a refusal (MARKET_OFFLINE, NO_BATTERY …).
export type M4Fail = { reason: ApiFailure; code?: string }
export type M4Answer<T> = { ok: true; data: T } | ({ ok: false } & M4Fail)

export function answer<T>(r: ApiResult<T>): M4Answer<T> {
  if (r.ok) return r
  return { ok: false, reason: r.reason, ...(r.code ? { code: r.code } : {}) }
}

type M4State = {
  // S5-a′: each LFK item's forge record, by item id (undefined = not asked / stale).
  forgeLog?: Record<string, { data: LfkForgeResult[] } | { data: null; failure: M4Fail } | undefined>
  lfk?: Said<LfkMe>
  mfBoard?: Said<M4Board>
  mfGames?: Said<MfGame[]>
  arenaMe?: Said<ArenaMe>
  arenaBoard?: Said<M4Board>
  royaleStatus?: Said<RoyaleStatus>
  duel?: Said<DuelView>
  royale?: Said<RoyaleView>
  // Your open position in a match, as the open answer gave it (the terminal list leaves match positions out).
  focusPosition: MatchPosition | null
}

export const useM4 = create<M4State>()(() => ({ focusPosition: null }))

// Another player's session saw other rows: nothing carries over.
subscribeSession(() => useM4.setState({ lfk: undefined, mfBoard: undefined, mfGames: undefined, arenaMe: undefined, arenaBoard: undefined, royaleStatus: undefined, duel: undefined, royale: undefined, focusPosition: null, forgeLog: undefined }))

export const LFK_MS = 15_000
export const MF_MS = 15_000
export const ARENA_ME_MS = 5_000
export const ARENA_BOARD_MS = 10_000
export const ROYALE_STATUS_MS = 3_000
export const MATCH_MS = 1_000

function usePoll<T>(on: boolean, key: string, everyMs: number, run: (signal: AbortSignal) => Promise<ApiResult<T>>, apply: (data: T | null) => void) {
  useEffect(() => {
    if (!on) return
    return holdPoll(key, everyMs, run, (r) => apply(r.ok ? r.data : null), true)
  }, [on, key, everyMs])
}

// undefined while the first answer is on its way; null when there is nothing to show.
export function useLfkMe(): LfkMe | null | undefined {
  const own = useM4Own()
  usePoll(own, 'sk/lfk/me', LFK_MS, fetchLfkMe, (data) => useM4.setState({ lfk: { data } }))
  return useM4((s) => (own ? s.lfk?.data : null))
}

// The LFK page's source, as the page picks it (screens/Lfa.tsx: `own && me ? me : null`): the game server's answer
// while a session holds one, else null and the page is this browser's game. The info sheets the page opens read the
// same pick (content/info/live/play.ts), so a sheet never counts a number the page does not show (DERSLER Kural 3).
export function lfkSource(uid: string | null, s: Pick<M4State, 'lfk'>): LfkMe | null {
  return m4Own(uid) ? (s.lfk?.data ?? null) : null
}

// A server item as the shared LFA rules read it (the stats the server's LASER replay uses); null for a base or affix
// this client does not know.
export function lfkItemStats(it: LfkItem): LfaItemStats | null {
  if (!(it.baseId in LFA_BASE_BY_ID) || !(it.affix in LFA_AFFIXES)) return null
  return { baseId: it.baseId as LfaBaseId, rarity: it.rarity, plus: it.plus, roll: it.roll, affix: it.affix as LfaAffixId, affixRoll: it.affixRoll }
}

export function refreshLfk(): Promise<void> {
  return fetchLfkMe().then((r) => useM4.setState({ lfk: { data: r.ok ? r.data : null } }))
}

export function useMfBoard(): M4Board | null | undefined {
  const crowd = useM4Crowd()
  usePoll(crowd, 'sk/merge-fall/board', MF_MS, fetchMfBoard, (data) => useM4.setState({ mfBoard: { data } }))
  return useM4((s) => (crowd ? s.mfBoard?.data : null))
}

export function useMfGames(): MfGame[] | null | undefined {
  const own = useM4Own()
  usePoll(own, 'sk/merge-fall/games', MF_MS, fetchMfGames, (data) => useM4.setState({ mfGames: { data } }))
  return useM4((s) => (own ? s.mfGames?.data : null))
}

function refreshMf(): void {
  void fetchMfGames().then((r) => useM4.setState({ mfGames: { data: r.ok ? r.data : null } }))
  void fetchMfBoard().then((r) => useM4.setState({ mfBoard: { data: r.ok ? r.data : null } }))
}

export function useArenaMe(): ArenaMe | null | undefined {
  const crowd = useM4Crowd()
  usePoll(crowd, 'sk/arena/me', ARENA_ME_MS, fetchArenaMe, (data) => useM4.setState({ arenaMe: { data } }))
  return useM4((s) => (crowd ? s.arenaMe?.data : null))
}

export function refreshArenaMe(): Promise<void> {
  return fetchArenaMe().then((r) => useM4.setState({ arenaMe: { data: r.ok ? r.data : null } }))
}

export function useArenaBoard(): M4Board | null | undefined {
  const crowd = useM4Crowd()
  usePoll(crowd, 'sk/arena/board', ARENA_BOARD_MS, fetchArenaBoard, (data) => useM4.setState({ arenaBoard: { data } }))
  return useM4((s) => (crowd ? s.arenaBoard?.data : null))
}

export function useRoyaleStatus(): RoyaleStatus | null | undefined {
  const crowd = useM4Crowd()
  usePoll(crowd, 'sk/arena/royale', ROYALE_STATUS_MS, fetchRoyaleStatus, (data) => useM4.setState({ royaleStatus: { data } }))
  return useM4((s) => (crowd ? s.royaleStatus?.data : null))
}

export function useDuel(duelId: string | null): DuelView | null | undefined {
  const crowd = useM4Crowd()
  const on = crowd && duelId != null
  usePoll(on, `sk/arena/duel/${duelId}`, MATCH_MS, (signal) => fetchDuel(duelId!, signal), (data) => useM4.setState({ duel: { data } }))
  useMatchRoom(on ? duelId : null, () => void refreshDuel(duelId!))
  return useM4((s) => (on && s.duel?.data?.id === duelId ? s.duel.data : on ? undefined : null))
}

function refreshDuel(duelId: string): Promise<void> {
  return fetchDuel(duelId).then((r) => useM4.setState({ duel: { data: r.ok ? r.data : null } }))
}

export function useRoyale(royaleId: string | null): RoyaleView | null | undefined {
  const crowd = useM4Crowd()
  const on = crowd && royaleId != null
  usePoll(on, `sk/arena/royale/${royaleId}`, MATCH_MS, (signal) => fetchRoyale(royaleId!, signal), (data) => useM4.setState({ royale: { data } }))
  useMatchRoom(on ? royaleId : null, () => void refreshRoyale(royaleId!))
  return useM4((s) => (on && s.royale?.data?.id === royaleId ? s.royale.data : on ? undefined : null))
}

function refreshRoyale(royaleId: string): Promise<void> {
  return fetchRoyale(royaleId).then((r) => useM4.setState({ royale: { data: r.ok ? r.data : null } }))
}

// ── the live channel ─────────────────────────────────────────────────────────

// The 'sk' topic on the one game socket while a screen needs it: frames addressed to you (queued, matched, ended)
// arrive without a room. A frame carries no data, so the listener reads REST again.
export function useSkTopic(on: boolean, listener: (frame: { tur: string; matchId: string; kind: string }) => void) {
  useEffect(() => {
    if (!on) return
    const stopTopic = wantTopic('sk')
    const stopFrames = onFrame('sk:update', (payload) => {
      const f = parseSkMatchFrame(payload)
      if (f) listener(f)
    })
    return () => {
      stopTopic()
      stopFrames()
    }
  }, [on])
}

// A match room (`sk:match:<id>`) while its screen is shown (iOS rule F): ticks and eliminations for that match. The
// server keeps rooms per socket, so they are sent again whenever the socket is accepted anew.
export function useMatchRoom(matchId: string | null, onChange: () => void) {
  useEffect(() => {
    if (!matchId) return
    const room = skMatchRoom(matchId)
    const stopTopic = wantTopic('sk')
    const join = () => sendFrame('subscribe', { topics: ['sk'], skRooms: [room] })
    join()
    const stopSocket = useSocket.subscribe((s, prev) => {
      if (s.status === 'live' && prev.status !== 'live') join()
    })
    const stopFrames = onFrame('sk:update', (payload) => {
      const f = parseSkMatchFrame(payload)
      if (f && f.matchId === matchId) onChange()
    })
    return () => {
      sendFrame('unsubscribe', { skRooms: [room] })
      stopSocket()
      stopFrames()
      stopTopic()
    }
  }, [matchId])
}

// ── LFK ─────────────────────────────────────────────────────────────────────

export async function startLaser(): Promise<M4Answer<LaserStart>> {
  return answer(await postLaserStart())
}

// 422 LASER_REPLAY_MISMATCH = the server could not replay the ledger: the run is void, nothing is paid.
export async function finishLaser(runId: string, ledger: LaserLedger): Promise<M4Answer<LaserResult>> {
  const r = answer(await postLaserFinish(runId, ledger))
  void refreshLfk()
  return r
}

export async function startFocus(durationS: number, market: string): Promise<M4Answer<FocusSessionDto>> {
  useM4.setState({ focusPosition: null })
  const r = answer(await postFocusStart(durationS, market, clientKey()))
  void refreshLfk()
  return r
}

export async function readFocus(sessionId: string): Promise<M4Answer<FocusSessionDto>> {
  return answer(await fetchFocus(sessionId))
}

export async function focusPower(sessionId: string, itemId: string): Promise<M4Answer<FocusSessionDto>> {
  return answer(await postFocusPower(sessionId, itemId))
}

export async function endFocus(sessionId: string): Promise<M4Answer<FocusSessionDto>> {
  const r = answer(await postFocusEnd(sessionId))
  if (r.ok) useM4.setState({ focusPosition: null })
  void refreshLfk()
  return r
}

export async function equipLfk(itemId: string, equipped: boolean): Promise<M4Answer<unknown>> {
  const r = answer(await postLfkEquip(itemId, equipped))
  void refreshLfk()
  return r
}

// S5-a′ · + and reforge on the server's dice. One press = one attemptId: when the first send gets no answer it is
// sent once more with the same id (the server answers the first result again: one cost, one roll). The server's
// refusal keeps its details (NO_GOLD { costGold }, MAX_PLUS { maxPlus }).
export async function forgeLfk(itemId: string, action: 'plus' | 'reforge', attemptId: string = clientKey()): Promise<ApiResult<LfkForgeResult>> {
  if (!getSession()) return { ok: false, reason: 'signed-out' }
  let r = await postLfkForge(itemId, action, attemptId)
  if (!r.ok && r.reason === 'offline') r = await postLfkForge(itemId, action, attemptId)
  if (r.ok) {
    useM4.setState((s) => ({ forgeLog: { ...s.forgeLog, [itemId]: undefined } }))
    void refreshLfk()
    void refreshEconomy('wallet')
  }
  return r
}

// The item's forge record (≤ 20, newest first), asked when its detail is open.
export async function loadLfkForgeLog(itemId: string, signal?: AbortSignal): Promise<void> {
  if (!getSession()) return
  const r = await fetchLfkForgeLog(itemId, signal)
  if (signal?.aborted) return
  useM4.setState((s) => ({ forgeLog: { ...s.forgeLog, [itemId]: r.ok ? { data: r.data } : { data: null, failure: { reason: r.reason, ...(r.code ? { code: r.code } : {}) } } } }))
}

// ── match positions (focus, duel, royale): the terminal's endpoints with the match id ──────────────────────

// Opening closes the open position first (the prototype's one key = one action).
export async function matchTrade(
  matchId: string,
  market: string,
  action: 'long' | 'short' | 'close',
  open: MatchPosition | null,
  cashUsd: number,
): Promise<{ closed: M4Answer<MatchClose> | null; opened: M4Answer<MatchPosition> | null }> {
  let closed: M4Answer<MatchClose> | null = null
  let cash = cashUsd
  if (open) {
    closed = answer(await postMatchClose(open.id))
    if (!closed.ok) return { closed, opened: null }
    cash += closed.data.payoutUsd
  }
  if (action === 'close') return { closed, opened: null }
  // Whole cents: the server books P1X (1 P1X = 1 cent) and refuses a margin above the match cash.
  const margin = Math.floor(cash * 100) / 100
  const opened = answer(await postMatchOpen(matchId, market, action, margin))
  return { closed, opened }
}

export function setFocusPosition(p: MatchPosition | null) {
  useM4.setState({ focusPosition: p })
}

// ── SK Merge Fall ───────────────────────────────────────────────────────────

export async function startMergeFall(): Promise<M4Answer<MfStart>> {
  return answer(await postMfStart())
}

export async function finishMergeFall(gameId: string, moves: MfMove[]): Promise<M4Answer<MfResult>> {
  const r = answer(await postMfFinish(gameId, moves))
  refreshMf()
  return r
}

// ── arena ───────────────────────────────────────────────────────────────────

export async function joinQueue(durationS: number): Promise<M4Answer<unknown>> {
  const r = answer(await postArenaQueue(durationS))
  await refreshArenaMe()
  return r
}

export async function leaveQueue(): Promise<M4Answer<unknown>> {
  const r = answer(await deleteArenaQueue())
  await refreshArenaMe()
  return r
}

export async function forfeitDuel(duelId: string): Promise<M4Answer<DuelView>> {
  const r = answer(await postDuelForfeit(duelId))
  if (r.ok) useM4.setState({ duel: { data: r.data } })
  void refreshArenaMe()
  return r
}

export async function joinRoyale(): Promise<M4Answer<RoyaleView>> {
  const r = answer(await postRoyaleJoin())
  if (r.ok) useM4.setState({ royale: { data: r.data } })
  void fetchRoyaleStatus().then((s) => useM4.setState({ royaleStatus: { data: s.ok ? s.data : null } }))
  return r
}

export async function leaveRoyale(): Promise<M4Answer<unknown>> {
  const r = answer(await postRoyaleLeave())
  void fetchRoyaleStatus().then((s) => useM4.setState({ royaleStatus: { data: s.ok ? s.data : null } }))
  return r
}

// After a trade the match screen reads the match again at once (cash, position, equity), not at the next poll.
export function refreshMatch(kind: 'duel' | 'royale', matchId: string): Promise<void> {
  return kind === 'duel' ? refreshDuel(matchId) : refreshRoyale(matchId)
}

// ── words for a refusal ─────────────────────────────────────────────────────

const KNOWN_CODES = new Set([
  'MARKET_OFFLINE',
  'NO_BATTERY',
  'NO_FUNDS',
  'ARENA_BUSY',
  'FOCUS_OPEN',
  'ACCOUNT_REQUIRED',
  'ROYALE_FULL',
  'ROYALE_STARTED',
  'ALREADY_SEATED',
  'RUN_EXPIRED',
  'FORGE_NOT_OPEN',
  'POSITION_OPEN',
  'MATCH_OVER',
  'MATCH_MARKET',
  'SESSION_ENDED',
  'POWER_USED',
  'DUEL_OVER',
  'LOADOUT_FULL',
  'MATCH_BUSY',
  // Server-3 (3eab805d): the duel queue's coin choice and rematch, LFA + with gold and its attempt id.
  'DUEL_LIVE',
  'MARKET_INVALID',
  'MAX_PLUS',
  'ATTEMPT_ID_REUSED',
  'INVALID_ATTEMPT_ID',
  'NO_GOLD',
  'ITEM_NOT_FOUND',
])

// The i18n key (namespace m4) that says why the server did not do it: its own code when the client knows the words,
// else the honest kind of failure. A code the client has no words for is never guessed at.
export function whyKey(f: M4Fail): string {
  if (f.code && KNOWN_CODES.has(f.code)) return `m4:code.${f.code}`
  return `m4:why.${f.reason}`
}
