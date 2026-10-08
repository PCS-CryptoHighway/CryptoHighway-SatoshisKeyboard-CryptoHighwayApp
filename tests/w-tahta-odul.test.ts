// W-tr-lfk-odul (2026-10-08, Blok 85) part 2 · DERSLER KARAR 76 (b): the Leaderboards reward column is paid from the
// same pools as the Server, but it is a second copy (Kural 3). Until the Server's board row carries its own `reward`
// (a Server slice), this guard reads the Server's source and compares; any difference is red.
//   O1 the web lane table `BOARD_REWARDS` = the Server's `KULVARLAR` (sk-kesim/kesim.rules.ts), lane by lane.
//   O2 the pools behind it: web `DEMO.rewards` = Server `sk.config.ts` `DEMO.rewards`; `LANE_POOL_KEYS`, `PAID_RANKS`
//      and the curve (`laneReward`, every rank 0…101 for every pool in the table) are the same numbers.
//   O3 the screens that draw a board reward (Leaderboards, Arcade) read the table, not their own pool.
// The Server source is read from git (`SK_SERVER_DIR`, default ../Server; `SK_SERVER_REF`, default origin/sk), so a
// local Server working tree in any state cannot make it green. No Server checkout (CI) = ⚪ not measured (skipped).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { LANE_POOL_KEYS, PAID_RANKS, laneReward } from '@ch/sk-core/rules/rewards'
import { BOARD_REWARDS } from '../src/store/boardRewards'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = existsSync(resolve(SERVER, '.git'))

type Odul = { tip: 'keys'; pool: number } | { tip: 'h2o-gold'; h2oPool: number; goldPool: number }
type ServerSide = {
  KULVARLAR: readonly { id: string; odul: Odul }[]
  DEMO: { rewards: Record<string, number> }
  LANE_POOL_KEYS: number
  PAID_RANKS: number
  laneReward: (rank: number, pool?: number, paid?: number) => number
}

let tmp = ''
let server: ServerSide | null = null

beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-tahta-odul-'))
  // The pure rule files only (sk_saf_kural_guard: no prisma, no express), at the ref, outside any working tree.
  const tar = execFileSync('git', ['-C', SERVER, 'archive', REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  const kesim = (await import(join(tmp, 'src/features/sk-kesim/kesim.rules.ts'))) as Pick<ServerSide, 'KULVARLAR'>
  const config = (await import(join(tmp, 'src/features/sk-cekirdek/sk.config.ts'))) as Pick<ServerSide, 'DEMO'>
  const rules = (await import(join(tmp, 'src/features/sk-ilerleme/rewards.rules.ts'))) as Pick<ServerSide, 'LANE_POOL_KEYS' | 'PAID_RANKS' | 'laneReward'>
  server = { ...kesim, ...config, ...rules }
}, 60_000)

afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true })
})

describe.skipIf(!PRESENT)('O1 · the lane table is the Server’s', () => {
  it('every Server lane, the same reward, no extra web lane', () => {
    const theirs = Object.fromEntries(server!.KULVARLAR.map((k) => [k.id, k.odul]))
    expect(Object.keys(theirs).length).toBeGreaterThanOrEqual(13)
    expect(BOARD_REWARDS).toEqual(theirs)
  })
})

describe.skipIf(!PRESENT)('O2 · the pools and the curve are the same numbers', () => {
  it('DEMO.rewards', () => {
    expect(Object.keys(server!.DEMO.rewards).length).toBeGreaterThan(10)
    expect(DEMO.rewards).toEqual(server!.DEMO.rewards)
  })

  it('LANE_POOL_KEYS and PAID_RANKS', () => {
    expect(LANE_POOL_KEYS).toBe(server!.LANE_POOL_KEYS)
    expect(PAID_RANKS).toBe(server!.PAID_RANKS)
  })

  it('laneReward, rank 0…101, every pool in the table', () => {
    const pools = new Set<number>([LANE_POOL_KEYS])
    for (const r of Object.values(BOARD_REWARDS)) for (const p of r.tip === 'keys' ? [r.pool] : [r.h2oPool, r.goldPool]) pools.add(p)
    expect(pools.size).toBeGreaterThan(3)
    for (const pool of pools) for (let rank = 0; rank <= 101; rank++) expect(laneReward(rank, pool), `${pool} #${rank}`).toBe(server!.laneReward(rank, pool))
  })
})

describe('O3 · the screens read the table', () => {
  const SCREENS = ['src/screens/Leaderboards.tsx', 'src/screens/Arcade.tsx']
  // A pool of their own: a DEMO pool, the 625 literal, or laneReward with the default pool.
  const OWN = /DEMO\.rewards|\b625\b|laneReward\(\s*[\w.]+\s*\)/

  it('Leaderboards and Arcade draw rewards from BOARD_REWARDS only', () => {
    const bad = SCREENS.flatMap((f) =>
      readFileSync(resolve(ROOT, f), 'utf8')
        .split('\n')
        .map((l, i) => [`${f}:${i + 1}`, l] as const)
        .filter(([, l]) => !/^\s*(\/\/|\*)/.test(l) && OWN.test(l))
        .map(([at]) => at),
    )
    expect(bad).toEqual([])
    for (const f of SCREENS) expect(readFileSync(resolve(ROOT, f), 'utf8'), f).toMatch(/boardRewards/)
  })
})
