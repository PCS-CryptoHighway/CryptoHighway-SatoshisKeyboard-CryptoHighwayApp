import { Link } from '@tanstack/react-router'
import { useTranslation } from '../i18n'
import { msg, Trans } from '../i18n/msg'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CandleChart, type ChartLine } from '../components/charts/CandleChart'
import { Sparkline } from '../components/fx/Sparkline'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { AccountButton } from '../components/wallet/AccountGate'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { fmtAmount, fmtDuration, fmtInt, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { batteryCost, displayName, fmtLeverage, leverageOf } from '@ch/sk-core/rules/keyboard'
import { manipBoard } from '@ch/sk-core/rules/manip-board'
import {
  MANIP_BY_ID,
  MANIP_INSTRUMENTS,
  allImpacts,
  bookAt,
  liquidationPrice,
  manipCandles,
  positionPnl,
  priceWith,
  pushHandle,
  pushesBetween,
  recentAlarms,
  tapeAt,
  walkBook,
  type Book,
  type BookLevel,
  type Fill,
  type Impact,
  type ManipInstrument,
  type ManipInstrumentId,
  type ManipPosition,
} from '@ch/sk-core/rules/manip-market'
import type { ApiResult } from '../api/client'
import { fetchManipBook, fetchManipInstruments, type ServerBookLevel, type ServerManipBook, type ServerManipInstrument } from '../api/manip'
import { holdPoll } from '../api/poll'
import { closeManipWithFeedback } from '../store/engine'
import { ServerLine } from './forge/ServerLine'
import { bookView, marketView } from './manipBook'
import { manipCloseLabel } from './manipCloseText'
import { useGame, utcDayKey, type ManipOrderRecord } from '../store/store'
import { palette } from '../theme/palette'
import { currentLang } from '../i18n/lang'
import { printedTone } from '../theme/yon'

const HOUR = 3_600_000
const ALARM_MS = 30_000

const KIND_KEY: Record<Impact['kind'], string> = { 'whale-buy': 'kind.whaleBuy', 'whale-sell': 'kind.whaleSell', pump: 'kind.pump', dump: 'kind.dump', you: 'kind.you', liquidation: 'kind.liquidation' }

const pushPct = (logImpact: number) => (Math.exp(logImpact) - 1) * 100
const utcTime = (ms: number) => new Date(ms).toISOString().slice(11, 16)
const isWhale = (kind: Impact['kind']) => kind === 'whale-buy' || kind === 'whale-sell'

// The biggest push on an instrument in the last three minutes: flames and cracks only show while one is live.
function strongestPush(impacts: readonly Impact[], instrumentId: ManipInstrumentId, now: number): Impact | null {
  let best: Impact | null = null
  for (const e of impacts) {
    if (e.instrumentId !== instrumentId || e.at > now || e.at <= now - 180_000 || Math.abs(e.logImpact) < 0.01) continue
    if (!best || Math.abs(e.logImpact) > Math.abs(best.logImpact)) best = e
  }
  return best
}

function WhaleGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 24" width="40" height="24" className={className} aria-hidden="true">
      <path d="M3 13c2-6 10-9 18-8 7 1 11 5 13 9l4-5c1 3 0 7-3 9 2 1 3 3 3 3s-4 0-6-2c-3 3-8 4-14 4C9 23 2 19 3 13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="10" cy="12" r="1.2" fill="currentColor" />
      <path d="M17 5c0-2 1-3 2-4M17 5c-1-2-3-2-4-2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function BigFlame({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 16 20" width="26" height="34" className="origin-bottom animate-flicker" style={{ animationDelay: `${delay}s` }} aria-hidden="true">
      <path d="M8 0c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5C5 9 6.5 10 7 10 6 7 7 3 8 0z" fill={palette.flame.outer} />
      <path d="M8 8c.6 2 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-1.2.7-2 1.3-2.6.2 1.1.8 1.6 1.2 1.6-.4-1.4 0-2.8 0-4z" fill={palette.flame.core} />
    </svg>
  )
}

function CrackGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true">
      <path d="M6 0 4.5 4 7 5.5 5 8.5 6.5 12M4.5 4 1.5 5M7 5.5l3.5-1" fill="none" stroke={palette.crack} strokeWidth="1.2" strokeLinejoin="bevel" />
    </svg>
  )
}

// A pump burns at the foot of the chart.
function PumpFlames() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex h-20 items-end justify-around bg-linear-to-t from-ember/30 via-ember/10 to-transparent px-6" aria-hidden="true">
      {[0, 0.2, 0.45, 0.1, 0.35, 0.6, 0.25].map((d) => (
        <BigFlame key={d} delay={d} />
      ))}
    </div>
  )
}

// A dump cracks the glass.
function DumpCracks() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[2] h-full w-full opacity-60" aria-hidden="true">
      <path d="M200 0 186 60 214 96 178 150 206 210 188 300M186 60 120 80 60 40M214 96 300 120 360 90M178 150 110 190M206 210 290 240" fill="none" stroke={palette.crack} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function WhaleBanner({ alarm, inst, now }: { alarm: Impact; inst: ManipInstrument; now: number }) {
  const { t } = useTranslation('manipulation')
  const whale = isWhale(alarm.kind)
  const up = alarm.logImpact >= 0
  const seconds = Math.round(alarm.rampMs / 1000)
  const text =
    alarm.kind === 'whale-buy'
      ? t('whale.bought', { amount: fmtUsd(alarm.size, currentLang()) })
      : alarm.kind === 'whale-sell'
        ? t('whale.sold', { amount: fmtUsd(alarm.size, currentLang()) })
        : up
          ? t('whale.pump', { seconds })
          : t('whale.dump', { seconds })
  return (
    <motion.div
      initial={{ y: -10, opacity: 0.4 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`absolute inset-x-2 top-2 z-[3] flex items-center gap-3 rounded-md border-2 bg-ink/90 px-3 py-2 shadow-2xl ${whale || !up ? 'border-ember text-ember' : 'border-amber text-amber'}`}
    >
      {whale ? <WhaleGlyph className="shrink-0 animate-pulse" /> : up ? <Flame /> : <CrackGlyph size={18} />}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold tracking-[0.25em]">
          {whale ? t('whale.alarm') : t(KIND_KEY[alarm.kind])} · {inst.short}
        </p>
        <p className="truncate text-xs text-amber">{text}</p>
      </div>
      <span className="shrink-0 text-right tabular-nums">
        <b className="block text-sm">{fmtPct(pushPct(alarm.logImpact), currentLang(), 1)}</b>
        <span className="text-[10px] text-amber-dim">{t('time.secondsAgo', { n: Math.max(0, Math.round((now - alarm.at) / 1000)) })}</span>
      </span>
      <Info id="manip.whale" />
    </motion.div>
  )
}

function AlarmStrip({ alarms, now }: { alarms: readonly Impact[]; now: number }) {
  const { t } = useTranslation('manipulation')
  return (
    <div className="mb-3 flex min-h-[30px] flex-wrap items-center gap-2 text-[11px]">
      {alarms.length === 0 ? (
        <span className="text-amber-faint">{t('alarms.quiet')}</span>
      ) : (
        alarms.slice(0, 5).map((a) => (
          <button
            key={`${a.instrumentId}:${a.at}:${a.kind}`}
            type="button"
            onPointerDown={() => useGame.getState().selectManip(a.instrumentId)}
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 tabular-nums ${isWhale(a.kind) ? 'animate-pulse border-ember text-ember' : a.logImpact >= 0 ? 'border-amber text-amber' : 'border-ember/60 text-ember'}`}
          >
            <b>{t(KIND_KEY[a.kind])}</b> {MANIP_BY_ID[a.instrumentId].short} {fmtPct(pushPct(a.logImpact), currentLang(), 1)}
            <span className="text-amber-dim">{t('time.seconds', { n: Math.max(0, Math.round((now - a.at) / 1000)) })}</span>
          </button>
        ))
      )}
      <Info id="manip.whale" />
    </div>
  )
}

function InstrumentList({ seed, now, player, selected }: { seed: string; now: number; player: readonly Impact[]; selected: ManipInstrumentId }) {
  const { t } = useTranslation('manipulation')
  return (
    <section className="rounded-lg border border-line bg-panel p-2 text-xs lg:self-start">
      <p className="mb-1 flex items-center gap-1.5 px-1 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('list.title')} <Info id="manip.copies" />
      </p>
      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
        {MANIP_INSTRUMENTS.map((m) => {
          const imp = allImpacts(seed, m, now - HOUR, now, player)
          const price = priceWith(seed, m, now, imp)
          const hour = price / priceWith(seed, m, now - HOUR, imp) - 1
          const burst = price / priceWith(seed, m, now - 5 * 60_000, imp) - 1
          const push = strongestPush(imp, m.id, now)
          const points = Array.from({ length: 31 }, (_, i) => priceWith(seed, m, now - (30 - i) * 120_000, imp))
          return (
            <li key={m.id}>
              <button
                type="button"
                onPointerDown={() => useGame.getState().selectManip(m.id)}
                className={`w-full rounded-md border px-2 py-1.5 text-left ${selected === m.id ? 'border-amber bg-amber/10' : 'border-transparent hover:border-line'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-bold text-amber">
                    {m.short}
                    {push && push.logImpact > 0 && burst > 0.02 && <Flame />}
                    {push && push.logImpact < 0 && burst < -0.02 && <CrackGlyph />}
                  </span>
                  <span className={`tabular-nums ${printedTone(fmtPct(hour * 100, currentLang(), 1))}`}>{fmtPct(hour * 100, currentLang(), 1)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] text-amber-dim">{m.name}</span>
                  <span className="tabular-nums text-amber">${fmtPrice(price, currentLang())}</span>
                </span>
                <Sparkline points={points} height={20} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function BoardChip({ now }: { now: number }) {
  const { t } = useTranslation('manipulation')
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const realized = useGame((s) => s.manip.realized)
  const windowStart = useGame((s) => s.competition.windowStart)
  const startBalance = useGame((s) => s.competition.startBalance)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const today = realized.filter((r) => r.at > windowStart)
  const pnl = today.reduce((n, r) => n + r.pnl, 0)
  const pnlPct = (pnl / Math.max(1, startBalance)) * 100
  const tick = Math.floor(now / 10_000)
  // The crowd moves every ten seconds; your own profit moves the moment it's realized.
  const board = useMemo(
    () =>
      manipBoard({
        seed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: tick * 10_000,
        you: wallet && today.length > 0 ? { handle: wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct, orders: today.length } : null,
        top: 1,
      }),
    [seed, windowStart, tick, wallet, kb, today.length, pnlPct],
  )
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board.total != null && <span className="text-amber-dim">{t('board.of', { total: fmtInt(board.total, currentLang()) })}</span>} ·{' '}
          <span className={printedTone(fmtPct(pnlPct, currentLang()))}>{fmtPct(pnlPct, currentLang())}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          {t('board.leaderCutoff', { pct: board.rows[0] ? fmtPct(board.rows[0].pnlPct, currentLang()) : '—', time: fmtDuration(nextCutoffAt(windowStart) - now) })}
        </p>
      </Link>
      <Info id="manip.board" />
    </div>
  )
}

function Ticket(props: { inst: ManipInstrument; side: 'long' | 'short'; setSide: (s: 'long' | 'short') => void; margin: number; setMargin: (m: number) => void; preview: Fill; leverage: number; kbName: string | null }) {
  const { inst, side, setSide, margin, setMargin, preview, leverage, kbName } = props
  const { t } = useTranslation('manipulation')
  const wallet = useGame((s) => s.wallet)
  const usd = useGame((s) => s.balances.usd)
  const gold = useGame((s) => s.balances.gold)
  const cost = batteryCost('fun', leverage).gold
  const size = margin * leverage
  const fits = preview.notional >= size * 0.999
  const move = pushPct(preview.logImpact)
  const liq = liquidationPrice(side, preview.avgPrice, leverage)

  const open = (target: Element | null) => {
    const r = useGame.getState().openManip({ instrumentId: inst.id, side, margin, now: clock.now() })
    if (r.status === 'ok') {
      play('thock', { gain: 0.8 })
      if (Math.abs(r.fill.logImpact) >= 0.01) play('fire', { gain: 0.45 })
      emitAt(target, 'spark', 22, 1)
      pushToast({
        tone: 'info',
        title: msg(side === 'long' ? 'manipulation:toast.openedLong' : 'manipulation:toast.openedShort', { inst: inst.short, leverage: fmtLeverage(leverage, currentLang()) }),
        body: msg('manipulation:toast.filled', { amount: fmtUsd(r.fill.notional, currentLang()), price: fmtPrice(r.fill.avgPrice, currentLang()), pct: fmtPct(pushPct(r.fill.logImpact), currentLang()) }),
      })
      return
    }
    play('hiss', { gain: 0.4 })
    const title =
      r.status === 'no-funds'
        ? msg('manipulation:toast.noFunds')
        : r.status === 'no-gold'
          ? msg('manipulation:toast.noGold', { gold: fmtAmount(r.gold, currentLang(), 1) })
          : r.status === 'too-big'
            ? msg('manipulation:toast.tooBig')
            : msg('manipulation:toast.noKeyboard')
    pushToast({ tone: 'risk', title })
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('ticket.title', { inst: inst.short })} <Info id="manip.position" />
      </p>
      <div className="grid grid-cols-2 gap-2">
        {(['long', 'short'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onPointerDown={() => setSide(s)}
            className={`rounded-md border-2 py-2 font-bold tracking-[0.15em] ${s === 'long' ? 'border-data text-data' : 'border-ember text-ember'} ${side === s ? (s === 'long' ? 'bg-data/15' : 'bg-ember/15') : 'bg-panel-2 opacity-60'}`}
          >
            {s === 'long' ? t('ticket.long') : t('ticket.short')}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[10px] tracking-[0.2em] text-amber-dim">{t('ticket.margin')}</p>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {DEMO.manipulation.margins.map((m) => (
          <button
            key={m}
            type="button"
            disabled={usd + 1e-9 < m}
            onPointerDown={() => setMargin(m)}
            className={`rounded-sm border px-1 py-1 tabular-nums disabled:opacity-35 ${margin === m ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}
          >
            {fmtUsdShort(m, currentLang())}
          </button>
        ))}
      </div>
      <dl className="mt-3 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <dt className="flex shrink-0 items-center gap-1 text-amber-dim">
            {t('ticket.keyboard')} <Info id="terminal.leverage" />
          </dt>
          <dd className="truncate text-right">{kbName ? `${kbName} · ${fmtLeverage(leverage, currentLang())}` : t('ticket.noKeyboard')}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('ticket.size')}</dt>
          <dd>{fmtUsd(size, currentLang())}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('ticket.avgFill')}</dt>
          <dd>${fmtPrice(preview.avgPrice, currentLang())}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('ticket.impact')} <Info id="manip.book" />
          </dt>
          <dd className={printedTone(fmtPct(move, currentLang()))}>
            {t('ticket.levels', { pct: fmtPct(move, currentLang()), n: fmtInt(preview.levels, currentLang()) })}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('ticket.liquidation')}</dt>
          <dd className="text-ember">${fmtPrice(liq, currentLang())}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('ticket.cost')}</dt>
          <dd className={gold + 1e-9 < cost ? 'text-ember' : ''}>{t('ticket.costValue', { gold: fmtAmount(cost, currentLang(), 1) })}</dd>
        </div>
      </dl>
      {!wallet ? (
        <AccountButton className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2 font-bold text-ink">{t('ticket.connect')}</AccountButton>
      ) : (
        <button type="button" disabled={!fits} onPointerDown={(e) => open(e.currentTarget)} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2 font-bold text-ink disabled:opacity-40">
          {!fits ? t('ticket.tooBig') : t(side === 'long' ? 'ticket.openLong' : 'ticket.openShort', { amount: fmtUsd(margin, currentLang()) })}
        </button>
      )}
      <Link to="/inventory" className="mt-2 block text-center text-[11px] text-amber-dim underline decoration-amber-rule underline-offset-2">
        {t('ticket.changeKeyboard')}
      </Link>
    </section>
  )
}

function BookCard({ inst, mid, book, side, preview }: { inst: ManipInstrument; mid: number; book: Book; side: 'long' | 'short'; preview: Fill }) {
  const { t } = useTranslation('manipulation')
  const shown = 8
  const asks = book.asks.slice(0, shown)
  const bids = book.bids.slice(0, shown)
  const max = Math.max(...asks.map((l) => l.size), ...bids.map((l) => l.size))
  const eaten = preview.levels
  const row = (l: BookLevel, i: number, ask: boolean) => {
    const hit = (ask ? side === 'long' : side === 'short') && i < eaten
    return (
      <li key={`${ask ? 'a' : 'b'}${i}`} className="relative flex justify-between px-1 leading-[18px]">
        <span className={`absolute inset-y-px right-0 rounded-sm ${ask ? 'bg-ember/15' : 'bg-data/15'} ${hit ? 'ring-1 ring-amber/60' : ''}`} style={{ width: `${(l.size / max) * 100}%` }} />
        <span className={`relative ${hit ? 'font-bold text-amber' : ask ? 'text-ember' : 'text-data'}`}>{fmtPrice(l.price, currentLang())}</span>
        <span className="relative text-amber-dim">{fmtUsdShort(l.size, currentLang())}</span>
      </li>
    )
  }
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px] tabular-nums">
      <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {/* iOS SKManipDefterKarti: the book holds only real players' limit orders (KARAR 29); the presenter build's
            generated book says IN-GAME. */}
        {t(SIM_CROWD ? 'book.titleSim' : 'book.title')} <Info id="manip.book" />
      </p>
      <ul>{asks.map((l, i) => row(l, i, true)).reverse()}</ul>
      <p className="my-0.5 flex justify-between border-y border-line px-1 py-0.5">
        <b className="text-amber">${fmtPrice(mid, currentLang())}</b>
        <span className="text-amber-dim">{t('book.spread', { pct: fmtNum(inst.tick * 100, currentLang(), 2) })}</span>
      </p>
      <ul>{bids.map((l, i) => row(l, i, false))}</ul>
      <p className="mt-1.5 text-amber-dim">
        {eaten > shown ? t('book.walks', { side: t(`sideLower.${side}`), n: fmtInt(eaten - shown, currentLang()) }) : t(eaten === 1 ? 'book.eatsOne' : 'book.eatsMany', { side: t(`sideLower.${side}`), n: eaten })}
      </p>
    </section>
  )
}

function TapeCard({ seed, inst, now, impacts }: { seed: string; inst: ManipInstrument; now: number; impacts: readonly Impact[] }) {
  const { t } = useTranslation('manipulation')
  const prints = tapeAt(seed, inst, now, impacts, 12)
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px] tabular-nums">
      <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('tape.title')} <Info id="manip.records" />
      </p>
      <ul className="space-y-px">
        {prints.map((p, i) => (
          <li key={`${p.at}-${i}`} className={`flex items-center justify-between gap-2 px-1 ${p.kind !== 'crowd' ? 'rounded-sm bg-amber/10' : ''}`}>
            <span className="text-amber-faint">{new Date(p.at).toISOString().slice(14, 19)}</span>
            <span className={p.side === 'buy' ? 'text-data' : 'text-ember'}>{fmtPrice(p.price, currentLang())}</span>
            <span className="text-amber-dim">{fmtUsdShort(p.size, currentLang())}</span>
            <span className="w-20 truncate text-right text-[9px] font-bold tracking-[0.1em] text-amber">{p.kind === 'crowd' ? '' : t(KIND_KEY[p.kind])}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PositionRow({ seed, now, player, pos }: { seed: string; now: number; player: readonly Impact[]; pos: ManipPosition }) {
  const { t } = useTranslation('manipulation')
  const inst = MANIP_BY_ID[pos.instrumentId]
  const mark = priceWith(seed, inst, now, allImpacts(seed, inst, now, now, player))
  // KARAR 29: a copy with no market has no mark; the engine hands the position back whole on its next tick.
  if (!Number.isFinite(mark)) return null
  const pnl = positionPnl(pos, mark)
  const exit = walkBook(bookAt(seed, inst, mark, now), inst, mark, pos.side === 'long' ? 'sell' : 'buy', pos.qty, 'qty')
  const closing = Math.max(-pos.margin, positionPnl(pos, exit.avgPrice))
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line px-2 py-1.5 tabular-nums">
      <span className={`font-bold ${pos.side === 'long' ? 'text-data' : 'text-ember'}`}>
        {t(`side.${pos.side}`)} {inst.short}
      </span>
      <span className="text-amber-dim">
        {fmtLeverage(pos.leverage, currentLang())} · {fmtUsd(pos.margin, currentLang())}
      </span>
      <span className="text-amber-dim">
        <Trans t={t} i18nKey="position.prices" values={{ entry: fmtPrice(pos.entry, currentLang()), mark: fmtPrice(mark, currentLang()), liq: fmtPrice(pos.liq, currentLang()) }} components={{ liq: <span className="text-ember" /> }} />
      </span>
      <span className="ml-auto text-right">
        <b>
          <span className={printedTone(fmtSignedUsd(pnl, currentLang()))}>{fmtSignedUsd(pnl, currentLang())}</span>{' '}
          <span className={printedTone(fmtPct((pnl / pos.margin) * 100, currentLang(), 1))}>({fmtPct((pnl / pos.margin) * 100, currentLang(), 1)})</span>
        </b>
        <span className="flex items-center justify-end gap-1 text-[10px] text-amber-dim">
          {t('position.closingNow', { amount: fmtSignedUsd(closing, currentLang()) })} <Info id="manip.book" />
        </span>
      </span>
      <button
        type="button"
        onPointerDown={(e) => {
          emitAt(e.currentTarget, 'spark', 14, 0.7)
          closeManipWithFeedback(pos.id, clock.now(), 'manual')
        }}
        className="pressable rounded-sm border border-amber px-2.5 py-1 font-bold text-amber"
      >
        {t('common:close')}
      </button>
    </li>
  )
}

function PositionsCard({ seed, now, player }: { seed: string; now: number; player: readonly Impact[] }) {
  const positions = useGame((s) => s.manip.positions)
  const closed = useGame((s) => s.manip.closed)
  const { t } = useTranslation('manipulation')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('positions.title')} <Info id="manip.position" />
      </p>
      {positions.length === 0 ? (
        <p className="text-amber-dim">{t('positions.empty')}</p>
      ) : (
        <ul className="space-y-1.5">
          {positions.map((p) => (
            <PositionRow key={p.id} seed={seed} now={now} player={player} pos={p} />
          ))}
        </ul>
      )}
      {closed.length > 0 && (
        <ul className="mt-2 space-y-0.5 border-t border-line pt-2 tabular-nums">
          {closed.slice(0, 4).map((c) => (
            <li key={`${c.id}-${c.closedAt}`} className="flex justify-between gap-2 text-amber-dim">
              <span className="truncate">
                {manipCloseLabel(c.reason)} · {t(`side.${c.side}`)} {MANIP_BY_ID[c.instrumentId].short} {fmtLeverage(c.leverage, currentLang())}
              </span>
              <span className={printedTone(fmtSignedUsd(c.pnl, currentLang()))}>{fmtSignedUsd(c.pnl, currentLang())}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function OrderLine({ order }: { order: ManipOrderRecord }) {
  const { t } = useTranslation('manipulation')
  const move = (order.midAfter / order.midBefore - 1) * 100
  return (
    <li className="flex justify-between gap-2">
      <span className="min-w-0 truncate">
        <span className="text-amber-faint">{utcTime(order.at)}</span> {t('order.you')}{' '}
        <span className="text-amber-dim">
          {t(`orderKind.${order.kind}`)} · {t(`sideLower.${order.side}`)} {MANIP_BY_ID[order.instrumentId].short} {fmtUsd(order.notional, currentLang())}
        </span>
      </span>
      <span className={printedTone(fmtPct(move, currentLang()))}>{fmtPct(move, currentLang())}</span>
    </li>
  )
}

function RecordsCard({ seed, now }: { seed: string; now: number }) {
  const { t } = useTranslation('manipulation')
  const orders = useGame((s) => s.manip.orders)
  const windowStart = useGame((s) => s.competition.windowStart)
  const prevStart = windowStart - 24 * HOUR
  const pushes = useMemo(
    () =>
      pushesBetween(seed, prevStart, windowStart)
        .sort((a, b) => Math.abs(b.logImpact) - Math.abs(a.logImpact))
        .slice(0, 5)
        .map((e) => ({ ...e, handle: pushHandle(seed, e) })),
    [seed, prevStart, windowStart],
  )
  const today = orders.filter((o) => o.at > windowStart).slice(0, 5)
  const before = orders.filter((o) => o.at <= windowStart && o.at > prevStart).slice(0, 3)
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('records.title')} <Info id="manip.records" />
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        <div>
          <p className="text-amber">{t('records.today')}</p>
          <p className="text-[11px] tabular-nums text-amber-dim">{t('records.opensIn', { time: fmtDuration(nextCutoffAt(windowStart) - now) })}</p>
          <ul className="mt-1.5 space-y-0.5 tabular-nums">{today.length === 0 ? <li className="text-amber-faint">{t('records.noOrders')}</li> : today.map((o) => <OrderLine key={o.id} order={o} />)}</ul>
        </div>
        <div>
          <p className="text-amber">{t('records.previous')}</p>
          <p className="text-[11px] text-amber-dim">{t('records.biggest')}</p>
          <ul className="mt-1.5 space-y-0.5 tabular-nums">
            {pushes.length === 0 && <li className="text-amber-dim">{t('records.noPushes')}</li>}
            {pushes.map((e) => (
              <li key={`${e.instrumentId}:${e.at}`} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">
                  <span className="text-amber-faint">{utcTime(e.at)}</span> {e.handle}{' '}
                  <span className="text-amber-dim">
                    {t(KIND_KEY[e.kind]).toLowerCase()} {MANIP_BY_ID[e.instrumentId].short}
                  </span>
                </span>
                <span className={printedTone(fmtPct(pushPct(e.logImpact), currentLang(), 1))}>{fmtPct(pushPct(e.logImpact), currentLang(), 1)}</span>
              </li>
            ))}
            {before.map((o) => (
              <OrderLine key={o.id} order={o} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function PageHeader({ now }: { now: number }) {
  const { t } = useTranslation('manipulation')
  return (
    <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
          {t('page.kicker')}
          <span className="rounded-sm border border-dashed border-data px-1.5 py-0.5 tracking-[0.2em] text-data">{t('page.badge')}</span>
          <Info id="manip.page" />
        </p>
        <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('page.title')}</h1>
        <p className="mt-1 max-w-[66ch] text-sm text-amber/85">
          {t('page.intro')}{' '}
          <Link to="/launch" className="text-amber underline decoration-amber-dim underline-offset-2">
            {t('page.launchLink')}
          </Link>
        </p>
      </div>
      <BoardChip now={now} />
    </header>
  )
}

// KARAR 29 (Server M3 §9 D4): instruments are tokens real players launched, read from the game server. While the server
// lists none there is no price, book or tape to draw: the card says so, and the player's own records stay.
function EmptyMarket() {
  const { t } = useTranslation('manipulation')
  return (
    <section className="rounded-lg border border-line bg-panel p-4 text-xs lg:self-start">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('list.title')} <Info id="manip.copies" />
      </p>
      <p className="font-bold tracking-[0.15em] text-amber">{t('market.empty')}</p>
      <p className="mt-1.5 max-w-[60ch] text-amber-dim">{t('market.emptyBody')}</p>
      <Link to="/launch" className="pressable mt-3 inline-block rounded-md border border-amber px-3 py-1.5 font-bold tracking-[0.15em] text-amber">
        {t('market.launch')}
      </Link>
    </section>
  )
}

// Blok 220 (iOS SKManipulationEkrani): the real build reads the game server's instruments and the selected one's real
// order book (GET /sk/manip/instruments, /sk/manip/:inst/book). Asked every five seconds, iOS's fallback read.
const SERVER_POLL_MS = 5_000
const STATUS_KEY: Record<string, string> = { ACTIVE: 'launch:status.bonding', GRADUATED: 'launch:status.graduated', RUGGED: 'launch:status.rugged' }

function ServerBookCard({ inst }: { inst: ServerManipInstrument }) {
  const { t } = useTranslation('manipulation')
  const [answer, setAnswer] = useState<ApiResult<ServerManipBook>>()
  useEffect(() => {
    setAnswer(undefined)
    return holdPoll(`manip-book/${inst.id}`, SERVER_POLL_MS, (signal) => fetchManipBook(inst.id, signal), setAnswer, true)
  }, [inst.id])
  const v = bookView(answer)
  const lang = currentLang()
  const levels = v.state === 'levels' ? [...v.asks, ...v.bids] : []
  const max = Math.max(1e-9, ...levels.map((l) => l.size))
  const row = (l: ServerBookLevel, i: number, ask: boolean) => (
    <li key={`${ask ? 'a' : 'b'}${i}`} className="relative flex justify-between px-1 leading-[18px]">
      <span className={`absolute inset-y-px right-0 rounded-sm ${ask ? 'bg-ember/15' : 'bg-data/15'}`} style={{ width: `${(l.size / max) * 100}%` }} />
      <span className={`relative ${ask ? 'text-ember' : 'text-data'}`}>{fmtPrice(l.price, lang)}</span>
      <span className="relative text-amber-dim">{fmtAmount(l.size, lang)}</span>
    </li>
  )
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px] tabular-nums">
      <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('book.title')} <Info id="manip.book" />
      </p>
      {v.state === 'asking' || (v.state !== 'empty' && v.state !== 'levels') ? (
        <ServerLine failure={v.state === 'asking' ? undefined : v.failure} className="border-0 bg-transparent p-0 text-xs" />
      ) : (
        <>
          {v.state === 'empty' ? (
            <p role="status" data-book-state="empty" className="px-1 py-1 font-bold tracking-[0.15em] text-amber-dim">
              {t('book.empty')}
            </p>
          ) : (
            <ul data-book-state="levels">{v.asks.map((l, i) => row(l, i, true)).reverse()}</ul>
          )}
          <p className="my-0.5 flex items-center justify-between gap-2 border-y border-line px-1 py-0.5">
            <span>
              <b className="text-amber">${fmtPrice(v.book.curvePriceUsd, lang)}</b> <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('book.curve')}</span>
            </span>
            {v.book.spread != null && (
              <span className="text-amber-dim">
                {t('book.spreadLabel')} ${fmtPrice(v.book.spread, lang)}
              </span>
            )}
          </p>
          {v.state === 'levels' && <ul>{v.bids.map((l, i) => row(l, i, false))}</ul>}
        </>
      )}
    </section>
  )
}

function ServerMarket() {
  const { t } = useTranslation('manipulation')
  const [answer, setAnswer] = useState<ApiResult<ServerManipInstrument[]>>()
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => holdPoll('manip:instruments', SERVER_POLL_MS, fetchManipInstruments, setAnswer, true), [])
  const v = marketView(answer)
  if (v.state === 'empty') return <EmptyMarket />
  if (v.state !== 'market') {
    return (
      <section className="rounded-lg border border-line bg-panel p-4 text-xs lg:self-start">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {t('list.title')} <Info id="manip.copies" />
        </p>
        <ServerLine failure={v.state === 'asking' ? undefined : v.failure} className="border-0 bg-transparent p-0 text-xs" />
      </section>
    )
  }
  const lang = currentLang()
  const inst = v.instruments.find((i) => i.id === picked) ?? v.instruments[0]
  return (
    <div className="min-w-0 space-y-3 lg:self-start">
      <section className="rounded-lg border border-line bg-panel p-3 text-xs">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {t('list.title')} <Info id="manip.copies" />
        </p>
        <ul className="space-y-1">
          {v.instruments.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                aria-pressed={i.id === inst.id}
                onClick={() => setPicked(i.id)}
                className={`pressable flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left tabular-nums ${i.id === inst.id ? 'border-amber bg-amber/10' : 'border-line'}`}
              >
                <span className="min-w-0 truncate">
                  <b className="text-amber">{i.ticker}</b> <span className="text-amber-dim">{i.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="rounded-sm border border-line px-1 text-[9px] tracking-[0.15em] text-amber-dim">{t(STATUS_KEY[i.status] ?? 'launch:status.bonding')}</span>
                  <span className="text-amber">${fmtPrice(i.priceUsd, lang)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <ServerBookCard inst={inst} />
    </div>
  )
}

function ServerManipulation() {
  const seed = useGame((s) => s.worldSeed)
  const player = useGame((s) => s.manip.impacts)
  const now = useClockNow(500)
  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1320px] px-3 py-4">
        <PageHeader now={now} />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ServerMarket />
          <div className="min-w-0 space-y-3">
            <PositionsCard seed={seed} now={now} player={player} />
            <RecordsCard seed={seed} now={now} />
          </div>
        </div>
      </main>
    </div>
  )
}

export function Manipulation() {
  return MANIP_INSTRUMENTS.length > 0 ? <MarketManipulation /> : <ServerManipulation />
}

function MarketManipulation() {
  const { t } = useTranslation('manipulation')
  const seed = useGame((s) => s.worldSeed)
  const player = useGame((s) => s.manip.impacts)
  const positions = useGame((s) => s.manip.positions)
  const selected = useGame((s) => s.manipSelected)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const now = useClockNow(500)
  const [side, setSide] = useState<'long' | 'short'>('long')
  const [margin, setMargin] = useState<number>(500)
  const heard = useRef<Set<string> | null>(null)

  const inst = MANIP_BY_ID[selected]
  const impacts = allImpacts(seed, inst, now - 2 * HOUR, now, player)
  const mid = priceWith(seed, inst, now, impacts)
  const candles = manipCandles(seed, inst, now, 120, player)
  const book = bookAt(seed, inst, mid, now)
  const leverage = kb ? leverageOf(kb.tier, kb.plus) : 1
  const preview = walkBook(book, inst, mid, side === 'long' ? 'buy' : 'sell', margin * leverage)
  const change1h = mid / priceWith(seed, inst, now - HOUR, impacts) - 1
  const change5m = mid / priceWith(seed, inst, now - 5 * 60_000, impacts) - 1
  const push = strongestPush(impacts, inst.id, now)
  const pumping = push != null && push.logImpact > 0 && change5m > 0.02
  const dumping = push != null && push.logImpact < 0 && change5m < -0.02
  const alarms = recentAlarms(seed, now, ALARM_MS, player)
  const alarm = alarms.find((a) => a.instrumentId === inst.id) ?? null
  const lines: ChartLine[] = positions
    .filter((p) => p.instrumentId === inst.id)
    .flatMap((p) => [
      { price: p.entry, color: palette.chart.priceLine, title: `${p.side.toUpperCase()} ENTRY` },
      { price: p.liq, color: palette.chart.down, title: t('terminalScreen:chart.line.LIQ'), dashed: true },
    ])

  // Each new push sounds once: a whale clangs, a pump crackles, a dump hisses.
  const alarmKey = alarms.map((a) => `${a.instrumentId}:${a.at}`).join('|')
  useEffect(() => {
    const first = heard.current == null
    const known = heard.current ?? new Set<string>()
    heard.current = known
    for (const a of alarms) {
      const key = `${a.instrumentId}:${a.at}`
      if (known.has(key)) continue
      known.add(key)
      if (first) continue
      if (isWhale(a.kind)) {
        play('clang', { gain: 0.45, rate: 0.55 })
        play('heartbeat', { gain: 0.5 })
      } else if (a.kind === 'pump') play('fire', { gain: 0.55 })
      else play('hiss', { gain: 0.45 })
    }
  }, [alarmKey])

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1320px] px-3 py-4">
        <PageHeader now={now} />

        <AlarmStrip alarms={alarms} now={now} />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_300px]">
          <InstrumentList seed={seed} now={now} player={player} selected={selected} />
          <div className="min-w-0 space-y-3">
            <section className="relative overflow-hidden rounded-lg border border-line bg-panel p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
                    <b className="text-amber">{inst.short}</b> {inst.name.toUpperCase()}
                    <span className="rounded-sm border border-dashed border-data px-1 tracking-[0.15em] text-data">{t('chart.simBadge')}</span>
                    <Info id="manip.market" />
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-dim">{inst.unit}</p>
                </div>
                <div className="text-right">
                  <p className="flex items-center justify-end gap-1 text-2xl font-bold tabular-nums text-amber">
                    {pumping && <Flame />}
                    {dumping && <CrackGlyph size={16} />}${fmtPrice(mid, currentLang())}
                  </p>
                  <p className="text-[11px] tabular-nums text-amber-dim">
                    {t('chart.h1')} <span className={printedTone(fmtPct(change1h * 100, currentLang()))}>{fmtPct(change1h * 100, currentLang())}</span> · {t('chart.m5')}{' '}
                    <span className={printedTone(fmtPct(change5m * 100, currentLang()))}>{fmtPct(change5m * 100, currentLang())}</span>
                  </p>
                </div>
              </div>
              <div className="relative mt-2 h-[300px]">
                <CandleChart candles={candles} seriesKey={inst.id} lines={lines} />
                {pumping && <PumpFlames />}
                {dumping && <DumpCracks />}
                <AnimatePresence>{alarm && <WhaleBanner key={`${alarm.instrumentId}:${alarm.at}`} alarm={alarm} inst={inst} now={now} />}</AnimatePresence>
              </div>
            </section>
            <PositionsCard seed={seed} now={now} player={player} />
            <RecordsCard seed={seed} now={now} />
          </div>
          <div className="space-y-3 lg:col-span-2 lg:grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3 lg:gap-3 lg:space-y-0 xl:col-span-1 xl:block xl:space-y-3">
            <Ticket inst={inst} side={side} setSide={setSide} margin={margin} setMargin={setMargin} preview={preview} leverage={leverage} kbName={kb ? displayName(kb) : null} />
            <BookCard inst={inst} mid={mid} book={book} side={side} preview={preview} />
            <TapeCard seed={seed} inst={inst} now={now} impacts={impacts} />
          </div>
        </div>
      </main>
    </div>
  )
}
