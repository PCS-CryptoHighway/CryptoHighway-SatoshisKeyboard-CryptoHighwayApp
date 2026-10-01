import type { TFunction } from 'i18next'
import { useEffect, useState } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { KEY_PER_KEYS, fmtAmount, fmtDuration, fmtInt, fmtKeys, fmtPct, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { arcadeBoard, type ArcadeBoardRow } from '@ch/sk-core/rules/arcade'
import { manipBoard, type ManipBoardRow } from '@ch/sk-core/rules/manip-board'
import { lfaBoard, type LfaBoardRow } from '@ch/sk-core/rules/lfa'
import { mergeFallBoard, type MfBoardRow } from '@ch/sk-core/rules/merge-fall'
import { arenaBoard, type ArenaBoardRow } from '@ch/sk-core/rules/arena'
import { callSim } from '../sim/bridge'
import { DAY_MS, monthKey, nextCutoffAt, utcMidnight, weekKey } from '@ch/sk-core/rules/competition'
import type { LaneBoard, TeamBoard } from '@ch/sk-core/rules/craft-field'
import { laneReward } from '@ch/sk-core/rules/rewards'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import type { ServerLane } from '../api/sk'
import { CROWD_SOURCE, laneBoardView, useServerLaneBoard, type CrowdBoard } from '../store/crowd'
import { useGame, utcDayKey } from '../store/store'
import { useTranslation } from '../i18n'

type Lane = 'tradeAvg' | 'account' | 'team' | 'play' | 'arcade' | 'manip' | 'lfa' | 'mergeFall' | 'arena' | 'volume' | 'winRate'
type Period = 'daily' | 'weekly' | 'monthly' | 'all'

// A server row has no keyboard: no tier is drawn for it (store/crowd.ts laneBoardView).
type Row = { rank: number; handle: string; tier?: Tier; plus?: number; value: number; you: boolean; reward: string }

type Group = 'ranked' | 'fun' | 'unrewarded'

// Labels live in the `boards` catalog: `lane.<id>` and `group.<group>`.
const LANES: Array<{ id: Lane; group: Group }> = [
  { id: 'tradeAvg', group: 'ranked' },
  { id: 'account', group: 'ranked' },
  { id: 'team', group: 'ranked' },
  { id: 'play', group: 'fun' },
  { id: 'arcade', group: 'fun' },
  { id: 'manip', group: 'fun' },
  { id: 'lfa', group: 'fun' },
  { id: 'mergeFall', group: 'fun' },
  { id: 'arena', group: 'fun' },
  { id: 'volume', group: 'unrewarded' },
  { id: 'winRate', group: 'unrewarded' },
]

const JOIN_HINT: Record<Lane, string> = {
  play: 'join.play',
  arcade: 'join.arcade',
  manip: 'join.manip',
  lfa: 'join.lfa',
  mergeFall: 'join.mergeFall',
  arena: 'join.arena',
  tradeAvg: 'join.ranked',
  account: 'join.ranked',
  team: 'join.ranked',
  volume: 'join.ranked',
  winRate: 'join.ranked',
}

function craftPlayer() {
  const s = useGame.getState()
  if (!s.wallet) return null
  const kb = s.keyboards.find((k) => k.id === s.equippedId && k.trialEndsAt == null) ?? s.keyboards.find((k) => k.trialEndsAt == null)
  const start = s.competition.windowStart
  return {
    handle: s.wallet.handle,
    tier: kb?.tier ?? ('standard' as Tier),
    plus: kb?.plus ?? 0,
    startBalance: s.competition.startBalance,
    teamId: s.competition.teamId,
    trades: s.history.filter((t) => t.mode === 'ranked' && !t.waived && t.closedAt >= start).map((t) => ({ pnlPct: t.pnlPct, pnlNet: t.pnlNet, notional: t.size, closedAt: t.closedAt })),
  }
}

function fromLane(board: LaneBoard, lane: Lane, pool: number): { rows: Row[]; you: Row | null; ranked: number | null; ghost: Row | null } {
  const reward = (rank: number) => {
    if (lane === 'volume' || lane === 'winRate' || pool === 0) return ''
    const r = laneReward(rank, pool)
    return r > 0 ? fmtKeys(Math.round(r * KEY_PER_KEYS), 2) : ''
  }
  const map = (r: LaneBoard['rows'][number]): Row => ({ ...r, reward: reward(r.rank) })
  return { rows: board.rows.map(map), you: board.you ? map(board.you) : null, ranked: board.ranked, ghost: board.ghost ? map(board.ghost) : null }
}

// KARAR 21: with the game server as crowd source a lane's rows are the server's (GET /sk/boards, today's window).
// A lane or period the server has no board for (volume, win rate, all-time, teams) keeps its empty line.
function serverLaneOf(lane: Lane, period: Period): ServerLane | null {
  if (lane === 'tradeAvg' || lane === 'account') {
    if (period === 'daily') return lane
    if (period === 'weekly') return lane === 'tradeAvg' ? 'weeklyTradeAvg' : 'weeklyAccount'
    if (period === 'monthly') return lane === 'tradeAvg' ? 'monthlyTradeAvg' : 'monthlyAccount'
    return null
  }
  return lane === 'volume' || lane === 'winRate' || lane === 'team' ? null : lane
}

// The same pools the generated boards were paid from: the reward is the lane's rule, read off the server's rank.
const FUN_H2O_POOL: Partial<Record<Lane, number>> = {
  play: DEMO.rewards.playH2OPool,
  arcade: DEMO.rewards.arcadeH2OPool,
  manip: DEMO.rewards.manipH2OPool,
  lfa: DEMO.rewards.lfaH2OPool,
  mergeFall: DEMO.rewards.mergeH2OPool,
  arena: DEMO.rewards.arenaH2OPool,
}

function rewardText(lane: Lane, period: Period, rank: number): string {
  const h2o = FUN_H2O_POOL[lane]
  if (h2o != null) return rank <= 100 ? `${fmtAmount(laneReward(rank, h2o), 1)} H2O` : ''
  if (lane !== 'tradeAvg' && lane !== 'account') return ''
  const r = laneReward(rank, period === 'weekly' ? DEMO.rewards.weeklyPool : period === 'monthly' ? DEMO.rewards.monthlyPool : 625)
  return r > 0 ? fmtKeys(Math.round(r * KEY_PER_KEYS), 2) : ''
}

function fromServer(view: CrowdBoard, lane: Lane, period: Period): { rows: Row[]; you: Row | null; ranked: number | null; ghost: Row | null } {
  const row = (r: CrowdBoard['rows'][number]): Row => ({ rank: r.rank, handle: r.handle, value: r.value, you: r.you, reward: rewardText(lane, period, r.rank) })
  return { rows: view.rows.map(row), you: view.you && row(view.you), ranked: view.total, ghost: null }
}

const NO_TEAMS: TeamBoard = { rows: [], you: null, ranked: null, topFive: [], yourShare: 0, yourReward: 0 }

function formatValue(lane: Lane, v: number, t: TFunction) {
  if (lane === 'volume') return fmtUsd(v)
  if (lane === 'arcade') return fmtSignedUsd(v)
  if (lane === 'lfa' || lane === 'mergeFall' || lane === 'arena') return t('points', { n: fmtInt(v) })
  if (lane === 'winRate') return `${v.toFixed(0)}%`
  return fmtPct(v)
}

export function Leaderboards() {
  const { t } = useTranslation('boards')
  const [lane, setLane] = useState<Lane>('account')
  const [period, setPeriod] = useState<Period>('daily')
  const [simBoard, setBoard] = useState<{ rows: Row[]; you: Row | null; ranked: number | null; ghost: Row | null } | null>(null)
  const [team, setTeam] = useState<TeamBoard | null>(null)
  const windowStart = useGame((s) => s.competition.windowStart)
  const lastCutoff = useGame((s) => s.cutoffs[0] ?? null)
  const now = useClockNow(1_000)
  const periodic = lane === 'tradeAvg' || lane === 'account'
  const serverLane = CROWD_SOURCE === 'server' ? serverLaneOf(lane, period) : null
  // undefined = the server has not answered yet.
  const server = useServerLaneBoard(serverLane)
  const board = CROWD_SOURCE === 'server' ? (server === undefined ? null : fromServer(laneBoardView(server), lane, period)) : simBoard

  useEffect(() => {
    if (CROWD_SOURCE === 'server') {
      setTeam(NO_TEAMS)
      return
    }
    let cancelled = false
    const refresh = async () => {
      const s = useGame.getState()
      const at = clock.now()
      const player = craftPlayer()
      if (lane === 'arcade') {
        const start = s.competition.windowStart
        const rounds = s.arcade.filter((e) => e.settlement && e.closeAt > start)
        const profit = rounds.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0)
        const b = arcadeBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: at, you: s.wallet && rounds.length > 0 ? { handle: s.wallet.handle, profit, rounds: rounds.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.arcadeH2OPool), 1)} H2O` : '')
        const map = (r: ArcadeBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: 'standard', plus: 0, value: r.profit, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'arena') {
        const start = s.competition.windowStart
        const matches = [...s.arena.duels, ...s.arena.royales].filter((m) => m.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = arenaBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: at, you: s.wallet && matches.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, points: matches.reduce((n, m) => n + m.points, 0), matches: matches.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.arenaH2OPool), 1)} H2O` : '')
        const map = (r: ArenaBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.points, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'mergeFall') {
        const start = s.competition.windowStart
        const games = s.mergeFall.games.filter((g) => g.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = mergeFallBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: at, you: s.wallet && games.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: Math.max(...games.map((g) => g.score)), games: games.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.mergeH2OPool), 1)} H2O` : '')
        const map = (r: MfBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.score, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'lfa') {
        const start = s.competition.windowStart
        const runs = s.lfa.runs.filter((r) => r.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = lfaBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: at, you: s.wallet && runs.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: Math.max(...runs.map((r) => r.score)), runs: runs.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.lfaH2OPool), 1)} H2O` : '')
        const map = (r: LfaBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.score, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'manip') {
        const start = s.competition.windowStart
        const realized = s.manip.realized.filter((r) => r.at > start)
        const pnlPct = (realized.reduce((n, r) => n + r.pnl, 0) / Math.max(1, s.competition.startBalance)) * 100
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = manipBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: at, you: s.wallet && realized.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct, orders: realized.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.manipH2OPool), 1)} H2O` : '')
        const map = (r: ManipBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.pnlPct, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'play') {
        const start = s.competition.windowStart
        const playTrades = s.history.filter((h) => (h.mode ?? 'fun') === 'fun' && !h.waived && h.closedAt >= start)
        const pnlPct = (playTrades.reduce((n, h) => n + h.pnlNet, 0) / Math.max(1, s.competition.startBalance)) * 100
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = await callSim('playBoard', {
          seed: s.worldSeed,
          dayKey: utcDayKey(start),
          dayStart: start,
          now: at,
          playersLive: DEMO.field.playersLive,
          you: s.wallet ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct } : null,
          top: 20,
        })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.playH2OPool), 1)} H2O` : '')
        const map = (r: (typeof b.rows)[number]): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.pnlPct, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if ((lane === 'tradeAvg' || lane === 'account') && period !== 'daily') {
        const since = period === 'weekly' ? Date.parse(`${weekKey(at)}T00:00:00Z`) : period === 'monthly' ? Date.parse(`${monthKey(at)}-01T00:00:00Z`) : 0
        const days = period === 'all' ? Math.max(1, s.cutoffs.length + 1) : Math.max(1, Math.ceil((utcMidnight(at) + DAY_MS - since) / DAY_MS))
        const past = s.cutoffs.filter((c) => c.windowStart >= since)
        const today = player?.trades ?? []
        const trades = past.reduce((n, c) => n + c.craftTrades, 0) + today.length
        const account = past.reduce((n, c) => n + (c.account ?? 0), 0) + (today.reduce((n, x) => n + x.pnlNet, 0) / Math.max(1, s.competition.startBalance)) * 100
        const avg = trades > 0 ? (past.reduce((n, c) => n + (c.tradeAvg ?? 0) * c.craftTrades, 0) + today.reduce((n, x) => n + x.pnlPct, 0)) / trades : 0
        const pool = period === 'weekly' ? DEMO.rewards.weeklyPool : period === 'monthly' ? DEMO.rewards.monthlyPool : 0
        const b = await callSim('periodBoard', {
          seed: s.worldSeed,
          periodKey: period === 'all' ? 'all-time' : period === 'weekly' ? weekKey(at) : monthKey(at),
          days,
          lane,
          pool,
          player: player && trades > 0 ? { handle: player.handle, tier: player.tier, plus: player.plus, value: lane === 'account' ? account : avg, trades } : null,
          top: 20,
        })
        if (!cancelled) setBoard(fromLane(b, lane, pool))
        return
      }
      const b = await callSim('craftBoards', { seed: s.worldSeed, windowStart: s.competition.windowStart, now: at, player, top: 20 })
      if (cancelled) return
      setTeam(b.team)
      if (lane !== 'team') setBoard(fromLane(b[lane], lane, lane === 'volume' || lane === 'winRate' ? 0 : 625))
    }
    void refresh()
    const id = window.setInterval(() => void refresh(), 2_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [lane, period, periodic, windowStart])

  const max = board ? Math.max(0.0001, ...board.rows.map((r) => Math.abs(r.value))) : 1
  const groups: readonly Group[] = ['ranked', 'fun', 'unrewarded']

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('eyebrow')}</p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('title')}</h1>
          </div>
          <p className="flex items-center gap-2 text-sm tabular-nums">
            {t('cutoffIn')} <b className="text-amber">{fmtDuration(nextCutoffAt(windowStart) - now)}</b> <Info id="craft.cutoff" />
          </p>
        </header>

        <div className="mb-3 flex flex-wrap gap-4">
          {groups.map((g) => (
            <div key={g}>
              <p className="mb-1 flex items-center gap-1.5 text-[9px] tracking-[0.25em] text-amber-faint">
                {t(`group.${g}`)} {g === 'unrewarded' ? <Info id="boards.unrewarded" /> : g === 'fun' ? <Info id="boards.play" /> : <Info id="craft.lanes" />}
              </p>
              <div className="flex gap-1">
                {LANES.filter((l) => l.group === g).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onPointerDown={() => {
                      setLane(l.id)
                      setBoard(null)
                      if (l.id !== 'tradeAvg' && l.id !== 'account') setPeriod('daily')
                    }}
                    className={`rounded-sm border px-2.5 py-1 text-[11px] ${lane === l.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
                  >
                    {t(`lane.${l.id}`)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {periodic && (
          <div className="mb-3 flex items-center gap-1">
            {(['daily', 'weekly', 'monthly', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onPointerDown={() => {
                  setPeriod(p)
                  setBoard(null)
                }}
                className={`rounded-sm border px-2 py-0.5 text-[10px] tracking-[0.15em] ${period === p ? 'border-amber text-amber' : 'border-line text-amber-dim'}`}
              >
                {t(`period.${p}`)}
              </button>
            ))}
            <Info id="boards.periods" />
          </div>
        )}

        {lane === 'team' ? (
          <section className="rounded-lg border border-line bg-panel p-3 text-xs">
            {!team ? (
              <p className="text-amber-dim">{t('loadingTeams')}</p>
            ) : (
              <>
                {team.ranked == null && <p className="text-amber-dim">{t('empty')}</p>}
                <ol className="space-y-1">
                  {team.rows.map((tm) => (
                    <li key={tm.teamId} className={`flex items-center gap-3 rounded-sm px-2 py-1.5 tabular-nums ${tm.you ? 'border border-amber bg-amber/10' : ''}`}>
                      <span className="w-8 text-amber-dim">{tm.rank === 1 ? '♛' : `#${tm.rank}`}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{tm.name}</span>
                      <span className="text-amber-dim">{t('team.active', { n: tm.members })}</span>
                      <span className={tm.score >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(tm.score)}</span>
                      <span className="w-24 text-right text-amber">{laneReward(tm.rank) > 0 ? fmtKeys(Math.round(laneReward(tm.rank) * KEY_PER_KEYS), 1) : ''}</span>
                    </li>
                  ))}
                </ol>
                {team.you && (
                  <div className="mt-3 rounded-md border border-line p-2">
                    <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
                      {t('team.yours', { name: team.you.name, rank: team.you.rank, total: fmtInt(team.ranked ?? 0) })} <Info id="craft.team" />
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {team.topFive.map((m) => (
                        <li key={m.handle} className={`flex justify-between tabular-nums ${m.you ? 'text-amber' : 'text-amber-dim'}`}>
                          <span>{m.handle}</span>
                          <span>
                            {t('team.share', { value: fmtPct(m.value), share: (m.share * 100).toFixed(0) })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <section className="rounded-lg border border-line bg-panel p-3 text-xs">
            {!board ? (
              <p className="text-amber-dim">{t('loadingBoard')}</p>
            ) : (
              <>
                <p className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
                  {board.ranked != null && <span>{t('rankedCount', { n: fmtInt(board.ranked) })}</span>}
                  {lastCutoff && (lane === 'tradeAvg' || lane === 'account') && (
                    <>
                      <span>{t('recordsOpen')}</span>
                      <Info id="boards.records" />
                    </>
                  )}
                </p>
                <ol className="space-y-1">
                  {board.rows.map((r) => (
                    <li key={`${r.rank}-${r.handle}`} className={`relative overflow-hidden rounded-sm px-2 py-1.5 tabular-nums ${r.you ? 'border border-amber' : ''}`}>
                      <span className={`absolute inset-y-0 left-0 w-full origin-left transition-transform duration-700 ${r.value >= 0 ? 'bg-data/10' : 'bg-ember/10'}`} style={{ transform: `scaleX(${Math.min(1, Math.abs(r.value) / max)})` }} />
                      <span className="relative flex items-center gap-3">
                        <span className="w-8 text-amber-dim">{r.rank === 1 ? '♛' : `#${r.rank}`}</span>
                        {r.tier && <KeyboardIcon tier={r.tier} size={22} />}
                        <span className="min-w-0 flex-1 truncate font-bold">{r.handle}</span>
                        <span className={r.value >= 0 ? 'text-data' : 'text-ember'}>{formatValue(lane, r.value, t)}</span>
                        <span className="hidden w-24 text-right text-amber sm:inline">{r.reward}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {board.you && board.you.rank > board.rows.length && (
                  <div className="mt-2 space-y-1 border-t border-line pt-2">
                    {board.ghost && (
                      <div className="flex items-center gap-3 rounded-sm border border-dashed border-line px-2 py-1 tabular-nums opacity-60">
                        <span className="w-8 text-amber-dim">#{fmtInt(board.ghost.rank)}</span>
                        <span className="min-w-0 flex-1 truncate">{board.ghost.handle}</span>
                        <span>{formatValue(lane, board.ghost.value, t)}</span>
                        <Info id="craft.ghost" />
                      </div>
                    )}
                    <div className="flex items-center gap-3 rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold tabular-nums">
                      <span className="w-14">#{fmtInt(board.you.rank)}</span>
                      <span className="min-w-0 flex-1 truncate">{board.you.handle}</span>
                      <span>{formatValue(lane, board.you.value, t)}</span>
                      <span className="hidden w-24 text-right sm:inline">{board.you.reward}</span>
                    </div>
                  </div>
                )}
                {/* KARAR 21: with no real board, the join hint would promise a place that can't appear. */}
                {board.ranked == null ? <p className="text-amber-dim">{t('empty')}</p> : !board.you && <p className="mt-2 text-amber-dim">{t(JOIN_HINT[lane])}</p>}
              </>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
