import type { InfoEntry } from './types'

export const LEGEND_INFO = {
  'legend.page': {
    title: 'Satoshi’s Keyboard',
    what: 'The one keyboard Satoshi wrote Bitcoin on. There is exactly one, and it changes hands.',
    how: [
      'Any Primal Ancient Legendary keyboard plus 21,000,000 key (0.21 KEYS) takes it.',
      'The PAL transforms into Satoshi’s Keyboard. Whoever pays next takes it, and the previous keeper loses it completely.',
      'Even the keeper never counts the goal as finished.',
    ],
    connects: {
      product: 'A real NFT in the keeper’s wallet. A vault program holds the right to move it to the next payer.',
      prototype: 'Demo keepers and a demo claim; nothing is on chain.',
    },
    tradeoffs: ['Whoever loses it loses both the KEYS they paid and their PAL, and starts over.'],
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.handoff': {
    title: 'The handoff',
    what: 'How the keyboard moves from one keeper to the next.',
    how: [
      'Bring a Primal Ancient Legendary and 21,000,000 key on a day the keeper has no shield.',
      'The PAL is burned into Satoshi’s Keyboard; the paid KEYS go to the game’s for-sale stock.',
      'The KEYS price is symbolic. The real price is the burned PAL: every handoff destroys one.',
      'Why key: 21 million KEYS would be the entire supply, so the price is 21 million key, 0.21 KEYS.',
    ],
    connects: { product: 'Vault program: transfer right to whoever pays.', prototype: 'The claim runs in this browser; the boss fight is a cinematic, the payment decides.' },
    tradeoffs: ['Each handoff burns a PAL.'],
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.shield': {
    title: 'The daily shield',
    what: 'Keeping the keyboard takes skill, every day.',
    how: [
      'The keeper pays a 1 KEYS shield every day, taken from that day’s ranking reward.',
      'If the keeper earned a reward in any Craft KEYS lane, the shield is paid and the keyboard is safe until the next cutoff.',
      'If not, it can pass that day to a PAL owner who pays the price.',
      'KEYS bought on the market can’t pay the shield: on chain a seller can’t choose the buyer, and paying from the wallet would let money hold it forever.',
      'The shield KEYS go to the for-sale stock.',
    ],
    connects: { product: 'Deducted before the cutoff transfer; the rule is written into the code before the KEYS treasury is locked.', prototype: 'A reward under 1 KEYS pays a shield equal to the reward (demo assumption).' },
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.keeper': {
    title: 'What the keeper gets',
    what: 'Prestige, never power beyond 250x.',
    how: [
      'A unique look and animation.',
      'A permanent title seen on the leaderboards, in chat and in team lists: “Keeper No. 7”.',
      'A permanent record of its history.',
      'Vote weight.',
      'It gives 250x; nothing above that gives competitive power.',
    ],
    connects: { product: 'Game server and the NFT’s record.', prototype: 'Shown on this page and in your inventory.' },
    decisionRef: 'Design doc · Satoshi’s Keyboard and Satoshi’s Keys',
  },
  'legend.vault': {
    title: 'The vault rule',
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
    what: 'How much Satoshi’s Keyboard weighs in the player vote.',
    how: ['The forge KEYS of the burned PAL, plus the 0.21 KEYS handoff price.', 'The difference from the PAL is negligible.'],
    connects: { product: 'Vote count.', prototype: 'Added to your weight on the vote page.' },
    decisionRef: 'Design doc · Design council and voting',
  },
} satisfies Record<string, InfoEntry>
