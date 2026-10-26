import { ARCADE_MARKET_BY_ID, ARCADE_POOL_BY_ID, type ArcadeMarketId } from '@ch/sk-core/config/arcade-markets'
import type { ArcadeEntrySummary, ArcadeOutcome, ArcadeResults, ArcadeRound, ArcadeRoundResult, ArcadeStatus } from '../api/arcade'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { currentLang } from '../i18n/lang'
import { msg, type Msg } from '../i18n/msg'
import type { Answer } from '../store/sunucu/ekonomi'
import type { ApiFailure } from '../api/client'
import { refusalLine } from '../store/sunucu/arcade'

// W-5 (DERSLER KARAR 135 b): what the Arcade screen draws from a /sk/arcade answer, and nothing it makes up.

// Web Blok 472: what the desk draws, disabled, when no round is answered (M0 anatomy, plan §0.3). The stakes and the
// entry gold are the sk-core values the server itself reads (arcade-tur.rules.ts ARCADE_MIKTARLAR = DEMO.arcade.stakes,
// ARCADE_GIRIS_GOLD = DEMO.arcade.entryGold); an answered round's own stakes and entryGold always win.
export const CLOSED_DESK: { stakes: readonly number[]; entryGold: number } = { stakes: DEMO.arcade.stakes, entryGold: DEMO.arcade.entryGold }

// The server's rounds are clock-aligned (open = lock − roundMs, close = lock + roundMs, Server arcade-tur.rules.ts).
// The running round is the newest one whose lock has passed; the called one may be the one after next (callLeadMs).
export function runningRound(calledLockAt: number, roundMs: number, now: number): { lockAt: number; closeAt: number } {
  const back = Math.max(0, Math.ceil((calledLockAt - now) / roundMs))
  const lockAt = calledLockAt - back * roundMs
  return { lockAt, closeAt: lockAt + roundMs }
}

// The server answers newest first; the strip reads oldest first. No answer, no strip.
export function stripOf(answer: Answer<ArcadeResults> | undefined): ArcadeRoundResult[] {
  return answer?.data ? [...answer.data.results].reverse().map((r) => r.result) : []
}

export const streakOfAnswer = (answer: Answer<ArcadeResults> | undefined): ArcadeResults['streak'] => answer?.data?.streak ?? null

export type HistoryCell = { kind: 'settled'; outcome: ArcadeOutcome; profit: number; jackpot: boolean } | { kind: 'running' } | { kind: 'waiting' }

// VOID: the price could not be measured, the stake and the gold came back.
export function historyCell(e: ArcadeEntrySummary): HistoryCell {
  if (e.status === 'VOID') return { kind: 'settled', outcome: 'refund', profit: 0, jackpot: false }
  if (e.status === 'SETTLED') return { kind: 'settled', outcome: e.outcome ?? 'refund', profit: e.profit ?? 0, jackpot: e.jackpot === true }
  return e.status === 'LOCKED' ? { kind: 'running' } : { kind: 'waiting' }
}

export const poolMinutes = (poolId: string): number | null => {
  const pool = ARCADE_POOL_BY_ID[poolId]
  return pool ? Math.round(pool.roundMs / 60_000) : null
}

export const marketName = (market: string): string => ARCADE_MARKET_BY_ID[market as ArcadeMarketId]?.name ?? market

export type SettledEffect = { effect: 'jackpot' | 'win' | 'loss' | null; tone: 'good' | 'risk'; title: Msg; body: Msg | undefined; profit: number }

// What a settled entry plays and says, once, when the server has settled it. A VOID round (no price to measure; the
// stake and the gold come back) says the Server arcade group's line (arcade:void.metin, the iOS SK desk's bytes) and plays nothing.
export function settledEffect(s: ArcadeStatus): SettledEffect | null {
  if (s.status === 'VOID') return { effect: null, tone: 'good', title: msg('arcade:void.metin'), body: undefined, profit: 0 }
  if (s.status !== 'SETTLED' || !s.outcome) return null
  const label = { market: marketName(s.market), n: Math.round((Date.parse(s.closeAt) - Date.parse(s.lockAt)) / 60_000) }
  const profit = s.profit ?? 0
  const body = s.winningSide ? msg(s.winningSide === 'up' ? 'arcadeScreen:toast.wentUp' : 'arcadeScreen:toast.wentDown') : undefined
  if (s.outcome === 'refund') return { effect: null, tone: 'good', title: msg('arcadeScreen:toast.refund', label), body, profit }
  if (s.outcome === 'win') return { effect: s.jackpot ? 'jackpot' : 'win', tone: 'good', title: msg('arcadeScreen:toast.won', { ...label, amount: fmtSignedUsd(profit, currentLang()) }), body, profit }
  return { effect: 'loss', tone: 'risk', title: msg('arcadeScreen:toast.lost', { ...label, amount: fmtUsd(s.stake, currentLang()) }), body, profit }
}

// The keys take an entry only for an answered round with a live price, before its lock, once, one at a time.
export function keysOpen(round: Pick<ArcadeRound, 'lockAt' | 'live' | 'myEntryId'> | null | undefined, busy: boolean, now: number): boolean {
  return !!round && round.live && !round.myEntryId && !busy && now < Date.parse(round.lockAt)
}

// A failed POST that is not a 409: the account sentence, closed or OFFLINE, like the surface's ServerLine.
export function failedKey(reason: ApiFailure, code?: string): string {
  if (code) return refusalLine(code).key
  if (reason === 'signed-out') return 'account:server.accountRequired'
  if (reason === 'closed') return 'account:server.closed'
  if (reason === 'offline') return 'account:server.offline'
  return 'account:server.malformed'
}
