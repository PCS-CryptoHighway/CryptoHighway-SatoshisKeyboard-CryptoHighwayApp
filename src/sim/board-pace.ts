import { seedHash, unitHash } from './hash'

// How many games a demo player has behind them today. The phase means they don't all start at midnight,
// so a board fills up steadily instead of staying empty for the first hour after a cutoff.
export function botPlays(handle: string, pace: number, dayFrac: number): number {
  return Math.floor(pace * dayFrac + unitHash(seedHash(handle), 7))
}
