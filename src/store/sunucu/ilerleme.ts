import { useEffect } from 'react'
import { create } from 'zustand'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import type { QuestSnapshot } from '@ch/sk-core/rules/growth'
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

export function useServerGuide(): Answer<ServerGuide> | undefined {
  usePoll('sk/path', GUIDE_MS, fetchGuide, applyGuide)
  return useIlerleme((s) => s.guide)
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

// ── the first week, from what the server counts ─────────────────────────────

// Which counter each SK quest reads (sk-core growth QUESTS; the server's gorev.service skAnlik counts the same).
const QUEST_FIELD: Record<string, keyof QuestSnapshot> = {
  'close-10': 'closedTrades',
  'three-green-days': 'profitableDayRun',
  'first-forge': 'forges',
  'first-pack': 'packs',
  'craft-taste': 'craftTrades',
  'streak-3': 'streakDays',
}

// The counters the server has told this player about. A quest's progress is its counter capped at the goal, which is
// enough to tell zero from not zero; a counter no answer carries (its module closed on this server) stays unknown.
export function serverCounts(quests: readonly ServerQuest[] | null, streak: ServerStreak | null, history: CutoffHistory | null): Partial<QuestSnapshot> {
  const out: Partial<QuestSnapshot> = {}
  for (const q of quests ?? []) {
    const field = QUEST_FIELD[q.code.slice(SK_QUEST_PREFIX.length)]
    if (field) out[field] = q.progress
  }
  if (streak) out.streakDays = streak.currentStreak
  if (history) out.rewards = history.records.filter((r) => r.totalKeyUnits > 0 || r.h2o > 0 || r.goldPaid > 0).length
  return out
}

// Done, not done, or null when the answer depends on a counter the server has not given.
export function doneFromServer(done: (s: QuestSnapshot) => boolean, counts: Partial<QuestSnapshot>): boolean | null {
  const fill = (v: number): QuestSnapshot => ({
    closedTrades: counts.closedTrades ?? v,
    profitableDayRun: counts.profitableDayRun ?? v,
    forges: counts.forges ?? v,
    packs: counts.packs ?? v,
    craftTrades: counts.craftTrades ?? v,
    streakDays: counts.streakDays ?? v,
    rewards: counts.rewards ?? v,
  })
  const low = done(fill(0))
  return low === done(fill(Number.MAX_SAFE_INTEGER)) ? low : null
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
