import { Link } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '../i18n'
import { arcadeSideKey } from './serverLabels'
import { msg } from '../i18n/msg'
import { Sparkline } from '../components/fx/Sparkline'
import { pushToast } from '../components/fx/toastStore'
import { Info, useLongPressInfo } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { ARCADE_MARKETS, ARCADE_MARKET_BY_ID, ARCADE_POOLS, poolIdOf, poolScale, type ArcadePool } from '@ch/sk-core/config/arcade-markets'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { fmtDuration, fmtInt, fmtMultiplier, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { createRng } from '@ch/sk-core/core/rng'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emit } from '../fx/particles'
import { arcadeBoard, crowdPools, nextRound, payoutMultiple, runningRound, streakOf, withStake, type ArcadeSide, type RoundResult } from '@ch/sk-core/rules/arcade'
import { fetchRoundResults } from '../sim/candles'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { makeHandle } from '@ch/sk-core/rules/handles'
import { nextUsMarketChange, usMarketOpen } from '@ch/sk-core/rules/usMarket'
import { useFeedStatus, useQuote, useWatchSymbols } from '../store/prices'
import { useGame, utcDayKey, type ArcadeEntry } from '../store/store'
import { rankReward } from '../store/boardRewards'
import { boardRewardLines } from './boardRewardText'
import { currentLang } from '../i18n/lang'

type Filter = 'all' | 60_000 | 300_000 | 900_000

const WATCH = ARCADE_MARKETS.map((m) => m.symbol)
const minutes = (t: TFunction, ms: number) => t('arcade:filtre.dk', { p1: Math.round(ms / 60_000) })

// A stock round needs the US exchange open from its lock to its close.
function roundAllowed(pool: ArcadePool, lockAt: number, closeAt: number, forced: boolean): boolean {
  if (!ARCADE_MARKET_BY_ID[pool.market].stock || forced) return true
  return usMarketOpen(lockAt) && usMarketOpen(closeAt - 1)
}

// Closed rounds: from the game server's price record. A market without one shows no history.
function useResults(seed: string, now: number): Record<string, RoundResult[]> {
  const [results, setResults] = useState<Record<string, RoundResult[]>>({})
  const fetchedFor = useRef(new Map<string, number>())
  const controller = useRef<AbortController | null>(null)
  const minute = Math.floor(now / 60_000)

  useEffect(() => {
    controller.current = new AbortController()
    return () => controller.current?.abort()
  }, [])

  useEffect(() => {
    const t = clock.now()
    for (const pool of ARCADE_POOLS) {
      const lastClose = Math.floor(t / pool.roundMs) * pool.roundMs
      if (fetchedFor.current.get(pool.id) === lastClose) continue
      fetchedFor.current.set(pool.id, lastClose)
      const market = ARCADE_MARKET_BY_ID[pool.market]
      if (market.symbol.startsWith('SIM:')) {
        setResults((r) => ({ ...r, [pool.id]: [] }))
        continue
      }
      const interval = pool.roundMs === 60_000 ? '1m' : pool.roundMs === 300_000 ? '5m' : '15m'
      void fetchRoundResults(market.symbol, interval, 6, t, controller.current?.signal).then((rows) => {
        setResults((r) => ({ ...r, [pool.id]: rows ? rows.map((x) => x.result) : [] }))
      })
    }
  }, [seed, minute])

  return results
}

function ResultStrip({ results }: { results: readonly RoundResult[] }) {
  const { t } = useTranslation('arcadeScreen')
  const streak = streakOf(results)
  return (
    <span className="flex items-center gap-1.5">
      <span className="flex gap-0.5">
        {results.map((r, i) => (
          <span key={i} className={`text-[10px] leading-none ${r === 'up' ? 'text-data' : r === 'down' ? 'text-ember' : 'text-amber-dim'}`}>
            {r === 'up' ? '▲' : r === 'down' ? '▼' : '■'}
          </span>
        ))}
      </span>
      {streak && streak.count >= 2 && <span className={`text-[9px] font-bold tracking-[0.15em] ${streak.side === 'up' ? 'text-data' : 'text-ember'}`}>{t('arcade:serix', { p1: t(arcadeSideKey(streak.side as ArcadeSide)), p2: streak.count })}</span>}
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

function PoolCard({ pool, now, selected, results, onSelect }: { pool: ArcadePool; now: number; selected: boolean; results: readonly RoundResult[]; onSelect: () => void }) {
  const seed = useGame((s) => s.worldSeed)
  const usForced = useGame((s) => s.usMarketForced)
  const entries = useGame((s) => s.arcade)
  const { t } = useTranslation('arcadeScreen')
  const market = ARCADE_MARKET_BY_ID[pool.market]
  const quote = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  const next = nextRound(pool.market, pool.roundMs, now)
  const running = runningRound(pool.market, pool.roundMs, now)
  const allowed = roundAllowed(pool, next.lockAt, next.closeAt, usForced)
  const mineNext = entries.find((e) => e.roundId === next.id)
  const mineRunning = entries.find((e) => e.roundId === running.id)
  const crowd = crowdPools(seed, next, now, poolScale(pool.market, pool.roundMs))
  const pools = mineNext ? withStake(crowd, mineNext.side, mineNext.stake) : crowd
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
      className={`flex flex-col gap-1.5 rounded-md border p-2.5 text-left transition-colors ${selected ? 'border-amber bg-amber/10' : 'border-line bg-panel hover:border-amber-dim'} ${allowed ? '' : 'opacity-55'}`}
    >
      <span className="flex items-center justify-between gap-2 text-[10px] tracking-[0.18em]">
        <span className="font-bold text-amber">
          {market.name.toUpperCase()} · {minutes(t, pool.roundMs)}
        </span>
        <span className={status === 'live' ? 'text-data' : status === 'offline' ? 'text-ember' : 'text-amber-dim'}>{status === 'live' ? t('terminalScreen:feed.live') : status === 'offline' ? t('terminalScreen:feed.offline') : '…'}</span>
      </span>
      <span className="flex items-baseline justify-between gap-2 tabular-nums">
        <span className="text-sm font-bold text-amber">{quote ? `$${fmtPrice(quote.price, currentLang())}` : '—'}</span>
        <span className="text-[10px] text-amber-dim">{allowed ? t('arcade:kilit', { p1: fmtDuration(next.lockAt - now) }) : t('pool.exchangeClosed')}</span>
      </span>
      <PoolBar up={pools.up} down={pools.down} />
      <span className="flex items-center justify-between text-[10px] tabular-nums">
        <span className="text-data">▲ {fmtMultiplier(payoutMultiple(pools, 'up'), currentLang(), { min: 2, max: 2 })}</span>
        <span className="text-amber-dim">{fmtUsd(pools.up + pools.down, currentLang())}</span>
        <span className="text-ember">▼ {fmtMultiplier(payoutMultiple(pools, 'down'), currentLang(), { min: 2, max: 2 })}</span>
      </span>
      <span className="flex min-h-[14px] items-center justify-between gap-2">
        <ResultStrip results={results} />
        {mineNext ? (
          <span className="text-[9px] font-bold tracking-[0.12em] text-amber">{t('pool.in', { side: t(arcadeSideKey(mineNext.side)) })}</span>
        ) : mineRunning && !mineRunning.settlement ? (
          <span className="text-[9px] font-bold tracking-[0.12em] text-amber">{t('pool.running')}</span>
        ) : null}
      </span>
    </button>
  )
}

function feedLines(seed: string, poolId: string, now: number) {
  // KARAR 21: other players' entries come from the game server; this screen makes none up.
  if (!SIM_CROWD) return []
  const slot = Math.floor(now / 1_400)
  return Array.from({ length: 5 }, (_, i) => {
    const rng = createRng(`${seed}:feed:${poolId}:${slot - i}`)
    return { key: slot - i, handle: makeHandle(rng), side: (rng.next() < 0.5 ? 'up' : 'down') as ArcadeSide, stake: [5, 10, 25, 50, 100, 250, 500][rng.int(0, 6)]! }
  })
}

function SideButton({ side, multiple, onPick, chosen, disabled }: { side: ArcadeSide; multiple: number; onPick: (s: ArcadeSide) => void; chosen: boolean; disabled: boolean }) {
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
      <span className="mt-1 text-xs font-normal tabular-nums text-amber">{t('arcade:kat', { p1: fmtMultiplier(multiple, currentLang(), { min: 2, max: 2 }) })}</span>
    </motion.button>
  )
}

function RoundDesk({ pool, now, results }: { pool: ArcadePool; now: number; results: readonly RoundResult[] }) {
  const { t } = useTranslation('arcadeScreen')
  const seed = useGame((s) => s.worldSeed)
  const usForced = useGame((s) => s.usMarketForced)
  const entries = useGame((s) => s.arcade)
  const wallet = useGame((s) => s.wallet)
  const market = ARCADE_MARKET_BY_ID[pool.market]
  const quote = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  const [stake, setStake] = useState<number>(DEMO.arcade.defaultStake)
  const [points, setPoints] = useState<number[]>([])
  const lockSeen = useRef<{ id: string; price: number } | null>(null)

  const next = nextRound(pool.market, pool.roundMs, now)
  const running = runningRound(pool.market, pool.roundMs, now)
  const allowed = roundAllowed(pool, next.lockAt, next.closeAt, usForced)
  const mineNext = entries.find((e) => e.roundId === next.id)
  const mineRunning = entries.find((e) => e.roundId === running.id)
  const crowd = crowdPools(seed, next, now, poolScale(pool.market, pool.roundMs))
  const pools = mineNext ? withStake(crowd, mineNext.side, mineNext.stake) : crowd
  const price = quote?.price

  useEffect(() => setPoints([]), [market.symbol])
  useEffect(() => {
    if (price != null) setPoints((p) => [...p.slice(-179), price])
  }, [Math.floor(now / 500), price == null]) // one point every half second

  // The price at the running round's lock, when this page saw it happen.
  if (price != null && now >= running.lockAt && now - running.lockAt < 3_000 && lockSeen.current?.id !== running.id) lockSeen.current = { id: running.id, price }
  const runningLock = mineRunning?.lockPrice ?? (lockSeen.current?.id === running.id ? lockSeen.current.price : null)
  const runningSide = runningLock == null || price == null || price === runningLock ? null : price > runningLock ? 'up' : 'down'

  const secondsToLock = Math.ceil((next.lockAt - now) / 1000)
  useEffect(() => {
    if (mineNext && secondsToLock > 0 && secondsToLock <= 5) play('heartbeat', { gain: 0.55, rate: 1 + (5 - secondsToLock) * 0.05 })
  }, [secondsToLock, mineNext != null])

  const pick = (side: ArcadeSide) => {
    if (!allowed || mineNext || clock.now() >= next.lockAt) return
    const result = useGame.getState().enterArcade({ roundId: next.id, market: pool.market, side, stake, lockAt: next.lockAt, closeAt: next.closeAt, lockPrice: null, closePrice: null, finalPools: null, settlement: null })
    if (result === 'ok') {
      play('click')
      play('thock', { gain: 0.7 })
      useGame.getState().markStreak(clock.now())
    } else {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: msg(result === 'no-gold' ? 'arcadeScreen:toast.noGold' : result === 'no-funds' ? 'events:hata.bakiye' : 'arcadeScreen:toast.alreadyIn') })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (e.key === 'ArrowUp') pick('up')
      else if (e.key === 'ArrowDown') pick('down')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const feed = feedLines(seed, pool.id, now)
  const change = nextUsMarketChange(now)

  return (
    <section className={`rounded-lg border-2 bg-panel p-3 ${mineNext && secondsToLock <= 5 ? 'animate-pulse border-amber' : 'border-line'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {market.name.toUpperCase()} · {minutes(t, pool.roundMs)} <Info id="arcade.round" />
          {market.thin && <Info id="arcade.thin" />}
          {market.stock && <Info id="arcade.stocks" />}
        </p>
        <span className="text-[10px] text-amber-faint">
          {market.source}
          {status === 'live' ? ` · ${t('terminalScreen:feed.live')}` : status === 'offline' ? ` · ${t('terminalScreen:feed.offline')}` : ''}
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
        <span className="font-forge text-3xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '—'}</span>
        <span className="text-right text-xs tabular-nums">
          {allowed ? (
            <>
              <span className="text-amber-dim">{t('desk.nextLocksIn')}</span>
              <b className={`text-lg ${secondsToLock <= 5 ? 'text-ember' : 'text-amber'}`}>{fmtDuration(next.lockAt - now)}</b>
            </>
          ) : (
            <span className="text-amber-dim">{t('desk.usClosed', { time: fmtDuration(change.at - now) })}</span>
          )}
        </span>
      </div>

      <Sparkline points={points} baseline={runningLock} height={64} className="mt-1" />
      <p className="flex items-center justify-between text-[11px] tabular-nums">
        <span className="flex items-center gap-1 text-amber-dim">
          {t('desk.runningCloses', { time: fmtDuration(running.closeAt - now) })}
          {runningLock != null ? t('desk.lock', { price: fmtPrice(runningLock, currentLang()) }) : ''} <Info id="arcade.running" />
        </span>
        <span className={runningSide === 'up' ? 'text-data' : runningSide === 'down' ? 'text-ember' : 'text-amber-dim'}>{runningSide ? t('desk.ahead', { side: t(arcadeSideKey(runningSide)) }) : ''}</span>
      </p>
      {mineRunning && !mineRunning.settlement && (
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
        <SideButton side="up" multiple={payoutMultiple(mineNext ? pools : withStake(crowd, 'up', stake), 'up')} onPick={pick} chosen={mineNext?.side === 'up'} disabled={!!mineNext || !allowed || !wallet} />
        <SideButton side="down" multiple={payoutMultiple(mineNext ? pools : withStake(crowd, 'down', stake), 'down')} onPick={pick} chosen={mineNext?.side === 'down'} disabled={!!mineNext || !allowed || !wallet} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          {DEMO.arcade.stakes.map((s) => (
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
          {t('desk.entry', { gold: DEMO.arcade.entryGold })} <Info id="arcade.round" />
        </span>
      </div>
      <p className="mt-2 text-center text-xs">
        {mineNext ? (
          <span className="text-data">
            {t('arcade:icindesin', { p1: t(arcadeSideKey(mineNext.side)), p2: fmtUsd(mineNext.stake, currentLang()) })}
          </span>
        ) : !wallet ? (
          <span className="text-amber-dim">{t('desk.connect')}</span>
        ) : (
          <span className="text-amber-dim">{`${t('arcade:sec')} ${t('desk.keysHint')}`}</span>
        )}
      </p>

      <div className="mt-3 grid grid-cols-[1fr_auto] items-start gap-3 border-t border-line pt-2 text-[11px]">
        <div className="min-w-0">
          <p className="mb-0.5 flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
            {t('desk.liveEntries')} <Info id="arcade.feed" />
          </p>
          <ul className="space-y-0.5 tabular-nums" aria-label={t('desk.liveEntriesAria')}>
            {feed.length === 0 && <li className="text-amber-dim">{t('desk.liveEntriesEmpty')}</li>}
            <AnimatePresence initial={false}>
              {feed.map((f) => (
                <motion.li key={f.key} initial={{ x: -8 }} animate={{ x: 0 }} className="truncate">
                  <span className="text-amber-dim">{f.handle}</span> <span className={f.side === 'up' ? 'text-data' : 'text-ember'}>{t(arcadeSideKey(f.side))}</span> ${f.stake}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
        <div className="text-right">
          <p className="flex items-center justify-end gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
            {t('arcade:sonTurlar')} <Info id="arcade.streak" />
          </p>
          <ResultStrip results={results} />
        </div>
      </div>
    </section>
  )
}

function JackpotBurst({ entry, onDone }: { entry: ArcadeEntry | null; onDone: () => void }) {
  const { t } = useTranslation('arcadeScreen')
  useEffect(() => {
    if (!entry) return
    const t = window.setTimeout(onDone, 2_800)
    return () => window.clearTimeout(t)
  }, [entry?.roundId])
  return (
    <AnimatePresence>
      {entry?.settlement && (
        <motion.div
          key={entry.roundId}
          initial={{ opacity: 0, scale: 1.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          className="pointer-events-none fixed inset-0 z-[71] flex flex-col items-center justify-center bg-black/55"
        >
          <p className="glow font-forge text-6xl font-bold tracking-[0.2em] text-amber sm:text-7xl">{t('arcade:jackpot')}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-data">{fmtSignedUsd(entry.settlement.profit, currentLang())}</p>
          <p className="text-sm text-amber">{t('arcade:jackpot.alt')}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Arcade() {
  const { t } = useTranslation('arcadeScreen')
  const seed = useGame((s) => s.worldSeed)
  const entries = useGame((s) => s.arcade)
  const wallet = useGame((s) => s.wallet)
  const windowStart = useGame((s) => s.competition.windowStart)
  const usForced = useGame((s) => s.usMarketForced)
  const now = useClockNow(250)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState('BTC-1m')
  const [jackpot, setJackpot] = useState<ArcadeEntry | null>(null)
  useWatchSymbols(WATCH)
  const results = useResults(seed, now)

  const pool = ARCADE_POOLS.find((p) => p.id === selectedId) ?? ARCADE_POOLS[0]!
  const visible = ARCADE_POOLS.filter((p) => filter === 'all' || p.roundMs === filter)
  const exchangeOpen = usMarketOpen(now) || usForced
  const change = nextUsMarketChange(now)

  // Results of rounds that close while you watch.
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    const settled = entries.filter((e) => e.settlement)
    if (seen.current == null) {
      seen.current = new Set(settled.map((e) => e.roundId))
      return
    }
    for (const e of settled) {
      if (seen.current.has(e.roundId) || !e.settlement) continue
      seen.current.add(e.roundId)
      const s = e.settlement
      const label = { market: ARCADE_MARKET_BY_ID[e.market].name, n: Math.round((e.closeAt - e.lockAt) / 60_000) }
      if (s.outcome === 'win' && s.jackpot) {
        play('clang', { gain: 0.6 })
        play('chime')
        emit('keycap', window.innerWidth / 2, window.innerHeight / 2, 90, 1.5)
        emit('spark', window.innerWidth / 2, window.innerHeight / 2, 60, 1.6)
        setJackpot(e)
      } else if (s.outcome === 'win') {
        play('chime', { gain: 0.8 })
        emit('spark', window.innerWidth / 2, window.innerHeight / 3, 40, 1.2)
      } else if (s.outcome === 'loss') {
        play('hiss', { gain: 0.5 })
      }
      pushToast({ tone: s.outcome === 'loss' ? 'risk' : 'good', title: s.outcome === 'refund' ? msg('arcadeScreen:toast.refund', label) : s.outcome === 'win' ? msg('arcadeScreen:toast.won', { ...label, amount: fmtSignedUsd(s.profit, currentLang()) }) : msg('arcadeScreen:toast.lost', { ...label, amount: fmtUsd(e.stake, currentLang()) }), body: s.winningSide ? msg(s.winningSide === 'up' ? 'arcadeScreen:toast.wentUp' : 'arcadeScreen:toast.wentDown') : undefined })
    }
  }, [entries])

  const mine = entries.slice(0, 12)
  let winStreak = 0
  for (const e of entries) {
    if (!e.settlement) continue
    if (e.settlement.outcome !== 'win') break
    winStreak++
  }

  const dayProfit = entries.filter((e) => e.settlement && e.closeAt > windowStart).reduce((n, e) => n + (e.settlement?.profit ?? 0), 0)
  const dayRounds = entries.filter((e) => e.settlement && e.closeAt > windowStart).length
  const boardTick = Math.floor(now / 5_000)
  const board = useMemo(
    () => arcadeBoard({ seed, dayKey: utcDayKey(windowStart), dayStart: windowStart, now: clock.now(), you: wallet && dayRounds > 0 ? { handle: wallet.handle, profit: dayProfit, rounds: dayRounds } : null, top: 8 }),
    [seed, windowStart, boardTick, dayRounds, dayProfit, wallet],
  )

  return (
    <div className="min-h-dvh">
      <AppBar />
      <JackpotBurst entry={jackpot} onDone={() => setJackpot(null)} />
      <main className="mx-auto max-w-[1240px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('header.kicker')} <Info id="arcade.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          </div>
          <span className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] tabular-nums ${exchangeOpen ? 'border-data text-data' : 'border-line text-amber-dim'}`}>
            {exchangeOpen ? (usForced && !usMarketOpen(now) ? t('header.usOpenPresenter') : t('header.usOpen', { time: fmtDuration(change.at - now) })) : t('header.usClosed', { time: fmtDuration(change.at - now) })}
            <Info id="arcade.stocks" />
          </span>
        </header>

        <div className="mb-3 flex flex-wrap items-center gap-1">
          {(['all', 60_000, 300_000, 900_000] as const).map((f) => (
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

        <div className="grid gap-4 lg:grid-cols-[1fr_430px]">
          <div className="order-2 grid content-start gap-2 sm:grid-cols-2 xl:grid-cols-3 lg:order-1">
            {visible.map((p) => (
              <PoolCard key={p.id} pool={p} now={now} selected={p.id === pool.id} results={results[p.id] ?? []} onSelect={() => setSelectedId(p.id)} />
            ))}
          </div>

          <aside className="order-1 space-y-3 lg:sticky lg:top-16 lg:order-2 lg:self-start">
            <RoundDesk pool={pool} now={now} results={results[pool.id] ?? []} />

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
              {mine.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('history.empty')}</p>
              ) : (
                <ul className="mt-1 space-y-1 tabular-nums">
                  {mine.map((e) => {
                    const s = e.settlement
                    return (
                      <li key={e.roundId} className="flex items-center justify-between gap-2">
                        <button type="button" onPointerDown={() => setSelectedId(poolIdOf(e.market, e.closeAt - e.lockAt))} className="min-w-0 truncate text-left text-amber hover:underline">
                          {ARCADE_MARKET_BY_ID[e.market].name} {minutes(t, e.closeAt - e.lockAt)} · <span className={e.side === 'up' ? 'text-data' : 'text-ember'}>{t(arcadeSideKey(e.side))}</span> {fmtUsd(e.stake, currentLang())}
                        </button>
                        <span className={s ? (s.outcome === 'win' ? 'text-data' : s.outcome === 'loss' ? 'text-ember' : 'text-amber-dim') : 'text-amber-dim'}>
                          {s ? (s.jackpot && s.outcome === 'win' ? t('history.jackpot', { profit: fmtSignedUsd(s.profit, currentLang()) }) : fmtSignedUsd(s.profit, currentLang())) : e.lockPrice != null ? t('arcade:kosuyor') : t('arcade:bekliyor')}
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
              <ol className="mt-1 space-y-0.5 tabular-nums">
                {board.rows.map((r) => (
                  <li key={r.handle} className={`flex items-center justify-between gap-2 ${r.you ? 'font-bold text-amber' : ''}`}>
                    <span className="min-w-0 truncate">
                      <span className="text-amber-dim">{r.rank === 1 ? '♛' : `#${r.rank}`}</span> {r.handle}
                    </span>
                    <span className="flex gap-3">
                      <span className={r.profit >= 0 ? 'text-data' : 'text-ember'}>{fmtSignedUsd(r.profit, currentLang())}</span>
                      <span className="flex shrink-0 flex-col whitespace-nowrap text-right leading-tight text-amber-dim">
                        {boardRewardLines(rankReward('arcade', r.rank)).map((line) => (
                          <span key={line}>{line}</span>
                        ))}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              {board.you && board.you.rank > board.rows.length && (
                <p className="mt-1 flex justify-between border-t border-line pt-1 font-bold tabular-nums text-amber">
                  <span>
                    #{fmtInt(board.you.rank, currentLang())} {board.you.handle}
                  </span>
                  <span>{fmtSignedUsd(board.you.profit, currentLang())}</span>
                </p>
              )}
              {board.total == null ? <p className="mt-1 text-amber-dim">{t('board.empty')}</p> : <p className="mt-1 text-[10px] text-amber-faint">{t('board.footer', { n: fmtInt(board.total, currentLang()) })}</p>}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}
