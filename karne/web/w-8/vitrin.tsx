// W-8 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · READY      the real RegimeView with the preview the SERVER'S OWN `rejimOnizlemesi` built from today's real BTC
//                       15m candles (fikstur.json, fikstur.ts): the box of the last 16 closed candles, ATR, the gate open.
//                       The 15M / 1H segment is the page's own (the kare script taps 1H: the box band starts at the 1h bar).
//   SERVER · RESULT     one read the Server locked (`rejimKalibi.ac`) and scored on the closed candles since (`ilerlet`):
//                       frame 3 of a scored read · the gate open again.
//   SERVER · SPACE      the scored read + a read locked 2 candles ago (running) · the preview's SPACE gate + countdown.
//   SERVER · FULL       three reads (one scored, two running) · TUR_DOLU · frame 3 of the latest running read.
//   SERVER · OFFLINE    the same three reads, the preview unreachable (the client's state: OFFLINE, locked reads keep score).
//   iOS FIXTURE         sk_p09_t9_fikstur.json `uc`: record pending · UNDECIDED · VOID · a BOX_CHANGED answer line.
// The chart is the real TrainChart on the local API's `/market/klines` (today's BTC 15m / 1h candles). A browser without a
// session cannot ask /onizleme or /sefer, so the Server-built data is fed; the countdowns read the fetch moment.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { RegimeView, type RegimeViewProps } from '../../../src/screens/train/patterns/Regime'
import { readPreview, readVisible, type Interval } from '../../../src/screens/train/patterns/regime/sunum'
import REAL from './fikstur.json'
import IOS from './ios-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const scene = (ad: string) => {
  const s = REAL.scenes.find((x) => x.ad === ad)!
  return { preview: readPreview(s.onizleme), g: s.gorunur ? readVisible(s.gorunur) : null }
}
const iosVis = (ad: string) => readVisible(IOS.gorunurDurum.find((x) => x.ad === ad)!.yanit)
const iosPre = (ad: string) => readPreview(IOS.onizleme.find((x) => x.ad === ad)!.yanit)
const noop = () => {}
const base: RegimeViewProps = {
  maxo: Number(REAL.constants.MAXO.deger), symbol: String(REAL.constants.SYM.deger), campaignOpen: true, hasRound: true, g: null, preview: null, unreadable: false, serverFail: null,
  interval: '15m', onInterval: noop, busy: false, onLock: noop, failure: null, refusal: null, refusalDetails: null, toast: null, onToastDone: noop, nowMs: REAL.kaynak.cekildiMs,
}
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Live(p: Partial<RegimeViewProps>) {
  const [interval, setInterval_] = useState<Interval>('15m')
  return <RegimeView {...base} {...p} interval={interval} onInterval={setInterval_} />
}

function Vitrin() {
  const at = `Binance BTC 15m ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server}`
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="ready">
        {label(`SERVER · READY · rejimOnizlemesi · ${at}`)}
        <Live {...scene('hazir')} hasRound={false} />
      </section>
      <section className="flex flex-col gap-2" data-section="result">
        {label('SERVER · RESULT · rejimKalibi.ac + ilerlet · rejimGorunurDurum')}
        <Live {...scene('birSonuc')} />
      </section>
      <section className="flex flex-col gap-2" data-section="space">
        {label('SERVER · SPACE · a read locked 2 candles ago + the scored read')}
        <Live {...scene('space')} />
      </section>
      <section className="flex flex-col gap-2" data-section="full">
        {label('SERVER · FULL · three reads · TUR_DOLU')}
        <Live {...scene('turDolu')} />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('SERVER · the same three reads, preview unreachable (OFFLINE)')}
        <Live g={scene('turDolu').g} preview={null} unreadable />
      </section>
      <section className="flex flex-col gap-2" data-section="ios">
        {label('iOS FIXTURE · record pending · UNDECIDED · VOID · 409 BOX_CHANGED (KAPANIS)')}
        <Live g={iosVis('uc')} preview={iosPre('turDolu')} failure="BOX_CHANGED" refusal="KAPANIS" nowMs={1793846712000} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
