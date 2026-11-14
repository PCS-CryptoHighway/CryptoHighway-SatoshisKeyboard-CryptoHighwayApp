// X224 vitrin (the W-18 vitrin on the X224 fixture: Server c5d9cf2f, today's real trades, `p18Izleme[].pencere` filled; not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · WATCH     no card yet: the watch (`p18Izleme`, the Server's `bekleme` on today's real 1m trades) — the strip, the
//                      forming minute, «no reading call yet» · the market table (the Server's `onizleme`, 7 days × 3 coins).
//   SERVER · WINDOW    a card on the forming window (PENCERE) + the last locked card (a MISS).
//   SERVER · RECORD    the last closed window's card waiting for its record (KAYIT, try 3 of 10).
//   SERVER · CALL      the call open on the last closed window (bands, four keys) + the book: HIT · NOT PICKED · VOID · MISS.
//   SERVER · OFFLINE   the same, the last `GET /sefer` failed (the client's state).
//   SCORECARD          frame 5 from the Server's own `karne` (the CALL scene) · iOS fixture `bitti` (EXPIRED + its line).
// The charts are the real TrainChart on the local API's /market/klines (today's 1m candles). P18 is `denetimli` on the
// Server (not in GET /dersler), so the Server-built data is fed; the countdowns read the fetch moment.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { FlowView, lessonSetup, type FlowViewProps } from '../../../src/screens/train/patterns/Flow'
import { P18ScorecardView, useWords } from '../../../src/screens/train/patterns/FlowParts'
import { readPreview, readVisible, readWatch } from '../../../src/screens/train/patterns/flow/sunum'
import REAL from './fikstur.json'
import IOS from '../w-18/ios-fikstur.json'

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

// The symbol chips are the page's own state (the kare script taps one).
function Live(p: Partial<FlowViewProps>) {
  const [sel, setSel] = useState<string | null>(null)
  return <FlowView {...base} {...p} selected={sel} onSelect={setSel} />
}
function Card5({ k, open }: { k: unknown; open: boolean }) {
  const w = useWords()
  return <P18ScorecardView scorecard={k as Record<string, unknown>} open={open} w={w} />
}

function Vitrin() {
  const at = `Binance ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server}`
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="watch">
        {label(`SERVER · WATCH · bekleme + onizleme · ${at}`)}
        <Live {...props('bos')} />
      </section>
      <section className="flex flex-col gap-2" data-section="window">
        {label('SERVER · WINDOW · akisKartEkle (PENCERE) + a locked card')}
        <Live {...props('pencere')} />
      </section>
      <section className="flex flex-col gap-2" data-section="record">
        {label('SERVER · RECORD · akisDenemeUygula x3 (KAYIT)')}
        <Live {...props('kayit')} />
      </section>
      <section className="flex flex-col gap-2" data-section="call">
        {label('SERVER · CALL · akisOlc + akisDenemeUygula (CAGRI) · the book')}
        <Live {...props('cagri')} />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('SERVER · the same, GET /sefer failed (OFFLINE)')}
        <Live {...props('cagri')} readFailed />
      </section>
      <section className="flex flex-col gap-2" data-section="karne">
        {label('SCORECARD · Server karne (the CALL scene)')}
        <Card5 k={scene('cagri').karne} open />
        {label('SCORECARD · iOS fixture bitti (SURESI_DOLDU)')}
        <Card5 k={IOS.karne.find((x) => x.ad === 'bitti')!.yanit} open={false} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
