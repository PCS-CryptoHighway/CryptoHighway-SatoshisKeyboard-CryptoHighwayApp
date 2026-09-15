import type { InfoEntry } from './types'

export const MERGE_FALL_INFO = {
  'mf.page': {
    title: 'Merge Fall',
    chain: 'off-chain',
    what: 'Falling keycaps merge up the seven keyboard tiers. A Play module.',
    how: [
      'Two keycaps of the same tier that touch become one keycap of the next tier: Standard, Paragon, Ancient, Legendary, Ancient Legendary, Primal, Primal Ancient Legendary.',
      'The birth of a Primal Ancient Legendary keycap gets a big celebration.',
      'The box is 6 keycaps wide and 9 high. When a keycap no longer fits, the box overflows and the game ends.',
      'Fall speed follows BTC’s live 1-minute volatility: slow when the market is calm, fast when it moves.',
      '← and → move, ↓ falls faster, Space drops at once. On a phone, tap a column.',
    ],
    connects: {
      product: 'Game server checks the game; Binance price for the speed.',
      prototype: 'Runs in your browser. The speed reads the Binance price, or its simulation when the stream doesn’t answer.',
    },
    tradeoffs: ['A volatile market makes the game harder for everyone at once.'],
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.merge': {
    title: 'Merging',
    chain: 'off-chain',
    what: 'Two of a tier touch, one of the next tier stays.',
    how: [
      'A landing keycap checks below first, then left, right and above.',
      'The merged keycap stays where the moving one was, then falls if there is room below.',
      'Every keycap that moves is checked again, so one drop can set off a chain.',
      'Primal Ancient Legendary is the top tier: two of them just stay side by side.',
    ],
    connects: { product: 'Game server.', prototype: 'The same rules run in your browser.' },
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.next': {
    title: 'Next keycap',
    chain: 'off-chain',
    what: 'The keycap that falls after the one in play.',
    how: [
      'New keycaps fall as Standard 46%, Paragon 30%, Ancient 17% or Legendary 7% (demo odds).',
      'Ancient Legendary and higher come from merges.',
      'Each game deals its own seeded order; you can’t choose the next keycap.',
    ],
    connects: { product: 'Game server deals the keycaps.', prototype: 'Seeded in your browser; the presenter can serve two Primal keycaps next.' },
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.speed': {
    title: 'Fall speed',
    chain: 'off-chain',
    what: 'BTC’s last minute sets how fast keycaps fall.',
    how: [
      'Range = (highest − lowest) ÷ last price over the last 60 seconds.',
      'One row takes 760 ms ÷ (1 + 10 × range in %), between 160 and 760 ms.',
      'A calm 0.02% minute: about 0.63 seconds a row. A 0.3% minute: 0.19 seconds.',
    ],
    connects: {
      product: 'Binance’s live stream.',
      prototype: 'The live price, sampled every second from when you open the page, so the first minute starts calm. The presenter’s spike adds 0.35 points to the range for 30 seconds.',
    },
    tradeoffs: ['During a crash the box fills fastest, exactly when traders are busiest.'],
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.score': {
    title: 'Score',
    chain: 'off-chain',
    what: 'Every merge pays for the tier it makes.',
    how: [
      'Making a tier pays 20 points for Paragon and three times more for each tier above: Ancient 60, Legendary 180, Ancient Legendary 540, Primal 1,620, Primal Ancient Legendary 4,860.',
      'Merges set off by one drop multiply: the second pays 1.5x, the third 2x, and so on.',
      'Gold at the end: 1 per 400 points, up to 25 a game (demo values).',
    ],
    connects: { product: 'Game server.', prototype: 'Demo values.' },
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.drops': {
    title: 'Cosmetic drops',
    chain: 'both',
    what: 'Big merges can drop cosmetics.',
    how: [
      'A merge that makes Ancient or higher can drop one: 2% for Ancient, 5% Legendary, 12% Ancient Legendary, 25% Primal, 60% Primal Ancient Legendary (demo).',
      'Higher tiers roll rarer cosmetics.',
      'Your first merge that makes Ancient or higher always drops one (demo rule).',
      'Drops land in your inventory as in-game items; converting one to an NFT costs H2O.',
    ],
    connects: { product: 'Game server rolls the drops.', prototype: 'Seeded rolls; the cosmetics are the same set packs use.' },
    decisionRef: 'Design doc · NFTs, items and cosmetics',
  },
  'mf.pal': {
    title: 'Primal Ancient Legendary',
    chain: 'off-chain',
    what: 'The top keycap.',
    how: ['Two Primal keycaps touching make one.', 'It pays 4,860 points before the chain multiplier and has a 60% cosmetic drop chance.', 'It can’t merge further and stays in the box.'],
    connects: { product: 'Game server.', prototype: 'The presenter can serve two Primal keycaps to show it.' },
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
  'mf.board': {
    title: 'Merge Fall board',
    chain: 'both',
    what: 'Today’s best Merge Fall score.',
    how: [
      'Your best game of the day.',
      'Resets at the daily cutoff.',
      'Pays H2O and gold to the top 100 on the 1/rank curve, plus cosmetics, like every Play module. No KEYS.',
      'Keyboards don’t play a part.',
    ],
    connects: {
      product: 'Game server; H2O from the H2O treasury program.',
      prototype: 'Demo pools: 400 H2O and 250 gold a day; demo players. The cutoff pays H2O and gold only; board cosmetics aren’t simulated.',
    },
    decisionRef: 'Design doc · Modes and modules (Merge Fall)',
  },
} satisfies Record<string, InfoEntry>
