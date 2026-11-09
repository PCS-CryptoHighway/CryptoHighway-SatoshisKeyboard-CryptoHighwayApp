import { Link } from '@tanstack/react-router'
import { useTranslation } from '../i18n'
import { useMemo, useState } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { fmtDuration, fmtInt, fmtSignedUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { lfaBoard } from '@ch/sk-core/rules/lfa'
import { useGame, utcDayKey, type LfaRun } from '../store/store'
import { useLfkMe, useM4Crowd, useM4Own } from '../store/sunucu/m4'
import { FocusSession } from './lfa/FocusSession'
import { LfaItems } from './lfa/LfaItems'
import { ReflexGame } from './lfa/ReflexGame'
import { ServerFocusSession, ServerLfaItems, ServerLfkBoard, ServerRuns } from './lfa/ServerLfk'
import { currentLang } from '../i18n/lang'
import { fmtAgoT } from '../i18n/ago'

function BoardCard({ now }: { now: number }) {
  const { t } = useTranslation('lfk')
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
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board.total != null && <span className="text-amber-dim">{t('board.of', { total: fmtInt(board.total, currentLang()) })}</span>} · {t('board.best')}{' '}
          <span className="text-amber">{fmtInt(best, currentLang())}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          {t('board.leaderCutoff', { leader: board.rows[0] ? fmtInt(board.rows[0].score, currentLang()) : '—', cutoff: fmtDuration(nextCutoffAt(windowStart) - now) })}
        </p>
      </Link>
      <Info id="lfa.board" />
    </div>
  )
}

function RecentRuns({ runs, now }: { runs: readonly LfaRun[]; now: number }) {
  const { t } = useTranslation('lfk')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('runs.title')} <Info id="lfa.grade" />
      </p>
      {runs.length === 0 ? (
        <p className="text-amber-dim">{t('runs.empty')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {runs.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <b className="w-5 font-forge text-base text-amber">{r.grade}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {r.kind === 'reflex' ? t('runs.reflex', { combo: r.maxCombo }) : t('runs.focus', { coin: r.coin, pnl: fmtSignedUsd(r.pnl ?? 0, currentLang()) })}
              </span>
              <span className="text-amber">{fmtInt(r.score, currentLang())}</span>
              <span className="w-16 text-right text-amber-dim">
                {t('runs.gold', { gold: r.gold })}{r.drops > 0 ? ` · ${r.drops}` : ''}
              </span>
              <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - r.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Lfa() {
  const { t } = useTranslation('lfk')
  const runs = useGame((s) => s.lfa.runs)
  const localFocusLive = useGame((s) => s.lfa.focus != null)
  const now = useClockNow(1_000)
  // A signed-in player's LFK page is the game server's; without a session (or with LFK closed there) this browser's.
  const own = useM4Own()
  const crowd = useM4Crowd()
  const me = useLfkMe()
  const server = own && me ? me : null
  const focusLive = server ? server.openFocus?.status === 'OPEN' : localFocusLive
  const [tab, setTab] = useState<'reflex' | 'focus'>(() => (useGame.getState().lfa.focus ? 'focus' : 'reflex'))

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1280px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('page.kicker')} <Info id="lfa.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('page.title')}</h1>
            <p className="mt-1 max-w-[66ch] text-sm text-amber/85">{t('page.intro')}</p>
          </div>
          {server && crowd ? <ServerLfkBoard me={server} now={now} /> : <BoardCard now={now} />}
        </header>

        <div className="mb-3 flex gap-1" role="tablist">
          {(['reflex', 'focus'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onPointerDown={() => setTab(id)}
              className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] ${tab === id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {id === 'reflex' ? t('tab.reflex') : t('tab.focus')}
              {id === 'focus' && focusLive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" aria-label={t('tab.running')} />}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-w-0">{tab === 'reflex' ? <ReflexGame onFocus={() => setTab('focus')} /> : server ? <ServerFocusSession me={server} /> : <FocusSession />}</div>
          <aside className="space-y-3">
            {server ? <ServerLfaItems me={server} /> : <LfaItems />}
            {server ? <ServerRuns me={server} now={now} /> : <RecentRuns runs={runs} now={now} />}
          </aside>
        </div>
      </main>
    </div>
  )
}
