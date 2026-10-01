import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { TransformCinematic, type Cinematic } from '../../components/fx/TransformCinematic'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { MasterArt } from '../../components/keyboard/MasterArt'
import { clock } from '../../core/clock'
import { play, unlockAudio } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { emit } from '../../fx/particles'
import { fmtLeverage, keyboardName, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import type { ForgePreview } from '../../store/forgeRules'
import { useGame } from '../../store/store'
import { useForgeSelection } from './forgeSelection'
import { alpha, palette } from '../../theme/palette'

const HIT_TIMES = [0, 230, 460]
const RESOLVE_MS = 720

type Stamp = { key: number; success: boolean; text: string }

function HammerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <path d="M3 8.5 9.5 2l4 4-2 2 9 9-3 3-9-9-2 2z" fill="currentColor" />
    </svg>
  )
}

export function Anvil({ pre, solUsd }: { pre: ForgePreview; solUsd: number }) {
  const { t } = useTranslation('forge')
  const kind = useForgeSelection((s) => s.kind)
  const boost = useForgeSelection((s) => s.boost)
  const material = useForgeSelection((s) => s.material)
  const hot = useGame((s) => s.forgeHot)
  const kbRef = useRef<KeyboardApi>(null)
  const artRef = useRef<HTMLDivElement>(null)
  const [striking, setStriking] = useState(false)
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const [cine, setCine] = useState<Cinematic | null>(null)
  const { item, step } = pre
  const itemId = item?.id

  // A stamp belongs to the item it was struck on.
  useEffect(() => {
    setStamp(null)
  }, [itemId, kind])

  const sparks = (count: number, power: number) => {
    const r = artRef.current?.getBoundingClientRect()
    if (r) emit('spark', r.left + r.width / 2, r.top + r.height * 0.55, count, power)
  }

  const shake = () => {
    const el = artRef.current
    if (!el) return
    el.classList.remove('animate-shake')
    void el.offsetWidth
    el.classList.add('animate-shake')
  }

  const strike = () => {
    if (striking || !item || !step || step.type === 'max') return
    if (pre.problem) {
      pushToast({ tone: 'risk', title: pre.problem })
      play('tick', { gain: 0.4 })
      return
    }
    unlockAudio()
    setStriking(true)
    setStamp(null)
    HIT_TIMES.forEach((at, i) =>
      window.setTimeout(() => {
        play('hammer', { gain: 0.9, rate: 0.96 + i * 0.04 })
        sparks(18 + i * 8, 1 + i * 0.2)
        shake()
        kbRef.current?.pulse()
      }, at),
    )
    window.setTimeout(() => {
      const res = useGame.getState().forgeStrike({ kind, id: item.id, boost, material, solUsd, now: clock.now() })
      if (res.status === 'blocked') {
        pushToast({ tone: 'risk', title: res.reason })
        setStriking(false)
        return
      }
      const e = res.entry
      if (e.outcome === 'success' && e.step === 'transform') {
        setCine({ kind, from: e.from.tier, to: e.to.tier, minted: res.minted })
      } else if (e.outcome === 'success') {
        setStamp({ key: Date.now(), success: true, text: `+${e.to.plus}` })
        play('stamp', { gain: 1 })
        play('chime', { gain: 0.5 })
        sparks(50, 1.5)
        if (useGame.getState().forgeHot >= 3) play('fire', { gain: 0.5 })
      } else {
        setStamp({ key: Date.now(), success: false, text: t('anvil.stamp.fail') })
        play('hiss', { gain: 0.6 })
        const r = artRef.current?.getBoundingClientRect()
        if (r) emit('steam', r.left + r.width / 2, r.top + r.height * 0.4, 22, 1)
      }
      window.setTimeout(() => setStriking(false), 450)
    }, RESOLVE_MS)
  }

  if (!item) {
    return <section className="flex min-h-[420px] items-center justify-center rounded-lg border-2 border-line bg-panel-2 text-sm text-amber-dim">{t('anvil.empty')}</section>
  }

  const heat = Math.min(1, hot / 6)
  const title = kind === 'master' ? t('anvil.masterTitle', { tier: tierName(item.tier), plus: item.plus }) : keyboardName(item.tier, item.plus)

  return (
    <section className="relative flex min-h-[420px] flex-col items-center overflow-hidden rounded-lg border-2 border-line bg-panel-2 px-4 pb-4 pt-3">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 transition-opacity duration-700"
        style={{ background: `radial-gradient(ellipse at 50% 100%, ${alpha(palette.fire, Number((0.16 + heat * 0.34).toFixed(2)))}, transparent 70%)` }}
      />
      <div className="relative flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-forge text-base font-bold text-amber sm:text-lg">{title}</h2>
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('anvil.meta', { source: item.nft ? t('anvil.source.nft') : t('anvil.source.inGame'), season: item.season, serial: item.serial })} <Info id="inventory.nft" />
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hot >= 2 && (
            <span className="flex items-center gap-1 text-[11px] font-bold tracking-[0.2em] text-ember">
              <span className="animate-flicker">{t('anvil.hot', { hot })}</span>
              <Info id="forge.hot" />
            </span>
          )}
          <Info id="forge.transform" />
        </div>
      </div>

      <div ref={artRef} className={`relative ${kind === 'master' ? 'mt-3 w-[min(220px,60vw)]' : 'mt-5 w-full max-w-[560px]'}`}>
        {kind === 'master' ? <MasterArt tier={item.tier} /> : <KeyboardArt ref={kbRef} tier={item.tier} />}
        <AnimatePresence>
          {stamp && (
            <motion.div
              key={stamp.key}
              initial={{ scale: 2.4, opacity: 0, rotate: -14 }}
              animate={{ scale: 1, opacity: 1, rotate: -8 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 18 }}
              className={`pointer-events-none absolute inset-0 flex items-center justify-center font-forge font-bold ${stamp.success ? 'glow text-7xl text-amber' : 'text-2xl text-data'}`}
            >
              {stamp.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mt-3 text-center">
        <div className="font-forge text-6xl font-bold leading-none text-amber">+{item.plus}</div>
        <div className="mt-1 text-xs tracking-[0.2em] text-amber-dim">
          {tierName(item.tier).toUpperCase()}
          {kind === 'keyboard' ? ` · ${fmtLeverage(leverageOf(item.tier, item.plus))}` : ''}
        </div>
        <div className="mt-1 text-[11px] text-amber">
          {step?.type === 'level'
            ? kind === 'keyboard'
              ? t('anvil.next.levelLeverage', { plus: step.to.plus, leverage: fmtLeverage(leverageOf(step.to.tier, step.to.plus)) })
              : t('anvil.next.level', { plus: step.to.plus })
            : step?.type === 'transform'
              ? t('anvil.next.transform', { tier: tierName(step.to.tier) })
              : t('anvil.next.max')}
        </div>
      </div>

      <motion.button
        type="button"
        whileTap={{ y: 4 }}
        disabled={striking || pre.problem != null}
        onPointerDown={strike}
        className="relative mt-4 flex items-center gap-3 rounded-lg border-2 border-amber bg-amber/10 px-8 py-3 font-forge text-xl font-bold tracking-[0.2em] text-amber shadow-[0_7px_0_var(--color-key-shadow)] disabled:opacity-40"
      >
        <HammerIcon />
        {step?.type === 'transform' ? t('anvil.transform') : t('anvil.strike')}
      </motion.button>
      <p className="relative mt-2 text-[11px] text-amber-dim">
        {t('anvil.chance', { chance: (pre.chance / 100).toFixed(pre.chance % 100 ? 1 : 0), boost: boost ? t('anvil.boost.on') : t('anvil.boost.off') })}
      </p>

      <TransformCinematic cine={cine} onDone={() => setCine(null)} />
    </section>
  )
}
