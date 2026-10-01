import { useEffect, useRef } from 'react'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtClock } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import { displayName, fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { markPosition } from '@ch/sk-core/rules/perps'
import { useQuote } from '../../store/prices'
import { useGame } from '../../store/store'

export function KeyboardDock() {
  const { t } = useTranslation('terminal')
  const keyboards = useGame((s) => s.keyboards)
  const equippedId = useGame((s) => s.equippedId)
  const positions = useGame((s) => s.positions)
  const now = useClockNow(1000)
  const kbRef = useRef<KeyboardApi>(null)
  const equipped = keyboards.find((k) => k.id === equippedId) ?? keyboards[0]
  const position = equipped ? positions.find((p) => p.keyboardId === equipped.id) : undefined
  const quote = useQuote(position ? MARKET_BY_ID[position.marketId].symbol : '')
  const price = quote?.price

  // Profit warms the keyboard; loss dims it and vents steam.
  useEffect(() => {
    const api = kbRef.current
    if (!api) return
    if (!position || price == null) {
      api.setHeat(0)
      return
    }
    const m = markPosition(position, price, clock.now())
    api.setHeat(m.pnlPct / 5)
    if (m.pnlPct < -1 && Math.random() < 0.3) {
      const r = api.element()?.getBoundingClientRect()
      if (r) emit('steam', r.left + Math.random() * r.width, r.top + r.height * 0.3, 1, 1)
    }
  }, [position, price])

  if (!equipped) {
    return (
      <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">
        {t('dock.noKeyboard')}
      </section>
    )
  }

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('dock.title')}</span>
        <Info id="terminal.heat" />
      </h2>
      <KeyboardArt ref={kbRef} tier={equipped.tier} legend={equipped.legend} awake={equipped.tier !== 'standard' || position != null} />
      <div className="mt-2 text-xs font-bold leading-snug">{displayName(equipped)}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-dim">
        <span className="flex items-center gap-1 text-amber">
          {fmtLeverage(leverageOf(equipped.tier, equipped.plus))} <Info id="terminal.leverage" />
        </span>
        <span className="flex items-center gap-1">
          {t('dock.batteries', { fun: equipped.batteries, ranked: equipped.craftBatteries ?? 0 })} <Info id="terminal.battery" />
        </span>
        {equipped.trialEndsAt != null && (
          <span className="flex items-center gap-1">
            {t('dock.trial', { time: fmtClock(equipped.trialEndsAt - now) })} <Info id="bar.trial" />
          </span>
        )}
      </div>
      {keyboards.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {keyboards.map((k) => (
            <button
              key={k.id}
              type="button"
              onPointerDown={() => {
                useGame.getState().equip(k.id)
                play('click', { gain: 0.5 })
              }}
              className={`rounded-sm border px-2 py-1 text-[10px] ${k.id === equipped.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {tierName(k.tier)} +{k.plus}
              {k.trialEndsAt != null ? t('dock.trialSuffix') : ''}
            </button>
          ))}
          <Info id="terminal.equip" className="self-center" />
        </div>
      )}
    </section>
  )
}
