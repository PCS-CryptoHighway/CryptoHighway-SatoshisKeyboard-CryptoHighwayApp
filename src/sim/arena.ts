import { MARKETS, type MarketId } from '../config/markets'
import { createRng } from '../core/rng'
import type { Rarity } from './cosmetics'
import { makeHandle } from './handles'
import { seedHash, valueNoise } from './hash'
import { leverageOf, type Tier } from './keyboard'
import { botPlays } from './board-pace'
import { SIM_CROWD } from './crowd'

// PvP Arena, a Play module in two formats. Duel: one on one for 1, 3 or 5 minutes; both play the same market with
// the same virtual balance and their own keyboard's leverage, the higher percent PnL wins, and an ELO league ranks
// duelists. Battle royale: 20 players start in the same market, every minute the lowest PnL is out, and the last
// one standing wins. Rewards: H2O, gold and cosmetics. Opponents are bots in the prototype; numbers are demo values.

export const ARENA = {
  balance: 1_000,
  duelDurationsMs: [60_000, 180_000, 300_000],
  eloStart: 1_200,
  eloK: 32,
  // PnL within this many percentage points is a draw.
  drawBandPct: 0.01,
  royalePlayers: 20,
  royaleEveryMs: 10 * 60_000,
  royaleLobbyMs: 5 * 60_000,
  eliminationMs: 60_000,
  fastEliminationMs: 10_000,
  royaleMarkets: ['BTC', 'ETH', 'SOL'] as readonly MarketId[],
} as const

export type ArenaOutcome = 0 | 0.5 | 1

export function expectedScore(elo: number, opponentElo: number): number {
  return 1 / (1 + 10 ** ((opponentElo - elo) / 400))
}

export function eloDelta(elo: number, opponentElo: number, outcome: ArenaOutcome, k: number = ARENA.eloK): number {
  return Math.round(k * (outcome - expectedScore(elo, opponentElo)))
}

export function duelOutcome(youPct: number, themPct: number): ArenaOutcome {
  if (Math.abs(youPct - themPct) < ARENA.drawBandPct) return 0.5
  return youPct > themPct ? 1 : 0
}

export type League = { id: string; name: string; from: number }

export const LEAGUES: readonly League[] = [
  { id: 'copper', name: 'Copper', from: 0 },
  { id: 'iron', name: 'Iron', from: 1_100 },
  { id: 'steel', name: 'Steel', from: 1_300 },
  { id: 'titanium', name: 'Titanium', from: 1_500 },
  { id: 'obsidian', name: 'Obsidian', from: 1_700 },
  { id: 'genesis', name: 'Genesis', from: 1_900 },
]

export function leagueOf(elo: number): League {
  let league = LEAGUES[0]!
  for (const l of LEAGUES) if (elo >= l.from) league = l
  return league
}

export type ArenaBot = { id: string; handle: string; tier: Tier; plus: number; leverage: number; elo: number; skill: number; bias: 1 | -1; seed: number }

function botTier(u: number, high: boolean): Tier {
  if (u < 0.45) return 'standard'
  if (u < 0.73) return 'paragon'
  if (u < 0.9) return 'ancient'
  return high && u > 0.97 ? 'ancient-legendary' : 'legendary'
}

// A duel opponent near your rating.
export function duelOpponent(seed: string, duelId: string, elo: number): ArenaBot | null {
  // KARAR 21: an opponent is a real player the game server matches; no bot stands in (Server sk-arena queue.ts).
  if (!SIM_CROWD) return null
  const rng = createRng(`${seed}:duel-opponent:${duelId}`)
  const tier = botTier(rng.next(), false)
  const plus = rng.int(0, 10)
  return {
    id: `opponent-${duelId}`,
    handle: makeHandle(rng),
    tier,
    plus,
    leverage: leverageOf(tier, plus),
    elo: Math.max(600, Math.round(elo + rng.range(-120, 140))),
    skill: rng.range(0.3, 0.9),
    bias: rng.chance(0.5) ? 1 : -1,
    seed: seedHash(`${seed}:duel-bot:${duelId}`),
  }
}

// A bot's percent PnL: the share of the market move it catches on its side, a skill edge, its own timing noise and
// its trading costs, all at its keyboard's leverage. A bot can lose its whole balance but no more.
export function botPnlPct(bot: ArenaBot, elapsedMs: number, marketRet: number): number {
  const minutes = Math.max(0, elapsedMs) / 60_000
  const ride = bot.bias * marketRet * (0.4 + 0.6 * bot.skill)
  const edge = (bot.skill - 0.5) * 0.0012 * minutes
  const noise = 0.0015 * valueNoise(bot.seed, elapsedMs / 25_000) * Math.sqrt(Math.min(1, minutes))
  const costs = 0.0007 * Math.min(3, 1 + minutes)
  return Math.max(-100, (ride + edge + noise - costs) * bot.leverage * 100)
}

// Royales start every ten minutes on the clock; the lobby opens five minutes before.
export function royaleSchedule(now: number): { startsAt: number; lobbyOpensAt: number; market: MarketId } {
  const startsAt = Math.ceil((now + 1) / ARENA.royaleEveryMs) * ARENA.royaleEveryMs
  return { startsAt, lobbyOpensAt: startsAt - ARENA.royaleLobbyMs, market: royaleMarket(startsAt) }
}

export function royaleMarket(startsAt: number): MarketId {
  const markets = ARENA.royaleMarkets.filter((m) => MARKETS.some((x) => x.id === m))
  return markets[Math.floor(startsAt / ARENA.royaleEveryMs) % markets.length]!
}

// The other 19: they join the lobby one by one before the start.
export function royaleBots(seed: string, startsAt: number, count: number = ARENA.royalePlayers - 1): Array<ArenaBot & { joinsAt: number }> {
  if (!SIM_CROWD) return []
  const rng = createRng(`${seed}:royale:${startsAt}`)
  const taken = new Set<string>()
  return Array.from({ length: count }, (_, i) => {
    const tier = botTier(rng.next(), true)
    const plus = rng.int(0, 10)
    return {
      id: `royale-bot-${startsAt}-${i}`,
      handle: makeHandle(rng, taken),
      tier,
      plus,
      leverage: leverageOf(tier, plus),
      elo: rng.int(900, 1_750),
      skill: rng.range(0.2, 0.95),
      bias: rng.chance(0.5) ? 1 : -1,
      seed: seedHash(`${seed}:royale-bot:${startsAt}:${i}`),
      joinsAt: startsAt - ARENA.royaleLobbyMs + Math.round(((i + rng.next()) / count) * (ARENA.royaleLobbyMs - 20_000)),
    }
  })
}

export type Contender = { id: string; pnlPct: number; out: boolean }

// The lowest PnL still standing goes out. On a tie, the one listed later goes (demo tie-break).
export function nextOut(contenders: readonly Contender[]): string | null {
  const alive = contenders.filter((c) => !c.out)
  if (alive.length <= 1) return null
  let worst = alive[0]!
  for (const c of alive) if (c.pnlPct <= worst.pnlPct) worst = c
  return worst.id
}

// The first player out finishes 20th; the last one standing is 1st.
export function placeForOut(outsSoFar: number, players: number = ARENA.royalePlayers): number {
  return players - outsSoFar
}

export function duelGold(outcome: ArenaOutcome): number {
  return outcome === 1 ? 10 : outcome === 0.5 ? 5 : 0
}

export function royaleGold(place: number): number {
  return place === 1 ? 50 : place === 2 ? 30 : place === 3 ? 20 : place <= 10 ? 5 : 1
}

// The winner rolls an epic cosmetic, the rest of the podium a rare one.
export function royaleCosmetic(place: number): Rarity | null {
  return place === 1 ? 'epic' : place <= 3 ? 'rare' : null
}

// Arena points for the daily board: a win is worth more against a stronger opponent.
export function duelPoints(outcome: ArenaOutcome, elo: number, opponentElo: number): number {
  if (outcome === 1) return Math.round(100 * Math.max(0.5, Math.min(2, opponentElo / Math.max(1, elo))))
  return outcome === 0.5 ? 40 : 10
}

export function royalePoints(place: number): number {
  return place === 1 ? 600 : place === 2 ? 400 : place === 3 ? 300 : place <= 10 ? 120 : 30
}

export type ArenaBoardRow = { rank: number; handle: string; tier: Tier; plus: number; points: number; matches: number; you: boolean }

type BoardBot = { handle: string; tier: Tier; plus: number; skill: number; pace: number }

const botCache = new Map<string, BoardBot[]>()

function boardBots(seed: string, dayKey: string, count: number): BoardBot[] {
  const key = `${seed}:${dayKey}:${count}`
  const hit = botCache.get(key)
  if (hit) return hit
  const rng = createRng(`${seed}:arena-board:${dayKey}`)
  const taken = new Set<string>()
  const bots = Array.from({ length: count }, () => {
    const tier = botTier(rng.next(), true)
    return { handle: makeHandle(rng, taken), tier, plus: rng.int(0, 10), skill: rng.next(), pace: rng.range(1, 20) }
  })
  botCache.clear()
  botCache.set(key, bots)
  return bots
}

// Today's arena points from duels and royales.
export function arenaBoard(args: {
  seed: string
  dayKey: string
  dayStart: number
  now: number
  you: { handle: string; tier: Tier; plus: number; points: number; matches: number } | null
  top?: number
  bots?: number
}): { rows: ArenaBoardRow[]; you: ArenaBoardRow | null; total: number | null } {
  // KARAR 21: no board without real players.
  if (!SIM_CROWD) return { rows: [], you: null, total: null }
  const dayFrac = Math.min(1, Math.max(0, (args.now - args.dayStart) / 86_400_000))
  const scored = boardBots(args.seed, args.dayKey, args.bots ?? 1_000).map((b) => {
    const matches = botPlays(b.handle, b.pace, dayFrac)
    return { handle: b.handle, tier: b.tier, plus: b.plus, points: Math.round(matches * (30 + 190 * b.skill ** 1.5)), matches, you: false }
  })
  if (args.you) scored.push({ ...args.you, you: true })
  const ranked = scored.filter((r) => r.matches > 0).sort((a, b) => b.points - a.points)
  const rows = ranked.map((r, i) => ({ ...r, rank: i + 1 }))
  return { rows: rows.slice(0, args.top ?? 10), you: rows.find((r) => r.you) ?? null, total: rows.length }
}

// The ELO league around a rating: a short ladder of duelists just above and below.
export function leagueLadder(seed: string, elo: number, size = 7): Array<{ handle: string; elo: number; you: boolean }> {
  if (!SIM_CROWD) return [{ handle: 'you', elo, you: true }]
  const rng = createRng(`${seed}:ladder:${Math.floor(elo / 50)}`)
  const taken = new Set<string>()
  const others = Array.from({ length: size - 1 }, (_, i) => ({ handle: makeHandle(rng, taken), elo: Math.round(elo + (i - (size - 1) / 2 + 0.5) * rng.range(18, 42)), you: false }))
  return [...others, { handle: 'you', elo, you: true }].sort((a, b) => b.elo - a.elo)
}
