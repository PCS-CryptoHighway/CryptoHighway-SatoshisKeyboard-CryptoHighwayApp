import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import { Info } from '../../components/info/Info'
import { KeyboardIcon } from '../../components/keyboard/KeyboardIcon'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { useTranslation } from '../../i18n'
import { fmtDuration, fmtInt, fmtPct } from '@ch/sk-core/core/format'
import { arenaBoard, leagueOf } from '@ch/sk-core/rules/arena'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import type { Position } from '@ch/sk-core/rules/perps'
import type { ArenaMe, M4Board } from '../../api/m4'
import { useGame, utcDayKey } from '../../store/store'
import { currentLang } from '../../i18n/lang'
import { printedTone } from '../../theme/yon'

export type TradeAction = 'long' | 'short' | 'close'

// The arena as the game server keeps it (a signed-in player with the server crowd): ELO, live matches, the board.
export type ServerArenaView = { me: ArenaMe | null | undefined; board: M4Board | null | undefined }

// Today's arena board from the game server: real finished matches only, no bots; nobody yet = the empty line.
function ServerBoardCard({ now, board }: { now: number; board: M4Board | null | undefined }) {
  const { t } = useTranslation('arena')
  const windowStart = useGame((s) => s.competition.windowStart)
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board?.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board && board.total > 0 && <span className="text-amber-dim">{t('board.ofTotal', { total: fmtInt(board.total, currentLang()) })}</span>} ·{' '}
          {board?.you?.tier && <span className="mr-1 text-[10px] text-amber-dim">{t('m4:board.keyboard', { tier: tierName(board.you.tier), plus: board.you.plus ?? 0 })} ·</span>}
          <span className="text-amber">{t('board.points', { points: fmtInt(board?.you?.value ?? 0, currentLang()) })}</span>
        </p>
        <p className="tabular-nums text-amber-dim">{t('board.cutoffIn', { time: fmtDuration(nextCutoffAt(windowStart) - now) })}</p>
        <p className="text-[10px] text-amber-faint">{board && board.total === 0 ? t('m4:board.nobody') : t('m4:board.server')}</p>
      </Link>
      <Info id="arena.board" />
    </div>
  )
}

function BoardCard({ now }: { now: number }) {
  const { t } = useTranslation('arena')
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const duels = useGame((s) => s.arena.duels)
  const royales = useGame((s) => s.arena.royales)
  const windowStart = useGame((s) => s.competition.windowStart)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const today = [...duels, ...royales].filter((m) => m.at > windowStart)
  const points = today.reduce((n, m) => n + m.points, 0)
  const tick = Math.floor(now / 10_000)
  const board = useMemo(
    () =>
      arenaBoard({
        seed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: tick * 10_000,
        you: wallet && today.length > 0 ? { handle: wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, points, matches: today.length } : null,
        top: 1,
      }),
    [seed, windowStart, tick, wallet, kb, today.length, points],
  )
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board.total != null && <span className="text-amber-dim">{t('board.ofTotal', { total: fmtInt(board.total, currentLang()) })}</span>} ·{' '}
          <span className="text-amber">{t('board.points', { points: fmtInt(points, currentLang()) })}</span>
        </p>
        <p className="tabular-nums text-amber-dim">{t('board.cutoffIn', { time: fmtDuration(nextCutoffAt(windowStart) - now) })}</p>
      </Link>
      <Info id="arena.board" />
    </div>
  )
}

export function ArenaHeader({ now, active, server }: { now: number; active: 'duel' | 'royale'; server?: ServerArenaView }) {
  const { t } = useTranslation('arena')
  const localElo = useGame((s) => s.arena.elo)
  const localDuelLive = useGame((s) => s.arena.duel != null)
  const localRoyaleLive = useGame((s) => s.arena.royale != null && !s.arena.royale.finished)
  const elo = server ? (server.me?.rating.elo ?? null) : localElo
  const duelLive = server ? server.me?.duelId != null : localDuelLive
  const royaleLive = server ? server.me?.royaleId != null : localRoyaleLive
  const leagueName = server ? (server.me?.rating.league.name ?? null) : leagueOf(localElo).name
  return (
    <header className="mb-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
            {t('header.kicker')} <Info id="arena.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('header.lead')}</p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <div className="flex items-start gap-1.5">
            <div className="rounded-lg border border-line bg-panel px-3 py-2 text-xs">
              <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('header.eloLeague')}</p>
              <p className="tabular-nums">
                <b className="text-lg text-amber">{elo != null ? fmtInt(elo, currentLang()) : '—'}</b> <span className="text-amber-dim">{leagueName ?? ''}</span>
              </p>
            </div>
            <Info id="arena.elo" />
          </div>
          {server ? <ServerBoardCard now={now} board={server.board} /> : <BoardCard now={now} />}
        </div>
      </div>
      <nav className="mt-3 flex gap-1" aria-label={t('header.navAria')}>
        {(['duel', 'royale'] as const).map((tab) => (
          <Link
            key={tab}
            to={tab === 'duel' ? '/arena/duel' : '/arena/royale'}
            className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] ${active === tab ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
          >
            {tab === 'duel' ? t('tab.duel') : t('tab.royale')}
            {(tab === 'duel' ? duelLive : royaleLive) && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" aria-label={t('header.running')} />}
          </Link>
        ))}
      </nav>
    </header>
  )
}

// Big trade keys shared by duels and royales.
export function TradeKeys({ position, onAct, disabled = false }: { position: Pick<Position, 'side'> | null; onAct: (a: TradeAction) => void; disabled?: boolean }) {
  const { t } = useTranslation('arena')
  return (
    <div data-no-info-press className="grid grid-cols-3 gap-2">
      <button type="button" disabled={disabled} onPointerDown={() => onAct('long')} className={`pressable rounded-md border-2 border-data py-3 font-bold tracking-[0.15em] text-data disabled:opacity-40 ${position?.side === 'long' ? 'bg-data/20' : 'bg-panel-2'}`}>
        {t('keys.long')}
        <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('keys.longHint')}</span>
      </button>
      <button type="button" disabled={disabled || !position} onPointerDown={() => onAct('close')} className="pressable rounded-md border-2 border-amber py-3 font-bold tracking-[0.15em] text-amber disabled:opacity-40">
        {t('keys.close')}
        <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('keys.closeHint')}</span>
      </button>
      <button type="button" disabled={disabled} onPointerDown={() => onAct('short')} className={`pressable rounded-md border-2 border-ember py-3 font-bold tracking-[0.15em] text-ember disabled:opacity-40 ${position?.side === 'short' ? 'bg-ember/20' : 'bg-panel-2'}`}>
        {t('keys.short')}
        <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('keys.shortHint')}</span>
      </button>
    </div>
  )
}

// ↑ or L long, ↓ or S short, Space or X close, while a match runs.
export function useTradeKeys(active: boolean, onAct: (a: TradeAction) => void) {
  const handler = useRef(onAct)
  handler.current = onAct
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      const action: TradeAction | null = e.code === 'ArrowUp' || e.code === 'KeyL' ? 'long' : e.code === 'ArrowDown' || e.code === 'KeyS' ? 'short' : e.code === 'Space' || e.code === 'KeyX' ? 'close' : null
      if (!action) return
      e.preventDefault()
      handler.current(action)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])
}

// A PnL bar growing from the middle: right in profit, left in loss.
export function PnlBar({ label, pct, scale, you, leading, tier }: { label: string; pct: number; scale: number; you: boolean; leading: boolean; tier?: Tier }) {
  const { t } = useTranslation('arena')
  const width = Math.min(50, (Math.abs(pct) / Math.max(0.0001, scale)) * 50)
  return (
    <div className="text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className={`flex min-w-0 items-center gap-1.5 ${you ? 'font-bold text-amber' : 'text-amber-dim'}`}>
          {tier && <KeyboardIcon tier={tier} size={22} />}
          <span className="truncate">{label}</span>
          {leading && <span className="shrink-0 rounded-sm bg-amber px-1 text-[9px] font-bold tracking-[0.1em] text-ink">{t('pnl.leading')}</span>}
        </span>
        <b className={`shrink-0 tabular-nums ${printedTone(fmtPct(pct, currentLang()))}`}>{fmtPct(pct, currentLang())}</b>
      </div>
      <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-panel-2">
        <div className="absolute inset-y-0 left-1/2 w-px bg-amber-dim" />
        <motion.div className={`absolute inset-y-0 ${pct >= 0 ? 'left-1/2 bg-data' : 'right-1/2 bg-ember'}`} initial={false} animate={{ width: `${width}%` }} transition={{ duration: 0.35 }} />
      </div>
    </div>
  )
}
