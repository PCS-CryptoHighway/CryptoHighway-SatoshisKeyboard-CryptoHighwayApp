import { useNavigate } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { CountUp } from '../../components/fx/CountUp'
import { Sparkline } from '../../components/fx/Sparkline'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import type { KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { Flame } from '../../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtClock, fmtInt, fmtMultiplier, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import { flameAnchor } from './flameAnchor'
import { crowdPools, makeRound, payoutMultiple, withStake, type ArcadeSide, type Round } from '@ch/sk-core/rules/arcade'
import { useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { completeOnboardingOnServer } from './complete'
import { currentLang } from '../../i18n/lang'
import { stagePoolRows, stageRoundRows } from './arcadeStageInfo'
import { arcadeSideKey } from '../serverLabels'

type KbRef = RefObject<KeyboardApi | null>
const SYMBOL = MARKET_BY_ID.BTC.symbol

function newRound(): Round {
  return makeRound('BTC', clock.now() + DEMO.arcade.callLeadMs, DEMO.arcade.roundMs)
}

function useEntry(round: Round | null) {
  return useGame((s) => (round ? s.arcade.find((e) => e.roundId === round.id) : undefined))
}

// This beat's entry, read when its ⓘ sheet asks (every 250 ms while open).
const stageEntry = () => {
  const round = useOnboarding.getState().arcadeRound
  return round ? useGame.getState().arcade.find((e) => e.roundId === round.id) : undefined
}
const roundSheet = () => stageRoundRows(stageEntry(), clock.now())
const poolSheet = () => stagePoolRows(stageEntry())

// The round's lines that the Server `arcade` group owns are drawn from it (Blok 116, tests/w-events-strike.test.ts S1),
// the way iOS draws them (SKTurMasasi): one role, one place. The Server text carries no markup, so the countdown's value
// is set in bold here, where {{p1}} stands.
const VALUE = '\u0000'

function BoldValue({ line, value }: { line: string; value: string }) {
  const [before = '', after = ''] = line.split(VALUE)
  return (
    <>
      {before}
      <b className="text-amber">{value}</b>
      {after}
    </>
  )
}

function PoolBar({ up, down }: { up: number; down: number }) {
  const total = up + down
  const share = total > 0 ? up / total : 0.5
  const { t } = useTranslation()
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-[11px] tabular-nums">
        <span className="text-data">{t('arcadeScreen:desk.poolUp', { amount: fmtUsd(up, currentLang()) })}</span>
        <span className="flex items-center gap-1 text-amber-dim">
          {t('arcade:havuz', { p1: fmtUsd(total, currentLang()) })} <Info id="arcade.pool" live={poolSheet} />
        </span>
        <span className="text-ember">{t('arcadeScreen:desk.poolDown', { amount: fmtUsd(down, currentLang()) })}</span>
      </div>
      <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-ember">
        <div className="absolute inset-y-0 left-0 w-full origin-left bg-data transition-transform duration-150" style={{ transform: `scaleX(${share})` }} />
      </div>
    </div>
  )
}

function SideButton({ side, multiple, onPick, chosen, disabled }: { side: ArcadeSide; multiple: number; onPick: (s: ArcadeSide) => void; chosen: boolean; disabled: boolean }) {
  const up = side === 'up'
  const { t } = useTranslation()
  return (
    <motion.button
      type="button"
      whileTap={disabled ? undefined : { y: 4 }}
      onPointerDown={() => onPick(side)}
      disabled={disabled && !chosen}
      className={`flex flex-col items-center rounded-lg border-2 px-3 py-3 font-bold shadow-[0_6px_0_var(--color-key-shadow)] transition-opacity ${
        up ? 'border-data text-data' : 'border-ember text-ember'
      } ${chosen ? 'bg-amber/15' : 'bg-panel-2'} ${disabled && !chosen ? 'opacity-35' : ''}`}
    >
      {/* One line on both sides, as on the Arcade screen: at 393 the stage's padding left "▲ YUKARI" on two lines (Blok 116). */}
      <span className="whitespace-nowrap text-xl tracking-[0.2em] sm:tracking-[0.25em]">{up ? `▲ ${t('arcade:up')}` : `▼ ${t('arcade:down')}`}</span>
      <span className="mt-1 text-xs font-normal tabular-nums text-amber">{t('arcade:kat', { p1: fmtMultiplier(multiple, currentLang(), { min: 2, max: 2 }) })}</span>
    </motion.button>
  )
}

function ArcadeCall({ kbRef }: { kbRef: KbRef }) {
  const round = useOnboarding((s) => s.arcadeRound)
  const entry = useEntry(round)
  const seed = useGame((s) => s.worldSeed)
  const now = useClockNow(100)
  const [stake, setStake] = useState<number>(DEMO.arcade.defaultStake)
  const locked = round != null && now >= round.lockAt
  const { t } = useTranslation()

  useEffect(() => {
    if (!round) useOnboarding.getState().patch({ arcadeRound: newRound() })
  }, [round])

  useEffect(() => {
    if (!locked) return
    if (entry) {
      useGame.getState().markStreak(clock.now())
      play('heartbeat', { gain: 0.8 })
      play('clang', { gain: 0.3, rate: 1.6 })
      useOnboarding.getState().patch({ beat: 'arcade-locked' })
    } else {
      pushToast({ tone: 'info', title: t('strike:arcade.toast.lockedWithout'), body: t('strike:arcade.toast.nextRound') })
      useOnboarding.getState().patch({ arcadeRound: newRound() })
    }
  }, [locked])

  const pick = (side: ArcadeSide) => {
    if (!round || entry || clock.now() >= round.lockAt) return
    const result = useGame.getState().enterArcade({
      roundId: round.id,
      market: 'BTC',
      side,
      stake,
      lockAt: round.lockAt,
      closeAt: round.closeAt,
      lockPrice: null,
      closePrice: null,
      finalPools: null,
      settlement: null,
    })
    if (result === 'ok') {
      play('click')
      play('thock', { gain: 0.7 })
      kbRef.current?.flash(side === 'up' ? 'ArrowRight' : 'ArrowLeft')
    } else {
      pushToast({ tone: 'risk', title: result === 'no-gold' ? t('arcadeScreen:toast.noGold') : result === 'no-funds' ? t('events:hata.bakiye') : t('arcadeScreen:toast.alreadyIn') })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') pick('up')
      else if (e.key === 'ArrowDown') pick('down')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!round) return null
  const crowd = crowdPools(seed, round, now)
  const pools = entry ? withStake(crowd, entry.side, entry.stake) : crowd

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[640px] rounded-lg border border-line bg-panel/95 p-4 shadow-2xl sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[10px] tracking-[0.25em] text-amber-dim">
          {t('strike:arcade.call.title', { market: 'BTC' })} <Info id="arcade.round" live={roundSheet} />
        </span>
        <span className="text-sm tabular-nums">
          <BoldValue line={t('arcade:kilit', { p1: VALUE })} value={fmtClock(round.lockAt - now)} />
        </span>
      </div>
      <PoolBar up={pools.up} down={pools.down} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <SideButton side="up" multiple={payoutMultiple(entry ? pools : withStake(crowd, 'up', stake), 'up')} onPick={pick} chosen={entry?.side === 'up'} disabled={!!entry} />
        <SideButton side="down" multiple={payoutMultiple(entry ? pools : withStake(crowd, 'down', stake), 'down')} onPick={pick} chosen={entry?.side === 'down'} disabled={!!entry} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          {DEMO.arcade.stakes.map((s) => (
            <button
              key={s}
              type="button"
              disabled={!!entry}
              onPointerDown={() => setStake(s)}
              className={`rounded-sm border px-2 py-1 tabular-nums ${stake === s ? 'border-amber bg-amber text-ink' : 'border-line text-amber hover:border-amber-dim'} disabled:opacity-40`}
            >
              {fmtUsdShort(s, currentLang())}
            </button>
          ))}
        </div>
        <span className="text-amber-dim">{t('strike:arcade.entry', { gold: DEMO.arcade.entryGold })}</span>
      </div>
      <p className="mt-2 min-h-[1.25rem] text-center text-sm">
        {entry ? (
          <span className="text-data">
            {t('strike:arcade.youreIn', { side: t(arcadeSideKey(entry.side)), stake: fmtUsd(entry.stake, currentLang()) })}
          </span>
        ) : (
          <span className="text-amber-dim">{`${t('arcade:sec')} ${t('arcadeScreen:desk.keysHint')}`}</span>
        )}
      </p>
    </motion.div>
  )
}

function FlameOnKey({ kbRef, days }: { kbRef: KbRef; days: number }) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const { t } = useTranslation()
  useLayoutEffect(() => {
    const measure = () => setRect(kbRef.current?.keyElement('Escape')?.getBoundingClientRect() ?? null)
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [kbRef])
  if (!rect) return null
  const at = flameAnchor(rect)
  // The outer box is placed (its bottom on the key's top, centred); the inner one springs in from the key.
  return createPortal(
    <div className="pointer-events-none fixed z-40 -translate-x-1/2 -translate-y-full" style={{ left: at.x, top: at.bottom }}>
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 16 }}
        style={{ transformOrigin: '50% 100%' }}
        className="flex items-center gap-0.5 pb-0.5 font-mono text-[10px] leading-none font-bold text-amber"
      >
        <Flame className="h-4 w-3.5" />
        <span className="glow whitespace-nowrap">{t('appbar:day', { days })}</span>
      </motion.div>
    </div>,
    document.body,
  )
}

function ArcadeLocked({ kbRef }: { kbRef: KbRef }) {
  const round = useOnboarding((s) => s.arcadeRound)
  const entry = useEntry(round)
  const days = useGame((s) => s.streak.days)
  const quote = useQuote(SYMBOL)
  const now = useClockNow(250)
  const [points, setPoints] = useState<number[]>([])
  const { t } = useTranslation()
  const price = quote?.price

  useEffect(() => {
    if (price != null) setPoints((p) => [...p.slice(-239), price])
  }, [now])

  useEffect(() => {
    if (entry?.settlement) useOnboarding.getState().patch({ beat: 'arcade-result' })
  }, [entry?.settlement])

  const remaining = round ? Math.max(0, round.closeAt - now) : 0
  const seconds = Math.ceil(remaining / 1000)
  useEffect(() => {
    if (seconds > 0 && seconds <= 5) play('heartbeat', { gain: 0.5, rate: 1 + (5 - seconds) * 0.05 })
  }, [seconds])

  if (!round || !entry) return null
  const lock = entry.lockPrice
  const shown = price ?? lock ?? 0
  const winning = lock == null || shown === lock ? null : shown > lock ? 'up' : 'down'
  const multiple = entry.finalPools ? payoutMultiple(entry.finalPools, entry.side) : null

  return (
    <div className="w-full max-w-[640px] rounded-lg border border-amber bg-panel/95 p-4 shadow-2xl sm:p-5">
      <FlameOnKey kbRef={kbRef} days={days} />
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[10px] tracking-[0.25em] text-amber">
          {t('strike:arcade.locked.title', { market: 'BTC' })} <Info id="arcade.round" live={roundSheet} />
        </span>
        <span className="text-sm tabular-nums">
          <BoldValue line={t('arcade:kapanis', { p1: VALUE })} value={fmtClock(remaining)} />
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
        <div>
          <div className="text-amber-dim">{t('arcade:kilitFiyati')}</div>
          <div>{lock != null ? `$${fmtPrice(lock, currentLang())}` : t('strike:arcade.locking')}</div>
        </div>
        <div className="text-center">
          <div className="text-amber-dim">{t('arcade:simdi')}</div>
          <div className={winning === 'up' ? 'text-data' : winning === 'down' ? 'text-ember' : ''}>${fmtPrice(shown, currentLang())}</div>
        </div>
        <div className="text-right">
          <div className="text-amber-dim">{t('arcade:sen')}</div>
          <div>
            {t(arcadeSideKey(entry.side))} {fmtUsd(entry.stake, currentLang())}
            {multiple != null && <span className="text-amber-dim"> {fmtMultiplier(multiple, currentLang(), { min: 2, max: 2 })}</span>}
          </div>
        </div>
      </div>
      <Sparkline points={points} baseline={lock} height={72} className="mt-2" />
      <p className={`mt-1 text-center text-sm font-bold ${winning === entry.side ? 'text-data' : winning ? 'text-ember' : 'text-amber-dim'}`}>
        {winning === entry.side ? t('arcade:kazaniyor') : winning ? t('arcade:kaybediyor') : t('arcade:duz')}
      </p>
      <p className="mt-2 flex items-center justify-center gap-2 text-[11px] text-amber">
        <Flame /> {t('strike:arcade.streakStarted', { days })} <Info id="bar.streak" />
      </p>
    </div>
  )
}

function ArcadeResult({ kbRef }: { kbRef: KbRef }) {
  const round = useOnboarding((s) => s.arcadeRound)
  const entry = useEntry(round)
  const navigate = useNavigate()
  const s = entry?.settlement ?? null
  const { t } = useTranslation()

  useEffect(() => {
    if (!s) return
    const el = kbRef.current?.element() ?? null
    if (s.outcome === 'win' && s.jackpot) {
      play('clang', { gain: 0.6 })
      play('chime')
      emitAt(el, 'keycap', 90, 1.4)
      emitAt(el, 'spark', 60, 1.6)
    } else if (s.outcome === 'win') {
      play('chime', { gain: 0.8 })
      emitAt(el, 'spark', 40, 1.2)
    } else if (s.outcome === 'loss') {
      play('hiss', { gain: 0.5 })
    }
  }, [entry?.roundId])

  if (!entry || !s) return null

  const toTerminal = () => {
    play('click')
    useGame.getState().setOnboardingDone(true)
    // The awakening's end goes to the game server: on a connected account the trial starts there (Blok 221).
    void completeOnboardingOnServer()
    void navigate({ to: '/terminal' })
  }
  const nextRound = () => {
    play('click')
    useOnboarding.getState().patch({ beat: 'arcade-call', arcadeRound: newRound() })
  }

  return (
    <motion.div
      initial={{ scale: 1.25, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 480, damping: 22 }}
      className={`w-full max-w-[560px] rounded-lg border-2 bg-panel/95 p-4 text-center shadow-2xl sm:p-5 ${s.outcome === 'win' ? 'border-data' : s.outcome === 'loss' ? 'border-ember' : 'border-amber'}`}
    >
      <div className="text-[10px] tracking-[0.3em] text-amber-dim">{t('strike:arcade.result.title', { market: 'BTC' })}</div>
      {s.outcome === 'win' && s.jackpot && <div className="glow mt-2 text-2xl font-bold tracking-[0.3em] text-amber">{t('arcade:jackpot')}</div>}
      <div className={`mt-2 text-4xl font-bold tabular-nums ${s.outcome === 'win' ? 'text-data' : s.outcome === 'loss' ? 'text-ember' : 'text-amber'}`}>
        {s.outcome === 'win' ? <CountUp value={s.profit} format={(n) => fmtSignedUsd(n, currentLang())} durationMs={900} /> : fmtSignedUsd(s.profit, currentLang())}
      </div>
      <p className="mt-2 text-sm text-amber/90">
        {s.outcome === 'refund'
          ? t('arcade:iade.duz')
          : t(s.outcome === 'win' && s.jackpot ? 'arcade:gitti.kucuk' : 'arcade:gitti', { p1: t(arcadeSideKey(s.winningSide === 'up' ? 'up' : 'down')) })}
      </p>
      <p className="mt-1 text-[11px] tabular-nums text-amber-dim">
        {t('arcade:kilitten', { p1: `$${fmtPrice(entry.lockPrice ?? 0, currentLang())}`, p2: `$${fmtPrice(entry.closePrice ?? 0, currentLang())}` })}
      </p>
      <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <button type="button" onPointerDown={toTerminal} className="pressable rounded-md bg-amber px-5 py-2.5 font-bold text-ink">
          {t('strike:arcade.openTerminal')}
        </button>
        <button type="button" onPointerDown={nextRound} className="rounded-md border border-line px-4 py-2 text-sm text-amber hover:border-amber-dim">
          {t('strike:arcade.nextRound')}
        </button>
      </div>
    </motion.div>
  )
}

export function ArcadeStage({ kbRef }: { kbRef: KbRef }) {
  const beat = useOnboarding((s) => s.beat)
  if (beat === 'arcade-call') return <ArcadeCall kbRef={kbRef} />
  if (beat === 'arcade-locked') return <ArcadeLocked kbRef={kbRef} />
  if (beat === 'arcade-result') return <ArcadeResult kbRef={kbRef} />
  return null
}
