import { Outlet, useRouterState } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import type { InfoId } from '../../content/info'
import { ParticleLayer } from '../../fx/particles'
import { useAgentEngine } from '../../store/agentRuntime'
import { useGameEngine } from '../../store/engine'
import { useGame } from '../../store/store'
import { RealTxSheet } from '../agent/RealTxSheet'
import { CutoffCinematic } from '../fx/CutoffCinematic'
import { ManipShowOverlay } from '../fx/ManipShowOverlay'
import { NewVersionToast } from '../fx/NewVersionToast'
import { StreakToaster } from '../fx/StreakToaster'
import { ThroneCinematic } from '../fx/ThroneCinematic'
import { Toasts } from '../fx/Toasts'
import { TrialEndCinematic } from '../fx/TrialEndCinematic'
import { TrialUnlockCinematic } from '../fx/TrialUnlockCinematic'
import { InfoSheetHost } from '../info/InfoSheetHost'
import { DisclaimerOverlay } from '../legal/DisclaimerOverlay'
import { useInfoSheet } from '../info/infoStore'
import { ROOT_SCENE } from '../kaynak-izi/TraceCode'
import { TraceLayer } from '../kaynak-izi/TraceLayer'

// The presenter panel is a builder's tool until the admin role arrives (W3): dev builds only.
// In a production build this branch is dead code, so the panel's chunk is never emitted or fetched.
const PresenterPanel = import.meta.env.DEV ? lazy(() => import('../../presenter/PresenterPanel').then((m) => ({ default: m.PresenterPanel }))) : null

// Pages the first 30 minutes checks off when you open them.
const VISITS: Record<string, string> = { '/leaderboards': 'boards', '/legend': 'legend', '/council': 'council', '/hall': 'hall', '/vote': 'vote' }
const LONG_PRESS_MS = 450

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

// The i closest to the finger, in the nearest container that has one.
function nearestInfo(target: HTMLElement, x: number, y: number): string | null {
  let node: HTMLElement | null = target
  for (let depth = 0; node && depth < 7; depth++, node = node.parentElement) {
    const found = [...node.querySelectorAll<HTMLElement>('[data-info-id]')]
    if (found.length === 0) continue
    let best: HTMLElement | null = null
    let bestDistance = Infinity
    for (const el of found) {
      const r = el.getBoundingClientRect()
      const distance = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y)
      if (distance < bestDistance) {
        best = el
        bestDistance = distance
      }
    }
    return best?.dataset.infoId ?? null
  }
  return null
}

export function RootLayout() {
  useGameEngine()
  useAgentEngine()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    const key = VISITS[pathname]
    if (key) useGame.getState().markVisited(key)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      // Option+Shift+D opens the hidden presenter panel.
      if (PresenterPanel && e.altKey && e.shiftKey && e.code === 'KeyD') {
        e.preventDefault()
        useGame.getState().togglePresenter()
        return
      }
      // "?" shows every info button on screen.
      if (e.key === '?') {
        useGame.getState().toggleInfoMode()
      }
    }
    window.addEventListener('keydown', onKey)
    if (PresenterPanel && new URLSearchParams(window.location.search).get('presenter') === '1') {
      useGame.setState({ presenterOpen: true })
    }
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Touch: press and hold anything for 450 ms to open the sheet of the nearest i. Game areas opt out with data-no-info-press.
  useEffect(() => {
    let timer: number | null = null
    let start: { x: number; y: number } | null = null
    const cancel = () => {
      if (timer != null) window.clearTimeout(timer)
      timer = null
      start = null
    }
    const onDown = (e: PointerEvent) => {
      cancel()
      if (e.pointerType !== 'touch') return
      const target = e.target as HTMLElement | null
      if (!target || isTyping(target) || target.closest('[data-info-id], [data-no-info-press], [data-long-press-info]')) return
      const origin = { x: e.clientX, y: e.clientY }
      start = origin
      timer = window.setTimeout(() => {
        timer = null
        const id = nearestInfo(target, origin.x, origin.y)
        if (!id) return
        navigator.vibrate?.(12)
        useInfoSheet.getState().open(id as InfoId)
      }, LONG_PRESS_MS)
    }
    const onMove = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel()
    }
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', cancel)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('scroll', cancel, true)
    return () => {
      cancel()
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', cancel)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('scroll', cancel, true)
    }
  }, [])

  return (
    // Reduced motion is the player's own setting: motion animations follow it, like the CSS ones do.
    <MotionConfig reducedMotion="user">
      <div className="crt relative min-h-full overflow-x-clip">
        <Outlet />
        <ParticleLayer />
        <Toasts />
        <StreakToaster />
        <NewVersionToast />
        <CutoffCinematic />
        <TrialUnlockCinematic />
        <TrialEndCinematic />
        <ThroneCinematic />
        <ManipShowOverlay />
        <RealTxSheet />
        <InfoSheetHost />
        {/* The first-launch notice draws over everything, the info sheet included (iOS, RN). */}
        <DisclaimerOverlay />
        {/* The page's source-trace bubbles (KAYNAK IZI); the info sheet draws its own. */}
        <TraceLayer scene={ROOT_SCENE} />
        {PresenterPanel && (
          <Suspense fallback={null}>
            <PresenterPanel />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  )
}
