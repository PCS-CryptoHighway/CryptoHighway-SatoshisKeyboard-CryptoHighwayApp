import type { TFunction } from 'i18next'
import { useState } from 'react'
import { ServerLine } from '../components/guide/ServerLine'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { AccountGate } from '../components/wallet/AccountGate'
import { fmtDuration, fmtInt, fmtKeys, fmtPct, fmtPercent, fmtSignedUsd, fmtUsd, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import type { TeamBoard } from '@ch/sk-core/rules/craft-field'
import { laneReward } from '@ch/sk-core/rules/rewards'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import type { MyLane } from '../api/ilerleme'
import type { ServerLane } from '../api/sk'
import { keysPool } from '../store/boardRewards'
import { boardRewardText } from './boardRewardText'
import { CROWD_SOURCE, boardFailureKey, laneBoardView, useLaneBoardFailure, useServerLaneBoard, type CrowdBoard } from '../store/crowd'
import { cutoffMoment, useCutoffHistory, useMyBoards, useNextCutoff } from '../store/sunucu/ilerleme'
import { useTranslation } from '../i18n'
import { groupLabel, joinHint, laneLabel, periodLabel, pointsText, rankedCountText, recordsOpenText, type Group, type Lane, type Period } from './leaderboardLabels'
import { currentLang } from '../i18n/lang'
import { printedTone } from '../theme/yon'


// A server row has no keyboard: no tier is drawn for it (store/crowd.ts laneBoardView).
type Row = { rank: number; handle: string; tier?: Tier; plus?: number; value: number; you: boolean; reward: string }

// Group, lane, period, join and count lines are the Server's `boards` group (screens/leaderboardLabels.ts, Blok 112);
// the screen's own lines (header, teams, Hall) are the web `leaderboards` namespace.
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

const TEAM_POOL = keysPool('team')

// The row's own reward, as the server sent it (GET /sk/boards `reward`, Server Blok 87; a Fun lane shows its H2O and its
// gold). A row without one draws none: never a reward the web worked out itself.
const rewardText = (r: CrowdBoard['rows'][number]): string => (r.reward ? boardRewardText(r.reward) : '')

function fromServer(view: CrowdBoard): { rows: Row[]; you: Row | null; ranked: number | null; ghost: Row | null } {
  const row = (r: CrowdBoard['rows'][number]): Row => ({ rank: r.rank, handle: r.handle, value: r.value, you: r.you, reward: rewardText(r) })
  return { rows: view.rows.map(row), you: view.you && row(view.you), ranked: view.total, ghost: null }
}

type View = { rows: Row[]; you: Row | null; ranked: number | null; ghost: Row | null }

// What today's cutoff would pay the player's place, as the server computed it (`preview`, KEYS in key units).
const previewText = (p: MyLane['preview']): string => boardRewardText(p)

// The player's own row: the crowd board's `me` when the server sent rows, else the player's place on that lane from
// GET /sk/boards/me (no other player is drawn for it, and no count unless the crowd board gave one).
function withMine(view: View, mine: MyLane | null, lane: Lane, t: TFunction): View {
  if (view.you || !mine || mine.rank == null) return view
  return { ...view, you: { rank: mine.rank, handle: t('you'), value: mine.score ?? 0, you: true, reward: previewText(mine.preview) } }
}

const NO_TEAMS: TeamBoard = { rows: [], you: null, ranked: null, topFive: [], yourShare: 0, yourReward: 0 }

function formatValue(lane: Lane, v: number) {
  if (lane === 'volume') return fmtUsd(v, currentLang())
  if (lane === 'arcade') return fmtSignedUsd(v, currentLang())
  if (lane === 'lfa' || lane === 'mergeFall' || lane === 'arena') return pointsText(v)
  if (lane === 'winRate') return fmtPercent(v, currentLang())
  return fmtPct(v, currentLang())
}

export function Leaderboards() {
  const { t } = useTranslation('leaderboards')
  const [lane, setLane] = useState<Lane>('account')
  const [period, setPeriod] = useState<Period>('daily')
  const now = useClockNow(1_000)
  const periodic = lane === 'tradeAvg' || lane === 'account'
  const serverLane = serverLaneOf(lane, period)
  // The rows are the crowd's (KARAR 21: only the server's, only with the server as crowd source); undefined = not answered.
  const server = useServerLaneBoard(CROWD_SOURCE === 'server' ? serverLane : null)
  const failure = useLaneBoardFailure(serverLane)
  // The player's own place, the next cutoff and the last record are the server's too (GET /sk/boards/me,
  // /sk/cutoff/next, /sk/cutoff/history), never the browser's local boards or window.
  const mine = useMyBoards()
  const next = useNextCutoff()
  const lastCutoff = useCutoffHistory()?.data?.records[0] ?? null
  const myLane = serverLane ? (mine?.data?.lanes.find((l) => l.lane === serverLane) ?? null) : null
  const board = CROWD_SOURCE === 'server' && server === undefined ? null : withMine(fromServer(laneBoardView(server ?? null)), myLane, lane, t)
  const team = NO_TEAMS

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
            {t('cutoffIn')} <b className="text-amber">{fmtDuration(cutoffMoment(now, next?.data) - now)}</b> <Info id="craft.cutoff" />
          </p>
        </header>

        <div className="mb-3 flex flex-wrap gap-4">
          {groups.map((g) => (
            <div key={g} className="min-w-0 max-w-full">
              <p className="mb-1 flex items-center gap-1.5 text-[9px] tracking-[0.25em] text-amber-faint">
                {groupLabel(g)} {g === 'unrewarded' ? <Info id="boards.unrewarded" /> : g === 'fun' ? <Info id="boards.play" /> : <Info id="craft.lanes" />}
              </p>
              <div className="flex flex-wrap gap-1">
                {LANES.filter((l) => l.group === g).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onPointerDown={() => {
                      setLane(l.id)
                      if (l.id !== 'tradeAvg' && l.id !== 'account') setPeriod('daily')
                    }}
                    className={`whitespace-nowrap rounded-sm border px-2.5 py-1 text-[11px] ${lane === l.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
                  >
                    {laneLabel(l.id)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {periodic && (
          <div className="mb-3 flex flex-wrap items-center gap-1">
            {(['daily', 'weekly', 'monthly', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onPointerDown={() => {
                  setPeriod(p)
                }}
                className={`whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] tracking-[0.15em] ${period === p ? 'border-amber text-amber' : 'border-line text-amber-dim'}`}
              >
                {periodLabel(p)}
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
                      <span className={printedTone(fmtPct(tm.score, currentLang()))}>{fmtPct(tm.score, currentLang())}</span>
                      <span className="w-24 text-right text-amber">{laneReward(tm.rank, TEAM_POOL) > 0 ? fmtKeys(Math.round(laneReward(tm.rank, TEAM_POOL) * KEY_PER_KEYS), currentLang()) : ''}</span>
                    </li>
                  ))}
                </ol>
                {team.you && (
                  <div className="mt-3 rounded-md border border-line p-2">
                    <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
                      {t('team.yours', { name: team.you.name, rank: team.you.rank, total: fmtInt(team.ranked ?? 0, currentLang()) })} <Info id="craft.team" />
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {team.topFive.map((m) => (
                        <li key={m.handle} className={`flex justify-between tabular-nums ${m.you ? 'text-amber' : 'text-amber-dim'}`}>
                          <span>{m.handle}</span>
                          <span>
                            {t('team.share', { value: fmtPct(m.value, currentLang()), share: fmtInt(m.share * 100, currentLang()) })}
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
                  {board.ranked != null && <span>{rankedCountText(fmtInt(board.ranked, currentLang()))}</span>}
                  {lastCutoff && (lane === 'tradeAvg' || lane === 'account') && (
                    <>
                      <span>{recordsOpenText()}</span>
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
                        <span className={printedTone(formatValue(lane, r.value))}>{formatValue(lane, r.value)}</span>
                        <span className="hidden w-44 shrink-0 whitespace-nowrap text-right text-amber sm:inline">{r.reward}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {board.you && board.you.rank > board.rows.length && (
                  <div className="mt-2 space-y-1 border-t border-line pt-2">
                    {board.ghost && (
                      <div className="flex items-center gap-3 rounded-sm border border-dashed border-line px-2 py-1 tabular-nums opacity-60">
                        <span className="w-8 text-amber-dim">#{fmtInt(board.ghost.rank, currentLang())}</span>
                        <span className="min-w-0 flex-1 truncate">{board.ghost.handle}</span>
                        <span>{formatValue(lane, board.ghost.value)}</span>
                        <Info id="craft.ghost" />
                      </div>
                    )}
                    <div className="flex items-center gap-3 rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold tabular-nums">
                      <span className="w-14">#{fmtInt(board.you.rank, currentLang())}</span>
                      <span className="min-w-0 flex-1 truncate">{board.you.handle}</span>
                      <span>{formatValue(lane, board.you.value)}</span>
                      <span className="hidden w-44 shrink-0 whitespace-nowrap text-right sm:inline">{board.you.reward}</span>
                    </div>
                  </div>
                )}
                {/* KARAR 21: with no real board, the join hint would promise a place that can't appear. */}
                {board.ranked == null && !board.you ? failure === 'signed-out' ? <AccountGate line={t('account:server.signedOut')} framed={false} className="text-xs" /> : <p className="text-amber-dim">{t(boardFailureKey(failure) ?? 'empty')}</p> : !board.you && <p className="mt-2 text-amber-dim">{joinHint(lane)}</p>}
                {/* The player's own place is the server's: without its answer, the one honest line instead of a row. */}
                {serverLane && !mine?.data && <ServerLine answer={mine} className="mt-2 text-amber-faint" quiet={failure === 'signed-out'} />}
              </>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
