// The chart time axis reads the player's own clock (w-grafik-saat). The chart library labels UTC by default, so at
// 13:15 in Istanbul the web terminal read 10:15 while iOS and RN (toLocaleTimeString) read 13:15. One source for every
// chart: `src/components/charts/axis.ts` › applyTimeAxis; no other time formatter may sit next to a chart.
process.env.TZ = 'Europe/Istanbul' // UTC+3 all year: a UTC label is three hours off and cannot pass by accident

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TickMarkType, type IChartApi, type ISeriesApi, type Time } from 'lightweight-charts'
import { applyAxis, applyTimeAxis, axisTime } from '../src/components/charts/axis'

const ROOT = resolve(import.meta.dirname, '..')
const AT_1015_UTC = Date.UTC(2026, 9, 8, 10, 15) / 1000 // 13:15 in Istanbul
const LATE_EVENING_UTC = Date.UTC(2026, 9, 8, 21, 30) / 1000 // already 9 October in Istanbul

type Options = {
  localization?: { locale?: string; timeFormatter?: (t: Time) => string; priceFormatter?: (p: number) => string }
  timeScale?: { tickMarkFormatter?: (t: Time, mark: TickMarkType, locale: string) => string | null }
}

function fakeChart() {
  const calls: Options[] = []
  const merged: Options = {}
  const chart = {
    applyOptions: (o: Options) => {
      calls.push(o)
      merged.localization = { ...merged.localization, ...o.localization }
      merged.timeScale = { ...merged.timeScale, ...o.timeScale }
    },
  } as unknown as IChartApi
  return { chart, calls, merged }
}
const fakeSeries = { applyOptions: () => undefined } as unknown as ISeriesApi<'Candlestick'>

describe('chart time axis in the player clock', () => {
  it('the test clock is really off UTC (otherwise nothing below could catch a UTC label)', () => {
    expect(new Date(AT_1015_UTC * 1000).getHours()).toBe(13)
  })

  it('axisTime reads local time, 24 h, in both languages', () => {
    expect(axisTime(AT_1015_UTC, 'en')).toBe('13:15')
    expect(axisTime(AT_1015_UTC, 'tr')).toBe('13:15')
  })

  it('applyTimeAxis sets the crosshair label and the tick labels to local time', () => {
    for (const lang of ['en', 'tr'] as const) {
      const { chart, merged } = fakeChart()
      applyTimeAxis(chart, lang)
      expect(merged.localization?.locale).toBe(lang === 'tr' ? 'tr-TR' : 'en-US')
      expect(merged.localization?.timeFormatter?.(AT_1015_UTC as Time)).toBe('13:15')
      const tick = merged.timeScale!.tickMarkFormatter!
      expect(tick(AT_1015_UTC as Time, TickMarkType.Time, 'x')).toBe('13:15')
      expect(tick(AT_1015_UTC as Time, TickMarkType.TimeWithSeconds, 'x')).toBe('13:15')
      // A day boundary is the local date: 21:30 UTC is already the 9th in Istanbul.
      expect(tick(LATE_EVENING_UTC as Time, TickMarkType.DayOfMonth, 'x')).toBe(lang === 'tr' ? '9 Eki' : 'Oct 9')
      expect(tick(LATE_EVENING_UTC as Time, TickMarkType.Year, 'x')).toBe('2026')
    }
  })

  it('a language switch re-forms the time axis; a digits-only change leaves it', () => {
    const { chart, calls } = fakeChart()
    let state = applyAxis(chart, fakeSeries, 83_000, 'en', null)
    const timeCalls = () => calls.filter((c) => c.timeScale?.tickMarkFormatter).length
    expect(timeCalls()).toBe(1)
    state = applyAxis(chart, fakeSeries, 500, 'en', state)
    expect(timeCalls()).toBe(1)
    applyAxis(chart, fakeSeries, 500, 'tr', state)
    expect(timeCalls()).toBe(2)
  })
})

describe('one time formatter for every chart', () => {
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(name)) files.push(p)
    }
  }
  walk(join(ROOT, 'src'))
  walk(join(ROOT, 'packages/sk-core/src'))
  const rel = (p: string) => relative(ROOT, p)

  it('every createChart is followed by applyTimeAxis on the same chart', () => {
    const charts = files.filter((f) => /\bcreateChart\(/.test(readFileSync(f, 'utf8')))
    // Web Blok 572 W-B: the Train chart (screens/train/chart/TrainChart.tsx) is the third wrapper; the same clock rule.
    expect(charts.map(rel).sort()).toEqual(['src/components/charts/CandleChart.tsx', 'src/screens/terminal/PriceChart.tsx', 'src/screens/train/chart/TrainChart.tsx'])
    for (const f of charts) expect(readFileSync(f, 'utf8'), rel(f)).toMatch(/applyTimeAxis\(chart, currentLang\(\)\)/)
  })

  it('no chart time formatter outside axis.ts', () => {
    const own = files.filter((f) => /\b(timeFormatter|tickMarkFormatter)\b/.test(readFileSync(f, 'utf8'))).map(rel)
    expect(own).toEqual(['src/components/charts/axis.ts'])
  })
})
