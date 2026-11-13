// P18 web, the two branches together (p18-web-birlesik: X193 + X194 + X195-web + X196-web + X200-web; iOS db99c796, Server
// 98d4b2ef). Not shipped: outside src/, served by the dev server only. The W-18 Server fixture (karne/web/w-18/fikstur.json: the
// Server's own P18 functions on real trades). The chips are the page's own state, as in the app (Akis keeps `selected`); the
// kare script taps them:
//   WINDOW   a BTC card on the forming window (PENCERE, `seri: []`) → the strip FILLS from BTC's watch strip since W and «This
//            window» shows BTC's forming minute (X195); tap ETH: BTC stays filled (the card), ETH wears NEXT (X200), the chart,
//            the strip and «This window» stay on BTC.
//   CALL     the call open on an ETH card → tap BTC: BTC wears NEXT; the call never pulls the pick back.
//   WATCH    no card → tap SOL: SOL is filled, the chart and This window move to SOL (unchanged behaviour).
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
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
  pickFailure: null, closedW: null, preview: null, nowMs: REAL.kaynak.cekildiMs,
}
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

// As Akis: the raw pick (null until a tap) is what the view gets; every tap writes it.
function Live(p: Partial<FlowViewProps>) {
  const [sel, setSel] = useState<string | null>(null)
  return <FlowView {...base} {...p} selected={sel} onSelect={setSel} />
}

function Vitrin() {
  const at = `Binance ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server}`
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="window">
        {label(`X200 · SERVER · WINDOW · BTC card open (PENCERE) · tap ETH · ${at}`)}
        <Live {...props('pencere')} />
      </section>
      <section className="flex flex-col gap-2" data-section="call">
        {label('X200 · SERVER · CALL · ETH card (CAGRI) · tap BTC')}
        <Live {...props('cagri')} />
      </section>
      <section className="flex flex-col gap-2" data-section="watch">
        {label('X200 · SERVER · WATCH · no card · tap SOL')}
        <Live {...props('bos')} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
