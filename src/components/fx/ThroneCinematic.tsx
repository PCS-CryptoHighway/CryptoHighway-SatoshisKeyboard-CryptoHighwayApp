import { useNavigate } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../../i18n'
import { play } from '../../fx/audio'
import { useGame } from '../../store/store'
import { Info } from '../info/Info'
import { KeyboardArt } from '../keyboard/KeyboardArt'

// Keycap shards: the old keeper's hold breaks apart.
function Shards({ burst }: { burst: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => {
        const angle = (i / 20) * Math.PI * 2 + (i % 3) * 0.25
        const dist = 130 + ((i * 37) % 110)
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 h-4 w-5 rounded-[3px] border border-amber/80 bg-amber/25"
            initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
            animate={burst ? { x: [0, Math.cos(angle) * dist], y: [0, Math.sin(angle) * dist], opacity: [1, 0], rotate: [0, (i % 2 ? 1 : -1) * (120 + i * 17)] } : { opacity: 0 }}
            transition={{ duration: 1, ease: 'easeOut' }}
          />
        )
      })}
    </div>
  )
}

const CLAIM_STEPS = [300, 900, 1_400, 1_900, 2_600, 3_800, 4_600]
const LOSS_STEPS = [200, 1_100, 1_700, 2_600, 3_400]

// The handoff as a boss fight. The payment already decided it; the fight is the ceremony.
export function ThroneCinematic() {
  const { t } = useTranslation('fx')
  const show = useGame((s) => s.throneShow)
  const navigate = useNavigate()
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!show) return
    setStep(0)
    const claimed = show.kind === 'claimed'
    const steps = claimed ? CLAIM_STEPS : LOSS_STEPS
    const timers = steps.map((at, i) =>
      window.setTimeout(() => {
        const n = i + 1
        setStep(n)
        if (claimed) {
          if (n === 1) play('heartbeat', { gain: 0.9 })
          if (n >= 2 && n <= 4) play('hammer', { gain: 1, rate: 0.85 + n * 0.05 })
          if (n === 4) play('clang', { gain: 0.6, rate: 0.8 })
          if (n === 5) {
            play('fire', { gain: 0.8 })
            play('wake', { gain: 0.9 })
          }
          if (n === 6) {
            play('stamp', { gain: 0.9 })
            play('chime', { gain: 0.8 })
          }
        } else {
          if (n === 1) play('heartbeat', { gain: 0.9 })
          if (n === 2) play('hammer', { gain: 1, rate: 0.8 })
          if (n === 3) play('clang', { gain: 0.7, rate: 0.7 })
          if (n === 4) play('hiss', { gain: 0.6 })
        }
      }, at),
    )
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [show?.at]) // replays only for a new handoff

  if (!show) return null
  const close = () => useGame.getState().dismissThroneShow()

  if (show.kind === 'lost') {
    return createPortal(
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[73] flex items-center justify-center overflow-y-auto bg-black px-4 py-8 font-mono text-amber" role="dialog" aria-label={t('throne.lostAria')}>
        <div className="w-full max-w-[560px] text-center">
          <p className="text-[10px] tracking-[0.4em] text-ember">{t('throne.shieldWasDown')}</p>
          <motion.div animate={step === 2 ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.45 }} className="relative mx-auto mt-5 w-full max-w-[440px]">
            <motion.div animate={step >= 3 ? { opacity: 0, scale: 0.9, filter: 'blur(4px)' } : { opacity: 1 }} transition={{ duration: 0.5 }}>
              <KeyboardArt tier="pal" legend alive={false} />
            </motion.div>
            <Shards burst={step >= 3} />
          </motion.div>
          {step >= 4 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="mt-4 font-forge text-3xl font-bold sm:text-4xl">{t('throne.claimedIt', { name: show.to })}</h2>
              <p className="mt-1 text-sm text-amber/90">{t('throne.lostBody', { no: show.keeperNo })}</p>
              <p className="mt-1 text-sm text-ember">{t('throne.lostKeyboard')}</p>
            </motion.div>
          )}
          {step >= 5 && (
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onPointerDown={() => {
                  close()
                  void navigate({ to: '/forge' })
                }}
                className="pressable rounded-md bg-amber px-5 py-2.5 font-bold text-ink"
              >
                {t('throne.backToForge')}
              </button>
              <button type="button" onPointerDown={close} className="rounded-md border border-line px-4 py-2 text-sm text-amber">
                {t('common:close')}
              </button>
            </div>
          )}
        </div>
      </motion.div>,
      document.body,
    )
  }

  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[73] flex items-center justify-center overflow-y-auto bg-black px-4 py-8 font-mono text-amber" role="dialog" aria-label={t('throne.claimAria')}>
      <div className="w-full max-w-[600px] text-center">
        <p className="text-[10px] tracking-[0.4em] text-amber-dim">{t('throne.open')}</p>

        {/* KARAR 21: the first claim takes it from nobody, so there is no keeper to break. */}
        {step >= 1 && step < 5 && show.from !== '' && (
          <motion.div
            key={`boss-${step}`}
            initial={step === 1 ? { opacity: 0, y: -12 } : { x: 0 }}
            animate={step === 1 ? { opacity: 1, y: 0 } : { x: [0, -12, 12, -7, 7, 0] }}
            transition={{ duration: 0.4 }}
            className="relative mx-auto mt-4 max-w-[420px] rounded-md border-2 border-ember bg-panel px-4 py-3"
          >
            <p className="text-[10px] tracking-[0.3em] text-ember">{t('throne.keeperNo', { no: show.keeperNo - 1 })}</p>
            <p className="font-forge text-2xl font-bold">{show.from}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full border border-ember/60 bg-black">
              <div className="h-full w-0 bg-data" />
            </div>
            <p className="mt-1 text-[10px] tracking-[0.2em] text-ember">{t('throne.noShield')}</p>
            <Shards burst={step >= 4} />
          </motion.div>
        )}

        <div className="relative mx-auto mt-5 w-full max-w-[440px]">
          <motion.div animate={step >= 5 ? { opacity: 0, scale: 0.94 } : { opacity: step >= 1 ? 1 : 0 }} transition={{ duration: 0.6 }}>
            <KeyboardArt tier="pal" awake alive={false} />
          </motion.div>
          <motion.div className="absolute inset-0" initial={{ opacity: 0, scale: 1.08 }} animate={step >= 5 ? { opacity: 1, scale: 1 } : { opacity: 0 }} transition={{ duration: 0.8 }}>
            <KeyboardArt tier="pal" legend awake />
          </motion.div>
        </div>

        {step >= 5 && (
          <p className="mt-3 text-xs tabular-nums text-amber-dim">
            {t('throne.burned')} <Info id="legend.handoff" />
          </p>
        )}
        {step >= 6 && (
          <motion.div initial={{ scale: 2.2, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 420, damping: 16 }} className="mx-auto mt-4 inline-block rounded-md border-4 border-amber px-5 py-2">
            <p className="font-forge text-3xl font-bold tracking-[0.12em] sm:text-4xl">{t('throne.keeperNo', { no: show.keeperNo })}</p>
            <p className="text-sm">{show.to}</p>
          </motion.div>
        )}
        {step >= 7 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
            <p className="flex items-center justify-center gap-1.5 text-xs text-ember">
              {t('throne.shieldDownUntil')} <Info id="legend.shield" />
            </p>
            <button type="button" onPointerDown={close} className="pressable mt-4 rounded-md bg-amber px-5 py-2.5 font-bold text-ink">
              {t('throne.hold')}
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>,
    document.body,
  )
}
