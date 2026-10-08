import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info } from '../../components/info/Info'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { useGame, type TerminalMode } from '../../store/store'
import { CraftIntro } from './CraftIntro'
import { useTerminal } from './terminalStore'

// Play ↔ Craft. The move into Craft darkens the whole screen for a moment: Craft's identity starts in the first second.
export function ModeSwitch() {
  const { t } = useTranslation('terminalScreen')
  const mode = useGame((s) => s.terminalMode)
  const request = useTerminal((s) => s.modeRequest)
  const [veil, setVeil] = useState(false)
  const [introOpen, setIntroOpen] = useState(false)

  const switchTo = (next: TerminalMode) => {
    if (next === mode || veil) return
    setVeil(true)
    play(next === 'ranked' ? 'heartbeat' : 'whoosh', { gain: 0.6 })
    window.setTimeout(() => {
      useGame.getState().setTerminalMode(next)
      if (next === 'ranked' && !useGame.getState().craftIntroSeen) setIntroOpen(true)
    }, 260)
    window.setTimeout(() => setVeil(false), 720)
  }

  // The AI asks for a mode; the switch makes it, veil and all.
  useEffect(() => {
    if (request && Date.now() - request.at < 2_000) switchTo(request.to)
  }, [request?.at])

  return (
    <div className="flex items-center gap-2">
      <div role="radiogroup" aria-label={t('mode.aria')} className="flex rounded-md border border-line p-0.5">
        {(['fun', 'ranked'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onPointerDown={() => switchTo(m)}
            className={`rounded-sm px-3 py-1 text-[11px] font-bold tracking-[0.25em] transition-colors ${
              mode === m ? (m === 'ranked' ? 'bg-amber-faint text-amber' : 'bg-amber text-ink') : 'text-amber-dim hover:text-amber'
            }`}
          >
            {t(`mode.${m}`)}
          </button>
        ))}
      </div>
      <Info id="craft.mode" />
      {createPortal(
        <AnimatePresence>
          {veil && (
            <motion.div
              key="veil"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.94 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.26 }}
              className="pointer-events-none fixed inset-0 z-[66] bg-black"
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
      <CraftIntro
        open={introOpen}
        onClose={() => {
          setIntroOpen(false)
          useGame.getState().markCraftIntroSeen()
        }}
      />
    </div>
  )
}
