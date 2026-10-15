import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID, SK_FEE_BPS } from '@ch/sk-core/config/markets'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import { clock } from '../../core/clock'
import { unlockAudio } from '../../fx/audio'
import { crowdPools, makeRound, withStake } from '@ch/sk-core/rules/arcade'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { callSim } from '../../sim/bridge'
import { leverageOf } from '@ch/sk-core/rules/keyboard'
import { closePosition, markPosition, openPosition, type Position, type Side } from '@ch/sk-core/rules/perps'
import type { StrikeOpen, StrikeResult } from '../../api/strike'
import { getQuote } from '../../store/prices'
import { TRIAL_PARAGON_ID, useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { stopStrikeFlow } from './strikeFlow'

const MARKET = MARKET_BY_ID.BTC
const LEVERAGE = leverageOf(DEMO.firstStrike.trial.tier, DEMO.firstStrike.trial.plus)
const STAKE = DEMO.arcade.defaultStake

// The presenter's First Strike (`?presenter=1`, DEV only) is never the product path: the product asks the game server
// (strikeFlow.ts). To show the beats without a server it builds the server's own shapes (api/strike.ts) from sk-core
// with the server's rule: real costs at KARAR 3's 0.1% per fill (sk-core SK_FEE_BPS = Server sk-cekirdek/sk.config.ts
// SK_UCRET_BPS), no fee forgiven, no gold (nothing is credited), no field (KARAR 21).
export const PRESENTER_FEE_BPS = SK_FEE_BPS
const STRIKE_MARKET = { ...MARKET, openFeeBps: PRESENTER_FEE_BPS, closeFeeBps: PRESENTER_FEE_BPS }
const DURATION = DEMO.firstStrike.durationMs

function presenterOpen(side: Side, price: number, now: number): { position: Position; open: StrikeOpen } {
  const position = openPosition({ id: `presenter-${now}`, market: STRIKE_MARKET, side, margin: DEMO.firstStrike.margin, leverage: LEVERAGE, markPrice: price, now, keyboardId: TRIAL_PARAGON_ID, waived: false })
  const open: StrikeOpen = {
    strikeId: position.id,
    side,
    marketId: MARKET.id,
    openedAt: new Date(now).toISOString(),
    endsAt: new Date(now + DURATION).toISOString(),
    entryPrice: position.entryPrice,
    markAtOpen: position.markAtOpen,
    margin: position.margin,
    leverage: position.leverage,
    size: position.size,
    openFee: position.openFee,
    feeBps: PRESENTER_FEE_BPS,
    waived: false,
  }
  return { position, open }
}

// Server strike.rules strikeKapat: gross = net + costs; the move from the opening mark; break-even = costs / size.
function presenterResult(position: Position, open: StrikeOpen, price: number, now: number): StrikeResult {
  const trade = closePosition(position, price, now, 'strike-timer')
  return {
    strikeId: open.strikeId,
    status: 'SETTLED',
    side: open.side,
    openedAt: open.openedAt,
    closedAt: new Date(now).toISOString(),
    reason: 'strike-timer',
    entryPrice: position.entryPrice,
    exitPrice: trade.exitPrice,
    pnlNet: trade.pnlNet,
    pnlPct: trade.pnlPct,
    won: trade.pnlNet >= 0.005,
    gold: 0,
    gross: trade.pnlNet + trade.costs.total,
    costs: trade.costs,
    movePct: ((price - position.markAtOpen) / position.markAtOpen) * 100,
    breakEvenMovePct: (trade.costs.total / position.size) * 100,
    field: null,
  }
}

function ensureAccount(now: number) {
  const game = useGame.getState()
  game.grantTrial(now)
  if (!game.wallet) game.connectWallet('passkey', now)
}

// Presenter: put the first minute at any beat, preparing whatever that beat needs.
export function jumpToBeat(beat: BeatId): boolean {
  unlockAudio()
  // A strike followed on the server stops being followed; it closes itself there.
  stopStrikeFlow()
  const o = useOnboarding.getState()
  const game = useGame.getState()
  const now = clock.now()
  const price = getQuote(MARKET.symbol)?.price
  const base = { origin: 'Space', strike: null, strikeNote: null, closing: false, replay: true }

  switch (beat) {
    case 'intro':
      o.reset()
      o.patch({ replay: true })
      return true
    case 'prompt':
    case 'waking':
    case 'awake':
    case 'strike-offer':
    case 'connect':
      o.patch({ ...base, beat, outcome: null })
      return true
    case 'strike-live': {
      if (price == null) return false
      game.grantTrial(now)
      const { position, open } = presenterOpen('long', price, now)
      const m = markPosition(position, price, now)
      const live = { strikeId: open.strikeId, status: 'OPEN' as const, side: open.side, endsAt: open.endsAt, remainingMs: DURATION, live: true, price, pnlNet: m.pnlNet, pnlPct: m.pnlPct }
      o.patch({ ...base, beat, outcome: null, strike: { open, live, endsAtMs: now + DURATION } })
      return true
    }
    case 'strike-result':
    case 'leaderboard': {
      if (price == null) return false
      game.grantTrial(now)
      const { position, open } = presenterOpen('long', price * 0.9994, now - DURATION)
      const result = presenterResult(position, open, price, now)
      // SIM_CROWD developer branch only: the generator answers the server's field shape, so the card waits for it
      // ("Ranking you…"); a build gets null and waits for nothing.
      o.patch({ ...base, beat, strikes: o.strikes + 1, strike: { open, live: null, endsAtMs: now }, outcome: result, fieldPending: SIM_CROWD ? result.strikeId : null })
      void callSim('strikeField', {
        seed: game.worldSeed,
        minuteKey: Math.floor(now / 60_000),
        marketMovePct: result.movePct ?? 0,
        playerPnlPct: result.pnlPct ?? 0,
        playersLive: DEMO.field.playersLive,
      }).then((field) => {
        const s = useOnboarding.getState()
        const current = s.outcome
        if (current?.strikeId !== result.strikeId) return
        s.patch({ ...(field ? { outcome: { ...current, field } } : {}), ...(s.fieldPending === result.strikeId ? { fieldPending: null } : {}) })
      })
      return true
    }
    case 'identity':
      ensureAccount(now)
      o.patch({ ...base, beat })
      return true
    case 'arcade-call':
      o.patch({ ...base, beat, arcadeRound: null })
      return true
    case 'arcade-locked': {
      ensureAccount(now)
      const round = makeRound('BTC', now + 400, DEMO.arcade.roundMs)
      useGame.getState().enterArcade({ roundId: round.id, market: 'BTC', side: 'up', stake: STAKE, lockAt: round.lockAt, closeAt: round.closeAt, lockPrice: null, closePrice: null, finalPools: null, settlement: null })
      o.patch({ ...base, beat: 'arcade-call', arcadeRound: round })
      return true
    }
    case 'arcade-result': {
      if (price == null) return false
      ensureAccount(now)
      const round = makeRound('BTC', now - DEMO.arcade.roundMs + 600, DEMO.arcade.roundMs)
      useGame.getState().enterArcade({
        roundId: round.id,
        market: 'BTC',
        side: 'up',
        stake: STAKE,
        lockAt: round.lockAt,
        closeAt: round.closeAt,
        lockPrice: price * 0.9996,
        closePrice: null,
        finalPools: withStake(crowdPools(game.worldSeed, round, round.lockAt), 'up', STAKE),
        settlement: null,
      })
      useGame.getState().markStreak(now)
      o.patch({ ...base, beat: 'arcade-locked', arcadeRound: round })
      return true
    }
  }
}
