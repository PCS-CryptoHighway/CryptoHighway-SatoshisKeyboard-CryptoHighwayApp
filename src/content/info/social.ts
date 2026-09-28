import type { InfoEntry } from './types'

export const SOCIAL_INFO = {
  'perps.flow': {
    title: 'Jupiter Perps flow',
    chain: 'on-chain',
    what: 'Big positions opening and liquidations on Jupiter Perps, live beside the chart.',
    how: [
      'Opens of $100,000 and more on SOL, ETH and BTC, with side, leverage up to 250x and size.',
      'A position is liquidated when the price crosses its liquidation price: entry × (1 − (1 ÷ leverage − 0.2%)) for a long, entry × (1 + (1 ÷ leverage − 0.2%)) for a short.',
      'The header adds up the size liquidated on each side over the last 10 minutes.',
      'Everyone sees the same flow, so it is information, not an edge.',
    ],
    connects: {
      product: 'On-chain: read from the Jupiter Perps position accounts, because the Perps API is still being built. Reading them continuously has a running cost.',
      prototype: 'OFFLINE: the game server does not carry the Perps flow yet, so the panel shows nothing rather than generated positions.',
    },
    tradeoffs: ['Continuous on-chain reads cost money every day.', 'A liquidation feed can tempt players into chasing moves.'],
    decisionRef: 'Design doc · Artifact, screen (real Jupiter Perps flow)',
  },
  'social.chat': {
    title: 'Play chat',
    chain: 'off-chain',
    what: 'One open room for everyone in Play, with emoji reactions.',
    how: [
      'Messages up to 140 characters, at most one every 2 seconds.',
      'React with 🔥 🚀 😂 💀 👀 🫡; tap your reaction again to take it back.',
      'The keeper of Satoshi’s Keyboard carries their title in chat.',
      'Craft has no chat.',
    ],
    connects: {
      product: 'Off-chain: the game server. Moderation rules are still open in the design.',
      prototype: 'Demo players talk about the live market, the modules and your trades. Your messages stay in this browser.',
    },
    decisionRef: 'Design doc · AI agent and social; Modes and modules (Play is open, Craft is quiet)',
  },
  'social.board': {
    title: 'Positions, follow and copy',
    chain: 'off-chain',
    what: 'The live board shows what everyone holds right now. Follow players and copy their side.',
    how: [
      'Tap a row: market, side, leverage, entry, how long it has been open and its PnL.',
      'Follow pins a player under the board, up to 20 players, and the AI tells you when they open a new position.',
      'Copy fills your order form with their market and side. Your keyboard sets your leverage; you choose the margin and press the key.',
      'Craft players can hide their live positions and block copying.',
    ],
    connects: {
      product: 'Off-chain: the game server shows positions as the privacy rules allow.',
      prototype: 'Demo players hold a position for up to 12 minutes; its entry is fixed the first time you see it.',
    },
    tradeoffs: ['Copying chases someone else’s entry, and their leverage is rarely yours.'],
    decisionRef: 'Design doc · AI agent and social (positions on the live board, follow and copy)',
  },
} satisfies Record<string, InfoEntry>
