// X175 · X174 · X169 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   X175  iOS's own fixture answer (fikstur.json: a 409 with an unknown code) through the web classifier → the drawn line,
//         beside a 429 and a request with no answer (the three states the classifier now tells apart).
//   X174  the shared scorecard of a campaign that has just opened (the server's start state: start 0, balance 0, no
//         round) → CAMPAIGN · NET $0.00 through the money-direction gate.
//   X169  two P06 run charts (line, 1m, 500 candles) against the local API, live: one started 3 days ago (a past run,
//         its window over), one started 10 minutes ago (today's run).
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, trainFailure, type LessonDetail } from '../../../src/api/train'
import { Card, FailureLine, useTrainWords } from '../../../src/screens/train/parts'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import { TrainChart } from '../../../src/screens/train/chart/TrainChart'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const a = F.bilinmeyen409
const answers = [
  { name: `409 ${a.govde.code}`, f: trainFailure({ ok: false, reason: 'refused', status: a.status, code: a.govde.code }) },
  { name: '429', f: trainFailure({ ok: false, reason: 'refused', status: 429 }) },
  { name: 'NO ANSWER', f: trainFailure({ ok: false, reason: 'offline' }) },
]
const lesson: LessonDetail = { id: 'P01', title: 'P01', promise: '', pattern: 'tp-sl-tur', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants: {}, resultSentences: {} }
const opened = parseCampaign({ id: 'vitrin', dersId: 'P01', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 10, bitenTur: 0, acildi: new Date().toISOString(), turlar: [], karne: null, araKarne: null, siradakiTur: null })!
const MIN = 60_000
const now = Math.floor(Date.now() / MIN) * MIN
const runs = [
  { id: 'past', name: 'P06 RUN · START 3 DAYS AGO', startMs: now - 3 * 24 * 60 * MIN },
  { id: 'today', name: 'P06 RUN · START 10 MIN AGO', startMs: now - 10 * MIN },
]

function Vitrin() {
  const w = useTrainWords()
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      <section className="flex flex-col gap-2" data-section="x175">
        {label('X175 · IOS FIXTURE ANSWER → WEB CLASSIFIER → LINE')}
        <Card label="TRAIN">
          <div className="flex flex-col gap-1.5">
            {answers.map((x) => (
              <div key={x.name} className="flex flex-col gap-0.5" data-answer={x.f}>
                {label(`${x.name} → ${x.f}`)}
                <FailureLine failure={x.f} tone="dim">
                  {w.failure(x.f)}
                </FailureLine>
              </div>
            ))}
          </div>
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="x174">
        {label('X174 · A CAMPAIGN JUST OPENED (START 0 · BALANCE 0)')}
        <Scorecard lesson={lesson} campaign={opened} round={null} />
      </section>
      {runs.map((r) => (
        <section key={r.id} className="flex flex-col gap-2" data-section={`x169-${r.id}`}>
          {label(`X169 · ${r.name}`)}
          <Card label="BTC · 1M">
            <TrainChart symbol="BTCUSDT" interval="1m" series="line" candleCount={500} startMs={r.startMs} className="h-56" />
          </Card>
        </section>
      ))}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
