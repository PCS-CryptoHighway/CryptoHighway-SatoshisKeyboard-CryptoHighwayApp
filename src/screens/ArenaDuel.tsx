import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Ring } from '../components/fx/Ring'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { MARKETS, MARKET_BY_ID, type MarketId } from '../config/markets'
import { clock } from '../core/clock'
import { fmtAgo, fmtClock, fmtInt, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { ARENA, botPnlPct, leagueLadder, leagueOf } from '../sim/arena'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '../sim/keyboard'
import { markPosition } from '../sim/perps'
import { getQuote, usePrices, useWatchSymbols } from '../store/prices'
import { useGame, type DuelRecord } from '../store/store'
import { PriceChart } from './terminal/PriceChart'
import { ArenaHeader, PnlBar, TradeKeys, useTradeKeys, type TradeAction } from './arena/ArenaShared'

const ALL_SYMBOLS = MARKETS.map((m) => m.symbol)
const INTRO_MS = 2_400
const FORFEIT_ARM_MS = 2_500
const START_ERROR = {
  'no-wallet': 'Connect a wallet to duel',
  'no-keyboard': 'Equip a keyboard first',
  'no-gold': 'Not enough gold for the battery',
  'no-price': 'Waiting for the live price',
  busy: 'A duel is already running',
} as const

const OUTCOME = { 1: { label: 'VICTORY', color: 'text-data' }, 0.5: { label: 'DRAW', color: 'text-amber' }, 0: { label: 'DEFEAT', color: 'text-ember' } } as const

export function ArenaDuel() {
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
      pushToast({ tone: 'risk', title: START_ERROR[r] })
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
        YOUR DUELS <Info id="arena.elo" />
      </p>
      {duels.length === 0 ? (
        <p className="text-amber-dim">No duels yet.</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {duels.slice(0, 6).map((d) => (
            <li key={d.id} className="flex items-center gap-2">
              <b className={`w-9 ${OUTCOME[d.outcome].color}`}>{d.outcome === 1 ? 'WIN' : d.outcome === 0 ? 'LOSS' : 'DRAW'}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {d.opponent.handle} · {d.market}
                {d.forfeit ? ' · forfeit' : ''}
              </span>
              <span className={d.eloAfter >= d.eloBefore ? 'text-data' : 'text-ember'}>
                {d.eloAfter >= d.eloBefore ? '+' : ''}
                {d.eloAfter - d.eloBefore}
              </span>
              <span className="w-10 text-right text-amber-faint">{fmtAgo(now - d.at)}</span>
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
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              {result && (
                <div ref={keysRef} className="mb-3 rounded-md border border-amber-dim p-3 text-center">
                  <motion.p initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 360, damping: 16 }} className={`glow font-forge text-5xl font-bold ${OUTCOME[result.outcome].color}`}>
                    {result.forfeit ? 'FORFEIT' : OUTCOME[result.outcome].label}
                  </motion.p>
                  <p className="mt-2 tabular-nums">
                    You <b className={result.youPct >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(result.youPct)}</b> · {result.opponent.handle} <b className={result.themPct >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(result.themPct)}</b>
                  </p>
                  <p className="mt-1 flex items-center justify-center gap-1.5 tabular-nums text-amber">
                    ELO {fmtInt(result.eloBefore)} → <b>{fmtInt(result.eloAfter)}</b>{' '}
                    <span className={result.eloAfter >= result.eloBefore ? 'text-data' : 'text-ember'}>
                      ({result.eloAfter >= result.eloBefore ? '+' : ''}
                      {result.eloAfter - result.eloBefore})
                    </span>
                    <Info id="arena.elo" />
                  </p>
                  <p className="flex items-center justify-center gap-1.5 text-amber-dim tabular-nums">
                    <span>
                      +{result.gold} gold · +{result.points} arena points · {result.trades} {result.trades === 1 ? 'trade' : 'trades'}
                    </span>
                    <Info id="arena.rewards" />
                  </p>
                  <button type="button" onPointerDown={() => start(result.market, result.durationMs)} className="pressable mt-2 rounded-md border border-amber px-4 py-1.5 font-bold tracking-[0.12em] text-amber">
                    REMATCH · {result.market} · {result.durationMs / 60_000} MIN
                  </button>
                </div>
              )}
              <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                NEW DUEL · SAME MARKET, SAME BALANCE <Info id="arena.duel" />
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {MARKETS.map((m) => (
                  <button key={m.id} type="button" onPointerDown={() => setMarket(m.id)} className={`rounded-md border px-2 py-2 text-left ${market === m.id ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'}`}>
                    <span className="block font-bold text-amber">{m.id}</span>
                    <span className="block tabular-nums text-amber-dim">{quotes[m.symbol] ? `$${fmtPrice(quotes[m.symbol]!.price)}` : '…'}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {ARENA.duelDurationsMs.map((d) => (
                  <button key={d} type="button" onPointerDown={() => setDurationMs(d)} className={`rounded-md border px-2 py-1.5 font-bold tabular-nums ${durationMs === d ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
                    {d / 60_000} min
                  </button>
                ))}
              </div>
              <dl className="mt-3 space-y-1 tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-amber-dim">Balance, both sides</dt>
                  <dd>{fmtUsd(ARENA.balance)} · separate from your own</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-amber-dim">Your keyboard</dt>
                  <dd className="truncate text-right">{kb ? `${displayName(kb)} · ${fmtLeverage(leverage)}` : 'none equipped'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="flex items-center gap-1 text-amber-dim">
                    Battery <Info id="arena.page" />
                  </dt>
                  <dd>{batteryCost('play', leverage).gold} gold · no H2O</dd>
                </div>
              </dl>
              <button type="button" disabled={!wallet} onPointerDown={() => start(market, durationMs)} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink disabled:opacity-40">
                {wallet ? `FIND AN OPPONENT · ${market} · ${durationMs / 60_000} MIN` : 'Connect a wallet to duel'}
              </button>
              <p className="mt-2 text-[11px] text-amber-dim">The higher percent PnL at the bell wins. ↑ or L long, ↓ or S short, Space or X close.</p>
            </section>
            <aside className="space-y-3">
              <section className="rounded-lg border border-line bg-panel p-3 text-xs">
                <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  {leagueOf(elo).name.toUpperCase()} LEAGUE · AROUND YOU <Info id="arena.elo" />
                </p>
                <ul className="space-y-0.5 tabular-nums">
                  {ladder.map((r) => (
                    <li key={r.handle} className={`flex justify-between rounded-sm px-1.5 py-0.5 ${r.you ? 'border border-amber bg-amber/10 font-bold text-amber' : 'text-amber-dim'}`}>
                      <span>{r.you ? (wallet?.handle ?? 'you') : r.handle}</span>
                      <span>{fmtInt(r.elo)}</span>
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
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="relative rounded-lg border border-amber-dim bg-panel p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Ring progress={remaining / duel.durationMs} size={58} barClass={remaining < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
                  <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{fmtClock(remaining)}</span>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.25em] text-amber-dim">
                    DUEL · {duel.durationMs / 60_000} MIN · {m.name.toUpperCase()}
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price)}` : '…'}</p>
                </div>
              </div>
              <span className="flex items-center gap-1.5">
                <button type="button" onPointerDown={forfeit} className={`text-[11px] tracking-wider underline underline-offset-2 ${forfeitArmed ? 'font-bold text-ember decoration-ember' : 'text-amber-dim decoration-amber-faint hover:text-amber'}`}>
                  {forfeitArmed ? 'Press again to forfeit' : 'Forfeit'}
                </button>
                <Info id="arena.duel" />
              </span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <PnlBar label={wallet?.handle ?? 'you'} pct={youPct} scale={scale} you leading={youPct > themPct + ARENA.drawBandPct} tier={kb?.tier} />
              <PnlBar label={`${duel.opponent.handle} · ${fmtInt(duel.opponent.elo)} · ${fmtLeverage(duel.opponent.leverage)}`} pct={themPct} scale={scale} you={false} leading={themPct > youPct + ARENA.drawBandPct} tier={duel.opponent.tier} />
            </div>

            <div className="relative mt-3 h-[260px]">
              <PriceChart marketId={duel.market} position={duel.position} />
            </div>

            <div ref={keysRef} className="mt-3">
              <TradeKeys position={duel.position} onAct={act} disabled={intro} />
            </div>
            <p className="mt-2 tabular-nums text-amber-dim">
              {duel.position && mark
                ? `${duel.position.side.toUpperCase()} ${fmtUsd(duel.position.size)} at $${fmtPrice(duel.position.entryPrice)} · ${fmtSignedUsd(mark.pnlNet)} · liq $${fmtPrice(mark.liqPrice)}`
                : `Flat · ${fmtLeverage(duel.leverage)} on the whole ${fmtUsd(duel.balance)} duel balance · ${duel.trades} ${duel.trades === 1 ? 'trade' : 'trades'}`}
            </p>

            <AnimatePresence>
              {intro && (
                <motion.div key="vs" initial={{ opacity: 0.5 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 flex items-center justify-center gap-3 rounded-lg bg-ink/95 p-4 sm:gap-8">
                  <motion.div initial={{ x: -70 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="min-w-0 text-center">
                    <KeyboardIcon tier={kb?.tier ?? 'standard'} size={76} />
                    <p className="mt-1 truncate font-bold text-amber">{wallet?.handle ?? 'you'}</p>
                    <p className="tabular-nums text-amber-dim">
                      {fmtInt(duel.elo)} · {fmtLeverage(duel.leverage)}
                    </p>
                  </motion.div>
                  <motion.p initial={{ scale: 2.6, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 14 }} className="glow font-forge text-5xl font-bold text-ember">
                    VS
                  </motion.p>
                  <motion.div initial={{ x: 70 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="min-w-0 text-center">
                    <KeyboardIcon tier={duel.opponent.tier} size={76} />
                    <p className="mt-1 truncate font-bold text-amber">{duel.opponent.handle}</p>
                    <p className="tabular-nums text-amber-dim">
                      {fmtInt(duel.opponent.elo)} · {fmtLeverage(duel.opponent.leverage)}
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
          <aside className="space-y-3">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                THE RULES <Info id="arena.duel" />
              </p>
              <ul className="list-disc space-y-1 pl-4 text-amber-dim">
                <li>Same market and the same {fmtUsd(ARENA.balance)} balance for both.</li>
                <li>Each side trades with their own keyboard’s leverage.</li>
                <li>The higher percent PnL at the bell wins; a draw within 0.01 points.</li>
                <li>Win 10 gold, draw 5, loss 0 · ELO moves by the expected result.</li>
              </ul>
            </section>
            {recent}
          </aside>
        </div>
      </main>
    </div>
  )
}
