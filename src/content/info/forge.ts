import type { InfoEntry } from './types'

export const FORGE_INFO = {
  'forge.recipe': {
    title: 'Forge recipe',
    chain: 'both',
    what: 'gold + virtual $ + the same item (or a Copy Scroll) + a Boost Scroll = 100% success.',
    how: [
      'Without a Boost Scroll the chance of success drops. The odds are shown before every strike.',
      'On failure the item never burns. Only the materials and the costs are spent.',
      'Each + adds 0.1x. At the end of a band the keyboard transforms into the next tier instead.',
      'Standard’s 10 levels cost no KEYS. From the Paragon transformation on, every step also costs KEYS.',
    ],
    connects: {
      product: 'Game server for levels, odds, gold and virtual $. Each strike pays a network fee through Kora: in gold for gold-only steps, in key from the Paragon transformation on. Spent KEYS go to the company’s for-sale stock, not burned.',
      prototype: 'Demo odds without a Boost Scroll: Standard 90%, Paragon 75%, Ancient 60%, Legendary 50%, Ancient Legendary 40%, Primal 30%, transformations 50%. The first step costs 10 gold and $100, then 0.25% more each step. No network fee is charged here.',
    },
    decisionRef: 'Design doc · Keyboard and forge',
  },
  'forge.boost': {
    title: 'Boost Scroll',
    chain: 'both',
    what: 'Makes the strike certain.',
    how: ['One Boost Scroll turns the chance into 100%.', 'Boost and Copy Scrolls come from drops, quests, purchases and Scroll Packs. Playing earns them; the hurried buy them.'],
    connects: {
      product: 'In-game item; can be converted into a Core NFT with H2O.',
      prototype: 'The first forge kit gives 1 Boost Scroll and 3 Copy Scrolls (demo); Scroll Packs give more. The Boost switch starts on whenever you have one.',
    },
    decisionRef: 'Design doc · Keyboard and forge',
  },
  'forge.copy': {
    title: 'Same item or Copy Scroll',
    chain: 'both',
    what: 'Every strike needs an identical item, or a Copy Scroll in its place.',
    how: ['An identical item has the same tier and the same + level. It is used up.', 'A Copy Scroll stands in for the identical item.'],
    connects: { product: 'In-game items and scrolls.', prototype: 'Demo items in this browser.' },
    decisionRef: 'Design doc · Keyboard and forge',
  },
  'forge.chance': {
    title: 'Chance of success',
    chain: 'off-chain',
    what: 'How likely this strike is to succeed, shown before you strike.',
    how: [
      'A Boost Scroll makes it 100%.',
      'Without one, the chance depends on the tier, and transformations have a chance of their own.',
      'The verifiable dice roll a number from 0 to 9,999: at 90%, any roll below 9,000 succeeds.',
      'On failure the item never burns. Only the materials and the costs are spent.',
    ],
    connects: {
      product: 'Game server; the odds are public and every roll can be recomputed. The design doesn’t fix the numbers.',
      prototype: 'Demo odds without a Boost Scroll: Standard 90%, Paragon 75%, Ancient 60%, Legendary 50%, Ancient Legendary 40%, Primal 30%, transformations 50%.',
    },
    decisionRef: 'Design doc · Forge',
  },
  'forge.keys': {
    title: 'KEYS in the forge',
    chain: 'on-chain',
    what: 'From the Paragon transformation on, every step costs KEYS, a fixed ratio more than the step before.',
    how: [
      'There are 2,486 KEYS steps from the Paragon transformation to the Primal Ancient Legendary transformation; the ratio per step is very small.',
      'The same rule applies to the keyboard and the Master. A Primal Ancient Legendary keyboard needs a Primal Ancient Legendary Master, so the real cost is twice one curve.',
      'Target: a player always in the top two reaches Primal Ancient Legendary in about 317 days.',
      'Spent KEYS aren’t burned. They go to the company’s for-sale stock.',
      'KEYS spent on a keyboard’s forge become its governance weight.',
    ],
    connects: {
      product: 'On-chain KEYS transfer; the network fee is taken in key through Kora.',
      prototype: 'Demo curve: calibrated to 317 days at 90 KEYS a day. KEYS here are demo balances.',
    },
    decisionRef: 'Design doc · Forge; Open items (forge KEYS start and ratio)',
  },
  'forge.master': {
    title: 'Quantum Reforge Master',
    chain: 'both',
    what: 'The second progress bar. It caps every other item.',
    how: [
      'No item can be forged above the Master’s level, so you alternate: a step on the Master, then a step on the item.',
      'A Primal Ancient Legendary keyboard needs a Primal Ancient Legendary Master first.',
      'The Master is forged with the same recipe and the same KEYS curve.',
    ],
    connects: {
      product: 'In-game item until its Paragon transformation, then a Metaplex Core NFT. Tradable from Paragon on.',
      prototype: 'Your wallet comes with a Master at Standard +0 (demo). Here every transformation needs a Master of the new tier first.',
    },
    decisionRef: 'Design doc · Forge',
  },
  'forge.dice': {
    title: 'Verifiable forge dice',
    chain: 'off-chain',
    what: 'Nobody can choose the result, the company included.',
    how: [
      'Before any roll the company publishes the hash of its seed.',
      'Each roll mixes that seed with your seed and a nonce (HMAC-SHA256).',
      'The seed is revealed later, and anyone can recompute every roll made with it.',
      'Nothing is written on-chain, so it’s free. The seed record is published without gaps.',
    ],
    connects: {
      product: 'Server seed kept secret until reveal; the published record lets anyone check.',
      prototype: 'The demo server seed lives in this browser and is revealed every 20 rolls; the last 20 are kept. Recompute revealed rolls rechecks forge strikes and pack openings; LFK + and reforge use the same dice but aren’t listed. Presenter overrides are marked and skipped.',
    },
    decisionRef: 'Design doc · Forge',
  },
  'forge.transform': {
    title: 'Transformation',
    chain: 'both',
    what: 'At the end of a band no + is pressed; the item transforms into the next tier.',
    how: [
      'The transformation adds no leverage and the counter resets: Ancient +1 is 10.1x.',
      'A Primal Ancient Legendary keyboard is 250x and has no + levels.',
      'Silhouette stays; material and light change with the tier.',
    ],
    connects: { product: 'Game server; the Paragon transformation also mints a Core NFT.', prototype: 'Cinematic title card; demo costs.' },
    decisionRef: 'Design doc · Keyboard and forge; Visual direction',
  },
  'forge.nft': {
    title: 'Core NFT at Paragon',
    chain: 'on-chain',
    what: 'Keyboards and Masters become Metaplex Core NFTs at the Paragon transformation.',
    how: [
      'The mint and rent (~0.003 SOL) are paid through Kora. You pay the same value in H2O, which goes to the company.',
      'Season and serial number are given when the item first drops and carry over to the NFT.',
      'Standard items stay in the game: they don’t show in your wallet and can’t be sold.',
      'From Paragon on, keyboards and Masters trade freely: on the game’s marketplace for KEYS, with a commission to the for-sale stock, and royalty-free on Magic Eden or Tensor for SOL.',
    ],
    connects: {
      product: 'Metaplex Core NFT on Solana; Kora pays the network fee.',
      prototype: 'The mint address is generated locally. H2O cost: 0.003 SOL at the live SOL price, converted at a demo H2O price of $0.10, plus 5%, rounded up to 0.1 H2O, charged only if the transformation succeeds.',
    },
    tradeoffs: ['This H2O doesn’t return to the treasury.'],
    decisionRef: 'Design doc · Free version (items start in-game)',
  },
  'forge.hot': {
    title: 'Hot forge',
    chain: 'off-chain',
    what: 'Successful strikes in a row heat the forge.',
    how: ['The fire grows with every success and goes out on a failure.', 'Visual only: effects never change the odds.'],
    connects: { product: 'Client-side effect.', prototype: 'Counts your current run of successes.' },
    decisionRef: 'Presentation prototype · fun on every screen',
  },
} satisfies Record<string, InfoEntry>
