import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from '../../i18n'
import { renderMsg } from '../../i18n/msg'
import { useToasts } from './toastStore'

const TONE = {
  info: 'border-amber-dim text-amber',
  good: 'border-data-dim text-data',
  risk: 'border-ember text-ember',
} as const

export function Toasts() {
  const toasts = useToasts((s) => s.toasts)
  const { t: tr } = useTranslation()
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-3 left-3 z-[65] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className={`rounded-md border bg-panel/95 px-3 py-2 font-mono text-xs shadow-xl backdrop-blur ${TONE[t.tone]}`}
          >
            <div className="font-bold tracking-wide">{renderMsg(tr, t.title)}</div>
            {t.body && <div className="mt-0.5 text-amber/80">{renderMsg(tr, t.body)}</div>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
