import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { ParticleLayer } from '../../fx/particles'
import { PresenterPanel } from '../../presenter/PresenterPanel'
import { useGameEngine } from '../../store/engine'
import { useGame } from '../../store/store'
import { CutoffCinematic } from '../fx/CutoffCinematic'
import { ManipShowOverlay } from '../fx/ManipShowOverlay'
import { StreakToaster } from '../fx/StreakToaster'
import { ThroneCinematic } from '../fx/ThroneCinematic'
import { Toasts } from '../fx/Toasts'
import { TrialEndCinematic } from '../fx/TrialEndCinematic'
import { TrialUnlockCinematic } from '../fx/TrialUnlockCinematic'
import { InfoSheetHost } from '../info/InfoSheetHost'

// Pages the first 30 minutes checks off when you open them.
const VISITS: Record<string, string> = { '/leaderboards': 'boards', '/legend': 'legend', '/council': 'council', '/hall': 'hall', '/vote': 'vote' }

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

export function RootLayout() {
  useGameEngine()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    const key = VISITS[pathname]
    if (key) useGame.getState().markVisited(key)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      // Option+Shift+D opens the hidden presenter panel.
      if (e.altKey && e.shiftKey && e.code === 'KeyD') {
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
    if (new URLSearchParams(window.location.search).get('presenter') === '1') {
      useGame.setState({ presenterOpen: true })
    }
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="crt relative min-h-full overflow-x-clip">
      <Outlet />
      <ParticleLayer />
      <Toasts />
      <StreakToaster />
      <CutoffCinematic />
      <TrialUnlockCinematic />
      <TrialEndCinematic />
      <ThroneCinematic />
      <ManipShowOverlay />
      <InfoSheetHost />
      <PresenterPanel />
    </div>
  )
}
