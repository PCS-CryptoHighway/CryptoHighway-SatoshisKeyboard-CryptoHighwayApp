import type { InfoEntry } from './types'

export const ARCADE_INFO = {
  'arcade.round': {
    title: 'Arcade round',
    what: 'Will Bitcoin be higher or lower one minute after the lock?',
    how: [
      'Jupiter Prediction Arcade format. You enter the next round only, and there is no cancel after entry.',
      'Entry closes at the lock. The lock price is the price at that moment; the round closes one minute later.',
      '1-minute rounds run on BTC and SOL; 5- and 15-minute rounds run on every market.',
      'Entry: 1 gold (demo value). Stake: virtual dollars from your shared balance.',
      'Chance is part of the fun. The countdown, the swinging odds and the smaller side’s ~10x are the thrill.',
    ],
    connects: {
      product: 'Settled with the live price: Binance for BTC.',
      prototype: 'Binance price. The other players’ stakes are demo bots.',
    },
    tradeoffs: [
      'In a lopsided pool the smaller side can take ~10x in a minute.',
      'Sub-accounts can move virtual dollars to a main account in lopsided rounds.',
    ],
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.pool': {
    title: 'Shared pool',
    what: 'Every stake in the round sits in one pot.',
    how: [
      'The losers’ stakes go to the winners in proportion to what they put in.',
      'Payout multiple = whole pool ÷ your side’s pool, stake included.',
      'When the smaller side wins, it’s a jackpot.',
      'If the close equals the lock price, everyone gets their stake back.',
    ],
    connects: {
      product: 'Game server, virtual dollars. Each Play module has its own leaderboard paying H2O, gold and cosmetics.',
      prototype: 'Demo crowd stakes grow and swing until the lock, then freeze.',
    },
    decisionRef: 'Design doc · Arcade module',
  },
} satisfies Record<string, InfoEntry>
