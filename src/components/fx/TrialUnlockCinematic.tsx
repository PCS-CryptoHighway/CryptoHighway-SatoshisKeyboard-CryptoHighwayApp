import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../../i18n'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../../core/clock'
import { fmtClock } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { fmtLeverage, keyboardName, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { TRIAL_UNLOCKS, trialIdOf } from '@ch/sk-core/rules/trial'
import { useGame } from '../../store/store'
import { dismissServerUnlock, useDeneme } from '../../store/sunucu/deneme'
import { useIlerleme } from '../../store/sunucu/ilerleme'
import { equipKeyboard } from '../../store/sunucu/terminal'
import { serverRefusal } from '../../screens/terminal/OrderPanel'
import { pushToast } from './toastStore'
import { Info } from '../info/Info'
import { KeyboardArt, type KeyboardApi } from '../keyboard/KeyboardArt'
import { tierLookLine } from '../keyboard/tierPalette'
import { currentLang } from '../../i18n/lang'

// Minute 10 and minute 20: a stronger trial keyboard wakes up.
export function TrialUnlockCinematic() {
  const { t } = useTranslation('fx')
  // Blok 221: the server's unlock (store/sunucu/deneme.ts, a new `unlocked` row or a replay keyboard) when the server
  // has answered a trial; this browser's own only while it has not.
  const serverShow = useDeneme((s) => s.unlockShow)
  const serverTrial = useIlerleme((s) => s.guide?.data?.trial ?? null)
  const localShow = useGame((s) => s.trialUnlockShow)
  const show = serverShow ? { tier: serverShow.tier as Tier, plus: serverShow.plus, replay: serverShow.replay } : serverTrial ? null : localShow
  const startedAt = useGame((s) => s.trialStartedAt)
  const keyboards = useGame((s) => s.keyboards)
  const kbRef = useRef<KeyboardApi>(null)
  const artRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!show) return
    play('wake', { gain: 0.8 })
    const timer = window.setTimeout(() => {
      play('clang', { gain: 0.5, rate: 1.1 })
      kbRef.current?.pulse()
      const r = artRef.current?.getBoundingClientRect()
      if (r) emit('spark', r.left + r.width / 2, r.top + r.height / 2, 54, 1.4)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [show?.tier]) // replays only for a new unlock

  if (!show) return null
  const minute = Math.round((TRIAL_UNLOCKS.find((u) => u.tier === show.tier)?.atMs ?? 0) / 60_000)
  // A replay has its own five minutes; the first 30 count down from their own start.
  const serverKb = serverShow && serverTrial ? (serverTrial.keyboards.find((k) => k.id === serverShow.keyboardId) ?? null) : null
  const serverEndsAt = serverShow && serverTrial ? Date.parse(serverKb?.trialEndsAt ?? serverTrial.endsAt) : null
  const endsAt = serverEndsAt ?? keyboards.find((k) => k.id === trialIdOf(show.tier))?.trialEndsAt ?? (startedAt != null ? startedAt + DEMO.trial.durationMs : null)
  const remaining = endsAt != null && Number.isFinite(endsAt) ? endsAt - clock.now() : 0
  const close = (equip: boolean) => {
    if (serverShow) {
      // The server equips (POST /sk/keyboard/equip, S2-b'); a refusal is its own line, nothing changes here.
      if (equip && serverShow.keyboardId) {
        void equipKeyboard(serverShow.keyboardId).then((r) => {
          if (r.ok) play('thock', { gain: 0.8 })
          else pushToast({ tone: 'risk', title: serverRefusal(r, { market: '' }) })
        })
      }
      dismissServerUnlock()
      return
    }
    const game = useGame.getState()
    if (equip) {
      game.equip(trialIdOf(show.tier))
      play('thock', { gain: 0.8 })
    }
    game.dismissTrialUnlock()
  }

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[72] flex items-center justify-center overflow-y-auto bg-black/92 px-4 py-6 font-mono"
      role="dialog"
      aria-label={t('trialUnlock.aria', { tier: tierName(show.tier) })}
    >
      <div className="w-full max-w-[540px] text-center">
        <p className="text-[10px] tracking-[0.4em] text-amber-dim">{show.replay ? t('trialUnlock.replay') : t('trialUnlock.minute', { minute })}</p>
        <motion.h2
          initial={{ scale: 1.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.55, type: 'spring', stiffness: 320, damping: 18 }}
          className="mt-1 font-forge text-4xl font-bold tracking-[0.1em] text-amber sm:text-5xl"
        >
          {tierName(show.tier)}
        </motion.h2>
        <motion.div ref={artRef} initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.5 }} className="mx-auto mt-4 w-full max-w-[440px]">
          <KeyboardArt ref={kbRef} tier={show.tier} awake />
        </motion.div>
        <p className="mt-3 text-sm text-amber/90">{tierLookLine(show.tier)}</p>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-xs tabular-nums text-amber-dim">
          <span>{keyboardName(show.tier, show.plus)}</span>
          <span className="font-bold text-amber">{fmtLeverage(leverageOf(show.tier, show.plus), currentLang())}</span>
          <span>{t('trialUnlock.timeLeft', { time: fmtClock(remaining) })}</span>
          <Info id="trial.unlock" />
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onPointerDown={() => close(true)} className="pressable rounded-md bg-amber px-5 py-2.5 font-bold text-ink">
            {t('trialUnlock.equip')}
          </button>
          <button type="button" onPointerDown={() => close(false)} className="rounded-md border border-line px-4 py-2 text-sm text-amber hover:border-amber-dim">
            {t('trialUnlock.later')}
          </button>
        </div>
      </div>
    </motion.div>,
    document.body,
  )
}
