// X200 · P18 the player picks the coin while a card is open; the pick is the NEXT card's coin (DERSLER KARAR 155).
// Finding (564 live run 11-13): the chips only worked with no active card (`if (active == null) setSelected(s)` +
// `disabled={active != null}`), and since 566 a card opens by itself at every window start, so there was never a moment
// without one: `sym = selected ?? symbols[0]` stayed BTC and every card opened on BTC.
//   X1 the decision: KARAR 155 (a) chip always tapped, the next card opens on the pick · (b) the pick is kept, the call does
//      not pull it back · (c) the next chip: a frame + EN «NEXT» / TR «SIRADAKİ» (Onay 280). Pilot P18-T095 :956 (the tab
//      writes S.sel at any time) and :564 (the window close opens the card on S.sel), pinned by sha.
//   X1b iOS: the X200 iOS commit (sk-x195, then origin/sk). When it is there, its chip writes unconditionally and the
//      rozet key is the same bytes; until then the pin is the pilot + KARAR 155 (the test says it skipped).
//   X2 the drawn view (SSR, EN + TR, the Server fixture karne/web/w-18): every chip tappable with a card open · the filled
//      chip is the card's coin · the NEXT chip only when the pick differs from the active card · the chart stays on the card.
//   X3 the container (source, the state is the component's own): the tap writes `selected` unconditionally, nothing else
//      writes it (no pull-back on the call), the card body is built from it.
//   X4 the chip widget: the note is a third state; without one the two old states are byte for byte the same.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { FlowView, lessonSetup, type FlowViewProps } from '../src/screens/train/patterns/Flow'
import { cardBody, readPreview, readVisible, readWatch } from '../src/screens/train/patterns/flow/sunum'
import { Chip, chipClass, nextChipClass } from '../src/screens/train/widgets/Chips'

const ROOT = resolve(import.meta.dirname, '..')
const PROJECT = resolve(ROOT, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
afterAll(() => setLang('en'))

// ── X1 the decision ──────────────────────────────────────────────────────────────────────────────────────────────────────
const DERSLER = join(PROJECT, 'DERSLER.md')
const PILOT = join(PROJECT, 'icerik', 'pilotlar', 'P18-T095-birikimli-fark.html')
describe('X1 KARAR 155 + the pilot', () => {
  it.skipIf(!existsSync(DERSLER))('KARAR 155: (a) always tapped, next card on the pick · (b) no pull-back · (c) NEXT / SIRADAKİ, Onay 280', () => {
    const line = readFileSync(DERSLER, 'utf8').split('\n').find((l) => l.startsWith('155. '))
    expect(line).toBeDefined()
    expect(line).toContain('Çip her an dokunulur ve seçimi yazar')
    expect(line).toContain('GERİ ÇEKİLMEZ')
    expect(line).toContain('EN «NEXT» / TR «SIRADAKİ» — **Onay 280**')
  })
  it.skipIf(!existsSync(PILOT))('pilot P18-T095 (sha fa06b5a100df): the tab writes S.sel at any time; the window close opens the card on S.sel', () => {
    const p = readFileSync(PILOT, 'utf8')
    expect(sha12(p)).toBe('fa06b5a100df')
    const lines = p.split('\n')
    expect(lines[955]).toContain("const s=ev.target.closest('[data-sym]');if(s){S.sel=s.dataset.sym;render();return}")
    expect(lines[563]).toContain('!S.ev.some(e=>e.W===W&&e.sym===S.sel)&&!busy()')
    expect(lines[564]).toContain('const e={id:W+\'-\'+S.sel,sym:S.sel,W,t:now,choice:null,done:false,need:true};')
  })
  it('the words: EN NEXT · TR SIRADAKİ (capital İ, KARAR 110 e); the reading record (Onay 280)', () => {
    expect(JSON.parse(read('src/i18n/en/trainScreen.json'))['p18.siradaki']).toBe('NEXT')
    expect(JSON.parse(read('src/i18n/tr/trainScreen.json'))['p18.siradaki']).toBe('SIRADAKİ')
    const rec = JSON.parse(read('karne/web/x200/okuma.json')) as { satirlar: Array<{ id: string; hukum: string; en: string; tr: string }> }
    expect(rec.satirlar).toEqual([expect.objectContaining({ id: 'trainScreen:p18.siradaki', hukum: 'ONAY', en: 'NEXT', tr: 'SIRADAKİ' })])
    expect(JSON.parse(read('src/i18n/tr-onaysiz.json'))).toEqual({})
  })
})

// ── X1b iOS (when the X200 iOS commit is there) ──────────────────────────────────────────────────────────────────────────
const show = (ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const iosLine = (strings: string | null, k: string) => (strings == null ? null : (new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm').exec(strings)?.[1] ?? null))
const IOS_REF = [process.env.SK_IOS_X200_REF, 'origin/sk', 'sk-x195'].find((r) => r != null && iosLine(show(r, 'CryptoHighway/Localization/en.lproj/Localizable.strings'), 'sk.train.p18.siradaki') != null) ?? null
describe(`X1b iOS X200 (${IOS_REF ?? 'not landed: pinned to the pilot + KARAR 155'})`, () => {
  it.skipIf(IOS_REF == null)('the rozet = iOS EN + TR bytes; the iOS chip no longer waits for «no active card»', () => {
    for (const l of ['en', 'tr'] as const) {
      const web = JSON.parse(read(`src/i18n/${l}/trainScreen.json`)) as Record<string, string>
      expect(web['p18.siradaki']).toBe(iosLine(show(IOS_REF!, `CryptoHighway/Localization/${l}.lproj/Localizable.strings`), 'sk.train.p18.siradaki'))
    }
    const akis = show(IOS_REF!, 'CryptoHighway/SK/Train/Kalip/SKKalipAkis.swift')!
    expect(akis).not.toMatch(/if etkin == nil \{ secili = s \}/)
    expect(akis).not.toMatch(/allowsHitTesting\(etkin == nil\)/)
  })
})

// ── X2 the drawn view ────────────────────────────────────────────────────────────────────────────────────────────────────
type Scene = { ad: string; gorunur: unknown; izleme: unknown; onizleme: unknown }
const SRV = JSON.parse(read('karne/web/w-18/fikstur.json')) as { kaynak: { cekildiMs: number }; constants: Record<string, { deger: unknown }>; scenes: Scene[] }
const SETUP = lessonSetup(Object.fromEntries(Object.entries(SRV.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))
const fromScene = (ad: string): Partial<FlowViewProps> => {
  const s = SRV.scenes.find((x) => x.ad === ad)!
  return { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(s.izleme), preview: readPreview(s.onizleme) }
}
function draw(lng: 'en' | 'tr', over: Partial<FlowViewProps>): string {
  setLang(lng)
  const p: FlowViewProps = {
    setup: SETUP, campaignOpen: true, g: null, watch: null, selected: null, onSelect: () => {}, readFailed: false, openFailure: null, busy: false, onPick: () => {},
    pickFailure: null, closedW: null, preview: null, nowMs: SRV.kaynak.cekildiMs, chart: false, ...over,
  }
  return renderToStaticMarkup(createElement(FlowView, p))
}
type ChipSeen = { label: string; pressed: boolean; disabled: boolean; next: boolean; text: string }
function chips(h: string): ChipSeen[] {
  const box = /<div class="flex gap-2" data-p18-chips="[^"]*">([\s\S]*?)<\/div>/.exec(h)?.[1] ?? ''
  return [...box.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => {
    const text = m[2]!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    return { label: text.split(' ')[0]!, pressed: m[1]!.includes('aria-pressed="true"'), disabled: /\sdisabled="[^"]*"/.test(m[1]!), next: m[1]!.includes('data-chip-next'), text }
  })
}
const chartSymbol = (h: string) => /data-train-chart="([A-Z]+)\|/.exec(h)?.[1] ?? null

describe('X2 the drawn view: the chips with a card open (KARAR 155 a · c)', () => {
  const window = fromScene('pencere') // BTC card, PENCERE
  const call = fromScene('cagri') // ETH card, CAGRI
  expect(window.g!.etkinKart!.sym).toBe('BTCUSDT')
  expect(call.g!.etkinKart!.sym).toBe('ETHUSDT')
  for (const [lng, word] of [['en', 'NEXT'], ['tr', 'SIRADAKİ']] as const) {
    it(`${lng}: BTC card open + ETH picked → every chip tappable, BTC filled, ETH «${word}», SOL plain`, () => {
      const c = chips(draw(lng, { ...window, selected: 'ETHUSDT' }))
      expect(c.map((x) => x.label)).toEqual(['BTC', 'ETH', 'SOL'])
      expect(c.map((x) => x.disabled)).toEqual([false, false, false])
      expect(c.map((x) => x.pressed)).toEqual([true, false, false])
      expect(c.map((x) => x.next)).toEqual([false, true, false])
      expect(c[1]!.text).toBe(`ETH ${word}`)
      expect(c[0]!.text).toBe('BTC')
    })
  }
  it('the pick = the active card\'s coin → no NEXT chip; no card → the pick is the filled chip, no NEXT', () => {
    expect(chips(draw('en', { ...window, selected: 'BTCUSDT' })).map((x) => [x.pressed, x.next])).toEqual([[true, false], [false, false], [false, false]])
    expect(chips(draw('en', { ...window, selected: null })).some((x) => x.next)).toBe(false)
    const none = chips(draw('en', { ...fromScene('bos'), selected: 'SOLUSDT' }))
    expect(none.map((x) => [x.pressed, x.next, x.disabled])).toEqual([[false, false, false], [false, false, false], [true, false, false]])
  })
  it('(b) the call open on ETH, BTC picked: BTC stays NEXT (the view never pulls the pick to the card)', () => {
    const c = chips(draw('tr', { ...call, selected: 'BTCUSDT' }))
    expect(c.map((x) => [x.label, x.pressed, x.next, x.disabled])).toEqual([['BTC', false, true, false], ['ETH', true, false, false], ['SOL', false, false, false]])
  })
  it('the chart, the strip and «This window» stay on the active card (pilot :853)', () => {
    const h = draw('en', { ...window, selected: 'SOLUSDT', chart: true })
    expect(chartSymbol(h)).toBe('BTCUSDT')
    expect(h).not.toContain('>This window<') // «This window» only without a card
    const none = draw('en', { ...fromScene('bos'), selected: 'SOLUSDT', chart: true })
    expect(chartSymbol(none)).toBe('SOLUSDT')
    expect(none).toContain('>This window<')
  })
  it('a closed campaign: no chips (unchanged)', () => {
    expect(draw('en', { ...window, selected: 'ETHUSDT', campaignOpen: false })).not.toContain('data-p18-chips')
  })
})

// ── X3 the container ─────────────────────────────────────────────────────────────────────────────────────────────────────
describe('X3 the container: the tap writes the pick, nothing pulls it back, the next card is built from it', () => {
  const src = read('src/screens/train/patterns/Flow.tsx').replace(/\/\/[^\n]*/g, '')
  it('the tap writes `selected` unconditionally; the chips are never disabled by the card', () => {
    expect(src).toContain('onSelect={(s) => setSelected(s)}')
    expect(src).not.toMatch(/if \(active == null\) setSelected/)
    expect(src).not.toMatch(/disabled=\{active/)
    expect(src).toMatch(/note=\{active != null && s === p\.selected && s !== active\.sym \? w\.t\('trainScreen:p18\.siradaki'\) : null\}/)
  })
  it('(b) the only writer of `selected` is the tap (the call, the card answer and the refresh leave it)', () => {
    expect(src.match(/setSelected\(/g)).toHaveLength(1)
  })
  it('(a) the card by itself is built from the pick: sym = selected ?? the first; the effect key carries it', () => {
    expect(src).toContain('const sym = selected ?? setup.symbols[0] ?? null')
    expect(src).toContain('const body = sym ? cardBody(sym) : null')
    expect(src).toMatch(/const key = \[[^\]]*\bsym\b[^\]]*\]\.join/)
    expect(cardBody('ETHUSDT')).toEqual({ islem: 'kart', sym: 'ETHUSDT' })
    expect(src).toContain('selected={sym}')
  })
})

// ── X4 the chip widget ───────────────────────────────────────────────────────────────────────────────────────────────────
describe('X4 the chip: the note is a third state; the old two are unchanged', () => {
  const html = (p: Parameters<typeof Chip>[0]) => renderToStaticMarkup(createElement(Chip, p))
  it('no note → the old chip byte for byte (the other chips: margin · amount · risk · segments)', () => {
    for (const sel of [true, false]) {
      const h = html({ label: 'X', selected: sel, onSelect: () => {} })
      expect(h).toContain(chipClass(sel))
      expect(h).not.toContain('data-chip-next')
      expect(h).toMatch(/>X<\/button>$/)
    }
  })
  it('a note and not selected → 1 px accent edge on the input ground + the note under the label; selected wins over the note', () => {
    const h = html({ label: 'ETH', selected: false, note: 'NEXT', onSelect: () => {} })
    expect(h).toContain(nextChipClass)
    expect(h).toContain('flex-col')
    expect(h).toContain('data-chip-next')
    expect(h).toMatch(/<span[^>]*>ETH<\/span><span[^>]*text-amber[^>]*>NEXT<\/span>/)
    expect(h).not.toContain(chipClass(false))
    const s = html({ label: 'ETH', selected: true, note: 'NEXT', onSelect: () => {} })
    expect(s).toContain(chipClass(true))
    expect(s).not.toContain('NEXT')
  })
  it('the classes are theme tokens (no literal colour)', () => {
    expect(nextChipClass).toBe('border border-amber bg-panel-deep text-fg')
    expect(read('src/screens/train/widgets/Chips.tsx')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
  })
})
