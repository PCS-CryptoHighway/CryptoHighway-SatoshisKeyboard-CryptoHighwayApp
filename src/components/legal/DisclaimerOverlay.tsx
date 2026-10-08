import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { play, unlockAudio } from '../../fx/audio'
import { legal, useLegal } from '../../store/legal'

// The first-launch notice (iOS `DisclaimerModal` · RN `YasalUyariKatmani`): a layer over everything, not a sheet. It
// does not close on Escape, on a click outside or on the back button; the only way out is the accept button. The text
// is the game server's, drawn as it came (paragraphs split on its blank lines). Sizes are the iOS ones: card radius 16,
// title 20/900, body mono 12 at 78 %, accept 13/900 with 2 tracking, upper case.
// The iOS card's spring (response 0.55, damping 0.82).
const ENTER = { type: 'spring', duration: 0.55, bounce: 0.18 } as const

export function DisclaimerOverlay() {
  const open = useLegal((s) => s.open)
  const acceptRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    acceptRef.current?.focus({ preventScroll: true })
    // Keys stay inside the notice: the awakening listens on the window and starts only after accept.
    const swallow = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault()
        acceptRef.current?.focus()
        return
      }
      if (e.key === 'Enter' || e.key === ' ') return
      e.stopPropagation()
      if (e.key === 'Escape') e.preventDefault()
    }
    window.addEventListener('keydown', swallow, true)
    return () => window.removeEventListener('keydown', swallow, true)
  }, [open])

  if (!open) return null
  const { title, body, acceptLabel } = open.firstLaunch

  const accept = () => {
    unlockAudio()
    play('chime', { gain: 0.6 })
    legal.accept()
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclaimer-title"
      data-testid="disclaimer"
      data-no-info-press
      className="fixed inset-0 z-[99] flex items-center justify-center bg-linear-to-b from-panel-deep to-ink px-5 py-6 font-mono"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={ENTER}
        className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-panel"
      >
        <p className="flex items-center gap-1.5 px-6 pt-6 text-[10px] font-bold tracking-[0.25em] text-data">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-data" />
          CRYPTOHIGHWAY
        </p>
        <h2 id="disclaimer-title" className="mt-3 px-6 text-xl font-black text-fg">
          {title}
        </h2>
        <div className="mx-6 mt-5 h-px shrink-0 bg-line" />
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-xs leading-[18px] text-fg/78" data-testid="disclaimer-body">
          {body.split('\n\n').map((paragraph, i) => (
            <p key={i} className={i > 0 ? 'mt-[18px]' : undefined}>
              {paragraph}
            </p>
          ))}
        </div>
        <div className="mx-6 h-px shrink-0 bg-line" />
        <button
          ref={acceptRef}
          type="button"
          onClick={accept}
          data-testid="disclaimer-accept"
          lang={open.locale ?? undefined}
          className="pressable mx-5 mb-6 mt-5 rounded-xl bg-linear-to-br from-data to-amber py-4 text-[13px] font-black uppercase tracking-[2px] text-ink"
        >
          {acceptLabel} →
        </button>
      </motion.div>
    </div>,
    document.body,
  )
}
