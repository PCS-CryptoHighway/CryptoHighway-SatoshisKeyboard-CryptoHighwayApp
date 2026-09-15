import type { InfoEntry } from './types'

export const STRIKE_INFO = {
  'strike.offer': {
    title: 'First Strike',
    what: 'A 15-second position before any sign-up.',
    how: [
      'Pick LONG (price goes up) or SHORT (price goes down).',
      'A trial Paragon +30 opens it at 5.0x with $1,000 of virtual money, so the position size is $5,000.',
      'It closes after 15 seconds, or earlier if you close it.',
      'Win: +50 gold. Loss: +25 gold. Nothing burns and no real money moves.',
      'Connect a wallet to keep the gold and the trial keyboard.',
    ],
    connects: {
      product: 'Live price, virtual money; the result lands on the live leaderboard.',
      prototype: 'Bitcoin price from Binance. The other players are demo bots. Gold amounts are demo values.',
    },
    decisionRef: 'Design doc · First release (first 60 seconds)',
  },
  'strike.trial': {
    title: 'Trial Paragon',
    what: 'A Paragon keyboard you borrow for your first 30 minutes.',
    how: [
      'Paragon: metal edge and a faint amber leak between the keys.',
      'Paragon +30 fixes leverage at 5.0x. Leverage comes from the keyboard, not a slider.',
      'Valid only in Play modules. Not an NFT; it can’t be traded or forged.',
      'An Ancient trial follows at minute 10 and a Legendary trial at minute 20.',
    ],
    connects: {
      product: 'Granted and expired by the game server.',
      prototype: 'Timer runs on the game clock in this browser.',
    },
    tradeoffs: ['A new player still enters Craft with a Standard keyboard, at most 2x.'],
    decisionRef: 'Design doc · First release (trial keyboards)',
  },
  'strike.pnl': {
    title: 'Live PnL',
    what: 'Your profit or loss, recalculated on every Bitcoin trade.',
    how: [
      'PnL = position size × price change since entry.',
      'Size here = $1,000 margin × 5.0x = $5,000, so a 0.1% move is $5.',
      'The keyboard warms amber in profit and vents steam in loss.',
      'Favorable trades in a row build a combo. Effects never change the rules.',
    ],
    connects: {
      product: 'Off-chain: prices change many times a second and every tick can’t be written on-chain.',
      prototype: 'Binance btcusdt@aggTrade stream, updated every frame.',
    },
    decisionRef: 'Design doc · Architecture; Presentation prototype',
  },
  'strike.costs': {
    title: 'Costs on us',
    what: 'First Strike costs are gifted, so the first 15 seconds are about the market.',
    how: [
      'A normal position pays an open fee, a price impact fee, slippage, an hourly borrow fee and a close fee.',
      'The card shows what this strike would have cost.',
      'Every later position pays its costs, shown before it opens.',
    ],
    connects: {
      product: 'Fee, price impact and borrow parameters come from Jupiter Perps’ on-chain custody accounts; slippage from Jupiter Swap’s real-time estimate.',
      prototype: 'Demo cost parameters shaped like Jupiter Perps. Gifting First Strike costs is a prototype choice.',
    },
    tradeoffs: ['A gifted strike looks slightly better than a real position would.'],
    decisionRef: 'Design doc · Architecture (positions and costs)',
  },
  'strike.result': {
    title: 'Where you finished',
    what: 'How your First Strike ended and how it compares.',
    how: [
      'Percentile: the share of players who struck this minute and did worse than you.',
      'Other players paid their costs; your First Strike didn’t.',
      'Rank moves from where 0% PnL sits to where your result sits.',
    ],
    connects: {
      product: 'Live leaderboard on the game server.',
      prototype: '3,000 demo players; their results come from the same Bitcoin move plus noise, computed in a Web Worker.',
    },
    decisionRef: 'Presentation prototype · demo player field',
  },
  'strike.leaderboard': {
    title: 'Live leaderboard',
    what: 'Everyone who struck this minute, ranked by percent PnL.',
    how: [
      'Every leaderboard is live: who is where and what PnL they made, as it happens.',
      'Rewards are paid by rank at the cutoff and land in the winner’s wallet within seconds.',
      'Play leaderboards pay H2O, gold and cosmetic and prestige NFTs. KEYS come only from Craft’s cryptomarket.',
    ],
    connects: {
      product: 'Redis sorted set on the game server, pushed to screens over a websocket.',
      prototype: 'Computed in a Web Worker from the demo field.',
    },
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
} satisfies Record<string, InfoEntry>
