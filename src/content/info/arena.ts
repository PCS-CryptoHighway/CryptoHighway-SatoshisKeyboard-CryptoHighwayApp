import type { InfoEntry } from './types'

export const ARENA_INFO = {
  'arena.page': {
    title: 'PvP Arena',
    what: 'Head-to-head trading in two formats: a one-on-one duel and a 20-player battle royale. A Play module.',
    how: [
      'Everyone in a match plays the same market with the same virtual balance: $1,000 (demo).',
      'Each player uses their own keyboard’s leverage; trial keyboards count, like in every Play module.',
      'One battery powers your keyboard for a match: 1 gold per 1x, no H2O.',
      'Every order uses your whole match balance, with Play’s costs: fees, price impact and slippage.',
      'Rewards: H2O, gold and cosmetics.',
    ],
    connects: {
      product: 'Game server matches real players and settles every match on the live price.',
      prototype: 'Your opponents are bots trading the same live price; Binance where the stream answers.',
    },
    tradeoffs: ['Leverage comes from keyboards, so a PAL owner and a new player don’t start equal even with the same balance.'],
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.duel': {
    title: 'Duel',
    what: 'One on one for 1, 3 or 5 minutes.',
    how: [
      'Same market, same $1,000 balance, each with their own keyboard’s leverage.',
      'The higher percent PnL at the end wins; within 0.01 percentage points it’s a draw.',
      'The opponent’s PnL bar runs live across from yours.',
      'Gold: 10 for a win, 5 for a draw, none for a loss (demo). Arena points for the daily board.',
      'Nobody can stop the clock early. Forfeit counts as a loss and pays no gold and no arena points.',
      'Your match balance never touches your shared balance.',
    ],
    connects: { product: 'Game server matchmaking by ELO.', prototype: 'A bot opponent near your rating; its PnL follows the live market, its skill and its leverage. The presenter can settle a duel early on the current PnL.' },
    tradeoffs: ['In a one-minute duel, costs and luck weigh more than skill.'],
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.elo': {
    title: 'ELO league',
    what: 'A rating that rises with wins and falls with losses.',
    how: [
      'Everyone starts at 1,200.',
      'Change = 32 × (result − expected result); expected = 1 ÷ (1 + 10^((their rating − yours) ÷ 400)).',
      'Beating a stronger opponent gains more; losing to a weaker one costs more.',
      'Leagues: Copper, Iron from 1,100, Steel from 1,300, Titanium from 1,500, Obsidian from 1,700, Genesis from 1,900.',
    ],
    connects: { product: 'Game server.', prototype: 'K-factor 32 and league names are demo values.' },
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.royale': {
    title: 'Battle royale',
    what: '20 players start in the same market; the last one standing wins.',
    how: [
      'A royale starts every 10 minutes on the clock; the lobby opens 5 minutes before (demo schedule).',
      'The market rotates between BTC, ETH and SOL.',
      'Every minute the lowest PnL still standing is out, so a full royale takes 19 minutes.',
      'Out means your position closes; you can keep watching to the end.',
      'Leaving before the start refunds the battery.',
    ],
    connects: { product: 'Game server with real players.', prototype: '19 bots on the live price; the presenter can start a royale now and speed eliminations up to every 10 seconds.' },
    tradeoffs: ['Sitting flat protects from losses but not from being the lowest when everyone else is up.'],
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.elimination': {
    title: 'Elimination',
    what: 'Who goes out at each tick.',
    how: [
      'At every tick, percent PnL is taken for everyone still standing, open positions marked at the live price.',
      'The lowest goes out. On an exact tie, the player listed later goes (demo tie-break).',
      'The first out finishes 20th; the last one standing is 1st.',
    ],
    connects: { product: 'Game server.', prototype: 'Ticks run on the game clock, even while you are on another screen.' },
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.rewards': {
    title: 'Arena rewards',
    what: 'Gold per match, cosmetics for the royale podium, H2O and gold from the daily board.',
    how: [
      'Royale gold: 50 for 1st, 30 for 2nd, 20 for 3rd, 5 up to 10th, 1 for the rest (demo).',
      'The winner rolls an epic cosmetic; 2nd and 3rd a rare one.',
      'Arena points: a duel win is 100 × their rating ÷ yours (between 50 and 200), a draw 40, a loss 10, a forfeit 0; royale 600, 400, 300, 120 for the top 10, 30 otherwise.',
    ],
    connects: { product: 'Game server; H2O from the H2O treasury program.', prototype: 'Demo amounts; cosmetics from the same set as packs.' },
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
  'arena.board': {
    title: 'PvP Arena board',
    what: 'Today’s arena points from duels and royales.',
    how: ['Resets at the daily cutoff.', 'Pays H2O and gold on the 1/rank curve, plus cosmetics, like every Play module. No KEYS.'],
    connects: { product: 'Game server; H2O from the H2O treasury program.', prototype: 'Demo pools: 400 H2O and 250 gold a day; demo players.' },
    decisionRef: 'Design doc · Modes and modules (PvP Arena)',
  },
} satisfies Record<string, InfoEntry>
