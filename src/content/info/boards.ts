import type { InfoEntry } from './types'

export const BOARDS_INFO = {
  'boards.periods': {
    title: 'Daily, weekly, monthly, all time',
    chain: 'both',
    what: 'Every board runs on four clocks.',
    how: [
      'Daily resets every day at the cutoff.',
      'Weekly and monthly build up until the period ends.',
      'All time never resets: permanent reputation.',
      'Weekly, monthly and season KEYS come on top of the daily 625 per lane, not out of it.',
    ],
    connects: {
      product: 'Game server; the KEYS treasury program pays the weekly, monthly and season rewards.',
      prototype: 'Only trade PnL average and account % have weekly, monthly and all time tabs. Weekly 1,250 and monthly 2,500 KEYS per lane are demo values, paid at scheduled cutoffs (Monday 00:00 UTC and the 1st); all time pays nothing.',
    },
    decisionRef: 'Design doc · Leaderboards and rewards',
  },
  'boards.unrewarded': {
    title: 'Volume and win rate',
    chain: 'off-chain',
    what: 'Tabs without rewards, kept clearly apart from the rewarded lanes.',
    how: ['Volume: total size of Craft trades closed since the last cutoff.', 'Win rate: share of those trades closed with a net profit; a single winning trade is 100%.'],
    connects: { product: 'Game server.', prototype: 'Demo players; Craft trades only.' },
    decisionRef: 'Design doc · AI agent and social (profile and PnL card)',
  },
  'boards.play': {
    title: 'Play leaderboards',
    chain: 'both',
    what: 'Every Play module has its own board.',
    how: [
      'Rewards: H2O, gold and cosmetic and prestige NFTs such as badges, profile pictures and frames.',
      'No KEYS: KEYS come only from Craft’s cryptomarket.',
      'Trial keyboards count here.',
    ],
    connects: {
      product: 'Game server; H2O paid by the H2O treasury program.',
      prototype: 'Daily demo pools for each top 100 on the same 1/rank curve: cryptomarket 1,000 H2O and 500 gold; Arcade, manipulation mode, LFA, Merge Fall and PvP Arena 400 H2O and 250 gold each. No NFTs are paid at the cutoff.',
    },
    decisionRef: 'Design doc · Modes and modules',
  },
  'boards.records': {
    title: 'Records open after cutoff',
    chain: 'off-chain',
    what: 'The signed trade records of reward winners open to everyone right after each cutoff.',
    how: ['Anyone can recompute the ranking.', 'Cheating can be proven straight away, and the records become daily study material.'],
    connects: {
      product: 'Signed records published after the cutoff.',
      prototype: 'Other winners’ records aren’t browsable yet; your own are signed and verifiable in the terminal and on your profile.',
    },
    decisionRef: 'Design doc · Architecture (who decides the winners)',
  },
} satisfies Record<string, InfoEntry>
