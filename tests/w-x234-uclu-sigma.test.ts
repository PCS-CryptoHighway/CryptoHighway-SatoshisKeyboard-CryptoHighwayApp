// X234 (X224 frame 2 · window-tr-375.png): the three cells above the P18 chart, measured at 375 / 393 / 1500 EN + TR
// (karne/web/kucukler5/x234-olcum-{once,sonra}.json). Before: a 6-digit price (118.8 px) in a 110.3 px column was CUT
// («$100,000.…», a wrong price) and the price met the volume 6–8 px apart. After:
//   F1 FitValue = iOS `skTekSatir` (one line, shrink to fit, floor 0.76 = `SKMetinSozlesmesi.asgariOlcek`).
//   F2 every equal-column big value (the watch triples P03 · P16 · P18 and the scorecards' equal columns) goes through
//      it; none is a bare `truncate` span any more.
//   F3 the watch triples keep 12 px between columns (was 6): measured min gap 12.4 px at 375, no cell cut.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIT_MIN, fitScale } from '../src/components/layout/FitValue'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

describe('F1 · fitScale (iOS minimumScaleFactor)', () => {
  it('the floor is iOS’s asgariOlcek', () => {
    expect(FIT_MIN).toBe(0.76)
    const ios = process.env.SK_IOS_DIR
    if (!ios) return console.warn('NOT MEASURED: SK_IOS_DIR unset, iOS asgariOlcek not read')
    const guard = readFileSync(join(resolve(ROOT, ios), 'tools/numbers/metin_sigma_guard.py'), 'utf8')
    expect(guard).toContain('`SKMetinSozlesmesi.asgariOlcek == 0.76`')
  })

  it('fits → 1; the measured 375 case (118.8 in 110.3) → 0.928; never below the floor', () => {
    expect(fitScale(110.3, 108)).toBe(1)
    expect(fitScale(110.3, 110.3)).toBe(1)
    expect(fitScale(110.3, 118.8)).toBe(0.928)
    expect(fitScale(50, 200)).toBe(FIT_MIN)
  })

  it('nothing to measure (0, NaN, negative) → 1: the value stays as the class draws it', () => {
    expect(fitScale(0, 100)).toBe(1)
    expect(fitScale(100, 0)).toBe(1)
    expect(fitScale(Number.NaN, 100)).toBe(1)
    expect(fitScale(100, Number.NaN)).toBe(1)
    expect(fitScale(-5, 100)).toBe(1)
  })

  it('the component re-fits on the column’s width and on a new value, not on its own box', () => {
    const src = read('src/components/layout/FitValue.tsx')
    expect(src).toContain('const host = el.parentElement')
    expect(src).toContain('ro.observe(host)')
    expect(src).toContain('}, [children])')
    expect(src).toContain("el.style.fontSize = ''")
    expect(src).toContain('className={`block truncate ${className}`}')
  })
})

describe('F2 · equal-column big values go through FitValue', () => {
  const FILES: Array<[string, number]> = [
    ['src/screens/train/patterns/Flow.tsx', 1],
    ['src/screens/train/patterns/ImpulseParts.tsx', 2],
    ['src/screens/train/patterns/BreakoutParts.tsx', 2],
    ['src/screens/train/patterns/BinaryParts.tsx', 1],
    ['src/screens/train/patterns/BinaryScorecard.tsx', 1],
    ['src/screens/train/patterns/tp-sl-tur/P12Parts.tsx', 1],
  ]
  it.each(FILES)('%s: %i big value(s) through FitValue', (f, n) => {
    const src = read(f)
    expect((src.match(/<FitValue className=\{?[`"]text-lg font-bold tabular-nums/g) ?? []).length).toBe(n)
  })

  it('no bare truncate big value left in these files (P12Parts keeps its two full-width NET lines, one column)', () => {
    const left: Record<string, number> = { 'src/screens/train/patterns/tp-sl-tur/P12Parts.tsx': 2 }
    for (const [f] of FILES) expect((read(f).match(/truncate text-lg font-bold/g) ?? []).length, f).toBe(left[f] ?? 0)
  })
})

describe('F3 · the watch triples breathe', () => {
  it.each([
    ['src/screens/train/patterns/Flow.tsx', 'data-p18-cells'],
    ['src/screens/train/patterns/ImpulseParts.tsx', 'data-p16-triple'],
    ['src/screens/train/patterns/BreakoutParts.tsx', 'data-p03-triple'],
  ])('%s %s: 12 px between columns', (f, attr) => {
    expect(read(f)).toContain(`<div className="flex items-start gap-3" ${attr}>`)
  })

  it('the measurement is on file: before cut at 375, after none cut and the narrowest price–volume gap ≥ 12 px', () => {
    type Row = { width: number; name: string; cells: Array<{ truncated: boolean; scale?: number }> | null; gapPriceVol: number }
    const before = JSON.parse(read('karne/web/kucukler5/x234-olcum-once.json')) as Row[]
    const after = JSON.parse(read('karne/web/kucukler5/x234-olcum-sonra.json')) as Row[]
    expect(before.filter((r) => r.width === 375 && r.cells?.some((c) => c.truncated)).length).toBeGreaterThan(0)
    expect(after.length).toBe(before.length)
    expect(after.every((r) => r.cells != null)).toBe(true)
    expect(after.filter((r) => r.cells!.some((c) => c.truncated))).toEqual([])
    expect(Math.min(...after.map((r) => r.gapPriceVol))).toBeGreaterThanOrEqual(12)
    expect(after.every((r) => r.cells!.every((c) => (c.scale ?? 1) >= FIT_MIN))).toBe(true)
  })
})
