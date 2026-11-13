import { useRef } from 'react'
import type { InfoId } from '../../content/info'
import { useTranslation } from '../../i18n'
import { useGame } from '../../store/store'
import { useInfoSheet, type LiveValues } from './infoStore'

// `liveTitle` (optional): the live section's own title (iOS SKBilgiDugmesi.canliBasligi); also the button's description,
// so two ⓘ on one screen are told apart by assistive tech (iOS P08 d1 Z2). Without it: the sheet's «Live values».
type InfoProps = { id: InfoId; live?: LiveValues; liveTitle?: string; className?: string }

// Small "i" next to any value or control. A mouse opens it on press for instant response. A finger opens it on
// release: its touch area is 44 pt (styles/app.css), and on press a scroll that starts over it would open the sheet.
export function Info({ id, live, liveTitle, className = '' }: InfoProps) {
  const infoMode = useGame((s) => s.infoMode)
  const open = useInfoSheet((s) => s.open)
  const { t } = useTranslation()
  const pointer = useRef<string | null>(null)

  return (
    <button
      type="button"
      aria-label={t('info:sheet.open')}
      aria-description={liveTitle}
      data-info-id={id}
      onPointerDown={(e) => {
        e.stopPropagation()
        pointer.current = e.pointerType
        if (e.pointerType === 'mouse') open(id, live, liveTitle)
      }}
      onClick={(e) => {
        e.stopPropagation()
        // e.detail 0 is a click the keyboard made; onKeyDown already answered it.
        if (e.detail !== 0 && pointer.current !== 'mouse') open(id, live, liveTitle)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          open(id, live, liveTitle)
        }
      }}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-dim font-mono text-[10px] leading-none text-amber transition-opacity ${
        infoMode ? 'animate-pulse-amber opacity-100' : 'opacity-70 hover:opacity-100'
      } ${className}`}
    >
      i
    </button>
  )
}

// Touch: press and hold an element for 450 ms to open its info sheet.
export function useLongPressInfo(id: InfoId, live?: LiveValues) {
  const timer = useRef<number | null>(null)
  const open = useInfoSheet((s) => s.open)

  const cancel = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  return {
    'data-long-press-info': '',
    onPointerDown: () => {
      cancel()
      timer.current = window.setTimeout(() => {
        navigator.vibrate?.(12)
        open(id, live)
      }, 450)
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
  }
}
