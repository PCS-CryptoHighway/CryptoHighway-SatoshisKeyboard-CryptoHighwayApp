import type { InfoEntry } from './types'

export const BOARDS_INFO = {
  'boards.periods': {
    title: 'Daily, weekly, monthly, all time',
    what: 'Every board runs on four clocks.',
    how: [
      'Daily resets every day at the cutoff.',
      'Weekly and monthly build up until the period ends.',
      'All time never resets: permanent reputation.',
      'Weekly, monthly and season KEYS come on top of the daily 625 per lane, not out of it.',
    ],
    connects: { product: 'Game server.', prototype: 'Weekly 1,250 and monthly 2,500 KEYS per lane are demo values; all time pays nothing.' },
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'boards.unrewarded': {
    title: 'Volume and win rate',
    what: 'Tabs without rewards, kept clearly apart from the rewarded lanes.',
    how: ['Volume: notional traded today.', 'Win rate: share of trades closed in profit.'],
    connects: { product: 'Game server.', prototype: 'Demo players.' },
    decisionRef: 'Design doc · AI agent and social (profile and PnL card)',
  },
  'boards.play': {
    title: 'Play leaderboards',
    what: 'Every Play module has its own board.',
    how: [
      'Rewards: H2O, gold and cosmetic and prestige NFTs such as badges, profile pictures and frames.',
      'No KEYS: KEYS come only from Craft’s cryptomarket.',
      'Trial keyboards count here.',
    ],
    connects: { product: 'Game server; H2O paid by the H2O treasury program.', prototype: 'Demo pools: 1,000 H2O and 500 gold a day on the same 1/rank curve.' },
    decisionRef: 'Design doc · Modes and modules',
  },
  'boards.records': {
    title: 'Records open after cutoff',
    what: 'The signed trade records of reward winners open to everyone right after each cutoff.',
    how: ['Anyone can recompute the ranking.', 'Cheating can be proven straight away, and the records become daily study material.'],
    connects: { product: 'Signed records published after the cutoff.', prototype: 'Your own records are signed and verifiable in the terminal.' },
    decisionRef: 'Design doc · Architecture (who decides the winners)',
  },
} satisfies Record<string, InfoEntry>
