import { useRouterState } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useInfoSheet } from '../info/infoStore'
import { useTranslation } from '../../i18n'
import { BUILD_SHA, VERSION_POLL_MS, VERSION_URL, isBusy, isNewVersion, offerHeld, servedSha } from '../../core/version'
import { useRealTx } from '../../store/realTx'
import { useGame } from '../../store/store'

const BUSY_RECHECK_MS = 2_000

function overlayOpen(): boolean {
  const g = useGame.getState()
  return !!(g.cutoffShow || g.trialUnlockShow || g.trialEndShow || g.throneShow || g.manipShow || useRealTx.getState().tx || useInfoSheet.getState().openId)
}

function livePlay(): boolean {
  const { lfa, arena } = useGame.getState()
  return !!(lfa.focus || arena.duel || (arena.royale && !arena.royale.finished))
}

function typing(): boolean {
  const el = document.activeElement as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

// A newer build is on the server: offer a reload, only while the player is idle. Never reloads by itself.
export function NewVersionToast() {
  const { t } = useTranslation('fx')
  const screen = useRouterState({ select: (s) => s.location.pathname })
  const [waiting, setWaiting] = useState<string | null>(null) // newer sha found, not shown yet
  const [offered, setOffered] = useState<string | null>(null)
  const [held, setHeld] = useState(false)
  const dismissed = useRef<string | null>(null)
  const input = useRef({ at: Date.now(), down: false })
  const screenRef = useRef(screen)
  screenRef.current = screen

  // Poll version.json: every minute and whenever the tab comes back. Offline or odd bodies say nothing.
  useEffect(() => {
    if (BUILD_SHA === 'dev') return
    let stopped = false
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const res = await fetch(VERSION_URL, { cache: 'no-store', headers: { Accept: 'application/json' } })
        if (!res.ok || stopped) return
        const sha = servedSha(await res.json())
        if (sha && isNewVersion(BUILD_SHA, sha) && sha !== dismissed.current) setWaiting(sha)
      } catch {
        // No answer is not news.
      }
    }
    const onVisible = () => void check()
    const timer = window.setInterval(onVisible, VERSION_POLL_MS)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    void check()
    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])

  useEffect(() => {
    const touch = () => (input.current.at = Date.now())
    const down = () => {
      input.current = { at: Date.now(), down: true }
    }
    const up = () => {
      input.current = { at: Date.now(), down: false }
    }
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    window.addEventListener('keydown', touch)
    window.addEventListener('wheel', touch, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', touch)
      window.removeEventListener('wheel', touch)
    }
  }, [])

  // Hold the offer until nothing is in progress.
  useEffect(() => {
    if (!waiting || waiting === offered) return
    const tryOffer = () => {
      const busy = isBusy({
        screen: screenRef.current,
        overlay: overlayOpen(),
        livePlay: livePlay(),
        typing: typing(),
        pointerDown: input.current.down,
        lastInputAt: input.current.at,
        now: Date.now(),
      })
      if (!busy) setOffered(waiting)
    }
    tryOffer()
    const timer = window.setInterval(tryOffer, BUSY_RECHECK_MS)
    return () => window.clearInterval(timer)
  }, [waiting, offered])

  // After the offer: a reload mid-game would end the run, so the toast steps aside until the game is over.
  useEffect(() => {
    if (!offered) return
    const check = () => setHeld(offerHeld({ screen: screenRef.current, overlay: overlayOpen(), livePlay: livePlay() }))
    check()
    const timer = window.setInterval(check, BUSY_RECHECK_MS)
    return () => window.clearInterval(timer)
  }, [offered, screen])

  const later = () => {
    dismissed.current = offered
    setWaiting(null)
    setOffered(null)
  }

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-3 right-3 z-[65] w-[min(320px,calc(100vw-24px))]">
      <AnimatePresence>
        {offered && !held && (
          <motion.div
            key={offered}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="pointer-events-auto rounded-md border border-amber-dim bg-panel/95 px-3 py-2 font-mono text-xs text-amber shadow-xl backdrop-blur"
          >
            <div className="font-bold tracking-wide">{t('newVersion.title')}</div>
            <div className="mt-0.5 text-amber/80">{t('newVersion.body')}</div>
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={later} className="pressable rounded-sm border border-line px-2 py-1.5 text-amber">
                {t('newVersion.later')}
              </button>
              <button type="button" onClick={() => window.location.reload()} className="pressable rounded-sm bg-amber px-3 py-1.5 font-bold text-ink">
                {t('newVersion.reload')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
