// Info sheets: every element explains what it is, how it works, where it connects and its trade-offs.

export type InfoEntry = {
  title: string
  what: string
  how: string[]
  connects: { product: string; prototype: string }
  tradeoffs?: string[]
  decisionRef: string
}

export const INFO = {
  'landing.prototype': {
    title: 'Prototype',
    what: "A clickable presentation prototype of Satoshi's Keyboard.",
    how: [
      'No blockchain and no real money in this prototype.',
      "The BTC price comes from Binance's free public stream. Everything else is realistic demo data.",
      'Your progress is stored only in this browser. Reset clears it.',
    ],
    connects: {
      product: 'In the product, rewards are real SPL tokens (KEYS and H2O) and items can become NFTs.',
      prototype: 'Nothing leaves your browser except the public price stream request.',
    },
    tradeoffs: ['Where the design leaves a number open, the prototype uses a marked demo value.'],
    decisionRef: 'Design doc · Presentation prototype',
  },
  'landing.keyboard': {
    title: "Satoshi's Keyboard",
    what: 'The keyboard is your character.',
    how: [
      'Legend: Satoshi wrote Bitcoin on this keyboard. It went dark and lost its power.',
      'The forge restores that power across 7 tiers: Standard, Paragon, Ancient, Legendary, Ancient Legendary, Primal, Primal Ancient Legendary.',
      'Leverage is equipment, not a slider: Standard 1x–2x up to Primal Ancient Legendary 250x.',
      'Every + level adds 0.1x. There are 2,490 levels from 1x to 250x.',
    ],
    connects: {
      product:
        'Keyboards start as in-game items and become Metaplex Core NFTs at the Paragon transformation. The player pays the mint in H2O.',
      prototype: 'Keyboards are demo items stored in your browser.',
    },
    decisionRef: "Design doc · Keyboard and forge, Satoshi's Keyboard",
  },
  'landing.price': {
    title: 'Live BTC price',
    what: 'The real Bitcoin price, trade by trade.',
    how: [
      'Source: Binance aggregated trade stream btcusdt@aggTrade.',
      'Fallback order: stream.binance.com, then data-stream.binance.vision, then a simulated walk (badge shows SIM).',
      'A stream silent for 15 s switches to SIM. Live data is retried every 30 s.',
    ],
    connects: {
      product:
        'Binance for every market it lists (BTC, ETH, SOL, JUP, gold, Apple, NVIDIA). Jupiter for KEYS, H2O and long-tail tokens. Pyth on-chain prices as a public anchor.',
      prototype: "Your browser connects directly to Binance's public stream. No API key.",
    },
    tradeoffs: ['Binance prices are not verifiable on-chain.', "Binance's API is closed to US IP addresses."],
    decisionRef: 'Design doc · Free version, live price',
  },
  'landing.ai': {
    title: "Your keyboard's AI",
    what: 'An AI that lives inside the keyboard.',
    how: [
      'It turns commands into orders, answers questions and runs the game for you.',
      'It never trades on its own. You always pull the trigger.',
      "Its scope grows with the keyboard's tier. Its quality stays the same for everyone.",
    ],
    connects: {
      product: 'Runs in your browser with a small open model (WebLLM). No server, no messages sent anywhere.',
      prototype: 'Scripted replies. No model is downloaded.',
    },
    tradeoffs: [
      'On unsupported or weak devices the in-browser AI does not run.',
      'A small model can be weak at market analysis.',
    ],
    decisionRef: 'Design doc · AI agent and social',
  },
} satisfies Record<string, InfoEntry>

export type InfoId = keyof typeof INFO
