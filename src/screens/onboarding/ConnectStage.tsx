import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { GlitchText } from '../../components/fx/GlitchText'
import { Info } from '../../components/info/Info'
import { WalletSheet } from '../../components/wallet/WalletSheet'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtAmount, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { fmtLeverage, keyboardName, leverageOf } from '@ch/sk-core/rules/keyboard'
import { useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { currentLang } from '../../i18n/lang'

const IDENTITY_MS = 8_000

function ConnectOffer() {
  const gold = useGame((s) => s.balances.gold)
  const [open, setOpen] = useState(false)
  const { t } = useTranslation()

  useEffect(() => {
    // Replaying the first minute with a wallet already connected: go straight to the Arcade call.
    if (useGame.getState().wallet) useOnboarding.getState().patch({ beat: 'arcade-call' })
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-[560px] rounded-lg border border-amber bg-panel/95 p-4 text-center shadow-2xl sm:p-5"
    >
      <p className="text-base font-bold sm:text-lg">{t('wallet:offer.title')}</p>
      <p className="mt-1 text-sm text-amber-dim">{t('wallet:offer.sub', { gold: fmtAmount(gold, currentLang()) })}</p>
      <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <button
          type="button"
          onPointerDown={() => {
            play('click')
            setOpen(true)
          }}
          className="pressable rounded-md bg-amber px-5 py-2.5 font-bold text-ink"
        >
          {t('wallet:offer.connect')}
        </button>
        <button type="button" onPointerDown={() => useOnboarding.getState().patch({ beat: 'arcade-call' })} className="px-3 py-2 text-xs text-amber-dim hover:text-amber">
          {t('common:notNow')}
        </button>
        <Info id="wallet.connect" />
      </div>
      <WalletSheet open={open} onOpenChange={setOpen} onConnected={() => useOnboarding.getState().patch({ beat: 'identity' })} />
    </motion.div>
  )
}

function Identity() {
  const wallet = useGame((s) => s.wallet)
  const [aiChars, setAiChars] = useState(0)
  const { t } = useTranslation()
  const AI_TRIAL_LINE = t('wallet:identity.ai')

  useEffect(() => {
    const timers: number[] = []
    for (let i = 0; i < 8; i++) timers.push(window.setTimeout(() => play('tick', { gain: 0.25, rate: 1 + i * 0.06 }), 150 + i * 90))
    let n = 0
    let typing = 0
    timers.push(
      window.setTimeout(() => {
        typing = window.setInterval(() => {
          n += 1
          setAiChars(n)
          if (n % 3 === 0) play('click', { gain: 0.1 })
          if (n >= AI_TRIAL_LINE.length) window.clearInterval(typing)
        }, 38)
      }, 1_200),
    )
    timers.push(window.setTimeout(() => useOnboarding.getState().patch({ beat: 'arcade-call' }), IDENTITY_MS))
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.clearInterval(typing)
    }
  }, [])

  if (!wallet) return null

  return (
    <div className="flex w-full max-w-[760px] flex-col items-center gap-3 text-center">
      <p className="text-[10px] tracking-[0.3em] text-amber-dim">{t('wallet:identity.connected')}</p>
      <div className="flex items-center gap-2 text-3xl font-bold sm:text-4xl">
        <GlitchText text={wallet.handle} durationMs={900} className="glow" />
        <Info id="wallet.handle" />
      </div>
      <p className="flex flex-wrap items-center justify-center gap-2 text-xs text-amber-dim">
        {t('wallet:identity.starter', { usd: fmtUsd(DEMO.starterPack.usd, currentLang()), gold: DEMO.starterPack.gold, h2o: DEMO.starterPack.h2o })}
        <Info id="wallet.starter" />
      </p>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)] w-full gap-3 sm:grid-cols-[1fr_auto]">
        <p className="flex items-start gap-3 rounded-md border border-line bg-panel/90 px-3 py-2 text-left text-sm text-data">
          <span className="mt-0.5 shrink-0 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data-dim">SK·AI</span>
          <span className="min-h-[1.25rem]">{AI_TRIAL_LINE.slice(0, aiChars)}</span>
        </p>
        <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel/90 px-3 py-2 text-left text-xs">
          <div>
            <div className="font-bold">{keyboardName('standard', 0)}</div>
            <div className="text-amber-dim">{t('wallet:identity.levels', { leverage: fmtLeverage(leverageOf('standard', 0), currentLang()) })}</div>
          </div>
          <Info id="bar.standard" />
        </div>
      </div>
    </div>
  )
}

export function ConnectStage() {
  const beat = useOnboarding((s) => s.beat)
  if (beat === 'connect') return <ConnectOffer />
  if (beat === 'identity') return <Identity />
  return null
}
