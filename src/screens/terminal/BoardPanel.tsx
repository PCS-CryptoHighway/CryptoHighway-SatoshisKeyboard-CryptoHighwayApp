import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Info } from '../../components/info/Info'
import { DEMO } from '../../config/demo-params'
import { MARKET_BY_ID } from '../../config/markets'
import { clock } from '../../core/clock'
import { fmtInt, fmtPct } from '../../core/format'
import { callSim } from '../../sim/bridge'
import { tierName } from '../../sim/keyboard'
import { markPosition } from '../../sim/perps'
import type { SimResults } from '../../sim/protocol'
import { getQuote } from '../../store/prices'
import { useGame, utcDayKey } from '../../store/store'

type Board = SimResults['playBoard']

// Account-based percent for the day: closed trades plus open positions, against the starter balance.
function yourDayPnlPct(now: number): number {
  const s = useGame.getState()
  const dayStart = Date.parse(`${utcDayKey(now)}T00:00:00Z`)
  const realized = s.history.filter((t) => t.closedAt >= dayStart).reduce((n, t) => n + t.pnlNet, 0)
  const unrealized = s.positions.reduce((n, p) => {
    const q = getQuote(MARKET_BY_ID[p.marketId].symbol)
    return q ? n + markPosition(p, q.price, now).pnlNet : n
  }, 0)
  return ((realized + unrealized) / DEMO.starterPack.usd) * 100
}

export function BoardPanel() {
  const wallet = useGame((s) => s.wallet)
  const [board, setBoard] = useState<Board | null>(null)

  useEffect(() => {
    let cancelled = false
    const refresh = () => {
      const s = useGame.getState()
      const now = clock.now()
      const dayKey = utcDayKey(now)
      const kb = s.keyboards.find((k) => k.id === s.equippedId)
      void callSim('playBoard', {
        seed: s.worldSeed,
        dayKey,
        dayStart: Date.parse(`${dayKey}T00:00:00Z`),
        now,
        playersLive: DEMO.field.playersLive,
        you: s.wallet ? { handle: s.wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, pnlPct: yourDayPnlPct(now) } : null,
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

  const max = board ? Math.max(0.01, ...board.rows.map((r) => Math.abs(r.pnlPct))) : 1

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-1 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>PLAY · CRYPTOMARKET · TODAY</span>
        <Info id="terminal.leaderboard" />
      </h2>
      <div className="mb-2 flex items-center gap-2 text-[11px] text-data">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
        {fmtInt(board?.total ?? DEMO.field.playersLive)} players
      </div>
      {!board ? (
        <p className="text-xs text-amber-dim">Loading the board…</p>
      ) : (
        <ol className="space-y-1">
          {board.rows.map((row) => (
            <motion.li key={row.handle} layout transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="relative overflow-hidden rounded-sm px-1.5 py-1 text-[11px] tabular-nums">
              <span
                className={`absolute inset-y-0 left-0 w-full origin-left transition-transform duration-700 ${row.pnlPct >= 0 ? 'bg-data/10' : 'bg-ember/10'}`}
                style={{ transform: `scaleX(${Math.abs(row.pnlPct) / max})` }}
              />
              <span className="relative flex items-center gap-2">
                <span className="w-5 text-amber-dim">{row.rank}</span>
                <span className="min-w-0 flex-1 truncate">{row.handle}</span>
                <span className="hidden text-[9px] text-amber-faint xl:inline">
                  {tierName(row.tier)} +{row.plus}
                </span>
                <span className={row.pnlPct >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(row.pnlPct)}</span>
              </span>
            </motion.li>
          ))}
        </ol>
      )}
      <div className="mt-2 border-t border-line pt-2 text-[11px]">
        {board?.you ? (
          <div className="flex items-center gap-2 tabular-nums">
            <span className="w-14 font-bold text-amber">#{fmtInt(board.you.rank)}</span>
            <span className="min-w-0 flex-1 truncate font-bold">{board.you.handle}</span>
            <span className={board.you.pnlPct >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(board.you.pnlPct)}</span>
          </div>
        ) : (
          <p className="text-amber-dim">{wallet ? 'Placing you…' : 'Connect a wallet to appear on the board.'}</p>
        )}
      </div>
    </section>
  )
}
