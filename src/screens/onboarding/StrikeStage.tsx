import { motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Ring } from '../../components/fx/Ring'
import { Info } from '../../components/info/Info'
import type { KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emit, emitAt } from '../../fx/particles'
import { Trans } from 'react-i18next'
import { useTranslation } from '../../i18n'
import { callSim } from '../../sim/bridge'
import { STRIKE_WINDOW_HOURS } from '@ch/sk-core/rules/field'
import { fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { closePosition, markPosition, openPosition, type Side } from '@ch/sk-core/rules/perps'
import { crowdCount } from '../../store/crowd'
import { getQuote, useQuote } from '../../store/prices'
import { TRIAL_PARAGON_ID, useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { currentLang } from '../../i18n/lang'

const MARKET = MARKET_BY_ID.BTC
const LEVERAGE = leverageOf(DEMO.firstStrike.trial.tier, DEMO.firstStrike.trial.plus)
const TRANSFORM_MS = 900
const COMBO_MILESTONES = [3, 5, 8, 13, 21]
// Under half a cent the strike counts as flat.
const FLAT_USD = 0.005

type KbRef = RefObject<KeyboardApi | null>

function beginStrike(side: Side, kbRef: KbRef) {
  useGame.getState().grantTrial(clock.now())
  useOnboarding.getState().patch({ beat: 'strike-live', strike: null, outcome: null })
  kbRef.current?.pulse()
  play('clang', { gain: 0.35, rate: 1.5 })
  play('chime', { gain: 0.5 })
  emitAt(kbRef.current?.element() ?? null, 'spark', 40, 1.3)

  const open = () => {
    const q = getQuote(MARKET.symbol)
    if (!q) {
      window.setTimeout(open, 200)
      return
    }
    const now = clock.now()
    const position = openPosition({
      id: `strike-${now}`,
      market: MARKET,
      side,
      margin: DEMO.firstStrike.margin,
      leverage: LEVERAGE,
      markPrice: q.price,
      now,
      keyboardId: TRIAL_PARAGON_ID,
      waived: true,
    })
    useOnboarding.getState().patch({ strike: { position, startedAt: now, endsAt: now + DEMO.firstStrike.durationMs, startPrice: q.price } })
  }
  window.setTimeout(open, TRANSFORM_MS)
}

function StrikeKey({ side, onPick, delay }: { side: Side; onPick: (side: Side) => void; delay: number }) {
  const long = side === 'long'
  const { t } = useTranslation()
  return (
    <motion.button
      type="button"
      initial={{ y: 70, opacity: 0, scale: 0.85 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      whileTap={{ y: 6 }}
      transition={{ type: 'spring', stiffness: 380, damping: 17, delay }}
      onPointerDown={() => onPick(side)}
      className={`flex h-24 w-36 flex-col items-center justify-center rounded-xl border-2 bg-panel-2 font-bold shadow-[0_8px_0_var(--color-key-shadow)] sm:h-28 sm:w-52 ${
        long ? 'border-data text-data' : 'border-ember text-ember'
      }`}
    >
      <span className="text-3xl leading-none sm:text-4xl">{long ? '↑' : '↓'}</span>
      <span className="mt-1 text-lg tracking-[0.25em] sm:text-xl">{long ? t('strike:key.long') : t('strike:key.short')}</span>
      <span className="mt-1 text-[10px] font-normal tracking-wider text-amber-dim">{long ? t('strike:key.long.hint') : t('strike:key.short.hint')}</span>
    </motion.button>
  )
}

function StrikeOffer({ kbRef }: { kbRef: KbRef }) {
  const [ringStart, setRingStart] = useState(() => clock.now())
  const now = useClockNow(50)
  const picked = useRef(false)
  const elapsed = now - ringStart
  const { t } = useTranslation()

  useEffect(() => {
    if (elapsed < DEMO.firstStrike.offerRingMs) return
    setRingStart(clock.now())
    play('tick', { gain: 0.3 })
  }, [elapsed])

  const pick = useCallback(
    (side: Side) => {
      if (picked.current) return
      picked.current = true
      kbRef.current?.flash('Space')
      play('click')
      play('thock', { gain: 0.8 })
      beginStrike(side, kbRef)
    },
    [kbRef],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        pick('long')
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        pick('short')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pick])

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 sm:gap-8">
        <StrikeKey side="long" onPick={pick} delay={0} />
        <Ring progress={1 - elapsed / DEMO.firstStrike.offerRingMs} size={52} />
        <StrikeKey side="short" onPick={pick} delay={0.08} />
      </div>
      <p className="flex items-center gap-2 text-center text-xs text-amber-dim sm:text-sm">
        {t('strike:offer.note')} <Info id="strike.offer" />
      </p>
    </div>
  )
}

function StrikeLive({ kbRef }: { kbRef: KbRef }) {
  const strike = useOnboarding((s) => s.strike)
  const quote = useQuote(MARKET.symbol)
  const now = useClockNow(100)
  const [combo, setCombo] = useState(0)
  const comboRef = useRef(0)
  const lastPrice = useRef<number | null>(null)
  const lastTick = useRef(0)
  const lastBeat = useRef(-1)
  const finished = useRef(false)
  const { t } = useTranslation()

  const finish = useCallback(
    (reason: 'manual' | 'strike-timer') => {
      const run = useOnboarding.getState().strike
      const q = getQuote(MARKET.symbol)
      if (!run || !q || finished.current) return
      finished.current = true
      const t = clock.now()
      const trade = closePosition(run.position, q.price, t, reason)
      const won = trade.pnlNet >= FLAT_USD
      const gold = useGame.getState().finishFirstStrike(trade.pnlNet, won)
      const movePct = ((q.price - run.startPrice) / run.startPrice) * 100
      const o = useOnboarding.getState()
      o.patch({ beat: 'strike-result', strike: null, strikes: o.strikes + 1, outcome: { trade, gold, won, movePct, field: null } })

      const el = kbRef.current?.element() ?? null
      if (won) {
        play('chime', { gain: 0.8 })
        emitAt(el, 'keycap', 70, 1.2)
        emitAt(el, 'spark', 40, 1.4)
      } else {
        play('hiss', { gain: 0.7 })
        emitAt(el, 'steam', 26, 1)
      }
      window.setTimeout(() => kbRef.current?.setHeat(0), 1_600)

      void callSim('strikeField', {
        seed: useGame.getState().worldSeed,
        minuteKey: Math.floor(t / 60_000),
        marketMovePct: movePct,
        playerPnlPct: trade.pnlPct,
        playersLive: DEMO.field.playersLive,
      }).then((field) => {
        const current = useOnboarding.getState().outcome
        if (current && current.trade.id === trade.id) useOnboarding.getState().patch({ outcome: { ...current, field } })
      })
    },
    [kbRef],
  )

  const price = quote?.price
  useEffect(() => {
    if (!strike || price == null) return
    const m = markPosition(strike.position, price, clock.now())
    kbRef.current?.setHeat(m.pnlPct / 0.8)

    const prev = lastPrice.current
    lastPrice.current = price
    if (prev == null || prev === price) return
    const favorable = strike.position.side === 'long' ? price > prev : price < prev
    comboRef.current = favorable ? comboRef.current + 1 : 0
    setCombo(comboRef.current)
    if (favorable && COMBO_MILESTONES.includes(comboRef.current)) {
      emitAt(kbRef.current?.element() ?? null, 'spark', 12 + comboRef.current, 1)
      play('tick', { gain: 0.3, rate: 1 + comboRef.current / 20 })
    }
    const t = performance.now()
    if (t - lastTick.current > 220) {
      lastTick.current = t
      play('tick', { gain: 0.06, rate: favorable ? 1.15 : 0.85 })
    }
    if (m.pnlPct < -0.15) {
      const r = kbRef.current?.element()?.getBoundingClientRect()
      if (r) emit('steam', r.left + Math.random() * r.width, r.top + r.height * 0.35, 1, 1)
    }
  }, [strike, price, kbRef])

  const remaining = strike ? Math.max(0, strike.endsAt - now) : DEMO.firstStrike.durationMs
  const seconds = Math.ceil(remaining / 1000)

  useEffect(() => {
    if (!strike || seconds > 5 || seconds <= 0 || seconds === lastBeat.current) return
    lastBeat.current = seconds
    play('heartbeat', { gain: 0.6, rate: 1 + (5 - seconds) * 0.05 })
  }, [strike, seconds])

  useEffect(() => {
    if (strike && remaining <= 0) finish('strike-timer')
  }, [strike, remaining, finish])

  const mark = strike && price != null ? markPosition(strike.position, price, now) : null

  return (
    <div className="flex w-full max-w-[760px] flex-col items-center gap-3">
      <div className="flex items-center gap-2 text-[11px] tracking-[0.2em]">
        <span className="glow rounded-sm border border-amber px-2 py-0.5 text-amber">{t('strike:trial.badge', { leverage: fmtLeverage(LEVERAGE, currentLang()) })}</span>
        <Info id="strike.trial" />
      </div>
      {!strike || !mark ? (
        <p className="animate-pulse-amber py-6 text-sm tracking-[0.3em]">{t('strike:transforming')}</p>
      ) : (
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md border border-line bg-panel/90 px-3 py-3 sm:px-5">
          <div className="text-[11px] leading-relaxed sm:text-xs">
            <div className={`font-bold ${strike.position.side === 'long' ? 'text-data' : 'text-ember'}`}>
              {t(strike.position.side === 'long' ? 'strike:live.long' : 'strike:live.short', { market: MARKET.id })}
            </div>
            <div className="text-amber-dim">{t('strike:live.entry', { price: fmtPrice(strike.position.entryPrice, currentLang()) })}</div>
            <div className="text-amber-dim">{t('strike:live.size', { size: fmtUsd(strike.position.size, currentLang()) })}</div>
          </div>
          <div className="text-center">
            <div className={`text-3xl font-bold tabular-nums sm:text-4xl ${mark.pnlNet >= 0 ? 'text-data' : 'text-ember'}`}>{fmtSignedUsd(mark.pnlNet, currentLang())}</div>
            <div className="flex items-center justify-center gap-2 text-sm tabular-nums">
              {fmtPct(mark.pnlPct, currentLang())} <Info id="strike.pnl" />
            </div>
            <div className="h-5">
              {combo >= 3 && (
                <motion.div key={combo} initial={{ scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glow text-xs font-bold tracking-[0.3em] text-amber">
                  {t('strike:live.combo', { n: combo })}
                </motion.div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="relative">
              <Ring progress={remaining / DEMO.firstStrike.durationMs} size={56} barClass={remaining < 5_000 ? 'stroke-ember' : 'stroke-amber'} />
              <span className="absolute inset-0 flex items-center justify-center text-sm tabular-nums">{seconds}</span>
            </div>
            <button type="button" onPointerDown={() => finish('manual')} className="text-[10px] tracking-wider text-amber-dim hover:text-amber">
              {t('strike:live.closeNow')}
            </button>
          </div>
        </div>
      )}
      <p className="flex items-center gap-2 text-[11px] text-amber-dim">
        {t('strike:live.costs')} <Info id="strike.costs" />
      </p>
    </div>
  )
}

function FlyingGold({ amount }: { amount: number }) {
  const [path, setPath] = useState<{ from: DOMRect; to: DOMRect } | null>(null)
  const [done, setDone] = useState(false)
  const { t } = useTranslation()

  useLayoutEffect(() => {
    const t = window.setTimeout(() => {
      const from = document.querySelector('[data-reward-gold]')?.getBoundingClientRect()
      const to = document.querySelector('[data-gold-counter]')?.getBoundingClientRect()
      if (from && to) setPath({ from, to })
    }, 700)
    return () => window.clearTimeout(t)
  }, [])

  if (!path || done) return null
  return createPortal(
    <motion.span
      className="pointer-events-none fixed left-0 top-0 z-[80] rounded-sm bg-amber px-2 py-0.5 font-mono text-xs font-bold text-ink"
      initial={{ x: path.from.left, y: path.from.top, scale: 1 }}
      animate={{ x: path.to.left, y: path.to.top, scale: 0.6 }}
      transition={{ duration: 0.75, ease: [0.5, 0, 0.2, 1] }}
      onAnimationComplete={() => {
        setDone(true)
        play('tick', { gain: 0.5, rate: 1.4 })
        emit('spark', path.to.left + path.to.width / 2, path.to.top + path.to.height / 2, 16, 0.8)
      }}
    >
      {t('strike:gold.plus', { amount })}
    </motion.span>,
    document.body,
  )
}

function ResultCard() {
  const outcome = useOnboarding((s) => s.outcome)
  const { t } = useTranslation()
  if (!outcome) return null
  const { trade, gold, won, field } = outcome
  const flat = Math.abs(trade.pnlNet) < FLAT_USD

  const revenge = () => {
    play('click')
    play('thock', { gain: 0.7 })
    useOnboarding.getState().patch({ beat: 'strike-offer', outcome: null })
  }

  return (
    <motion.div
      key={trade.id}
      initial={{ scale: 1.35, opacity: 0, y: -30 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
      className={`w-full max-w-[560px] rounded-lg border-2 bg-panel/95 p-4 text-center shadow-2xl sm:p-5 ${won ? 'border-data' : flat ? 'border-amber' : 'border-ember'}`}
    >
      <div className="text-[10px] tracking-[0.3em] text-amber-dim">
        {t('strike:result.title', { side: t(trade.side === 'long' ? 'strike:key.long' : 'strike:key.short'), market: MARKET.id, leverage: fmtLeverage(trade.leverage, currentLang()) })}
      </div>
      <div className={`mt-2 text-4xl font-bold tabular-nums sm:text-5xl ${won ? 'glow text-data' : flat ? 'text-amber' : 'text-ember'}`}>
        {fmtSignedUsd(trade.pnlNet, currentLang())} <span className="text-2xl sm:text-3xl">({fmtPct(trade.pnlPct, currentLang())})</span>
      </div>
      <p className="mt-2 flex items-center justify-center gap-2 text-sm">
        {won ? (
          field ? (
            <span>
              <Trans i18nKey="strike:result.beat" values={{ pct: field.percentile, h: field.windowHours }} components={{ b: <b className="text-amber" /> }} />
            </span>
          ) : (
            <span className="text-amber-dim">{crowdCount() == null ? t('strike:result.noField', { h: STRIKE_WINDOW_HOURS }) : t('strike:result.ranking', { h: STRIKE_WINDOW_HOURS })}</span>
          )
        ) : (
          <span className="text-amber/90">{flat ? t('strike:result.flat') : t('strike:result.lost')}</span>
        )}
        <Info id="strike.result" />
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        {gold > 0 && (
          <span data-reward-gold className="rounded-sm border border-amber px-2 py-1 text-sm font-bold text-amber">
            {t('strike:gold.plus', { amount: gold })}
          </span>
        )}
        {!won && (
          <button type="button" onPointerDown={revenge} className="animate-pulse-amber rounded-sm border border-ember px-3 py-1 text-sm font-bold text-ember">
            {flat ? t('strike:result.again') : t('strike:result.revenge')}
          </button>
        )}
      </div>
      <p className="mt-3 flex items-center justify-center gap-2 text-[11px] text-amber-dim">
        {t('strike:result.costs', { cost: fmtUsd(trade.giftedCosts, currentLang()) })} <Info id="strike.costs" />
      </p>
      {gold > 0 && <FlyingGold amount={gold} />}
    </motion.div>
  )
}

export function StrikeStage({ kbRef }: { kbRef: KbRef }) {
  const beat = useOnboarding((s) => s.beat)
  if (beat === 'strike-offer') return <StrikeOffer kbRef={kbRef} />
  if (beat === 'strike-live') return <StrikeLive kbRef={kbRef} />
  if (beat === 'strike-result' || beat === 'leaderboard') return <ResultCard />
  return null
}
