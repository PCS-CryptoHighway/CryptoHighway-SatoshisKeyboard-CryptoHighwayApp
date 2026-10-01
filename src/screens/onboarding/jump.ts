import { DEMO } from '@ch/sk-core/config/demo-params'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import type { BeatId } from '@ch/sk-core/config/onboarding-beats'
import { clock } from '../../core/clock'
import { unlockAudio } from '../../fx/audio'
import { crowdPools, makeRound, withStake } from '@ch/sk-core/rules/arcade'
import { callSim } from '../../sim/bridge'
import { leverageOf } from '@ch/sk-core/rules/keyboard'
import { closePosition, openPosition } from '@ch/sk-core/rules/perps'
import { getQuote } from '../../store/prices'
import { TRIAL_PARAGON_ID, useGame } from '../../store/store'
import { useOnboarding } from './onboarding'

const MARKET = MARKET_BY_ID.BTC
const LEVERAGE = leverageOf(DEMO.firstStrike.trial.tier, DEMO.firstStrike.trial.plus)
const STAKE = DEMO.arcade.defaultStake

function ensureAccount(now: number) {
  const game = useGame.getState()
  game.grantTrial(now)
  if (!game.wallet) game.connectWallet('passkey', now)
}

// Presenter: put the first minute at any beat, preparing whatever that beat needs.
export function jumpToBeat(beat: BeatId): boolean {
  unlockAudio()
  const o = useOnboarding.getState()
  const game = useGame.getState()
  const now = clock.now()
  const price = getQuote(MARKET.symbol)?.price
  const base = { origin: 'Space', strike: null, replay: true }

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
      const position = openPosition({ id: `strike-${now}`, market: MARKET, side: 'long', margin: DEMO.firstStrike.margin, leverage: LEVERAGE, markPrice: price, now, keyboardId: TRIAL_PARAGON_ID, waived: true })
      o.patch({ ...base, beat, outcome: null, strike: { position, startedAt: now, endsAt: now + DEMO.firstStrike.durationMs, startPrice: price } })
      return true
    }
    case 'strike-result':
    case 'leaderboard': {
      if (price == null) return false
      game.grantTrial(now)
      const start = price * 0.9994
      const position = openPosition({ id: `strike-${now}`, market: MARKET, side: 'long', margin: DEMO.firstStrike.margin, leverage: LEVERAGE, markPrice: start, now: now - DEMO.firstStrike.durationMs, keyboardId: TRIAL_PARAGON_ID, waived: true })
      const trade = closePosition(position, price, now, 'strike-timer')
      const won = trade.pnlNet >= 0.005
      const gold = game.finishFirstStrike(trade.pnlNet, won)
      const movePct = ((price - start) / start) * 100
      o.patch({ ...base, beat, strikes: o.strikes + 1, outcome: { trade, gold, won, movePct, field: null } })
      void callSim('strikeField', {
        seed: game.worldSeed,
        minuteKey: Math.floor(now / 60_000),
        marketMovePct: movePct,
        playerPnlPct: trade.pnlPct,
        playersLive: DEMO.field.playersLive,
      }).then((field) => {
        const current = useOnboarding.getState().outcome
        if (current?.trade.id === trade.id) useOnboarding.getState().patch({ outcome: { ...current, field } })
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
