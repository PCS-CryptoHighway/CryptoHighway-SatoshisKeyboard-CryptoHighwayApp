import { useEffect } from 'react'
import { create } from 'zustand'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import type { ApiFailure, ApiResult } from '../../api/client'
import {
  fetchCutoffHistory,
  fetchCutoffRecord,
  fetchGuide,
  fetchMyBoards,
  fetchNextCutoff,
  fetchQuestHome,
  fetchStreak,
  postQuestClaim,
  postStreakClaim,
  postTrialReplay,
  SK_QUEST_PREFIX,
  type CutoffHistory,
  type CutoffRecord,
  type MyBoards,
  type NextCutoff,
  type QuestHome,
  type ServerGuide,
  type ServerQuest,
  type ServerStreak,
  type StreakClaim,
  type TrialReplay,
} from '../../api/ilerleme'
import { holdPoll } from '../../api/poll'
import { getSession, subscribeSession } from '../../api/session'
import { onFrame, wantTopic } from '../../api/ws'
import { clock } from '../../core/clock'
import { useGame } from '../store'
import type { SkBalances, SkKeyboard } from '../../api/ekonomi'
import type { ServerPosition, ServerTrade } from '../../api/terminal'
import type { ServerManipPosition } from '../../api/manip'
import { useEconomy } from './ekonomi'
import { useServerTerminal } from './terminal'
import { m4Crowd, lfkSource, useM4 } from './m4'
import type { LfkMe } from '../../api/m4'
import { useOnboarding } from '../../screens/onboarding/onboarding'

// The player's progress, only as the game server keeps it: streak and its gold, quests, the guide and its trial
// replay, the daily cutoff records and the player's own place on today's boards (api/ilerleme.ts).
// Nothing here is counted, paid or signed in this browser. A surface the server has not answered is `undefined`;
// once answered it is `{ data }` with data null and the honest reason when there is nothing to show
// (no session, the surface closed, no answer). Another player's session never sees these rows.

export type Answer<T> = { data: T | null; reason: ApiFailure | null }
const answer = <T>(r: ApiResult<T>): Answer<T> => (r.ok ? { data: r.data, reason: null } : { data: null, reason: r.reason })

type Ilerleme = {
  streak?: Answer<ServerStreak>
  guide?: Answer<ServerGuide>
  // The SK rows of the quest list (`sk.` codes); CH's daily set belongs to CH's own screens.
  quests?: Answer<ServerQuest[]>
  history?: Answer<CutoffHistory>
  next?: Answer<NextCutoff>
  myBoards?: Answer<MyBoards>
  // The server's cutoff record to draw, once it has arrived. The only thing the cutoff ceremony ever draws.
  ceremony: CutoffRecord | null
  // The last streak claim the server took: the only streak celebration (D3: the daily mark itself is silent).
  claimed: (StreakClaim & { at: number }) | null
}

const EMPTY: Ilerleme = { ceremony: null, claimed: null }
export const useIlerleme = create<Ilerleme>()(() => ({ ...EMPTY }))

// Another player's session saw other rows: nothing carries over.
subscribeSession(() => useIlerleme.setState({ ...EMPTY }, true))

export const STREAK_MS = 30_000
export const GUIDE_MS = 10_000
export const QUESTS_MS = 30_000
export const HISTORY_MS = 60_000
export const NEXT_CUTOFF_MS = 60_000
export const MY_BOARDS_MS = 10_000

// ── reads ───────────────────────────────────────────────────────────────────

const applyStreak = (r: ApiResult<ServerStreak>) => useIlerleme.setState({ streak: answer(r) })
const applyGuide = (r: ApiResult<ServerGuide>) => useIlerleme.setState({ guide: answer(r) })
const applyQuests = (r: ApiResult<QuestHome>) =>
  useIlerleme.setState({ quests: r.ok ? { data: r.data.quests.filter((q) => q.code.startsWith(SK_QUEST_PREFIX)), reason: null } : { data: null, reason: r.reason } })
const applyHistory = (r: ApiResult<CutoffHistory>) => useIlerleme.setState({ history: answer(r) })
const applyMyBoards = (r: ApiResult<MyBoards>) => useIlerleme.setState({ myBoards: answer(r) })
const applyNext = (r: ApiResult<NextCutoff>) => {
  useIlerleme.setState({ next: answer(r) })
  if (r.ok) void watchCeremony(r.data)
}

function usePoll<T>(key: string, everyMs: number, run: (signal: AbortSignal) => Promise<ApiResult<T>>, apply: (r: ApiResult<T>) => void) {
  useEffect(() => holdPoll(key, everyMs, run, apply, true), [key, everyMs, run, apply])
}

const historyOf = (signal: AbortSignal) => fetchCutoffHistory(20, signal)

export function useServerStreak(): Answer<ServerStreak> | undefined {
  usePoll('sk/streak', STREAK_MS, fetchStreak, applyStreak)
  return useIlerleme((s) => s.streak)
}

// What the info sheets' live rows read (content/info/live): the same answers the screens draw, nothing counted here.
// null where the server has not answered; a row then reads "—", never this browser's own counter.
// `cutoffs`: the newest page of the player's cutoff records (GET /sk/cutoff/history), the page the Profile screen sums.
// `positions` and `keyboards`: the terminal's open positions and the forge shelf's keyboards (store/sunucu/terminal.ts,
// ekonomi.ts), for the rows about the trial keyboards (the trial's own keyboards are `guide.trial.keyboards`).
// `keysAccountOpen`: the server opens the KEYS token account with the first cutoff record that paid KEYS
// (kesim.service.ts `dahaOnceKeysAldiMi`: an earlier record with totalKey > 0). Read from the same history: true once a
// record has KEYS; false only when every record is on this page (no `nextCursor`) and none has; null otherwise.
// `trades`: the server's signed trade record page (GET /sk/terminal/trades), as the terminal holds it.
// `balances`: the wallet's balances (GET /sk/wallet), the ones the top bar and the wallet screen draw.
// `manipPositions`: the manipulation positions (GET /sk/manip/positions), held with the terminal's (terminal.ts).
// `lfk`: the LFK page's answer (GET /sk/lfk/me) when the page draws it (m4.ts `lfkSource`), else null: the page is then
// this browser's game and so are its sheets. `lfkBoard`: the page draws the server's board too (a session and the
// server crowd source, KARAR 21 — Lfa.tsx `server && crowd`); otherwise the board card is this browser's.
export type ServerProgress = {
  streak: ServerStreak | null
  guide: ServerGuide | null
  quests: ServerQuest[] | null
  cutoffs: CutoffRecord[] | null
  positions: ServerPosition[] | null
  manipPositions: ServerManipPosition[] | null
  keyboards: SkKeyboard[] | null
  keysAccountOpen: boolean | null
  trades: ServerTrade[] | null
  balances: SkBalances | null
  lfk: LfkMe | null
  lfkBoard: boolean
  firstStrike: FirstStrikeGold
}
// The First Strike's gold (ⓘ strike.offer): the server pays it once, on the account's first SETTLED strike (Server
// sk-onboarding/strike.service.ts, idempotency `sk-first-strike:<uid>`). 'paid' only when the server said so — the result
// it answered here, the ledger's answer on GET /sk/onboarding (Server 166, for this account), or a `first-strike` row in
// the account's record (/sk/terminal/trades); 'open' when the ledger says unpaid, there is no
// account yet (no session: nothing was struck; the press makes the guest) or the whole record holds none; null = the web
// cannot tell. A VOID strike pays nothing and proves nothing.
export type FirstStrikeGold = 'paid' | 'open' | null
function firstStrikeGold(uid: string | null): FirstStrikeGold {
  if (!uid) return 'open'
  const o = useOnboarding.getState()
  if (o.outcome?.status === 'SETTLED') return 'paid'
  if (o.firstStrikePaid?.uid === uid) return o.firstStrikePaid.rewarded ? 'paid' : 'open'
  const page = useServerTerminal.getState().trades?.data
  if (page?.items.some((t) => t.source === 'first-strike')) return 'paid'
  return page && page.next == null ? 'open' : null
}
function keysAccountOpen(h: CutoffHistory | null): boolean | null {
  if (!h) return null
  if (h.records.some((r) => r.totalKeyUnits > 0)) return true
  return h.nextCursor == null ? false : null
}
export function serverProgress(): ServerProgress {
  const s = useIlerleme.getState()
  const uid = getSession()?.uid ?? null
  const lfk = lfkSource(uid, useM4.getState())
  return {
    streak: s.streak?.data ?? null,
    guide: s.guide?.data ?? null,
    quests: s.quests?.data ?? null,
    cutoffs: s.history?.data?.records ?? null,
    positions: useServerTerminal.getState().positions?.data ?? null,
    manipPositions: useServerTerminal.getState().manipPositions?.data ?? null,
    keyboards: useEconomy.getState().items?.data?.keyboards ?? null,
    keysAccountOpen: keysAccountOpen(s.history?.data ?? null),
    trades: useServerTerminal.getState().trades?.data?.items ?? null,
    balances: useEconomy.getState().wallet?.data?.balances ?? null,
    lfk,
    lfkBoard: lfk != null && m4Crowd(uid),
    firstStrike: firstStrikeGold(uid),
  }
}

export function useServerGuide(): Answer<ServerGuide> | undefined {
  usePoll('sk/path', GUIDE_MS, fetchGuide, applyGuide)
  return useIlerleme((s) => s.guide)
}

// The guide read again now, outside the poll: after "Open the terminal", on the WS `trial` nudge and at the moments
// the server's trial names (store/sunucu/deneme.ts). This session's answer only; nothing without a session.
export async function refreshGuide(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) return
  const r = await fetchGuide()
  if (getSession()?.uid !== uid) return
  applyGuide(r)
}

export function useServerQuests(): Answer<ServerQuest[]> | undefined {
  usePoll('quests/home', QUESTS_MS, fetchQuestHome, applyQuests)
  return useIlerleme((s) => s.quests)
}

export function useCutoffHistory(): Answer<CutoffHistory> | undefined {
  usePoll('sk/cutoff/history', HISTORY_MS, historyOf, applyHistory)
  return useIlerleme((s) => s.history)
}

export function useNextCutoff(): Answer<NextCutoff> | undefined {
  usePoll('sk/cutoff/next', NEXT_CUTOFF_MS, fetchNextCutoff, applyNext)
  return useIlerleme((s) => s.next)
}

export function useMyBoards(): Answer<MyBoards> | undefined {
  usePoll('sk/boards/me', MY_BOARDS_MS, fetchMyBoards, applyMyBoards)
  return useIlerleme((s) => s.myBoards)
}

// The next cutoff moment: the server's own when it has said, else the rule (00:00 UTC, source trail SZAYXQBK) on the
// game clock, which carries the server's offset (core/clock.ts). Never the browser's old local window.
export function cutoffMoment(now: number, next: NextCutoff | null | undefined): number {
  const said = next ? Date.parse(next.nextCutoffAt) : NaN
  return Number.isFinite(said) && said > now ? said : nextCutoffAt(utcMidnight(now))
}

// ── writes: each one waits for the server; nothing is added here when it refuses ───────────────────────────────

export type Done = { ok: true } | { ok: false; reason: ApiFailure; code?: string }
const failed = <T>(r: ApiResult<T>): Done => (r.ok ? { ok: true } : { ok: false, reason: r.reason, ...(r.code ? { code: r.code } : {}) })

export async function claimStreakGold(): Promise<Done> {
  const streak = useIlerleme.getState().streak?.data
  if (!streak) return { ok: false, reason: getSession() ? 'offline' : 'signed-out' }
  const r = await postStreakClaim(streak.claimDay)
  if (r.ok) useIlerleme.setState({ claimed: { ...r.data, at: clock.now() } })
  applyStreak(await fetchStreak())
  return failed(r)
}

export async function claimServerQuest(code: string): Promise<Done & { gold?: number | null }> {
  const r = await postQuestClaim(code)
  applyQuests(await fetchQuestHome())
  if (!r.ok) return failed(r)
  // An already claimed quest pays nothing twice.
  if (!r.data.claimed) return { ok: false, reason: 'refused', code: r.data.alreadyClaimed ? 'ALREADY_CLAIMED' : 'NOT_CLAIMED' }
  return { ok: true, gold: r.data.gold }
}

export async function replayServerTrial(tier: string): Promise<Done & { replay?: TrialReplay }> {
  const r = await postTrialReplay(tier)
  applyGuide(await fetchGuide())
  return r.ok ? { ok: true, replay: r.data } : failed(r)
}

// ── the cutoff ceremony: drawn only when the server's record has arrived, with that record's own lines ───────────

// The newest record each player has already seen on this browser (UI state only, not a ledger).
const SEEN_KEY = 'ch:sk:ui:cutoff-seen:v1'
// A record older than this when it is first noticed is not a ceremony any more; it stays in the history.
export const CEREMONY_FRESH_MS = DAY_MS

function readSeen(): Record<string, string> {
  try {
    const raw = globalThis.localStorage?.getItem(SEEN_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeSeen(uid: string, windowStart: string) {
  try {
    globalThis.localStorage?.setItem(SEEN_KEY, JSON.stringify({ ...readSeen(), [uid]: windowStart }))
  } catch {
    // A browser that keeps nothing shows the newest ceremony again next visit; nothing else depends on it.
  }
}

let asking: string | null = null

// Called with every answer of GET /sk/cutoff/next: its `lastCutoffAt` names the newest record the server holds for
// this player. A newer one than this browser has seen is read (GET /sk/cutoff/:windowStart) and drawn as it is.
export async function watchCeremony(next: NextCutoff): Promise<void> {
  const uid = getSession()?.uid
  const newest = next.lastCutoffAt
  if (!uid || !newest || asking === newest) return
  const seen = readSeen()[uid]
  if (seen && Date.parse(seen) >= Date.parse(newest)) return
  if (useIlerleme.getState().ceremony?.windowStart === newest) return
  asking = newest
  try {
    const r = await fetchCutoffRecord(newest)
    if (!r.ok || getSession()?.uid !== uid) return
    if (clock.now() - Date.parse(r.data.cutoffAt) > CEREMONY_FRESH_MS) {
      writeSeen(uid, r.data.windowStart)
      return
    }
    useIlerleme.setState({ ceremony: r.data })
  } finally {
    asking = null
  }
}

export function dismissCeremony(): void {
  const { ceremony } = useIlerleme.getState()
  const uid = getSession()?.uid
  if (ceremony && uid) writeSeen(uid, ceremony.windowStart)
  useIlerleme.setState({ ceremony: null })
}

// What the server did, in the order it did it: froze the boards, signed this record (or could not: it has no key),
// credited it (or had nothing to credit). Catalog keys in `fx`.
export function ceremonyScript(record: CutoffRecord): Array<[string, Record<string, string>?]> {
  return [
    ['cutoff.script.frozenServer'],
    record.signature ? ['cutoff.script.signedBy', { key: record.signatureKeyId ?? '' }] : ['cutoff.script.unsigned'],
    record.paidAt ? ['cutoff.script.credited'] : ['cutoff.script.nothing'],
  ]
}

export const ceremonyPaid = (r: CutoffRecord): boolean => r.totalKeyUnits > 0 || r.h2o > 0 || r.goldPaid > 0

// Held by the ceremony for the whole visit: asks GET /sk/cutoff/next once a minute, and at once when the server says
// a cutoff ran (WS `sk` topic, `sk:update` with `tur: 'sk:cutoff'`; the frame carries no data, the record is read).
export function startCutoffWatch(): () => void {
  const stopPoll = holdPoll('sk/cutoff/next', NEXT_CUTOFF_MS, fetchNextCutoff, applyNext, true)
  const stopTopic = wantTopic('sk')
  const stopFrames = onFrame('sk:update', (payload) => {
    if ((payload as { tur?: unknown } | null)?.tur === 'sk:cutoff') void fetchNextCutoff().then(applyNext)
  })
  return () => {
    stopPoll()
    stopTopic()
    stopFrames()
  }
}

// ── the browser's own window ────────────────────────────────────────────────

// The local game keeps a competition window for its own screens (the windows its modules count from). At 00:00 UTC
// it moves to the new day: no record is built, nothing is paid and nothing is drawn here. The cutoff, its rewards and
// its ceremony are the server's (above).
export function rollLocalWindow(now: number): boolean {
  const s = useGame.getState()
  const { competition } = s
  if (competition.windowStart > now) {
    // The presenter can send the clock back to real time; a window never starts in the future.
    useGame.setState({ competition: { ...competition, windowStart: now } })
    return false
  }
  if (now < nextCutoffAt(competition.windowStart)) return false
  useGame.setState({ competition: { ...competition, windowStart: utcMidnight(now), startBalance: s.balances.usd } })
  return true
}
