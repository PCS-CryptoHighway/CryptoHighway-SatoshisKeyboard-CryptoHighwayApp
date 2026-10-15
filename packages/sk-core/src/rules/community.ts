import { KEY_PER_KEYS } from '../core/format'
import { createRng } from '../core/rng'
import { DAY_MS, utcMidnight } from './competition'
import { makeHandle } from './handles'
import { demoMintAddress } from './nft'
import { SIM_CROWD } from './crowd'

export const COUNCIL_SEATS = 21

// ---------- PAL owners and their Daily Streaks ----------

export type PalOwner = { handle: string; streak: number; lastBreakDay: number; forgeKeys: number }

const EPOCH_DAY = 20_000
const SPAN_DAYS = 3_000
const OWNER_COUNT = 47

type OwnerSeed = { handle: string; breaks: number[]; forgeKeys: number }

const ownerCache = new Map<string, OwnerSeed[]>()

// Every owner's streak breaks on fixed days, so yesterday and today tell the same story.
function ownerSeeds(seed: string): OwnerSeed[] {
  const hit = ownerCache.get(seed)
  if (hit) return hit
  const rng = createRng(`${seed}:pal-owners`)
  const taken = new Set<string>()
  const owners: OwnerSeed[] = []
  for (let i = 0; i < OWNER_COUNT; i++) {
    const mean = 30 + 520 * rng.next() ** 1.6
    const breaks: number[] = []
    let d = EPOCH_DAY - rng.int(0, 600)
    while (d < EPOCH_DAY + SPAN_DAYS) {
      breaks.push(d)
      d += Math.max(1, Math.round(-Math.log(1 - rng.next()) * mean))
    }
    owners.push({ handle: makeHandle(rng, taken), breaks, forgeKeys: Math.round(rng.range(9_000, 21_000)) })
  }
  ownerCache.set(seed, owners)
  return owners
}

export function dayIndex(ms: number): number {
  return Math.floor(utcMidnight(ms) / DAY_MS)
}

export function palOwners(seed: string, day: number): PalOwner[] {
  // KARAR 21: owners and their streaks are real players' records on the game server; none here.
  if (!SIM_CROWD) return []
  return ownerSeeds(seed).map((o) => {
    let last = o.breaks[0]!
    for (const b of o.breaks) {
      if (b > day) break
      last = b
    }
    return { handle: o.handle, streak: day - last, lastBreakDay: last, forgeKeys: o.forgeKeys }
  })
}

export type Seat = PalOwner & { seat: number }

// Seats go to the 21 PAL owners with the longest unbroken Daily Streak.
export function council(owners: readonly PalOwner[]): { seats: Seat[]; waitlist: PalOwner[] } {
  const ranked = owners.filter((o) => o.streak > 0).sort((a, b) => b.streak - a.streak || a.handle.localeCompare(b.handle))
  return { seats: ranked.slice(0, COUNCIL_SEATS).map((o, i) => ({ ...o, seat: i + 1 })), waitlist: ranked.slice(COUNCIL_SEATS, COUNCIL_SEATS + 6) }
}

export type SeatChange = { day: number; lost: string; brokenStreak: number; to: string; toStreak: number }

// Seat changes over the last days: whoever broke a streak left, the next longest streak took the seat.
export function seatChanges(seed: string, today: number, days = 14): SeatChange[] {
  const out: SeatChange[] = []
  for (let d = today; d > today - days; d--) {
    const before = council(palOwners(seed, d - 1)).seats
    const after = council(palOwners(seed, d)).seats
    const afterHandles = new Set(after.map((s) => s.handle))
    const beforeHandles = new Set(before.map((s) => s.handle))
    const lost = before.filter((s) => !afterHandles.has(s.handle))
    const gained = after.filter((s) => !beforeHandles.has(s.handle))
    lost.forEach((l, i) => {
      const g = gained[i]
      if (g) out.push({ day: d, lost: l.handle, brokenStreak: l.streak, to: g.handle, toStreak: g.streak })
    })
  }
  return out
}

export type PlayerSeat = { eligible: false; reason: string } | { eligible: true; rank: number; seated: boolean; streak: number; gap: number }

export function playerSeat(owners: readonly PalOwner[], hasPal: boolean, streak: number): PlayerSeat {
  if (!hasPal) return { eligible: false, reason: 'A seat needs a Primal Ancient Legendary keyboard.' }
  if (streak <= 0) return { eligible: false, reason: 'A seat needs an unbroken Daily Streak.' }
  const longer = owners.filter((o) => o.streak > streak).length
  const rank = longer + 1
  const cutoff = council(owners).seats[COUNCIL_SEATS - 1]?.streak ?? 0
  return { eligible: true, rank, seated: rank <= COUNCIL_SEATS, streak, gap: Math.max(0, cutoff - streak + 1) }
}

// ---------- Hall of Champions ----------

export type Champion = {
  season: number
  lane: 'tradeAvg' | 'account'
  handle: string
  value: number
  // Added after the season's first champion was disqualified.
  replaced: string | null
  disqualified: { reason: string; proposedAt: number; approvedAt: number; votes: string; tx: string } | null
  design: { name: string; concept: string } | null
}

export type Season = { season: number; from: number; to: number; champions: Champion[] }

const DESIGNS = [
  { name: 'Night Ledger', concept: 'Keycaps that fill with amber ink, one ledger line per winning trade.' },
  { name: 'Cold Start', concept: 'A frost animation that melts from the key you pressed first.' },
  { name: 'Block Zero Frame', concept: 'A frame of tiny hash digits that settle into the genesis hash.' },
  { name: 'Quiet Hands', concept: 'A badge for the Craft room: a closed fist over a single amber key.' },
]

// Seasons run 60 days in this demo. Season 3 is live; Season 2's KEYS reward is inside its 7-day dispute window.
export function hallOfChampions(seed: string, now: number, seasonDays: number): { seasons: Season[]; live: { season: number; from: number; to: number } } {
  // KARAR 21: no past season and no champion before real players finish one. Season 1 is the one in progress.
  if (!SIM_CROWD) {
    const from = utcMidnight(now)
    return { seasons: [], live: { season: 1, from, to: from + seasonDays * DAY_MS } }
  }
  const rng = createRng(`${seed}:hall`)
  const taken = new Set<string>()
  const liveFrom = utcMidnight(now) - 3 * DAY_MS
  const live = { season: 3, from: liveFrom, to: liveFrom + seasonDays * DAY_MS }
  const seasons: Season[] = []
  for (let season = 2; season >= 1; season--) {
    const to = liveFrom - (2 - season) * seasonDays * DAY_MS
    const from = to - seasonDays * DAY_MS
    const champions: Champion[] = []
    for (const lane of ['tradeAvg', 'account'] as const) {
      const value = lane === 'tradeAvg' ? rng.range(3.5, 9.5) : rng.range(180, 640)
      const handle = makeHandle(rng, taken)
      const design = season === 2 ? DESIGNS[lane === 'tradeAvg' ? 0 : 1]! : DESIGNS[lane === 'tradeAvg' ? 2 : 3]!
      if (season === 1 && lane === 'account') {
        const proposedAt = to + 5 * DAY_MS
        champions.push({
          season,
          lane,
          handle,
          value,
          replaced: null,
          disqualified: {
            reason: 'Profit moved between linked accounts, proven from the open trade records.',
            proposedAt,
            approvedAt: proposedAt + DAY_MS,
            votes: '17 of 21 seats approved',
            tx: demoMintAddress(`${seed}:hall:dq:a`) + demoMintAddress(`${seed}:hall:dq:b`),
          },
          design: null,
        })
        champions.push({ season, lane, handle: makeHandle(rng, taken), value: value * 0.83, replaced: handle, disqualified: null, design })
      } else {
        champions.push({ season, lane, handle, value, replaced: null, disqualified: null, design })
      }
    }
    seasons.push({ season, from, to, champions })
  }
  return { seasons, live }
}

// ---------- Player vote ----------

export type Topic = 'theme' | 'cosmetic' | 'module' | 'markets'

export type VoteOption = { id: string; label: string; detail: string; botKey: number; by: string | null }

export type Proposal = {
  id: string
  topic: Topic
  title: string
  preparedBy: string
  appliedBy: 'code' | 'promise'
  opensAt: number
  endsAt: number
  options: VoteOption[]
}

const WEEK_MS = 7 * DAY_MS

// Votes run Monday to Monday, 00:00 UTC.
export function voteWeek(now: number): { opensAt: number; endsAt: number } {
  const day = new Date(utcMidnight(now)).getUTCDay()
  const opensAt = utcMidnight(now) - ((day + 6) % 7) * DAY_MS
  return { opensAt, endsAt: opensAt + WEEK_MS }
}

const keys = (n: number) => Math.round(n * KEY_PER_KEYS)

export function proposals(seed: string, now: number, champions: { tradeAvg: string; account: string; designs: [string, string] }): Proposal[] {
  const { opensAt, endsAt } = voteWeek(now)
  const rng = createRng(`${seed}:votes:${opensAt}`)
  // KARAR 21: votes already cast are real players' weights from the game server; without it, none.
  const w = (lo: number, hi: number) => (SIM_CROWD ? keys(Math.round(rng.range(lo, hi))) : 0)
  return [
    {
      id: `theme-${opensAt}`,
      topic: 'theme',
      title: 'Season 4 theme and its opening event',
      preparedBy: 'The council',
      appliedBy: 'promise',
      opensAt,
      endsAt,
      options: [
        { id: 'genesis-winter', label: 'Genesis Winter', detail: 'Cold amber, the first blocks, a week of frost cosmetics.', botKey: w(21_000, 48_000), by: null },
        { id: 'cypherpunk-summer', label: 'Cypherpunk Summer', detail: 'Mailing lists, PGP keys, an event where the chat speaks only in hashes.', botKey: w(14_000, 40_000), by: null },
        { id: 'halving-night', label: 'Halving Night', detail: 'A countdown event: every hour the Arcade pools halve and the jackpot doubles.', botKey: w(9_000, 36_000), by: null },
      ],
    },
    {
      id: `cosmetic-${opensAt}`,
      topic: 'cosmetic',
      title: 'Season 3 cosmetic',
      preparedBy: 'The council, plus the designs of the two individual season champions',
      appliedBy: 'promise',
      opensAt,
      endsAt,
      options: [
        { id: 'merkle-frost', label: 'Merkle Frost keycaps', detail: 'Council option. Branches of frost that meet at the space bar.', botKey: w(8_000, 30_000), by: null },
        // KARAR 21: a champion's design is on the ballot only once a real champion exists.
        ...(SIM_CROWD
          ? [
              { id: 'champion-a', label: champions.designs[0], detail: `Champion’s design. Concept, color, name and story by ${champions.tradeAvg}, drawn in amber phosphor.`, botKey: w(12_000, 38_000), by: champions.tradeAvg },
              { id: 'champion-b', label: champions.designs[1], detail: `Champion’s design. Concept, color, name and story by ${champions.account}, drawn in amber phosphor.`, botKey: w(10_000, 34_000), by: champions.account },
            ]
          : []),
      ],
    },
    {
      id: `module-${opensAt}`,
      topic: 'module',
      title: 'Which Play module is polished next',
      preparedBy: 'The council',
      appliedBy: 'promise',
      opensAt,
      endsAt,
      options: [
        { id: 'lfa', label: 'LFK', detail: 'More item powers and a longer focus session.', botKey: w(10_000, 35_000), by: null },
        { id: 'merge-fall', label: 'Merge Fall', detail: 'A weekly speed ladder tied to Bitcoin’s volatility.', botKey: w(10_000, 35_000), by: null },
        { id: 'arena', label: 'PvP Arena', detail: 'Team duels and a bigger battle royale.', botKey: w(10_000, 35_000), by: null },
      ],
    },
    {
      id: `markets-${opensAt}`,
      topic: 'markets',
      title: 'Craft market set for next week',
      preparedBy: 'Nobody: every market that passes the bar is a candidate',
      appliedBy: 'code',
      opensAt,
      endsAt,
      options: [
        { id: 'sol', label: 'SOL', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(20_000, 50_000), by: null },
        { id: 'jup', label: 'JUP', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(15_000, 42_000), by: null },
        { id: 'eth', label: 'ETH', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(15_000, 44_000), by: null },
        { id: 'btc', label: 'BTC', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(18_000, 48_000), by: null },
        { id: 'paxg', label: 'PAXG (gold)', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(4_000, 20_000), by: null },
        { id: 'bonk', label: 'BONK', detail: 'Bar: on-chain oracle price · verified on the swap router · organic score · pool depth. The web does not read these yet.', botKey: w(3_000, 18_000), by: null },
      ],
    },
  ]
}

// The same proposals one week earlier, already decided.
export function pastResults(seed: string, now: number, champions: { tradeAvg: string; account: string; designs: [string, string] }) {
  if (!SIM_CROWD) return []
  const last = proposals(seed, voteWeek(now).opensAt - DAY_MS, champions)
  return last.map((p) => {
    const winner = [...p.options].sort((a, b) => b.botKey - a.botKey)[0]!
    const total = p.options.reduce((n, o) => n + o.botKey, 0)
    return { ...p, winner, share: winner.botKey / Math.max(1, total) }
  })
}

// One unit: KEYS. A keyboard weighs the KEYS spent on its forge; KEYS locked for the vote add one to one.
export function voteWeightKey(keyboardForgeKey: number, lockedKey: number): number {
  return Math.max(0, keyboardForgeKey) + Math.max(0, lockedKey)
}
