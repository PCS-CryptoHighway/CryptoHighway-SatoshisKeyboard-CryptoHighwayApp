import type { InfoEntry } from './types'

export const TERMINAL_INFO = {
  'terminal.chart': {
    title: 'Price chart',
    what: 'One-minute candles for the selected market.',
    how: [
      'History comes from Binance klines; each new trade then updates the live candle.',
      'Dashed lines mark your entry, liquidation, take-profit and stop-loss.',
      'Up candles are cool blue, down candles are ember. No green anywhere.',
    ],
    connects: {
      product: 'Binance for every market it lists; Jupiter for KEYS, H2O and long-tail tokens.',
      prototype: 'Binance public klines and aggTrade stream, drawn with TradingView’s open-source Lightweight Charts. SIM history if Binance is unreachable.',
    },
    tradeoffs: ['Binance prices can’t be verified on-chain.'],
    decisionRef: 'Design doc · Free version, live price',
  },
  'terminal.markets': {
    title: 'Markets',
    what: 'The markets you can trade in Play.',
    how: [
      'Play has a liquidity floor: tokens below a set volume and pool depth can’t be traded.',
      'Craft’s market set changes every week by vote; every market that passes the criteria is a candidate.',
    ],
    connects: {
      product: 'Binance stream for BTC, ETH, SOL, JUP, PAXG and bStocks; Jupiter for the rest.',
      prototype: 'BTC, ETH, SOL and JUP from Binance.',
    },
    decisionRef: 'Design doc · Architecture (market list)',
  },
  'terminal.leverage': {
    title: 'Leverage is equipment',
    what: 'The equipped keyboard fixes your leverage. There is no slider.',
    how: [
      'Standard 1x–2x · 10 levels',
      'Paragon 2x–10x · 80 levels',
      'Ancient 10x–25x · 150 levels',
      'Legendary 25x–50x · 250 levels',
      'Ancient Legendary 50x–125x · 750 levels (50x is Hyperliquid’s cap)',
      'Primal 125x–250x · 1,250 levels (125x is the Binance, OKX and Bitget cap)',
      'Primal Ancient Legendary 250x (Jupiter Perps’ cap)',
      'Each + adds 0.1x: 2,490 levels from 1x to 250x.',
    ],
    connects: {
      product: 'Keyboards start as in-game items; at the Paragon transformation they become Metaplex Core NFTs.',
      prototype: 'Demo keyboards in this browser.',
    },
    decisionRef: 'Design doc · Keyboard and forge',
  },
  'terminal.battery': {
    title: 'Battery · AI Token Credit',
    what: 'One battery is one position.',
    how: [
      'Play: leverage × 1 gold. Craft: leverage × 1 gold + leverage × 1 H2O. A 250x Craft battery is 250 gold + 250 H2O.',
      'A battery is used up when its position closes, whatever the result. Liquidation burns it.',
      'Upgrading a keyboard keeps loaded batteries; they open at the new leverage.',
      'The price is fixed in tokens: the same H2O buys the same batteries whatever H2O trades at.',
      'When batteries run out, a small window refills them on the spot.',
    ],
    connects: {
      product: 'Buying a battery returns its H2O to the treasury in one on-chain transaction; opening the position is then instant.',
      prototype: 'Batteries are paid from demo balances. Using one on every close is a prototype assumption.',
    },
    decisionRef: 'Design doc · Battery',
  },
  'terminal.margin': {
    title: 'Margin',
    what: 'The virtual dollars you put into the position.',
    how: ['Position size = margin × keyboard leverage.', 'Costs come out of the margin; closing returns what is left plus or minus PnL.'],
    connects: { product: 'Off-chain virtual balance.', prototype: 'Your demo balance in this browser.' },
    decisionRef: 'Design doc · Architecture (positions and costs)',
  },
  'terminal.costs': {
    title: 'Costs',
    what: 'What this position costs, before you open it.',
    how: [
      'Open fee and close fee: 0.06% of size each (demo).',
      'Price impact fee grows with size.',
      'Slippage: the fill is slightly worse than the price you see.',
      'Borrow fee accrues every hour the position stays open.',
      'What sinks new traders isn’t guessing direction; it’s the costs they never see.',
    ],
    connects: {
      product: 'Fee, price impact and borrow from Jupiter Perps’ on-chain custody accounts; slippage from Jupiter Swap’s real-time estimate. “This position would cost this much on Jupiter Perps.”',
      prototype: 'Demo parameters shaped like Jupiter Perps.',
    },
    decisionRef: 'Design doc · Architecture (positions and costs)',
  },
  'terminal.liquidation': {
    title: 'Liquidation price',
    what: 'If the price reaches this line, the position is liquidated.',
    how: [
      'Liquidation happens when equity falls to 0.2% of position size (demo maintenance margin).',
      'The margin is lost, the battery burns and the loss counts on the leaderboard. Hiding losses is impossible.',
      'Higher leverage puts the line closer to the price.',
      'A notification warns you as liquidation gets near.',
    ],
    connects: { product: 'Game server risk engine.', prototype: 'Checked on every price update in this browser, on every screen.' },
    decisionRef: 'Design doc · Battery; Architecture',
  },
  'terminal.orders': {
    title: 'Stop-loss, take-profit, trailing stop',
    what: 'The same virtual order types as Jupiter.',
    how: [
      'Stop-loss closes when the price moves against you to your level.',
      'Take-profit closes when the price reaches your target.',
      'Trailing stop follows the best price by the distance you set and closes if the price turns back that far.',
    ],
    connects: { product: 'Game server, virtual orders.', prototype: 'Checked on every price update in this browser.' },
    tradeoffs: [
      'They overlap with the AI’s condition setting on higher tiers.',
      'A trailing stop can sell early in a volatile market.',
    ],
    decisionRef: 'Design doc · Architecture (order types)',
  },
  'terminal.position': {
    title: 'Open position',
    what: 'Your live position on the equipped keyboard.',
    how: [
      'One position per keyboard in the first release; the waterblock raises the cap later.',
      'Net PnL includes every cost paid so far and the cost of closing right now.',
      'The borrow fee counter runs while the position is open.',
    ],
    connects: { product: 'Off-chain positions, signed trade records.', prototype: 'Stored in this browser.' },
    decisionRef: 'Design doc · Keyboard and forge; Architecture',
  },
  'terminal.history': {
    title: 'Signed trade record',
    what: 'Every closed trade, signed with its price and timestamp.',
    how: [
      'Your session key signs each record, so anyone can recompute the leaderboard.',
      'Winners’ records are opened after each cutoff.',
      'Verify recomputes the signature right here.',
      'Month-end summary: “you paid this much in costs.”',
    ],
    connects: {
      product: 'Session-key signatures on off-chain records.',
      prototype: 'HMAC-SHA256 with a demo session secret.',
    },
    decisionRef: 'Design doc · Architecture (trade record)',
  },
  'terminal.leaderboard': {
    title: 'Play daily leaderboard',
    what: 'Play cryptomarket, ranked by percent PnL for the day, live.',
    how: [
      'Rewards: H2O, gold and cosmetic and prestige NFTs. No KEYS: KEYS come only from Craft’s cryptomarket.',
      'Trial keyboards count here, in Play.',
      'No minimum trade count: a single trade can place you.',
    ],
    connects: {
      product: 'Redis sorted set on the game server, pushed over a websocket.',
      prototype: '3,000 demo players computed in a Web Worker.',
    },
    tradeoffs: ['One lucky high-leverage position can take the top of the day.'],
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'terminal.heat': {
    title: 'Heating keyboard',
    what: 'The keyboard shows how your position feels.',
    how: ['Profit warms it amber, then ember.', 'Loss dims it and lets off steam.', 'Visual only: effects never change the rules.'],
    connects: { product: 'Client-side effect.', prototype: 'CSS variables on the keyboard art, updated with the price.' },
    decisionRef: 'Presentation prototype · fun on every screen',
  },
} satisfies Record<string, InfoEntry>
