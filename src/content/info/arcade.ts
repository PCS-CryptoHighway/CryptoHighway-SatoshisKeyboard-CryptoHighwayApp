import type { InfoEntry } from './types'

export const ARCADE_INFO = {
  'arcade.page': {
    title: 'Arcade',
    what: 'Up or down rounds on live prices, a Play module in Jupiter Prediction Arcade format.',
    how: [
      '22 pools at once: 1-minute rounds on BTC and SOL, 5- and 15-minute rounds on all ten markets.',
      'The same virtual dollar balance as Play, Craft and manipulation mode.',
      'Its own leaderboard pays H2O, gold, cosmetics and prestige NFTs, like every Play module. No KEYS.',
      'Chance is part of the fun.',
    ],
    connects: {
      product: 'Game server; the reward rule is written into the H2O program before it is locked.',
      prototype: 'Demo crowd stakes and demo leaderboard; prices below.',
    },
    tradeoffs: ['More than twenty pools are open at once, and with the first release’s few players most of them stay shallow.'],
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.round': {
    title: 'Arcade round',
    what: 'Will the price be higher or lower when the round closes than at its lock?',
    how: [
      'You enter the next round only, and there is no cancel after entry.',
      'Entry closes at the lock. The lock price is the price at that moment; the round closes one round length later.',
      'Durations as on Jupiter: 1-minute rounds only on BTC and SOL, 5- and 15-minute rounds on every market.',
      'Entry: 1 gold (demo value). Stake: virtual dollars from your shared balance.',
      'The countdown, the swinging odds and the smaller side’s ~10x are the thrill.',
    ],
    connects: {
      product: 'Settled with the live price: Binance for BTC, ETH, SOL, JUP, gold (PAXG), Apple and NVIDIA (bStocks); Jupiter for SpaceX (SPCX) until Binance lists it, and for KEYS and H2O.',
      prototype: 'Binance prices where the stream answers; SpaceX, KEYS and H2O, and any stream that doesn’t answer, run on a labeled simulation.',
    },
    tradeoffs: ['In a lopsided pool the smaller side can take ~10x in a minute.', 'Sub-accounts can move virtual dollars to a main account in lopsided rounds.'],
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
      product: 'Game server, virtual dollars.',
      prototype: 'Demo crowd stakes grow and swing until the lock, then freeze. Deeper markets draw bigger crowds.',
    },
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.stocks': {
    title: 'Stock rounds',
    what: 'Apple, NVIDIA and SpaceX rounds run only while the US exchange is open.',
    how: [
      'Weekdays 9:30 to 16:00 New York time, about 16:30 to 23:00 in Turkey.',
      'When the US changes its clocks the Turkey-time window shifts by an hour.',
      'No stock rounds at night or on weekends.',
    ],
    connects: { product: 'Exchange-hours prices.', prototype: 'New York time from the time zone database; exchange holidays aren’t modeled.' },
    tradeoffs: ['Token prices of gold and stocks can drift from the real asset.'],
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.thin': {
    title: 'Thin markets',
    what: 'KEYS, H2O and SpaceX trade in thin pools.',
    how: ['One big buy can move the price enough to decide a round.', 'The company’s for-sale KEYS stock also moves the KEYS price.'],
    connects: { product: 'Jupiter prices.', prototype: 'Simulated prices, labeled SIM.' },
    tradeoffs: ['A round on a thin market can be bought.'],
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.streak': {
    title: 'Round streaks',
    what: 'The last results of each pool, and how many in a row went the same way.',
    how: ['“UP x3” means the last three rounds all closed higher than they locked.', 'Past rounds don’t change the next one’s odds; the crowd often thinks they do.'],
    connects: { product: 'Game server round history.', prototype: 'Binance candles for markets Binance serves; simulated history otherwise.' },
    decisionRef: 'Design doc · Arcade module',
  },
  'arcade.board': {
    title: 'Arcade leaderboard',
    what: 'Today’s Arcade profit, ranked.',
    how: [
      'Resets at the daily cutoff.',
      'Pays H2O and gold on the same steep 1/rank curve, plus cosmetics and prestige NFTs like every Play module.',
      'Arcade profit never counts toward Craft’s KEYS lanes.',
    ],
    connects: { product: 'Game server; H2O from the H2O treasury program.', prototype: 'Demo pools: 400 H2O and 250 gold a day; demo players.' },
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'events.page': {
    title: 'Event markets',
    what: 'Jupiter Predict’s sports, economics and crypto events inside the Arcade.',
    how: [
      'Buy YES or NO with virtual dollars.',
      'The price is the chance: a YES at 40¢ pays $1 if the event happens.',
      'The market closes with the real result from Jupiter, not with a price.',
      'In the design this comes in the update after the first release.',
    ],
    connects: {
      product: 'Jupiter Predict (Prediction API).',
      prototype: 'Crypto events resolve with the Binance price at the close; sports and economics events are demo events with simulated results.',
    },
    tradeoffs: ['A 5¢ YES that hits pays 20 times the stake.', 'The Prediction API is closed to US and South Korean IP addresses.'],
    decisionRef: 'Design doc · Event markets',
  },
  'events.contract': {
    title: 'YES and NO contracts',
    what: 'A share that pays $1 if its side is right, and nothing if not.',
    how: ['YES price + NO price = $1.', 'Shares = what you spend ÷ the price.', 'Your profit if right: shares × $1 − what you spent.'],
    connects: { product: 'Jupiter Predict order book.', prototype: 'Fills at the price on screen; demo prices move with the chance of the event.' },
    decisionRef: 'Design doc · Event markets',
  },
} satisfies Record<string, InfoEntry>
