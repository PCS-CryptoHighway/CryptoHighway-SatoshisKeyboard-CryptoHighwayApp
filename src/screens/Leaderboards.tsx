import { useEffect, useState } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '../config/demo-params'
import { clock } from '../core/clock'
import { KEY_PER_KEYS, fmtAmount, fmtDuration, fmtInt, fmtKeys, fmtPct, fmtSignedUsd, fmtUsd } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { arcadeBoard, type ArcadeBoardRow } from '../sim/arcade'
import { manipBoard, type ManipBoardRow } from '../sim/manip-board'
import { lfaBoard, type LfaBoardRow } from '../sim/lfa'
import { mergeFallBoard, type MfBoardRow } from '../sim/merge-fall'
import { arenaBoard, type ArenaBoardRow } from '../sim/arena'
import { callSim } from '../sim/bridge'
import { DAY_MS, monthKey, nextCutoffAt, utcMidnight, weekKey } from '../sim/competition'
import type { LaneBoard, TeamBoard } from '../sim/craft-field'
import { laneReward } from '../sim/rewards'
import type { Tier } from '../sim/keyboard'
import { useGame, utcDayKey } from '../store/store'

type Lane = 'tradeAvg' | 'account' | 'team' | 'play' | 'arcade' | 'manip' | 'lfa' | 'mergeFall' | 'arena' | 'volume' | 'winRate'
type Period = 'daily' | 'weekly' | 'monthly' | 'all'

type Row = { rank: number; handle: string; tier: Tier; plus: number; value: number; you: boolean; reward: string }

const LANES: Array<{ id: Lane; label: string; group: 'CRAFT · KEYS' | 'PLAY' | 'NO REWARD' }> = [
  { id: 'tradeAvg', label: 'Trade PnL average', group: 'CRAFT · KEYS' },
  { id: 'account', label: 'Account %', group: 'CRAFT · KEYS' },
  { id: 'team', label: 'Team', group: 'CRAFT · KEYS' },
  { id: 'play', label: 'Cryptomarket', group: 'PLAY' },
  { id: 'arcade', label: 'Arcade', group: 'PLAY' },
  { id: 'manip', label: 'Manipulation', group: 'PLAY' },
  { id: 'lfa', label: 'LFA', group: 'PLAY' },
  { id: 'mergeFall', label: 'Merge Fall', group: 'PLAY' },
  { id: 'arena', label: 'PvP Arena', group: 'PLAY' },
  { id: 'volume', label: 'Volume', group: 'NO REWARD' },
  { id: 'winRate', label: 'Win rate', group: 'NO REWARD' },
]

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
    trades: s.history.filter((t) => t.mode === 'craft' && !t.waived && t.closedAt >= start).map((t) => ({ pnlPct: t.pnlPct, pnlNet: t.pnlNet, notional: t.size, closedAt: t.closedAt })),
  }
}

function fromLane(board: LaneBoard, lane: Lane, pool: number): { rows: Row[]; you: Row | null; ranked: number; ghost: Row | null } {
  const reward = (rank: number) => {
    if (lane === 'volume' || lane === 'winRate' || pool === 0) return ''
    const r = laneReward(rank, pool)
    return r > 0 ? fmtKeys(Math.round(r * KEY_PER_KEYS), 2) : ''
  }
  const map = (r: LaneBoard['rows'][number]): Row => ({ ...r, reward: reward(r.rank) })
  return { rows: board.rows.map(map), you: board.you ? map(board.you) : null, ranked: board.ranked, ghost: board.ghost ? map(board.ghost) : null }
}

function formatValue(lane: Lane, v: number) {
  if (lane === 'volume') return fmtUsd(v)
  if (lane === 'arcade') return fmtSignedUsd(v)
  if (lane === 'lfa' || lane === 'mergeFall' || lane === 'arena') return `${fmtInt(v)} pts`
  if (lane === 'winRate') return `${v.toFixed(0)}%`
  return fmtPct(v)
}

export function Leaderboards() {
  const [lane, setLane] = useState<Lane>('account')
  const [period, setPeriod] = useState<Period>('daily')
  const [board, setBoard] = useState<{ rows: Row[]; you: Row | null; ranked: number; ghost: Row | null } | null>(null)
  const [team, setTeam] = useState<TeamBoard | null>(null)
  const windowStart = useGame((s) => s.competition.windowStart)
  const lastCutoff = useGame((s) => s.cutoffs[0] ?? null)
  const now = useClockNow(1_000)
  const periodic = lane === 'tradeAvg' || lane === 'account'

  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      const s = useGame.getState()
      const t = clock.now()
      const player = craftPlayer()
      if (lane === 'arcade') {
        const start = s.competition.windowStart
        const rounds = s.arcade.filter((e) => e.settlement && e.closeAt > start)
        const profit = rounds.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0)
        const b = arcadeBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: t, you: s.wallet && rounds.length > 0 ? { handle: s.wallet.handle, profit, rounds: rounds.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.arcadeH2OPool), 1)} H2O` : '')
        const map = (r: ArcadeBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: 'standard', plus: 0, value: r.profit, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'arena') {
        const start = s.competition.windowStart
        const matches = [...s.arena.duels, ...s.arena.royales].filter((m) => m.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = arenaBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: t, you: s.wallet && matches.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, points: matches.reduce((n, m) => n + m.points, 0), matches: matches.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.arenaH2OPool), 1)} H2O` : '')
        const map = (r: ArenaBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.points, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'mergeFall') {
        const start = s.competition.windowStart
        const games = s.mergeFall.games.filter((g) => g.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = mergeFallBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: t, you: s.wallet && games.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: Math.max(...games.map((g) => g.score)), games: games.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.mergeH2OPool), 1)} H2O` : '')
        const map = (r: MfBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.score, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'lfa') {
        const start = s.competition.windowStart
        const runs = s.lfa.runs.filter((r) => r.at > start)
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = lfaBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: t, you: s.wallet && runs.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: Math.max(...runs.map((r) => r.score)), runs: runs.length } : null, top: 20 })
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
        const b = manipBoard({ seed: s.worldSeed, dayKey: utcDayKey(start), dayStart: start, now: t, you: s.wallet && realized.length > 0 ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct, orders: realized.length } : null, top: 20 })
        const reward = (rank: number) => (rank <= 100 ? `${fmtAmount(laneReward(rank, DEMO.rewards.manipH2OPool), 1)} H2O` : '')
        const map = (r: ManipBoardRow): Row => ({ rank: r.rank, handle: r.handle, tier: r.tier, plus: r.plus, value: r.pnlPct, you: r.you, reward: reward(r.rank) })
        if (!cancelled) setBoard({ rows: b.rows.map(map), you: b.you ? map(b.you) : null, ranked: b.total, ghost: null })
        return
      }
      if (lane === 'play') {
        const start = s.competition.windowStart
        const playTrades = s.history.filter((h) => (h.mode ?? 'play') === 'play' && !h.waived && h.closedAt >= start)
        const pnlPct = (playTrades.reduce((n, h) => n + h.pnlNet, 0) / Math.max(1, s.competition.startBalance)) * 100
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        const b = await callSim('playBoard', {
          seed: s.worldSeed,
          dayKey: utcDayKey(start),
          dayStart: start,
          now: t,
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
        const since = period === 'weekly' ? Date.parse(`${weekKey(t)}T00:00:00Z`) : period === 'monthly' ? Date.parse(`${monthKey(t)}-01T00:00:00Z`) : 0
        const days = period === 'all' ? Math.max(1, s.cutoffs.length + 1) : Math.max(1, Math.ceil((utcMidnight(t) + DAY_MS - since) / DAY_MS))
        const past = s.cutoffs.filter((c) => c.windowStart >= since)
        const today = player?.trades ?? []
        const trades = past.reduce((n, c) => n + c.craftTrades, 0) + today.length
        const account = past.reduce((n, c) => n + (c.account ?? 0), 0) + (today.reduce((n, x) => n + x.pnlNet, 0) / Math.max(1, s.competition.startBalance)) * 100
        const avg = trades > 0 ? (past.reduce((n, c) => n + (c.tradeAvg ?? 0) * c.craftTrades, 0) + today.reduce((n, x) => n + x.pnlPct, 0)) / trades : 0
        const pool = period === 'weekly' ? DEMO.rewards.weeklyPool : period === 'monthly' ? DEMO.rewards.monthlyPool : 0
        const b = await callSim('periodBoard', {
          seed: s.worldSeed,
          periodKey: period === 'all' ? 'all-time' : period === 'weekly' ? weekKey(t) : monthKey(t),
          days,
          lane,
          pool,
          player: player && trades > 0 ? { handle: player.handle, tier: player.tier, plus: player.plus, value: lane === 'account' ? account : avg, trades } : null,
          top: 20,
        })
        if (!cancelled) setBoard(fromLane(b, lane, pool))
        return
      }
      const b = await callSim('craftBoards', { seed: s.worldSeed, windowStart: s.competition.windowStart, now: t, player, top: 20 })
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
  const groups = ['CRAFT · KEYS', 'PLAY', 'NO REWARD'] as const

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-amber-dim">LEADERBOARDS</p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">Who’s on top, live</h1>
          </div>
          <p className="flex items-center gap-2 text-sm tabular-nums">
            cutoff in <b className="text-amber">{fmtDuration(nextCutoffAt(windowStart) - now)}</b> <Info id="craft.cutoff" />
          </p>
        </header>

        <div className="mb-3 flex flex-wrap gap-4">
          {groups.map((g) => (
            <div key={g}>
              <p className="mb-1 flex items-center gap-1.5 text-[9px] tracking-[0.25em] text-amber-faint">
                {g} {g === 'NO REWARD' ? <Info id="boards.unrewarded" /> : g === 'PLAY' ? <Info id="boards.play" /> : <Info id="craft.lanes" />}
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
                    {l.label}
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
                {p === 'all' ? 'ALL TIME' : p.toUpperCase()}
              </button>
            ))}
            <Info id="boards.periods" />
          </div>
        )}

        {lane === 'team' ? (
          <section className="rounded-lg border border-line bg-panel p-3 text-xs">
            {!team ? (
              <p className="text-amber-dim">Loading teams…</p>
            ) : (
              <>
                <ol className="space-y-1">
                  {team.rows.map((t) => (
                    <li key={t.teamId} className={`flex items-center gap-3 rounded-sm px-2 py-1.5 tabular-nums ${t.you ? 'border border-amber bg-amber/10' : ''}`}>
                      <span className="w-8 text-amber-dim">{t.rank === 1 ? '♛' : `#${t.rank}`}</span>
                      <span className="min-w-0 flex-1 truncate font-bold">{t.name}</span>
                      <span className="text-amber-dim">{t.members} active</span>
                      <span className={t.score >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(t.score)}</span>
                      <span className="w-24 text-right text-amber">{laneReward(t.rank) > 0 ? fmtKeys(Math.round(laneReward(t.rank) * KEY_PER_KEYS), 1) : ''}</span>
                    </li>
                  ))}
                </ol>
                {team.you && (
                  <div className="mt-3 rounded-md border border-line p-2">
                    <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
                      YOUR TEAM · {team.you.name} · #{team.you.rank} of {fmtInt(team.ranked)} <Info id="craft.team" />
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {team.topFive.map((m) => (
                        <li key={m.handle} className={`flex justify-between tabular-nums ${m.you ? 'text-amber' : 'text-amber-dim'}`}>
                          <span>{m.handle}</span>
                          <span>
                            {fmtPct(m.value)} · share {(m.share * 100).toFixed(0)}%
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
              <p className="text-amber-dim">Loading the board…</p>
            ) : (
              <>
                <p className="mb-2 flex flex-wrap items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
                  <span>{fmtInt(board.ranked)} RANKED</span>
                  {lastCutoff && (lane === 'tradeAvg' || lane === 'account') && (
                    <>
                      <span>· WINNER RECORDS OPEN AFTER EACH CUTOFF</span>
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
                        <KeyboardIcon tier={r.tier} size={22} />
                        <span className="min-w-0 flex-1 truncate font-bold">{r.handle}</span>
                        <span className={r.value >= 0 ? 'text-data' : 'text-ember'}>{formatValue(lane, r.value)}</span>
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
                        <span>{formatValue(lane, board.ghost.value)}</span>
                        <Info id="craft.ghost" />
                      </div>
                    )}
                    <div className="flex items-center gap-3 rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold tabular-nums">
                      <span className="w-14">#{fmtInt(board.you.rank)}</span>
                      <span className="min-w-0 flex-1 truncate">{board.you.handle}</span>
                      <span>{formatValue(lane, board.you.value)}</span>
                      <span className="hidden w-24 text-right sm:inline">{board.you.reward}</span>
                    </div>
                  </div>
                )}
                {!board.you && <p className="mt-2 text-amber-dim">{lane === 'play' ? 'Trade in Play to appear here.' : lane === 'arcade' ? 'Play an Arcade round to appear here.' : lane === 'manip' ? 'Close a position or sell a token in manipulation mode to appear here.' : lane === 'lfa' ? 'Finish an LFA run or focus session to appear here.' : lane === 'mergeFall' ? 'Finish a Merge Fall game to appear here.' : lane === 'arena' ? 'Finish a duel or a battle royale to appear here.' : 'Close a Craft trade to appear here.'}</p>}
              </>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
