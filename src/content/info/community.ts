import type { InfoEntry } from './types'

export const COMMUNITY_INFO = {
  'council.page': {
    title: 'Design council',
    what: 'A 21-seat advisory council, like the 21 of the legend.',
    how: [
      'Before anything new ships, the council is consulted and its members test the design-stage versions.',
      'Testing is part of the design process, not early access: members play released content at the same moment as everyone.',
    ],
    connects: { product: 'Game server; approvals of disqualification notes are written on chain.', prototype: 'Demo members and demo streaks.' },
    tradeoffs: ['Members are competing players too; approving a disqualification can mean judging a rival.'],
    decisionRef: 'Design doc · Design council and voting',
  },
  'council.seats': {
    title: 'Who sits',
    what: 'Seats go to Primal Ancient Legendary owners with the longest unbroken Daily Streak.',
    how: [
      'Fixed at 21 seats.',
      'Break your streak and you lose the seat immediately.',
      'The seat passes to the PAL owner with the next longest streak, so the council is always full.',
      'A PAL can be bought, but a streak can’t, so a seat can’t be bought on its own.',
    ],
    connects: { product: 'Game server.', prototype: 'Seeded PAL owners; streaks break on fixed demo days.' },
    decisionRef: 'Design doc · Design council and voting',
  },
  'council.power': {
    title: 'What the council can do',
    what: 'Advise. The final call stays with the company.',
    how: [
      'Its only binding power: approving disqualification notes the company proposes.',
      'Scope: new modes and modules, visuals and sound, the AI agent’s behavior, season themes and events.',
      'Outside its scope: the economy, new items and tiers, the Craft market set, the new-player experience.',
    ],
    connects: { product: 'Council approvals are on chain.', prototype: 'Demo consultations.' },
    decisionRef: 'Design doc · Design council and voting',
  },
  'vote.page': {
    title: 'Player vote',
    what: 'Binding and narrow: only topics that don’t touch the economy.',
    how: [
      'Season theme and events: options by the council, applied on the company’s public word.',
      'Cosmetic designs: options by the council, plus the designs of the two individual season champions; applied on the company’s public word.',
      'Next module priority: options by the council, applied on the company’s public word.',
      'Craft’s weekly market set: every market that passes the bar is a candidate, and code applies the result automatically.',
    ],
    connects: { product: 'Vote count on chain; locks in Jupiter Lock.', prototype: 'Demo proposals and demo weights; votes run Monday to Monday, 00:00 UTC.' },
    tradeoffs: ['Only the market set is binding by code. Theme, cosmetics and module order rest on the company’s word, because people, not code, build modules.'],
    decisionRef: 'Design doc · Design council and voting',
  },
  'vote.weight': {
    title: 'Vote weight',
    what: 'One unit: KEYS.',
    how: [
      'A keyboard weighs as much as the KEYS spent on its forge.',
      'KEYS locked for the vote add one to one and come back when it ends, like JUP staked on Jupiter.',
      'One unit means no ratio to tune, and splitting KEYS across keyboards gains nothing.',
    ],
    connects: { product: 'Forge records and Jupiter Lock.', prototype: 'Your keyboards’ forge KEYS plus what you lock here.' },
    tradeoffs: ['No KEYS are spent on a Standard keyboard, so a new player without KEYS has no vote.'],
    decisionRef: 'Design doc · Design council and voting',
  },
  'vote.lock': {
    title: 'Locking KEYS',
    what: 'Where locked KEYS wait during a vote.',
    how: [
      'The lock is in Jupiter Lock: open source, audited twice by OtterSec and Sec3; you see your lock there.',
      'No early exit.',
      'The network fee for the lock comes out of key.',
    ],
    connects: { product: 'Jupiter Lock.', prototype: 'The lock is simulated; KEYS leave your balance and come back when the vote ends.' },
    tradeoffs: ['The count depends on an outside program; if it changes, an update may be needed.'],
    decisionRef: 'Design doc · Design council and voting',
  },
  'vote.company': {
    title: 'The company doesn’t vote',
    what: 'The company publicly commits not to vote with the KEYS it buys back.',
    how: [
      'On Jupiter, team wallets’ voting power broke trust and paused voting.',
      'The promise can’t be enforced by code, because KEYS can move, but transfers and votes are on chain for anyone to watch.',
    ],
    connects: { product: 'On-chain transfers and votes.', prototype: 'The company’s weight shows as 0.' },
    decisionRef: 'Design doc · Design council and voting',
  },
  'vote.markets': {
    title: 'Market set candidates',
    what: 'Which markets can enter Craft’s weekly set.',
    how: [
      'A Pyth price, verified on Jupiter, above the organic score bar, and enough volume and pool depth.',
      'Organic score is Jupiter’s 0–100 score that filters out bot and copy trades, keeping bot-inflated tokens out.',
      'Nobody builds the list by hand.',
    ],
    connects: { product: 'Jupiter Tokens API and on-chain pools.', prototype: 'Demo scores.' },
    tradeoffs: ['An outside score is part of the bar.'],
    decisionRef: 'Design doc · Design council and voting',
  },
  'hall.page': {
    title: 'Hall of Champions',
    what: 'The season winners of the two individual lanes, written permanently.',
    how: [
      'Trade PnL average and account %: each season’s first place is written on chain.',
      'The team champion doesn’t enter; the hall honors individual skill.',
      'It gives no power or access, only recognition.',
    ],
    connects: { product: 'On-chain record.', prototype: 'Demo seasons of 60 days.' },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'hall.record': {
    title: 'Records are never deleted',
    what: 'What happens when a champion’s cheating comes out later.',
    how: [
      'The record stays in place and a disqualification note is added next to it.',
      'The company proposes the note with evidence from the open records; the council approves it on chain. Neither can add it alone.',
      'The runner-up is added as that season’s champion.',
    ],
    connects: { product: 'On-chain note and approval.', prototype: 'A demo disqualification in Season 1.' },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'hall.dispute': {
    title: 'Seven-day dispute window',
    what: 'The season KEYS reward waits seven days.',
    how: [
      'If cheating is proven and the council approves in time, the reward goes to the player who earned it.',
      'If no approval comes, it goes to the champion.',
      'Daily, weekly and monthly rewards are paid at the cutoff, straight away.',
    ],
    connects: { product: 'Treasury program, written before the treasury is locked.', prototype: 'Demo reward amount: 5,000 KEYS.' },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
  'hall.design': {
    title: 'The champion’s cosmetic',
    what: 'The two individual season champions each design a cosmetic for the next season.',
    how: [
      'Concept, color, name and story are theirs; the game’s designers draw it in amber phosphor.',
      'It enters the binding cosmetic vote as a candidate next to the council’s options.',
      'If chosen, everyone can earn it that season, with the champion’s name on it.',
      'The champion gets no share of sales.',
    ],
    connects: { product: 'Player vote and the season’s cosmetics.', prototype: 'Demo designs in this week’s cosmetic vote.' },
    decisionRef: 'Design doc · Seasons, invites and the purchase moment',
  },
} satisfies Record<string, InfoEntry>
