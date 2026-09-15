import type { InfoEntry } from './types'

export const GROWTH_INFO = {
  'trial.path': {
    title: 'Your first 30 minutes',
    chain: 'off-chain',
    what: 'Every minute of the trial has a hook, one system at a time.',
    how: [
      'Trial Paragon at minute 0, Ancient at 10, Legendary at 20.',
      'In between: the Arcade result, the first forge, a starter pack, the terminal, a quick Merge Fall, a PvP duel, Laser Focus Again, a taste of Craft, manipulation mode, the battle royale lobby, the countdown to the cutoff and Satoshi’s Keyboard.',
      'At minute 30 the trial keyboards turn to embers and flow back to the forge.',
    ],
    connects: {
      product: 'Game server, off-chain.',
      prototype: 'Runs on the game clock; the presenter panel jumps to 15 set moments from 0:00 to 29:30 and skips ahead 1 minute, 10 minutes or an hour.',
    },
    tradeoffs: ['A new player still enters Craft with a Standard keyboard, at most 2x.'],
    decisionRef: 'Design doc · First release (trial keyboards)',
  },
  'trial.unlock': {
    title: 'A trial keyboard unlocks',
    chain: 'off-chain',
    what: 'A borrowed keyboard for the rest of your first 30 minutes.',
    how: [
      'Valid only in Play modules.',
      'Not an NFT: it can’t be traded or forged.',
      'It doesn’t count in Craft’s KEYS lanes, because the forge cost is the defense against fake accounts.',
    ],
    connects: { product: 'Game server, off-chain.', prototype: 'Trial Ancient +150 (25x) and trial Legendary +250 (50x), the top of their bands.' },
    decisionRef: 'Design doc · First release (trial keyboards)',
  },
  'trial.end': {
    title: 'The trial ends',
    chain: 'off-chain',
    what: 'At minute 30 every trial keyboard goes back to the forge.',
    how: ['Open positions on them close at the market price.', 'Your own keyboards stay exactly as they are.', '“Want them back? Forge them.”'],
    connects: { product: 'Game server, off-chain.', prototype: 'Game clock in this browser.' },
    decisionRef: 'Design doc · First release (trial keyboards)',
  },
  'streak.page': {
    title: 'Daily Streak',
    chain: 'off-chain',
    what: 'One streak across the whole game.',
    how: [
      'Opening one position a day keeps it. Winning isn’t required.',
      'The daily gold grows with the streak.',
      'Milestones such as day 7, 30 and 100 add a streak cosmetic and a badge.',
      'The same streak decides the council seats.',
      'Days roll over at 00:00 UTC.',
    ],
    connects: {
      product: 'Game server. gold is off-chain, so the streak touches neither KEYS emission nor the H2O treasury.',
      prototype: 'Stored in this browser. A terminal position (Play or Craft) or an Arcade entry keeps it; positions in manipulation mode, LFA and PvP Arena don’t count yet.',
    },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'streak.gold': {
    title: 'Daily streak gold',
    chain: 'off-chain',
    what: 'gold paid the first time you open a position each day.',
    how: ['Day 1: 10 gold, then 2 more each day, up to 60 gold a day (demo amounts).', 'Breaking the streak starts again at day 1.'],
    connects: { product: 'Game server, off-chain; the amounts can always be tuned.', prototype: 'Demo amounts; the design leaves them open.' },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'streak.milestones': {
    title: 'Streak milestones',
    chain: 'both',
    what: 'Cosmetics and badges you can only get by showing up.',
    how: ['Milestones such as day 7, 30 and 100 each give a streak cosmetic and a badge.', 'They start as in-game items; you can turn them into NFTs for H2O.'],
    connects: { product: 'Game server, then Core NFTs on request.', prototype: 'Days 7, 30 and 100 and the item names are demo values.' },
    decisionRef: 'Design doc · NFTs, items and cosmetics',
  },
  'quests.page': {
    title: 'Quests',
    chain: 'off-chain',
    what: 'The gold faucet, and a tutorial hidden in progress.',
    how: [
      'Examples from the design: close your first 10 positions, three profitable days in a row, do your first forge.',
      'Claim the gold when the bar fills.',
    ],
    connects: {
      product: 'Game server, off-chain.',
      prototype: 'Demo gold amounts, 30 to 120 gold; three demo quests join the design’s three: open a pack, close a Craft trade, keep a 3-day streak.',
    },
    decisionRef: 'Design doc · First release',
  },
  'week.page': {
    title: 'The first seven days',
    chain: 'off-chain',
    what: 'One system a day, so nothing piles up and there is always a reason to come back.',
    how: ['The design’s example order: day 1 first position, day 2 forge, day 3 Craft, day 4 a leaderboard reward.', 'Everything stays open; the order only guides.'],
    connects: { product: 'Game server, off-chain.', prototype: 'Checked against your own progress.' },
    decisionRef: 'Design doc · First release',
  },
  'invite.page': {
    title: 'Invites',
    chain: 'off-chain',
    what: 'Bring a friend; you both earn gold.',
    how: ['The reward is born when the invited player actually starts playing, not when they sign up.', 'A bot that never plays earns nothing.'],
    connects: {
      product: 'Game server, off-chain.',
      prototype: 'Demo friends sign up after 6 seconds and start playing after 14; then you both get 100 gold (demo amount).',
    },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'gift.page': {
    title: 'Gift H2O',
    chain: 'both',
    what: 'Send H2O to a friend who has no wallet yet.',
    how: [
      'From your own wallet with Jupiter Send, as a link or a QR code.',
      'Your friend claims it in Jupiter Mobile, which creates their wallet, and enters the game with it. Invite gold still comes when they start playing.',
      'If nobody claims it, it returns to you when it expires. No fee apart from the network fee, taken in H2O.',
    ],
    connects: {
      product: 'Jupiter Send, on-chain; Kora pays the SOL network fee and takes it in H2O. The invite gold that follows is off-chain.',
      prototype: 'A demo link and QR; nothing is sent, and the expiry is a demo 72 hours.',
    },
    tradeoffs: ['Claiming works only in Jupiter Mobile.'],
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'gift.code': {
    title: 'The code is the key',
    chain: 'on-chain',
    what: 'Whoever holds the invite code holds the H2O.',
    how: ['The code works like a private key.', 'If someone else gets it, the H2O is gone.', 'Until it’s claimed you can take it back.'],
    connects: { product: 'Jupiter Send invite code; the H2O it unlocks sits on-chain.', prototype: 'A demo code.' },
    tradeoffs: ['A leaked code can’t be undone once it’s claimed.'],
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'notify.page': {
    title: 'Notifications',
    chain: 'off-chain',
    what: 'Three moments only.',
    how: ['When liquidation is getting close.', 'When the daily rewards land.', 'When you drop out of the top 100.', 'Web push, on mobile too.'],
    connects: {
      product: 'Web push from the game server, off-chain.',
      prototype:
        'Shown in the bell whatever the switch says; the switch asks nothing of your browser. The liquidation warning comes once the price has covered three quarters of the way, for terminal positions only (demo rule); the top-100 alert watches Craft’s two individual lanes.',
    },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
} satisfies Record<string, InfoEntry>
