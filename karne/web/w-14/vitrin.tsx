// W-14 vitrin (not shipped: outside src/, served by the dev server only). P14 is `denetimli` on the Server: `GET /dersler`
// does not list it, so no live campaign can be opened (K3 · R9: «ölçülemedi: ders yayında değil»). Every section is the
// product's own view drawn from the Server's OWN output (fikstur.json, `fikstur.ts`: C-P14 vector, real Binance data):
//   SETUP     kare 2 — `p14Onizlemesi` at the campaign's start (gauge CHEAP · SOL live price from the vector); the pick open,
//             then PACED picked (START open)
//   RUN       kare 3 — `p14GorunurDurum` after step 21 of 60 at its own moment; the SINCE START chart reads the real SOL 1d
//             candles from the run's start through the local API (a past run: no live tick is written, X169)
//   SCORECARD kare 4 — `p14Karnesi` at the end of the same campaign
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import type { Campaign, LessonDetail } from '../../../src/api/train'
import { readPreview, readVisible } from '../../../src/api/train/zamana-yayma'
import { p14SetupOf } from '../../../src/screens/train/patterns/zamana-yayma/kip'
import { P14Scorecard, RunView, SetupView } from '../../../src/screens/train/patterns/zamana-yayma/P14'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.sabitler as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P14', title: 'P14', promise: '', pattern: 'zamana-yayma', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: (F.sentences as Record<string, Record<string, string>>)[lang] ?? {} }
const setup = p14SetupOf(constants)!
const o = readPreview.P14(F.onizleme)!
const g = readVisible.P14(F.gorunur)!
const plan = { sembol: o.plan.sembol, tutar: o.plan.tutar, adim: o.plan.adim, aralik: o.plan.aralik, baslangic: o.plan.baslangic }
const done: Campaign = { id: 'vitrin', lessonId: 'P14', state: 'BITTI', startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: 1, rounds: [], scorecard: F.karne as Record<string, unknown>, interimScorecard: null, nextRoundAt: null }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const none = () => {}
const base = { setup, plan, preview: o, previewFailed: false, feedLive: true, running: false, busy: false, refusal: null, onSymbol: none, onAmount: none, onSteps: none, onInterval: none, onStart: none, onPick: none, onGo: none }

function Vitrin() {
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      <section className="flex flex-col gap-2" data-section="setup">
        {label('SETUP · SERVER p14Onizlemesi (C-P14 · SOL · 60 × 1D · CATCH-UP)')}
        <SetupView {...base} pick={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="setup-picked">
        {label('SETUP · PACED PICKED')}
        <SetupView {...base} pick="paced" />
      </section>
      <section className="flex flex-col gap-2" data-section="run">
        {label('RUN · SERVER p14GorunurDurum · STEP 21 / 60')}
        <RunView g={g} buyZone={setup.buyZone} feeRate={0.001} live nowMs={F.simdiMs.gorunur} busy={false} confirm={false} failure={null} onLeave={none} />
      </section>
      <section className="flex flex-col gap-2" data-section="scorecard">
        {label('SCORECARD · SERVER p14Karnesi')}
        <div className="rounded-lg border border-line bg-panel p-3">
          <P14Scorecard lesson={lesson} campaign={done} scorecard={F.karne as Record<string, unknown>} />
        </div>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
