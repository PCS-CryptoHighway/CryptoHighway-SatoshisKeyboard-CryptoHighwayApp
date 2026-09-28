import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { DEMO } from '../../config/demo-params'
import { MARKET_BY_ID } from '../../config/markets'
import { clock } from '../../core/clock'
import { fmtAmount, fmtPrice, fmtUsd } from '../../core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '../../sim/keyboard'
import { networkFeeInH2O } from '../../sim/nft'
import { openPosition, quote as quoteCosts, type Side } from '../../sim/perps'
import { getQuote, useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { useTerminal } from './terminalStore'

export function optionalNumber(s: string): number | null {
  const n = Number(s)
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}

export function triggerProblem(side: Side, price: number, tp: number | null, sl: number | null): string | null {
  if (tp != null && (side === 'long' ? tp <= price : tp >= price)) return `Take-profit must be ${side === 'long' ? 'above' : 'below'} the price for a ${side}.`
  if (sl != null && (side === 'long' ? sl >= price : sl <= price)) return `Stop-loss must be ${side === 'long' ? 'below' : 'above'} the price for a ${side}.`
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
      pushToast({ tone: 'risk', title: 'Trial keyboards stay in Play', body: 'Equip your own keyboard to compete for KEYS.' })
      return
    }
    const lev = leverageOf(kb.tier, kb.plus)
    if (!(margin > 0)) {
      pushToast({ tone: 'risk', title: 'Enter a margin first' })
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
      pushToast({ tone: 'good', title: `Opened ${side.toUpperCase()} ${market.id} · ${fmtLeverage(lev)} · ${mode.toUpperCase()}`, body: `Entry $${fmtPrice(pos.entryPrice)} · size ${fmtUsd(pos.size)}` })
    } else if (result === 'no-battery') {
      setBatteryFor(side)
    } else if (result === 'trial-in-craft') {
      pushToast({ tone: 'risk', title: 'Trial keyboards stay in Play' })
    } else {
      pushToast({ tone: 'risk', title: result === 'busy' ? 'One position per keyboard' : 'Not enough virtual dollars', body: result === 'busy' ? 'Close it or equip another keyboard.' : undefined })
    }
  }

  const loadAndOpen = (side: Side) => {
    const game = useGame.getState()
    if (!keyboard) return
    if (!game.loadBattery(keyboard.id, mode, fee)) {
      pushToast({ tone: 'risk', title: craft ? 'Not enough gold or H2O for a Craft battery' : 'Not enough gold for a battery' })
      return
    }
    play('clang', { gain: 0.25, rate: 1.8 })
    open(side)
  }

  if (!keyboard || leverage == null) {
    return (
      <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">
        No keyboard equipped. Connect a wallet to get your Standard keyboard, or play the first minute for a trial Paragon.
      </section>
    )
  }

  const batteryText = battery ? (craft ? `${fmtAmount(battery.gold, 1)} gold + ${fmtAmount(battery.h2o, 1)} H2O` : `${fmtAmount(battery.gold, 1)} gold`) : ''

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>
          NEW POSITION · {mode.toUpperCase()} · {market.id}
        </span>
        <span className="flex items-center gap-1 text-amber">
          {fmtLeverage(leverage)} <Info id="terminal.leverage" />
        </span>
      </h2>

      {trialInCraft && (
        <p className="mb-2 flex items-center gap-1.5 rounded-sm border border-ember/60 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">
          Trial keyboards stay in Play. Equip your own keyboard to compete for KEYS. <Info id="craft.trial" />
        </p>
      )}

      {filledBy && Date.now() - filledAt < 6_000 && (
        <p className="mb-2 flex items-center justify-between gap-2 rounded-sm border border-data-dim bg-data/10 px-2 py-1 text-[11px] text-data">
          {filledBy === 'SK·AI' ? 'SK·AI filled this order. The key is yours.' : `Copied from ${filledBy}: market and side. Your keyboard sets the leverage.`}
          <Info id={filledBy === 'SK·AI' ? 'agent.panel' : 'social.board'} />
        </p>
      )}
      <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.15em] text-amber-dim">
        SIDE <Info id="terminal.side" />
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
            <span className="text-lg tracking-[0.2em]">{side === 'long' ? '↑ LONG' : '↓ SHORT'}</span>
          </motion.button>
        ))}
      </div>
      {busy && <p className="mt-2 text-[11px] text-amber-dim">This keyboard already carries a position. One position per keyboard.</p>}

      {batteryFor && (
        <div className="mt-3 rounded-md border border-amber bg-amber/5 p-2.5 text-xs">
          <div className="flex items-center justify-between font-bold">
            {craft ? 'Craft battery empty' : 'Battery empty'} <Info id={craft ? 'craft.battery' : 'terminal.battery'} />
          </div>
          <p className="mt-1 text-amber-dim">
            One battery opens one position: {batteryText}
            {craft ? ` + ${fmtAmount(fee, 2)} H2O network fee` : ''} on {displayName(keyboard)}.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {canAffordBattery ? (
              <button type="button" onPointerDown={() => loadAndOpen(batteryFor)} className="pressable rounded-sm bg-amber px-3 py-1.5 font-bold text-ink">
                Load and open {batteryFor.toUpperCase()}
              </button>
            ) : (
              <button type="button" onPointerDown={() => useGame.getState().buyDemoGold(500)} className="pressable rounded-sm bg-amber px-3 py-1.5 font-bold text-ink">
                Buy 500 gold · demo, nothing is charged
              </button>
            )}
            <button type="button" onPointerDown={() => setBatteryFor(null)} className="px-2 text-amber-dim hover:text-amber">
              Not now
            </button>
          </div>
          {craft && !canAffordBattery && battery && h2o + 1e-9 < battery.h2o + fee && <p className="mt-1.5 text-[11px] text-ember">Not enough H2O. Earn it on Play leaderboards or open the Craft battery with fewer x.</p>}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2">
          <Field label="MARGIN" value={form.margin} onChange={(v) => patch({ margin: v })} placeholder="250" suffix="USD" />
          <div className="mt-1 flex gap-1">
            {[0.1, 0.25, 0.5, 1].map((f) => (
              <button
                key={f}
                type="button"
                onPointerDown={() => patch({ margin: String(Math.floor(usd * f * 100) / 100) })}
                className="flex-1 rounded-sm border border-line py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber"
              >
                {f === 1 ? 'MAX' : `${f * 100}%`}
              </button>
            ))}
            <Info id="terminal.margin" className="self-center" />
          </div>
        </div>
        <Field label="TAKE-PROFIT" value={form.tp} onChange={(v) => patch({ tp: v })} placeholder="price" />
        <Field label="STOP-LOSS" value={form.sl} onChange={(v) => patch({ sl: v })} placeholder="price" />
        <div className="col-span-2 sm:col-span-4">
          <Field label="TRAILING STOP" value={form.trailPct} onChange={(v) => patch({ trailPct: v })} placeholder="distance" suffix="%" />
        </div>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
        Stop-loss, take-profit and trailing stop are optional <Info id="terminal.orders" />
      </p>

      {costs && (
        <dl className="mt-3 space-y-1 border-t border-line pt-2 text-[11px]">
          <Row label="Size" value={fmtUsd(costs.size)} info={<Info id="terminal.margin" />} />
          <Row label="Entry (est.)" value={`$${fmtPrice(costs.entryPrice)}`} />
          <Row label="Open fee" value={fmtUsd(costs.openFee)} info={<Info id="terminal.costs" />} />
          <Row label="Price impact" value={fmtUsd(costs.impactFee)} />
          <Row label="Slippage (est.)" value={fmtUsd(costs.slippageUsd)} />
          <Row label="Close fee (est.)" value={fmtUsd(costs.closeFee)} />
          <Row label="Borrow" value={`${fmtUsd(costs.borrowPerHour)} / h`} info={<Info id="terminal.costs" />} />
          <Row label="Liquidation" value={<span className="text-ember">${fmtPrice(costs.liqPrice)}</span>} info={<Info id="terminal.liquidation" />} />
          <Row label="Battery" value={`${batteryText} · ${loaded} loaded`} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />
          {craft && <Row label="Network fee" value={`${fmtAmount(fee, 2)} H2O · Kora pays the SOL`} info={<Info id="craft.fee" />} />}
          <p className="pt-1 text-[10px] text-amber-dim">
            On Jupiter Perps this position would cost about {fmtUsd(costs.openCosts + costs.closeFee)} to open and close, plus borrow. Demo parameters.
          </p>
        </dl>
      )}
    </section>
  )
}
