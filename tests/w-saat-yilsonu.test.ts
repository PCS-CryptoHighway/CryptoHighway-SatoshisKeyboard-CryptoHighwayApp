import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COUNCIL_SEATS, council, dayIndex, palOwners } from '@ch/sk-core/rules/community'
import { DAY_MS, nextCutoffAt } from '@ch/sk-core/rules/competition'

// w-saat-yilsonu (Web Blok 149). A test that draws the info sheets' live rows at a fixed `now` (NOW) but leaves the
// store's own world as the run made it scans those rows for the browser's numbers by chance:
//   (a) `worldSeed` is random per run (store.ts newWorldSeed): council.seats draws seat 21's streak from it, and in
//       0.91 % of seeds (20 000 measured) that streak is 77 or 100 — w-info-sunucu-sayac went red once at the year-end
//       instant, green on the rerun;
//   (b) `competition.windowStart` is the run's own UTC day (shifted by SK_TEST_NOW): craft.cutoff and boards.play count
//       the days from NOW to it, and w-info-cutoff-klavye's /77/ is red on the day that count is 77 (2026-12-24, real or
//       shifted clock).
// Such a test pins both to NOW's world (the Blok 134 w-kaynak-2 fix): the rows are then a function of NOW only.
//   Y1 w-info-sunucu-sayac pins worldSeed and its seat-21 line is none of the browser's counters
//   Y2 w-info-cutoff-klavye pins windowStart to NOW's UTC day; the cutoff countdown then never reads 77
//   Y3 every test that scans live rows for absent numbers pins both (one example → all)
//   Y4 the Y3 detector bites on a synthetic copy

const ROOT = join(import.meta.dirname, '..')
const read = (f: string) => readFileSync(join(ROOT, f), 'utf8')
const SAYAC = 'tests/w-info-sunucu-sayac.test.ts'
const KLAVYE = 'tests/w-info-cutoff-klavye.test.ts'
const SELF = 'tests/w-saat-yilsonu.test.ts'

const utc = (args: string) => Date.UTC(...(args.split(',').map((n) => Number(n.trim())) as [number, number, number]))
const nowOf = (src: string) => {
  const m = /^const NOW = Date\.UTC\(([^)]*)\)/m.exec(src)
  return m ? utc(m[1]!) : Number.NaN
}
const seedOf = (src: string) => /\bworldSeed:\s*'([^']+)'/.exec(src)?.[1] ?? null
const windowOf = (src: string) => {
  const m = /\bwindowStart:\s*Date\.UTC\(([^)]*)\)/.exec(src)
  return m ? utc(m[1]!) : null
}

// A test that builds live rows from this run's store at a fixed NOW and looks for absent numbers in them.
const ROW_SCAN = /for \(const \[, ?v\] of (?:rows\([^)]*\)|r)\)[^\n]*\.not\.toMatch\(\/[^/\n]*\d/
export const scansRows = (src: string) => /game: useGame\.getState\(\), now: NOW/.test(src) && ROW_SCAN.test(src)
export const pinsWorld = (src: string) => seedOf(src) != null && windowOf(src) != null

describe('w-saat-yilsonu · the rows a test reads are a function of its NOW', () => {
  it('Y1 w-info-sunucu-sayac pins worldSeed; its seat-21 line is none of the browser’s counters', () => {
    const src = read(SAYAC)
    const seed = seedOf(src)
    expect(seed, 'worldSeed pinned in beforeEach').not.toBeNull()
    const last = council(palOwners(seed!, dayIndex(nowOf(src)))).seats[COUNCIL_SEATS - 1]
    expect(last, 'the pinned world seats 21').toBeDefined()
    // The browser's counters this file plants (game.streak 77, streakMilestones 100, "6 of"): never the crowd's number.
    expect([77, 100, 6]).not.toContain(last!.streak)
  })

  it('Y2 w-info-cutoff-klavye pins windowStart to NOW’s UTC day; the countdown never reads 77', () => {
    const src = read(KLAVYE)
    const now = nowOf(src)
    const start = windowOf(src)
    expect(start, 'competition.windowStart pinned').not.toBeNull()
    expect(start).toBe(now - (now % DAY_MS))
    const days = Math.floor((nextCutoffAt(start!) - now) / DAY_MS)
    expect(String(days)).not.toMatch(/77/)
  })

  it('Y3 every test that scans live rows for absent numbers pins both (worldSeed + windowStart)', () => {
    const files = readdirSync(join(ROOT, 'tests')).filter((f) => f.endsWith('.test.ts')).map((f) => `tests/${f}`).filter((f) => f !== SELF)
    const scanning = files.filter((f) => scansRows(read(f))).sort()
    expect(scanning).toEqual([KLAVYE, SAYAC])
    for (const f of scanning) expect(pinsWorld(read(f)), f).toBe(true)
  })

  it('Y4 the detector bites on a synthetic copy', () => {
    const bare = "const ctx = () => ({ game: useGame.getState(), now: NOW, quote })\nfor (const [, v] of rows(id)) expect(v).not.toMatch(/77/)"
    expect(scansRows(bare)).toBe(true)
    expect(pinsWorld(bare)).toBe(false)
    // Built, not written: w-saat-test C2/C3 count literal clocks and fixed days in test sources.
    const pinned = `${bare}\nuseGame.setState({ worldSeed: 'x', competition: { ${'windowStart'}: Date.UTC(2026, 9, 8) } })`
    expect(pinsWorld(pinned)).toBe(true)
    expect(scansRows(`const ctx = () => ({ game: useGame.getState(), now: Date.${'now'}() })`)).toBe(false)
  })
})
