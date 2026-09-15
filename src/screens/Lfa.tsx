import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { fmtAgo, fmtDuration, fmtInt, fmtSignedUsd } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { nextCutoffAt } from '../sim/competition'
import { lfaBoard } from '../sim/lfa'
import { useGame, utcDayKey, type LfaRun } from '../store/store'
import { FocusSession } from './lfa/FocusSession'
import { LfaItems } from './lfa/LfaItems'
import { ReflexGame } from './lfa/ReflexGame'

function BoardCard({ now }: { now: number }) {
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const runs = useGame((s) => s.lfa.runs)
  const windowStart = useGame((s) => s.competition.windowStart)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const today = runs.filter((r) => r.at > windowStart)
  const best = today.length > 0 ? Math.max(...today.map((r) => r.score)) : 0
  const tick = Math.floor(now / 10_000)
  const board = useMemo(
    () =>
      lfaBoard({
        seed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: tick * 10_000,
        you: wallet && today.length > 0 ? { handle: wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: best, runs: today.length } : null,
        top: 1,
      }),
    [seed, windowStart, tick, wallet, kb, today.length, best],
  )
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-md border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">TODAY’S LFA BOARD</p>
        <p className="mt-0.5 tabular-nums">
          {board.you ? <b className="text-amber">#{fmtInt(board.you.rank)}</b> : <span className="text-amber-dim">not ranked yet</span>} <span className="text-amber-dim">of {fmtInt(board.total)}</span> · best{' '}
          <span className="text-amber">{fmtInt(best)}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          leader {board.rows[0] ? fmtInt(board.rows[0].score) : '—'} · cutoff in {fmtDuration(nextCutoffAt(windowStart) - now)}
        </p>
      </Link>
      <Info id="lfa.board" />
    </div>
  )
}

function RecentRuns({ runs, now }: { runs: readonly LfaRun[]; now: number }) {
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        YOUR RUNS <Info id="lfa.grade" />
      </p>
      {runs.length === 0 ? (
        <p className="text-amber-dim">No runs yet.</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {runs.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <b className="w-5 font-forge text-base text-amber">{r.grade}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {r.kind === 'reflex' ? `Reflex · combo ${r.maxCombo}` : `Focus ${r.coin} · ${fmtSignedUsd(r.pnl ?? 0)}`}
              </span>
              <span className="text-amber">{fmtInt(r.score)}</span>
              <span className="w-16 text-right text-amber-dim">
                +{r.gold}g{r.drops > 0 ? ` · ${r.drops}` : ''}
              </span>
              <span className="w-10 text-right text-amber-faint">{fmtAgo(now - r.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Lfa() {
  const runs = useGame((s) => s.lfa.runs)
  const focusLive = useGame((s) => s.lfa.focus != null)
  const now = useClockNow(1_000)
  const [tab, setTab] = useState<'reflex' | 'focus'>(() => (useGame.getState().lfa.focus ? 'focus' : 'reflex'))

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1280px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
              LASER FOCUS AGAIN · PLAY <Info id="lfa.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">Laser Focus Again</h1>
            <p className="mt-1 max-w-[66ch] text-sm text-amber/85">Laser targets burn on the keycaps: hit them before they fade and keep the combo alive. Then lock onto one coin for a focus session. Better combos, better drops.</p>
          </div>
          <BoardCard now={now} />
        </header>

        <div className="mb-3 flex gap-1" role="tablist">
          {(['reflex', 'focus'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onPointerDown={() => setTab(t)}
              className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] ${tab === t ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {t === 'reflex' ? 'REFLEX' : 'FOCUS SESSION'}
              {t === 'focus' && focusLive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" aria-label="running" />}
            </button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0">{tab === 'reflex' ? <ReflexGame onFocus={() => setTab('focus')} /> : <FocusSession />}</div>
          <aside className="space-y-3">
            <LfaItems />
            <RecentRuns runs={runs} now={now} />
          </aside>
        </div>
      </main>
    </div>
  )
}
