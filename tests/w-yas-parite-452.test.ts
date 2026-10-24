// Web Blok 452 (w-en-marka-452) · KARAR 97 · onay 80 §D-5/D-6 — the age text ("how long ago") is one format on
// three platforms. iOS Blok 383 (tools/i18n/yas_parite_383_guard.py, IOS 9fb04b7c) and RN Blok 389
// (src/sk/terminal/__tests__/yasParite389.test.ts, RN 87ffedd8) hold the same boundary table; the web had none.
//   Y1 SINIR — the web's fmtAgoT, EN and TR byte for byte, on the iOS/RN table (0 s · 59 s · 59 m · 23 h 59 m ·
//      24 h 00 m · 31 h 05 m · 100+ h; negative and fractional included).
//   Y2 NaN — a non-finite input (NaN · ±∞) counts as 0, as iOS `SKGecenSure.kisa` (`sn.isFinite ? sn : 0`) and RN.
//   Y3 DAY 0 — no output carries a day unit.
//   Y4 / Y5 SHARED — the table here is the iOS guard's `SINIR` and the RN test's `SINIR`, row for row.
// The siblings are read from git only (`SK_IOS_DIR`, default ../IOS; `SK_RN_DIR`, default ../RN). No sibling =
// not measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { fmtAgoT } from '../src/i18n/ago'
import { i18n } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const RN = resolve(process.env.SK_RN_DIR ?? resolve(ROOT, '../RN'))
const IOS_SHA = '9fb04b7c'
const RN_SHA = '87ffedd8'

const show = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

afterAll(() => void i18n.changeLanguage('en'))

/** (seconds, EN, TR) — the iOS 383 `SINIR`, row for row (Y4 measures it). */
const SINIR: ReadonlyArray<readonly [number, string, string]> = [
  [-5, '0s', '0 sn'],
  [0, '0s', '0 sn'],
  [0.4, '0s', '0 sn'],
  [59, '59s', '59 sn'],
  [59.9, '59s', '59 sn'],
  [60, '1m', '1 dk'],
  [3540, '59m', '59 dk'],
  [3599, '59m', '59 dk'],
  [3600, '1h 00m', '1 sa 00 dk'],
  [86340, '23h 59m', '23 sa 59 dk'],
  [86399, '23h 59m', '23 sa 59 dk'],
  [86400, '24h 00m', '24 sa 00 dk'],
  [111900, '31h 05m', '31 sa 05 dk'],
  [360000, '100h 00m', '100 sa 00 dk'],
  [604800, '168h 00m', '168 sa 00 dk'],
  [31536000, '8760h 00m', '8760 sa 00 dk'],
]

const at = (lang: 'en' | 'tr', ms: number) => {
  void i18n.changeLanguage(lang)
  return fmtAgoT(ms)
}

describe('Y1 boundary table', () => {
  it.each(SINIR)('%p s → EN %p · TR %p', (s, en, tr) => {
    expect(at('en', Math.round(s * 1000))).toBe(en)
    expect(at('tr', Math.round(s * 1000))).toBe(tr)
  })
})

describe('Y2 a non-finite input counts as 0 (onay 80 D-6)', () => {
  it.each([NaN, Infinity, -Infinity])('%p → 0s / 0 sn', (ms) => {
    expect(at('en', ms)).toBe('0s')
    expect(at('tr', ms)).toBe('0 sn')
  })
})

it('Y3 no day unit', () => {
  for (const lang of ['en', 'tr'] as const) for (const [s] of SINIR) expect(at(lang, Math.round(s * 1000))).not.toMatch(/gün|\d+d\b/)
})

const iosGuard = show(IOS, IOS_SHA, 'tools/i18n/yas_parite_383_guard.py')
const rnTest = show(RN, RN_SHA, 'src/sk/terminal/__tests__/yasParite389.test.ts')

const between = (text: string, start: string, end: string) => {
  const i = text.indexOf(start)
  return i < 0 ? '' : text.slice(i, text.indexOf(end, i))
}

it.skipIf(iosGuard === null)(`Y4 table = iOS 383 guard SINIR at ${IOS_SHA}`, () => {
  const rows = [...between(iosGuard!, 'SINIR = [', ']\n').matchAll(/\((-?[\d.]+), "([^"]+)", "([^"]+)"\)/g)].map((m) => [Number(m[1]), m[2], m[3]])
  expect(rows.length).toBeGreaterThan(0)
  expect(rows).toEqual(SINIR.map((r) => [...r]))
})

it.skipIf(rnTest === null)(`Y5 table = RN 389 SINIR at ${RN_SHA}`, () => {
  const rows = [...between(rnTest!, 'const SINIR', '];').matchAll(/\[(-?[\d.]+), '([^']+)', '([^']+)'\]/g)].map((m) => [Number(m[1]), m[2], m[3]])
  expect(rows.length).toBeGreaterThan(0)
  expect(rows).toEqual(SINIR.map((r) => [...r]))
})
