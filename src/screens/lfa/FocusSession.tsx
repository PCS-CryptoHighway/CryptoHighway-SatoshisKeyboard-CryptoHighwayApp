import { motion } from 'motion/react'
import { useTranslation } from '../../i18n'
import { msg } from '../../i18n/msg'
import { useEffect, useRef, useState } from 'react'
import { RARITY_COLOR } from '../../components/cosmetics/CosmeticGlyph'
import { Ring } from '../../components/fx/Ring'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { AccountButton } from '../../components/wallet/AccountGate'
import { MARKETS, MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtClock, fmtInt, fmtMultiplier, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { FOCUS, LFA_BASE_BY_ID, comboMultiplier, dropChance, focusDropCombo, loadoutEffects } from '@ch/sk-core/rules/lfa'
import { markPosition } from '@ch/sk-core/rules/perps'
import { getQuote, usePrices, useWatchSymbols } from '../../store/prices'
import { lfaLoadout, useGame, type LfaRun } from '../../store/store'
import { PriceChart } from '../terminal/PriceChart'
import { itemName } from './LfaItems'
import { palette } from '../../theme/palette'
import { currentLang } from '../../i18n/lang'
import { rarityLabel } from './lfaText'
import { printedTone } from '../../theme/yon'

const ALL_SYMBOLS = MARKETS.map((m) => m.symbol)
const START_ERROR = {
  'no-wallet': 'lfk:focus.error.noWallet',
  'no-keyboard': 'lfk:focus.error.noKeyboard',
  'no-funds': 'lfk:focus.error.noFunds',
  'no-gold': 'lfk:focus.error.noGold',
  busy: 'lfk:focus.error.busy',
} as const

// The focus half of LFA: a timed, intense session locked onto one coin.
export function FocusSession() {
  const { t } = useTranslation('lfk')
  const focus = useGame((s) => s.lfa.focus)
  const wallet = useGame((s) => s.wallet)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const items = useGame((s) => s.lfa.items)
  const loadoutIds = useGame((s) => s.lfa.loadout)
  const quotes = usePrices((s) => s.quotes)
  const now = useClockNow(250)
  const [coin, setCoin] = useState<MarketId>('BTC')
  const [durationMs, setDurationMs] = useState<number>(FOCUS.durationsMs[1])
  const [result, setResult] = useState<LfaRun | null>(null)
  const [banner, setBanner] = useState<{ id: number; text: string; color: string } | null>(null)
  const actionRef = useRef<HTMLDivElement>(null)
  const lastId = useRef<string | null>(null)
  const lastBeat = useRef(-1)
  const seq = useRef(0)
  useWatchSymbols(ALL_SYMBOLS)

  const say = (text: string, color = palette.accent) => {
    const id = ++seq.current
    setBanner({ id, text, color })
    window.setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 1_800)
  }

  // When the session ends (here, by the timer or from the engine), show its result.
  useEffect(() => {
    if (focus) {
      lastId.current = focus.id
      return
    }
    if (!lastId.current) return
    const run = useGame.getState().lfa.runs.find((r) => r.id === lastId.current)
    lastId.current = null
    if (!run) return
    setResult(run)
    if (run.grade === 'S' || run.grade === 'A') {
      play('chime', { gain: 0.8 })
      emitAt(actionRef.current, 'keycap', 60, 1.3)
    } else {
      play('thock', { gain: 0.6 })
    }
  }, [focus?.id])

  const market = MARKET_BY_ID[focus?.coin ?? coin]
  const price = quotes[market.symbol]?.price
  const remaining = focus ? Math.max(0, focus.endsAt - now) : durationMs
  const seconds = Math.ceil(remaining / 1000)

  useEffect(() => {
    if (!focus || seconds > 10 || seconds <= 0 || seconds === lastBeat.current) return
    lastBeat.current = seconds
    play('heartbeat', { gain: 0.5, rate: 1 + (10 - seconds) * 0.03 })
  }, [focus, seconds])

  const act = (action: 'long' | 'short' | 'close') => {
    const f = useGame.getState().lfa.focus
    const q = f ? getQuote(MARKET_BY_ID[f.coin].symbol) : undefined
    if (!f || !q) return
    if (action === 'close' && !f.position) return
    const r = useGame.getState().focusTrade({ action, price: q.price, now: clock.now() })
    if (r.status !== 'ok') {
      if (r.status === 'ended') say(t('focus.banner.timeUp'), palette.ember)
      return
    }
    const target = actionRef.current
    if (r.closed && r.outcome) {
      if (r.outcome.win) {
        play('zap', { gain: 0.5, rate: 1 + Math.min(r.outcome.comboAfter, 10) / 20 })
        emitAt(target, 'spark', 16 + r.outcome.comboAfter * 4, 1)
        say(t('focus.banner.combo', { points: fmtInt(r.outcome.points, currentLang()), combo: r.outcome.comboAfter }))
      } else if (r.outcome.broke) {
        play('hiss', { gain: 0.45 })
        emitAt(target, 'steam', 16, 1)
        say(t('focus.banner.comboBroken', { pnl: fmtSignedUsd(r.closed.pnlNet, currentLang()) }), palette.ember)
      } else {
        play('stamp', { gain: 0.5 })
        say(t('focus.banner.comboKept', { pnl: fmtSignedUsd(r.closed.pnlNet, currentLang()), item: 'STEADY SCOPE' }), palette.data)
      }
    }
    if (r.grant?.item) {
      play('rarity', { gain: 0.7, rate: r.grant.item.rarity === 'relic' ? 1.35 : 1.1 })
      emitAt(target, 'keycap', 40, 1.3)
      say(t('banner.drop', { item: itemName(r.grant.item), rarity: rarityLabel(r.grant.item.rarity) }), RARITY_COLOR[r.grant.item.rarity])
    } else if (r.grant && r.grant.gold > 0) {
      play('chime', { gain: 0.5 })
      say(t('banner.dropGold', { gold: fmtInt(r.grant.gold, currentLang()) }))
    }
    if (r.opened) play('thock', { gain: 0.7 })
  }

  const activate = (slot: number) => {
    const id = useGame.getState().lfa.loadout[slot]
    const it = id ? useGame.getState().lfa.items.find((i) => i.id === id) : null
    if (!it) return
    const active = LFA_BASE_BY_ID[it.baseId].active
    if (active.id !== 'lock-on' && active.id !== 'lucky-strike') {
      say(t('focus.banner.reflexOnly', { item: active.name.toUpperCase() }), palette.accentDim)
      return
    }
    if (useGame.getState().triggerFocusActive(it.id, clock.now())) {
      play('whoosh', { gain: 0.55 })
      say(active.name.toUpperCase(), palette.data)
    }
  }

  const end = () => {
    const f = useGame.getState().lfa.focus
    if (!f) return
    const q = getQuote(MARKET_BY_ID[f.coin].symbol)
    if (f.position && !q) return
    useGame.getState().finishFocus(q?.price ?? 0, clock.now())
  }

  const start = () => {
    const r = useGame.getState().startFocus({ coin, durationMs, now: clock.now() })
    if (r !== 'ok') {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: msg(START_ERROR[r], { stake: fmtUsd(FOCUS.stake, currentLang()) }) })
      return
    }
    setResult(null)
    lastBeat.current = -1
    play('wake', { gain: 0.6 })
    say(t('focus.banner.lockedOn', { coin }))
  }

  // Arrow up or L: long. Arrow down or S: short. Space or X: close. 1, 2, 3: item powers.
  useEffect(() => {
    if (!focus) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      const map: Record<string, () => void> = {
        ArrowUp: () => act('long'),
        KeyL: () => act('long'),
        ArrowDown: () => act('short'),
        KeyS: () => act('short'),
        Space: () => act('close'),
        KeyX: () => act('close'),
        Digit1: () => activate(0),
        Digit2: () => activate(1),
        Digit3: () => activate(2),
      }
      const fn = map[e.code]
      if (!fn) return
      e.preventDefault()
      fn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus?.id])

  const loadout = lfaLoadout({ items, loadout: loadoutIds, runs: [], firstDropDone: true, focus: null })
  const effects = loadoutEffects(loadout)

  if (!focus) {
    const leverage = kb ? leverageOf(kb.tier, kb.plus) : 1
    return (
      <section className="rounded-lg border border-line bg-panel p-3 text-xs">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {t('focus.title')} <Info id="lfa.focus" />
        </p>
        {result && (
          <div className="mb-3 flex flex-wrap items-center gap-4 rounded-md border border-amber-dim p-3">
            <motion.p initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="glow font-forge text-6xl font-bold text-amber">
              {result.grade}
            </motion.p>
            <div className="space-y-0.5 tabular-nums">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('focus.over', { coin: result.coin })}</p>
              <p className="text-lg font-bold">
                <span className={printedTone(fmtSignedUsd(result.pnl ?? 0, currentLang()))}>{fmtSignedUsd(result.pnl ?? 0, currentLang())}</span>{' '}
                <span className={printedTone(fmtPct(result.pnlPct ?? 0, currentLang()))}>({fmtPct(result.pnlPct ?? 0, currentLang())})</span>
              </p>
              <p className="flex items-center gap-1.5">
                {t('focus.resultLine', { score: fmtInt(result.score, currentLang()), trades: result.trades, hits: result.hits, combo: result.maxCombo })} <Info id="lfa.grade" />
              </p>
              <p className="text-amber">
                {t('result.gold', { gold: result.gold })}{result.drops > 0 ? ` · ${t(result.drops === 1 ? 'result.drop' : 'result.drops', { n: result.drops })}` : ''}
              </p>
            </div>
          </div>
        )}
        <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.coin')}</p>
        <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {MARKETS.map((m) => (
            <button key={m.id} type="button" onPointerDown={() => setCoin(m.id)} className={`rounded-md border px-2 py-2 text-left ${coin === m.id ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'}`}>
              <span className="block font-bold text-amber">{m.id}</span>
              <span className="block tabular-nums text-amber-dim">{quotes[m.symbol] ? `$${fmtPrice(quotes[m.symbol]!.price, currentLang())}` : '…'}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.length')}</p>
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {FOCUS.durationsMs.map((d) => (
            <button key={d} type="button" onPointerDown={() => setDurationMs(d)} className={`rounded-md border px-2 py-1.5 font-bold tabular-nums ${durationMs === d ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
              {t('focus.minutes', { min: d / 60_000 })}
            </button>
          ))}
        </div>
        <dl className="mt-3 space-y-1 tabular-nums">
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('focus.stakeLabel')}</dt>
            <dd>{t('focus.stakeValue', { stake: fmtUsd(FOCUS.stake, currentLang()) })}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('focus.keyboard')}</dt>
            <dd className="truncate text-right">{kb ? `${displayName(kb)} · ${fmtLeverage(leverage, currentLang())}` : t('focus.noneEquipped')}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('focus.battery')}</dt>
            <dd>{t('focus.batteryValue', { gold: batteryCost('fun', leverage).gold })}</dd>
          </div>
        </dl>
        {wallet ? (
          <button type="button" onPointerDown={start} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink">
            {t('focus.lockOnButton', { coin, min: durationMs / 60_000 })}
          </button>
        ) : (
          <AccountButton className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink">{t('focus.connectToStart')}</AccountButton>
        )}
        <p className="mt-2 text-[11px] text-amber-dim">{t('focus.keysHelp')}</p>
      </section>
    )
  }

  const mark = focus.position && price != null ? markPosition(focus.position, price, now) : null
  const equity = mark ? mark.equity : focus.balance
  const sessionPnl = equity - focus.stake
  const nextChance = dropChance(focusDropCombo(Math.max(2, focus.combo + 1)), effects.dropPct + (focus.lucky ? 100 : 0))
  const lockOn = focus.lockOnUntil != null && now < focus.lockOnUntil

  return (
    <section className="rounded-lg border border-amber-dim bg-panel p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Ring progress={remaining / (focus.endsAt - focus.startedAt)} size={58} barClass={remaining < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
            <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{fmtClock(remaining)}</span>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('focus.lockedOnMarket', { market: market.name.toUpperCase() })}</p>
            <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '…'}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 tabular-nums">
          <div>
            <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.session')}</p>
            <p className={`text-lg font-bold ${printedTone(fmtSignedUsd(sessionPnl, currentLang()))}`}>{fmtSignedUsd(sessionPnl, currentLang())}</p>
            <p className="text-amber-dim">{fmtUsd(equity, currentLang())}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
              {t('focus.combo')} <Info id="lfa.focus" />
            </p>
            <p className={`text-lg font-bold ${focus.combo >= 3 ? 'glow text-amber' : 'text-amber'}`}>{fmtMultiplier(focus.combo, currentLang(), { min: 0, max: 0 })}</p>
            <p className="text-amber-dim">{t('focus.nextMult', { mult: fmtNum(comboMultiplier(focus.combo + 1), currentLang(), 1) })}</p>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.points')}</p>
            <p className="text-lg font-bold text-amber">{fmtInt(focus.points, currentLang())}</p>
            <p className="flex items-center gap-1 text-amber-dim">
              {t('focus.dropChance', { pct: Math.round(nextChance * 100) })} <Info id="lfa.drops" />
            </p>
          </div>
        </div>
      </div>

      <div className="relative mt-3 h-[280px]">
        <PriceChart marketId={focus.coin} position={focus.position} />
        {banner && (
          <motion.p key={banner.id} initial={{ scale: 1.25, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }} className="pointer-events-none absolute inset-x-0 top-2 z-[2] text-center text-sm font-bold tracking-[0.18em]" style={{ color: banner.color }}>
            {banner.text}
          </motion.p>
        )}
      </div>

      <div ref={actionRef} data-no-info-press className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" onPointerDown={() => act('long')} className={`pressable rounded-md border-2 border-data py-3 font-bold tracking-[0.15em] text-data ${focus.position?.side === 'long' ? 'bg-data/20' : 'bg-panel-2'}`}>
          {t('focus.long')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.longKeys')}</span>
        </button>
        <button type="button" disabled={!focus.position} onPointerDown={() => act('close')} className="pressable rounded-md border-2 border-amber py-3 font-bold tracking-[0.15em] text-amber disabled:opacity-40">
          {t('focus.close')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.closeKeys')}</span>
        </button>
        <button type="button" onPointerDown={() => act('short')} className={`pressable rounded-md border-2 border-ember py-3 font-bold tracking-[0.15em] text-ember ${focus.position?.side === 'short' ? 'bg-ember/20' : 'bg-panel-2'}`}>
          {t('focus.short')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.shortKeys')}</span>
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span className="text-amber-dim">
          {focus.position && mark
            ? t('focus.position', { side: t(`focus.side.${focus.position.side}`), size: fmtUsd(focus.position.size, currentLang()), entry: fmtPrice(focus.position.entryPrice, currentLang()), pnl: fmtSignedUsd(mark.pnlNet, currentLang()), liq: fmtPrice(mark.liqPrice, currentLang()) })
            : t('focus.flat', { leverage: fmtLeverage(focus.leverage, currentLang()), balance: fmtUsd(focus.balance, currentLang()) })}
        </span>
        <span className="flex items-center gap-2">
          {lockOn && <span className="rounded-sm border border-data px-1.5 text-[10px] font-bold tracking-[0.15em] text-data">{t('focus.badge.lockOn')}</span>}
          {focus.lucky && <span className="rounded-sm border border-data px-1.5 text-[10px] font-bold tracking-[0.15em] text-data">{t('focus.badge.lucky')}</span>}
          <button type="button" onPointerDown={end} className="text-[11px] tracking-wider text-amber-dim underline decoration-amber-rule underline-offset-2 hover:text-amber">
            {t('focus.end')}
          </button>
        </span>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('focus.powers')} <Info id="lfa.powers" />
          </p>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {loadoutIds.map((id, slot) => {
              const it = items.find((i) => i.id === id)
              const active = it ? LFA_BASE_BY_ID[it.baseId].active : null
              const usable = active != null && (active.id === 'lock-on' || active.id === 'lucky-strike')
              const spent = it != null && focus.usedActives.includes(it.id)
              return (
                <button key={slot} type="button" disabled={!usable || spent} onPointerDown={() => activate(slot)} className={`rounded-md border px-1.5 py-1 text-left ${usable && !spent ? 'border-amber-dim' : 'border-line opacity-45'}`}>
                  <span className="block truncate font-bold text-amber">
                    {slot + 1} · {active ? active.name : t('slot.empty')}
                  </span>
                  <span className="block truncate text-[10px] text-amber-dim">{it ? (usable ? itemName(it) : t('focus.reflexOnly')) : '—'}</span>
                </button>
              )
            })}
          </div>
        </div>
        <ul className="max-h-[120px] space-y-0.5 overflow-y-auto tabular-nums">
          {focus.log.length === 0 ? (
            <li className="text-amber-faint">{t('focus.logEmpty')}</li>
          ) : (
            focus.log.map((l) => (
              <li key={l.at} className="flex justify-between gap-2">
                <span className="text-amber-dim">
                  {t(`focus.side.${l.side}`)} {l.win ? t('focus.log.combo', { combo: l.combo }) : l.combo > 0 ? t('focus.log.kept') : t('focus.log.broken')}
                </span>
                <span className={printedTone(fmtSignedUsd(l.pnl, currentLang()))}>
                  {fmtSignedUsd(l.pnl, currentLang())}
                  {l.points > 0 ? ` · +${fmtInt(l.points, currentLang())}` : ''}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  )
}
