import { createRng } from '../core/rng'
import { makeHandle } from './handles'
import type { Tier } from './keyboard'
import { botPlays } from './board-pace'
import { SIM_CROWD } from './crowd'

// Today's simulated profit in manipulation mode, as a percent of the account at the start of the day.
// Higher tiers swing harder and win a little more often: their leverage moves the book.

export type ManipBoardRow = { rank: number; handle: string; tier: Tier; plus: number; pnlPct: number; orders: number; you: boolean }

type ManipBot = { handle: string; tier: Tier; plus: number; z: number; pace: number }

// Account percent one order moves, and the edge per order as a share of that swing.
const SWING: Record<Tier, number> = { standard: 0.5, paragon: 1.1, ancient: 2.4, legendary: 3.8, 'ancient-legendary': 5.5, primal: 7.5, pal: 11 }
const EDGE: Record<Tier, number> = { standard: -0.02, paragon: 0, ancient: 0.01, legendary: 0.03, 'ancient-legendary': 0.05, primal: 0.06, pal: 0.08 }

const cache = new Map<string, ManipBot[]>()

function manipBots(seed: string, dayKey: string, count: number): ManipBot[] {
  const key = `${seed}:${dayKey}:${count}`
  const hit = cache.get(key)
  if (hit) return hit
  const rng = createRng(`${seed}:manip-board:${dayKey}`)
  const taken = new Set<string>()
  const bots = Array.from({ length: count }, () => {
    const r = rng.next()
    const tier: Tier = r < 0.6 ? 'standard' : r < 0.83 ? 'paragon' : r < 0.93 ? 'ancient' : r < 0.975 ? 'legendary' : r < 0.99 ? 'ancient-legendary' : r < 0.997 ? 'primal' : 'pal'
    return { handle: makeHandle(rng, taken), tier, plus: rng.int(0, 10), z: rng.normal(), pace: rng.range(3, 90) }
  })
  cache.clear()
  cache.set(key, bots)
  return bots
}

export function manipBoard(args: {
  seed: string
  dayKey: string
  dayStart: number
  now: number
  you: { handle: string; tier: Tier; plus: number; pnlPct: number; orders: number } | null
  top?: number
  bots?: number
}): { rows: ManipBoardRow[]; you: ManipBoardRow | null; total: number | null } {
  // KARAR 21: no board without real players.
  if (!SIM_CROWD) return { rows: [], you: null, total: null }
  const dayFrac = Math.min(1, Math.max(0, (args.now - args.dayStart) / 86_400_000))
  const scored = manipBots(args.seed, args.dayKey, args.bots ?? 1_100).map((b) => {
    const orders = botPlays(b.handle, b.pace, dayFrac)
    const pnlPct = SWING[b.tier] * (b.z * Math.sqrt(orders) + EDGE[b.tier] * orders)
    return { handle: b.handle, tier: b.tier, plus: b.plus, pnlPct: Math.round(pnlPct * 100) / 100, orders, you: false }
  })
  if (args.you) scored.push({ ...args.you, you: true })
  const ranked = scored.filter((r) => r.orders > 0).sort((a, b) => b.pnlPct - a.pnlPct)
  const rows = ranked.map((r, i) => ({ ...r, rank: i + 1 }))
  return { rows: rows.slice(0, args.top ?? 10), you: rows.find((r) => r.you) ?? null, total: rows.length }
}
