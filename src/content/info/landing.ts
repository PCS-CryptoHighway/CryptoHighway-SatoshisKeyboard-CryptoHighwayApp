import type { InfoEntry } from './types'

export const LANDING_INFO = {
  'landing.prototype': {
    title: 'Prototype',
    chain: 'off-chain',
    what: "A clickable presentation prototype of Satoshi's Keyboard.",
    how: [
      'No blockchain and no real money in this prototype.',
      "Prices come from Binance's free public stream. Everything else is realistic demo data.",
      'Your progress is stored only in this browser. Reset clears it.',
    ],
    connects: {
      product: 'In the product, rewards are real SPL tokens (KEYS and H2O) and items can become NFTs.',
      prototype: 'Nothing leaves your browser except public price requests to Binance.',
    },
    tradeoffs: ['Where the design leaves a number open, the prototype uses a demo value and says so.'],
    decisionRef: 'Design doc · Presentation prototype',
  },
  'landing.keyboard': {
    title: "Satoshi's Keyboard",
    chain: 'both',
    what: 'The keyboard is your character.',
    how: [
      'Legend: Satoshi wrote Bitcoin on this keyboard. It went dark and lost its power.',
      'The forge restores that power across 7 tiers: Standard, Paragon, Ancient, Legendary, Ancient Legendary, Primal, Primal Ancient Legendary.',
      'Leverage is equipment, not a slider: Standard 1x–2x up to Primal Ancient Legendary 250x.',
      'Every + level adds 0.1x. There are 2,490 levels from 1x to 250x.',
    ],
    connects: {
      product: 'Keyboards start as in-game items and become Metaplex Core NFTs at the Paragon transformation. The player pays the mint in H2O.',
      prototype: 'Keyboards are demo items stored in your browser.',
    },
    decisionRef: "Design doc · Keyboard and forge, Satoshi's Keyboard",
  },
  'landing.price': {
    title: 'Live BTC price',
    chain: 'off-chain',
    what: 'The real Bitcoin price, trade by trade.',
    how: [
      'Source: Binance aggregated trade stream btcusdt@aggTrade.',
      'In this prototype: stream.binance.com, then data-stream.binance.vision; quiet markets are topped up every 5 s from data-api.binance.vision.',
      'No price within 8 s, or no stream or REST price for 15 s, switches to a simulated walk (badge shows SIM). Once both streams fail, live data is retried every 30 s.',
    ],
    connects: {
      product:
        'Binance for every market it lists (BTC, ETH, SOL, JUP, PAXG for gold, Apple, NVIDIA). Jupiter for KEYS, H2O, SPCX and long-tail tokens, and as the fallback when Binance drops. Pyth on-chain prices as a public anchor.',
      prototype: "Your browser connects directly to Binance's public stream. No API key.",
    },
    tradeoffs: ['Binance prices are not verifiable on-chain.', "Binance's API is closed to US IP addresses."],
    decisionRef: 'Design doc · Free version, live price',
  },
  'landing.ai': {
    title: 'Your keyboard’s AI',
    chain: 'off-chain',
    what: 'An AI that lives inside the keyboard.',
    how: [
      'It turns commands into orders, answers questions and handles game chores: gold, modes and quests.',
      'It reads markets: a short take on the last hour, never a promise.',
      'Real swaps, such as buying H2O on Jupiter, are prepared unsigned through Jupiter’s hosted Trading MCP on a separate red screen and signed only in your wallet.',
      'It never opens, closes or signs anything on its own. You always pull the trigger.',
      'Its scope grows with the keyboard’s tier. Its quality stays the same for everyone.',
    ],
    connects: {
      product:
        'Off-chain, on your device: a small open model runs in your browser with WebLLM (about 0.4 to 2 GB on first open). Your messages reach no server; real swaps are prepared with Jupiter’s hosted Trading MCP.',
      prototype: 'A scripted command parser stands in for the model. Nothing is downloaded and nothing is sent.',
    },
    tradeoffs: ['On a browser without WebGPU, or on a weak device, the in-browser AI does not run.', 'A small model can be weak at market analysis; readings describe, they don’t promise.'],
    decisionRef: 'Design doc · AI agent and social; Free version (AI agent in the browser)',
  },
} satisfies Record<string, InfoEntry>
