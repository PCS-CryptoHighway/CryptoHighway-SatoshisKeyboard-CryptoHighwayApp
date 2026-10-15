import { motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Ring } from '../../components/fx/Ring'
import { Info } from '../../components/info/Info'
import type { KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emit, emitAt } from '../../fx/particles'
import { Trans } from 'react-i18next'
import { useTranslation } from '../../i18n'
import { STRIKE_WINDOW_HOURS } from '@ch/sk-core/rules/field'
import { fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { getSession, subscribeSession } from '../../api/session'
import { useAuth } from '../../api/auth'
import { GUEST_NOTE_KEY, STRIKE_NOTE_KEY, type StrikeOpen, type StrikeResult, type StrikeSide } from '../../api/strike'
import { useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { closeStrike, loadStrikeGate, startStrike, stopStrikeFlow, strikeFlowActive } from './strikeFlow'
import { jumpToBeat } from './jump'
import { currentLang } from '../../i18n/lang'

// First Strike on the game server (api/strike.ts, strikeFlow.ts): the keys open only with a session and the module
// open for this account; the card draws the server's opening and its 1/s marks; the result card draws the server's
// result with the KARAR 10 breakdown (what the market gave → costs → net · BTC's move · the move needed to break even).
// No fee is forgiven (KARAR 3) and no number is made here.

const MARKET = MARKET_BY_ID.BTC
// The trial keyboard's leverage before the server's opening names it (the same DEMO row the Server's strike.rules reads).
const TRIAL_LEVERAGE = leverageOf(DEMO.firstStrike.trial.tier, DEMO.firstStrike.trial.plus)
const COMBO_MILESTONES = [3, 5, 8, 13, 21]
// Under half a cent the strike counts as flat (Server strike.rules DUZ_USD).
const FLAT_USD = 0.005

type KbRef = RefObject<KeyboardApi | null>

const lang = () => currentLang()
// The colour of a money or percent value, from the value as written (a "$0.00" is never red).
const tone = (n: number | null, digits = 2) => {
  if (n == null) return 'text-amber-dim'
  const r = Math.round(n * 10 ** digits)
  return r > 0 ? 'text-data' : r < 0 ? 'text-ember' : 'text-amber'
}
const COST_TONE = 'text-ember'
const MOVE_TONE = 'text-amber'
const spanMs = (a: StrikeOpen) => {
  const s = Date.parse(a.endsAt) - Date.parse(a.openedAt)
  return Number.isFinite(s) && s > 0 ? s : DEMO.firstStrike.durationMs
}
const feeRate = (a: StrikeOpen) => fmtPercent(a.feeBps / 100, lang(), { min: 2, max: 2 })

function StrikeKey({ side, onPick, delay, disabled }: { side: StrikeSide; onPick: (side: StrikeSide) => void; delay: number; disabled: boolean }) {
  const long = side === 'long'
  const { t } = useTranslation()
  return (
    <motion.button
      type="button"
      disabled={disabled}
      initial={{ y: 70, opacity: 0, scale: 0.85 }}
      animate={{ y: 0, opacity: disabled ? 0.45 : 1, scale: 1 }}
      whileTap={disabled ? undefined : { y: 6 }}
      transition={{ type: 'spring', stiffness: 380, damping: 17, delay }}
      onPointerDown={() => onPick(side)}
      className={`flex h-24 w-36 flex-col items-center justify-center rounded-xl border-2 bg-panel-2 font-bold shadow-[0_8px_0_var(--color-key-shadow)] disabled:cursor-not-allowed sm:h-28 sm:w-52 ${
        long ? 'border-data text-data' : 'border-ember text-ember'
      }`}
    >
      <span className="text-3xl leading-none sm:text-4xl">{long ? '↑' : '↓'}</span>
      <span className="mt-1 text-lg tracking-[0.25em] sm:text-xl">{long ? t('strike:key.long') : t('strike:key.short')}</span>
      <span className="mt-1 text-[10px] font-normal tracking-wider text-amber-dim">{long ? t('strike:key.long.hint') : t('strike:key.short.hint')}</span>
    </motion.button>
  )
}

export function StrikeOffer({ kbRef }: { kbRef: KbRef }) {
  const [ringStart, setRingStart] = useState(() => clock.now())
  const now = useClockNow(50)
  const gate = useOnboarding((s) => s.gate)
  const note = useOnboarding((s) => s.strikeNote)
  const guestNote = useOnboarding((s) => s.guestNote)
  const unconfigured = useAuth((s) => s.status === 'unconfigured')
  const elapsed = now - ringStart
  // 'guest': no session yet, sign-in set up — the press makes the guest (strikeFlow.ts).
  const open = gate === 'open' || gate === 'guest'
  const { t } = useTranslation()

  // The keys open only when the server says the module is open for this player; a new session (or sign-in becoming
  // ready on this build) asks again.
  useEffect(() => {
    void loadStrikeGate()
    const stopSession = subscribeSession(() => void loadStrikeGate())
    const stopAuth = useAuth.subscribe(() => void loadStrikeGate())
    return () => {
      stopSession()
      stopAuth()
    }
  }, [])

  useEffect(() => {
    if (elapsed < DEMO.firstStrike.offerRingMs) return
    setRingStart(clock.now())
    if (open) play('tick', { gain: 0.3 })
  }, [elapsed, open])

  const pick = useCallback(
    (side: StrikeSide) => {
      const g = useOnboarding.getState().gate
      if ((g !== 'open' && g !== 'guest') || strikeFlowActive()) return
      kbRef.current?.flash('Space')
      play('click')
      play('thock', { gain: 0.8 })
      useGame.getState().grantTrial(clock.now())
      startStrike(side)
      kbRef.current?.pulse()
      play('clang', { gain: 0.35, rate: 1.5 })
      play('chime', { gain: 0.5 })
      emitAt(kbRef.current?.element() ?? null, 'spark', 40, 1.3)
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

  // Why the keys are closed, or why the last strike did not open — the server's reason, never a made-up one.
  const reason = guestNote
    ? t(GUEST_NOTE_KEY[guestNote])
    : note
      ? t(STRIKE_NOTE_KEY[note])
      : gate === 'closed'
        ? t(unconfigured && !getSession() ? GUEST_NOTE_KEY.unconfigured : 'strike:offer.closed')
        : null

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3 sm:gap-8">
        <StrikeKey side="long" onPick={pick} delay={0} disabled={!open} />
        <Ring progress={open ? 1 - elapsed / DEMO.firstStrike.offerRingMs : 0} size={52} />
        <StrikeKey side="short" onPick={pick} delay={0.08} disabled={!open} />
      </div>
      {reason && (
        <p role="status" className="max-w-[420px] text-center text-xs text-ember sm:text-sm">
          {reason}
        </p>
      )}
      <p className="flex items-center gap-2 text-center text-xs text-amber-dim sm:text-sm">
        {t('strike:offer.note')} <Info id="strike.offer" />
      </p>
    </div>
  )
}

export function StrikeLive({ kbRef }: { kbRef: KbRef }) {
  const strike = useOnboarding((s) => s.strike)
  const note = useOnboarding((s) => s.strikeNote)
  const closing = useOnboarding((s) => s.closing)
  const replay = useOnboarding((s) => s.replay)
  const now = useClockNow(100)
  const [combo, setCombo] = useState(0)
  const comboRef = useRef(0)
  const lastPrice = useRef<number | null>(null)
  const lastBeat = useRef(-1)
  const { t } = useTranslation()

  const open = strike?.open ?? null
  const live = strike?.live ?? null
  const marked = live != null && live.live && live.pnlNet != null && live.pnlPct != null

  // The server's mark, once a second: heat, combo and ticks follow it (no local mark between).
  const price = live?.live ? live.price : null
  useEffect(() => {
    if (!open || price == null || live?.pnlPct == null) return
    kbRef.current?.setHeat(live.pnlPct / 0.8)
    const prev = lastPrice.current
    lastPrice.current = price
    if (prev == null || prev === price) return
    const favorable = open.side === 'long' ? price > prev : price < prev
    comboRef.current = favorable ? comboRef.current + 1 : 0
    setCombo(comboRef.current)
    if (favorable && COMBO_MILESTONES.includes(comboRef.current)) {
      emitAt(kbRef.current?.element() ?? null, 'spark', 12 + comboRef.current, 1)
      play('tick', { gain: 0.3, rate: 1 + comboRef.current / 20 })
    }
    play('tick', { gain: 0.06, rate: favorable ? 1.15 : 0.85 })
    if (live.pnlPct < -0.15) {
      const r = kbRef.current?.element()?.getBoundingClientRect()
      if (r) emit('steam', r.left + Math.random() * r.width, r.top + r.height * 0.35, 1, 1)
    }
  }, [open, price, live?.pnlPct, kbRef])

  const total = open ? spanMs(open) : DEMO.firstStrike.durationMs
  const remaining = strike ? Math.max(0, strike.endsAtMs - now) : total
  const seconds = Math.ceil(remaining / 1000)

  useEffect(() => {
    if (!strike || seconds > 5 || seconds <= 0 || seconds === lastBeat.current) return
    lastBeat.current = seconds
    play('heartbeat', { gain: 0.6, rate: 1 + (5 - seconds) * 0.05 })
  }, [strike, seconds])

  // The presenter's still card (no strike on the server) goes on to its own result when its timer ends.
  useEffect(() => {
    if (replay && strike && remaining <= 0 && !strikeFlowActive()) jumpToBeat('strike-result')
  }, [replay, strike, remaining])

  const close = () => {
    play('click')
    if (strikeFlowActive()) void closeStrike()
    else if (replay && strike) jumpToBeat('strike-result')
  }

  const leverage = open?.leverage ?? TRIAL_LEVERAGE
  const below = note ? t(note === 'fiyatYok' ? 'strike:live.noClose' : STRIKE_NOTE_KEY[note]) : live && !live.live ? t('strike:live.offline') : null

  return (
    <div className="flex w-full max-w-[760px] flex-col items-center gap-3">
      <div className="flex items-center gap-2 text-[11px] tracking-[0.2em]">
        <span className="glow rounded-sm border border-amber px-2 py-0.5 text-amber">{t('strike:trial.badge', { leverage: fmtLeverage(leverage, lang()) })}</span>
        <Info id="strike.trial" />
      </div>
      {!open ? (
        <p className="animate-pulse-amber py-6 text-sm tracking-[0.3em]">{t('strike:transforming')}</p>
      ) : (
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md border border-line bg-panel/90 px-3 py-3 sm:px-5">
          <div className="text-[11px] leading-relaxed sm:text-xs">
            <div className={`font-bold ${open.side === 'long' ? 'text-data' : 'text-ember'}`}>{t(open.side === 'long' ? 'strike:live.long' : 'strike:live.short', { market: MARKET.id })}</div>
            <div className="text-amber-dim">{t('strike:live.entry', { price: fmtPrice(open.entryPrice, lang()) })}</div>
            <div className="text-amber-dim">{t('strike:live.size', { size: fmtUsd(open.size, lang()) })}</div>
          </div>
          <div className="text-center">
            <div className={`text-3xl font-bold tabular-nums sm:text-4xl ${marked ? tone(live.pnlNet) : 'text-amber-dim'}`}>{marked ? fmtSignedUsd(live.pnlNet!, lang()) : '—'}</div>
            <div className="flex items-center justify-center gap-2 text-sm tabular-nums">
              {marked ? fmtPct(live.pnlPct!, lang()) : '—'} <Info id="strike.pnl" />
            </div>
            <div className="h-5">
              {combo >= 3 && marked && (
                <motion.div key={combo} initial={{ scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glow text-xs font-bold tracking-[0.3em] text-amber">
                  {t('strike:live.combo', { n: combo })}
                </motion.div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="relative">
              <Ring progress={remaining / total} size={56} barClass={remaining < 5_000 ? 'stroke-ember' : 'stroke-amber'} />
              <span className="absolute inset-0 flex items-center justify-center text-sm tabular-nums">{seconds}</span>
            </div>
            <button type="button" disabled={closing} onPointerDown={close} className="min-h-[44px] text-[10px] tracking-wider text-amber-dim hover:text-amber disabled:opacity-60">
              {t(closing ? 'strike:live.closing' : 'strike:live.closeNow')}
            </button>
          </div>
        </div>
      )}
      {below && (
        <p role="status" className={`text-center text-[11px] ${note ? 'text-ember' : 'text-amber-dim'}`}>
          {below}
        </p>
      )}
      {open && (
        <p className="flex items-center gap-2 text-center text-[11px] text-amber-dim">
          {t('strike:live.fee', { bps: feeRate(open), fee: fmtUsd(open.openFee, lang()) })}{' '}
          <Info
            id="strike.costs"
            live={() => [
              [t('strike:costs.feeRate'), feeRate(open)],
              [t('strike:costs.openPaid'), fmtUsd(open.openFee, lang())],
            ]}
          />
        </p>
      )}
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

function BreakdownRow({ label, value, valueClassName, info }: { label: string; value: string; valueClassName: string; info?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1 text-amber-dim">
        {label} {info}
      </span>
      <span className={`tabular-nums ${valueClassName}`}>{value}</span>
    </div>
  )
}

// KARAR 10: the player's own numbers, as the server wrote them — what the market gave, the costs, the net, how far BTC
// moved and how far it had to move to cover the costs. Nothing is summed here.
function Breakdown({ r }: { r: StrikeResult }) {
  const { t } = useTranslation()
  const costs = r.costs
  return (
    <div className="mx-auto mt-3 flex w-full max-w-[320px] flex-col gap-1 text-[11px]">
      {r.gross != null && <BreakdownRow label={t('strike:result.gross')} value={fmtSignedUsd(r.gross, lang())} valueClassName={tone(r.gross)} />}
      {costs && (
        <BreakdownRow
          label={t('strike:result.costs')}
          value={fmtSignedUsd(-costs.total, lang())}
          valueClassName={COST_TONE}
          info={<Info id="strike.costs" live={() => [[t('strike:result.costs'), fmtUsd(costs.total, lang())]]} />}
        />
      )}
      {r.pnlNet != null && <BreakdownRow label={t('strike:result.net')} value={fmtSignedUsd(r.pnlNet, lang())} valueClassName={tone(r.pnlNet)} />}
      {r.movePct != null && <BreakdownRow label={t('strike:result.moved')} value={fmtPct(r.movePct, lang(), 3)} valueClassName={MOVE_TONE} />}
      {r.breakEvenMovePct != null && <BreakdownRow label={t('strike:result.breakEven')} value={fmtPct(r.breakEvenMovePct, lang(), 3).replace(/^\+/, '')} valueClassName={MOVE_TONE} />}
    </div>
  )
}

export function ResultCard() {
  const outcome = useOnboarding((s) => s.outcome)
  const leverage = useOnboarding((s) => s.strike?.open.leverage ?? TRIAL_LEVERAGE)
  const fieldPending = useOnboarding((s) => s.fieldPending)
  const { t } = useTranslation()
  if (!outcome) return null
  const { gold, field } = outcome
  const settled = outcome.status === 'SETTLED' && outcome.pnlNet != null && outcome.pnlPct != null
  const won = settled && outcome.won === true
  const flat = settled && Math.abs(outcome.pnlNet!) < FLAT_USD

  const revenge = () => {
    play('click')
    play('thock', { gain: 0.7 })
    stopStrikeFlow()
    useOnboarding.getState().patch({ beat: 'strike-offer', outcome: null, strike: null, strikeNote: null })
  }

  const standing = () => {
    if (!won) return <span className="text-amber/90">{flat ? t('strike:result.flat') : t('strike:result.lost')}</span>
    // No field: "Ranking you…" only while this strike's field is on its way (fieldPending); otherwise there is no
    // ranking. How many players are online says nothing about a ranking (Blok 325).
    if (!field) return <span className="text-amber-dim">{fieldPending === outcome.strikeId ? t('strike:result.ranking', { h: STRIKE_WINDOW_HOURS }) : t('strike:result.noField', { h: STRIKE_WINDOW_HOURS })}</span>
    if (field.percentile == null) return <span>{t('strike:result.first', { h: field.windowHours })}</span>
    return (
      <span>
        <Trans i18nKey="strike:result.beat" values={{ pct: field.percentile, h: field.windowHours }} components={{ b: <b className="text-amber" /> }} />
      </span>
    )
  }

  return (
    <motion.div
      key={outcome.strikeId}
      initial={{ scale: 1.35, opacity: 0, y: -30 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
      className={`w-full max-w-[560px] rounded-lg border-2 bg-panel/95 p-4 text-center shadow-2xl sm:p-5 ${!settled ? 'border-line' : won ? 'border-data' : flat ? 'border-amber' : 'border-ember'}`}
    >
      <div className="text-[10px] tracking-[0.3em] text-amber-dim">
        {t('strike:result.title', { side: t(outcome.side === 'long' ? 'strike:key.long' : 'strike:key.short'), market: MARKET.id, leverage: fmtLeverage(leverage, lang()) })}
      </div>
      {settled ? (
        <>
          <div className={`mt-2 text-4xl font-bold tabular-nums sm:text-5xl ${won ? 'glow text-data' : flat ? 'text-amber' : 'text-ember'}`}>
            {fmtSignedUsd(outcome.pnlNet!, lang())} <span className="text-2xl sm:text-3xl">({fmtPct(outcome.pnlPct!, lang())})</span>
          </div>
          <p className="mt-2 flex items-center justify-center gap-2 text-sm">
            {standing()}
            <Info id="strike.result" />
          </p>
          <Breakdown r={outcome} />
        </>
      ) : (
        <p className="mt-3 text-sm text-amber">{t('strike:result.void')}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        {gold > 0 && (
          <span data-reward-gold className="rounded-sm border border-amber px-2 py-1 text-sm font-bold text-amber">
            {t('strike:gold.plus', { amount: gold })}
          </span>
        )}
        {!won && (
          <button type="button" onPointerDown={revenge} className="animate-pulse-amber min-h-[44px] rounded-sm border border-ember px-3 py-1 text-sm font-bold text-ember">
            {flat || !settled ? t('strike:result.again') : t('strike:result.revenge')}
          </button>
        )}
      </div>
      {gold > 0 && <FlyingGold amount={gold} />}
    </motion.div>
  )
}

export function StrikeStage({ kbRef }: { kbRef: KbRef }) {
  const beat = useOnboarding((s) => s.beat)
  const outcome = useOnboarding((s) => s.outcome)
  const seen = useRef<string | null>(null)

  // Leaving the landing ends the follow; the strike closes itself on the server.
  useEffect(() => stopStrikeFlow, [])

  // The server's result lands: the keyboard answers it once.
  useEffect(() => {
    if (beat !== 'strike-result' || !outcome || seen.current === outcome.strikeId) return
    seen.current = outcome.strikeId
    const el = kbRef.current?.element() ?? null
    if (outcome.won === true) {
      play('chime', { gain: 0.8 })
      emitAt(el, 'keycap', 70, 1.2)
      emitAt(el, 'spark', 40, 1.4)
    } else {
      play('hiss', { gain: 0.7 })
      emitAt(el, 'steam', 26, 1)
    }
    const t = window.setTimeout(() => kbRef.current?.setHeat(0), 1_600)
    return () => window.clearTimeout(t)
  }, [beat, outcome, kbRef])

  if (beat === 'strike-offer') return <StrikeOffer kbRef={kbRef} />
  if (beat === 'strike-live') return <StrikeLive kbRef={kbRef} />
  if (beat === 'strike-result' || beat === 'leaderboard') return <ResultCard />
  return null
}
