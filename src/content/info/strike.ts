import type { InfoEntry } from './types'

export const STRIKE_INFO = {
  'strike.offer': {
    title: 'First Strike',
    chain: 'off-chain',
    what: 'A 15-second position before any sign-up.',
    how: [
      'Pick LONG (price goes up) or SHORT (price goes down).',
      'A trial Paragon +30 opens it at 5.0x with $1,000 of virtual money, so the position size is $5,000.',
      'It closes after 15 seconds, or earlier if you close it.',
      'Your first strike pays +50 gold for a win and +25 gold otherwise, flat included; later strikes pay none. Nothing burns and no real money moves.',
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
    chain: 'off-chain',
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
    chain: 'off-chain',
    what: 'Your profit or loss, recalculated on every Bitcoin trade.',
    how: [
      'PnL = position size × percent price change since entry; a SHORT gains when the price falls. The percent shown is PnL ÷ your $1,000 margin.',
      'Size here = $1,000 margin × 5.0x = $5,000, so a 0.1% move is $5.',
      'The keyboard warms amber in profit and vents steam in loss.',
      'Price ticks in your favor in a row build a combo, shown from ×3. Effects never change the rules.',
    ],
    connects: {
      product: 'Off-chain: prices change many times a second and every tick can’t be written on-chain.',
      prototype: 'Binance btcusdt@aggTrade stream, updated every frame.',
    },
    decisionRef: 'Design doc · Architecture; Presentation prototype',
  },
  'strike.costs': {
    title: 'Costs on us',
    chain: 'both',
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
    chain: 'off-chain',
    what: 'How your First Strike ended and how it compares.',
    how: [
      'Percentile: the share of players who struck this minute and did worse than you.',
      'Everyone ranked here struck this minute with the same trial Paragon +30, and their costs were gifted too.',
      'Rank moves from where 0% PnL sits to where your result sits.',
    ],
    connects: {
      product: 'Live leaderboard on the game server.',
      prototype: '1,800 demo strikers (60% of the 3,000 players live): the same Bitcoin move over a random slice of the minute plus noise, computed in a Web Worker.',
    },
    decisionRef: 'Presentation prototype · demo player field',
  },
  'strike.leaderboard': {
    title: 'Live leaderboard',
    chain: 'off-chain',
    what: 'Everyone who struck this minute, ranked by percent PnL.',
    how: [
      'Every leaderboard is live: who is where and what PnL they made, as it happens.',
      'This First Strike board pays nothing. Daily boards pay by rank at the 00:00 UTC cutoff, landing in the winner’s wallet within seconds.',
      'Play leaderboards pay H2O, gold and cosmetic and prestige NFTs. KEYS come only from Craft’s cryptomarket.',
    ],
    connects: {
      product: 'Redis sorted set on the game server, pushed to screens over a websocket.',
      prototype: 'Computed in a Web Worker from the demo field.',
    },
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
} satisfies Record<string, InfoEntry>
