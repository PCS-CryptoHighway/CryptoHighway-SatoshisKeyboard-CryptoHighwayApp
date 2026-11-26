import type { TFunction } from 'i18next'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Ring } from '../components/fx/Ring'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { AccountButton } from '../components/wallet/AccountGate'
import { MARKETS, MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { fmtClock, fmtDuration, fmtInt, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { useTranslation } from '../i18n'
import { msg } from '../i18n/msg'
import { emitAt } from '../fx/particles'
import { ARENA, botPnlPct, royaleBots, royaleCosmetic, royaleGold, royaleSchedule } from '@ch/sk-core/rules/arena'
import { COSMETIC_BY_ID } from '@ch/sk-core/rules/cosmetics'
import { batteryCost, fmtLeverage, leverageOf, type Tier } from '@ch/sk-core/rules/keyboard'
import { markPosition } from '@ch/sk-core/rules/perps'
import { getQuote, usePrices, useWatchSymbols } from '../store/prices'
import { useGame } from '../store/store'
import { PriceChart } from './terminal/PriceChart'
import { useM4Crowd } from '../store/sunucu/m4'
import { ServerRoyalePage } from './arena/ServerArena'
import { ArenaHeader, TradeKeys, useTradeKeys, type TradeAction } from './arena/ArenaShared'
import { currentLang } from '../i18n/lang'
import { fmtAgoT } from '../i18n/ago'
import { ordinal } from '../i18n/ordinal'
import { printedTone } from '../theme/yon'

const ALL_SYMBOLS = MARKETS.map((m) => m.symbol)
const BANNER_MS = 4_000
const JOIN_ERROR = { 'no-wallet': 'royale.error.noWallet', 'no-keyboard': 'error.noKeyboard', 'no-gold': 'error.noGold', busy: 'royale.error.busy', 'no-players': 'royale.error.noPlayers' } as const
const PRIZES = [
  { labelKey: 'royale.prize.first', place: 1 },
  { labelKey: 'royale.prize.second', place: 2 },
  { labelKey: 'royale.prize.third', place: 3 },
  { labelKey: 'royale.prize.top10', place: 4 },
  { labelKey: 'royale.prize.top20', place: 11 },
].map((p) => ({ ...p, gold: royaleGold(p.place), cosmetic: royaleCosmetic(p.place) }))

type Row = { id: string; handle: string; tier: Tier; leverage: number; pnlPct: number; place: number | null; you: boolean }
type Banner = { at: number; text: string; tone: 'you' | 'out' | 'live' }

function verdict(t: TFunction, place: number): { title: string; tone: string } {
  if (place === 1) return { title: t('royale.verdict.last'), tone: 'text-amber' }
  if (place <= 3) return { title: t('royale.verdict.podium', { place: ordinal(place) }), tone: 'text-amber' }
  if (place <= 10) return { title: t('royale.verdict.top10', { place: ordinal(place) }), tone: 'text-amber/85' }
  return { title: t('royale.verdict.out', { place: ordinal(place) }), tone: 'text-ember' }
}

// A signed-in player with the server crowd plays real players on the game server (W8); otherwise this browser's
// arena, which never seats a bot (KARAR 21) and says so.
export function ArenaRoyale() {
  const crowd = useM4Crowd()
  return crowd ? <ServerRoyalePage /> : <LocalArenaRoyale />
}

function LocalArenaRoyale() {
  const { t } = useTranslation('arena')
  const royale = useGame((s) => s.arena.royale)
  const records = useGame((s) => s.arena.royales)
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const equipped = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const seatKb = useGame((s) => (s.arena.royale ? (s.keyboards.find((k) => k.id === s.arena.royale!.keyboardId) ?? null) : null))
  const quotes = usePrices((s) => s.quotes)
  const now = useClockNow(250)
  const [banner, setBanner] = useState<Banner | null>(null)
  const [flash, setFlash] = useState<string[]>([])
  const seen = useRef<{ id: string; count: number; running: boolean } | null>(null)
  const lastBeat = useRef(-1)
  const panelRef = useRef<HTMLDivElement>(null)
  useWatchSymbols(ALL_SYMBOLS)

  const schedule = royaleSchedule(now)
  const slot = royale?.slot ?? schedule.startsAt
  const bots = useMemo(() => royaleBots(seed, slot), [seed, slot])
  const lobbyOrder = useMemo(() => [...bots].sort((a, b) => a.joinsAt - b.joinsAt), [bots])
  const market = MARKET_BY_ID[royale?.market ?? schedule.market]
  const price = quotes[market.symbol]?.price
  const running = royale != null && now >= royale.startsAt
  const out = royale?.yourPlace != null
  const finished = royale?.finished ?? false

  // Everyone still standing sorted by live percent PnL, then the eliminated by place. The store knocks out on the same numbers.
  const rows: Row[] = (() => {
    if (!royale || !running) return []
    const outs = new Map(royale.outs.map((o) => [o.id, o]))
    const winner = royale.finished ? (royale.winner ?? null) : null
    const ret = price != null && royale.startPrice ? price / royale.startPrice - 1 : 0
    const elapsed = now - royale.startsAt
    const settled = (id: string) => outs.get(id) ?? (winner?.id === id ? { pnlPct: winner.pnlPct, place: 1 } : null)
    const list: Row[] = bots.map((b) => {
      const done = settled(b.id)
      return { id: b.id, handle: b.handle, tier: b.tier, leverage: b.leverage, pnlPct: done ? done.pnlPct : botPnlPct(b, elapsed, ret), place: done?.place ?? null, you: false }
    })
    const mine = settled('you')
    const mark = royale.position && price != null ? markPosition(royale.position, price, now) : null
    list.push({ id: 'you', handle: wallet?.handle ?? t('player.you'), tier: seatKb?.tier ?? 'standard', leverage: royale.leverage, pnlPct: mine ? mine.pnlPct : ((mark ? mark.equity : royale.balance) / ARENA.balance - 1) * 100, place: mine?.place ?? null, you: true })
    const alive = list.filter((r) => r.place == null).sort((a, b) => b.pnlPct - a.pnlPct)
    if (royale.finished && alive.length === 1) alive[0]!.place = 1
    const placed = list.filter((r) => r.place != null && !alive.includes(r)).sort((a, b) => (a.place ?? 0) - (b.place ?? 0))
    return [...alive, ...placed]
  })()
  const standing = rows.filter((r) => r.place == null)
  const yourAliveRank = standing.findIndex((r) => r.you) + 1
  const lowest = !finished && standing.length > 1 ? standing[standing.length - 1]! : null
  const youDanger = yourAliveRank > 0 && standing.length > 1 && yourAliveRank >= standing.length - 1

  // Heartbeat in the last ten seconds: before the start once seated, before an elimination while you sit in the bottom two.
  const beatOn = royale != null && !finished && (running ? youDanger : true)
  const beatSecs = royale ? Math.ceil(Math.max(0, (running ? royale.nextOutAt : royale.startsAt) - now) / 1_000) : 0
  useEffect(() => {
    if (!beatOn || beatSecs > 10 || beatSecs <= 0 || beatSecs === lastBeat.current) return
    lastBeat.current = beatSecs
    play('heartbeat', { gain: 0.5, rate: 1 + (10 - beatSecs) * 0.03 })
  }, [beatOn, beatSecs])

  // The start, every elimination and the finish each get a banner and a sound.
  useEffect(() => {
    if (!royale) {
      seen.current = null
      return
    }
    const prev = seen.current
    seen.current = { id: royale.id, count: royale.outs.length, running }
    if (!prev || prev.id !== royale.id) return
    if (running && !prev.running) {
      play('clang', { gain: 0.6, rate: 0.85 })
      play('whoosh', { gain: 0.6 })
      setBanner({ at: Date.now(), text: '', tone: 'live' })
      return
    }
    if (royale.outs.length <= prev.count) return
    const fresh = royale.outs.slice(prev.count)
    const nameOf = (id: string) => (id === 'you' ? t('royale.you') : (bots.find((b) => b.id === id)?.handle ?? t('royale.aPlayer')))
    const youOut = fresh.some((o) => o.id === 'you')
    const last = fresh[fresh.length - 1]!
    let text = youOut
      ? t('royale.banner.youOut', { place: ordinal(royale.yourPlace ?? last.place) })
      : fresh.length > 1
        ? t('royale.banner.manyOut', { n: fresh.length, standing: ARENA.royalePlayers - royale.outs.length })
        : t('royale.banner.oneOut', { name: nameOf(last.id), place: ordinal(last.place) })
    if (royale.finished) {
      const winnerName = nameOf(royale.winner?.id ?? '')
      text = royale.yourPlace === 1 ? t('royale.banner.youWin') : youOut ? t('royale.banner.outAndWinner', { text, winner: winnerName }) : t('royale.banner.winner', { winner: winnerName })
    }
    setBanner({ at: Date.now(), text, tone: youOut ? 'you' : 'out' })
    setFlash(fresh.map((o) => o.id))
    if (youOut) play('clang', { gain: 0.6, rate: 0.7 })
    else play('hiss', { gain: 0.3, rate: 1.4 })
    if (royale.finished && royale.yourPlace === 1) {
      play('chime', { gain: 0.9 })
      emitAt(panelRef.current, 'keycap', 90, 1.5)
    } else if (royale.finished) {
      play('whoosh', { gain: 0.5 })
    }
    const timer = window.setTimeout(() => setFlash([]), 1_200)
    return () => window.clearTimeout(timer)
  }, [royale?.id, royale?.outs.length, running])

  const act = (action: TradeAction) => {
    const r = useGame.getState().arena.royale
    const q = r ? getQuote(MARKET_BY_ID[r.market].symbol) : undefined
    if (!r || !q || (action === 'close' ? !r.position : r.position?.side === action)) return
    const closed = useGame.getState().royaleTrade({ action, price: q.price, now: clock.now() })
    if (closed) play(closed.pnlNet >= 0 ? 'zap' : 'hiss', { gain: 0.45 })
    if (action !== 'close' && useGame.getState().arena.royale?.position) play('thock', { gain: 0.7 })
  }

  useTradeKeys(running && !out && !finished, act)

  const join = () => {
    const r = useGame.getState().joinRoyale(clock.now())
    if (r !== 'ok') {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: msg(`arena:${JOIN_ERROR[r]}`) })
      return
    }
    play('stamp', { gain: 0.6 })
    play('whoosh', { gain: 0.5 })
  }

  const leave = () => {
    useGame.getState().leaveRoyale(clock.now())
    play('thock', { gain: 0.5 })
  }

  const history = (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('royale.yourRoyales')} <Info id="arena.rewards" />
      </p>
      {records.length === 0 ? (
        <p className="text-amber-dim">{t('royale.none')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {records.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <b className={`w-10 ${r.place <= 3 ? 'text-amber' : 'text-amber-dim'}`}>{ordinal(r.place)}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {r.market} · {fmtPct(r.pnlPct, currentLang())}
                {r.cosmetic ? ` · ${COSMETIC_BY_ID[r.cosmetic]?.name ?? t('royale.cosmeticFallback')}` : ''}
              </span>
              <span className="text-amber">{t('royale.goldShort', { gold: r.gold })}</span>
              <span className="w-12 text-right text-amber-faint">{fmtAgoT(now - r.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  // No seat yet, or seated and waiting for the start.
  if (!royale || !running) {
    const startsAt = royale?.startsAt ?? schedule.startsAt
    const lobbyOpensAt = startsAt - ARENA.royaleLobbyMs
    const seats = [
      ...(royale ? [{ id: 'you', handle: wallet?.handle ?? t('player.you'), tier: seatKb?.tier ?? ('standard' as Tier), you: true }] : []),
      ...lobbyOrder.filter((b) => b.joinsAt <= now).map((b) => ({ id: b.id, handle: b.handle, tier: b.tier, you: false })),
    ]
    const leverage = royale ? royale.leverage : equipped ? leverageOf(equipped.tier, equipped.plus) : 1
    const soon = royale != null && startsAt - now <= 10_000
    return (
      <div className="min-h-dvh">
        <AppBar />
        <main className="mx-auto max-w-[1180px] px-3 py-4">
          <ArenaHeader now={now} active="royale" />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-lg border border-line bg-panel p-4 text-center">
              <p className="flex items-center justify-center gap-1.5 text-[10px] tracking-[0.3em] text-amber-dim">
                {t('royale.lobbyKicker', { market: market.id, players: ARENA.royalePlayers })} <Info id="arena.royale" />
              </p>
              <p className="mt-2 text-sm text-amber/85">{royale ? t('royale.yourStartsIn') : t('royale.nextStartsIn')}</p>
              <p className={`glow text-6xl font-bold tabular-nums ${soon ? 'animate-heartbeat text-ember' : 'text-amber'}`}>{fmtDuration(startsAt - now)}</p>
              <p className="mt-1 text-xs tabular-nums text-amber-dim">
                {now < lobbyOpensAt ? t('royale.lobbyOpensIn', { time: fmtDuration(lobbyOpensAt - now) }) : bots.length === 0 ? t('royale.seatsFromServer') : t('royale.inLobby', { n: seats.length, max: ARENA.royalePlayers })}
                {t('royale.lobbyRules')}
              </p>
              <div className="mx-auto mt-3 grid max-w-[560px] grid-cols-4 gap-1.5 sm:grid-cols-5">
                {Array.from({ length: ARENA.royalePlayers }, (_, i) => {
                  const seat = seats[i]
                  return seat ? (
                    <motion.div
                      key={seat.id}
                      layout
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                      className={`flex h-14 flex-col items-center justify-center rounded-md border px-1 text-center text-[10px] ${seat.you ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
                    >
                      <KeyboardIcon tier={seat.tier} size={26} />
                      <span className="w-full truncate">{seat.handle}</span>
                    </motion.div>
                  ) : (
                    <div key={`open-${i}`} className="flex h-14 items-center justify-center rounded-md border border-dashed border-line text-[10px] text-amber-faint">
                      {t('royale.openSeat')}
                    </div>
                  )
                })}
              </div>
              {royale ? (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-md border border-data px-3 py-2 text-xs font-bold tracking-[0.15em] text-data">{t('royale.haveSeat')}</span>
                  <button type="button" onPointerDown={leave} className="pressable rounded-md border border-line px-3 py-2 text-xs text-amber-dim hover:text-amber">
                    {t('royale.leave')}
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex items-center justify-center gap-1.5">
                  {wallet ? (
                    <button type="button" onPointerDown={join} className="pressable rounded-md bg-amber px-6 py-2.5 font-bold tracking-[0.15em] text-ink">
                      {t('royale.join', { gold: batteryCost('fun', leverage).gold })}
                    </button>
                  ) : (
                    <AccountButton className="pressable rounded-md bg-amber px-6 py-2.5 font-bold tracking-[0.15em] text-ink">{t('royale.error.noWallet')}</AccountButton>
                  )}
                  <Info id="arena.page" />
                </div>
              )}
              <p className="mx-auto mt-3 max-w-[60ch] text-[11px] text-amber-dim">
                {t('royale.rules', { balance: fmtUsd(ARENA.balance, currentLang()), leverage: equipped || royale ? fmtLeverage(leverage, currentLang()) : '—' })}
              </p>
            </section>
            <aside className="space-y-3">
              <section className="rounded-lg border border-line bg-panel p-3 text-xs">
                <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  {t('royale.prizes')} <Info id="arena.rewards" />
                </p>
                <ul className="space-y-0.5 tabular-nums text-amber-dim">
                  {PRIZES.map((p) => (
                    <li key={p.labelKey} className="flex justify-between gap-2">
                      <span className={p.place <= 3 ? 'text-amber' : ''}>{t(p.labelKey)}</span>
                      <span>
                        {t('royale.prizeGold', { gold: p.gold })}
                        {p.cosmetic ? t('royale.prizeCosmetic', { name: p.cosmetic }) : ''}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-[10px] text-amber-faint">{t('royale.pointsNote')}</p>
              </section>
              {history}
            </aside>
          </div>
        </main>
      </div>
    )
  }

  const mark = royale.position && price != null ? markPosition(royale.position, price, now) : null
  const toNext = Math.max(0, royale.nextOutAt - now)
  const fast = royale.intervalMs < ARENA.eliminationMs
  const place = royale.yourPlace
  const record = records.find((r) => r.id === royale.id)
  const winnerRow = finished ? rows.find((r) => r.place === 1) : undefined
  const showBanner = banner != null && Date.now() - banner.at < BANNER_MS
  const above = lowest?.you ? standing[standing.length - 2] : undefined

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        <ArenaHeader now={now} active="royale" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section ref={panelRef} className="relative rounded-lg border border-amber-dim bg-panel p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`relative ${youDanger && !finished && toNext <= 10_000 ? 'animate-heartbeat' : ''}`}>
                  <Ring progress={finished ? 0 : toNext / royale.intervalMs} size={58} barClass={!finished && toNext < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
                  <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{finished ? '—' : fmtClock(toNext)}</span>
                </div>
                <div>
                  <p className="flex flex-wrap items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                    {finished ? t('royale.over') : t('royale.nextOut', { n: standing.length })}
                    {fast && !finished && <span className="rounded-sm border border-ember px-1 text-[9px] tracking-[0.1em] text-ember">{t('royale.fast', { secs: royale.intervalMs / 1_000 })}</span>}
                    <Info id="arena.elimination" />
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-amber">
                    {market.id} {price != null ? `$${fmtPrice(price, currentLang())}` : '…'}
                  </p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('royale.yourPlace')}</p>
                <p className={`text-lg font-bold ${youDanger && !finished ? 'text-ember' : 'text-amber'}`}>{place != null ? ordinal(place) : t('royale.rankOf', { rank: yourAliveRank, n: standing.length })}</p>
              </div>
            </div>

            <div className="mt-2 min-h-8">
              <AnimatePresence mode="wait">
                {showBanner ? (
                  <motion.p
                    key={banner.at}
                    initial={{ scale: 1.25, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className={`rounded-md border px-2 py-1 text-center text-xs font-bold tracking-[0.08em] sm:text-sm sm:tracking-[0.12em] ${banner.tone === 'you' ? 'border-ember bg-ember/15 text-ember' : banner.tone === 'live' ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber'}`}
                  >
                    {banner.tone === 'live' ? (royale.intervalMs >= 60_000 ? t('royale.banner.liveMinute') : t('royale.banner.liveSecs', { secs: royale.intervalMs / 1_000 })) : banner.text}
                  </motion.p>
                ) : lowest ? (
                  <motion.p key="lowest" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`rounded-md px-2 py-1.5 text-center tabular-nums ${lowest.you ? 'animate-pulse bg-ember/15 font-bold text-ember' : 'text-amber-dim'}`}>
                    {lowest.you ? `${t('royale.youLowest', { pct: fmtPct(lowest.pnlPct, currentLang()) })}${above ? t('royale.beat', { name: above.handle }) : ''}` : t('royale.lowestNow', { name: lowest.handle, pct: fmtPct(lowest.pnlPct, currentLang()) })}
                  </motion.p>
                ) : null}
              </AnimatePresence>
            </div>

            <div className="relative mt-2 h-[250px]">
              <PriceChart marketId={royale.market} position={royale.position} />
            </div>
            <div className="mt-3">
              <TradeKeys position={royale.position} onAct={act} disabled={out || finished} />
            </div>
            <p className="mt-2 tabular-nums text-amber-dim">
              {royale.position && mark
                ? t('position.open', { side: t(royale.position.side === 'long' ? 'side.long' : 'side.short'), size: fmtUsd(royale.position.size, currentLang()), entry: fmtPrice(royale.position.entryPrice, currentLang()), pnl: fmtSignedUsd(mark.pnlNet, currentLang()), liq: fmtPrice(mark.liqPrice, currentLang()) })
                : out
                  ? t('royale.outClosed')
                  : t('royale.flat', { leverage: fmtLeverage(royale.leverage, currentLang()), balance: fmtUsd(royale.balance, currentLang()) })}
            </p>

            {place != null && (
              <div className="mt-3 rounded-md border border-amber-dim p-3 text-center">
                <p className={`glow font-forge text-3xl font-bold ${verdict(t, place).tone}`}>{verdict(t, place).title}</p>
                <p className="mt-1 text-amber">{finished ? (place === 1 ? t('royale.outlasted', { n: ARENA.royalePlayers - 1 }) : t('royale.winnerIs', { name: winnerRow?.handle ?? '—' })) : t('royale.stillStanding', { n: standing.length })}</p>
                {record && (
                  <p className="mt-1 flex items-center justify-center gap-1.5 tabular-nums text-amber-dim">
                    <span>
                      {t('royale.rewards', { gold: record.gold, points: fmtInt(record.points, currentLang()) })}
                      {record.cosmetic ? ` · ${COSMETIC_BY_ID[record.cosmetic]?.name ?? t('royale.cosmeticFallback')}` : ''}
                    </span>
                    <Info id="arena.rewards" />
                  </p>
                )}
                <button type="button" onPointerDown={leave} className="pressable mt-2 rounded-md border border-amber px-4 py-1.5 font-bold tracking-[0.12em] text-amber">
                  {finished ? t('royale.backToLobby') : t('royale.leaveForNext')}
                </button>
              </div>
            )}
          </section>

          <aside className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('royale.standings', { market: market.id })} <Info id="arena.elimination" />
            </p>
            <ol className="space-y-px tabular-nums">
              {rows.map((r, i) => {
                const gone = r.place != null && r.place !== 1
                const danger = lowest?.id === r.id
                const hit = flash.includes(r.id)
                return (
                  <motion.li
                    key={r.id}
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                    className={`flex items-center gap-2 rounded-sm px-1.5 py-1 ${r.you ? 'ring-1 ring-inset ring-amber' : ''} ${hit ? 'animate-shake bg-ember/25' : danger ? 'bg-ember/15' : r.you ? 'bg-amber/10' : ''} ${gone && !hit ? 'opacity-45' : ''}`}
                  >
                    <span className="w-9 shrink-0 text-amber-dim">{r.place != null ? ordinal(r.place) : `#${i + 1}`}</span>
                    <KeyboardIcon tier={r.tier} size={22} />
                    <span className={`min-w-0 flex-1 truncate ${gone ? 'line-through' : ''} ${r.you ? 'font-bold text-amber' : ''}`}>{r.handle}</span>
                    {danger && <span className="shrink-0 rounded-sm bg-ember px-1 text-[9px] font-bold tracking-[0.08em] text-ink">{t('royale.danger')}</span>}
                    {r.place === 1 && <span className="shrink-0 rounded-sm bg-amber px-1 text-[9px] font-bold tracking-[0.08em] text-ink">{t('royale.winner')}</span>}
                    <span className="w-9 shrink-0 text-right text-[10px] text-amber-faint">{fmtLeverage(r.leverage, currentLang())}</span>
                    <span className={`w-16 shrink-0 text-right ${printedTone(fmtPct(r.pnlPct, currentLang()))}`}>{fmtPct(r.pnlPct, currentLang())}</span>
                  </motion.li>
                )
              })}
            </ol>
          </aside>
        </div>
        <div className="mt-3">{history}</div>
      </main>
    </div>
  )
}
