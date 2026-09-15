import type { InfoEntry } from './types'

export const INVENTORY_INFO = {
  'inventory.serial': {
    title: 'Season and serial number',
    what: '“Season 1, No. 7”: given when an item first drops, and carried into its NFT.',
    how: ['Early and low numbers carry a premium.', 'The number never changes when the item changes hands.'],
    connects: { product: 'Recorded by the game server at the first drop, written into the NFT on conversion.', prototype: 'Demo numbering in this browser.' },
    decisionRef: 'Design doc · Collector value on normal keyboards',
  },
  'inventory.history': {
    title: 'Item history',
    what: 'Seasons won, best rank and total positions pass to the new owner when the item is sold.',
    how: [
      'The StatTrak lesson: the premium comes from the counter existing, not from a big number.',
      'Stats that can be pumped barely move the price; verifiable achievements that can’t be stacked, like “Won Season 3”, do.',
      'The record puts those achievements first.',
    ],
    connects: { product: 'Recorded by the game server and carried with the NFT.', prototype: 'Positions are counted from your trades here.' },
    decisionRef: 'Design doc · Collector value on normal keyboards',
  },
  'inventory.weight': {
    title: 'Governance weight',
    what: 'An item’s voting weight equals the KEYS spent on its forge.',
    how: ['It grows exponentially with the tier, one more reason to forge.', 'KEYS locked for a vote add one to one and come back when the vote ends.'],
    connects: { product: 'Counted from on-chain forge spending.', prototype: 'Counted from demo forge spending.' },
    decisionRef: 'Design doc · Design council and voting',
  },
  'inventory.nft': {
    title: 'In-game item or Core NFT',
    what: 'Items start in the game. Some become Metaplex Core NFTs.',
    how: [
      'Keyboards and Masters convert at their Paragon transformation.',
      'Cosmetics, badges, frames, profile pictures, scrolls and season NFTs convert whenever you choose, paid in H2O.',
      'Standard and unconverted items don’t show in your wallet, can’t be sold on a market and can’t be collateral.',
    ],
    connects: {
      product: 'Mint and rent (~0.003 SOL) paid through Kora; the H2O equivalent goes to the company.',
      prototype: 'H2O cost uses the live SOL price and a demo H2O price of $0.10. The mint address is generated locally.',
    },
    tradeoffs: ['Converting a cheap badge can cost more than it seems worth.'],
    decisionRef: 'Design doc · Free version (items start in-game)',
  },
  'inventory.slots': {
    title: 'Equipment slots',
    what: 'The system supports any number of slots; only filled ones are shown.',
    how: ['A locked, empty slot reads like something missing, so it isn’t drawn.', 'The waterblock is the first piece of equipment and arrives with the first content update.'],
    connects: { product: 'Game server item model.', prototype: 'Keyboards and the Master are shown; nothing empty is drawn.' },
    decisionRef: 'Design doc · Forge',
  },
  'inventory.cosmetics': {
    title: 'Cosmetics',
    what: 'Keyboard looks, animations, badges, frames and profile pictures.',
    how: [
      'From Play module leaderboards, packs, KEYS, the cosmetic vote and Daily Streak milestones.',
      'A season champion designs a cosmetic for the next season; it carries their name.',
      'Cosmetics give no competitive power.',
    ],
    connects: { product: 'In-game items; Core NFTs on conversion.', prototype: 'Demo catalog of 20 items in four rarities.' },
    decisionRef: 'Design doc · NFTs, items and cosmetics',
  },
} satisfies Record<string, InfoEntry>
