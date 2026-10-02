import { AnimatePresence, motion } from 'motion/react'
import type { TFunction } from 'i18next'
import { useTranslation } from '../../i18n'
import { useEffect } from 'react'
import { fmtSignedUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { useGame, type ManipShow } from '../../store/store'
import { palette } from '../../theme/palette'
import { currentLang } from '../../i18n/lang'

const CRACKS = [
  'M500 300 L430 212 L446 140 L382 62 L398 0',
  'M500 300 L588 252 L642 270 L760 182 L1000 150',
  'M500 300 L560 382 L538 452 L622 600',
  'M500 300 L398 338 L330 320 L180 420 L0 444',
  'M430 212 L330 190 L250 96',
  'M588 252 L620 150 L702 88',
  'M560 382 L680 420 L760 522',
  'M398 338 L380 450 L290 560',
]

function subtitle(t: TFunction, show: ManipShow): string {
  if (show.kind === 'graduated') {
    if (show.role === 'creator') return t('show.creatorGraduated')
    if (show.role === 'holder') return t('show.holderGraduated')
    return t('show.watcherGraduated')
  }
  if (show.role === 'rugger') return show.proceeds != null ? t('show.ruggerSoldFor', { proceeds: fmtSignedUsd(show.proceeds, currentLang()) }) : t('show.ruggerSold')
  const fell = Math.max(0, Math.round(-show.change * 100))
  if (fell === 0) return t('show.creatorSold')
  return show.role === 'holder' ? t('show.creatorSoldFellHolder', { pct: fell }) : t('show.creatorSoldFell', { pct: fell })
}

// Rocket graduation and cracking rug: the launchpad's two big moments, on any screen.
export function ManipShowOverlay() {
  const { t } = useTranslation('manipulation')
  const show = useGame((s) => s.manipShow)

  useEffect(() => {
    if (!show) return
    if (show.kind === 'graduated') {
      play('whoosh', { gain: 0.8 })
      play('chime', { gain: 0.5 })
      emit('ember', window.innerWidth / 2, window.innerHeight * 0.85, 90, 1.6)
    } else {
      play('clang', { gain: 0.55, rate: 0.7 })
      play('hiss', { gain: 0.5 })
    }
    const t = window.setTimeout(() => useGame.getState().showManip(null), 3_800)
    return () => window.clearTimeout(t)
  }, [show])

  const dismiss = () => useGame.getState().showManip(null)

  return (
    <AnimatePresence>
      {show?.kind === 'graduated' && (
        <motion.div
          key={`graduated-${show.at}`}
          initial={{ opacity: 0.3 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onPointerDown={dismiss}
          className="fixed inset-0 z-[71] flex flex-col items-center justify-center overflow-hidden bg-black/60 px-4 text-center"
        >
          <motion.svg viewBox="0 0 64 150" width="96" height="225" className="absolute" initial={{ y: 320 }} animate={{ y: -900 }} transition={{ duration: 3, ease: [0.55, 0, 0.9, 0.5] }} aria-hidden="true">
            <motion.path d="M20 92h24c0 20-6 38-12 56-6-18-12-36-12-56z" fill={palette.flame.outer} animate={{ opacity: [1, 0.55, 1] }} transition={{ repeat: Infinity, duration: 0.18 }} />
            <path d="M26 92h12c0 12-3 22-6 34-3-12-6-22-6-34z" fill={palette.flame.core} />
            <path d="M32 2c12 14 18 32 18 52v38H14V54C14 34 20 16 32 2z" fill={palette.rocket.body} stroke={palette.accent} strokeWidth="2" />
            <circle cx="32" cy="46" r="7" fill={palette.rocket.window} stroke={palette.data} strokeWidth="2" />
            <path d="M14 72 2 96h12zM50 72l12 24H50z" fill={palette.rocket.fin} />
          </motion.svg>
          <p className="glow relative font-forge text-5xl font-bold tracking-[0.2em] text-amber sm:text-7xl">{t('show.graduated')}</p>
          <p className="relative mt-2 text-xl font-bold text-data">{t('show.movedToPool', { ticker: show.ticker })}</p>
          <p className="relative mt-1 max-w-[46ch] text-sm text-amber">{subtitle(t, show)}</p>
          <p className="relative mt-1 text-xs tabular-nums text-amber-dim">{t('show.marketCap', { cap: fmtUsdShort(show.marketCap, currentLang()) })}</p>
        </motion.div>
      )}
      {show?.kind === 'rugged' && (
        <motion.div
          key={`rugged-${show.at}`}
          initial={{ opacity: 0.3 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onPointerDown={dismiss}
          className="fixed inset-0 z-[71] flex animate-shake flex-col items-center justify-center overflow-hidden bg-black/70 px-4 text-center"
        >
          <svg viewBox="0 0 1000 600" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {CRACKS.map((d, i) => (
              <motion.path key={d} d={d} fill="none" stroke={palette.crack} strokeWidth={i < 4 ? 3 : 1.5} strokeLinejoin="bevel" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0.05 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: i * 0.05, ease: 'easeOut' }} />
            ))}
          </svg>
          <p className="relative font-forge text-5xl font-bold tracking-[0.2em] text-ember sm:text-7xl">{t('show.rugged')}</p>
          <p className="relative mt-2 text-xl font-bold text-amber">
            ${show.ticker} · {show.name}
          </p>
          <p className="relative mt-1 max-w-[46ch] text-sm text-amber">{subtitle(t, show)}</p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
