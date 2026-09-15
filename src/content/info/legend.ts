import type { InfoEntry } from './types'

export const LEGEND_INFO = {
  'legend.page': {
    title: 'Satoshi’s Keyboard',
    chain: 'on-chain',
    what: 'The one keyboard Satoshi wrote Bitcoin on. There is exactly one, and it changes hands.',
    how: [
      'Any Primal Ancient Legendary keyboard plus 21,000,000 key (0.21 KEYS) takes it.',
      'The Primal Ancient Legendary transforms into Satoshi’s Keyboard. The next player who pays on a day the keeper has no shield takes it, and the previous keeper loses it completely.',
      'Even the keeper never counts the goal as finished.',
    ],
    connects: {
      product: 'A real NFT in the keeper’s wallet. A vault program holds the right to move it to the next payer.',
      prototype: 'Demo keepers and a demo claim; nothing is on chain.',
    },
    tradeoffs: ['Whoever loses it loses both the KEYS they paid and their Primal Ancient Legendary, and starts over.'],
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.handoff': {
    title: 'The handoff',
    chain: 'on-chain',
    what: 'How the keyboard moves from one keeper to the next.',
    how: [
      'Bring a Primal Ancient Legendary and 21,000,000 key on a day the keeper has no shield.',
      'The Primal Ancient Legendary is burned into Satoshi’s Keyboard; the paid KEYS go to the company’s for-sale stock.',
      'The KEYS price is symbolic. The real price is the burned Primal Ancient Legendary: every handoff destroys one.',
      'Why key: 21 million KEYS would be the entire supply, so the price is 21 million key, 0.21 KEYS.',
    ],
    connects: { product: 'Vault program: transfer right to whoever pays.', prototype: 'The claim runs in this browser; the boss fight is a cinematic, the payment decides.' },
    tradeoffs: ['Each handoff destroys a Primal Ancient Legendary.'],
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.shield': {
    title: 'The daily shield',
    chain: 'both',
    what: 'Keeping the keyboard takes skill, every day.',
    how: [
      'The keeper pays a 1 KEYS shield every day, taken from that day’s ranking reward.',
      'If the keeper earned a reward in any Craft KEYS lane, the shield is paid and the keyboard is safe until the next cutoff.',
      'If not, it can pass that day to a Primal Ancient Legendary owner who pays the price.',
      'KEYS bought on the market can’t pay the shield: on chain a seller can’t choose the buyer, and paying from the wallet would let money hold it forever.',
      'The shield KEYS go to the for-sale stock.',
    ],
    connects: {
      product: 'Deducted before the cutoff transfer; the rule is written into the code before the KEYS treasury is locked.',
      prototype: 'Any KEYS reward at a cutoff pays it, after the first reward’s account rent; a reward under 1 KEYS is taken whole (demo assumption). A new keeper starts unshielded. The demo keeper is vulnerable unless the presenter panel shields it.',
    },
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.keeper': {
    title: 'What the keeper gets',
    chain: 'both',
    what: 'Prestige, never power beyond 250x.',
    how: [
      'A unique look and animation.',
      'A permanent title seen on the leaderboards, in chat and in team lists: “Keeper No. 7”.',
      'A permanent on-chain record of its history.',
      'Vote weight.',
      'It gives 250x; nothing above that gives competitive power.',
    ],
    connects: { product: 'The title on the game server; the record on chain.', prototype: 'The title and the record show on this page and in the handoff cinematic.' },
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.record': {
    title: 'Every keeper, on record',
    chain: 'on-chain',
    what: 'The permanent history of Satoshi’s Keyboard: every keeper, in order.',
    how: [
      'Each line keeps the keeper’s number and name, how and when they took it, how long they held it, and the serial number of the Primal Ancient Legendary they burned.',
      'A new keeper adds a line; no line is ever removed.',
      'The number is the keeper’s permanent title, like “Keeper No. 7”.',
    ],
    connects: {
      product: 'A permanent on-chain record of the keyboard’s history.',
      prototype: 'A demo history before you arrived, fixed to the day you connected a wallet, plus every handoff you take part in.',
    },
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.vault': {
    title: 'The vault rule',
    chain: 'on-chain',
    what: 'Who can move the keyboard, and when that stops being changeable.',
    how: [
      'The NFT sits in the keeper’s wallet. The vault program holds the right to move it to whoever pays.',
      'In the free version the program can be updated. Once there is revenue it is audited and its update authority is removed; after that nobody, the company included, can change the rule or give the keyboard to someone else.',
      'The program is kept very small.',
    ],
    connects: { product: 'Solana vault program.', prototype: 'Not on chain.' },
    tradeoffs: ['Until the lock the rule rests on the company’s word; a stolen key could move the keyboard.'],
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.weight': {
    title: 'Its vote weight',
    chain: 'both',
    what: 'How much Satoshi’s Keyboard weighs in the player vote.',
    how: ['The forge KEYS of the burned Primal Ancient Legendary, plus the 0.21 KEYS handoff price.', 'So the keeper weighs almost exactly what that Primal Ancient Legendary weighed.'],
    connects: { product: 'Vote count.', prototype: 'Added to your weight on the vote page.' },
    decisionRef: 'Design doc · Design council and voting',
  },
} satisfies Record<string, InfoEntry>
