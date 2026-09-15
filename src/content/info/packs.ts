import type { InfoEntry } from './types'

export const PACKS_INFO = {
  'packs.odds': {
    title: 'Public odds',
    chain: 'both',
    what: 'Every pack lists exactly what it can hold and how likely each result is.',
    how: [
      'Odds are shown before you buy and add up to 100%.',
      'Scroll packs and cosmetic packs open with verifiable randomness: nobody can pick the result.',
      'Every opening has a chain fee, taken in the pack’s currency.',
    ],
    connects: {
      product: 'On-chain verifiable randomness, as in Jupiter Gacha. Results are checkable by anyone.',
      prototype: 'Commit-reveal dice in this browser, shared with the forge. A cosmetic pack takes a second roll to pick one of the five cosmetics in its rarity. A presenter override forces a result and marks it. Prices, odds and fees are demo values.',
    },
    decisionRef: 'Design doc · Packs',
  },
  'packs.buyback': {
    title: '85% sell-back',
    chain: 'both',
    what: 'An item from a pack can be sold back to the game for 85% of the pack price.',
    how: [
      'Only at the moment of opening: once you keep the item, the offer is gone.',
      'Only for pack items. Drops can’t be cashed.',
      'So bad luck costs at most 15% of the pack price.',
    ],
    connects: {
      product: 'gold packs pay back gold. KEYS packs are priced in key: spent key go to the for-sale stock and the 85% is paid in key from that stock, never from the treasury. H2O packs return H2O to the treasury and pay back from treasury H2O.',
      prototype: 'Demo balances.',
    },
    tradeoffs: ['With sell-backs, a pack’s net revenue can fall to 15% of its price.', 'Players who farm gold for free open gold packs for free.'],
    decisionRef: 'Design doc · Packs',
  },
  'packs.currency': {
    title: 'Pack currencies',
    chain: 'both',
    what: 'Packs are bought with gold, H2O or KEYS.',
    how: ['Each currency has its own price, sell-back and chain fee.', 'KEYS packs are priced in key; 1 KEYS is 100 million key.'],
    connects: {
      product: 'gold off-chain; H2O and KEYS on-chain SPL tokens.',
      prototype: 'Demo prices.',
    },
    tradeoffs: ['A KEYS pack’s dollar value moves with the KEYS price.', 'A new player without KEYS can’t open KEYS packs.'],
    decisionRef: 'Design doc · Packs',
  },
  'packs.gift': {
    title: 'Gift pack',
    chain: 'both',
    what: 'One Cosmetic Pack is free, once.',
    how: ['It opens like any pack, with no price and no chain fee, and sells back like a 200-gold pack: 170 gold.'],
    connects: { product: 'A new player’s first 30 minutes include a pack opening. The design doesn’t say that pack is free.', prototype: 'A free gift pack, valued at a demo 200 gold.' },
    decisionRef: 'Design doc · First release (first 30 minutes); prototype plan (free pack)',
  },
} satisfies Record<string, InfoEntry>
