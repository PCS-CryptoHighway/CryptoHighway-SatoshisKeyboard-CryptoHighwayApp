import { Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useGame } from '../../store/store'
import { ParticleLayer } from '../../fx/particles'
import { InfoSheetHost } from '../info/InfoSheetHost'
import { PresenterPanel } from '../../presenter/PresenterPanel'

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

export function RootLayout() {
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
    <div className="crt relative min-h-full overflow-hidden">
      <Outlet />
      <ParticleLayer />
      <InfoSheetHost />
      <PresenterPanel />
    </div>
  )
}
