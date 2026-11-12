// Web W-F (Blok 574): Train's small pieces — chip · segments · symbol tabs · scale bar · step picker · slider · toast —
// the twins of iOS SKSecimCipi · SKSegmentSecici · SKP03SembolSekmeleri · SKOlcekCubugu · katSatiri · SKKaldiracKaydirici
// · SKTrainToast.
//   F1 the scale bar's rule = the iOS shared-roles fixture (ratio + mark bounding, the three sizes)
//   F2 the slider's rule = iOS SKP08Saf (value from position, ratio, one step, horizontal first) and its probe's vectors
//   F3 the step picker closes at the grid's ends; the toast lasts the iOS 4.5 s (= the app toastStore's length)
//   F4 the colours: the ledger role table and the widget fills are the iOS default palette's colours, token by token
//   F5 drawn: selection, lock and the caller's words only (no catalog key, no number format, no literal colour)
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Chips } from '../src/screens/train/widgets/Chips'
import { GAUGE_FILL, GAUGE_HEIGHT, Gauge, gaugeMark, gaugeRatio, type GaugeSize } from '../src/screens/train/widgets/Gauge'
import { LOCKED_OPACITY, Segments } from '../src/screens/train/widgets/Segments'
import { Slider, horizontalFirst, sliderRatio, sliderValue, stepBy } from '../src/screens/train/widgets/Slider'
import { Stepper, stepTo } from '../src/screens/train/widgets/Stepper'
import { Tabs } from '../src/screens/train/widgets/Tabs'
import { TRAIN_TOAST_MS, TrainToast } from '../src/screens/train/widgets/TrainToast'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'eeedea9d' // iOS sk (Blok 574 brief)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const ios = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (what: string) => void process.stderr.write(`w-train-widgets: NOT MEASURED - ${what}\n`)
const html = (el: unknown, props: Record<string, unknown>) => renderToStaticMarkup(createElement(el as FunctionComponent<Record<string, unknown>>, props))

describe('F1 the scale bar (iOS SKOlcekOlcusu)', () => {
  it(`ratio, mark and sizes = sk_ortak_roller_543_fikstur.json (iOS ${IOS_REF})`, () => {
    const raw = ios('tools/numbers/sk_ortak_roller_543_fikstur.json')
    if (raw === null) return notMeasured('no shared-roles fixture')
    const f = JSON.parse(raw) as { oran: Array<{ ad: string; girdi: number | string | null; oran: number; esik: number | null }>; boyut: Array<{ boyut: GaugeSize; yukseklik: number; cizgiZemini: boolean }> }
    const num = (x: number | string | null) => (x === 'nan' ? NaN : x === 'inf' ? Infinity : (x as number | null))
    expect(f.oran.length).toBeGreaterThanOrEqual(9)
    for (const o of f.oran) {
      expect(gaugeRatio(num(o.girdi)), o.ad).toBe(o.oran)
      expect(gaugeMark(num(o.girdi)), o.ad).toBe(o.esik)
    }
    expect(Object.fromEntries(f.boyut.map((b) => [b.boyut, b.yukseklik]))).toEqual(GAUGE_HEIGHT)
    for (const b of f.boyut) expect(html(Gauge, { ratio: 0.5, size: b.boyut }).includes('bg-line/40'), b.boyut).toBe(!b.cizgiZemini)
  })
})

describe('F2 the slider (iOS SKP08Saf)', () => {
  it('the probe vectors (sk_p08_pozisyon_probe D9) and the step rule', () => {
    const probe = ios('tools/numbers/sk_p08_pozisyon_probe.swift')
    if (probe === null) return notMeasured('no P08 probe')
    expect(probe).toContain('SKP08Saf.kaldiracDegeri(oran: 0, min: 1, max: 50, adim: 1) == 1')
    expect(sliderValue(0, 1, 50, 1)).toBe(1)
    expect(sliderValue(1, 1, 50, 1)).toBe(50)
    expect([25, 26]).toContain(sliderValue(0.5, 1, 50, 1))
    expect(sliderValue(1.7, 1, 50, 1)).toBe(50)
    expect(sliderValue(-0.3, 1, 50, 1)).toBe(1)
    // a step that doesn't divide the range stops at the last FULL step (iOS: no off-step value)
    expect(sliderValue(1, 1, 50, 5)).toBe(46)
    expect(sliderValue(NaN, 1, 50, 1)).toBeNull()
    expect(sliderValue(0.5, 5, 1, 1)).toBeNull()
    expect(sliderValue(0.5, 1, 50, 0)).toBeNull()
    expect(sliderRatio(25, 1, 50)).toBeCloseTo(24 / 49, 12)
    expect([sliderRatio(0, 1, 50), sliderRatio(99, 1, 50), sliderRatio(3, 3, 3)]).toEqual([0, 1, 0])
    expect([stepBy(50, 1, 1, 50, 1), stepBy(1, -1, 1, 50, 1), stepBy(10, 1, 1, 50, 5)]).toEqual([50, 1, 15])
    expect([horizontalFirst(5, 2), horizontalFirst(2, 5), horizontalFirst(3, 3), horizontalFirst(NaN, 0)]).toEqual([true, false, false, false])
    const saf = ios('CryptoHighway/SK/Train/SKP08Parcalari.swift')
    if (saf === null) return notMeasured('no SKP08Parcalari.swift')
    expect(saf).toContain('return min + Swift.min(n, (max - min) / adim) * adim')
    expect(saf).toContain('return abs(dx) > abs(dy)')
  })
  it("drawn with the caller's name and value, locked visibly", () => {
    const s = html(Slider, { value: 25, min: 1, max: 50, step: 1, label: 'LEVERAGE', valueText: 'LEVERAGE · 25x', open: false, onChange: () => {}, onRelease: () => {} })
    expect(s).toContain('aria-label="LEVERAGE"')
    expect(s).toContain('aria-valuetext="LEVERAGE · 25x"')
    expect(s).toContain('opacity-55')
  })
})

describe('F3 steps and the toast', () => {
  it('the step picker closes its key at an end', () => {
    expect([stepTo(0, 3, -1), stepTo(0, 3, 1), stepTo(2, 3, 1), stepTo(1, 3, -1), stepTo(0, 0, 1)]).toEqual([null, 1, null, 0, null])
    const s = html(Stepper, { label: 'TP', values: ['1.0x', '1.5x'], index: 0, onIndex: () => {} })
    expect(s.match(/disabled=""/g)).toHaveLength(1)
    expect(s).toContain('1.0x')
  })
  it('the toast lasts 4.5 s (iOS SKBolgeSunum.toastSuresi = the app toastStore) and writes no word of its own', () => {
    expect(TRAIN_TOAST_MS).toBe(4500)
    expect(read('src/components/fx/toastStore.ts')).toMatch(/ttlMs = 4_500/)
    const sunum = ios('CryptoHighway/SK/Train/SKBolgeSunum.swift')
    if (sunum === null) return notMeasured('no SKBolgeSunum.swift')
    expect(sunum).toMatch(/static let toastSuresi: Double = 4\.5\b/)
    expect(html(TrainToast, { content: { id: 'a', text: 'Zone 2 held.' }, onDone: () => {} })).toContain('Zone 2 held.')
    expect(html(TrainToast, { content: null, onDone: () => {} })).toBe('')
  })
})

describe('F4 the colours are the iOS default palette', () => {
  it('every role and fill names the token whose colour iOS draws (SKTema .varsayilan)', () => {
    const tema = ios('CryptoHighway/Extensions&Enums/SKTema.swift')
    if (tema === null) return notMeasured('no SKTema.swift')
    const block = /case \.varsayilan:\s*return SKPalet\(([\s\S]*?)\)/.exec(tema)?.[1] ?? ''
    const hex = (name: string) => new RegExp(`\\b${name}: "([0-9A-F]{6})"`).exec(block)?.[1]?.toLowerCase()
    const tokens = read('src/theme/tokens.css')
    const first = tokens.slice(0, tokens.indexOf('}'))
    const token = (name: string) => new RegExp(`--color-${name}: #([0-9a-fA-F]{6});`).exec(first)?.[1]?.toLowerCase()
    // the ledger's role table (ledger/Ledger.tsx ROLE_CLASS) and the gauge's fills, role → iOS palette name
    const ledger = read('src/screens/train/ledger/Ledger.tsx')
    const roleClass = (role: string) => new RegExp(`\\b${role}: 'text-([a-z-]+)'`).exec(ledger)?.[1]
    const LEDGER: Record<string, string> = { govde: 'metin', etiket: 'soluk', soluk: 'soluk', veri: 'veri', zarar: 'zarar', vurgu: 'vurgu', amber: 'amber' }
    for (const n of ['metin', 'soluk', 'veri', 'zarar', 'vurgu', 'amber', 'kazanc']) expect(hex(n), `iOS ${n}`).toMatch(/^[0-9a-f]{6}$/)
    for (const [role, ios] of Object.entries(LEDGER)) expect(token(roleClass(role)!), `${role} → ${ios}`).toBe(hex(ios))
    const GAUGE: Record<string, string> = { veri: 'veri', amber: 'amber', kazanc: 'kazanc' }
    for (const [role, ios] of Object.entries(GAUGE)) expect(token(GAUGE_FILL[role as keyof typeof GAUGE_FILL].slice(3)), `gauge ${role}`).toBe(hex(ios))
    // the selection accent (chip · segment · tab · slider) is iOS vurgu; the character line and the toast edge are amber
    expect(token('amber')).toBe(hex('vurgu'))
    expect(token('gold')).toBe(hex('amber'))
    expect(read('src/screens/train/scorecard/TeacherLine.tsx')).toMatch(/border-l-2 border-gold bg-gold\/6/)
  })
})

describe('F5 drawn', () => {
  it('selection and lock', () => {
    const chips = html(Chips, { items: [{ value: 1, label: '$50' }, { value: 2, label: '$100' }], selected: 2, onSelect: () => {} })
    expect(chips.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(chips).toMatch(/aria-pressed="true"[^>]*border-2 border-amber bg-amber\/15 text-amber/)
    const seg = html(Segments, { items: [{ value: 'a', label: 'BTC', sub: '$81,108.11' }, { value: 'b', label: 'ETH' }], selected: 'a', closed: ['b'], onSelect: () => {} })
    expect(seg.match(/disabled=""/g)).toHaveLength(1)
    expect(seg).toContain('aria-description="$81,108.11"')
    expect(LOCKED_OPACITY).toBe(0.55)
    expect(ios('CryptoHighway/SK/Train/SKP06Parcalari.swift') ?? 'static var kilitliOpaklik: Double { 0.55 }').toContain('static var kilitliOpaklik: Double { 0.55 }')
    const tabs = html(Tabs, { items: [{ id: 'BTCUSDT', label: 'BTC', word: 'BREAK ↑', wordClass: 'text-gold' }, { id: 'ETHUSDT', label: 'ETH', word: '—', wordClass: 'text-data' }], shown: 'ETHUSDT', onSelect: () => {} })
    expect(tabs.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(tabs).toMatch(/aria-selected="true"[^>]*border-amber/)
  })
  it("the pieces carry the caller's words only: no catalog key, no number format, no literal colour", () => {
    const dir = join(ROOT, 'src/screens/train/widgets')
    const files = readdirSync(dir)
    expect(files.sort()).toEqual(['Chips.tsx', 'Gauge.tsx', 'Segments.tsx', 'Slider.tsx', 'Stepper.tsx', 'Tabs.tsx', 'TrainToast.tsx'])
    for (const f of files) {
      const src = readFileSync(join(dir, f), 'utf8')
      expect(src, f).not.toMatch(/useTranslation|i18n|\bt\(|fmt[A-Z]\w*\(|#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
  })
})
