import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Info } from '../../components/info/Info'
import { AppBar } from '../../components/layout/AppBar'
import { AccountGate } from '../../components/wallet/AccountGate'
import { fmtDuration, fmtInt } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { useTranslation } from '../../i18n'
import { LOGO_URL } from './assets'
import { playSfx, unlockBtcFallAudio } from './audio'
import type { BtcFallFinish, BtcFallStart } from '../../api/m4'
import { useSession } from '../../api/session'
import { whyKey, type M4Answer, type M4Fail } from '../../store/sunucu/m4'
import { BtcFallEngine, type EngineEvent } from './engine'
import { startServerRun, submitRun } from './gonderim'
import { verifyLedger, type LedgerVerdict } from './ledger'
import { BtcFallRenderer } from './render'
import { POWERS, TIERS, WORLD, easeOutExpo, layoutFor, tierPoints, tierSpec, type Tier } from './rules'
import { bestScore, loadRuns, saveRun, type StoredRun } from './storage'
import { currentLang } from '../../i18n/lang'
import { fmtAgoT } from '../../i18n/ago'

// The phone the original shipped on. The box keeps exactly this aspect on every screen: it is
// as tall as the viewport allows and letterboxed sideways, so the walls stand where the
// original's did and nothing gets wider or easier (DERSLER KARAR 10).
const PHONE_ASPECT = 393 / 852
const MIN_H = 360
const NUDGE_UNITS = 0.15

type Perf = { fps: number; p95Ms: number }

type OverInfo = { reason: 'sensor' | 'out'; score: number; verdict: LedgerVerdict }

function newSeed(): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
  return `device:${id}`
}

function Logo({ tier, className = '' }: { tier: Tier; className?: string }) {
  const { t } = useTranslation('btcfall')
  return <img src={LOGO_URL[tierSpec(tier).logo]} alt={t('hud.tier', { n: tier })} className={className} draggable={false} />
}

export function BtcFall() {
  const { t } = useTranslation('btcfall')
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<BtcFallEngine | null>(null)
  const rendererRef = useRef<BtcFallRenderer | null>(null)
  const [phase, setPhase] = useState<'idle' | 'live' | 'over'>('idle')
  const [score, setScore] = useState(0)
  const [shown, setShown] = useState(0)
  const [nextTier, setNextTier] = useState<Tier | null>(null)
  const [highest, setHighest] = useState<Tier>(1)
  const [merges, setMerges] = useState(0)
  const [drops, setDrops] = useState(0)
  const [over, setOver] = useState<OverInfo | null>(null)
  const [runs, setRuns] = useState<StoredRun[]>(() => loadRuns())
  const colRef = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [perf, setPerf] = useState<Perf>({ fps: 0, p95Ms: 0 })
  const now = useClockNow(1000)
  const best = useMemo(() => bestScore(runs), [runs])
  // W8: a signed-in player's run is the game server's (its seed, its power stock, its count of the ledger).
  const signedIn = useSession((s) => s.uid != null)
  const serverRunRef = useRef<BtcFallStart | null>(null)
  const [asking, setAsking] = useState(false)
  const [served, setServed] = useState<{ kind: 'sending' } | { kind: 'done'; res: BtcFallFinish } | { kind: 'unsent'; fail: M4Fail } | { kind: 'local'; note: M4Fail | null } | null>(null)
  const countRef = useRef({ from: 0, to: 0, t0: 0 })

  // Canvas size in CSS pixels: the phone aspect, as tall as fits below the box's top edge.
  const fit = useCallback(() => {
    const col = colRef.current
    const wrap = wrapRef.current
    if (!col || !wrap) return { w: 0, h: 0 }
    const colW = col.clientWidth
    const room = Math.max(MIN_H, window.innerHeight - wrap.getBoundingClientRect().top - 12)
    const w = Math.min(colW, room * PHONE_ASPECT)
    return { w: Math.round(w), h: Math.round(w / PHONE_ASPECT) }
  }, [])

  // Between runs the box follows the window; during a run it stays put (Unity fits once at Start).
  useEffect(() => {
    const col = colRef.current
    if (!col) return
    const refit = () => {
      if (!engineRef.current || engineRef.current.phase !== 'live') setSize(fit())
    }
    refit()
    const ro = new ResizeObserver(refit)
    ro.observe(col)
    window.addEventListener('resize', refit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', refit)
    }
  }, [fit])

  // Keep the drawing buffer at device pixels for the CSS box.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.w === 0) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(size.w * dpr)
    canvas.height = Math.round(size.h * dpr)
  }, [size])

  const start = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas || asking) return
    void unlockBtcFallAudio()
    setAsking(true)
    const server: M4Answer<BtcFallStart> | null = await startServerRun()
    setAsking(false)
    serverRunRef.current = server?.ok ? server.data : null
    setServed(server?.ok ? null : { kind: 'local', note: server && !server.ok ? server : null })
    setSize(fit())
    const engine = server?.ok
      ? new BtcFallEngine(server.data.seed, layoutFor(PHONE_ASPECT), Date.now(), server.data.stock)
      : new BtcFallEngine(newSeed(), layoutFor(PHONE_ASPECT), Date.now())
    engineRef.current = engine
    rendererRef.current ??= new BtcFallRenderer(canvas)
    engine.start()
    setPhase('live')
    setScore(0)
    setShown(0)
    countRef.current = { from: 0, to: 0, t0: 0 }
    setHighest(1)
    setMerges(0)
    setDrops(0)
    setOver(null)
    setNextTier(engine.snapshot().nextTier)
  }, [fit, asking])

  const worldPoint = useCallback((e: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const halfH = WORLD.halfHeight
    const halfW = halfH * (rect.width / rect.height)
    return {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2 * halfW,
      y: WORLD.cameraY + (0.5 - (e.clientY - rect.top) / rect.height) * 2 * halfH,
    }
  }, [])

  // Main loop: fixed-step engine, events to sound/particles/HUD, one draw per frame.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let raf = 0
    let last = performance.now()
    const frames: number[] = []
    let perfAt = last
    const loop = (tNow: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (tNow - last) / 1000)
      last = tNow
      const engine = engineRef.current
      const renderer = rendererRef.current
      if (!engine || !renderer || document.hidden) return
      engine.advance(dt)
      for (const ev of engine.drain()) handle(ev, engine, renderer)
      renderer.draw(engine, dt)
      // Score count-up (GameHud: 0.5 s OutExpo).
      const c = countRef.current
      if (c.from !== c.to) {
        const k = Math.min(1, (tNow - c.t0) / 500)
        const v = Math.round(c.from + (c.to - c.from) * easeOutExpo(k))
        setShown(v)
        if (k >= 1) c.from = c.to
      }
      frames.push(dt * 1000)
      if (tNow - perfAt >= 1000) {
        const sorted = [...frames].sort((a, b) => a - b)
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0
        const fps = frames.length / ((tNow - perfAt) / 1000)
        const next = { fps: Math.round(fps), p95Ms: Math.round(p95 * 10) / 10 }
        setPerf(next)
        ;(window as unknown as { __btcfallPerf?: Perf & { bodies: number } }).__btcfallPerf = { ...next, bodies: engine.bodies.length }
        frames.length = 0
        perfAt = tNow
      }
    }
    const handle = (ev: EngineEvent, engine: BtcFallEngine, renderer: BtcFallRenderer) => {
      switch (ev.type) {
        case 'spawn':
          playSfx('spawn', { minGapMs: 50, gain: 0.5 })
          setNextTier(engine.snapshot().nextTier)
          break
        case 'drop':
          playSfx('drop', { minGapMs: 50, gain: 0.7 })
          setDrops(engine.drops)
          break
        case 'collision':
          playSfx('collision', { minGapMs: 40, gain: Math.min(1, ev.speed / 12) })
          break
        case 'merge':
          playSfx('merge', { minGapMs: 30 })
          renderer.burst(ev.tier, ev.x, ev.y)
          setMerges(engine.merges)
          setHighest(engine.highest)
          break
        case 'burst':
          renderer.burst(ev.tier, ev.x, ev.y)
          break
        case 'score': {
          renderer.float(ev.x, ev.y, ev.delta)
          playSfx('score', { minGapMs: 50, gain: 0.5 })
          setScore(ev.total)
          const c = countRef.current
          countRef.current = { from: c.from === c.to ? c.from : Math.round(c.from + (c.to - c.from) * 0.5), to: ev.total, t0: performance.now() }
          break
        }
        case 'over': {
          const verdict = verifyLedger(engine.ledger, { wallMs: Date.now() - engine.ledger.startedAt })
          const run = serverRunRef.current
          if (run && run.seed === engine.seed) {
            serverRunRef.current = null
            setServed({ kind: 'sending' })
            void submitRun(run.id, engine.ledger, engine.layout).then((r) => setServed(r.ok ? { kind: 'done', res: r.data } : { kind: 'unsent', fail: r }))
          }
          setPhase('over')
          setOver({ reason: ev.reason, score: engine.score, verdict })
          setRuns(
            saveRun({
              id: engine.seed,
              seed: engine.seed,
              startedAt: engine.ledger.startedAt,
              durationMs: Math.round(engine.timeS * 1000),
              score: engine.score,
              merges: engine.merges,
              drops: engine.drops,
              highest: engine.highest,
              ledgerOk: verdict.ok,
              ledger: engine.ledger,
            }),
          )
          break
        }
      }
    }
    raf = requestAnimationFrame(loop)
    const onVis = () => {
      last = performance.now()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Keyboard: arrows aim, Space or ArrowDown drops (a web addition; touch stays as the original).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const engine = engineRef.current
      if (!engine || engine.phase !== 'live') return
      if (e.key === 'ArrowLeft') engine.nudge(-NUDGE_UNITS)
      else if (e.key === 'ArrowRight') engine.nudge(NUDGE_UNITS)
      else if (e.key === ' ' || e.key === 'ArrowDown') engine.drop()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current
    const p = worldPoint(e)
    if (!engine || !p || engine.phase !== 'live') return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (engine.snapshot().selecting) {
      engine.selectAt(p.x, p.y)
      return
    }
    engine.pointerAt(p.x)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current
    if (!engine || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const p = worldPoint(e)
    if (p) engine.pointerAt(p.x)
  }
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    engine?.pointerUp()
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('kicker')}
            </p>
            <h1 className="flex items-center gap-2 font-forge text-3xl font-bold text-amber sm:text-4xl">
              {t('title')}
              <Info id="btcfall.page" />
            </h1>
            {!signedIn && (
              // Not signed in is the account state, never OFFLINE (DERSLER KARAR 93): a sentence, so a line, not a tag.
              <AccountGate line={t('status.offline')} title={t('status.offlineNote')} framed={false} className="mt-1 text-xs" />
            )}
          </div>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section ref={colRef} className="rounded-lg border border-line bg-panel p-3">
            <div
              ref={wrapRef}
              className="relative mx-auto touch-none select-none overflow-hidden rounded-lg border-2 border-amber-dim bg-ink"
              style={{ width: size.w || undefined, height: size.h || undefined, aspectRatio: `${PHONE_ASPECT}` }}
            >
              <canvas
                ref={canvasRef}
                className="block h-full w-full font-mono"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                aria-label={t('title')}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] grid grid-cols-3 gap-2 bg-gradient-to-b from-ink/80 to-transparent px-2.5 pt-2 pb-4 text-xs">
                <div>
                  <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
                    {t('hud.score')}
                    <Info id="btcfall.score" className="pointer-events-auto" />
                  </p>
                  <p className="text-xl font-bold tabular-nums leading-tight text-amber">{fmtInt(shown, currentLang())}</p>
                  <p className="text-[10px] tabular-nums text-amber-dim">
                    {t('hud.merges')} {fmtInt(merges, currentLang())} · {t('hud.drops')} {fmtInt(drops, currentLang())}
                  </p>
                </div>
                <div className="text-center">
                  <p className="flex items-center justify-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
                    {t('hud.next')}
                    <Info id="btcfall.tiers" className="pointer-events-auto" />
                  </p>
                  <div className="mt-0.5 flex items-center justify-center gap-1.5">
                    <div className="h-7 w-7 shrink-0">{nextTier && phase === 'live' && <Logo tier={nextTier} className="h-7 w-7" />}</div>
                    <span className="text-[10px] tabular-nums text-amber-dim">{nextTier && phase === 'live' ? t('hud.tier', { n: nextTier }) : '—'}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('hud.best')}</p>
                  <p className="text-xl font-bold tabular-nums leading-tight text-amber">{fmtInt(Math.max(best, score), currentLang())}</p>
                  <p className="text-[10px] tabular-nums text-amber-dim">{t('hud.tier', { n: highest })}</p>
                </div>
              </div>
              {phase === 'idle' && (
                <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-2 bg-ink/90 p-4 text-center">
                  <p className="font-forge text-2xl font-bold text-amber">{t('title')}</p>
                  <p className="max-w-[34ch] text-xs text-amber/85">{t('start.hint')}</p>
                  <button type="button" disabled={asking} onPointerDown={() => void start()} className="pressable mt-1 rounded-md bg-amber px-5 py-2 font-bold tracking-[0.15em] text-ink disabled:opacity-50">
                    {t('start.button')}
                  </button>
                  <p className="max-w-[36ch] text-[10px] text-amber-dim">{asking ? t('server.connecting') : signedIn ? t('server.preview') : t('status.offlineNote')}</p>
                </div>
              )}
              {phase === 'over' && over && (
                <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-2 bg-ink/90 p-4 text-center">
                  <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
                    {t('over.title')}
                    <Info id="btcfall.gameover" />
                  </p>
                  <p className="text-xs text-amber/85">{over.reason === 'sensor' ? t('over.sensor') : t('over.out')}</p>
                  <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('over.score')}</p>
                  <p className="font-forge text-4xl font-bold text-amber">{fmtInt(over.score, currentLang())}</p>
                  <p className="max-w-[36ch] text-[11px] text-amber-dim">
                    {over.verdict.ok ? t('over.ledgerOk', { merges: over.verdict.merges, drops: over.verdict.drops }) : t('over.ledgerBad', { reason: over.verdict.reason })}
                  </p>
                  <p className={`max-w-[36ch] text-[11px] ${served?.kind === 'unsent' || (served?.kind === 'done' && !served.res.valid) ? 'text-ember' : 'text-amber-faint'}`}>
                    {served?.kind === 'sending'
                      ? t('server.sending')
                      : served?.kind === 'done'
                        ? served.res.valid
                          ? t('server.counted', { score: fmtInt(served.res.serverScore ?? 0, currentLang()) })
                          : t('server.void', { reason: served.res.voidReason ?? '—' })
                        : served?.kind === 'unsent'
                          ? t('server.notSent', { why: t(whyKey(served.fail)) })
                          : served?.kind === 'local' && served.note
                            ? t('server.notSent', { why: t(whyKey(served.note)) })
                            : t('status.offlineNote')}
                  </p>
                  <button type="button" disabled={asking || served?.kind === 'sending'} onPointerDown={() => void start()} className="pressable mt-1 rounded-md bg-amber px-5 py-2 font-bold tracking-[0.15em] text-ink disabled:opacity-50">
                    {t('over.again')}
                  </button>
                </div>
              )}
            </div>
            <p className="mx-auto mt-3 max-w-[520px] text-sm text-amber/85">{t('lead')}</p>
            <div className="mx-auto mt-3 max-w-[520px] rounded-md border border-line px-2 py-1.5 text-[11px]">
              <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('powers.title')}
                <Info id="btcfall.powers" />
              </p>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums sm:grid-cols-4">
                {POWERS.map((p) => (
                  <li key={p.id} className="min-w-0">
                    <p className="truncate font-bold text-amber">{t(`powers.${p.id}`)}</p>
                    <p className="truncate text-amber-dim">{t(`powers.${p.id}.what`)}</p>
                    <p className="text-[10px] text-amber-faint">{t('powers.stock', { n: '—' })}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] text-amber-faint">{t('powers.stockNote')}</p>
            </div>
            {import.meta.env.DEV && (
              <p className="mx-auto mt-1 max-w-[520px] text-[10px] tabular-nums text-amber-faint">
                {t('perf.fps', { fps: perf.fps })} · {t('perf.frame', { ms: perf.p95Ms })}
              </p>
            )}
          </section>

          <aside className="space-y-3">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('ladder.title')}
                <Info id="btcfall.tiers" />
              </p>
              <ul className="space-y-1 tabular-nums">
                {TIERS.map((spec) => (
                  <li key={spec.tier} className={`flex items-center gap-2 rounded-sm px-1 py-0.5 ${spec.tier <= highest ? 'text-amber' : 'text-amber-dim'}`}>
                    <span className="w-4 text-right font-bold">{spec.tier}</span>
                    <Logo tier={spec.tier} className="h-6 w-6 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{t('hud.tier', { n: spec.tier })}</span>
                    <span className="w-14 text-right">{spec.tier === 1 ? '—' : `+${fmtInt(tierPoints(spec.tier), currentLang())}`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[10px] text-amber-faint">
                {t('ladder.points')} · 9 = {t('ladder.top')}
              </p>
            </section>
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">{t('runs.title')}</p>
              {runs.length === 0 ? (
                <p className="text-amber-dim">{t('runs.empty')}</p>
              ) : (
                <ul className="space-y-1 tabular-nums">
                  {runs.map((r) => (
                    <li key={r.id} className="flex items-center gap-2">
                      <Logo tier={r.highest} className="h-5 w-5 shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-amber-dim">{t('hud.tier', { n: r.highest })}</span>
                      <span className="text-amber">{fmtInt(r.score, currentLang())}</span>
                      <span className="w-14 text-right text-amber-dim">{fmtDuration(r.durationMs)}</span>
                      <span className="w-14 text-right text-amber-faint">{t('runs.ago', { ago: fmtAgoT(now - r.startedAt) })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}
