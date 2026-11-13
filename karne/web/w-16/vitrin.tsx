// W-16 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · CALL      the newest real impulse as the open call (itkiKalibi.ac on its close) + the scored card under it
//                      (kararVer + ilerlet on 3 real candles) · the watch (`p16Izleme`: unit · price · avg volume · this candle).
//   SERVER · WAITING   the same campaign without the call: THIS CANDLE (the server's forming measure, ✓ where it held) + LAST
//                      IMPULSES; the tab row is played (a tap on ETH moves the chart and the triple).
//   SERVER · ENDED     the ended campaign (6 counted calls + one without a pick): the last card with its result.
//   iOS · OFFLINE      iOS's own t9 watch, the last `GET /sefer` failed.
//   SCORECARD          frames 4-5 from the Server's own scorecards: the running one (+ the market from `onizleme`) · the ended one.
// The charts are the real TrainChart on the local API's /market/klines (today's 15m candles). P16 is `denetimli` on the Server
// (not in GET /dersler), so the Server-built data is fed; the call's countdown starts at 0:37 when the page opens.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { parseCampaign } from '../../../src/api/train'
import { readPreview } from '../../../src/api/train/itki'
import { setLang } from '../../../src/i18n'
import { ImpulseView, lessonSetup, type ImpulseViewProps } from '../../../src/screens/train/patterns/Impulse'
import { P16ScorecardView, useWords } from '../../../src/screens/train/patterns/ImpulseParts'
import { useSecondClock } from '../../../src/screens/train/patterns/BreakoutParts'
import { marketOf, readWatch } from '../../../src/screens/train/patterns/impulse/sunum'
import REAL from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const setup = lessonSetup(Object.fromEntries(Object.entries(REAL.sabitler).map(([k, v]) => [k, { value: (v as { deger: number | string | boolean }).deger, trace: '' }])))
const campaign = (k: 'cagri' | 'bekleme' | 'biten') => parseCampaign(REAL.seferler[k])!
const scene = (k: 'cagri' | 'bekleme' | 'biten'): Partial<ImpulseViewProps> => {
  const c = campaign(k)
  return { rounds: c.rounds, watch: readWatch(c.watch?.p16Izleme), campaignOpen: c.state === 'ACIK' }
}
const IOS_WATCH = [
  { sembol: 'BTCUSDT', aralikBirim: 412.75, fiyat: 98250.1, ortHacim: 1834.6, buMum: { aralikBirim: 1.82, hacimKati: 2.35, govdeYuzdesi: 76.4 }, sonItkiler: [] },
]
const START = Date.now()
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Live(p: Partial<ImpulseViewProps>) {
  const [sel, setSel] = useState<string | null>(null)
  const now = useSecondClock()
  const base: ImpulseViewProps = {
    setup, campaignOpen: true, rounds: [], watch: null, readFailed: false, selected: sel, onSelect: setSel, busy: false, closedRound: null,
    decisionFailure: null, onDecide: () => {}, nowMs: REAL.cagriSonKararMs - 37_000 + (now - START),
  }
  return <ImpulseView {...base} {...p} selected={sel} onSelect={setSel} />
}
function Card45({ k, open, market, place }: { k: unknown; open: boolean; market: Record<string, unknown> | null; place: { turNo: number; yer: number } | null }) {
  const w = useWords()
  return <P16ScorecardView scorecard={k as Record<string, unknown>} open={open} market={market} place={place} roundSize={6} voidReasons={[]} w={w} />
}

function Vitrin() {
  const at = `Binance ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server.slice(0, 8)}`
  const run = campaign('cagri')
  const end = campaign('biten')
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="call">
        {label(`SERVER · CALL · itkiKalibi.ac + the scored card · ${at}`)}
        <Live {...scene('cagri')} />
      </section>
      <section className="flex flex-col gap-2" data-section="waiting">
        {label('SERVER · WAITING · this candle + last impulses')}
        <Live {...scene('bekleme')} />
      </section>
      <section className="flex flex-col gap-2" data-section="ended">
        {label('SERVER · ENDED · the last card and its result')}
        <Live {...scene('biten')} />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('iOS t9 · the watch, GET /sefer failed (OFFLINE)')}
        <Live watch={readWatch(IOS_WATCH)} readFailed />
      </section>
      <section className="flex flex-col gap-2" data-section="karne">
        {label('SCORECARD · Server araKarne + onizleme (running)')}
        <Card45 k={run.interimScorecard} open market={marketOf(readPreview(REAL.onizleme))} place={{ turNo: 1, yer: 4 }} />
        {label('SCORECARD · Server karne (ended)')}
        <Card45 k={end.scorecard} open={false} market={null} place={{ turNo: 1, yer: 6 }} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
