import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../../i18n'
import { fmtAmount } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { fmtLeverage, keyboardName, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import type { NftInfo } from '../../store/store'
import { KeyboardArt, type KeyboardApi } from '../keyboard/KeyboardArt'
import { MasterArt } from '../keyboard/MasterArt'
import { currentLang } from '../../i18n/lang'

export type Cinematic = { kind: 'keyboard' | 'master'; from: Tier; to: Tier; minted: NftInfo | null }

const HITS = [250, 650, 1050]
const REVEAL_MS = 1_450
const TITLE_MS = 1_750
const DONE_MS = 7_000

// Boss title card for a tier transformation: three hammer blows, the new material, the name.
export function TransformCinematic({ cine, onDone }: { cine: Cinematic | null; onDone: () => void }) {
  const { t } = useTranslation('fx')
  const [phase, setPhase] = useState<'hits' | 'revealed' | 'title'>('hits')
  const kbRef = useRef<KeyboardApi>(null)
  const artRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  useEffect(() => {
    if (!cine) return
    setPhase('hits')
    const sparks = () => {
      const r = artRef.current?.getBoundingClientRect()
      if (r) emit('spark', r.left + r.width / 2, r.top + r.height * 0.45, 46, 1.6)
    }
    const timers = HITS.map((at, i) =>
      window.setTimeout(() => {
        play('hammer', { gain: 1, rate: 0.9 + i * 0.05 })
        sparks()
        kbRef.current?.pulse()
      }, at),
    )
    timers.push(
      window.setTimeout(() => {
        setPhase('revealed')
        play('wake', { gain: 0.9 })
        play('fire', { gain: 0.6 })
        kbRef.current?.pulse()
        const r = artRef.current?.getBoundingClientRect()
        if (r) {
          emit('ember', r.left + r.width / 2, r.top + r.height / 2, 90, 1.6)
          emit('keycap', r.left + r.width / 2, r.top + r.height / 2, 40, 1.1)
        }
      }, REVEAL_MS),
    )
    timers.push(
      window.setTimeout(() => {
        setPhase('title')
        play('chime', { gain: 0.9 })
      }, TITLE_MS),
    )
    timers.push(window.setTimeout(() => doneRef.current(), DONE_MS))
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [cine])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {cine && (
        <motion.div
          key="cinematic"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[75] flex flex-col items-center justify-center gap-6 bg-ink bg-[radial-gradient(ellipse_at_50%_60%,rgba(255,90,31,0.14),transparent_65%)] px-4 font-mono text-amber"
          role="dialog"
          aria-label={t('transform.aria', { tier: tierName(cine.to) })}
        >
          <button type="button" onPointerDown={() => doneRef.current()} className="absolute right-4 top-4 text-xs tracking-[0.2em] text-amber-dim hover:text-amber">
            {t('transform.skip')}
          </button>
          <p className="text-[10px] tracking-[0.4em] text-amber-dim">{phase === 'hits' ? t('transform.remembers') : t('transform.powerReturns')}</p>
          <motion.div
            ref={artRef}
            animate={phase === 'hits' ? { x: [0, -6, 6, -3, 0] } : { x: 0, scale: [1, 1.05, 1] }}
            transition={{ duration: phase === 'hits' ? 0.25 : 0.6, repeat: phase === 'hits' ? 3 : 0 }}
            className={cine.kind === 'master' ? 'w-[min(300px,70vw)]' : 'w-[min(760px,92vw)]'}
          >
            {cine.kind === 'keyboard' ? (
              <KeyboardArt ref={kbRef} tier={phase === 'hits' ? cine.from : cine.to} />
            ) : (
              <MasterArt tier={phase === 'hits' ? cine.from : cine.to} />
            )}
          </motion.div>
          <div className="min-h-[7rem] text-center">
            {phase === 'title' && (
              <>
                <motion.h2
                  initial={{ opacity: 0, letterSpacing: '0.7em' }}
                  animate={{ opacity: 1, letterSpacing: '0.16em' }}
                  transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
                  className="glow font-forge text-4xl font-bold uppercase text-amber sm:text-6xl"
                  lang="en"
                >
                  {tierName(cine.to)}
                </motion.h2>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-3 text-sm">
                  {t('transform.subtitle', {
                    name: cine.kind === 'keyboard' ? keyboardName(cine.to, 0) : t('transform.masterName', { tier: tierName(cine.to) }),
                    leverage: fmtLeverage(leverageOf(cine.to, 0), currentLang()),
                  })}
                </motion.p>
                {cine.minted && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-2 text-xs text-data">
                    {t('transform.minted', { mint: shortAddress(cine.minted.mint), h2o: fmtAmount(cine.minted.h2oPaid, currentLang(), 1) })}
                  </motion.p>
                )}
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
