// X195-web + X196-web vitrin (not shipped: outside src/, dev server only). The Server's own scenes (W-18 fixture: its functions
// on real 1m trades), drawn without the chart (no local API read):
//   WINDOW   the card on the forming window (PENCERE, `seri: []` as the Server sends it) → the strip from the watch, filtered
//            to the window, and «This window» (X195; before: an empty «FILLING» strip and no forming line, W-18 frames).
//   RECORD   the closed window's card waiting for its record (KAYIT) → «This window» hidden (the card's measure speaks).
//   CALL     the call on the last closed window → the card's own measure; BOUGHT / SOLD at two fixed digits (X196).
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { FlowView, lessonSetup, type FlowViewProps } from '../../../src/screens/train/patterns/Flow'
import { readPreview, readVisible, readWatch } from '../../../src/screens/train/patterns/flow/sunum'
import REAL from '../w-18/fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const setup = lessonSetup(Object.fromEntries(Object.entries(REAL.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))
const scene = (ad: string) => REAL.scenes.find((x) => x.ad === ad)!
const props = (ad: string): Partial<FlowViewProps> => {
  const s = scene(ad)
  return { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(s.izleme), preview: readPreview(s.onizleme) }
}
const noop = () => {}
const base: FlowViewProps = {
  setup, campaignOpen: true, g: null, watch: null, selected: null, onSelect: noop, readFailed: false, openFailure: null, busy: false, onPick: noop,
  pickFailure: null, closedW: null, preview: null, nowMs: REAL.kaynak.cekildiMs, chart: false,
}
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      {(
        [
          ['window', 'pencere', 'SERVER · WINDOW · PENCERE card, seri [] → strip from the watch + This window (X195)'],
          ['record', 'kayit', 'SERVER · RECORD · KAYIT → This window hidden'],
          ['call', 'cagri', 'SERVER · CALL → the card’s measure · BOUGHT / SOLD two digits (X196)'],
        ] as const
      ).map(([id, ad, l]) => (
        <section key={id} className="flex flex-col gap-2" data-section={id}>
          {label(l)}
          <FlowView {...base} {...props(ad)} />
        </section>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
