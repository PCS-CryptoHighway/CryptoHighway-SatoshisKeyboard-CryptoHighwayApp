import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { AccountGate } from '../../components/wallet/AccountGate'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { decimalInputChars, fmtAmount, fmtPercent, fmtPrice, fmtUsd, parseDecimalInput, toInputText } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { t as tGlobal, useTranslation } from '../../i18n'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { openPosition, quote as quoteCosts, type Side } from '@ch/sk-core/rules/perps'
import type { ApiFailure } from '../../api/client'
import { useSession } from '../../api/session'
import type { Battery, TerminalMarketId } from '../../api/terminal'
import { getQuote, useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { centsToUsd } from '../../api/ekonomi'
import { useServerBalances } from '../../store/sunucu/ekonomi'
import { TERMINAL_SOURCE, openServerPosition, useServerQuote } from '../../store/sunucu/terminal'
import { useTerminal } from './terminalStore'
import { currentLang } from '../../i18n/lang'

// A typed price or distance in the app's language (both marks are read: TR "2,99" is 2.99, never 299).
export function optionalNumber(s: string): number | null {
  const n = parseDecimalInput(s, currentLang())
  return n != null && n > 0 ? n : null
}

export function triggerProblem(side: Side, price: number, tp: number | null, sl: number | null): string | null {
  if (tp != null && (side === 'long' ? tp <= price : tp >= price)) return tGlobal(`terminalScreen:order.problem.tp.${side}`)
  if (sl != null && (side === 'long' ? sl >= price : sl <= price)) return tGlobal(`terminalScreen:order.problem.sl.${side}`)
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
          onChange={(e) => onChange(decimalInputChars(e.target.value))}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent px-2 py-1.5 text-xs text-amber placeholder:text-amber-faint focus:outline-none"
        />
        {suffix && <span className="pr-2 text-[10px] text-amber-faint">{suffix}</span>}
      </span>
    </label>
  )
}

// The network fee in H2O is the game server's (the quote's `battery.networkFeeH2o`; terminal.rules.ts sends 0: no
// on-chain step). A row only when the server charges one; no "none" row, no fee priced here (KARAR 75 a, Kural 3).
export const serverNetworkFee = (battery: Battery | null | undefined): number | null => (battery && battery.networkFeeH2o > 0 ? battery.networkFeeH2o : null)

// The browser's own engine (prototype): the keyboard, its batteries and the in-browser position. It charges no network
// fee: the game server has none to say for it.
function LocalOrderPanel() {
  const { t } = useTranslation('terminalScreen')
  const noWallet = useGame((s) => s.wallet == null)
  // X108 (X76-W C5): the one "no keyboard" line on the Terminal. The trial Paragon comes only from the first minute
  // (onboarding StrikeStage `grantTrial`), so its offer is said only while that minute is still ahead.
  const trialAhead = useGame((s) => !s.onboardingDone)
  const noKeyboardLine = trialAhead ? t('order.noKeyboard') : t('dock.noKeyboard')
  const marketId = useTerminal((s) => s.marketId)
  const form = useTerminal((s) => s.form)
  const mode = useGame((s) => s.terminalMode)
  const market = MARKET_BY_ID[marketId]
  const live = useQuote(market.symbol)
  const usd = useGame((s) => s.balances.usd)
  const gold = useGame((s) => s.balances.gold)
  const h2o = useGame((s) => s.balances.h2o)
  const keyboard = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId))
  const busy = useGame((s) => s.positions.some((p) => p.keyboardId === s.equippedId))
  const [batteryFor, setBatteryFor] = useState<Side | null>(null)

  const craft = mode === 'ranked'
  const trialInCraft = craft && keyboard?.trialEndsAt != null
  const leverage = keyboard ? leverageOf(keyboard.tier, keyboard.plus) : null
  const margin = parseDecimalInput(form.margin, currentLang()) ?? Number.NaN
  const costs = live && leverage && margin > 0 ? quoteCosts(market, form.side, margin, leverage, live.price) : null
  const battery = leverage ? batteryCost(mode, leverage) : null
  const loaded = keyboard ? (craft ? (keyboard.craftBatteries ?? 0) : keyboard.batteries) : 0
  const canAffordBattery = battery != null && gold + 1e-9 >= battery.gold && h2o + 1e-9 >= battery.h2o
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
      pushToast({ tone: 'good', title: t('order.opened', { side: side.toUpperCase(), market: market.id, leverage: fmtLeverage(lev, currentLang()), mode: t(`mode.${mode}`) }), body: t('order.openedBody', { price: fmtPrice(pos.entryPrice, currentLang()), size: fmtUsd(pos.size, currentLang()) }) })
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
    if (!game.loadBattery(keyboard.id, mode)) {
      pushToast({ tone: 'risk', title: craft ? t('order.noGoldH2o') : t('order.noGold') })
      return
    }
    play('clang', { gain: 0.25, rate: 1.8 })
    open(side)
  }

  if (!keyboard || leverage == null) {
    return (
      noWallet ? (
        <AccountGate line={noKeyboardLine} className="rounded-md text-xs" />
      ) : (
        <section className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">
          {noKeyboardLine}
        </section>
      )
    )
  }

  const batteryText = battery ? (craft ? t('order.cost.ranked', { gold: fmtAmount(battery.gold, currentLang(), 1), h2o: fmtAmount(battery.h2o, currentLang(), 1) }) : t('order.cost.fun', { gold: fmtAmount(battery.gold, currentLang(), 1) })) : ''

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>
          {t('terminal:yeniPozisyon', { p1: t(`mode.${mode}`), p2: market.id })}
        </span>
        <span className="flex items-center gap-1 text-amber">
          {fmtLeverage(leverage, currentLang())} <Info id="terminal.leverage" />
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
        {t('terminal:taraf')} <Info id="terminal.side" />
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
              cost: batteryText,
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
          {craft && !canAffordBattery && battery && h2o + 1e-9 < battery.h2o && <p className="mt-1.5 text-[11px] text-ember">{t('order.noH2o')}</p>}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2">
          <Field label={t('terminal:marjin')} value={form.margin} onChange={(v) => patch({ margin: v })} placeholder="250" suffix="USD" />
          <div className="mt-1 flex gap-1">
            {[0.1, 0.25, 0.5, 1].map((f) => (
              <button
                key={f}
                type="button"
                onPointerDown={() => patch({ margin: toInputText(Math.floor(usd * f * 100) / 100, currentLang()) })}
                className="flex-1 rounded-sm border border-line py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber"
              >
                {f === 1 ? t('terminal:max') : fmtPercent(f * 100, currentLang())}
              </button>
            ))}
            <Info id="terminal.margin" className="self-center" />
          </div>
        </div>
        <Field label={t('terminal:tp')} value={form.tp} onChange={(v) => patch({ tp: v })} placeholder={t('terminal:fiyat')} />
        <Field label={t('terminal:sl')} value={form.sl} onChange={(v) => patch({ sl: v })} placeholder={t('terminal:fiyat')} />
        <div className="col-span-2 sm:col-span-4">
          <Field label={t('terminal:trail')} value={form.trailPct} onChange={(v) => patch({ trailPct: v })} placeholder={t('terminal:mesafe')} suffix="%" />
        </div>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
        {t('order.optional')} <Info id="terminal.orders" />
      </p>

      {costs && (
        <dl className="mt-3 space-y-1 border-t border-line pt-2 text-[11px]">
          <Row label={t('terminal:k.size')} value={fmtUsd(costs.size, currentLang())} info={<Info id="terminal.margin" />} />
          <Row label={t('terminal:k.entry')} value={`$${fmtPrice(costs.entryPrice, currentLang())}`} />
          <Row label={t('terminal:k.openFee')} value={fmtUsd(costs.openFee, currentLang())} info={<Info id="terminal.costs" />} />
          <Row label={t('terminal:k.impact')} value={fmtUsd(costs.impactFee, currentLang())} />
          <Row label={t('terminal:k.slippage')} value={fmtUsd(costs.slippageUsd, currentLang())} />
          <Row label={t('terminal:k.closeFee')} value={fmtUsd(costs.closeFee, currentLang())} />
          <Row label={t('terminal:k.borrow')} value={t('order.perHour', { value: fmtUsd(costs.borrowPerHour, currentLang()) })} info={<Info id="terminal.costs" />} />
          <Row label={t('terminal:k.liq')} value={<span className="text-ember">${fmtPrice(costs.liqPrice, currentLang())}</span>} info={<Info id="terminal.liquidation" />} />
          <Row label={t('terminal:k.battery')} value={t('order.batteryLoaded', { cost: batteryText, loaded })} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />
          <p className="pt-1 text-[10px] text-amber-dim">
            {t('order.jupiterCompare', { cost: fmtUsd(costs.openCosts + costs.closeFee, currentLang()) })}
          </p>
        </dl>
      )}
    </section>
  )
}

// ── the terminal on the game server ─────────────────────────────────────────────────────────────────────────────

export type ServerRefusal = { reason: ApiFailure; status?: number; code?: string; details?: Record<string, unknown> }

// One honest line for a request the server did not carry out, in the player's language. Never a made-up result.
export function serverRefusal(r: ServerRefusal, ctx: { market: string; side?: Side; close?: boolean }): string {
  if (r.reason === 'signed-out') return tGlobal('terminalScreen:server.signedOut')
  if (r.reason === 'malformed') return tGlobal('terminalScreen:server.malformed')
  // 404s with the server's own code are about that thing, not a closed terminal.
  if (r.code === 'POSITION_NOT_FOUND') return tGlobal('terminalScreen:server.code.POSITION_NOT_FOUND')
  if (r.code === 'PLAYER_NOT_FOUND') return tGlobal('terminalScreen:server.code.PLAYER_NOT_FOUND')
  if (r.code === 'KEYBOARD_NOT_FOUND') return tGlobal('terminalScreen:server.code.KEYBOARD_NOT_FOUND')
  if (r.code === 'SIGNING_KEY_MISSING') return tGlobal('terminalScreen:server.code.SIGNING_KEY_MISSING')
  if (r.reason === 'closed') return tGlobal('terminalScreen:server.closed')
  if (r.reason === 'offline') return tGlobal('terminalScreen:server.offline')
  switch (r.code) {
    case 'PRICE_OFFLINE':
      return tGlobal(ctx.close ? 'terminalScreen:server.code.PRICE_OFFLINE.close' : 'terminalScreen:server.code.PRICE_OFFLINE', { market: ctx.market })
    case 'POSITION_OPEN':
      return tGlobal('terminalScreen:order.busyLine')
    case 'NO_FUNDS':
      return tGlobal('terminalScreen:order.noUsd')
    case 'NO_BATTERY':
      return tGlobal('terminalScreen:server.code.NO_BATTERY', { gold: typeof r.details?.gold === 'number' ? fmtAmount(r.details.gold, currentLang(), 0) : '—' })
    case 'TRIGGER_INVALID': {
      const field = r.details?.field
      if (field === 'trailPct') return tGlobal('terminalScreen:server.code.trailPct')
      if ((field === 'tp' || field === 'sl') && ctx.side) return tGlobal(`terminalScreen:order.problem.${field}.${ctx.side}`)
      return tGlobal('terminalScreen:server.refused', { code: r.code })
    }
    case 'MARGIN_TOO_SMALL':
    case 'RANKED_NOT_OPEN':
    case 'ACCOUNT_REQUIRED':
    case 'POSITION_STATE_CHANGED':
    case 'TRIAL_IN_RANKED':
    case 'KEYBOARD_CHANGED':
    case 'COPY_BLOCKED':
    case 'NOTHING_TO_COPY':
    case 'MASTER_NOT_EQUIPPABLE':
    case 'TRIAL_ENDED':
    case 'LEGEND_LOST':
    case 'EQUIP_BUSY':
      return tGlobal(`terminalScreen:server.code.${r.code}`)
    case 'MATCH_MARKET':
      // Server 136 opens the match's market (terminal.service istemciHatasi { marketId }, KARAR 85); an answer without
      // it keeps the generic line rather than "played on —".
      return typeof r.details?.marketId === 'string' && r.details.marketId !== ''
        ? tGlobal('terminalScreen:server.code.MATCH_MARKET', { market: r.details.marketId })
        : tGlobal('terminalScreen:server.refused', { code: r.code })
    default:
      return tGlobal('terminalScreen:server.refused', { code: r.code ?? String(r.status ?? '') })
  }
}

// The trailing distance the server takes: (0, 100) % (terminal.rules.ts tetikSorunu).
export const trailProblem = (trailPct: number | null): string | null => (trailPct != null && !(trailPct > 0 && trailPct < 100) ? tGlobal('terminalScreen:server.code.trailPct') : null)

const SIDES: readonly Side[] = ['long', 'short']

// While the server says one of these, an open cannot happen: the keys are not drawn (no key that does nothing).
const BLOCKING = new Set(['RANKED_NOT_OPEN', 'ACCOUNT_REQUIRED', 'TRIAL_IN_RANKED'])

// The share-of-balance keys (10 · 25 · 50 % · MAX) fill the margin from the server's virtual-dollar balance
// (GET /sk/wallet, cents), floored to the cent. No balance from the server → no keys (a key that fills in a guess
// is worse than none).
export const MARGIN_SHARES = [0.1, 0.25, 0.5, 1] as const
export function marginShare(usdCents: number, share: number): string {
  return String(Math.floor(usdCents * share) / 100)
}

function ServerOrderPanel() {
  const { t } = useTranslation('terminalScreen')
  const marketId = useTerminal((s) => s.marketId)
  const form = useTerminal((s) => s.form)
  const filledAt = useTerminal((s) => s.filledAt)
  const filledBy = useTerminal((s) => s.filledBy)
  const mode = useGame((s) => s.terminalMode)
  const uid = useSession((s) => s.uid)
  const market = MARKET_BY_ID[marketId]
  const margin = parseDecimalInput(form.margin, currentLang()) ?? Number.NaN
  const quote = useServerQuote(uid && margin > 0 ? { marketId: marketId as TerminalMarketId, side: form.side, margin, mode } : null)
  const [pending, setPending] = useState(false)
  const patch = useTerminal.getState().patchForm
  const { balances } = useServerBalances()
  const craft = mode === 'ranked'
  const q = quote?.data ?? null
  const failure = quote?.failure
  const blocked = failure != null && (failure.reason === 'closed' || failure.reason === 'signed-out' || BLOCKING.has(failure.code ?? ''))
  // The keys are pressable but dim while the server has no live price or does not answer (§4.5).
  const dim = failure != null && !blocked

  const open = async (side: Side, target?: HTMLElement | null) => {
    patch({ side })
    if (pending) return
    if (!(margin > 0)) {
      pushToast({ tone: 'risk', title: t('order.enterMargin') })
      return
    }
    const tp = optionalNumber(form.tp)
    const sl = optionalNumber(form.sl)
    const trailPct = optionalNumber(form.trailPct)
    const live = getQuote(market.symbol)
    const problem = (live ? triggerProblem(side, live.price, tp, sl) : null) ?? trailProblem(trailPct)
    if (problem) {
      pushToast({ tone: 'risk', title: problem })
      return
    }
    setPending(true)
    const r = await openServerPosition({ marketId: marketId as TerminalMarketId, side, margin, mode, tp, sl, trailPct })
    setPending(false)
    if (!r.ok) {
      play('tick', { gain: 0.4 })
      pushToast({ tone: 'risk', title: serverRefusal(r, { market: market.id, side }) })
      return
    }
    play('click', { gain: craft ? 0.5 : 1 })
    play('thock', { gain: 0.8 })
    const rect = target?.getBoundingClientRect()
    if (rect && !craft) emit('spark', rect.left + rect.width / 2, rect.top + rect.height / 2, 24, 1)
    const p = r.data
    pushToast({
      tone: 'good',
      title: t('order.opened', { side: p.side.toUpperCase(), market: p.marketId, leverage: fmtLeverage(p.leverage, currentLang()), mode: t(`mode.${mode}`) }),
      body: p.entryPrice != null ? t('order.openedBody', { price: fmtPrice(p.entryPrice, currentLang()), size: fmtUsd(p.sizeUsd, currentLang()) }) : undefined,
    })
  }

  const header = (
    <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
      <span>{t('terminal:yeniPozisyon', { p1: t(`mode.${mode}`), p2: market.id })}</span>
      <span className="flex items-center gap-1 text-amber">
        {q?.keyboard && <span className="max-w-[16ch] truncate text-amber-dim normal-case tracking-normal">{q.keyboard.name} ·</span>}
        {q ? fmtLeverage(q.leverage, currentLang()) : '—'} <Info id="terminal.leverage" />
      </span>
    </h2>
  )

  if (!uid) {
    return (
      <section className="rounded-lg border border-line bg-panel p-3">
        {header}
        <AccountGate line={t('server.signedOut')} info={<Info id="terminal.side" />} framed={false} className="text-xs" />
      </section>
    )
  }

  const priceAge = q ? Math.max(0, Math.round((clock.now() - Date.parse(q.priceAt)) / 1000)) : null
  const networkFee = serverNetworkFee(q?.battery)
  const batteryText = q ? (q.battery.h2o > 0 ? t('order.cost.ranked', { gold: fmtAmount(q.battery.gold, currentLang(), 1), h2o: fmtAmount(q.battery.h2o, currentLang(), 1) }) : t('order.cost.fun', { gold: fmtAmount(q.battery.gold, currentLang(), 1) })) : ''

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      {header}
      {filledBy && Date.now() - filledAt < 6_000 && (
        <p className="mb-2 flex items-center justify-between gap-2 rounded-sm border border-data-dim bg-data/10 px-2 py-1 text-[11px] text-data">
          {filledBy === 'SK·AI' ? t('order.filledByAi') : t('order.filledByPlayer', { handle: filledBy })}
          <Info id={filledBy === 'SK·AI' ? 'agent.panel' : 'social.board'} />
        </p>
      )}
      {failure && <p className={`mb-2 rounded-sm border px-2 py-1.5 text-[11px] ${blocked ? 'border-ember/60 bg-ember/10 text-ember' : 'border-line text-amber-dim'}`}>{serverRefusal(failure, { market: market.id, side: form.side })}</p>}
      {!blocked && (
        <>
          <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.15em] text-amber-dim">
            {t('terminal:taraf')} <Info id="terminal.side" />
          </p>
          <div className="grid grid-cols-2 gap-2">
            {SIDES.map((side) => (
              <motion.button
                key={side}
                type="button"
                whileTap={{ y: 4 }}
                aria-busy={pending}
                onPointerDown={(e) => void open(side, e.currentTarget)}
                className={`flex flex-col items-center rounded-lg border-2 py-2.5 font-bold shadow-[0_6px_0_var(--color-key-shadow)] ${dim || pending ? 'opacity-40' : ''} ${
                  side === 'long' ? 'border-data text-data' : 'border-ember text-ember'
                } ${form.side === side ? 'bg-amber/10' : 'bg-panel-2'}`}
              >
                <span className="text-lg tracking-[0.2em]">{side === 'long' ? t('side.long') : t('side.short')}</span>
              </motion.button>
            ))}
          </div>
        </>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2">
          <Field label={t('terminal:marjin')} value={form.margin} onChange={(v) => patch({ margin: v })} placeholder="250" suffix="USD" />
          <div className="mt-1 flex gap-1">
            {balances &&
              MARGIN_SHARES.map((f) => (
                <button
                  key={f}
                  type="button"
                  data-share={f}
                  onPointerDown={() => patch({ margin: toInputText(Number(marginShare(balances.usdCents, f)), currentLang()) })}
                  className="flex-1 rounded-sm border border-line py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber"
                >
                  {f === 1 ? t('terminal:max') : fmtPercent(f * 100, currentLang())}
                </button>
              ))}
            <Info id="terminal.margin" className="self-center" />
          </div>
          {balances && <p className="mt-0.5 text-[10px] text-amber-faint">{t('order.balanceServer', { usd: fmtUsd(centsToUsd(balances.usdCents), currentLang()) })}</p>}
        </div>
        <Field label={t('terminal:tp')} value={form.tp} onChange={(v) => patch({ tp: v })} placeholder={t('terminal:fiyat')} />
        <Field label={t('terminal:sl')} value={form.sl} onChange={(v) => patch({ sl: v })} placeholder={t('terminal:fiyat')} />
        <div className="col-span-2 sm:col-span-4">
          <Field label={t('terminal:trail')} value={form.trailPct} onChange={(v) => patch({ trailPct: v })} placeholder={t('terminal:mesafe')} suffix="%" />
        </div>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
        {t('order.optional')} <Info id="terminal.orders" />
      </p>

      {quote === undefined && margin > 0 && <p className="mt-3 text-[11px] text-amber-dim">{t('server.asking')}</p>}
      {q && (
        <dl className="mt-3 space-y-1 border-t border-line pt-2 text-[11px]">
          <Row label={t('terminal:k.size')} value={fmtUsd(q.size, currentLang())} info={<Info id="terminal.margin" />} />
          <Row label={t('terminal:k.entry')} value={`$${fmtPrice(q.entryPrice, currentLang())}`} />
          <Row label={t('terminal:k.openFee')} value={fmtUsd(q.openFee, currentLang())} info={<Info id="terminal.costs" />} />
          <Row label={t('terminal:k.impact')} value={fmtUsd(q.impactFee, currentLang())} />
          <Row label={t('terminal:k.slippage')} value={fmtUsd(q.slippageUsd, currentLang())} />
          <Row label={t('terminal:k.closeFee')} value={fmtUsd(q.closeFee, currentLang())} />
          <Row label={t('terminal:k.borrow')} value={t('order.perHour', { value: fmtUsd(q.borrowPerHour, currentLang()) })} info={<Info id="terminal.costs" />} />
          <Row label={t('terminal:k.liq')} value={<span className="text-ember">${fmtPrice(q.liqPrice, currentLang())}</span>} info={<Info id="terminal.liquidation" />} />
          <Row label={t('terminal:k.battery')} value={batteryText} info={<Info id={craft ? 'craft.battery' : 'terminal.battery'} />} />
          {networkFee != null && <Row label={t('terminal:k.networkFee')} value={t('order.networkFeeValue', { fee: fmtAmount(networkFee, currentLang(), 2) })} info={<Info id="craft.fee" />} />}
          <p className="pt-1 text-[10px] text-amber-dim">{t('order.jupiterCompare', { cost: fmtUsd(q.openCosts + q.closeFee, currentLang()) })}</p>
          <p className="text-[10px] text-amber-faint">{t('server.priceAt', { price: fmtPrice(q.markPrice, currentLang()), age: priceAge })}</p>
        </dl>
      )}
    </section>
  )
}

export function OrderPanel() {
  return TERMINAL_SOURCE === 'server' ? <ServerOrderPanel /> : <LocalOrderPanel />
}
