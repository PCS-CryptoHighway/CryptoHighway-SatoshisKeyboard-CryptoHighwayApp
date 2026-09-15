import type { InfoEntry } from './types'

export const ACCOUNT_INFO = {
  'wallet.page': {
    title: 'Your wallet',
    what: 'What your address holds on chain, and every transaction that touched it.',
    how: [
      'On chain: KEYS, H2O and NFTs (keyboards and Masters from Paragon up, and the cosmetics you convert).',
      'gold and virtual dollars are game balances on the game server, not in the wallet.',
      'Rewards from the daily cutoff land here within seconds.',
    ],
    connects: {
      product: 'A Solana address: token accounts for KEYS and H2O, NFTs and transactions you can open in any explorer or in Phantom.',
      prototype: 'A demo wallet kept in this browser. Addresses, signatures and confirm times are generated; nothing is on chain.',
    },
    decisionRef: 'Design doc · Free version (what lives on chain)',
  },
  'wallet.sol': {
    title: 'SOL: none needed',
    what: 'Your SOL balance stays at 0 and you can still do everything.',
    how: [
      'Network fees are paid in H2O: Kora signs as the fee payer and takes the fee in H2O.',
      'The KEYS token account rent of 0.00203928 SOL comes out of your first KEYS reward, once.',
    ],
    connects: { product: 'Kora fee payer on Solana.', prototype: 'Fees use the live SOL price, the demo H2O price of $0.10 and a demo 5% margin.' },
    decisionRef: 'Design doc · Free version (fees)',
  },
  'wallet.rent': {
    title: 'Token account rent',
    what: 'Solana needs a token account before an address can hold KEYS.',
    how: [
      'Opening it costs 0.00203928 SOL of rent.',
      'It is taken from your first KEYS reward, converted at the KEYS price, and never again.',
      'Every reward after the first arrives in full.',
    ],
    connects: { product: 'Token account opened with the first reward transfer.', prototype: 'Converted at a demo KEYS price of $1 and the live SOL price.' },
    decisionRef: 'Design doc · Free version (first reward pays the rent)',
  },
  'wallet.nfts': {
    title: 'NFTs',
    what: 'Items that became NFTs and now sit in your wallet.',
    how: [
      'Keyboards and Masters become NFTs when they transform into Paragon; the mint is paid in H2O.',
      'Items without tiers, such as cosmetics, become NFTs only when you convert them, also for H2O.',
      'Everything below Paragon stays in the game, and no item ever burns.',
    ],
    connects: { product: 'Solana NFTs; the H2O goes to the company.', prototype: 'Demo mint addresses; the cost uses the live SOL price, a 0.003 SOL mint and a demo 5% margin.' },
    decisionRef: 'Design doc · Items and NFTs',
  },
  'wallet.activity': {
    title: 'Activity',
    what: 'Every transaction for this address, newest first, with its signature.',
    how: [
      'Cutoff rewards: the server signs the winner list, then the treasury program sends the transfers.',
      'NFT mints and conversions show the H2O they cost.',
      'Confirm time is how long the transaction took to land.',
    ],
    connects: { product: 'Solana transaction signatures, visible in any explorer.', prototype: 'Demo signatures and confirm times between 0.4 and 2 s.' },
    decisionRef: 'Design doc · Architecture (who decides the winners)',
  },

  'profile.page': {
    title: 'Profile',
    what: 'Your trading record, built from closed trades only.',
    how: [
      'Open positions never appear, so nobody can copy a trade that is still running.',
      'Every number comes from signed trade records.',
      'Play and Craft can be viewed together or apart.',
    ],
    connects: { product: 'Game server, from signed trade records.', prototype: 'Your trades in this browser.' },
    decisionRef: 'Design doc · AI agent and social (profile and PnL card)',
  },
  'profile.chart': {
    title: 'PnL history',
    what: 'Your cumulative net PnL, one step per closed trade.',
    how: ['Net means after every cost: fees, price impact, slippage and borrow.', 'The dashed line is zero.'],
    connects: { product: 'Game server.', prototype: 'Your trades in this browser.' },
    decisionRef: 'Design doc · AI agent and social (profile and PnL card)',
  },
  'profile.card': {
    title: 'Verifiable PnL card',
    what: 'A card you can share where every number can be checked.',
    how: [
      'Each trade is signed with your session key the moment it closes.',
      'Verify recomputes every signature right here.',
      'Change a single number and its signature fails. Try it.',
      'Only closed trades are on the card.',
    ],
    connects: { product: 'Session key signatures; winners’ records open to everyone after each cutoff.', prototype: 'Signed with a demo session secret in this browser.' },
    decisionRef: 'Design doc · AI agent and social (profile and PnL card)',
  },

  'transparency.page': {
    title: 'Transparency panel',
    what: 'A public page that turns “every day we buy back at $1 with the announced budget” into something anyone can check.',
    how: [
      'Live: the buyback reserve, today’s buyback, KEYS for sale, the KEYS and H2O treasuries, referral fee revenue and KEYS locked for voting.',
      'Every figure points to its on-chain address.',
      'Weak days stay visible, including the days the budget did not cover the buyback.',
    ],
    connects: { product: 'Read directly from Solana accounts.', prototype: 'Demo figures from a seeded model and demo addresses.' },
    tradeoffs: ['The company’s weak days are visible to everyone.'],
    decisionRef: 'Design doc · KEYS distribution and buyback (transparency panel)',
  },
  'transparency.buyback': {
    title: 'Daily buyback',
    what: 'Every day the company buys back as many KEYS as it distributed, at 1 USDT each.',
    how: [
      'The buy side is the company’s 1 USDT order on the KEYS market.',
      'At the same price, whoever placed first sells first, the company included.',
      'The budget is announced every day.',
      'The sentence is “every day we buy back at $1 with the announced budget”, never “the $1 floor is guaranteed”.',
    ],
    connects: { product: 'The KEYS/USDC order book on OpenBook v2.', prototype: 'A seeded fill curve across the UTC day.' },
    tradeoffs: ['On a day revenue does not cover the buyback, part of the distributed KEYS cannot be bought back and stays in circulation.'],
    decisionRef: 'Design doc · KEYS distribution and buyback',
  },
  'transparency.reserve': {
    title: 'Buyback reserve',
    what: 'USDC waiting to buy back KEYS.',
    how: ['Filled by H2O sales, referral fees and the platform fee.', 'Spent on the daily buyback at 1 USDT per KEYS.', 'It is not deposited in any protocol.'],
    connects: { product: 'A company wallet on Solana, shown by address.', prototype: 'Demo figure: today’s unspent budget plus today’s revenue so far.' },
    tradeoffs: ['It earns no interest, and it carries no smart contract risk.'],
    decisionRef: 'Design doc · KEYS distribution and buyback',
  },
  'transparency.stock': {
    title: 'KEYS for sale',
    what: 'The game’s own stock of KEYS for sale.',
    how: [
      'KEYS spent on KEYS packs go into this stock.',
      'The 85% sell-back on KEYS packs is paid from this stock, so no KEYS leave the treasury.',
      'The company’s sell orders wait in the same queue as players’ orders.',
    ],
    connects: { product: 'The KEYS market order book.', prototype: 'Demo figure.' },
    decisionRef: 'Design doc · Packs and the KEYS market',
  },
  'transparency.treasuries': {
    title: 'KEYS and H2O treasuries',
    what: 'The programs that hold the reward supply.',
    how: [
      'The KEYS treasury holds the 21 million KEYS and pays 625 per Craft lane at every cutoff.',
      'The H2O treasury sells H2O and pays the H2O rewards; H2O spent on H2O packs returns to it.',
    ],
    connects: { product: 'Treasury programs, locked at launch.', prototype: 'Demo figures: 1,875 KEYS a day since a demo launch.' },
    decisionRef: 'Design doc · KEYS distribution and buyback',
  },
  'transparency.referral': {
    title: 'Referral fee revenue',
    what: 'What the game earns when players trade KEYS and H2O inside it.',
    how: [
      'Trades run through the Jupiter Plugin embedded in the game, with the wallet you already connected.',
      'The game’s referral fee is between 50 and 255 basis points; Jupiter keeps 20% of it.',
      'It is new revenue for the buyback budget.',
    ],
    connects: { product: 'Jupiter Plugin referral account.', prototype: 'Demo figure.' },
    tradeoffs: ['Real money moving on the game screen can blur the feeling that the game has no real-money trading.'],
    decisionRef: 'Design doc · Jupiter in the game',
  },
  'transparency.locked': {
    title: 'KEYS locked for voting',
    what: 'KEYS that players locked to vote.',
    how: ['The vote unit is KEYS.', 'The company does not vote.'],
    connects: { product: 'Vote lock program.', prototype: 'Demo figure.' },
    decisionRef: 'Design doc · Community (council and voting)',
  },
  'transparency.history': {
    title: 'Last 30 days',
    what: 'Each bar is one day’s buyback budget against the 1,875 USDT it needed.',
    how: [
      'Dashed line: the need, equal to the KEYS distributed that day.',
      'Ember bars: weak days, when the budget fell short and the difference stayed in circulation.',
      'Tap a bar for its breakdown.',
    ],
    connects: { product: 'Daily records from the reserve wallet and the KEYS market.', prototype: 'Seeded demo days.' },
    tradeoffs: ['Weak days are never hidden.'],
    decisionRef: 'Design doc · KEYS distribution and buyback (transparency panel)',
  },
  'transparency.emission': {
    title: 'Emission and buyback load',
    what: 'How many KEYS go out, and what buying them back costs.',
    how: [
      'Three Craft lanes (trade PnL average, account % and team) pay 625 KEYS each: at least 1,875 KEYS a day.',
      '684,375 KEYS a year, so the 21 million last about 31 years (11,200 days).',
      'Buyback load at 1 USDT: 1,875 USDT a day, 56,250 a month, 684,375 a year.',
      'Weekly, monthly and season rewards come on top.',
    ],
    connects: { product: 'KEYS treasury program and the daily buyback.', prototype: 'The design doc’s figures.' },
    tradeoffs: ['The buyback load grows with distribution, so revenue has to keep up.'],
    decisionRef: 'Design doc · Emission and buyback load',
  },
  'transparency.addresses': {
    title: 'On-chain addresses',
    what: 'Every figure on this page points to the account it is read from.',
    how: ['Anyone can open the address in a Solana explorer and compare.'],
    connects: { product: 'Solana accounts.', prototype: 'Demo addresses that do not exist on chain.' },
    decisionRef: 'Design doc · KEYS distribution and buyback (transparency panel)',
  },
} satisfies Record<string, InfoEntry>
