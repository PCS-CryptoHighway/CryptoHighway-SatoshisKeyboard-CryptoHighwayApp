import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtAmount, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { t as tGlobal, useTranslation } from '../../i18n'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { openPosition, quote as quoteCosts, type Side } from '@ch/sk-core/rules/perps'
import { getQuote, useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { useTerminal } from './terminalStore'

export function optionalNumber(s: string): number | null {
  const n = Number(s)
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}

export function triggerProblem(side: Side, price: number, tp: number | null, sl: number | null): string | null {
  if (tp != null && (side === 'long' ? tp <= price : tp >= price)) return tGlobal(`terminal:order.problem.tp.${side}`)
  if (sl != null && (side === 'long' ? sl >= price : sl <= price)) return tGlobal(`terminal:order.problem.sl.${side}`)
  return null
}

function Row({ label, value, info }: { label: string; value: ReactNode; info?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="flex items-center gap-1.5 text-amber-dim">
        {label} {info}
      </dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, suffix }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; suffix?: string }) {
  return (
    <label className="flex flex-col gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
      {label}
      <span className="flex items-center rounded-sm border border-line bg-ink focus-within:border-amber-dim">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent px-2 py-1.5 text-xs text-amber placeholder:text-amber-faint focus:outline-none"
        />
        {suffix && <span className="pr-2 text-[10px] text-amber-faint">{suffix}</span>}
      </span>
    </label>
  )
}

export function OrderPanel() {
  const { t } = useTranslation('terminal')
  const marketId = useTerminal((s) => s.marketId)
  const form = useTerminal((s) => s.form)
  const mode = useGame((s) => s.terminalMode)
  const market = MARKET_BY_ID[marketId]
  const live = useQuote(market.symbol)
  const sol = useQuote('SOLUSDT')
  const usd = useGame((s) => s.balances.usd)
  const gold = useGame((s) => s.balances.gold)
  const h2o = useGame((s) => s.balances.h2o)
  const keyboard = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId))
  const busy = useGame((s) => s.positions.some((p) => p.keyboardId === s.equippedId))
  const [batteryFor, setBatteryFor] = useState<Side | null>(null)

  const craft = mode === 'ranked'
  const trialInCraft = craft && keyboard?.trialEndsAt != null
  const leverage = keyboard ? leverageOf(keyboard.tier, keyboard.plus) : null
  const margin = Number(form.margin)
  const costs = live && leverage && margin > 0 ? quoteCosts(market, form.side, margin, leverage, live.price) : null
  const battery = leverage ? batteryCost(mode, leverage) : null
  const fee = craft ? networkFeeInH2O(sol?.price ?? DEMO.nft.solUsdFallback, DEMO.nft.h2oUsd, DEMO.nft.marginPct) : 0
  const loaded = keyboard ? (craft ? (keyboard.craftBatteries ?? 0) : keyboard.batteries) : 0
  const canAffordBattery = battery != null && gold + 1e-9 >= battery.gold && h2o + 1e-9 >= battery.h2o + fee
  const filledAt = useTerminal((s) => s.filledAt)
  const filledBy = useTerminal((s) => s.filledBy)
  const patch = useTerminal.getState().patchForm

  const open = (side: Side, target?: HTMLElement | null) => {
    patch({ side })
    const q = getQuote(market.symbol)
    const game = useGame.getState()
    const kb = game.keyboards.find((k) => k.id === game.equippedId)
    if (!kb || !q) return
    if (craft && kb.trialEndsAt != null) {
      pushToast({ tone: 'risk', title: t('order.trialStays'), body: t('order.trialStaysBody') })
      return
    }
    const lev = leverageOf(kb.tier, kb.plus)
    if (!(margin > 0)) {
      pushToast({ tone: 'risk', title: t('order.enterMargin') })
      return
    }
    const tp = optionalNumber(form.tp)
    const sl = optionalNumber(form.sl)
    const problem = triggerProblem(side, q.price, tp, sl)
    if (problem) {
      pushToast({ tone: 'risk', title: problem })
      return
    }
    if ((craft ? (kb.craftBatteries ?? 0) : kb.batteries) < 1) {
      setBatteryFor(side)
      play('tick', { gain: 0.4 })
      return
    }
    const now = clock.now()
    const pos = openPosition({ id: `pos-${now}`, market, side, margin, leverage: lev, markPrice: q.price, now, keyboardId: kb.id, mode, tp, sl, trailPct: optionalNumber(form.trailPct) })
    const result = game.openPosition(pos)
    if (result === 'ok') {
      play('click', { gain: craft ? 0.5 : 1 })
      play('thock', { gain: 0.8 })
      game.markStreak(now)
      setBatteryFor(null)
      const r = target?.getBoundingClientRect()
      if (r && !craft) emit('spark', r.left + r.width / 2, r.top + r.height / 2, 24, 1)
      pushToast({ tone: 'good', title: t('order.opened', { side: side.toUpperCase(), market: market.id, leverage: fmtLeverage(lev), mode: t(`mode.${mode}`) }), body: t('order.openedBody', { price: fmtPrice(pos.entryPrice), size: fmtUsd(pos.size) }) })
    } else if (result === 'no-battery') {
      setBatteryFor(side)
    } else if (result === 'trial-in-craft') {
      pushToast({ tone: 'risk', title: t('order.trialStays') })
    } else {
      pushToast({ tone: 'risk', title: result === 'busy' ? t('order.busy') : t('order.noUsd'), body: result === 'busy' ? t('order.busyBody') : undefined })
    }
  }

  const loadAndOpen = (side: Side) => {
    const game = useGame.getState()
    if (!keyboard) return
    if (!game.loadBattery(keyboard.id, mode, fee)) {
      pushToast({ tone: 'risk', title: craft ? t('order.noGoldH2o') : t('order.noGold') })
      return
    }
    play('clang', { gain: 0.25, rate: 1.8 })
    open(side)
  }

  if (!keyboard || leverage == null) {
    return (
      <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">
        {t('order.noKeyboard')}
      </section>
    )
  }

  const batteryText = battery ? (craft ? t('order.cost.ranked', { gold: fmtAmount(battery.gold, 1), h2o: fmtAmount(battery.h2o, 1) }) : t('order.cost.fun', { gold: fmtAmount(battery.gold, 1) })) : ''

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>
          {t('order.title', { mode: t(`mode.${mode}`), market: market.id })}
        </span>
        <span className="flex items-center gap-1 text-amber">
          {fmtLeverage(leverage)} <Info id="terminal.leverage" />
        </span>
      </h2>

      {trialInCraft && (
        <p className="mb-2 flex items-center gap-1.5 rounded-sm border border-ember/60 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">
          {t('order.trialStaysLine')} <Info id="craft.trial" />
        </p>
      )}

      {filledBy && Date.now() - filledAt < 6_000 && (
        <p className="mb-2 flex items-center justify-between gap-2 rounded-sm border border-data-dim bg-data/10 px-2 py-1 text-[11px] text-data">
          {filledBy === 'SK·AI' ? t('order.filledByAi') : t('order.filledByPlayer', { handle: filledBy })}
          <Info id={filledBy === 'SK·AI' ? 'agent.panel' : 'social.board'} />
        </p>
      )}
      <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.15em] text-amber-dim">
        {t('order.side')} <Info id="terminal.side" />
      </p>
      <div className="grid grid-cols-2 gap-2">
        {(['long', 'short'] as const).map((side) => (
          <motion.button
            key={side}
            type="button"
            whileTap={{ y: 4 }}
            disabled={busy || trialInCraft}
            onPointerDown={(e) => open(side, e.currentTarget)}
            className={`flex flex-col items-center rounded-lg border-2 py-2.5 font-bold shadow-[0_6px_0_var(--color-key-shadow)] disabled:opacity-40 ${
              side === 'long' ? 'border-data text-data' : 'border-ember text-ember'
            } ${form.side === side ? 'bg-amber/10' : 'bg-panel-2'}`}
          >
            <span className="text-lg tracking-[0.2em]">{side === 'long' ? t('side.long') : t('side.short')}</span>
          </motion.button>
        ))}
      </div>
      {busy && <p className="mt-2 text-[11px] text-amber-dim">{t('order.busyLine')}</p>}

      {batteryFor && (
        <div className="mt-3 rounded-md border border-amber bg-amber/5 p-2.5 text-xs">
          <div className="flex items-center justify-between font-bold">
            {craft ? t('order.batteryEmpty.ranked') : t('order.batteryEmpty.fun')} <Info id={craft ? 'craft.battery' : 'terminal.battery'} />
          </div>
          <p className="mt-1 text-amber-dim">
            {t('order.batteryOpens', {
              cost: craft ? t('order.costWithFee', { cost: batteryText, fee: fmtAmount(fee, 2) }) : batteryText,
              keyboard: displayName(keyboard),
            })}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {canAffordBattery ? (
              <button type="button" onPointerDown={() => loadAndOpen(batteryFor)} className="pressable rounded-sm bg-amber px-3 py-1.5 font-bold text-ink">
                {t('order.loadAndOpen', { side: batteryFor.toUpperCase() })}
              </button>
            ) : (
              <button type="button" onPointerDown={() => useGame.getState().buyDemoGold(500)} className="pressable rounded-sm bg-amber px-3 py-1.5 font-bold text-ink">
                {t('order.buyGold')}
              </button>
            )}
            <button type="button" onPointerDown={() => setBatteryFor(null)} className="px-2 text-amber-dim hover:text-amber">
              {t('common:notNow')}
            </button>
          </div>
          {craft && !canAffordBattery && battery && h2o + 1e-9 < battery.h2o + fee && <p className="mt-1.5 text-[11px] text-ember">{t('order.noH2o')}</p>}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2">
          <Field label={t('order.margin')} value={form.margin} onChange={(v) => patch({ margin: v })} placeholder="250" suffix="USD" />
          <div className="mt-1 flex gap-1">
            {[0.1, 0.25, 0.5, 1].map((f) => (
              <button
                key={f}
                type="button"
                onPointerDown={() => patch({ margin: String(Math.floor(usd * f * 100) / 100) })}
                className="flex-1 rounded-sm border border-line py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber"
              >
                {f === 1 ? t('order.max') : `${f * 100}%`}
              </button>
            ))}
            <Info id="terminal.margin" className="self-center" />
          </div>
        </div>
        <Field label={t('order.takeProfit')} value={form.tp} onChange={(v) => patch({ tp: v })} placeholder={t('order.pricePlaceholder')} />
        <Field label={t('order.stopLoss')} value={form.sl} onChange={(v) => patch({ sl: v })} placeholder={t('order.pricePlaceholder')} />
        <div className="col-span-2 sm:col-span-4">
          <Field label={t('order.trailingStop')} value={form.trailPct} onChange={(v) => patch({ trailPct: v })} placeholder={t('order.distancePlaceholder')} suffix="%" />
        </div>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
        {t('order.optional')} <Info id="terminal.orders" />
      </p>

      {costs && (
        <dl className="mt-3 space-y-1 border-t border-line pt-2 text-[11px]">
          <Row label={t('order.row.size')} value={fmtUsd(costs.size)} info={<Info id="terminal.margin" />} />
          <Row label={t('order.row.entry')} value={`$${fmtPrice(costs.entryPrice)}`} />
          <Row label={t('order.row.openFee')} value={fmtUsd(costs.openFee)} info={<Info id="terminal.costs" />} />
          <Row label={t('order.row.impact')} value={fmtUsd(costs.impactFee)} />
          <Row label={t('order.row.slippage')} value={fmtUsd(costs.slippageUsd)} />
          <Row label={t('order.row.closeFee')} value={fmtUsd(costs.closeFee)} />
          <Row label={t('order.row.borrow')} value={t('order.perHour', { value: fmtUsd(costs.borrowPerHour) })} info={<Info id="terminal.costs" />} />
          <Row label={t('order.row.liquidation')} value={<span className="text-ember">${fmtPrice(costs.liqPrice)}</span>} info={<Info id="terminal.liquidation" />} />
          <Row label={t('order.row.battery')} value={t('order.batteryLoaded', { cost: batteryText, loaded })} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />
          {craft && <Row label={t('order.row.networkFee')} value={t('order.networkFeeValue', { fee: fmtAmount(fee, 2) })} info={<Info id="craft.fee" />} />}
          <p className="pt-1 text-[10px] text-amber-dim">
            {t('order.jupiterCompare', { cost: fmtUsd(costs.openCosts + costs.closeFee) })}
          </p>
        </dl>
      )}
    </section>
  )
}
