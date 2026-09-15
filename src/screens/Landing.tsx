import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../components/keyboard/KeyboardArt'
import { fmtPrice } from '../core/format'
import { play, unlockAudio } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { subscribePrice, type FeedStatus } from '../sim/prices'

const LINE1 = '> 2009. Satoshi wrote Bitcoin on this keyboard.'
const LINE2 = '> Then it went dark.'
const AI_LINE = "I've been asleep since 2009. The market is live. Want to feel it?"

// Beat timings from the plan's first-60-seconds table (ms from page load).
const T_LINE1 = 300
const T_LINE1_END = 2500
const T_LINE2_END = 3700
const T_PROMPT = 4000
const WAKE_MS = 900
const AI_DELAY_MS = 1000

type Phase = 'intro' | 'prompt' | 'waking' | 'awake'
type Tick = { price: number; status: FeedStatus; dir: 'up' | 'down' | 'flat' }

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

function Cursor() {
  return <span aria-hidden="true" className="ml-0.5 inline-block h-[1em] w-[0.55em] translate-y-[2px] animate-blink bg-amber" />
}

function StatusBadge({ status }: { status: FeedStatus }) {
  if (status === 'live') {
    return (
      <span className="flex items-center gap-1.5 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
        LIVE
      </span>
    )
  }
  if (status === 'sim') {
    return <span className="rounded-sm border border-amber-faint px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-dim">SIM</span>
  }
  return <span className="px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-faint">…</span>
}

export function Landing() {
  const kbRef = useRef<KeyboardApi>(null)
  const phaseRef = useRef<Phase>('intro')
  const tickRef = useRef<Tick>({ price: 0, status: 'connecting', dir: 'flat' })
  const [phase, setPhase] = useState<Phase>('intro')
  const [elapsed, setElapsed] = useState(0)
  const [origin, setOrigin] = useState<string | null>(null)
  const [tick, setTick] = useState<Tick>(tickRef.current)
  const [aiChars, setAiChars] = useState(0)
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  // Intro: typing lines, keyboard fade-in, then the prompt.
  useEffect(() => {
    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      const e = now - start
      if (phaseRef.current !== 'intro') return
      setElapsed(e)
      if (e >= T_PROMPT) {
        phaseRef.current = 'prompt'
        setPhase('prompt')
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const wake = useCallback((code: string) => {
    // Same frame: light the key before anything else.
    kbRef.current?.flash(code)
    unlockAudio()
    play('click')
    play('thock', { gain: 0.7 })

    if (phaseRef.current === 'waking' || phaseRef.current === 'awake') return
    phaseRef.current = 'waking'
    setElapsed(T_PROMPT + 1)
    setOrigin(code)
    setPhase('waking')
    play('wake', { gain: 0.9, rate: 1 })
    const el = kbRef.current?.keyElement(code) ?? null
    emitAt(el, 'spark', 28, 1.1)
    emitAt(el, 'ember', 40, 1.2)
    window.setTimeout(() => {
      phaseRef.current = 'awake'
      setPhase('awake')
      play('heartbeat', { gain: 0.8, rate: 1 })
    }, WAKE_MS)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement | null)?.closest?.('[data-presenter],[role="dialog"]')) return
      wake(keyCodeOf(e))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wake])

  const onKeyboardPointerDown = (e: ReactPointerEvent) => {
    wake(kbRef.current?.codeFromTarget(e.target) ?? 'Space')
  }

  // Live BTC price once the keyboard is awake. Coalesced to one render per frame.
  useEffect(() => {
    if (phase !== 'awake') return
    let pending: { price: number; status: FeedStatus } | null = null
    let raf = 0
    let lastSound = 0
    const flush = () => {
      raf = 0
      if (!pending) return
      const prev = tickRef.current
      const dir = pending.price > prev.price ? 'up' : pending.price < prev.price ? 'down' : prev.dir
      const next: Tick = { price: pending.price, status: pending.status, dir: prev.price === 0 ? 'flat' : dir }
      tickRef.current = next
      setTick(next)
      const now = performance.now()
      if (prev.price !== 0 && now - lastSound > 280) {
        lastSound = now
        play('tick', { gain: 0.08, rate: dir === 'up' ? 1.12 : 0.88 })
      }
    }
    const unsubscribe = subscribePrice('BTCUSDT', (t) => {
      pending = { price: t.price, status: t.status }
      if (!raf) raf = requestAnimationFrame(flush)
    })
    return () => {
      unsubscribe()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [phase])

  // The keyboard's AI speaks.
  useEffect(() => {
    if (phase !== 'awake') return
    let count = 0
    let interval = 0
    const timeout = window.setTimeout(() => {
      interval = window.setInterval(() => {
        count += 1
        setAiChars(count)
        if (count % 3 === 0) play('click', { gain: 0.12 })
        if (count >= AI_LINE.length) window.clearInterval(interval)
      }, 42)
    }, AI_DELAY_MS)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [phase])

  const line1 = typed(LINE1, T_LINE1, T_LINE1_END, elapsed)
  const line2 = typed(LINE2, T_LINE1_END, T_LINE2_END, elapsed)
  const keyboardVisible = elapsed >= T_LINE1_END
  const lit = phase === 'waking' || phase === 'awake'
  const priceLive = () => {
    const t = tickRef.current
    return [
      ['Price', t.price > 0 ? `$${fmtPrice(t.price)}` : '—'],
      ['Status', t.status.toUpperCase()],
      ['Stream', 'btcusdt@aggTrade'],
    ] as Array<[string, string]>
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-4 pb-10 pt-14">
      <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-center gap-2 border-b border-line bg-ink/85 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-amber-dim backdrop-blur">
        <span>Prototype · no blockchain · no real money · demo data</span>
        <Info id="landing.prototype" />
      </div>

      <section aria-live="polite" className="min-h-[3.6rem] w-full max-w-[980px] text-sm leading-relaxed sm:text-base">
        <p className="glow">
          {line1}
          {phase === 'intro' && line1.length < LINE1.length && <Cursor />}
        </p>
        <p className="glow">
          {line2}
          {line1.length === LINE1.length && !lit && <Cursor />}
        </p>
      </section>

      <div className={`relative w-full max-w-[980px] transition-opacity duration-[1400ms] ${keyboardVisible ? 'opacity-100' : 'opacity-0'}`}>
        <div
          className={`mb-3 flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-4 py-2 transition-all duration-700 ${
            phase === 'awake' ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
          }`}
        >
          <span className="text-[11px] tracking-[0.2em] text-amber-dim">BTC / USDT</span>
          <span className={`text-lg font-bold tabular-nums transition-colors sm:text-2xl ${tick.dir === 'down' ? 'text-ember' : 'text-data'}`}>
            {tick.price > 0 ? `$${fmtPrice(tick.price)}` : '—'}
          </span>
          <span className="flex items-center gap-2">
            <StatusBadge status={tick.status} />
            <Info id="landing.price" live={priceLive} />
          </span>
        </div>

        <div className="relative" onPointerDown={onKeyboardPointerDown}>
          <KeyboardArt ref={kbRef} tier="standard" awake={lit} origin={origin} />
        </div>
        <div className="absolute -right-1 bottom-1">
          <Info id="landing.keyboard" />
        </div>
      </div>

      <div className="h-6 text-center text-xs uppercase tracking-[0.3em] sm:text-sm">
        {phase === 'prompt' && <span className="animate-pulse-amber">{coarse ? 'Tap the keyboard' : 'Press any key to wake it'}</span>}
      </div>

      <div className="min-h-[3rem] w-full max-w-[980px]">
        {phase === 'awake' && aiChars > 0 && (
          <p className="flex items-start gap-3 text-sm text-data sm:text-base">
            <span className="mt-0.5 shrink-0 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data-dim">SK·AI</span>
            <span>
              {AI_LINE.slice(0, aiChars)}
              {aiChars < AI_LINE.length && <Cursor />}
            </span>
            <Info id="landing.ai" className="mt-1" />
          </p>
        )}
      </div>
    </main>
  )
}
