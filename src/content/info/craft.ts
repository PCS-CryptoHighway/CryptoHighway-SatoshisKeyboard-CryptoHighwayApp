import type { InfoEntry } from './types'

export const CRAFT_INFO = {
  'craft.mode': {
    title: 'Play or Craft',
    what: 'The same gameplay in two modes. The difference is cost, reward and audience.',
    how: [
      'Play: 1 gold per 1x of leverage. Rewards are H2O, gold and cosmetic NFTs, never KEYS. Open, social, fun.',
      'Craft: 1 gold + 1 H2O per 1x. The reward is KEYS, and Craft’s cryptomarket is the only place KEYS come from.',
      'Moving into Craft darkens the screen, simplifies the interface and cuts the social noise.',
    ],
    connects: { product: 'Game server; Craft batteries are an on-chain H2O transaction.', prototype: 'Demo balances; the virtual $ balance is shared by both modes.' },
    decisionRef: 'Design doc · Modes and modules',
  },
  'craft.battery': {
    title: 'Craft battery',
    what: 'One Craft battery opens one Craft position.',
    how: [
      'Cost: leverage × 1 gold + leverage × 1 H2O.',
      'The H2O goes back to the treasury in one on-chain transaction; opening the position afterwards is instant.',
      'Play batteries and Craft batteries are kept apart.',
    ],
    connects: { product: 'Treasury program receives the H2O on-chain.', prototype: 'Demo balances.' },
    decisionRef: 'Design doc · Battery',
  },
  'craft.fee': {
    title: 'Network fee in H2O',
    what: 'You never need SOL. The company pays the Solana fee through Kora and takes the same value from the transaction’s own currency.',
    how: [
      'Craft battery and gift H2O: the fee comes out in H2O.',
      'Forge after Paragon, marketplace, KEYS listing and vote lock: in key.',
      'The amount is the live price plus a small margin. Each confirmation screen shows it on its own line.',
    ],
    connects: { product: 'Kora fee payer; KEYS and H2O prices from Jupiter.', prototype: 'Demo fee from the live SOL price and a $0.10 H2O price.' },
    tradeoffs: ['H2O taken as fees goes to the company, not the treasury, and selling it for SOL adds sell pressure.'],
    decisionRef: 'Design doc · Architecture (network fee)',
  },
  'craft.trial': {
    title: 'Trial keyboards stay in Play',
    what: 'Trial keyboards can’t open Craft positions and don’t count in the KEYS lanes.',
    how: ['The forge cost is the sybil defense: a new account opens at most 2x with a Standard keyboard.', 'Thousands of fake accounts would mean thousands of forges.'],
    connects: { product: 'Game server rule.', prototype: 'Blocked in the order panel.' },
    decisionRef: 'Design doc · Keyboard and forge; First release',
  },
  'craft.lanes': {
    title: 'Craft KEYS lanes',
    what: 'Three daily KEYS lanes, each paying 625 KEYS to its own top 100.',
    how: [
      'Trade PnL average: the average percent of your Craft trades.',
      'Account %: your Craft PnL for the day as a percent of your account.',
      'Team: the average of your team’s best five members at the end of the day.',
      'Reward = 625 ÷ (H100 × rank): #1 ~120.5, #10 ~12.05, #100 ~1.2 KEYS.',
      'No minimum trade count. Only Craft cryptomarket trades count; Arcade, the manipulation mode and events don’t.',
    ],
    connects: { product: 'Game server computes the winners; the KEYS treasury program pays what the code allows.', prototype: '1,500 demo players computed in a Web Worker. Closed trades count.' },
    tradeoffs: ['One lucky high-leverage position can take the day and its KEYS.'],
    decisionRef: 'Design doc · Leaderboards and rewards; KEYS distribution',
  },
  'craft.team': {
    title: 'Team lane',
    what: 'The team’s score is the average of its best five members, chosen at the end of the day.',
    how: [
      'The team’s KEYS are split among those five by contribution.',
      'A member with a negative contribution gets nothing.',
      'Member performance here is their Craft account % for the day.',
    ],
    connects: { product: 'Game server.', prototype: 'You are placed in a demo team; members are demo players.' },
    tradeoffs: ['Because the five are chosen after the day ends, crowded teams can count the day’s luckiest players and win more often.'],
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'craft.ghost': {
    title: 'The rival just above you',
    what: 'The player one rank above you, shown as a ghost.',
    how: ['The gap tells you what it takes to pass them.', 'A pulse beats when the gap gets thin. Effects never change the rules.'],
    connects: { product: 'Live leaderboard.', prototype: 'Demo players.' },
    decisionRef: 'Presentation prototype · Craft has no noise, only tension',
  },
  'craft.privacy': {
    title: 'Craft privacy',
    what: 'You can hide your live positions and turn off copying.',
    how: [
      'Privacy only lasts while a position is open.',
      'Reward winners’ signed trade records open to everyone right after each cutoff.',
      'Your profile shows closed trades only.',
    ],
    connects: { product: 'Game server visibility rules.', prototype: 'Stored in this browser.' },
    decisionRef: 'Design doc · Modes and modules; Leaderboards',
  },
  'craft.cutoff': {
    title: 'Cutoff',
    what: 'Every day at 00:00 UTC the boards freeze and rewards go out.',
    how: [
      'Rewards follow the rank at the cutoff and land in the winner’s wallet within seconds: Solana confirms in 400 ms to a few seconds.',
      'Weekly and monthly rewards are paid at their cutoffs; season KEYS wait 7 days for disputes.',
      'The first KEYS reward opens a token account; its ~0.002 SOL rent comes out of that reward.',
    ],
    connects: { product: 'Server signs the winner list; the treasury program sends the transfers.', prototype: 'Demo transfers; the presenter can run a cutoff now.' },
    tradeoffs: ['Hundreds of transfers a day. The rent can eat most of a symbolic reward at the bottom ranks.'],
    decisionRef: 'Design doc · Free version (rewards straight to wallets)',
  },
  'token.card': {
    title: 'Token report card',
    what: 'Facts about the token behind the market, next to every market.',
    how: [
      'Mint and freeze authority: off or on.',
      'Top holders’ share, organic buyers, organic score (0–100, bot trades filtered) and Jupiter verification.',
      'Information only: it doesn’t filter markets. You learn to spot scam tokens while you play.',
    ],
    connects: { product: 'Jupiter Tokens API.', prototype: 'Demo values.' },
    decisionRef: 'Design doc · Architecture (token report card)',
  },
} satisfies Record<string, InfoEntry>
