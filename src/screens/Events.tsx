import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from '../i18n'
import { eventSideKey } from './serverLabels'
import { msg } from '../i18n/msg'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { AccountGate } from '../components/wallet/AccountGate'
import { clock } from '../core/clock'
import { fmtDuration, fmtNum, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { DAY_MS } from '@ch/sk-core/rules/competition'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { CRYPTO_LINES, demoMarkets, demoYesCents, entryClosesAt, lineYesCents, type EventCategory, type EventMarket } from '@ch/sk-core/rules/events'
import { getQuote, usePrices, useWatchSymbols } from '../store/prices'
import { useGame } from '../store/store'
import { currentLang } from '../i18n/lang'
import { eventQuestion } from './eventQuestion'
import { upper } from '../i18n/caps'
import { useServerEvents } from '../store/events'
import { lineToList } from './eventLines'
import { printedTone } from '../theme/yon'

const WATCH = CRYPTO_LINES.map((c) => c.symbol)
const AMOUNTS = [10, 50, 100, 250] as const
// The crypto card's header is the Server's one line (`events:kategori`, Blok 114); the generated categories keep theirs.
// Its detail line is the web's own (`market.cryptoDetail`, Blok 116: the Server and the iOS card have none); the sk-core
// field stays English and is drawn only for the generated categories.
const CATEGORY: Record<Exclude<EventCategory, 'crypto'>, { labelKey: string; noteKey: string }> = {
  economics: { labelKey: 'category.economics', noteKey: 'category.demo.note' },
  sports: { labelKey: 'category.sports', noteKey: 'category.demo.note' },
}

function useYesCents() {
  const seed = useGame((s) => s.worldSeed)
  const prices = usePrices((s) => s.quotes)
  return (m: EventMarket, now: number): number => {
    if (m.resolved) return m.resolved.yes ? 100 : 0
    if (m.line) {
      const def = CRYPTO_LINES.find((c) => c.symbol === m.line?.symbol)
      return lineYesCents(prices[m.line.symbol]?.price ?? m.line.price, m.line.price, m.closesAt - now, def?.hourlyVol ?? 0.008)
    }
    return demoYesCents(m, seed, now)
  }
}

export function Events() {
  const { t } = useTranslation('eventsScreen')
  const seed = useGame((s) => s.worldSeed)
  const markets = useGame((s) => s.eventMarkets)
  const positions = useGame((s) => s.eventPositions)
  const usd = useGame((s) => s.balances.usd)
  const wallet = useGame((s) => s.wallet)
  const now = useClockNow(1_000)
  const yesCents = useYesCents()
  const [picked, setPicked] = useState<{ id: string; side: 'yes' | 'no' } | null>(null)
  const [amount, setAmount] = useState<number>(50)
  useWatchSymbols(WATCH)
  const haveQuotes = usePrices((s) => WATCH.filter((w) => s.quotes[w]).length)
  const minute = Math.floor(now / 60_000)
  // The game server's markets, when this build reads them (CROWD_SOURCE 'server', signed in): their times are the lines'.
  const serverMarkets = useServerEvents()?.markets

  // One open line per coin in the Server's day (Web Blok 200), and the day's demo events.
  useEffect(() => {
    const game = useGame.getState()
    const t = clock.now()
    const known = new Map(game.eventMarkets.map((m) => [m.id, m]))
    const fresh: EventMarket[] = []
    for (const c of CRYPTO_LINES) {
      const q = getQuote(c.symbol)
      if (!q || game.eventMarkets.some((m) => m.line?.symbol === c.symbol && !m.resolved)) continue
      const line = lineToList(c.symbol, q.price, t, new Set(known.keys()), serverMarkets)
      if (line) fresh.push(line)
    }
    const today = demoMarkets(seed, t)
    fresh.push(...(today.every((m) => known.get(m.id)?.resolved) ? demoMarkets(seed, t + DAY_MS) : today))
    game.listEventMarkets(fresh)
  }, [seed, minute, haveQuotes, serverMarkets])

  const open = markets.filter((m) => !m.resolved).sort((a, b) => a.closesAt - b.closesAt)
  const resolved = markets.filter((m) => m.resolved).slice(0, 8)
  const byId = new Map(markets.map((m) => [m.id, m]))

  const buy = (m: EventMarket, side: 'yes' | 'no', target: Element | null) => {
    const result = useGame.getState().buyEvent({ marketId: m.id, side, usd: amount, priceCents: yesCents(m, clock.now()), now: clock.now() })
    if (result === 'ok') {
      play('thock', { gain: 0.7 })
      play('chime', { gain: 0.4 })
      emitAt(target, 'spark', 18, 0.8)
      setPicked(null)
    } else {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: msg(result === 'closed' ? 'eventsScreen:toast.closed' : 'events:hata.bakiye') })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="flex flex-wrap items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
            {t('header.kicker')} <span className="rounded-sm border border-data px-1.5 py-0.5 tracking-[0.2em] text-data">{t('header.nextUpdate')}</span>
            <span className="rounded-sm border border-line px-1.5 py-0.5 tracking-[0.2em]">{t('header.demoEvents')}</span>
            <Info id="events.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-amber/85">
            {t('header.intro')}{' '}
            <Link to="/arcade" className="text-amber underline decoration-amber-dim underline-offset-2">
              {t('header.backToArcade')}
            </Link>
          </p>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1fr_340px]">
          <section className="space-y-2">
            {open.length === 0 && <p className="text-xs text-amber-dim">{t('list.loading')}</p>}
            {open.map((m) => {
              const yes = yesCents(m, now)
              // iOS SKEventKarti: "closes in" counts to the entry close; once entries close the line is LOCKED until it resolves.
              const locked = now >= entryClosesAt(m)
              const isPicked = picked?.id === m.id
              const side = picked?.side ?? 'yes'
              const price = side === 'yes' ? yes : 100 - yes
              const shares = amount / (price / 100)
              const q = m.line ? getQuote(m.line.symbol) : undefined
              return (
                <article key={m.id} className={`rounded-lg border bg-panel p-3 text-xs ${isPicked ? 'border-amber' : 'border-line'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] tracking-[0.18em]">
                    <span className={m.category === 'crypto' ? 'text-data' : 'text-amber-dim'}>
                      {m.category === 'crypto' ? t('events:kategori') : `${t(CATEGORY[m.category].labelKey)} · ${upper(t(CATEGORY[m.category].noteKey))}`}
                    </span>
                    {locked ? (
                      <span className="rounded-sm border border-amber px-1.5 py-0.5 text-amber">{t('events:kilitli')}</span>
                    ) : (
                      <span className="tabular-nums text-amber-dim">{t('events:kapanis', { p1: fmtDuration(entryClosesAt(m) - now) })}</span>
                    )}
                  </div>
                  <h2 className="mt-1 text-sm font-bold text-amber">{eventQuestion(m, currentLang())}</h2>
                  <p className="text-amber-dim">
                    {m.category === 'crypto' ? t('market.cryptoDetail') : m.detail}
                    {q && m.line ? t('market.now', { price: fmtPrice(q.price, currentLang()) }) : ''}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(['yes', 'no'] as const).map((s) => {
                      const cents = s === 'yes' ? yes : 100 - yes
                      const chosen = isPicked && picked?.side === s
                      return (
                        <button
                          key={s}
                          type="button"
                          disabled={!wallet || locked}
                          onPointerDown={() => setPicked(chosen ? null : { id: m.id, side: s })}
                          className={`rounded-md border-2 px-3 py-2 font-bold tabular-nums disabled:opacity-40 ${s === 'yes' ? 'border-data text-data' : 'border-ember text-ember'} ${chosen ? 'bg-amber/15' : 'bg-panel-2'}`}
                        >
                          {t(eventSideKey(s))} {cents}¢
                        </button>
                      )
                    })}
                  </div>
                  <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-ember">
                    <motion.div className="absolute inset-y-0 left-0 w-full origin-left bg-data" initial={false} animate={{ scaleX: yes / 100 }} transition={{ duration: 0.6 }} />
                  </div>
                  {isPicked && !locked && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                      {AMOUNTS.map((a) => (
                        <button key={a} type="button" onPointerDown={() => setAmount(a)} className={`rounded-sm border px-2 py-1 tabular-nums ${amount === a ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
                          ${a}
                        </button>
                      ))}
                      <span className="tabular-nums text-amber-dim">
                        {t('ticket.pays', { shares: fmtNum(shares, currentLang(), 2), amount: fmtUsd(shares, currentLang()), side: t(eventSideKey(side)) })}
                        <Info id="events.contract" className="ml-1 align-middle" />
                      </span>
                      <button type="button" disabled={usd + 1e-9 < amount} onPointerDown={(e) => buy(m, side, e.currentTarget)} className="pressable ml-auto rounded-md bg-amber px-3 py-1.5 font-bold text-ink disabled:opacity-40">
                        {t('ticket.buy', { side: t(eventSideKey(side)), amount: fmtUsd(amount, currentLang()) })}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
            {!wallet && <AccountGate line={t('list.connect')} className="text-xs" />}
          </section>

          <aside className="space-y-3 text-xs">
            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('events:pozisyonlar')} <Info id="events.contract" />
              </p>
              {positions.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('positions.empty')}</p>
              ) : (
                <ul className="mt-1 space-y-1.5">
                  {positions.slice(0, 12).map((p) => {
                    const m = byId.get(p.marketId)
                    const valueNow = m && !m.resolved ? (p.shares * (p.side === 'yes' ? yesCents(m, now) : 100 - yesCents(m, now))) / 100 : null
                    return (
                      <li key={p.id} className="border-b border-line/60 pb-1.5 last:border-b-0">
                        <p className="truncate text-amber">{m ? eventQuestion(m, currentLang()) : t('positions.closedMarket')}</p>
                        <p className="flex justify-between tabular-nums">
                          <span className={p.side === 'yes' ? 'text-data' : 'text-ember'}>
                            {t(eventSideKey(p.side))} · {fmtNum(p.shares, currentLang(), 2)} @ {p.priceCents}¢
                          </span>
                          <span className={p.payout == null ? 'text-amber-dim' : printedTone(fmtSignedUsd(p.payout - p.cost, currentLang()))}>
                            {p.payout == null ? t('events:simdi', { p1: fmtUsd(valueNow ?? 0, currentLang()) }) : `${fmtSignedUsd(p.payout - p.cost, currentLang())}`}
                          </span>
                        </p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('events:cozulen')} <Info id="events.page" />
              </p>
              {resolved.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('resolved.empty')}</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {resolved.map((m) => (
                    <li key={m.id} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate text-amber-dim">{eventQuestion(m, currentLang())}</span>
                      <span className={`shrink-0 font-bold ${m.resolved?.yes ? 'text-data' : 'text-ember'}`}>
                        {m.resolved?.yes ? t('events:evet') : t('events:hayir')}
                        {m.resolved?.price != null ? ` · $${fmtPrice(m.resolved.price, currentLang())}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}
