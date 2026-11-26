import { Link } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../i18n'
import { arcadeSideKey } from './serverLabels'
import { msg } from '../i18n/msg'
import { Sparkline } from '../components/fx/Sparkline'
import { pushToast } from '../components/fx/toastStore'
import { Info, useLongPressInfo } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { AccountGate, isAccountFailure } from '../components/wallet/AccountGate'
import { Badge } from './train/parts'
import { ARCADE_MARKET_BY_ID, type ArcadeMarketId } from '@ch/sk-core/config/arcade-markets'
import { clock } from '../core/clock'
import { fmtDuration, fmtInt, fmtMultiplier, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emit } from '../fx/particles'
import { payoutMultiple, withStake } from '@ch/sk-core/rules/arcade'
import { nextUsMarketChange, usMarketOpen } from '@ch/sk-core/rules/usMarket'
import type { ApiFailure } from '../api/client'
import type { ArcadeEntrySummary, ArcadePoolCard, ArcadePoolList, ArcadeResults, ArcadeRoundResult, ArcadeSide, ArcadeStatus } from '../api/arcade'
import { useFeedStatus, useQuote, useWatchSymbols } from '../store/prices'
import { useGame } from '../store/store'
import {
  enterArcade,
  isFinal,
  refusalLine,
  serverPool,
  useArcade,
  useArcadeBoard,
  useArcadeEntries,
  useArcadeEntryStatus,
  useArcadePools,
  useArcadeResults,
  useArcadeRound,
} from '../store/sunucu/arcade'
import type { Answer } from '../store/sunucu/ekonomi'
import { ServerLine } from './forge/ServerLine'
import { CLOSED_DESK, failedKey, historyCell, keysOpen, marketName, poolMinutes, runningRound, settledEffect, streakOfAnswer, stripOf } from './arcadeView'
import { currentLang } from '../i18n/lang'
import { printedTone } from '../theme/yon'

// W-5 (DERSLER KARAR 135 b): the Arcade as the game server keeps it (store/sunucu/arcade.ts). Pools, rounds, entries,
// results and today's board are /sk/arcade's answers; an entry is one POST of the round on the screen. X91: the cards are
// the server's list, nothing else (Server market/arcade-yayini.ts: a market out of coverage is not listed and not shown
// OFFLINE; iOS SKArcadeKoku). The design table in sk-core is not a list of what is live, and no count is written here
// (KARAR 61). No answer: the screen's head and one line, as on iOS. The live price is the price feed's own (store/prices).

type Filter = 'all' | 60_000 | 300_000 | 900_000
const NO_POOLS: readonly ArcadePoolCard[] = []
// The desk keeps every M0 row closed while the server has listed nothing (Blok 472). It is drawn on Bitcoin, which the
// server's coverage always lists; the pool cards wait for the server's list.
type DeskPool = Pick<ArcadePoolCard, 'id' | 'market' | 'name' | 'symbol' | 'source' | 'roundMs' | 'stock'>
const BTC = ARCADE_MARKET_BY_ID.BTC
const DESK_WITHOUT_LIST: DeskPool = { id: 'BTC-1m', market: BTC.id, name: BTC.name, symbol: BTC.symbol, source: BTC.source, roundMs: 60_000, stock: BTC.stock }

const minutes = (t: TFunction, ms: number) => t('arcade:filtre.dk', { p1: Math.round(ms / 60_000) })

// X84 (X76-W B3): the account sentence is one strip above the pools, never one per card. Any other answer is the
// surface's own line; under the strip the account failure leaves a dash where the panel's rows would be.
function ArcadeLine({ failure, className }: { failure: Answer<unknown>['failure'] | undefined; className?: string }) {
  if (isAccountFailure(failure)) return <p className={`text-amber-dim ${className ?? ''}`}>—</p>
  return <ServerLine failure={failure} className={className} />
}

function ResultStrip({ results, streak }: { results: readonly ArcadeRoundResult[]; streak: ArcadeResults['streak'] }) {
  const { t } = useTranslation('arcadeScreen')
  return (
    <span className="flex items-center gap-1.5">
      <span className="flex gap-0.5">
        {results.map((r, i) => (
          <span key={i} className={`text-[10px] leading-none ${r === 'up' ? 'text-data' : r === 'down' ? 'text-ember' : 'text-amber-dim'}`}>
            {r === 'up' ? '▲' : r === 'down' ? '▼' : '■'}
          </span>
        ))}
      </span>
      {streak && streak.side !== 'flat' && streak.count >= 2 && <span className={`text-[9px] font-bold tracking-[0.15em] ${streak.side === 'up' ? 'text-data' : 'text-ember'}`}>{t('arcade:serix', { p1: t(arcadeSideKey(streak.side)), p2: streak.count })}</span>}
    </span>
  )
}

function PoolBar({ up, down }: { up: number; down: number }) {
  const total = up + down
  const share = total > 0 ? up / total : 0.5
  return (
    <div className="relative h-1.5 overflow-hidden rounded-full bg-ember">
      <div className="absolute inset-y-0 left-0 w-full origin-left bg-data transition-transform duration-200" style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}

function PoolCard({ pool, now, selected, list, mine, onSelect }: { pool: ArcadePoolCard; now: number; selected: boolean; list: Answer<ArcadePoolList> | undefined; mine: readonly ArcadeEntrySummary[]; onSelect: () => void }) {
  const { t } = useTranslation('arcadeScreen')
  const market = pool
  const quote = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  const card = serverPool(list, pool.id)
  const listed = card && card !== 'closed' ? card : null
  const results = useArcadeResults(listed ? pool.id : null)
  const mineNext = listed?.myEntryId ? mine.find((e) => e.id === listed.myEntryId) : undefined
  const mineRunning = listed ? mine.find((e) => e.poolId === pool.id && e.status === 'LOCKED') : undefined
  // The card is a button, so its sheet opens on a long press instead of a nested i.
  const longPress = useLongPressInfo('arcade.pool')

  return (
    <button
      type="button"
      {...longPress}
      onPointerDown={() => {
        longPress.onPointerDown()
        onSelect()
      }}
      className={`flex flex-col gap-1.5 rounded-md border p-2.5 text-left transition-colors ${selected ? 'border-amber bg-amber/10' : 'border-line bg-panel hover:border-amber-dim'} ${listed ? '' : 'opacity-55'}`}
    >
      <span className="flex items-center justify-between gap-2 text-[10px] tracking-[0.18em]">
        <span className="font-bold text-amber">
          {market.name.toUpperCase()} · {minutes(t, pool.roundMs)}
        </span>
        <span className={status === 'live' ? 'text-data' : status === 'offline' ? 'text-ember' : 'text-amber-dim'}>{status === 'live' ? t('terminalScreen:feed.live') : status === 'offline' ? t('terminalScreen:feed.offline') : status === 'lastTrade' ? t('terminalScreen:feed.lastTrade') : '…'}</span>
      </span>
      <span className="flex items-baseline justify-between gap-2 tabular-nums">
        <span className="text-sm font-bold text-amber">{quote ? `$${fmtPrice(quote.price, currentLang())}` : '—'}</span>
        {listed && <span className="text-[10px] text-amber-dim">{t('arcade:kilit', { p1: fmtDuration(Date.parse(listed.round.lockAt) - now) })}</span>}
      </span>
      {listed ? (
        <>
          <PoolBar up={listed.pools.up} down={listed.pools.down} />
          <span className="flex items-center justify-between text-[10px] tabular-nums">
            <span className="text-data">▲ {fmtMultiplier(payoutMultiple(listed.pools, 'up'), currentLang(), { min: 2, max: 2 })}</span>
            <span className="text-amber-dim">{fmtUsd(listed.pools.up + listed.pools.down, currentLang())}</span>
            <span className="text-ember">▼ {fmtMultiplier(payoutMultiple(listed.pools, 'down'), currentLang(), { min: 2, max: 2 })}</span>
          </span>
          <span className="flex min-h-[14px] items-center justify-between gap-2">
            <ResultStrip results={stripOf(results)} streak={streakOfAnswer(results)} />
            {mineNext ? (
              <span className="text-[9px] font-bold tracking-[0.12em] text-amber">{t('pool.in', { side: t(arcadeSideKey(mineNext.side)) })}</span>
            ) : mineRunning ? (
              <span className="text-[9px] font-bold tracking-[0.12em] text-amber">{t('pool.running')}</span>
            ) : null}
          </span>
        </>
      ) : (
        <ArcadeLine failure={card === 'closed' ? { reason: 'closed' } : list?.failure} className="p-2 text-[11px]" />
      )}
    </button>
  )
}

function SideButton({ side, multiple, onPick, chosen, disabled }: { side: ArcadeSide; multiple: number | null; onPick: (s: ArcadeSide) => void; chosen: boolean; disabled: boolean }) {
  const up = side === 'up'
  const { t } = useTranslation('arcadeScreen')
  return (
    <motion.button
      type="button"
      whileTap={disabled ? undefined : { y: 4 }}
      onPointerDown={() => onPick(side)}
      disabled={disabled && !chosen}
      className={`flex flex-col items-center rounded-lg border-2 px-3 py-3 font-bold shadow-[0_6px_0_var(--color-key-shadow)] ${up ? 'border-data text-data' : 'border-ember text-ember'} ${chosen ? 'bg-amber/15' : 'bg-panel-2'} ${disabled && !chosen ? 'opacity-35' : ''}`}
    >
      <span className="text-xl tracking-[0.25em]">{up ? `▲ ${t('arcade:up')}` : `▼ ${t('arcade:down')}`}</span>
      <span className="mt-1 text-xs font-normal tabular-nums text-amber">{t('arcade:kat', { p1: multiple == null ? '—' : fmtMultiplier(multiple, currentLang(), { min: 2, max: 2 }) })}</span>
    </motion.button>
  )
}

function RoundDesk({ pool, now, list, mine }: { pool: DeskPool; now: number; list: Answer<ArcadePoolList> | undefined; mine: readonly ArcadeEntrySummary[] }) {
  const { t } = useTranslation('arcadeScreen')
  const market = pool
  const quote = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  const card = serverPool(list, pool.id)
  const listed = !!card && card !== 'closed'
  const roundAnswer = useArcadeRound(listed ? pool.id : null)
  const results = useArcadeResults(listed ? pool.id : null)
  const busy = useArcade((s) => s.busy)
  const round = roundAnswer?.data ?? null
  const [chosenStake, setStake] = useState<number | null>(null)
  const stake = round && chosenStake != null && round.stakes.includes(chosenStake) ? chosenStake : (round?.defaultStake ?? 0)
  const [points, setPoints] = useState<number[]>([])
  const lockSeen = useRef<{ lockAt: number; price: number } | null>(null)

  // My entry in the called round, and in the one running now: as the server follows them.
  const nextStatus = useArcadeEntryStatus(round?.myEntryId ?? null)?.data ?? null
  const mineNext = round?.myEntryId ? (nextStatus ?? mine.find((e) => e.id === round.myEntryId) ?? null) : null
  const runningEntry = mine.find((e) => e.poolId === pool.id && e.status === 'LOCKED') ?? null
  const runningStatus = useArcadeEntryStatus(runningEntry?.id ?? null)?.data ?? null
  const mineRunning = runningEntry && !isFinal(runningStatus) ? runningEntry : null

  const lockAt = round ? Date.parse(round.lockAt) : 0
  const running = round ? runningRound(lockAt, round.roundMs, now) : null
  const price = quote?.price

  useEffect(() => setPoints([]), [market.symbol])
  useEffect(() => {
    if (price != null) setPoints((p) => [...p.slice(-179), price])
  }, [Math.floor(now / 500), price == null]) // one point every half second

  // The running round's lock price: the server's, when I am in it; else the price this page saw at that lock.
  if (running && price != null && now >= running.lockAt && now - running.lockAt < 3_000 && lockSeen.current?.lockAt !== running.lockAt) lockSeen.current = { lockAt: running.lockAt, price }
  const serverLock = runningStatus && runningStatus.status !== 'OPEN' ? runningStatus.lockPrice : null
  const runningLock = serverLock ?? (running && lockSeen.current?.lockAt === running.lockAt ? lockSeen.current.price : null)
  const runningSide = runningLock == null || price == null || price === runningLock ? null : price > runningLock ? 'up' : 'down'

  const secondsToLock = Math.ceil((lockAt - now) / 1000)
  useEffect(() => {
    if (mineNext && secondsToLock > 0 && secondsToLock <= 5) play('heartbeat', { gain: 0.55, rate: 1 + (5 - secondsToLock) * 0.05 })
  }, [secondsToLock, mineNext != null])

  const pick = async (side: ArcadeSide) => {
    if (!round || !keysOpen(round, useArcade.getState().busy, clock.now())) return
    const r = await enterArcade({ roundId: round.id, side, stake })
    if (r.kind === 'entered') {
      play('click')
      play('thock', { gain: 0.7 })
      useGame.getState().markStreak(clock.now())
    } else if (r.kind !== 'busy') {
      play('hiss', { gain: 0.4 })
      const line = r.kind === 'refused' ? refusalLine(r.code) : { key: failedKey(r.reason, r.code), vars: r.code ? refusalLine(r.code).vars : undefined }
      pushToast({ tone: 'risk', title: msg(line.key, line.vars) })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (e.key === 'ArrowUp') void pick('up')
      else if (e.key === 'ArrowDown') void pick('down')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const open = keysOpen(round, busy, now)
  const pools = round?.pools ?? { up: 0, down: 0 }

  return (
    <section className={`rounded-lg border-2 bg-panel p-3 ${mineNext && secondsToLock <= 5 ? 'animate-pulse border-amber' : 'border-line'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {market.name.toUpperCase()} · {minutes(t, pool.roundMs)} <Info id="arcade.round" />
          {ARCADE_MARKET_BY_ID[pool.market as ArcadeMarketId]?.thin && <Info id="arcade.thin" />}
          {market.stock && <Info id="arcade.stocks" />}
        </p>
        <span className="flex items-center gap-2 text-[10px] text-amber-faint">
          <span>
            {market.source}
            {status === 'live' ? ` · ${t('terminalScreen:feed.live')}` : status === 'offline' ? ` · ${t('terminalScreen:feed.offline')}` : status === 'lastTrade' ? ` · ${t('terminalScreen:feed.lastTrade')}` : ''}
          </span>
          <Badge>{t('account:game.usd')}</Badge>
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
        <span className="font-forge text-3xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '—'}</span>
        <span className="text-right text-xs tabular-nums">
          <span className="text-amber-dim">{t('desk.nextLocksIn')}</span>
          {round ? <b className={`text-lg ${secondsToLock <= 5 ? 'text-ember' : 'text-amber'}`}>{fmtDuration(lockAt - now)}</b> : <b className="text-lg text-amber-dim">—</b>}
        </span>
      </div>

      <Sparkline points={points} baseline={runningLock} height={64} className="mt-1" />
      {!round ? (
        // No round answered: the desk keeps every row (M0 anatomy, plan §0.3), closed. Times and ×N say «—»; the
        // stakes and the entry gold are CLOSED_DESK (arcadeView.ts: the values the server reads), drawn disabled.
        <>
          <p className="flex items-center text-[11px] tabular-nums">
            <span className="flex items-center gap-1 text-amber-dim">
              {t('desk.runningCloses', { time: '—' })} <Info id="arcade.running" />
            </span>
          </p>
          <ArcadeLine failure={card === 'closed' ? { reason: 'closed' } : !card ? list?.failure : roundAnswer?.failure} className="mt-2" />
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(['up', 'down'] as const).map((side) => (
              <SideButton key={side} side={side} multiple={null} onPick={() => undefined} chosen={false} disabled />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1">
              {CLOSED_DESK.stakes.map((s) => (
                <button key={s} type="button" disabled className="rounded-sm border border-line px-2 py-1 tabular-nums text-amber disabled:opacity-40">
                  {fmtUsdShort(s, currentLang())}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-1.5 text-amber-dim">
              {t('desk.entry', { gold: CLOSED_DESK.entryGold })} <Info id="arcade.round" />
            </span>
          </div>
        </>
      ) : (
        <>
          <p className="flex items-center justify-between text-[11px] tabular-nums">
            <span className="flex items-center gap-1 text-amber-dim">
              {t('desk.runningCloses', { time: fmtDuration(running!.closeAt - now) })}
              {runningLock != null ? t('desk.lock', { price: fmtPrice(runningLock, currentLang()) }) : ''} <Info id="arcade.running" />
            </span>
            <span className={runningSide === 'up' ? 'text-data' : runningSide === 'down' ? 'text-ember' : 'text-amber-dim'}>{runningSide ? t('desk.ahead', { side: t(arcadeSideKey(runningSide)) }) : ''}</span>
          </p>
          {mineRunning && (
            <p className="mt-1 text-center text-xs font-bold tabular-nums">
              <span className="text-amber">
                {t('desk.you', { side: t(arcadeSideKey(mineRunning.side)), stake: fmtUsd(mineRunning.stake, currentLang()) })}
              </span>{' '}
              <span className={runningSide === mineRunning.side ? 'text-data' : runningSide ? 'text-ember' : 'text-amber-dim'}>{runningSide === mineRunning.side ? t('desk.winning') : runningSide ? t('desk.losing') : ''}</span>
            </p>
          )}

          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-data">{t('desk.poolUp', { amount: fmtUsd(pools.up, currentLang()) })}</span>
              <span className="flex items-center gap-1 text-amber-dim">
                {t('arcade:havuz', { p1: fmtUsd(pools.up + pools.down, currentLang()) })} <Info id="arcade.pool" />
              </span>
              <span className="text-ember">{t('desk.poolDown', { amount: fmtUsd(pools.down, currentLang()) })}</span>
            </div>
            <PoolBar up={pools.up} down={pools.down} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(['up', 'down'] as const).map((side) => (
              <SideButton key={side} side={side} multiple={payoutMultiple(mineNext ? pools : withStake(pools, side, stake), side)} onPick={(s) => void pick(s)} chosen={mineNext?.side === side} disabled={!open} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1">
              {round.stakes.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!!mineNext}
                  onPointerDown={() => setStake(s)}
                  className={`rounded-sm border px-2 py-1 tabular-nums ${stake === s ? 'border-amber bg-amber text-ink' : 'border-line text-amber hover:border-amber-dim'} disabled:opacity-40`}
                >
                  {fmtUsdShort(s, currentLang())}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-1.5 text-amber-dim">
              {t('desk.entry', { gold: round.entryGold })} <Info id="arcade.round" />
            </span>
          </div>
          <p className="mt-2 text-center text-xs">
            {mineNext ? (
              <span className="text-data">
                {t('arcade:icindesin', { p1: t(arcadeSideKey(mineNext.side)), p2: fmtUsd(mineNext.stake, currentLang()) })}
              </span>
            ) : !round.live ? (
              <span className="text-ember">{t('arcade:fiyatYok')}</span>
            ) : (
              <span className="text-amber-dim">{`${t('arcade:sec')} ${t('desk.keysHint')}`}</span>
            )}
          </p>
        </>
      )}

      <div className="mt-3 grid grid-cols-[1fr_auto] items-start gap-3 border-t border-line pt-2 text-[11px]">
        <div className="min-w-0">
          <p className="mb-0.5 flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
            {t('desk.liveEntries')} <Info id="arcade.feed" />
          </p>
          {/* The server has no feed of other players' entries: the box says so, nothing is made up (KARAR 21). */}
          <ul className="space-y-0.5 tabular-nums" aria-label={t('desk.liveEntriesAria')}>
            <li className="text-amber-dim">{t('desk.liveEntriesEmpty')}</li>
          </ul>
        </div>
        <div className="text-right">
          <p className="flex items-center justify-end gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
            {t('arcade:sonTurlar')} <Info id="arcade.streak" />
          </p>
          <ResultStrip results={stripOf(results)} streak={streakOfAnswer(results)} />
        </div>
      </div>
    </section>
  )
}

function JackpotBurst({ shot, onDone }: { shot: { key: string; profit: number } | null; onDone: () => void }) {
  const { t } = useTranslation('arcadeScreen')
  useEffect(() => {
    if (!shot) return
    const t = window.setTimeout(onDone, 2_800)
    return () => window.clearTimeout(t)
  }, [shot?.key])
  return (
    <AnimatePresence>
      {shot && (
        <motion.div
          key={shot.key}
          initial={{ opacity: 0, scale: 1.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          className="pointer-events-none fixed inset-0 z-[71] flex flex-col items-center justify-center bg-black/55"
        >
          <p className="glow font-forge text-6xl font-bold tracking-[0.2em] text-amber sm:text-7xl">{t('arcade:jackpot')}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-data">{fmtSignedUsd(shot.profit, currentLang())}</p>
          <p className="text-sm text-amber">{t('arcade:jackpot.alt')}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// Follows one of my open entries until the server settles it.
function Follow({ id, onFinal }: { id: string; onFinal: (id: string, s: ArcadeStatus) => void }) {
  const s = useArcadeEntryStatus(id)?.data
  useEffect(() => {
    if (s && isFinal(s)) onFinal(id, s)
  }, [s?.status])
  return null
}

export function Arcade() {
  const { t } = useTranslation('arcadeScreen')
  const usForced = useGame((s) => s.usMarketForced)
  const now = useClockNow(250)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState('BTC-1m')
  const [jackpot, setJackpot] = useState<{ key: string; profit: number } | null>(null)
  const list = useArcadePools()
  const served = list?.data?.pools ?? NO_POOLS
  useWatchSymbols(served.length > 0 ? served.map((p) => p.symbol) : [DESK_WITHOUT_LIST.symbol])
  const entries = useArcadeEntries()
  const board = useArcadeBoard()
  const mine = entries?.data?.entries ?? []

  const pool: DeskPool = served.find((p) => p.id === selectedId) ?? served[0] ?? DESK_WITHOUT_LIST
  const visible = served.filter((p) => filter === 'all' || p.roundMs === filter)
  const exchangeOpen = usMarketOpen(now) || usForced
  const change = nextUsMarketChange(now)

  // Results of my rounds as the server settles them, each once.
  const seen = useRef(new Set<string>())
  const onFinal = (id: string, s: ArcadeStatus) => {
    if (seen.current.has(id)) return
    seen.current.add(id)
    const fx = settledEffect(s)
    if (!fx) return
    if (fx.effect === 'jackpot') {
      play('clang', { gain: 0.6 })
      play('chime')
      emit('keycap', window.innerWidth / 2, window.innerHeight / 2, 90, 1.5)
      emit('spark', window.innerWidth / 2, window.innerHeight / 2, 60, 1.6)
      setJackpot({ key: id, profit: fx.profit })
    } else if (fx.effect === 'win') {
      play('chime', { gain: 0.8 })
      emit('spark', window.innerWidth / 2, window.innerHeight / 3, 40, 1.2)
    } else if (fx.effect === 'loss') {
      play('hiss', { gain: 0.5 })
    }
    pushToast({ tone: fx.tone, title: fx.title, body: fx.body })
  }

  const winStreak = entries?.data?.winsInARow ?? 0
  const day = board?.data ?? null

  return (
    <div className="min-h-dvh">
      <AppBar />
      <JackpotBurst shot={jackpot} onDone={() => setJackpot(null)} />
      {mine.filter((e) => e.status === 'OPEN' || e.status === 'LOCKED').map((e) => (
        <Follow key={e.id} id={e.id} onFinal={onFinal} />
      ))}
      <main className="mx-auto max-w-[1240px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {list?.data ? t('header.kicker', { n: served.length }) : t('header.kickerNoCount')} <Info id="arcade.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          </div>
          {served.some((p) => p.stock) && (
            <span className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] tabular-nums ${exchangeOpen ? 'border-data text-data' : 'border-line text-amber-dim'}`}>
              {exchangeOpen ? (usForced && !usMarketOpen(now) ? t('header.usOpenPresenter') : t('header.usOpen', { time: fmtDuration(change.at - now) })) : t('header.usClosed', { time: fmtDuration(change.at - now) })}
              <Info id="arcade.stocks" />
            </span>
          )}
        </header>

        {[list, entries, board].some((a) => isAccountFailure(a?.failure)) && <AccountGate line={t('account:server.accountRequired')} className="mb-3" />}

        {!list?.data && !isAccountFailure(list?.failure) && <ArcadeLine failure={list?.failure} className="mb-3 text-xs" />}

        <div className="mb-3 flex flex-wrap items-center gap-1">
          {served.length > 0 && (['all', 60_000, 300_000, 900_000] as const).map((f) => (
            <button
              key={String(f)}
              type="button"
              onPointerDown={() => setFilter(f)}
              className={`rounded-sm border px-2.5 py-1 text-[11px] tracking-[0.15em] ${filter === f ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {f === 'all' ? t('filter.all') : minutes(t, f)}
            </button>
          ))}
          <Link to="/events" className="ml-auto rounded-sm border border-data-dim px-2.5 py-1 text-[11px] tracking-[0.15em] text-data hover:border-data">
            {t('filter.events')}
          </Link>
        </div>

        <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${served.length > 0 ? 'lg:grid-cols-[1fr_430px]' : ''}`}>
          <div className="order-2 grid grid-cols-[minmax(0,1fr)] content-start gap-2 sm:grid-cols-2 xl:grid-cols-3 lg:order-1">
            {visible.map((p) => (
              <PoolCard key={p.id} pool={p} now={now} selected={p.id === pool.id} list={list} mine={mine} onSelect={() => setSelectedId(p.id)} />
            ))}
          </div>

          <aside className={`order-1 space-y-3 lg:sticky lg:top-16 lg:order-2 lg:self-start ${served.length > 0 ? '' : 'mx-auto w-full max-w-[430px]'}`}>
            <RoundDesk pool={pool} now={now} list={list} mine={mine} />

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  {t('arcade:turlar')} <Info id="arcade.history" />
                </p>
                {winStreak >= 2 && (
                  <span className="flex items-center gap-1 font-bold text-amber">
                    <Flame /> {t('history.winStreak', { n: winStreak })}
                  </span>
                )}
              </div>
              {!entries?.data ? (
                <ArcadeLine failure={entries?.failure} className="mt-1" />
              ) : mine.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('history.empty')}</p>
              ) : (
                <ul className="mt-1 space-y-1 tabular-nums">
                  {mine.map((e) => {
                    const cell = historyCell(e)
                    const n = poolMinutes(e.poolId)
                    return (
                      <li key={e.id} className="flex items-center justify-between gap-2">
                        <button type="button" onPointerDown={() => setSelectedId(e.poolId)} className="min-w-0 truncate text-left text-amber hover:underline">
                          {marketName(e.market)} {n != null ? t('arcade:filtre.dk', { p1: n }) : ''} · <span className={e.side === 'up' ? 'text-data' : 'text-ember'}>{t(arcadeSideKey(e.side))}</span> {fmtUsd(e.stake, currentLang())}
                        </button>
                        <span className={cell.kind === 'settled' ? (cell.outcome === 'win' ? 'text-data' : cell.outcome === 'loss' ? 'text-ember' : 'text-amber-dim') : 'text-amber-dim'}>
                          {cell.kind === 'settled' ? (cell.jackpot && cell.outcome === 'win' ? t('history.jackpot', { profit: fmtSignedUsd(cell.profit, currentLang()) }) : fmtSignedUsd(cell.profit, currentLang())) : cell.kind === 'running' ? t('arcade:kosuyor') : t('arcade:bekliyor')}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('arcade:tahta')} <Info id="arcade.board" />
              </p>
              {!day ? (
                <ArcadeLine failure={board?.failure} className="mt-1" />
              ) : (
                <>
                  <ol className="mt-1 space-y-0.5 tabular-nums">
                    {day.rows.map((r) => (
                      <li key={r.userId} className={`flex items-center justify-between gap-2 ${r.you ? 'font-bold text-amber' : ''}`}>
                        <span className="min-w-0 truncate">
                          <span className="text-amber-dim">{r.rank === 1 ? '♛' : `#${r.rank}`}</span> {r.handle}
                        </span>
                        <span className={printedTone(fmtSignedUsd(r.profit, currentLang()))}>{fmtSignedUsd(r.profit, currentLang())}</span>
                      </li>
                    ))}
                  </ol>
                  {day.me && day.me.rank > day.rows.length && (
                    <p className="mt-1 flex justify-between border-t border-line pt-1 font-bold tabular-nums text-amber">
                      <span>
                        #{fmtInt(day.me.rank, currentLang())} {day.me.handle}
                      </span>
                      <span>{fmtSignedUsd(day.me.profit, currentLang())}</span>
                    </p>
                  )}
                  {day.rows.length === 0 ? <p className="mt-1 text-amber-dim">{t('board.empty')}</p> : <p className="mt-1 text-[10px] text-amber-faint">{t('board.footer', { n: fmtInt(day.players, currentLang()) })}</p>}
                </>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}
