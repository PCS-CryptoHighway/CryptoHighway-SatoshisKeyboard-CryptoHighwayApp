// W-tr-lfk-odul (2026-10-08, Blok 85) part 2 · DERSLER KARAR 76 (b): the Leaderboards reward column is paid from the
// same pools as the Server, but it is a second copy (Kural 3). Until the Server's board row carries its own `reward`
// (a Server slice), this guard reads the Server's source and compares; any difference is red.
//   O1 the web lane table `BOARD_REWARDS` = the Server's `KULVARLAR` (sk-kesim/kesim.rules.ts), lane by lane.
//   O2 the pools behind it: web `DEMO.rewards` = Server `sk.config.ts` `DEMO.rewards`; `LANE_POOL_KEYS`, `PAID_RANKS`
//      and the curve (`laneReward`, every rank 0…101 for every pool in the table) are the same numbers.
//   O3 the screens that draw a board reward (Leaderboards, Arcade) read the table, not their own pool.
//   O4 (W-odul-kalan, Blok 88) a rank's reward is what the Server pays for it: every Fun lane pays H2O AND gold
//      (`buildCutoffRecord` line, rank 1…101), every KEYS lane the curve in key units; the drawn text carries both
//      Fun amounts (the column showed H2O only), in EN and TR, and no board screen formats H2O alone.
// The Server source is read from git (`SK_SERVER_DIR`, default ../Server; `SK_SERVER_REF`, default origin/sk), so a
// local Server working tree in any state cannot make it green. No Server checkout (CI) = ⚪ not measured (skipped).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { LANE_POOL_KEYS, PAID_RANKS, laneReward } from '@ch/sk-core/rules/rewards'
import { KEY_PER_KEYS, fmtAmount } from '@ch/sk-core/core/format'
import { setLang } from '../src/i18n'
import { BOARD_REWARDS, rankReward } from '../src/store/boardRewards'
import { boardRewardLines, boardRewardText } from '../src/screens/boardRewardText'
import type { ServerLane } from '../src/api/sk'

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
  buildCutoffRecord: (a: Record<string, unknown>) => { lines: { lane: string; key: number; h2o: number; gold: number }[] }
}

let tmp = ''
let server: ServerSide | null = null

beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-tahta-odul-'))
  // The pure rule files only (sk_saf_kural_guard: no prisma, no express), at the ref, outside any working tree.
  const tar = execFileSync('git', ['-C', SERVER, 'archive', REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  const kesim = (await import(join(tmp, 'src/features/sk-kesim/kesim.rules.ts'))) as Pick<ServerSide, 'KULVARLAR' | 'buildCutoffRecord'>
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
    expect(readFileSync(resolve(ROOT, SCREENS[0]), 'utf8')).toMatch(/boardRewards/)
    // W-5 (Blok 467, orkestra 467d): the Arcade board is the server's, which pays nothing on it → no reward column.
    expect(readFileSync(resolve(ROOT, SCREENS[1]), 'utf8')).not.toMatch(/boardRewards|rankReward\(/)
  })
})

const FUN_LANES = ['play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena'] as const satisfies readonly ServerLane[]

describe.skipIf(!PRESENT)('O4 · a rank pays what the Server pays: H2O and gold', () => {
  it('every Fun lane, rank 1…101: the H2O and the gold of the Server’s cutoff line', () => {
    for (const lane of FUN_LANES) {
      for (let rank = 1; rank <= 101; rank++) {
        const record = server!.buildCutoffRecord({
          id: 'o4', cutoffAt: 0, windowStart: 0, scheduled: true, craft: null, weekly: null, monthly: null,
          play: { rank: lane === 'play' ? rank : null, value: null }, [lane]: { rank }, firstKeysPaid: true, solUsd: 150, craftTrades: 0,
        })
        const line = record.lines.find((l) => l.lane === lane)!
        const mine = rankReward(lane, rank)
        expect(mine, `${lane} #${rank}`).toEqual({ key: 0, h2o: line.h2o, gold: line.gold })
        if (rank <= 100) expect(mine.gold, `${lane} #${rank} gold`).toBeGreaterThan(0)
      }
    }
  })

  it('every KEYS lane: the curve on its pool, in key units', () => {
    for (const [lane, r] of Object.entries(BOARD_REWARDS) as [ServerLane, (typeof BOARD_REWARDS)[ServerLane]][]) {
      if (r.tip !== 'keys') continue
      for (let rank = 1; rank <= 101; rank++) expect(rankReward(lane, rank), `${lane} #${rank}`).toEqual({ key: Math.round(server!.laneReward(rank, r.pool) * KEY_PER_KEYS), h2o: 0, gold: 0 })
    }
  })
})

describe('O4 · the drawn reward carries the gold', () => {
  it('a Fun rank reads "<h2o> H2O · <gold> gold" in EN and TR', () => {
    for (const lang of ['en', 'tr'] as const) {
      setLang(lang)
      for (const lane of FUN_LANES) {
        const r = rankReward(lane, 1)
        expect(r.gold).toBeGreaterThan(0)
        expect(boardRewardText(r), `${lang} ${lane}`).toBe(`${fmtAmount(r.h2o, lang, 2)} H2O · ${fmtAmount(r.gold, lang, 2)} gold`)
      }
      expect(boardRewardText({ key: 0, h2o: 0, gold: 0 })).toBe('')
      // Stacked for the Arcade board's narrow row: the same two amounts.
      const r = rankReward('arcade', 1)
      expect(boardRewardLines(r)).toEqual([`${fmtAmount(r.h2o, lang, 2)} H2O`, `${fmtAmount(r.gold, lang, 2)} gold`])
      expect(boardRewardLines({ key: 0, h2o: 0, gold: 0 })).toEqual([])
    }
    setLang('en')
  })

  it('no board screen formats H2O alone', () => {
    for (const f of ['src/screens/Leaderboards.tsx', 'src/screens/Arcade.tsx']) {
      const src = readFileSync(resolve(ROOT, f), 'utf8')
      expect(src, f).not.toMatch(/\} H2O|H2O`|h2oPool\(/)
      // The Arcade board draws no reward (W-5, Blok 467): only Leaderboards formats one.
      if (f.endsWith('Leaderboards.tsx')) expect(src, f).toMatch(/boardReward(Text|Lines)\(/)
    }
  })
})

describe('O4 · every surface that sums what cutoffs paid counts the gold', () => {
  it('Profile’s cutoff card has a gold cell next to KEYS and H2O; the wallet ⓘ counts a gold-paying record', () => {
    const profile = readFileSync(resolve(ROOT, 'src/screens/Profile.tsx'), 'utf8')
    expect(profile).toMatch(/c\.goldPaid/)
    expect(profile).toMatch(/t\('kesimKayit:gold'\)/) // the Server cutoff-record line since Blok 112 (was account cutoffs.gold)
    const info = readFileSync(resolve(ROOT, 'src/content/info/live/account.ts'), 'utf8')
    expect(info).toMatch(/r\.totalKeyUnits > 0 \|\| r\.h2o > 0 \|\| r\.goldPaid > 0/)
  })
})
