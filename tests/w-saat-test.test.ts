// Web Blok 135 (w-saat-test): tests do not depend on the wall clock.
// Emsal Blok 134 (bc92fa9): a w-kaynak-2 fixture lived on 10-08 while the store's day turned at the real UTC midnight
// → red from 00:00 UTC. Measured here: the full suite under the shifted test clock (tests/setup/saat.ts, SK_TEST_NOW)
// at UTC 23:59:30, 00:00:30, month end, year end and +10 days → the only break was api-live's two-real-clocks test,
// which now skips (not measured) under the shift. No product code changed.
//   C1 one test clock: both vitest configs load tests/setup/saat.ts first; without SK_TEST_NOW it changes nothing
//   C2 a test that reads the real clock (Date.now(), new Date(), Date()) is named here with its count and why
//   C3 a fixture that writes a fixed calendar day into a day/window field (windowStart, claimDay, serverNow, endsAt…)
//      is named here with its count; a new one is red until it is shown to hold at the 5 instants
//   C2/C3 an exception whose count no longer matches the file is stale (red)
//   C4 the live clock test skips under the shifted clock (it compares two real clocks)
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

export const REAL = /\bDate\.now\(\s*\)|\bnew Date\(\s*\)|(?<![\w.])Date\(\s*\)/g
const FIELDS = 'windowStart|claimDay|dayKey|today|todayUtc|utcDay|serverNow|day|gun|gunAnahtari|cycleStart|weekStart|resetAt|closesAt|endsAt|trialEndsAt'
export const FIXED = new RegExp(`\\b(${FIELDS})\\s*:\\s*(new Date\\(\\s*['"\\d][^)]*\\)|Date\\.UTC\\([^)]*\\)|['"]20\\d{2}-\\d{2}-\\d{2}[^'"]*['"]|Date\\.parse\\([^)]*\\))`, 'g')

const SHIFT_OK = 'measured Blok 135: green at the 5 shifted instants'
// file → [count, why]
export const REAL_CLOCK: Record<string, [number, string]> = {
  'tests/w-train-p04.test.ts': [1, 'W-4: a waiting zone\'s end (bitisMs) and the campaign opening are the test\'s now + an offset; the view\'s 1 s clock reads the same real clock (relative only)'],
  'tests/w-train-p03.test.ts': [1, 'W-3: the call window\'s end is the test\'s now + 42 s and the view\'s own 1 s clock reads the same real clock (relative only, no fixed day)'],
  'tests/api-live.test.ts': [4, 'live server: polling deadline + the two-real-clocks offset (skips under SK_TEST_NOW, C4)'],
  'tests/ilerleme-sunucu.test.ts': [3, `serverNow derived from the test's now, not a fixed day; ${SHIFT_OK}`],
  'tests/w-beat-247.test.ts': [1, 'Blok 247 stub: GET /sk/path answers serverNow = the test\'s own now (offset 0, relative); trial is null'],
  'tests/w-info-101.test.ts': [1, `trialEndsAt = now + 1e6 ms (relative); ${SHIFT_OK}`],
  'tests/w-x164-canli-oncelik.test.ts': [2, 'X164: both reads run under vi.useFakeTimers with Date faked at the iOS probe T0 (the fetch stub stamps a poll, the listener its offset from T0); no wall clock, no fixed day'],
  'tests/w-strike-sunucu.test.ts': [3, `First Strike under vi.useFakeTimers: endsAtMs − now and two quote stamps (relative); ${SHIFT_OK}`],
  'tests/w-x144-son-islem-grafik.test.ts': [1, 'X144: the text «closedMinuteSeen(candles, Date.now())» is a source-scan string of PriceChart.tsx; the test reads no clock (its moments are fixed numbers, relative only)'],
  'tests/w-x165-pnl-yas.test.ts': [3, 'X165: «pnlAge(asOf, Date.now())» and sim/prices «const now = Date.now()» are source-scan strings (and one comment); pnlAge is driven with fixed T0 offsets, no clock read'],
}
export const FIXED_DAY: Record<string, [number, string]> = {
  'packages/sk-core/tests/field.test.ts': [1, SHIFT_OK],
  'packages/sk-core/tests/m5.test.ts': [1, SHIFT_OK],
  'tests/crowd-gate.test.ts': [2, SHIFT_OK],
  'tests/ilerleme-sunucu.test.ts': [5, SHIFT_OK],
  'tests/m6.test.ts': [1, SHIFT_OK],
  'tests/m7.test.ts': [1, SHIFT_OK],
  'tests/m8.test.ts': [1, SHIFT_OK],
  'tests/m9.test.ts': [1, SHIFT_OK],
  'tests/w-info-cutoff-klavye.test.ts': [1, `Blok 149: competition.windowStart pinned to NOW's day (w-saat-yilsonu Y2); ${SHIFT_OK}`],
  'tests/w-info-sunucu-sayac.test.ts': [2, `Blok 149: + competition.windowStart pinned to NOW's day (w-saat-yilsonu Y3); ${SHIFT_OK}`],
  'tests/w-kaynak-2.test.ts': [1, `Blok 134: competition.windowStart pinned to the fixture's day (both sides fixed); ${SHIFT_OK}`],
  'tests/w-odul-kalan.test.ts': [1, SHIFT_OK],
  'tests/web4-sunucu.test.ts': [2, SHIFT_OK],
  'tests/web5-sunucu.test.ts': [3, SHIFT_OK],
}

const walk = (d: string): string[] =>
  readdirSync(join(ROOT, d), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${d}/${e.name}`) : /\.test\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : [],
  )
const SELF = 'tests/w-saat-test.test.ts'
export const testFiles = () => [...walk('tests'), ...walk('packages/sk-core/tests')].filter((f) => f !== SELF).sort()

export function counts(files: ReadonlyArray<string>, re: RegExp, readFile: (f: string) => string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const f of files) {
    const n = (readFile(f).match(re) ?? []).length
    if (n) out[f] = n
  }
  return out
}
// What differs from the named list: new or grown files (red) and stale names (red).
export function diff(found: Record<string, number>, named: Record<string, [number, string]>): string[] {
  const out: string[] = []
  for (const [f, n] of Object.entries(found)) if (named[f]?.[0] !== n) out.push(`${f}: ${n} found, ${named[f]?.[0] ?? 0} named`)
  for (const [f, [n]] of Object.entries(named)) if (!(f in found)) out.push(`${f}: named ${n}, found 0 (stale)`)
  return out
}

describe('C1 · one test clock', () => {
  it('both vitest configs load tests/setup/saat.ts before anything else', () => {
    expect(read('vitest.config.ts')).toMatch(/setupFiles: \['tests\/setup\/saat\.ts', /)
    expect(read('packages/sk-core/vitest.config.ts')).toMatch(/setupFiles: \['\.\.\/\.\.\/tests\/setup\/saat\.ts', /)
  })

  it.skipIf(!!process.env.SK_TEST_NOW)('without SK_TEST_NOW the clock is the real one', () => {
    const real = performance.timeOrigin + performance.now()
    expect(Math.abs(Date.now() - real)).toBeLessThan(5_000)
    expect(Math.abs(new Date().getTime() - real)).toBeLessThan(5_000)
  })

  it.runIf(!!process.env.SK_TEST_NOW)('with SK_TEST_NOW the clock starts there and ticks', () => {
    const at = Date.parse(process.env.SK_TEST_NOW!)
    expect(Date.now() - at).toBeGreaterThanOrEqual(0)
    expect(Date.now() - at).toBeLessThan(15 * 60_000)
  })
})

describe('C2 · C3 · the wall clock and fixed days in tests are named', () => {
  const files = testFiles()
  it('C2 real-clock readers = REAL_CLOCK (no new one, no stale one)', () => {
    expect(diff(counts(files, REAL, read), REAL_CLOCK)).toEqual([])
  })
  it('C3 fixed calendar days in day/window fields = FIXED_DAY (no new one, no stale one)', () => {
    expect(diff(counts(files, FIXED, read), FIXED_DAY)).toEqual([])
  })
  it('every exception says why', () => {
    for (const [f, [, why]] of [...Object.entries(REAL_CLOCK), ...Object.entries(FIXED_DAY)]) expect(why.length, f).toBeGreaterThan(20)
  })
  it('the detectors bite (synthetic)', () => {
    const at = (src: string, re: RegExp) => counts(['x.test.ts'], re, () => src)
    expect(at('const t = Date.now()', REAL)).toEqual({ 'x.test.ts': 1 })
    expect(at('const t = new Date()', REAL)).toEqual({ 'x.test.ts': 1 })
    expect(at("new Date('2026-10-08')", REAL)).toEqual({})
    expect(at('x.getDate()', REAL)).toEqual({})
    expect(at("{ windowStart: Date.UTC(2026, 9, 8) }", FIXED)).toEqual({ 'x.test.ts': 1 })
    expect(at("{ claimDay: '2026-10-01' }", FIXED)).toEqual({ 'x.test.ts': 1 })
    expect(at("{ serverNow: new Date('2026-10-08T00:00:00Z').toISOString() }", FIXED)).toEqual({ 'x.test.ts': 1 })
    expect(at('{ windowStart: start }', FIXED)).toEqual({})
    expect(diff({ a: 2 }, { a: [1, 'x'] })).toHaveLength(1)
    expect(diff({}, { a: [1, 'x'] })).toEqual(['a: named 1, found 0 (stale)'])
  })
})

describe('C4 · the live clock test', () => {
  it('skips under the shifted clock (two real clocks cannot be compared there)', () => {
    expect(read('tests/api-live.test.ts')).toMatch(/it\.skipIf\(!!process\.env\.SK_TEST_NOW\)\('the server clock, measured with half the round trip/)
  })
})
