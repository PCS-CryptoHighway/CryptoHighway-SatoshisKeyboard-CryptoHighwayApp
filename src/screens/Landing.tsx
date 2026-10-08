import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Info } from '../components/info/Info'
import { TraceCode } from '../components/kaynak-izi/TraceCode'
import { KeyboardArt, type KeyboardApi } from '../components/keyboard/KeyboardArt'
import { AppBar } from '../components/layout/AppBar'
import { SymbolStatusBadge } from '../components/layout/StatusBadge'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import { fmtAmount, fmtPrice } from '@ch/sk-core/core/format'
import { play, unlockAudio } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { useTranslation } from '../i18n'
import { useQuote, useWatchSymbols } from '../store/prices'
import { useGame } from '../store/store'
import { useLegal } from '../store/legal'
import { ArcadeStage } from './onboarding/ArcadeStage'
import { ConnectStage } from './onboarding/ConnectStage'
import { LeaderboardSlide } from './onboarding/LeaderboardSlide'
import { StrikeStage } from './onboarding/StrikeStage'
import { useOnboarding } from './onboarding/onboarding'
import { currentLang } from '../i18n/lang'
import { capsLang } from '../i18n/caps'

const BTC = MARKET_BY_ID.BTC.symbol
const WATCHED = [BTC]


// Beat timings from the first-60-seconds table (ms from page load).
const T_LINE1 = 300
const T_LINE1_END = 2500
const T_LINE2_END = 3700
const T_PROMPT = 4000
const WAKE_MS = 900
const AI_DELAY_MS = 1000
const OFFER_AFTER_AI_MS = 900
const RESULT_TO_BOARD_MS = 1800
const BOARD_TO_CONNECT_MS = 5200

const ORDER: BeatId[] = [
  'intro', 'prompt', 'waking', 'awake', 'strike-offer', 'strike-live', 'strike-result', 'leaderboard', 'connect', 'identity', 'arcade-call', 'arcade-locked', 'arcade-result',
]
const at = (beat: BeatId) => ORDER.indexOf(beat)

function typed(text: string, start: number, end: number, elapsed: number): string {
  if (elapsed <= start) return ''
  if (elapsed >= end) return text
  return text.slice(0, Math.floor(((elapsed - start) / (end - start)) * text.length))
}

// Some virtual keyboards send an empty `code`; derive it from `key` so the pressed keycap still lights.
function keyCodeOf(e: KeyboardEvent): string {
  if (e.code) return e.code
  if (/^[a-z]$/i.test(e.key)) return `Key${e.key.toUpperCase()}`
  if (/^[0-9]$/.test(e.key)) return `Digit${e.key}`
  return e.key === ' ' ? 'Space' : e.key
}

function advanceIf(from: BeatId, to: BeatId) {
  if (useOnboarding.getState().beat === from) useOnboarding.getState().patch({ beat: to })
}

function Cursor() {
  return <span aria-hidden="true" className="ml-0.5 inline-block h-[1em] w-[0.55em] translate-y-[2px] animate-blink bg-amber" />
}

export function Landing() {
  const navigate = useNavigate()
  const kbRef = useRef<KeyboardApi>(null)
  const beat = useOnboarding((s) => s.beat)
  const origin = useOnboarding((s) => s.origin)
  const strikes = useOnboarding((s) => s.strikes)
  const wallet = useGame((s) => s.wallet)
  const gold = useGame((s) => s.balances.gold)
  const quote = useQuote(BTC)
  // The awakening starts only after the first-launch notice is accepted (iOS, RN).
  const noticeOpen = useLegal((s) => s.open != null)
  const [elapsed, setElapsed] = useState(0)
  const [aiChars, setAiChars] = useState(0)
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const { t } = useTranslation()
  const LINE1 = t('landing:intro.line1')
  const LINE2 = t('landing:intro.line2')
  const AI_LINE = t('landing:ai.wake')
  useWatchSymbols(WATCHED)

  // A fresh first minute on every visit; players who finished it go to the terminal.
  useEffect(() => {
    const o = useOnboarding.getState()
    const replay = o.replay || new URLSearchParams(window.location.search).has('replay')
    if (useGame.getState().onboardingDone && !replay) {
      void navigate({ to: '/terminal', replace: true })
      return
    }
    if (!o.replay) o.reset()
  }, [navigate])

  // Intro: typing lines, keyboard fade-in, then the prompt.
  useEffect(() => {
    if (beat !== 'intro' || noticeOpen) return
    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      if (useOnboarding.getState().beat !== 'intro') return
      const e = now - start
      setElapsed(e)
      if (e >= T_PROMPT) {
        useOnboarding.getState().patch({ beat: 'prompt' })
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [beat, noticeOpen])

  const wake = useCallback((code: string) => {
    if (useLegal.getState().open) return
    // Same frame: light the key before anything else.
    kbRef.current?.flash(code)
    unlockAudio()
    play('click')
    play('thock', { gain: 0.7 })

    const current = useOnboarding.getState().beat
    if (current !== 'intro' && current !== 'prompt') return
    useOnboarding.getState().patch({ beat: 'waking', origin: code })
    play('wake', { gain: 0.9, rate: 1 })
    const el = kbRef.current?.keyElement(code) ?? null
    emitAt(el, 'spark', 28, 1.1)
    emitAt(el, 'ember', 40, 1.2)
    window.setTimeout(() => {
      if (useOnboarding.getState().beat !== 'waking') return
      useOnboarding.getState().patch({ beat: 'awake' })
      play('heartbeat', { gain: 0.8, rate: 1 })
    }, WAKE_MS)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement | null)?.closest?.('[data-presenter],[role="dialog"],input,textarea')) return
      wake(keyCodeOf(e))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wake])

  const onKeyboardPointerDown = (e: ReactPointerEvent) => {
    wake(kbRef.current?.codeFromTarget(e.target) ?? 'Space')
  }

  // The keyboard's AI speaks, then two giant keys rise.
  useEffect(() => {
    if (beat !== 'awake') return
    let count = 0
    let interval = 0
    setAiChars(0)
    const timeout = window.setTimeout(() => {
      interval = window.setInterval(() => {
        count += 1
        setAiChars(count)
        if (count % 3 === 0) play('click', { gain: 0.12 })
        if (count >= AI_LINE.length) {
          window.clearInterval(interval)
          window.setTimeout(() => advanceIf('awake', 'strike-offer'), OFFER_AFTER_AI_MS)
        }
      }, 42)
    }, AI_DELAY_MS)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [beat])

  // After the result: the live leaderboard slides in, then the wallet offer.
  useEffect(() => {
    let t = 0
    if (beat === 'strike-result') t = window.setTimeout(() => advanceIf('strike-result', 'leaderboard'), RESULT_TO_BOARD_MS)
    else if (beat === 'leaderboard') t = window.setTimeout(() => advanceIf('leaderboard', useGame.getState().wallet ? 'arcade-call' : 'connect'), BOARD_TO_CONNECT_MS)
    return () => window.clearTimeout(t)
  }, [beat])

  // A soft tick on every price change while the player watches the price.
  const price = quote?.price
  const prevPrice = useRef<number | null>(null)
  const lastSound = useRef(0)
  useEffect(() => {
    if (price == null) return
    const prev = prevPrice.current
    prevPrice.current = price
    const current = useOnboarding.getState().beat
    if (prev == null || prev === price || (current !== 'awake' && current !== 'strike-offer')) return
    const t = performance.now()
    if (t - lastSound.current > 280) {
      lastSound.current = t
      play('tick', { gain: 0.08, rate: price > prev ? 1.12 : 0.88 })
    }
  }, [price])

  const introComplete = at(beat) >= at('prompt')
  const line1 = introComplete ? LINE1 : typed(LINE1, T_LINE1, T_LINE1_END, elapsed)
  const line2 = introComplete ? LINE2 : typed(LINE2, T_LINE1_END, T_LINE2_END, elapsed)
  const keyboardVisible = introComplete || elapsed >= T_LINE1_END
  const lit = at(beat) >= at('waking')
  const showPrice = at(beat) >= at('awake')
  const tier = at(beat) >= at('strike-live') || strikes > 0 ? 'paragon' : 'standard'
  const showAppBar = wallet != null && at(beat) >= at('identity')
  // From the First Strike on, the intro lines give way so the whole stage fits on one screen.
  const compact = at(beat) >= at('strike-live')
  const down = quote != null && quote.price < quote.prev

  return (
    <div className="min-h-dvh">
      {showAppBar ? (
        <AppBar />
      ) : (
        <div
          lang={capsLang(t('landing:strip'))}
          className="fixed inset-x-0 top-0 z-30 flex items-center justify-center gap-2 border-b border-line bg-ink/85 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-amber-dim backdrop-blur"
        >
          <span>{t('landing:strip')}</span>
          <Info id="landing.prototype" />
        </div>
      )}
      {!showAppBar && gold > 0 && (
        <div data-gold-counter className="fixed right-3 top-10 z-30 flex items-center gap-1.5 rounded-sm border border-amber-dim bg-panel/90 px-2 py-1 text-xs tabular-nums">
          {t('appbar:gold', { amount: fmtAmount(gold, currentLang()) })} <Info id="bar.gold" />
        </div>
      )}

      <main className={`flex flex-col items-center gap-4 px-4 pb-12 ${showAppBar ? 'pt-6' : 'pt-14'}`}>
        {!compact && (
          <section aria-live="polite" className="min-h-[3.6rem] w-full max-w-[980px] text-sm leading-relaxed sm:text-base">
            <p className="glow">
              {line1}
              {beat === 'intro' && line1.length < LINE1.length && <Cursor />}
            </p>
            <p className="glow">
              {line2}
              {line1.length === LINE1.length && !lit && <Cursor />}
            </p>
          </section>
        )}

        <div
          className={`relative w-full transition-[opacity,max-width] duration-[1400ms] ${compact ? 'max-w-[700px]' : 'max-w-[980px]'} ${keyboardVisible ? 'opacity-100' : 'opacity-0'}`}
        >
          <div
            className={`mb-3 flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-4 py-2 transition-all duration-700 ${
              showPrice ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
            }`}
          >
            {/* KAYNAK IZI: the price's source trace (Binance public market data, read by the game server). */}
            <span className="flex flex-col items-start gap-1">
              <span className="text-[11px] tracking-[0.2em] text-amber-dim">BTC / USDT</span>
              <TraceCode code="FKEZ4MKK" className="-ml-0.5 justify-start" />
            </span>
            <span className={`text-lg font-bold tabular-nums transition-colors sm:text-2xl ${down ? 'text-ember' : 'text-data'}`}>
              {quote ? `$${fmtPrice(quote.price, currentLang())}` : '—'}
            </span>
            <span className="flex items-center gap-2">
              <SymbolStatusBadge symbol={BTC} />
              <Info id="landing.price" />
            </span>
          </div>

          <div className="relative" onPointerDown={onKeyboardPointerDown}>
            <KeyboardArt ref={kbRef} tier={tier} awake={lit} origin={origin} />
          </div>
          <div className="absolute -right-1 bottom-1">
            <Info id="landing.keyboard" />
          </div>
        </div>

        <div className={`relative z-10 flex w-full max-w-[980px] flex-col items-center gap-3 ${beat === 'strike-offer' ? 'sm:-mt-12' : ''}`}>
          {beat === 'prompt' && (
            <span lang={capsLang(coarse ? t('landing:prompt.tap') : t('landing:prompt.press'))} className="animate-pulse-amber text-xs uppercase tracking-[0.3em] sm:text-sm">
              {coarse ? t('landing:prompt.tap') : t('landing:prompt.press')}
            </span>
          )}
          {beat === 'awake' && aiChars > 0 && (
            <p className="flex w-full items-start gap-3 text-sm text-data sm:text-base">
              <span className="mt-0.5 shrink-0 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data-dim">SK·AI</span>
              <span>
                {AI_LINE.slice(0, aiChars)}
                {aiChars < AI_LINE.length && <Cursor />}
              </span>
              <Info id="landing.ai" className="mt-1" />
            </p>
          )}
          <StrikeStage kbRef={kbRef} />
          <ConnectStage />
          <ArcadeStage kbRef={kbRef} />
        </div>
      </main>

      <LeaderboardSlide />
    </div>
  )
}
