import { DEMO } from '@ch/sk-core/config/demo-params'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { advanceToken, botLaunch, initialToken, recentLaunches, stepOf, type ForcedFlow, type PlayerTokenTrade, type TokenDef, type TokenState } from '@ch/sk-core/rules/launchpad'

// Token states are replayed from their launch and cached. The same seed, trades and pushes always give the same state,
// so a reload or a clock jump rebuilds exactly what was on screen.
const cache = new Map<string, TokenState>()

export function tokenStateAt(seed: string, def: TokenDef, now: number, trades: readonly PlayerTokenTrade[], handle: string, forced: readonly ForcedFlow[]): TokenState {
  const key = `${seed}:${def.id}`
  let state = cache.get(key)
  // The presenter can send the clock back: a state from the future is rebuilt.
  if (!state || state.step > Math.max(stepOf(now), stepOf(def.launchedAt))) {
    state = initialToken(def)
    cache.set(key, state)
    if (cache.size > 300) cache.delete(cache.keys().next().value as string)
  }
  return advanceToken(seed, def, state, now, trades, handle, forced)
}

export function findTokenDef(seed: string, id: string, launches: readonly TokenDef[]): TokenDef | null {
  if (id.startsWith('bot-')) {
    // KARAR 21: another player's launch comes from the game server; a stored pick of a made-up one opens nothing.
    if (!SIM_CROWD) return null
    const slot = Number(id.slice(4))
    return Number.isInteger(slot) ? botLaunch(seed, slot) : null
  }
  return launches.find((d) => d.id === id) ?? null
}

// The launchpad feed: the crowd's recent launches and every launch of the player's, newest first.
export function feedTokens(seed: string, now: number, launches: readonly TokenDef[]): TokenDef[] {
  const mine = launches.filter((d) => d.launchedAt <= now)
  return [...mine, ...recentLaunches(seed, now, DEMO.manipulation.feedWindowMs)].sort((a, b) => b.launchedAt - a.launchedAt)
}
