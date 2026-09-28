import type { InfoEntry } from './types'

export const AGENT_INFO = {
  'agent.panel': {
    title: 'SK·AI',
    chain: 'off-chain',
    what: 'The AI inside your keyboard. Type or tap: it fills orders, answers, reads markets and runs the game.',
    how: [
      'Orders: "long sol 250", "short btc", "tp 210", "sl 180", "trail 1%", "close". It fills the order form or arms CLOSE; you press the key.',
      'Game: "gold", "quests", "my position", "trial", "craft" or "play" to switch modes, "open forge" or any other screen.',
      'Market: "brief sol" reads the last hour; "watch eth" and "alert sol above 100 then long" keep an eye out for you, within your keyboard’s scope.',
      'Real money: "buy 10 H2O on Jupiter" prepares an unsigned swap on a separate red screen; only your wallet can sign it.',
      'It never opens, closes or signs anything on its own. The leaderboards stay a human race.',
      'The panel starts open in Play and closed in Craft; open or close it any time.',
    ],
    connects: {
      product:
        'Off-chain, on your device: a small open model runs in your browser with WebLLM (about 0.4 to 2 GB on first open). No server and no cloud; your messages go nowhere. Real swaps are prepared with Jupiter’s hosted Trading MCP.',
      prototype: 'A scripted command parser stands in for the model. Market readings use one-minute candles from the game server. Nothing is downloaded and nothing is sent.',
    },
    tradeoffs: ['On a browser without WebGPU, or on a weak device, the in-browser AI does not run.', 'A small model can be weak at market analysis; readings describe, they don’t promise.'],
    decisionRef: 'Design doc · AI agent and social; Free version (AI agent in the browser)',
  },
  'agent.scope': {
    title: 'AI scope by tier',
    chain: 'off-chain',
    what: 'Every keyboard’s AI has the same quality. Higher tiers open more of it at once.',
    how: [
      'Every tier: commands, answers, running the game, a brief market reading and real swaps through Jupiter.',
      'Watched markets at once: Standard 1, Paragon 2, Ancient 3, Legendary and above every market (4 in this terminal).',
      'Waiting conditions at once: Standard none, Paragon 1, Ancient 2, Legendary 3, Ancient Legendary 5, Primal 8, Primal Ancient Legendary 12.',
      'Deep readings (momentum, volatility, levels, liquidation distance) from Ancient; a comparison with BTC from Ancient Legendary.',
      'A trial keyboard brings its tier’s scope while it lasts.',
    ],
    connects: { product: 'Off-chain: scope rules ship with the game client; the model is the same for everyone.', prototype: 'Every limit is a demo number.' },
    tradeoffs: ['A new player’s Standard AI trades and answers in full, but watches one market and waits on no conditions.'],
    decisionRef: 'Design doc · AI agent and social (scope grows with the tier, not quality)',
  },
  'agent.reading': {
    title: 'Market reading',
    chain: 'off-chain',
    what: 'What the last hour of a market looks like, in a few lines.',
    how: [
      'Brief, every tier: price, change over 1 hour and over 15 minutes, the hour’s range, and a lean: up, down or sideways.',
      'Sideways when the hour moved less than 0.25% and EMA 20 and EMA 50 sit within 0.04% of each other.',
      'Deep, from Ancient: EMA 20 against EMA 50 on one-minute closes, one-minute volatility (the standard deviation of the last 60 returns), the average true range of the last 14 minutes, the hour’s low and high as support and resistance, and the liquidation distance at your leverage (100 ÷ leverage − 0.2%).',
      'A reading describes. It never recommends a trade and never opens one.',
    ],
    connects: {
      product: 'Off-chain: computed in your browser from the live price feed.',
      prototype: 'One-minute candles from the game server’s price record; if the server has none, the reading says OFFLINE instead.',
    },
    tradeoffs: ['An hour of one-minute candles says little about tomorrow.'],
    decisionRef: 'Design doc · AI agent and social (market advice)',
  },
  'agent.watch': {
    title: 'Watched markets',
    chain: 'off-chain',
    what: 'Markets the AI keeps an eye on while you do something else.',
    how: [
      'It speaks up when a watched market moves fast within 5 minutes: BTC 0.4%, ETH 0.6%, SOL 0.8%, JUP 1.2% (demo thresholds).',
      'At most once every 5 minutes per market. On another screen a toast appears too.',
      'How many markets it watches at once depends on your keyboard’s tier.',
    ],
    connects: { product: 'Off-chain: runs in your browser on the live price feed; nothing leaves the device.', prototype: 'Live game server prices, checked every second.' },
    decisionRef: 'Design doc · AI agent and social (watching more markets at higher tiers)',
  },
  'agent.conditions': {
    title: 'Conditions',
    chain: 'off-chain',
    what: 'A price the AI waits for: "alert sol above 100", optionally "then long".',
    how: [
      'Above fires when the price is at or over the level; below when it is at or under.',
      'With "then long" or "then short" it fills the order form with that market and side when the level is hit. It never opens the position.',
      'Each condition fires once and is removed. "alerts" lists them; "clear alerts" removes them all.',
      'Conditions at once by tier: Paragon 1, Ancient 2, Legendary 3, Ancient Legendary 5, Primal 8, Primal Ancient Legendary 12. Standard has none.',
    ],
    connects: {
      product: 'Off-chain: waits in your browser while the game is open. Unlike a stop order on an exchange, nothing happens while the game is closed.',
      prototype: 'Stored in this browser and checked every second against live prices.',
    },
    tradeoffs: ['A condition is an alert, not an order: if you are away, nothing happens at the price.'],
    decisionRef: 'Design doc · AI agent and social (setting a condition and waiting)',
  },
  'agent.realtx': {
    title: 'Real transaction',
    chain: 'on-chain',
    what: 'A swap with real tokens from your own wallet, prepared by the AI and signed only by you.',
    how: [
      'Say it with Jupiter in the sentence: "buy 10 H2O on Jupiter", "sell 5 KEYS on Jupiter", "swap 0.5 SOL to KEYS on Jupiter". Without it, the AI asks whether you mean the game.',
      'The AI prepares the swap unsigned with Jupiter’s hosted Trading MCP (mcp.jup.ag). It holds no keys and cannot send it.',
      'Every real transaction gets its own red screen, apart from game orders: what you pay, what you get, the minimum after 0.5% slippage, the route, the price impact and the network fee.',
      'Hold the sign button for 1.2 seconds; then your wallet shows the transaction and you sign there.',
    ],
    connects: {
      product: 'On-chain: a Jupiter swap signed by your wallet and confirmed on Solana, prepared through mcp.jup.ag. No separate MCP server is run.',
      prototype: 'No chain and no real tokens. KEYS and H2O have no price source yet (OFFLINE), SOL is live from the game server, and nothing is sent after the demo signature.',
    },
    tradeoffs: ['A misunderstood command could spend real money. That is why the red screen and the hold exist.'],
    decisionRef: 'Design doc · AI agent and social (real transactions with official Jupiter tools)',
  },
} satisfies Record<string, InfoEntry>
