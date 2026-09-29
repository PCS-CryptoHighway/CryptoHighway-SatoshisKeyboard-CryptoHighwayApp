import { useRef } from 'react'
import type { InfoId } from '../../content/info'
import { useTranslation } from '../../i18n'
import { useGame } from '../../store/store'
import { useInfoSheet, type LiveValues } from './infoStore'

type InfoProps = { id: InfoId; live?: LiveValues; className?: string }

// Small "i" next to any value or control. Opens on press (not release) for instant response.
export function Info({ id, live, className = '' }: InfoProps) {
  const infoMode = useGame((s) => s.infoMode)
  const open = useInfoSheet((s) => s.open)
  const { t } = useTranslation()

  return (
    <button
      type="button"
      aria-label={t('info:sheet.open')}
      data-info-id={id}
      onPointerDown={(e) => {
        e.stopPropagation()
        open(id, live)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          open(id, live)
        }
      }}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-dim font-mono text-[10px] leading-none text-amber transition-opacity ${
        infoMode ? 'animate-pulse-amber opacity-100' : 'opacity-40 hover:opacity-100'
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
