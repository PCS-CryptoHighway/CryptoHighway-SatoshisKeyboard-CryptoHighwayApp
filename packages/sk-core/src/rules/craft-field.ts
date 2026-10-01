import { createRng } from '../core/rng'
import { DAY_MS } from './competition'
import { sampleKeyboard } from './field'
import { SIM_CROWD } from './crowd'
import { makeHandle } from './handles'
import type { Tier } from './keyboard'
import { LANE_POOL_KEYS, laneReward, teamSplit } from './rewards'

// Craft's KEYS lanes over one competition window, with 1,500 demo players and their teams.
// Two individual lanes: the average of trade PnL percentages, and account percent.
// The team lane scores the day's best five members at the end of the day.

const BOT_COUNT = 1_500
const TEAM_COUNT = 180
export const PLAYER_TEAM_ID = 17

export type CraftTrade = { pnlPct: number; pnlNet: number; notional: number; closedAt: number }
export type CraftPlayer = { handle: string; tier: Tier; plus: number; trades: CraftTrade[]; startBalance: number; teamId: number | null }

type BotTrade = { at: number; ret: number; frac: number; notional: number }
type Bot = { handle: string; tier: Tier; plus: number; teamId: number | null; trades: BotTrade[] }

type Stat = { handle: string; tier: Tier; plus: number; tradeAvg: number; account: number; volume: number; winRate: number; trades: number; teamId: number | null; you: boolean }

export type LaneRow = { rank: number; handle: string; tier: Tier; plus: number; value: number; trades: number; you: boolean }
export type LaneBoard = { rows: LaneRow[]; you: LaneRow | null; ghost: LaneRow | null; ranked: number | null; yourReward: number }
export type TeamRow = { rank: number; teamId: number; name: string; score: number; members: number; you: boolean }
export type TeamBoard = {
  rows: TeamRow[]
  you: TeamRow | null
  ranked: number | null
  topFive: Array<{ handle: string; value: number; share: number; you: boolean }>
  yourShare: number
  yourReward: number
}
// `own`: the player's own lane values, real with or without anyone else on the board (KARAR 21 (d)).
export type CraftBoards = { now: number; tradeAvg: LaneBoard; account: LaneBoard; team: TeamBoard; volume: LaneBoard; winRate: LaneBoard; own?: { tradeAvg: number; account: number } | null }

const TEAM_A = ['Night', 'Cold', 'Amber', 'Iron', 'Silent', 'Genesis', 'Hash', 'Block', 'Static', 'Lunar', 'Solar', 'Deep', 'Velvet', 'Rusty', 'Neon']
const TEAM_B = ['Shift', 'Storage', 'Wolves', 'Anvils', 'Keys', 'Miners', 'Signal', 'Tape', 'Owls', 'Forge', 'Nonces', 'Ledger', 'Sparks', 'Guild', 'Circuit']

const namesCache = new Map<string, string[]>()

export function teamNames(seed: string): string[] {
  const hit = namesCache.get(seed)
  if (hit) return hit
  const rng = createRng(`${seed}:craft-teams`)
  const used = new Set<string>()
  const names: string[] = []
  for (let i = 0; i < TEAM_COUNT; i++) {
    let name = `${rng.pick(TEAM_A)} ${rng.pick(TEAM_B)}`
    if (used.has(name)) name = `${name} ${i}`
    used.add(name)
    names.push(name)
  }
  namesCache.set(seed, names)
  return names
}

const popCache = new Map<string, Bot[]>()

function population(seed: string, windowStart: number): Bot[] {
  const key = `${seed}:${windowStart}`
  const hit = popCache.get(key)
  if (hit) return hit
  const r = createRng(`${seed}:craft:${windowStart}`)
  const taken = new Set<string>()
  const bots: Bot[] = []
  for (let i = 0; i < BOT_COUNT; i++) {
    const kb = sampleKeyboard(r)
    // Team sizes follow a power law: a few crowded teams, many small ones.
    const teamId = r.chance(0.7) ? Math.min(TEAM_COUNT - 1, Math.floor(TEAM_COUNT * Math.pow(r.next(), 2.4))) : null
    const count = 1 + Math.floor(23 * Math.pow(r.next(), 2.2))
    const skill = r.normal() * 0.06 - 0.02
    const vol = r.range(0.25, 1.1)
    const frac = r.range(0.05, 0.35)
    const trades: BotTrade[] = []
    for (let t = 0; t < count; t++) {
      const ret = Math.max(-100, Math.min(400, kb.leverage * (skill + vol * r.normal())))
      trades.push({ at: windowStart + r.next() * DAY_MS, ret, frac, notional: 10_000 * frac * kb.leverage })
    }
    trades.sort((a, b) => a.at - b.at)
    bots.push({ handle: makeHandle(r, taken), tier: kb.tier, plus: kb.plus, teamId, trades })
  }
  popCache.clear()
  popCache.set(key, bots)
  return bots
}

function botStat(b: Bot, now: number): Stat | null {
  let n = 0
  let sum = 0
  let account = 0
  let volume = 0
  let wins = 0
  for (const t of b.trades) {
    if (t.at > now) break
    n++
    sum += t.ret
    account += t.ret * t.frac
    volume += t.notional
    if (t.ret > 0) wins++
  }
  if (n === 0) return null
  return { handle: b.handle, tier: b.tier, plus: b.plus, tradeAvg: sum / n, account, volume, winRate: (wins / n) * 100, trades: n, teamId: b.teamId, you: false }
}

function playerStat(p: CraftPlayer, windowStart: number, now: number): Stat | null {
  const done = p.trades.filter((t) => t.closedAt >= windowStart && t.closedAt <= now)
  if (done.length === 0) return null
  const sum = done.reduce((n, t) => n + t.pnlPct, 0)
  const net = done.reduce((n, t) => n + t.pnlNet, 0)
  return {
    handle: p.handle,
    tier: p.tier,
    plus: p.plus,
    tradeAvg: sum / done.length,
    account: (net / Math.max(1, p.startBalance)) * 100,
    volume: done.reduce((n, t) => n + t.notional, 0),
    winRate: (done.filter((t) => t.pnlNet > 0).length / done.length) * 100,
    trades: done.length,
    teamId: p.teamId,
    you: true,
  }
}

type LaneKey = 'tradeAvg' | 'account' | 'volume' | 'winRate'

function laneBoard(stats: Stat[], key: LaneKey, top: number, pool: number): LaneBoard {
  const sorted = [...stats].sort((a, b) => b[key] - a[key])
  const toRow = (s: Stat, i: number): LaneRow => ({ rank: i + 1, handle: s.handle, tier: s.tier, plus: s.plus, value: s[key], trades: s.trades, you: s.you })
  const yi = sorted.findIndex((s) => s.you)
  const you = yi >= 0 ? toRow(sorted[yi], yi) : null
  return {
    rows: sorted.slice(0, top).map(toRow),
    you,
    ghost: yi > 0 ? toRow(sorted[yi - 1], yi - 1) : null,
    ranked: sorted.length,
    yourReward: you && pool > 0 ? laneReward(you.rank, pool) : 0,
  }
}

function teamBoard(stats: Stat[], names: string[], playerTeam: number | null, top: number): TeamBoard {
  const members = new Map<number, Stat[]>()
  for (const s of stats) {
    if (s.teamId == null) continue
    const list = members.get(s.teamId)
    if (list) list.push(s)
    else members.set(s.teamId, [s])
  }
  const teams = [...members.entries()]
    .map(([teamId, list]) => {
      // The best five are chosen at the end of the day; fewer than five active members count the rest as zero.
      const best = [...list].sort((a, b) => b.account - a.account).slice(0, 5)
      return { teamId, best, size: list.length, score: best.reduce((n, s) => n + s.account, 0) / 5 }
    })
    .sort((a, b) => b.score - a.score)

  const rows = teams.slice(0, top).map((t, i) => ({ rank: i + 1, teamId: t.teamId, name: names[t.teamId], score: t.score, members: t.size, you: t.teamId === playerTeam }))
  const yi = playerTeam == null ? -1 : teams.findIndex((t) => t.teamId === playerTeam)
  if (yi < 0) return { rows, you: null, ranked: teams.length, topFive: [], yourShare: 0, yourReward: 0 }

  const t = teams[yi]
  const shares = teamSplit(t.best.map((s) => s.account))
  const topFive = t.best.map((s, i) => ({ handle: s.handle, value: s.account, share: shares[i], you: s.you }))
  const yourShare = topFive.find((m) => m.you)?.share ?? 0
  return {
    rows,
    you: { rank: yi + 1, teamId: t.teamId, name: names[t.teamId], score: t.score, members: t.size, you: true },
    ranked: teams.length,
    topFive,
    yourShare,
    yourReward: laneReward(yi + 1) * yourShare,
  }
}

// KARAR 21: the empty lane and team boards, before any server result. Nobody ranked, nothing paid.
export const EMPTY_LANE: LaneBoard = { rows: [], you: null, ghost: null, ranked: null, yourReward: 0 }
export const EMPTY_TEAM: TeamBoard = { rows: [], you: null, ranked: null, topFive: [], yourShare: 0, yourReward: 0 }

export function craftBoards(args: { seed: string; windowStart: number; now: number; player: CraftPlayer | null; top?: number }): CraftBoards {
  const ps = args.player ? playerStat(args.player, args.windowStart, args.now) : null
  const own = ps ? { tradeAvg: ps.tradeAvg, account: ps.account } : null
  if (!SIM_CROWD) return { now: args.now, tradeAvg: EMPTY_LANE, account: EMPTY_LANE, team: EMPTY_TEAM, volume: EMPTY_LANE, winRate: EMPTY_LANE, own }
  const top = args.top ?? 10
  const stats: Stat[] = []
  for (const b of population(args.seed, args.windowStart)) {
    const s = botStat(b, args.now)
    if (s) stats.push(s)
  }
  if (ps) stats.push(ps)
  return {
    now: args.now,
    tradeAvg: laneBoard(stats, 'tradeAvg', top, LANE_POOL_KEYS),
    account: laneBoard(stats, 'account', top, LANE_POOL_KEYS),
    team: teamBoard(stats, teamNames(args.seed), args.player?.teamId ?? null, top),
    volume: laneBoard(stats, 'volume', top, 0),
    winRate: laneBoard(stats, 'winRate', top, 0),
    own,
  }
}

// Weekly, monthly and all-time boards: demo players with results accumulated over the period.
export function periodBoard(args: {
  seed: string
  periodKey: string
  days: number
  lane: 'tradeAvg' | 'account'
  pool: number
  player: { handle: string; tier: Tier; plus: number; value: number; trades: number } | null
  top?: number
}): LaneBoard {
  if (!SIM_CROWD) return EMPTY_LANE
  const rng = createRng(`${args.seed}:period:${args.periodKey}:${args.lane}`)
  const taken = new Set<string>()
  const days = Math.max(1, args.days)
  const stats: Stat[] = []
  for (let i = 0; i < BOT_COUNT; i++) {
    const kb = sampleKeyboard(rng)
    const value =
      args.lane === 'account'
        ? 0.15 * days + rng.normal() * 3 * Math.sqrt(days) * Math.sqrt(kb.leverage)
        : 0.05 + (rng.normal() * 1.8 * kb.leverage) / Math.sqrt(days)
    const trades = Math.max(1, Math.round(days * rng.range(1, 9)))
    stats.push({ handle: makeHandle(rng, taken), tier: kb.tier, plus: kb.plus, tradeAvg: value, account: value, volume: 0, winRate: 0, trades, teamId: null, you: false })
  }
  if (args.player) {
    const p = args.player
    stats.push({ handle: p.handle, tier: p.tier, plus: p.plus, tradeAvg: p.value, account: p.value, volume: 0, winRate: 0, trades: p.trades, teamId: null, you: true })
  }
  return laneBoard(stats, args.lane, args.top ?? 10, args.pool)
}
