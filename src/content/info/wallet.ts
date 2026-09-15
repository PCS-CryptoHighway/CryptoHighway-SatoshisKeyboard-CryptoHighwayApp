import type { InfoEntry } from './types'

export const WALLET_INFO = {
  'wallet.connect': {
    title: 'Connect a wallet',
    what: 'Sign up and log in with a wallet. Playing needs no SOL.',
    how: [
      'Have a wallet: Phantom, Jupiter Wallet or MetaMask, or scan a QR code with Jupiter Mobile.',
      'New to crypto: a passkey smart wallet, or social login with Google, X or Apple.',
      'Connecting keeps your gold and your trial keyboard and adds the starter pack.',
      'Play, Arcade and the manipulation mode are off-chain, so they need no SOL.',
    ],
    connects: {
      product: 'Jupiter Wallet Kit connects every option through one adapter.',
      prototype: 'Demo wallet: nothing is created, nothing is signed on-chain, no data leaves your browser.',
    },
    decisionRef: 'Design doc · Architecture (wallet and login)',
  },
  'wallet.passkey': {
    title: 'Passkey or social login',
    what: 'Two ways in for people without a crypto wallet, and how they differ.',
    how: [
      'Passkey: the key lives only on your device. No one can reach it, the company included. You set up recovery in case the device is lost.',
      'Social login (Google, X or Apple): easier. The key is held by Reown’s infrastructure.',
      'The difference is explained at sign-up, followed by “Are you sure?”.',
    ],
    connects: {
      product: 'Passkey smart wallet and Reown AppKit social login through Jupiter Wallet Kit.',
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
    what: 'One signature at the start of a session.',
    how: [
      'Narrow scope and a time limit: trading only, 24 hours in this demo.',
      'No pop-ups while you play.',
      'It signs every trade with its price and timestamp, so anyone can recompute the record.',
    ],
    connects: {
      product: 'Session key signs off-chain trade records.',
      prototype: 'An HMAC-SHA256 with a demo secret stands in for the signature.',
    },
    decisionRef: 'Design doc · Architecture (trade record)',
  },
  'wallet.handle': {
    title: 'Handle',
    what: 'Your public name on leaderboards, in chat and on team lists.',
    how: ['Generated when you connect.', 'Leaderboards show everyone’s positions next to their handle.'],
    connects: {
      product: 'Profile on the game server.',
      prototype: 'Generated from this browser’s world seed.',
    },
    decisionRef: 'Design doc · AI agent and social',
  },
} satisfies Record<string, InfoEntry>
