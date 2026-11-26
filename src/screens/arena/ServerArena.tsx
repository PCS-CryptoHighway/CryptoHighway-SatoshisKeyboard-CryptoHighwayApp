import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Ring } from '../../components/fx/Ring'
import { Info } from '../../components/info/Info'
import { AppBar } from '../../components/layout/AppBar'
import { MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { fmtClock, fmtDuration, fmtInt, fmtPct, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import type { DuelView, MatchPosition, RoyaleView, SeatKeyboard } from '../../api/m4'
import { fmtLeverage, tierName } from '@ch/sk-core/rules/keyboard'
import { usePrices, useWatchSymbols } from '../../store/prices'
import {
  forfeitDuel,
  joinQueue,
  joinRoyale,
  leaveQueue,
  leaveRoyale,
  matchTrade,
  refreshArenaMe,
  refreshMatch,
  useArenaBoard,
  useArenaMe,
  useDuel,
  useRoyale,
  useRoyaleStatus,
  useSkTopic,
  whyKey,
  type M4Fail,
} from '../../store/sunucu/m4'
import { PriceChart } from '../terminal/PriceChart'
import { ArenaHeader, PnlBar, TradeKeys, useTradeKeys, type TradeAction } from './ArenaShared'
import { currentLang } from '../../i18n/lang'
import { fmtAgoT } from '../../i18n/ago'
import { ordinal } from '../../i18n/ordinal'
import { printedTone } from '../../theme/yon'

// The arena for a signed-in player with the server crowd (W8): real players only. The queue shows the real wait,
// the real window and the real count of players waiting; with nobody else there it says so and waits (no bot ever
// takes the other seat). Every number in a match is the game server's; a missing price shows as missing.

const FORFEIT_ARM_MS = 2_500
const OUTCOME = { win: { labelKey: 'duel.outcome.victory', color: 'text-data' }, draw: { labelKey: 'duel.outcome.draw', color: 'text-amber' }, loss: { labelKey: 'duel.outcome.defeat', color: 'text-ember' } } as const
const marketOf = (id: string) => MARKET_BY_ID[id as MarketId] ?? null
const signed = (n: number) => `${n >= 0 ? '+' : ''}${fmtInt(n, currentLang())}`

function useMatchTrade(kind: 'duel' | 'royale', matchId: string | null, market: string | null, position: MatchPosition | null, cashUsd: number | null) {
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<M4Fail | null>(null)
  const keysRef = useRef<HTMLDivElement>(null)
  const act = async (action: TradeAction) => {
    if (!matchId || !market || cashUsd == null || busy) return
    if (action === 'close' ? !position : position?.side === action) return
    setBusy(true)
    const r = await matchTrade(matchId, market, action, position, cashUsd)
    setBusy(false)
    if (r.closed?.ok) {
      play(r.closed.data.pnlNetUsd >= 0 ? 'zap' : 'hiss', { gain: 0.45 })
      emitAt(keysRef.current, r.closed.data.pnlNetUsd >= 0 ? 'spark' : 'steam', 14, 0.8)
    }
    if (r.opened?.ok) play('thock', { gain: 0.7 })
    const bad = r.closed && !r.closed.ok ? r.closed : r.opened && !r.opened.ok ? r.opened : null
    setFail(bad)
    await refreshMatch(kind, matchId)
  }
  return { act, busy, fail, keysRef }
}

function FailLine({ k, fail }: { k: string; fail: M4Fail | null }) {
  const { t } = useTranslation('arena')
  return fail ? <p className="mt-2 text-[11px] text-ember">{t(k, { why: t(whyKey(fail)) })}</p> : null
}

function ServerPosition({ position, cashUsd }: { position: MatchPosition | null; cashUsd: number }) {
  const { t } = useTranslation('arena')
  return (
    <p className="mt-2 tabular-nums text-amber-dim">
      {position
        ? t('m4:focus.position', { side: t(position.side === 'long' ? 'side.long' : 'side.short'), size: fmtUsd(position.sizeUsd, currentLang()), entry: fmtPrice(position.entryPrice, currentLang()), liq: fmtPrice(position.liqPrice, currentLang()) })
        : t('m4:duel.server.cash', { cash: fmtUsd(cashUsd, currentLang()) })}
    </p>
  )
}

// ── duel ─────────────────────────────────────────────────────────────────────

function LiveDuel({ duel, now }: { duel: DuelView; now: number }) {
  const { t } = useTranslation('arena')
  const quotes = usePrices((s) => s.quotes)
  const m = marketOf(duel.market)
  const price = m ? quotes[m.symbol]?.price : undefined
  const remaining = Math.max(0, Date.parse(duel.endsAt) - now)
  const { act, busy, fail, keysRef } = useMatchTrade('duel', duel.id, duel.market, duel.you.position, duel.you.cashUsd)
  const [armedAt, setArmedAt] = useState(0)
  const [forfeitFail, setForfeitFail] = useState<M4Fail | null>(null)
  const armed = Date.now() - armedAt < FORFEIT_ARM_MS
  useTradeKeys(true, (a) => void act(a))

  const forfeit = async () => {
    if (!armed) {
      setArmedAt(Date.now())
      play('thock', { gain: 0.35, rate: 0.8 })
      return
    }
    setArmedAt(0)
    const r = await forfeitDuel(duel.id)
    setForfeitFail(r.ok ? null : r)
  }

  const youPct = duel.you.pnlPct
  const themPct = duel.them.pnlPct
  const scale = Math.max(0.5, Math.abs(youPct ?? 0), Math.abs(themPct ?? 0))
  return (
    <section className="relative rounded-lg border border-amber-dim bg-panel p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Ring progress={remaining / (duel.durationS * 1000)} size={58} barClass={remaining < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
            <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{fmtClock(remaining)}</span>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('duel.liveKicker', { min: duel.durationS / 60, market: (m?.name ?? duel.market).toUpperCase() })}</p>
            <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '…'}</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5">
          <button type="button" onPointerDown={() => void forfeit()} className={`text-[11px] tracking-wider underline underline-offset-2 ${armed ? 'font-bold text-ember decoration-ember' : 'text-amber-dim decoration-amber-rule hover:text-amber'}`}>
            {armed ? t('duel.forfeitArmed') : t('duel.forfeit')}
          </button>
          <Info id="arena.duel" />
        </span>
      </div>
      {!duel.live && <p className="mt-2 text-[11px] text-ember">{t('m4:duel.server.noPrice')}</p>}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        <PnlBar label={`${duel.you.handle || t('player.you')} · ${fmtInt(duel.you.elo, currentLang())}`} pct={youPct ?? 0} scale={scale} you leading={youPct != null && themPct != null && youPct > themPct + 0.01} />
        <PnlBar
          label={`${duel.them.handle} · ${fmtInt(duel.them.elo, currentLang())} · ${duel.them.hasPosition ? t('m4:duel.server.themPosition') : t('m4:duel.server.themFlat')}`}
          pct={themPct ?? 0}
          scale={scale}
          you={false}
          leading={youPct != null && themPct != null && themPct > youPct + 0.01}
        />
      </div>
      <div className="relative mt-3 h-[260px]">{m && <PriceChart marketId={m.id} position={null} />}</div>
      <div ref={keysRef} className="mt-3">
        <TradeKeys position={duel.you.position} onAct={(a) => void act(a)} disabled={busy} />
      </div>
      <ServerPosition position={duel.you.position} cashUsd={duel.you.cashUsd} />
      <FailLine k="m4:focus.tradeFailed" fail={fail} />
      <FailLine k="m4:duel.server.forfeitFailed" fail={forfeitFail} />
    </section>
  )
}

function DuelResult({ duel }: { duel: DuelView }) {
  const { t } = useTranslation('arena')
  if (duel.status === 'VOID' || !duel.result)
    return <p className="mb-3 rounded-md border border-line p-3 text-center text-ember">{t('m4:duel.server.void', { reason: duel.voidReason ?? '—' })}</p>
  const r = duel.result
  return (
    <div className="mb-3 rounded-md border border-amber-dim p-3 text-center">
      <motion.p initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 360, damping: 16 }} className={`glow font-forge text-5xl font-bold ${OUTCOME[r.outcome].color}`}>
        {r.forfeit ? t('duel.outcome.forfeit') : t(OUTCOME[r.outcome].labelKey)}
      </motion.p>
      <p className="mt-2 tabular-nums">
        {duel.you.handle || t('player.you')} {duel.you.pnlPct != null ? fmtPct(duel.you.pnlPct, currentLang()) : '—'} · {duel.them.handle} {duel.them.pnlPct != null ? fmtPct(duel.them.pnlPct, currentLang()) : '—'}
      </p>
      <p className="mt-1 flex items-center justify-center gap-1.5 tabular-nums text-amber">
        {t('m4:duel.server.result', { delta: signed(r.eloDelta), gold: r.gold, points: fmtInt(r.points, currentLang()) })} <Info id="arena.rewards" />
      </p>
      <p className="text-[10px] text-amber-dim">{t('m4:source.server')}</p>
    </div>
  )
}

// A seat's keyboard as the server froze it for this royale: tier +plus · leverage (the default slot has no tier).
function seatKeyboardText(k: SeatKeyboard, t: (key: string, o?: Record<string, unknown>) => string): string {
  return k.tier ? t('m4:royale.server.seatKeyboard', { tier: tierName(k.tier), plus: k.plus ?? 0, leverage: fmtLeverage(k.leverage, currentLang()) }) : t('m4:royale.server.seatDefault', { leverage: fmtLeverage(k.leverage, currentLang()) })
}

export function ServerDuelPage() {
  const { t } = useTranslation('arena')
  const me = useArenaMe()
  const board = useArenaBoard()
  const now = useClockNow(250)
  const [durationS, setDurationS] = useState(180)
  const [lastDuelId, setLastDuelId] = useState<string | null>(null)
  const [fail, setFail] = useState<M4Fail | null>(null)
  const [busy, setBusy] = useState(false)
  // A finished duel is kept as its last view and no longer asked for.
  const [ended, setEnded] = useState<DuelView | null>(null)
  const duelId = me?.duelId ?? lastDuelId
  const watched = useDuel(duelId)
  useEffect(() => {
    if (watched && watched.status !== 'LIVE') {
      setEnded(watched)
      setLastDuelId(null)
    }
  }, [watched])
  const duel = watched && watched.status === 'LIVE' ? watched : ended
  // Queued, matched and ended reach you on the 'sk' topic; the screen reads the arena again.
  useSkTopic(true, (f) => {
    if (f.tur === 'sk:arena') void refreshArenaMe()
  })
  useEffect(() => {
    if (me?.duelId) setLastDuelId(me.duelId)
  }, [me?.duelId])
  const market = me ? marketOf(me.queue.market) : null
  useWatchSymbols(market ? [market.symbol] : [])

  const queue = async () => {
    setBusy(true)
    const r = await joinQueue(durationS)
    setBusy(false)
    setFail(r.ok ? null : r)
    if (r.ok) {
      setLastDuelId(null)
      setEnded(null)
    }
  }
  const leave = async () => {
    setBusy(true)
    const r = await leaveQueue()
    setBusy(false)
    setFail(r.ok ? null : r)
  }

  const header = <ArenaHeader now={now} active="duel" server={{ me, board }} />
  const live = duel && duel.status === 'LIVE'
  const q = me?.queue

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        {header}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          {live ? (
            <LiveDuel duel={duel} now={now} />
          ) : (
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              {duel && duel.status !== 'LIVE' && <DuelResult duel={duel} />}
              {me === undefined ? (
                <p className="text-amber-dim">{t('m4:connecting')}</p>
              ) : me === null ? (
                <p className="text-amber-dim">{t('m4:why.closed')}</p>
              ) : q?.inQueue ? (
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                    {t('m4:queue.title', { min: q.durationS / 60, market: q.market })} <Info id="arena.duel" />
                  </p>
                  <p className="tabular-nums text-amber">{t('m4:queue.line', { waited: fmtDuration(q.waitedSeconds * 1000), queued: q.queued, window: fmtInt(q.windowElo, currentLang()) })}</p>
                  {q.queued <= 1 && <p className="mt-2 text-amber-dim">{t('m4:queue.nobody')}</p>}
                  <p className="mt-2 text-[11px] text-amber-dim">{t('m4:queue.expires', { time: fmtClock(Math.max(0, Date.parse(q.expiresAt) - now)) })}</p>
                  <button type="button" disabled={busy} onPointerDown={() => void leave()} className="pressable mt-3 w-full rounded-md border border-amber px-3 py-2 font-bold tracking-[0.15em] text-amber disabled:opacity-40">
                    {t('m4:queue.leave')}
                  </button>
                </div>
              ) : (
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                    {t('duel.newDuel')} <Info id="arena.duel" />
                  </p>
                  <p className="text-amber-dim">{t('m4:arena.market', { market: me.queue.market })}</p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {me.durations.map((d) => (
                      <button key={d} type="button" onPointerDown={() => setDurationS(d)} className={`rounded-md border px-2 py-1.5 font-bold tabular-nums ${durationS === d ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
                        {t('duel.minutes', { min: d / 60 })}
                      </button>
                    ))}
                  </div>
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-amber-dim">
                    <li>{t('duel.rule.bell')}</li>
                    <li>{t('duel.rule.rewards')}</li>
                  </ul>
                  <button type="button" disabled={busy} onPointerDown={() => void queue()} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink disabled:opacity-40">
                    {busy ? t('m4:connecting') : t('m4:queue.join', { min: durationS / 60 })}
                  </button>
                </div>
              )}
              <FailLine k="m4:queue.failed" fail={fail} />
            </section>
          )}
          <aside className="space-y-3">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('duel.yourDuels')} <Info id="arena.elo" />
              </p>
              {!me || me.duels.length === 0 ? (
                <p className="text-amber-dim">{t('duel.noDuels')}</p>
              ) : (
                <ul className="space-y-1 tabular-nums">
                  {me.duels.slice(0, 6).map((d) => (
                    <li key={d.id} className="flex items-center gap-2">
                      <b className={`w-9 ${d.result ? OUTCOME[d.result.outcome].color : 'text-amber-dim'}`}>
                        {d.result ? (d.result.outcome === 'win' ? t('duel.short.win') : d.result.outcome === 'loss' ? t('duel.short.loss') : t('duel.short.draw')) : '—'}
                      </b>
                      <span className="min-w-0 flex-1 truncate text-amber-dim">
                        {d.market} · {t('duel.minutes', { min: d.durationS / 60 })}
                        {d.result?.forfeit ? t('duel.forfeitTag') : ''}
                        {d.status === 'VOID' ? ` · ${t('m4:runs.void')}` : ''}
                      </span>
                      <span className={(d.result?.eloDelta ?? 0) >= 0 ? 'text-data' : 'text-ember'}>{d.result ? signed(d.result.eloDelta) : ''}</span>
                      <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - Date.parse(d.endsAt))}</span>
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

// ── royale ───────────────────────────────────────────────────────────────────

function LiveRoyale({ royale, now }: { royale: RoyaleView; now: number }) {
  const { t } = useTranslation('arena')
  const quotes = usePrices((s) => s.quotes)
  const m = marketOf(royale.market)
  const price = m ? quotes[m.symbol]?.price : undefined
  const you = royale.you
  const { act, busy, fail, keysRef } = useMatchTrade('royale', royale.id, royale.market, you?.position ?? null, you?.cashUsd ?? null)
  useTradeKeys(you != null && !you.out, (a) => void act(a))
  const nextOut = royale.nextOutAt ? Math.max(0, Date.parse(royale.nextOutAt) - now) : null
  return (
    <section className="rounded-lg border border-amber-dim bg-panel p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('royale.lobbyKicker', { market: (m?.name ?? royale.market).toUpperCase(), players: royale.seatCount })}</p>
          <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '…'}</p>
        </div>
        <div className="text-right tabular-nums">
          <p className="font-bold text-amber">{t('m4:royale.server.standing', { n: royale.standing })}</p>
          {nextOut != null && <p className="text-amber-dim">{t('m4:royale.server.nextOut', { time: fmtClock(nextOut) })}</p>}
        </div>
      </div>
      {!royale.live && <p className="mt-2 text-[11px] text-ember">{t('m4:duel.server.noPrice')}</p>}
      <ul className="mt-3 max-h-[220px] space-y-0.5 overflow-y-auto tabular-nums">
        {royale.seats.map((s, i) => (
          <li key={s.userId} className={`flex items-center justify-between gap-2 rounded-sm px-1.5 py-0.5 ${s.you ? 'border border-amber bg-amber/10 font-bold text-amber' : s.out ? 'text-amber-faint' : 'text-amber-dim'}`}>
            <span className="min-w-0 truncate">
              {s.out ? `#${s.place ?? '—'}` : `${i + 1}.`} {s.you ? t('royale.you') : s.handle || t('royale.aPlayer')}
              {s.keyboard && <span className="ml-1 text-[10px] font-normal text-amber-faint">{seatKeyboardText(s.keyboard, t)}</span>}
            </span>
            <span className={s.out ? '' : s.pnlPct != null ? printedTone(fmtPct(s.pnlPct, currentLang())) : 'text-data'}>{s.out ? t('m4:royale.server.out', { place: s.place ?? '—' }) : s.pnlPct != null ? fmtPct(s.pnlPct, currentLang()) : '…'}</span>
          </li>
        ))}
      </ul>
      {you && !you.out && (
        <>
          <div className="relative mt-3 h-[220px]">{m && <PriceChart marketId={m.id} position={null} />}</div>
          <div ref={keysRef} className="mt-3">
            <TradeKeys position={you.position} onAct={(a) => void act(a)} disabled={busy} />
          </div>
          <ServerPosition position={you.position} cashUsd={you.cashUsd} />
        </>
      )}
      {you?.out && <p className="mt-3 text-center font-bold text-amber">{t('m4:royale.server.youPlace', { place: you.place != null ? ordinal(you.place) : '—', gold: you.gold ?? 0, points: fmtInt(you.points ?? 0, currentLang()) })}</p>}
      <FailLine k="m4:focus.tradeFailed" fail={fail} />
    </section>
  )
}

export function ServerRoyalePage() {
  const { t } = useTranslation('arena')
  const me = useArenaMe()
  const board = useArenaBoard()
  const status = useRoyaleStatus()
  const now = useClockNow(250)
  const [shownId, setShownId] = useState<string | null>(null)
  const [fail, setFail] = useState<M4Fail | null>(null)
  const [busy, setBusy] = useState(false)
  // A finished or cancelled royale is kept as its last view and no longer asked for.
  const [ended, setEnded] = useState<RoyaleView | null>(null)
  const royaleId = status?.current ?? shownId
  const watched = useRoyale(royaleId)
  useEffect(() => {
    if (watched && (watched.status === 'DONE' || watched.status === 'CANCELLED')) {
      setEnded(watched)
      setShownId(null)
    }
  }, [watched])
  const royale = watched && watched.status !== 'DONE' && watched.status !== 'CANCELLED' ? watched : ended
  useEffect(() => {
    if (status?.current) setShownId(status.current)
  }, [status?.current])
  const next = status?.next ?? null
  const market = next ? marketOf(next.market) : null
  useWatchSymbols(market ? [market.symbol] : [])

  const join = async () => {
    setBusy(true)
    const r = await joinRoyale()
    setBusy(false)
    setFail(r.ok ? null : r)
    if (r.ok) {
      setShownId(r.data.id)
      setEnded(null)
    }
  }
  const leave = async () => {
    setBusy(true)
    const r = await leaveRoyale()
    setBusy(false)
    setFail(r.ok ? null : r)
    if (r.ok) setShownId(null)
  }

  const running = royale && royale.status === 'LIVE'
  const done = royale && (royale.status === 'DONE' || royale.status === 'CANCELLED')
  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        <ArenaHeader now={now} active="royale" server={{ me, board }} />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          {running ? (
            <LiveRoyale royale={royale} now={now} />
          ) : (
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              {done && royale.status === 'CANCELLED' && <p className="mb-3 rounded-md border border-line p-3 text-center text-ember">{t('m4:royale.server.cancelled')}</p>}
              {done && royale.status === 'DONE' && royale.you && (
                <p className="mb-3 rounded-md border border-amber-dim p-3 text-center font-bold text-amber">
                  {t('m4:royale.server.youPlace', { place: royale.you.place != null ? ordinal(royale.you.place) : '—', gold: royale.you.gold ?? 0, points: fmtInt(royale.you.points ?? 0, currentLang()) })}
                </p>
              )}
              {status === undefined ? (
                <p className="text-amber-dim">{t('m4:connecting')}</p>
              ) : !next ? (
                <p className="text-amber-dim">{t('m4:why.closed')}</p>
              ) : (
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                    {t('m4:royale.server.next', { market: next.market, time: fmtClock(Math.max(0, Date.parse(next.slotAt) - now)) })} <Info id="arena.royale" />
                  </p>
                  <p className="tabular-nums text-amber">{t('m4:royale.server.seats', { n: next.seatCount, max: next.seatsMax })}</p>
                  {now < Date.parse(next.lobbyOpenAt) && <p className="mt-1 text-amber-dim">{t('m4:royale.server.lobbyClosed')}</p>}
                  {!next.live && <p className="mt-1 text-ember">{t('m4:duel.server.noPrice')}</p>}
                  {next.seated ? (
                    <>
                      <p className="mt-2 text-amber-dim">{t('m4:royale.server.seated')}</p>
                      <button type="button" disabled={busy} onPointerDown={() => void leave()} className="pressable mt-3 w-full rounded-md border border-amber px-3 py-2 font-bold tracking-[0.15em] text-amber disabled:opacity-40">
                        {t('m4:royale.server.leave')}
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={busy || now < Date.parse(next.lobbyOpenAt)} onPointerDown={() => void join()} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink disabled:opacity-40">
                      {busy ? t('m4:connecting') : t('m4:royale.server.join')}
                    </button>
                  )}
                  <p className="mt-2 text-[11px] text-amber-dim">{t('royale.lobbyRules')}</p>
                </div>
              )}
              <FailLine k="m4:royale.server.failed" fail={fail} />
            </section>
          )}
          <aside className="space-y-3">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">{t('royale.yourRoyales')}</p>
              {!me || me.royales.length === 0 ? (
                <p className="text-amber-dim">{t('royale.none')}</p>
              ) : (
                <ul className="space-y-1 tabular-nums">
                  {me.royales.slice(0, 6).map((r) => (
                    <li key={r.id} className="flex items-center gap-2">
                      <b className="w-9 text-amber">{r.status === 'CANCELLED' ? '—' : r.place != null ? ordinal(r.place) : '—'}</b>
                      <span className="min-w-0 flex-1 truncate text-amber-dim">
                        {r.market} · {r.seatCount}
                        {r.status === 'CANCELLED' ? ` · ${t('m4:runs.void')}` : ''}
                      </span>
                      <span className="text-amber-dim">{r.gold != null ? t('royale.goldShort', { gold: r.gold }) : ''}</span>
                      <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - Date.parse(r.slotAt))}</span>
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
