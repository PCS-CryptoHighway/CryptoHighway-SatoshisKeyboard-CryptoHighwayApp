import { useEffect, useMemo } from 'react'
import { MARKET_BY_ID } from '../config/markets'
import { clock } from '../core/clock'
import { fmtSignedUsd } from '../core/format'
import { pushToast } from '../components/fx/toastStore'
import { play } from '../fx/audio'
import { crowdPools, makeRound, settle, withStake } from '../sim/arcade'
import { tierName } from '../sim/keyboard'
import { checkTriggers, closePosition, nextTrailAnchor, type CloseReason, type Position } from '../sim/perps'
import { getQuote, usePrices, useWatchSymbols } from './prices'
import { useGame } from './store'

const REASON_TITLE: Record<CloseReason, string> = {
  liquidation: 'Liquidated',
  'stop-loss': 'Stop-loss hit',
  'take-profit': 'Take-profit hit',
  'trailing-stop': 'Trailing stop hit',
  manual: 'Position closed',
  'strike-timer': 'First Strike closed',
  'trial-ended': 'Trial ended, position closed',
}

export function closeWithFeedback(pos: Position, price: number, now: number, reason: CloseReason) {
  const trade = closePosition(pos, price, now, reason)
  const signed = useGame.getState().settlePosition(trade)
  if (!signed) return null
  if (reason === 'liquidation') play('clang', { gain: 0.5, rate: 0.8 })
  else play(trade.pnlNet >= 0 ? 'chime' : 'hiss', { gain: 0.45 })
  pushToast({
    tone: reason === 'liquidation' || trade.pnlNet < 0 ? 'risk' : 'good',
    title: `${REASON_TITLE[reason]} · ${pos.marketId} ${pos.side.toUpperCase()}`,
    body: reason === 'liquidation' ? 'Margin lost, battery burned. The loss counts on the leaderboard.' : `${fmtSignedUsd(trade.pnlNet)} after costs`,
  })
  return signed
}

// Runs the rules that must keep working on every screen: triggers, liquidations, Arcade locks and results, trial expiry.
export function useGameEngine() {
  const positions = useGame((s) => s.positions)
  const arcade = useGame((s) => s.arcade)

  const symbols = useMemo(() => {
    const set = new Set<string>()
    for (const p of positions) set.add(MARKET_BY_ID[p.marketId].symbol)
    for (const e of arcade) if (!e.settlement) set.add(MARKET_BY_ID[e.market].symbol)
    return [...set].sort()
  }, [positions, arcade])
  useWatchSymbols(symbols)

  useEffect(
    () =>
      usePrices.subscribe((state) => {
        const now = clock.now()
        for (const pos of useGame.getState().positions) {
          const q = state.quotes[MARKET_BY_ID[pos.marketId].symbol]
          if (!q) continue
          let current = pos
          if (pos.trailPct != null) {
            const anchor = nextTrailAnchor(pos, q.price)
            if (anchor !== pos.trailAnchor) {
              useGame.getState().patchPosition(pos.id, { trailAnchor: anchor })
              current = { ...pos, trailAnchor: anchor }
            }
          }
          const reason = checkTriggers(current, q.price, now)
          if (reason) closeWithFeedback(current, q.price, now, reason)
        }
      }),
    [],
  )

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = clock.now()
      const game = useGame.getState()

      for (const entry of game.arcade) {
        if (entry.settlement) continue
        const q = getQuote(MARKET_BY_ID[entry.market].symbol)
        if (!q) continue
        if (entry.lockPrice == null && now >= entry.lockAt) {
          const round = makeRound(entry.market, entry.lockAt, entry.closeAt - entry.lockAt)
          const finalPools = withStake(crowdPools(game.worldSeed, round, entry.lockAt), entry.side, entry.stake)
          game.patchArcade(entry.roundId, { lockPrice: q.price, finalPools })
        } else if (entry.lockPrice != null && entry.finalPools && now >= entry.closeAt) {
          game.settleArcade(entry.roundId, q.price, settle(entry.finalPools, entry.side, entry.stake, entry.lockPrice, q.price))
        }
      }

      for (const kb of game.keyboards) {
        if (kb.trialEndsAt == null || now < kb.trialEndsAt) continue
        const open = game.positions.find((p) => p.keyboardId === kb.id)
        const q = open ? getQuote(MARKET_BY_ID[open.marketId].symbol) : undefined
        if (open && q) closeWithFeedback(open, q.price, now, 'trial-ended')
        if (open && !q) continue
        useGame.getState().removeKeyboard(kb.id)
        play('whoosh', { gain: 0.5 })
        pushToast({ tone: 'info', title: `Trial ${tierName(kb.tier)} returned to the forge`, body: 'Want it back? Forge it.' })
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [])
}
