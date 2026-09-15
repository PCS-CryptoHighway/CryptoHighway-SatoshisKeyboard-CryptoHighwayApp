import type { InfoEntry } from './types'

export const WALLET_INFO = {
  'wallet.connect': {
    title: 'Connect a wallet',
    chain: 'both',
    what: 'Sign up and log in with a wallet. Playing needs no SOL.',
    how: [
      'Have a wallet: Phantom, Jupiter Wallet or MetaMask, or scan a QR code with Jupiter Mobile.',
      'New to crypto: a passkey smart wallet, or social login with Google, X or Apple.',
      'Connecting keeps your gold and your trial keyboard and adds the starter pack.',
      'Play, Arcade and the manipulation mode are off-chain, so they need no SOL.',
    ],
    connects: {
      product: 'Jupiter Wallet Kit connects Phantom, Jupiter Wallet, MetaMask, Jupiter Mobile by QR and Google, X or Apple login; the passkey smart wallet is offered beside it.',
      prototype: 'Demo wallet: nothing is created, nothing is signed on-chain, no data leaves your browser.',
    },
    decisionRef: 'Design doc · Architecture (wallet and login)',
  },
  'wallet.passkey': {
    title: 'Passkey or social login',
    chain: 'both',
    what: 'Two ways in for people without a crypto wallet, and how they differ.',
    how: [
      'Passkey: the key lives only on your device. No one can reach it, the company included. You set up recovery in case the device is lost.',
      'Social login (Google, X or Apple): easier. The key is held by Reown’s infrastructure.',
      'The difference is explained at sign-up, followed by “Are you sure?”.',
    ],
    connects: {
      product: 'A passkey smart wallet, and Google, X or Apple login through Jupiter Wallet Kit on Reown’s infrastructure.',
      prototype: 'No passkey is saved to your device and no account is created.',
    },
    tradeoffs: [
      'Social login also makes opening many accounts easier.',
      'QR connection and social login depend on Reown’s WalletConnect infrastructure.',
    ],
    decisionRef: 'Design doc · Architecture (wallet and login)',
  },
  'wallet.session': {
    title: 'Session key',
    chain: 'off-chain',
    what: 'One signature at the start of a session.',
    how: [
      'Narrow scope and a time limit: trading only, 24 hours in this demo.',
      'No pop-ups while you play.',
      'It signs every trade with its price and timestamp, so anyone can recompute the record.',
    ],
    connects: {
      product: 'Session key signs off-chain trade records.',
      prototype: 'An HMAC-SHA256 with a demo secret stands in for the signature. The 24-hour limit is shown but not enforced.',
    },
    decisionRef: 'Design doc · Architecture (trade record)',
  },
  'wallet.handle': {
    title: 'Handle',
    chain: 'off-chain',
    what: 'Your public name on leaderboards, in chat and on team lists.',
    how: ['Generated when you connect.', 'Play leaderboards show positions next to each handle; in Craft a player can hide theirs while it is open.'],
    connects: {
      product: 'Profile on the game server.',
      prototype: 'Generated from this browser’s world seed.',
    },
    decisionRef: 'Design doc · AI agent and social',
  },
  'wallet.starter': {
    title: 'Starter pack',
    chain: 'both',
    what: 'A one-time pack when you connect, so every mode is open on day one.',
    how: [
      'Virtual dollars to trade with and gold for batteries.',
      'Some H2O too, so a new player can try a few Craft positions on the first day.',
      'Once per account. The design makes it generous early on and shrinks it gradually over time.',
    ],
    connects: {
      product: 'Virtual dollars and gold on the game server; the H2O comes from the H2O treasury to your wallet.',
      prototype:
        '$10,000, 300 gold and 40 H2O (demo values; the design leaves the amounts open). Connecting sets your virtual dollars to $10,000 and adds your own Satoshi’s Keyboard Standard +0 and a Quantum Reforge Master Standard +0.',
    },
    decisionRef: 'Design doc · First release (starter pack has H2O); Open questions (starter pack)',
  },
} satisfies Record<string, InfoEntry>
