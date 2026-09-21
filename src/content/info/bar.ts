import type { InfoEntry } from './types'

export const BAR_INFO = {
  'bar.usd': {
    title: 'Virtual dollars',
    chain: 'off-chain',
    what: 'Your virtual balance, shared by Play, Craft, Arcade, LFK focus sessions and the manipulation mode. PvP Arena matches use their own equal $1,000.',
    how: [
      'It accumulates. There is no daily reset.',
      'If it reaches zero you refill it with gold, and modules can farm it too.',
      'Idle virtual dollars earn no interest.',
    ],
    connects: {
      product: 'Off-chain on the game server: balances change many times a second.',
      prototype: 'Stored in this browser. Starter pack: $10,000 (demo value). Refilling it with gold is not built yet.',
    },
    tradeoffs: ['The lesson of opportunity cost is missing from the game.'],
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'bar.gold': {
    title: 'gold',
    chain: 'off-chain',
    what: 'The universal fuel. Off-chain and not transferable.',
    how: [
      'Play battery: 1 gold per 1x of leverage. Craft battery: 1 gold + 1 H2O per 1x.',
      'Sources: the one-time starter pack, leaderboard rewards, quests, the Daily Streak, invites once the friend plays, forge milestones, LFK combo quality, session time (daily cap per account), events and purchases.',
      'No daily login gold, because that is what feeds bot farms.',
    ],
    connects: {
      product: 'Off-chain on the game server. Players don’t trade it, so a chain adds nothing.',
      prototype: 'Demo balance. Starter pack 300 gold; +50 or +25 for your first strike (demo values).',
    },
    decisionRef: 'Design doc · Three currencies',
  },
  'bar.h2o': {
    title: 'H2O · Water',
    chain: 'on-chain',
    what: 'The water that cools the AI inside your keyboard. An SPL token on Solana with a fixed supply.',
    how: [
      'Spent on Craft batteries, scroll and cosmetic packs, and minting items as NFTs.',
      'Spent H2O isn’t burned: it returns to the treasury and is sold again or paid out as Play rewards. Network fees and NFT mint costs go to the company.',
      'Earned from Play module leaderboards, purchases, the starter pack and the launch Rewards Hub campaign.',
    ],
    connects: {
      product: 'On-chain SPL token with mint and freeze authority removed. The treasury program can be updated now and is locked once revenue arrives.',
      prototype: 'Demo balance. Starter pack 40 H2O (demo value). No token exists here.',
    },
    tradeoffs: ['Until the lock, the treasury rules rest on the company’s word.'],
    decisionRef: 'Design doc · Three currencies',
  },
  'bar.trial': {
    title: 'Trial keyboards',
    chain: 'off-chain',
    what: 'Keyboards you borrow during your first 30 minutes.',
    how: [
      'Paragon at minute 0, Ancient at minute 10, Legendary at minute 20.',
      'Valid only in Play modules. Not NFTs; they can’t be traded or forged.',
      'They don’t count in Craft’s KEYS lanes, because the forge cost is the sybil defense.',
      'At minute 30 they turn to embers and flow back to the forge: “Want them back? Forge them.”',
      'Afterwards the guide lends each one back for five minutes, once a day; this chip counts that down too.',
    ],
    connects: {
      product: 'Granted and expired by the game server.',
      prototype: 'Timer runs on the game clock in this browser; the presenter panel can speed it up.',
    },
    tradeoffs: ['A new player still enters Craft with a Standard keyboard, at most 2x.'],
    decisionRef: 'Design doc · First release (trial keyboards)',
  },
  'bar.streak': {
    title: 'Daily Streak',
    chain: 'off-chain',
    what: 'A streak across the whole game.',
    how: [
      'Opening one position a day keeps it. Winning isn’t required.',
      'Longer streaks earn more daily gold: 10 on day 1, +2 a day, up to 60 (demo values). Days 7, 30 and 100 add a streak cosmetic and a badge.',
      'The same streak decides the 21 council seats among Primal Ancient Legendary owners.',
      'Days roll over at 00:00 UTC (demo value).',
    ],
    connects: {
      product: 'Game server. gold is off-chain, so streak rewards don’t touch KEYS emission or the H2O treasury.',
      prototype: 'Stored in this browser. A terminal position, an Arcade entry, a manipulation position, an LFK focus session, a duel or a royale seat all keep it.',
    },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'bar.wallet': {
    title: 'Your wallet',
    chain: 'on-chain',
    what: 'Your wallet, shown inside the game like a profile.',
    how: [
      'KEYS, H2O and NFTs are read from the chain and shown here.',
      'Daily rewards go straight to your wallet at the cutoff and appear within seconds, in Phantom too.',
    ],
    connects: {
      product: 'Phantom, Jupiter Wallet and MetaMask through Jupiter Wallet Kit; Jupiter Mobile by QR; passkey smart wallet; Google, X or Apple social login.',
      prototype: 'Demo wallet. The address belongs to no one and nothing is signed on-chain.',
    },
    decisionRef: 'Design doc · AI agent and social; Architecture',
  },
  'bar.standard': {
    title: 'Your own keyboard',
    chain: 'off-chain',
    what: "Satoshi's Keyboard Standard +0: faded plastic, no light. Yours to keep.",
    how: [
      'Standard runs from 1.0x to 2.0x in 10 + levels.',
      'After +10 the keyboard transforms into Paragon; the transformation adds no leverage and the counter resets.',
      'Forge: gold + virtual dollars + the same item (or a Copy Scroll) + a Boost Scroll = 100% success. Without a Boost Scroll the chance drops (here 90% for a Standard level and 50% for a transformation, demo values); on failure the item never burns.',
      'Forge your Quantum Reforge Master first: no keyboard goes above its Master’s level. Standard’s 10 levels cost no KEYS; every step from the Paragon transformation on does.',
    ],
    connects: {
      product: 'Standard items stay in the game and can’t be sold. At the Paragon transformation the keyboard becomes a Metaplex Core NFT, minted with H2O.',
      prototype: 'Demo item in this browser.',
    },
    decisionRef: 'Design doc · Keyboard and forge',
  },
} satisfies Record<string, InfoEntry>
