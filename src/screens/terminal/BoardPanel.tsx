import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { AccountGate } from '../../components/wallet/AccountGate'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID, MARKETS, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtInt, fmtPct, fmtPrice } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { AGENT_SAYS } from '@ch/sk-core/rules/agent'
import { callSim } from '../../sim/bridge'
import { fmtLeverage, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import type { SimResults } from '@ch/sk-core/rules/protocol'
import { SOCIAL, botPosition, entryFromOffset, positionPnlPct } from '@ch/sk-core/rules/social'
import { agentSay } from '../../store/agentRuntime'
import { getQuote, useWatchSymbols } from '../../store/prices'
import { useSession } from '../../api/session'
import type { FunBoard, FunBoardRow } from '../../api/sk'
import { copyFromBoard } from '../../store/sunucu/terminal'
import { serverRefusal } from './OrderPanel'
import { boardFailureKey, CROWD_SOURCE, funBoardView, useCrowdCount, useServerFunBoard, type CrowdBoard, type CrowdRow, useFunBoardFailure } from '../../store/crowd'
import { useGame, utcDayKey } from '../../store/store'
import { useTerminal } from './terminalStore'
import { currentLang } from '../../i18n/lang'
import { fmtAgoT } from '../../i18n/ago'
import { printedTone } from '../../theme/yon'

// A row the generators made carries a keyboard; a row from the game server carries what the server says the player
// holds now (`live`, S2-b'): live · flat · hidden, the open position, whether it may be copied.
type Row = { rank: number; handle: string; pnlPct: number; you: boolean; tier?: Tier; plus?: number; id?: string; live?: FunBoardRow }
type Board = { rows: Row[]; you: Row | null; total: number | null }
type Player = { handle: string; tier: Tier; plus: number }

function asPlayer(row: Row): Player | null {
  return row.tier ? { handle: row.handle, tier: row.tier, plus: row.plus ?? 0 } : null
}

function fromServer(view: CrowdBoard, board: FunBoard | null): Board {
  const byId = new Map([...(board?.rows ?? []), ...(board?.me ? [board.me] : [])].map((r) => [r.id, r]))
  const row = (r: CrowdRow): Row => ({ id: r.id, rank: r.rank, handle: r.handle, pnlPct: r.value, you: r.you, live: byId.get(r.id) })
  return { rows: view.rows.map(row), you: view.you && row(view.you), total: view.total }
}

// What a server row says about the player's open position, in a few characters (no claim when the server says none).
function liveMark(live: FunBoardRow | undefined, t: (k: string) => string): { text: string; tone: string } | null {
  if (!live?.state) return null
  if (live.state === 'hidden') return { text: t('board.hidden'), tone: 'text-amber-faint' }
  if (live.state === 'flat' || !live.side || !live.marketId) return { text: t('terminal:tahta.flat'), tone: 'text-amber-faint' }
  return { text: `${live.side === 'long' ? '↑' : '↓'} ${live.marketId}`, tone: live.side === 'long' ? 'text-data' : 'text-ember' }
}

type Held = { key: string; market: MarketId; side: 'long' | 'short'; leverage: number; openedAt: number; entry: number; pnlPct: number }

const SYMBOLS = MARKETS.map((m) => m.symbol)
// Each demo position's entry, fixed the first time anyone sees it.
const entries = new Map<string, number>()

// The cutoff's rule: net PnL of Play trades closed since the last cutoff, against the virtual balance at that cutoff.
function yourDayPnlPct(): number {
  const s = useGame.getState()
  const realized = s.history.filter((t) => (t.mode ?? 'fun') === 'fun' && !t.waived && t.closedAt >= s.competition.windowStart).reduce((n, t) => n + t.pnlNet, 0)
  return (realized / Math.max(1, s.competition.startBalance)) * 100
}

function heldBy(seed: string, player: Player, now: number): Held | null {
  const p = botPosition(seed, player.handle, player.tier, player.plus, now)
  if (!p) return null
  const q = getQuote(MARKET_BY_ID[p.market].symbol)
  if (!q) return null
  let entry = entries.get(p.key)
  if (entry == null) {
    entry = entryFromOffset(p, q.price)
    entries.set(p.key, entry)
    if (entries.size > 500) entries.delete(entries.keys().next().value!)
  }
  const pnlPct = positionPnlPct(p, entry, q.price)
  return pnlPct <= -100 ? null : { key: p.key, market: p.market, side: p.side, leverage: p.leverage, openedAt: p.openedAt, entry, pnlPct }
}

export function BoardPanel() {
  const { t } = useTranslation('terminalScreen')
  const wallet = useGame((s) => s.wallet)
  const seed = useGame((s) => s.worldSeed)
  const following = useGame((s) => s.social.following)
  const [simBoard, setBoard] = useState<SimResults['playBoard'] | null>(null)
  // KARAR 21: with the game server as crowd source the rows are the server's; undefined = not answered yet.
  const server = useServerFunBoard()
  const failure = useFunBoardFailure()
  const uid = useSession((s) => s.uid)
  const board: Board | null = CROWD_SOURCE === 'server' ? (server === undefined ? null : fromServer(funBoardView(server, uid), server)) : simBoard
  const [openHandle, setOpenHandle] = useState<string | null>(null)
  // KARAR 21: the count is the board's own total or the server's online count; with neither, no number at all.
  const online = useCrowdCount()
  const players = board ? board.total : online
  const now = useClockNow(1_000)
  const lastKeys = useRef(new Map<string, string>())
  useWatchSymbols(SYMBOLS)

  useEffect(() => {
    if (CROWD_SOURCE === 'server') return
    let cancelled = false
    const refresh = () => {
      const s = useGame.getState()
      const windowStart = s.competition.windowStart
      const kb = s.keyboards.find((k) => k.id === s.equippedId)
      void callSim('playBoard', {
        seed: s.worldSeed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: clock.now(),
        playersLive: DEMO.field.playersLive,
        you: s.wallet ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct: yourDayPnlPct() } : null,
        top: 8,
      }).then((b) => {
        if (!cancelled) setBoard(b)
      })
    }
    refresh()
    const id = window.setInterval(refresh, 2_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  // The AI mentions a followed player's new position once it appears.
  useEffect(() => {
    for (const f of following) {
      const held = heldBy(seed, f, now)
      const key = held?.key ?? 'flat'
      const before = lastKeys.current.get(f.handle)
      lastKeys.current.set(f.handle, key)
      if (before != null && before !== key && held) {
        agentSay(t('board.followedOpened', { handle: f.handle, side: held.side.toUpperCase(), market: held.market, leverage: fmtLeverage(held.leverage, currentLang()) }))
      }
    }
  }, [now, following, seed])

  const copy = (handle: string, held: Held) => {
    const s = useGame.getState()
    const kb = s.keyboards.find((k) => k.id === s.equippedId)
    useTerminal.getState().fillForm({ marketId: held.market, side: held.side }, handle)
    agentSay(AGENT_SAYS.copied(handle, held.market, held.side, kb ? leverageOf(kb.tier, kb.plus) : null))
    play('thock', { gain: 0.6 })
    pushToast({ tone: 'info', title: t('board.toast.copied', { handle, side: held.side.toUpperCase(), market: held.market }), body: t('board.toast.copiedBody') })
  }

  // COPY on a server row: the server answers the market and the side (409 if hidden, blocked or flat); the copier's
  // own keyboard sets the leverage. Nothing opens until the player presses a key.
  const copyServer = async (row: Row) => {
    if (!row.id) return
    const r = await copyFromBoard(row.id)
    if (!r.ok) {
      pushToast({ tone: 'risk', title: serverRefusal(r, { market: row.live?.marketId ?? '' }) })
      play('tick', { gain: 0.4 })
      return
    }
    const c = r.data
    useTerminal.getState().fillForm({ marketId: c.marketId, side: c.side }, c.from.handle)
    agentSay(AGENT_SAYS.copied(c.from.handle, c.marketId, c.side, c.keyboard.leverage))
    play('thock', { gain: 0.6 })
    pushToast({ tone: 'info', title: t('board.toast.copied', { handle: c.from.handle, side: c.side.toUpperCase(), market: c.marketId }), body: t('board.toast.copiedBody') })
  }

  const serverDetail = (row: Row) => {
    const live = row.live!
    const p = live.position
    return (
      <div className="mx-1.5 mb-1 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[10px] tabular-nums">
        {live.keyboard && <p className="text-amber-dim">{t('board.equipped', { keyboard: live.keyboard.name, leverage: fmtLeverage(live.keyboard.leverage, currentLang()) })}</p>}
        {live.state === 'hidden' ? (
          <p className="text-amber-dim">{t('board.hiddenLine')}</p>
        ) : p ? (
          <p className={p.side === 'long' ? 'text-data' : 'text-ember'}>
            {t('board.heldServer', {
              side: p.side.toUpperCase(),
              market: p.marketId,
              price: fmtPrice(p.entryPrice, currentLang()),
              leverage: fmtLeverage(p.leverage, currentLang()),
              keyboard: p.keyboard.name,
              ago: fmtAgoT(p.ageMs),
              pnl: p.pnlPct == null ? t('board.pnlOffline') : fmtPct(p.pnlPct, currentLang()),
            })}
          </p>
        ) : (
          <p className="text-amber-dim">{t('terminal:tahta.pozisyonYok')}</p>
        )}
        {!row.you && live.state === 'live' && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {live.copyable && p ? (
              <button type="button" onPointerDown={() => void copyServer(row)} className="rounded-sm border border-data-dim px-2 py-0.5 font-bold tracking-[0.12em] text-data">
                {t('board.copyHeld', { side: p.side.toUpperCase(), market: p.marketId })}
              </button>
            ) : (
              <span className="text-amber-faint">{t('board.copyBlocked')}</span>
            )}
          </div>
        )}
      </div>
    )
  }

  const follow = (player: Player) => {
    const s = useGame.getState()
    const was = s.social.following.some((f) => f.handle === player.handle)
    if (!was && s.social.following.length >= SOCIAL.maxFollowing) {
      pushToast({ tone: 'info', title: t('board.toast.followLimit', { max: SOCIAL.maxFollowing }), body: t('board.toast.followLimitBody') })
      return
    }
    s.toggleFollow({ handle: player.handle, tier: player.tier, plus: player.plus })
    play(was ? 'tick' : 'chime', { gain: 0.3 })
  }

  const detail = (player: Player, held: Held | null) => {
    const followed = following.some((f) => f.handle === player.handle)
    return (
      <div className="mx-1.5 mb-1 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[10px] tabular-nums">
        <p className="text-amber-dim">
          {tierName(player.tier)} +{player.plus} · {fmtLeverage(leverageOf(player.tier, player.plus), currentLang())}
        </p>
        <p className={held ? (held.side === 'long' ? 'text-data' : 'text-ember') : 'text-amber-dim'}>
          {held ? t('board.held', { side: held.side.toUpperCase(), market: held.market, price: fmtPrice(held.entry, currentLang()), ago: fmtAgoT(now - held.openedAt), pnl: fmtPct(held.pnlPct, currentLang()) }) : t('terminal:tahta.pozisyonYok')}
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <button
            type="button"
            onPointerDown={() => follow(player)}
            className={`rounded-sm border px-2 py-0.5 font-bold tracking-[0.12em] ${followed ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:text-amber'}`}
          >
            {followed ? t('board.following') : t('terminal:tahta.takip')}
          </button>
          <button
            type="button"
            disabled={!held}
            onPointerDown={() => {
              if (held) copy(player.handle, held)
            }}
            className="rounded-sm border border-data-dim px-2 py-0.5 font-bold tracking-[0.12em] text-data disabled:opacity-40"
          >
            {held ? t('board.copyHeld', { side: held.side.toUpperCase(), market: held.market }) : t('terminal:tahta.kopyala')}
          </button>
        </div>
      </div>
    )
  }

  const max = board ? Math.max(0.01, ...board.rows.map((r) => Math.abs(r.pnlPct))) : 1
  const offBoard = following.filter((f) => !board?.rows.some((r) => r.handle === f.handle))

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-1 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:tahta.baslik')}</span>
        <Info id="terminal.leaderboard" />
      </h2>
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        {players != null && (
          <span className="flex items-center gap-2 text-data">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
            {t(players === 1 ? 'terminal:tahta.oyuncuTek' : 'terminal:tahta.oyuncuCok', { p1: fmtInt(players, currentLang()) })}
          </span>
        )}
        <span className="flex items-center gap-1.5 text-[10px] text-amber-faint">
          {t('terminal:tahta.ipucu')} <Info id="social.board" />
        </span>
      </div>
      {!board ? (
        <p className="text-xs text-amber-dim">{t('terminal:tahta.bekliyor')}</p>
      ) : board.total == null ? (
        failure === 'signed-out' ? <AccountGate line={t('account:server.signedOut')} framed={false} className="text-xs" /> : <p className="text-xs text-amber-dim">{t(boardFailureKey(failure) ?? 'board.empty')}</p>
      ) : (
        <ol className="space-y-px">
          {board.rows.map((row) => {
            const player = asPlayer(row)
            const held = player ? heldBy(seed, player, now) : null
            const followed = following.some((f) => f.handle === row.handle)
            const expanded = openHandle === row.handle
            const mark = liveMark(row.live, t)
            const opens = player != null || mark != null
            return (
              <motion.li key={row.id ?? row.handle} layout transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  disabled={!opens}
                  onPointerDown={() => setOpenHandle(expanded ? null : row.handle)}
                  className="relative flex w-full items-center gap-2 overflow-hidden rounded-sm px-1.5 py-1 text-left text-[11px] tabular-nums hover:bg-amber/5"
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-full origin-left transition-transform duration-700 ${row.pnlPct >= 0 ? 'bg-data/10' : 'bg-ember/10'}`}
                    style={{ transform: `scaleX(${Math.abs(row.pnlPct) / max})` }}
                  />
                  <span className="relative w-5 text-amber-dim">{row.rank}</span>
                  <span className="relative min-w-0 flex-1 truncate">
                    {row.handle}
                    {followed && <span className="text-amber"> ★</span>}
                  </span>
                  {/* A server row says what the server says (live · flat · hidden); an older server says nothing. */}
                  {mark && <span className={`relative shrink-0 text-[10px] ${mark.tone}`}>{mark.text}</span>}
                  {player && <span className={`relative shrink-0 text-[10px] ${held ? (held.side === 'long' ? 'text-data' : 'text-ember') : 'text-amber-faint'}`}>
                    {held ? `${held.side === 'long' ? '↑' : '↓'} ${held.market}` : t('terminal:tahta.flat')}
                  </span>}
                  <span className={`relative w-14 shrink-0 text-right ${printedTone(fmtPct(row.pnlPct, currentLang()))}`}>{fmtPct(row.pnlPct, currentLang())}</span>
                </button>
                {expanded && player && detail(player, held)}
                {expanded && !player && row.live?.state && serverDetail(row)}
              </motion.li>
            )
          })}
        </ol>
      )}
      {offBoard.length > 0 && (
        <div className="mt-2 border-t border-line pt-2">
          <p className="mb-1 text-[10px] tracking-[0.22em] text-amber-dim">{t('board.following')}</p>
          <ul className="space-y-px">
            {offBoard.map((f) => {
              const held = heldBy(seed, f, now)
              const expanded = openHandle === f.handle
              return (
                <li key={f.handle}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onPointerDown={() => setOpenHandle(expanded ? null : f.handle)}
                    className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-[11px] tabular-nums hover:bg-amber/5"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {f.handle} <span className="text-amber">★</span>
                    </span>
                    <span className={`shrink-0 text-[10px] ${held ? (held.side === 'long' ? 'text-data' : 'text-ember') : 'text-amber-faint'}`}>
                      {held ? `${held.side === 'long' ? '↑' : '↓'} ${held.market} ${fmtPct(held.pnlPct, currentLang())}` : t('terminal:tahta.flat')}
                    </span>
                  </button>
                  {expanded && detail(f, held)}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {/* KARAR 21: with no real board there is no place to wait for; the empty line above says why. */}
      {!(board && board.total == null) && <div className="mt-2 border-t border-line pt-2 text-[11px]">
        {board?.you ? (
          <div className="flex items-center gap-2 tabular-nums">
            <span className="w-14 font-bold text-amber">#{fmtInt(board.you.rank, currentLang())}</span>
            <span className="min-w-0 flex-1 truncate font-bold">{board.you.handle}</span>
            <span className={printedTone(fmtPct(board.you.pnlPct, currentLang()))}>{fmtPct(board.you.pnlPct, currentLang())}</span>
          </div>
        ) : (
          wallet ? <p className="text-amber-dim">{t('board.placing')}</p> : <AccountGate line={t('board.connect')} framed={false} className="text-xs" />
        )}
      </div>}
    </section>
  )
}
