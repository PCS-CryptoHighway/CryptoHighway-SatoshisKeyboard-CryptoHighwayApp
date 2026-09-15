import { Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { ParticleLayer } from '../../fx/particles'
import { PresenterPanel } from '../../presenter/PresenterPanel'
import { useGameEngine } from '../../store/engine'
import { useGame } from '../../store/store'
import { CutoffCinematic } from '../fx/CutoffCinematic'
import { Toasts } from '../fx/Toasts'
import { InfoSheetHost } from '../info/InfoSheetHost'

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

export function RootLayout() {
  useGameEngine()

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
      <CutoffCinematic />
      <InfoSheetHost />
      <PresenterPanel />
    </div>
  )
}
