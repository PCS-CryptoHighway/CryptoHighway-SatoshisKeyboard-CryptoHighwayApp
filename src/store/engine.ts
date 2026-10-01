import { useEffect, useMemo } from 'react'
import { callSim } from '../sim/bridge'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { runCutoff } from './cutoff'
import { ARCADE_MARKET_BY_ID, poolScale } from '@ch/sk-core/config/arcade-markets'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { fmtOrdinal, fmtSignedUsd } from '@ch/sk-core/core/format'
import { pushToast } from '../components/fx/toastStore'
import { play } from '../fx/audio'
import { crowdPools, jackpotPools, makeRound, settleRound, withStake } from '@ch/sk-core/rules/arcade'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { inviteStage } from '@ch/sk-core/rules/growth'
import { trialPhase } from '@ch/sk-core/rules/trial'
import { checkTriggers, closePosition, markPosition, nextTrailAnchor, type CloseReason, type Position } from '@ch/sk-core/rules/perps'
import { getQuote, usePrices, useWatchSymbols } from './prices'
import { fmtInt, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { marketCap } from '@ch/sk-core/rules/bonding-curve'
import { recentChange, rugDrop } from '@ch/sk-core/rules/launchpad'
import { MANIP_BY_ID, allImpacts, crossedLiquidation, priceNow } from '@ch/sk-core/rules/manip-market'
import { findTokenDef, tokenStateAt } from './tokens'
import { useGame, type ManipCloseReason } from './store'
import { AGENT_SAYS } from '@ch/sk-core/rules/agent'
import { agentSay } from './agentRuntime'
import { chatReact } from './chatRuntime'
import { appPath } from '../core/appPath'

const warnedLiquidation = new Set<string>()
const lastRanks = new Map<string, number>()
let lastWhaleCheck = 0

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
  // Play chat notices your trades. Craft stays private, and the First Strike has its own moment.
  if ((pos.mode ?? 'fun') === 'fun' && !pos.waived && reason !== 'strike-timer' && reason !== 'trial-ended') {
    chatReact({ kind: 'your-close', market: pos.marketId, pnl: trade.pnlNet, liquidated: reason === 'liquidation' }, `close-${pos.id}`)
  }
  return signed
}

const MANIP_TITLE: Record<ManipCloseReason, string> = { manual: 'Position closed', liquidation: 'Liquidated', 'trial-ended': 'Trial ended, position closed', 'no-market': 'No market, position returned' }

export function closeManipWithFeedback(positionId: string, now: number, reason: ManipCloseReason) {
  const closed = useGame.getState().closeManip(positionId, now, reason)
  if (!closed) return null
  if (reason === 'liquidation') play('clang', { gain: 0.5, rate: 0.8 })
  else play(closed.pnl >= 0 ? 'chime' : 'hiss', { gain: 0.45 })
  pushToast({
    tone: reason === 'liquidation' || closed.pnl < 0 ? 'risk' : 'good',
    title: `${MANIP_TITLE[closed.reason]} · ${MANIP_BY_ID[closed.instrumentId].short} ${closed.side.toUpperCase()}`,
    body:
      closed.reason === 'no-market'
        ? 'This copy has no market any more. Your margin and gold are back; nothing gained or lost.'
        : reason === 'liquidation'
          ? 'Margin lost. The forced close hit the simulated book.'
          : `${fmtSignedUsd(closed.pnl)} in the simulated market`,
  })
  return closed
}

// Runs the rules that must keep working on every screen: triggers, liquidations, Arcade locks and results, trial expiry.
export function useGameEngine() {
  const positions = useGame((s) => s.positions)
  const arcade = useGame((s) => s.arcade)
  const eventMarkets = useGame((s) => s.eventMarkets)
  const focusCoin = useGame((s) => s.lfa.focus?.coin)
  const duelMarket = useGame((s) => s.arena.duel?.market)
  const royaleMarket = useGame((s) => (s.arena.royale && !s.arena.royale.finished ? s.arena.royale.market : undefined))

  const symbols = useMemo(() => {
    const set = new Set<string>()
    for (const p of positions) set.add(MARKET_BY_ID[p.marketId].symbol)
    for (const e of arcade) if (!e.settlement) set.add(ARCADE_MARKET_BY_ID[e.market].symbol)
    for (const m of eventMarkets) if (!m.resolved && m.line) set.add(m.line.symbol)
    if (focusCoin) set.add(MARKET_BY_ID[focusCoin].symbol)
    if (duelMarket) set.add(MARKET_BY_ID[duelMarket].symbol)
    if (royaleMarket) set.add(MARKET_BY_ID[royaleMarket].symbol)
    return [...set].sort()
  }, [positions, arcade, eventMarkets, focusCoin, duelMarket, royaleMarket])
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
          if (reason) {
            closeWithFeedback(current, q.price, now, reason)
            continue
          }
          // Notification when the price has covered three quarters of the way to liquidation.
          if (!current.waived && !warnedLiquidation.has(current.id)) {
            const m = markPosition(current, q.price, now)
            const room = Math.abs(current.entryPrice - m.liqPrice)
            if (room > 0 && Math.abs(q.price - m.liqPrice) / room < 0.25) {
              warnedLiquidation.add(current.id)
              play('heartbeat', { gain: 0.7 })
              const title = `Liquidation is close · ${current.marketId} ${current.side.toUpperCase()}`
              const body = `Price $${fmtPrice(q.price)}, liquidation at $${fmtPrice(m.liqPrice)}.`
              useGame.getState().pushNotice({ kind: 'liquidation', title, body, at: now })
              pushToast({ tone: 'risk', title, body })
              agentSay(AGENT_SAYS.liquidationClose(current.marketId, current.side, q.price, m.liqPrice), { kind: 'alert' })
            }
          }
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
        const q = getQuote(ARCADE_MARKET_BY_ID[entry.market].symbol)
        if (!q) continue
        const roundMs = entry.closeAt - entry.lockAt
        if (entry.lockPrice == null && now >= entry.lockAt) {
          const round = makeRound(entry.market, entry.lockAt, roundMs)
          const crowd = crowdPools(game.worldSeed, round, entry.lockAt, poolScale(entry.market, roundMs))
          // Presenter: the next entry to lock lands on the smaller side and wins it.
          const forced = useGame.getState().forceArcadeJackpot
          if (forced) useGame.getState().setForceArcadeJackpot(false)
          game.patchArcade(entry.roundId, { lockPrice: q.price, finalPools: withStake(forced ? jackpotPools(crowd, entry.side) : crowd, entry.side, entry.stake), forced: forced || undefined })
        } else if (entry.lockPrice != null && entry.finalPools && now >= entry.closeAt) {
          const close = entry.forced ? entry.lockPrice * (entry.side === 'up' ? 1.0004 : 0.9996) : q.price
          game.settleArcade(entry.roundId, close, settleRound(entry.finalPools, entry.side, entry.stake, entry.lockPrice, close))
        }
      }

      // Arena: a liquidation empties the duel or royale balance.
      const duel = game.arena.duel
      if (duel?.position) {
        const q = getQuote(MARKET_BY_ID[duel.market].symbol)
        if (q && checkTriggers(duel.position, q.price, now) === 'liquidation') {
          game.duelTrade({ action: 'close', price: q.price, now, reason: 'liquidation' })
          play('clang', { gain: 0.5, rate: 0.8 })
          pushToast({ tone: 'risk', title: 'Duel: liquidated', body: 'Your duel balance is gone. The duel runs to the end.' })
        }
      }
      const royale = game.arena.royale
      if (royale?.position) {
        const q = getQuote(MARKET_BY_ID[royale.market].symbol)
        if (q && checkTriggers(royale.position, q.price, now) === 'liquidation') {
          game.royaleTrade({ action: 'close', price: q.price, now, reason: 'liquidation' })
          play('clang', { gain: 0.5, rate: 0.8 })
          pushToast({ tone: 'risk', title: 'Royale: liquidated', body: 'Your royale balance is gone; the next elimination will likely be you.' })
        }
      }

      // LFA focus session: a liquidation empties the session balance.
      const focus = game.lfa.focus
      if (focus?.position) {
        const q = getQuote(MARKET_BY_ID[focus.coin].symbol)
        if (q && checkTriggers(focus.position, q.price, now) === 'liquidation') {
          game.focusTrade({ action: 'close', price: q.price, now, reason: 'liquidation' })
          play('clang', { gain: 0.5, rate: 0.8 })
          pushToast({ tone: 'risk', title: 'Focus session liquidated', body: 'The session balance is gone; the session ends.' })
        }
      }

      // Manipulation mode: liquidations against the simulated price; trial keyboards take their positions with them.
      for (const pos of game.manip.positions) {
        const price = priceNow(game.worldSeed, MANIP_BY_ID[pos.instrumentId], now, useGame.getState().manip.impacts)
        // KARAR 29: no market, no price: the position comes back whole (store closeManip).
        if (!Number.isFinite(price)) closeManipWithFeedback(pos.id, now, 'no-market')
        else if (crossedLiquidation(pos, price)) closeManipWithFeedback(pos.id, now, 'liquidation')
        else if (!game.keyboards.some((k) => k.id === pos.keyboardId)) closeManipWithFeedback(pos.id, now, 'trial-ended')
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [])

  // The first 30 minutes (Ancient at 10, Legendary at 20, embers at 30), vote locks, gift expiry and invite rewards.
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = clock.now()
      const s = useGame.getState()
      const phase = trialPhase(s.trialStartedAt, now)
      if (phase && s.trialEndedAt == null) {
        if (phase.ended) {
          let waiting = false
          for (const p of s.positions) {
            const kb = s.keyboards.find((k) => k.id === p.keyboardId)
            if (!kb || kb.trialEndsAt == null) continue
            const q = getQuote(MARKET_BY_ID[p.marketId].symbol)
            if (q) closeWithFeedback(p, q.price, now, 'trial-ended')
            else waiting = true
          }
          // A trial that ended while the page was closed goes back quietly.
          const stale = s.trialStartedAt != null && now - (s.trialStartedAt + DEMO.trial.durationMs) > 5 * 60_000
          if (!waiting) useGame.getState().endTrial(now, !stale)
        } else {
          for (const u of phase.unlocked) useGame.getState().grantTrialUnlock(u.tier, u.plus, now, u.atMs > 0)
        }
      }
      // A replay from the guide: five minutes with one trial keyboard, ending the same way.
      if (s.trialEndedAt != null && s.keyboards.some((k) => k.trialEndsAt != null && k.trialEndsAt <= now)) {
        let waiting = false
        for (const p of s.positions) {
          const kb = s.keyboards.find((k) => k.id === p.keyboardId)
          if (!kb || kb.trialEndsAt == null || kb.trialEndsAt > now) continue
          const q = getQuote(MARKET_BY_ID[p.marketId].symbol)
          if (q) closeWithFeedback(p, q.price, now, 'trial-ended')
          else waiting = true
        }
        if (!waiting) useGame.getState().endTrialReplay(now)
      }
      // Event markets close with their result: the Binance price for crypto lines, the simulated result for demo events.
      for (const m of s.eventMarkets) {
        if (m.resolved || now < m.closesAt) continue
        if (m.line) {
          const q = getQuote(m.line.symbol)
          if (q) s.resolveEventMarket(m.id, q.price > m.line.price, q.price, now)
        } else if (m.simulatedYes != null) {
          s.resolveEventMarket(m.id, m.simulatedYes, null, now)
        }
      }
      // The player's own tokens: a graduation or a rug gets its moment on any screen.
      const m = s.manip
      const handle = s.wallet?.handle ?? 'you'
      for (const id of new Set([...m.launches.map((d) => d.id), ...m.bags.map((b) => b.tokenId)])) {
        const def = findTokenDef(s.worldSeed, id, m.launches)
        if (!def || def.launchedAt > now) continue
        const st = tokenStateAt(s.worldSeed, def, now, m.tokenTrades, handle, m.forced)
        for (const kind of ['graduated', 'rugged'] as const) {
          const at = kind === 'graduated' ? st.graduatedAt : st.ruggedAt
          const key = `${kind}:${id}`
          if (at == null || m.seen.includes(key)) continue
          s.markManipSeen(key)
          if (now - at > 120_000) continue
          // Only the player can rug their own launch.
          const rugger = kind === 'rugged' && def.you
          const proceeds = rugger ? (m.realized.find((r) => r.ref === id && r.source === 'launch-bag')?.pnl ?? null) : null
          s.showManip({ kind, tokenId: id, ticker: def.ticker, name: def.name, role: rugger ? 'rugger' : def.you ? 'creator' : 'holder', marketCap: marketCap(st.curve), change: kind === 'rugged' ? rugDrop(st) : recentChange(st, now, 3 * 60_000), proceeds, at: now })
        }
      }
      // A whale in an instrument the player holds sounds the alarm on every screen but manipulation mode's own.
      if (m.positions.length > 0 && appPath() !== '/manipulation') {
        const since = Math.max(lastWhaleCheck, now - 5_000)
        for (const id of new Set(m.positions.map((p) => p.instrumentId))) {
          const inst = MANIP_BY_ID[id]
          for (const e of allImpacts(s.worldSeed, inst, since, now, m.impacts)) {
            if ((e.kind !== 'whale-buy' && e.kind !== 'whale-sell') || e.at <= since || e.at > now) continue
            play('clang', { gain: 0.35, rate: 0.6 })
            pushToast({ tone: 'risk', title: `Whale alarm · ${inst.short}`, body: `A whale ${e.kind === 'whale-buy' ? 'bought' : 'sold'} about ${fmtUsd(e.size)} at once. You have a position there.` })
          }
        }
      }
      lastWhaleCheck = now
      // Arena: duels end on time and royales knock someone out every tick, wherever the player is.
      const duelNow = s.arena.duel
      if (duelNow && now >= duelNow.endsAt) {
        const q = getQuote(MARKET_BY_ID[duelNow.market].symbol)
        if (q || !duelNow.position) {
          const record = s.finishDuel(q?.price ?? 0, now)
          if (record && !appPath().startsWith('/arena')) {
            pushToast({ tone: record.outcome === 1 ? 'good' : record.outcome === 0 ? 'risk' : 'info', title: `Duel ${record.outcome === 1 ? 'won' : record.outcome === 0 ? 'lost' : 'drawn'} · ELO ${record.eloAfter - record.eloBefore >= 0 ? '+' : ''}${record.eloAfter - record.eloBefore}`, body: `You ${record.youPct.toFixed(2)}% · ${record.opponent.handle} ${record.themPct.toFixed(2)}%` })
          }
        }
      }
      const royaleNow = s.arena.royale
      if (royaleNow && !royaleNow.finished && now >= royaleNow.startsAt) {
        const q = getQuote(MARKET_BY_ID[royaleNow.market].symbol)
        if (q) {
          const tick = s.royaleTick(q.price, now)
          if (tick.record && !appPath().startsWith('/arena')) {
            pushToast({ tone: tick.record.place <= 3 ? 'good' : 'info', title: tick.record.place === 1 ? 'You won the battle royale' : `Out of the royale · ${fmtOrdinal(tick.record.place)}`, body: `+${tick.record.gold} gold` })
          }
        }
      }
      // An LFA focus session ends on time, or when its balance is gone, wherever the player is.
      const focus = s.lfa.focus
      if (focus && (now >= focus.endsAt || (!focus.position && focus.balance < 1))) {
        const q = getQuote(MARKET_BY_ID[focus.coin].symbol)
        if (q || !focus.position) {
          const run = s.finishFocus(q?.price ?? 0, now)
          if (run && appPath() !== '/lfk') {
            pushToast({ tone: (run.pnl ?? 0) >= 0 ? 'good' : 'risk', title: `Focus session over · grade ${run.grade}`, body: `${fmtSignedUsd(run.pnl ?? 0)} · ${fmtInt(run.score)} points` })
          }
        }
      }
      s.settleVotes(now)
      s.expireGifts(now)
      for (const invite of s.invites) if (!invite.rewarded && inviteStage(invite.createdAt, now) === 'playing') s.rewardInvite(invite.id)
    }, 1_000)
    return () => window.clearInterval(id)
  }, [])

  // Daily cutoff at 00:00 UTC on the game clock.
  useEffect(() => {
    const id = window.setInterval(() => {
      const { competition } = useGame.getState()
      if (competition.windowStart > clock.now()) {
        // The presenter can send the clock back to real time; a window never starts in the future.
        useGame.setState({ competition: { ...competition, windowStart: clock.now() } })
      } else {
        const due = nextCutoffAt(competition.windowStart)
        if (clock.now() >= due) void runCutoff(due, true)
      }
    }, 1_000)
    return () => window.clearInterval(id)
  }, [])

  // Notification when the player drops out of a paid top 100.
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGame.getState()
      const windowStart = s.competition.windowStart
      const trades = s.history.filter((t) => t.mode === 'ranked' && !t.waived && t.closedAt >= windowStart)
      if (!s.wallet || trades.length === 0) return
      const kb = s.keyboards.find((k) => k.id === s.equippedId)
      void callSim('craftBoards', {
        seed: s.worldSeed,
        windowStart,
        now: clock.now(),
        top: 0,
        player: {
          handle: s.wallet.handle,
          tier: kb?.tier ?? 'standard',
          plus: kb?.plus ?? 0,
          startBalance: s.competition.startBalance,
          teamId: s.competition.teamId,
          trades: trades.map((t) => ({ pnlPct: t.pnlPct, pnlNet: t.pnlNet, notional: t.size, closedAt: t.closedAt })),
        },
      }).then((b) => {
        for (const [lane, label, rank] of [
          ['tradeAvg', 'trade PnL average', b.tradeAvg.you?.rank],
          ['account', 'account %', b.account.you?.rank],
        ] as const) {
          if (rank == null) continue
          const key = `${windowStart}:${lane}`
          const before = lastRanks.get(key)
          lastRanks.set(key, rank)
          if (before != null && before <= 100 && rank > 100) {
            const title = `Out of the top 100 · ${label}`
            useGame.getState().pushNotice({ kind: 'dropped', title, body: `You slipped from #${before} to #${rank}.`, at: clock.now() })
            pushToast({ tone: 'risk', title, body: `#${before} → #${rank}` })
            agentSay(AGENT_SAYS.rankDropped(label, before, rank), { kind: 'alert' })
          }
        }
      })
    }, 10_000)
    return () => window.clearInterval(id)
  }, [])
}
