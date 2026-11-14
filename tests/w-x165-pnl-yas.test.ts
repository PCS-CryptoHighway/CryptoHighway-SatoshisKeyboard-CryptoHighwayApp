// X165 web (KARAR 153 K3; Server 08caa31a · iOS 20fd10cc · RN d58a5540 landed). Measured first:
//   · Liveness: NOT needed on the web. The web card marks SK_1 / CH_13 rows itself with the feed's tick every 250 ms
//     (§4.6, display only; PositionPanel ServerPositionCard), so iOS's 30 s cache freeze (X165 Ö3) has no web twin; the web
//     opens no `pnlUpdate` / `equityUpdate` reader and shows no top-bar uPnL (grep 0).
//   · Age: NEEDED. With the feed OFFLINE or the coin quiet, the card kept marking with the last tick and showed the number
//     plain, without its age — the K3 case. Now: older than 5 s → faded 0.6 + «last seen · N s» (the Server-copied word).
//   A1 pnlAge = iOS PnlYas.hal, claim for claim (x165_pnl_yas_guard HAL table, in ms).
//   A2 both position cards (server rows and local) go through one PnlValue with the tick's own moment.
//   A3 the word is the approved Server copy, both languages, the same as iOS `sk.terminal.sonGorulenKisa`.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'
import { PNL_FADED_OPACITY, PNL_FRESH_MS, pnlAge } from '../src/screens/terminal/pnlAge'
import { STALE_MS } from '../src/sim/prices'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

describe('A1 · the age rule (iOS PnlYas.hal)', () => {
  const T0 = 1_794_571_200_500
  it.each([
    [T0 + 1_000, 'fresh'],
    [T0 + 5_000, 'fresh'], // the edge is fresh
    [T0 + 5_001, 'faded:5'],
    [T0 + 6_000, 'faded:6'],
    [T0 + 36_400, 'faded:36'], // as old as the X159 freeze
    [T0 + 6_600, 'faded:6'], // whole seconds, never rounded up (iOS Int division)
    [T0 - 2_000, 'fresh'], // a moment ahead (clock skew) is fresh
  ])('asOf T0, now %i → %s', (now, want) => {
    const a = pnlAge(T0, now)
    expect(a.kind === 'faded' ? `faded:${a.seconds}` : a.kind).toBe(want)
  })

  it('no moment → nothing changes (no «—», no line)', () => {
    expect(pnlAge(undefined, T0)).toEqual({ kind: 'none' })
    expect(pnlAge(null, T0)).toEqual({ kind: 'none' })
    expect(pnlAge(Number.NaN, T0)).toEqual({ kind: 'none' })
  })

  it('one threshold, the terminal’s; the faded value is OFFLINE’s 0.6', () => {
    expect(PNL_FRESH_MS).toBe(5_000)
    expect(PNL_FRESH_MS).toBe(STALE_MS)
    expect(PNL_FADED_OPACITY).toBe(0.6)
  })

  it('iOS says the same (x165_pnl_yas_guard HAL table, SKTerminalTazelik.bayat `yasMs > tazeMs`)', () => {
    const ios = process.env.SK_IOS_DIR
    if (!ios) return console.warn('NOT MEASURED: SK_IOS_DIR unset')
    const guard = readFileSync(join(resolve(ROOT, ios), 'tools/numbers/x165_pnl_yas_guard.py'), 'utf8')
    expect(guard).toContain('HAL_BEKLENEN = ["taze", "taze", "soluk:5", "soluk:6", "soluk:36", "yasYok", "yasYok", "yasYok", "soluk:7", "taze"]')
    expect(guard).toContain('dict(asOf=ISO, simdi=T0 + 5.001),')
  })
})

describe('A2 · the position cards', () => {
  const src = read('src/screens/terminal/PositionPanel.tsx')
  it('both cards (server rows and local) show their PnL through PnlValue with the tick’s own moment', () => {
    expect((src.match(/<PnlValue m=\{m\} asOf=\{live\?\.ts\} \/>/g) ?? []).length).toBe(2)
    // No PnL number is written outside PnlValue any more.
    expect((src.match(/fmtSignedUsd\(m\.pnlNet/g) ?? []).length).toBe(1)
  })
  it('the age reads the wall clock the tick was stamped with (sim/prices `this.ts = now` = Date.now())', () => {
    expect(src).toContain("const age = m ? pnlAge(asOf, Date.now()) : ({ kind: 'none' } as const)")
    expect(read('src/sim/prices.ts')).toContain('const now = Date.now()')
  })
  it('faded → the number and its % at 0.6, and the line under them', () => {
    expect(src).toContain("style={faded ? { opacity: PNL_FADED_OPACITY } : undefined}")
    expect(src).toContain("{t('terminal:sonGorulenKisa', { p1: age.seconds })}")
  })
  it('the client still computes no money: the card stays display only (§4.6), no new writer', () => {
    expect(src).toContain('// Display only (§4.6)')
    expect(read('src/screens/terminal/pnlAge.ts')).not.toMatch(/markPosition|pnlNet|fetch|api\//)
  })
})

describe('A3 · the word', () => {
  it('«last seen · N s» / «son görülen · N sn», the Server copy iOS reads as sk.terminal.sonGorulenKisa', () => {
    const r = resources as unknown as Record<string, Record<string, Record<string, string>>>
    expect(r.en!.terminal!.sonGorulenKisa).toBe('last seen · {{p1}} s')
    expect(r.tr!.terminal!.sonGorulenKisa).toBe('son görülen · {{p1}} sn')
    const ios = process.env.SK_IOS_DIR
    if (!ios) return console.warn('NOT MEASURED: SK_IOS_DIR unset')
    const en = readFileSync(join(resolve(ROOT, ios), 'CryptoHighway/Localization/en.lproj/Localizable.strings'), 'utf8')
    const tr = readFileSync(join(resolve(ROOT, ios), 'CryptoHighway/Localization/tr.lproj/Localizable.strings'), 'utf8')
    expect(en).toContain('"sk.terminal.sonGorulenKisa" = "last seen · %d s";')
    expect(tr).toContain('"sk.terminal.sonGorulenKisa" = "son görülen · %d sn";')
  })
})
