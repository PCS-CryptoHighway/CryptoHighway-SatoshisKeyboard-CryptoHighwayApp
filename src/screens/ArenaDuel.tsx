import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Ring } from '../components/fx/Ring'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { AccountButton } from '../components/wallet/AccountGate'
import { MARKETS, MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { fmtClock, fmtInt, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { useTranslation } from '../i18n'
import { Trans, msg } from '../i18n/msg'
import { emitAt } from '../fx/particles'
import { ARENA, botPnlPct, leagueLadder, leagueOf } from '@ch/sk-core/rules/arena'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { markPosition } from '@ch/sk-core/rules/perps'
import { getQuote, usePrices, useWatchSymbols } from '../store/prices'
import { useGame, type DuelRecord } from '../store/store'
import { PriceChart } from './terminal/PriceChart'
import { useM4Crowd } from '../store/sunucu/m4'
import { ServerDuelPage } from './arena/ServerArena'
import { ArenaHeader, PnlBar, TradeKeys, useTradeKeys, type TradeAction } from './arena/ArenaShared'
import { currentLang } from '../i18n/lang'
import { fmtAgoT } from '../i18n/ago'
import { printedTone } from '../theme/yon'

const ALL_SYMBOLS = MARKETS.map((m) => m.symbol)
const INTRO_MS = 2_400
const FORFEIT_ARM_MS = 2_500
const START_ERROR = {
  'no-wallet': 'duel.error.noWallet',
  'no-keyboard': 'error.noKeyboard',
  'no-gold': 'error.noGold',
  'no-price': 'duel.error.noPrice',
  busy: 'duel.error.busy',
  'no-opponent': 'duel.error.noOpponent',
} as const

const OUTCOME = { 1: { labelKey: 'duel.outcome.victory', color: 'text-data' }, 0.5: { labelKey: 'duel.outcome.draw', color: 'text-amber' }, 0: { labelKey: 'duel.outcome.defeat', color: 'text-ember' } } as const

// A signed-in player with the server crowd plays real players on the game server (W8); otherwise this browser's
// arena, which never seats a bot (KARAR 21) and says so.
export function ArenaDuel() {
  const crowd = useM4Crowd()
  return crowd ? <ServerDuelPage /> : <LocalArenaDuel />
}

function LocalArenaDuel() {
  const { t } = useTranslation('arena')
  const duel = useGame((s) => s.arena.duel)
  const duels = useGame((s) => s.arena.duels)
  const elo = useGame((s) => s.arena.elo)
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const quotes = usePrices((s) => s.quotes)
  const now = useClockNow(250)
  const [market, setMarket] = useState<MarketId>('BTC')
  const [durationMs, setDurationMs] = useState<number>(ARENA.duelDurationsMs[1])
  const [introUntil, setIntroUntil] = useState(0)
  const [result, setResult] = useState<DuelRecord | null>(null)
  const lastId = useRef<string | null>(null)
  const lastBeat = useRef(-1)
  const keysRef = useRef<HTMLDivElement>(null)
  useWatchSymbols(ALL_SYMBOLS)

  // When the duel ends (here, by the clock or from the engine), show the result.
  useEffect(() => {
    if (duel) {
      lastId.current = duel.id
      return
    }
    if (!lastId.current) return
    const record = useGame.getState().arena.duels.find((d) => d.id === lastId.current)
    lastId.current = null
    if (!record) return
    setResult(record)
    if (record.outcome === 1) {
      play('chime', { gain: 0.8 })
      emitAt(keysRef.current, 'keycap', 70, 1.4)
    } else if (record.outcome === 0) {
      play('hiss', { gain: 0.6 })
    } else {
      play('thock', { gain: 0.6 })
    }
  }, [duel?.id])

  const remaining = duel ? Math.max(0, duel.endsAt - now) : durationMs
  const seconds = Math.ceil(remaining / 1000)
  useEffect(() => {
    if (!duel || seconds > 10 || seconds <= 0 || seconds === lastBeat.current) return
    lastBeat.current = seconds
    play('heartbeat', { gain: 0.5, rate: 1 + (10 - seconds) * 0.03 })
  }, [duel, seconds])

  const start = (m: MarketId, d: number) => {
    const q = getQuote(MARKET_BY_ID[m].symbol)
    const r = useGame.getState().startDuel({ market: m, durationMs: d, price: q?.price ?? 0, now: clock.now() })
    if (r !== 'ok') {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: msg(`arena:${START_ERROR[r]}`) })
      return
    }
    setResult(null)
    lastBeat.current = -1
    setIntroUntil(Date.now() + INTRO_MS)
    play('whoosh', { gain: 0.7 })
    play('clang', { gain: 0.45, rate: 0.9 })
  }

  const act = (action: TradeAction) => {
    if (Date.now() < introUntil) return
    const d = useGame.getState().arena.duel
    const q = d ? getQuote(MARKET_BY_ID[d.market].symbol) : undefined
    if (!d || !q || (action === 'close' ? !d.position : d.position?.side === action)) return
    const closed = useGame.getState().duelTrade({ action, price: q.price, now: clock.now() })
    if (closed) {
      play(closed.pnlNet >= 0 ? 'zap' : 'hiss', { gain: 0.45 })
      emitAt(keysRef.current, closed.pnlNet >= 0 ? 'spark' : 'steam', 14, 0.8)
    }
    if (action !== 'close') play('thock', { gain: 0.7 })
  }

  useTradeKeys(duel != null, act)

  const [forfeitArmedAt, setForfeitArmedAt] = useState(0)
  const forfeitArmed = Date.now() - forfeitArmedAt < FORFEIT_ARM_MS

  // Nobody stops the clock early: the first press arms Forfeit, a second one within 2.5 seconds gives the duel up as a loss.
  const forfeit = () => {
    if (Date.now() - forfeitArmedAt >= FORFEIT_ARM_MS) {
      setForfeitArmedAt(Date.now())
      play('thock', { gain: 0.35, rate: 0.8 })
      return
    }
    setForfeitArmedAt(0)
    const d = useGame.getState().arena.duel
    if (!d) return
    const q = getQuote(MARKET_BY_ID[d.market].symbol)
    if (d.position && !q) return
    useGame.getState().finishDuel(q?.price ?? 0, clock.now(), true)
  }

  const recent = (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('duel.yourDuels')} <Info id="arena.elo" />
      </p>
      {duels.length === 0 ? (
        <p className="text-amber-dim">{t('duel.noDuels')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {duels.slice(0, 6).map((d) => (
            <li key={d.id} className="flex items-center gap-2">
              <b className={`w-9 ${OUTCOME[d.outcome].color}`}>{d.outcome === 1 ? t('duel.short.win') : d.outcome === 0 ? t('duel.short.loss') : t('duel.short.draw')}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {d.opponent.handle} · {d.market}
                {d.forfeit ? t('duel.forfeitTag') : ''}
              </span>
              <span className={d.eloAfter >= d.eloBefore ? 'text-data' : 'text-ember'}>
                {d.eloAfter >= d.eloBefore ? '+' : ''}
                {d.eloAfter - d.eloBefore}
              </span>
              <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - d.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  if (!duel) {
    const leverage = kb ? leverageOf(kb.tier, kb.plus) : 1
    const ladder = leagueLadder(seed, elo)
    return (
      <div className="min-h-dvh">
        <AppBar />
        <main className="mx-auto max-w-[1180px] px-3 py-4">
          <ArenaHeader now={now} active="duel" />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              {result && (
                <div ref={keysRef} className="mb-3 rounded-md border border-amber-dim p-3 text-center">
                  <motion.p initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 360, damping: 16 }} className={`glow font-forge text-5xl font-bold ${OUTCOME[result.outcome].color}`}>
                    {result.forfeit ? t('duel.outcome.forfeit') : t(OUTCOME[result.outcome].labelKey)}
                  </motion.p>
                  <p className="mt-2 tabular-nums">
                    <Trans
                      t={t}
                      i18nKey="duel.resultPcts"
                      values={{ youPct: fmtPct(result.youPct, currentLang()), them: result.opponent.handle, themPct: fmtPct(result.themPct, currentLang()) }}
                      components={{ you: <b className={printedTone(fmtPct(result.youPct, currentLang()))} />, them: <b className={printedTone(fmtPct(result.themPct, currentLang()))} /> }}
                    />
                  </p>
                  <p className="mt-1 flex items-center justify-center gap-1.5 tabular-nums text-amber">
                    <Trans t={t} i18nKey="duel.eloChange" values={{ before: fmtInt(result.eloBefore, currentLang()), after: fmtInt(result.eloAfter, currentLang()) }} components={{ b: <b /> }} />{' '}
                    <span className={result.eloAfter >= result.eloBefore ? 'text-data' : 'text-ember'}>
                      ({result.eloAfter >= result.eloBefore ? '+' : ''}
                      {result.eloAfter - result.eloBefore})
                    </span>
                    <Info id="arena.elo" />
                  </p>
                  <p className="flex items-center justify-center gap-1.5 text-amber-dim tabular-nums">
                    <span>
                      {t(result.trades === 1 ? 'duel.rewardsOne' : 'duel.rewardsMany', { gold: result.gold, points: result.points, trades: result.trades })}
                    </span>
                    <Info id="arena.rewards" />
                  </p>
                  <button type="button" onPointerDown={() => start(result.market, result.durationMs)} className="pressable mt-2 rounded-md border border-amber px-4 py-1.5 font-bold tracking-[0.12em] text-amber">
                    {t('duel.rematch', { market: result.market, min: result.durationMs / 60_000 })}
                  </button>
                </div>
              )}
              <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('duel.newDuel')} <Info id="arena.duel" />
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {MARKETS.map((m) => (
                  <button key={m.id} type="button" onPointerDown={() => setMarket(m.id)} className={`rounded-md border px-2 py-2 text-left ${market === m.id ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'}`}>
                    <span className="block font-bold text-amber">{m.id}</span>
                    <span className="block tabular-nums text-amber-dim">{quotes[m.symbol] ? `$${fmtPrice(quotes[m.symbol]!.price, currentLang())}` : '…'}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {ARENA.duelDurationsMs.map((d) => (
                  <button key={d} type="button" onPointerDown={() => setDurationMs(d)} className={`rounded-md border px-2 py-1.5 font-bold tabular-nums ${durationMs === d ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
                    {t('duel.minutes', { min: d / 60_000 })}
                  </button>
                ))}
              </div>
              <dl className="mt-3 space-y-1 tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-amber-dim">{t('duel.balanceLabel')}</dt>
                  <dd>{t('duel.balanceValue', { amount: fmtUsd(ARENA.balance, currentLang()) })}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-amber-dim">{t('duel.yourKeyboard')}</dt>
                  <dd className="truncate text-right">{kb ? `${displayName(kb)} · ${fmtLeverage(leverage, currentLang())}` : t('duel.noneEquipped')}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="flex items-center gap-1 text-amber-dim">
                    {t('duel.battery')} <Info id="arena.page" />
                  </dt>
                  <dd>{t('duel.batteryValue', { gold: batteryCost('fun', leverage).gold })}</dd>
                </div>
              </dl>
              {wallet ? (
                <button type="button" onPointerDown={() => start(market, durationMs)} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink">
                  {t('duel.find', { market, min: durationMs / 60_000 })}
                </button>
              ) : (
                <AccountButton className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink">{t('duel.error.noWallet')}</AccountButton>
              )}
              <p className="mt-2 text-[11px] text-amber-dim">{t('duel.hint')}</p>
            </section>
            <aside className="space-y-3">
              <section className="rounded-lg border border-line bg-panel p-3 text-xs">
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  {t('duel.leagueAround', { league: leagueOf(elo).name.toUpperCase() })} <Info id="arena.elo" />
                </p>
                <ul className="space-y-0.5 tabular-nums">
                  {ladder.map((r) => (
                    <li key={r.handle} className={`flex justify-between rounded-sm px-1.5 py-0.5 ${r.you ? 'border border-amber bg-amber/10 font-bold text-amber' : 'text-amber-dim'}`}>
                      <span>{r.you ? (wallet?.handle ?? t('player.you')) : r.handle}</span>
                      <span>{fmtInt(r.elo, currentLang())}</span>
                    </li>
                  ))}
                </ul>
              </section>
              {recent}
            </aside>
          </div>
        </main>
      </div>
    )
  }

  const m = MARKET_BY_ID[duel.market]
  const price = quotes[m.symbol]?.price
  const mark = duel.position && price != null ? markPosition(duel.position, price, now) : null
  const equity = mark ? mark.equity : duel.balance
  const youPct = (equity / ARENA.balance - 1) * 100
  const themPct = price != null ? botPnlPct(duel.opponent, now - duel.startedAt, price / duel.startPrice - 1) : 0
  const scale = Math.max(0.5, Math.abs(youPct), Math.abs(themPct))
  const intro = Date.now() < introUntil

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        <ArenaHeader now={now} active="duel" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="relative rounded-lg border border-amber-dim bg-panel p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Ring progress={remaining / duel.durationMs} size={58} barClass={remaining < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
                  <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{fmtClock(remaining)}</span>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.25em] text-amber-dim">
                    {t('duel.liveKicker', { min: duel.durationMs / 60_000, market: m.name.toUpperCase() })}
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '…'}</p>
                </div>
              </div>
              <span className="flex items-center gap-1.5">
                <button type="button" onPointerDown={forfeit} className={`text-[11px] tracking-wider underline underline-offset-2 ${forfeitArmed ? 'font-bold text-ember decoration-ember' : 'text-amber-dim decoration-amber-rule hover:text-amber'}`}>
                  {forfeitArmed ? t('duel.forfeitArmed') : t('duel.forfeit')}
                </button>
                <Info id="arena.duel" />
              </span>
            </div>

            <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
              <PnlBar label={wallet?.handle ?? t('player.you')} pct={youPct} scale={scale} you leading={youPct > themPct + ARENA.drawBandPct} tier={kb?.tier} />
              <PnlBar label={`${duel.opponent.handle} · ${fmtInt(duel.opponent.elo, currentLang())} · ${fmtLeverage(duel.opponent.leverage, currentLang())}`} pct={themPct} scale={scale} you={false} leading={themPct > youPct + ARENA.drawBandPct} tier={duel.opponent.tier} />
            </div>

            <div className="relative mt-3 h-[260px]">
              <PriceChart marketId={duel.market} position={duel.position} />
            </div>

            <div ref={keysRef} className="mt-3">
              <TradeKeys position={duel.position} onAct={act} disabled={intro} />
            </div>
            <p className="mt-2 tabular-nums text-amber-dim">
              {duel.position && mark
                ? t('position.open', { side: t(duel.position.side === 'long' ? 'side.long' : 'side.short'), size: fmtUsd(duel.position.size, currentLang()), entry: fmtPrice(duel.position.entryPrice, currentLang()), pnl: fmtSignedUsd(mark.pnlNet, currentLang()), liq: fmtPrice(mark.liqPrice, currentLang()) })
                : t(duel.trades === 1 ? 'duel.flatOne' : 'duel.flatMany', { leverage: fmtLeverage(duel.leverage, currentLang()), balance: fmtUsd(duel.balance, currentLang()), trades: duel.trades })}
            </p>

            <AnimatePresence>
              {intro && (
                <motion.div key="vs" initial={{ opacity: 0.5 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 flex items-center justify-center gap-3 rounded-lg bg-ink/95 p-4 sm:gap-8">
                  <motion.div initial={{ x: -70 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="min-w-0 text-center">
                    <KeyboardIcon tier={kb?.tier ?? 'standard'} size={76} />
                    <p className="mt-1 truncate font-bold text-amber">{wallet?.handle ?? t('player.you')}</p>
                    <p className="tabular-nums text-amber-dim">
                      {fmtInt(duel.elo, currentLang())} · {fmtLeverage(duel.leverage, currentLang())}
                    </p>
                  </motion.div>
                  <motion.p initial={{ scale: 2.6, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 14 }} className="glow font-forge text-5xl font-bold text-ember">
                    {t('duel.vs')}
                  </motion.p>
                  <motion.div initial={{ x: 70 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="min-w-0 text-center">
                    <KeyboardIcon tier={duel.opponent.tier} size={76} />
                    <p className="mt-1 truncate font-bold text-amber">{duel.opponent.handle}</p>
                    <p className="tabular-nums text-amber-dim">
                      {fmtInt(duel.opponent.elo, currentLang())} · {fmtLeverage(duel.opponent.leverage, currentLang())}
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
          <aside className="space-y-3">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('duel.rules')} <Info id="arena.duel" />
              </p>
              <ul className="list-disc space-y-1 pl-4 text-amber-dim">
                <li>{t('duel.rule.balance', { balance: fmtUsd(ARENA.balance, currentLang()) })}</li>
                <li>{t('duel.rule.leverage')}</li>
                <li>{t('duel.rule.bell')}</li>
                <li>{t('duel.rule.rewards')}</li>
              </ul>
            </section>
            {recent}
          </aside>
        </div>
      </main>
    </div>
  )
}
