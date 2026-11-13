// W-4 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   LIVE     the real P04 view (through the pattern registry) over the LIVE 5m BTC chart from the local API: this browser
//            has no session, so no campaign is read → the honest empty list; a drag on the chart draws the draft band (the
//            capture script drags with CDP) and its release asks the server, which answers «account» (signed out)
//   FIXTURE  P04's pieces from fikstur.json (written from Server cf94ee4a + iOS 17ca8332 by git show)
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail, type Round } from '../../../src/api/train'
import { readVisible } from '../../../src/api/train/bolge'
import type { CumleSatiri } from '../../../src/api/train-sozlesme'
import type { Player } from '../../../src/store/sunucu/train'
import { Card, useTrainWords } from '../../../src/screens/train/parts'
import { PatternSlot } from '../../../src/screens/train/patterns'
import { DrawFailure, FocusCard, ZoneRoundTable, ZoneRows } from '../../../src/screens/train/patterns/Zones'
import { focus } from '../../../src/screens/train/patterns/zones/sunum'
import { sentenceText } from '../../../src/screens/train/scorecard/TeacherLine'
import { TrainToast } from '../../../src/screens/train/widgets/TrainToast'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P04', title: 'P04', promise: '', pattern: 'bolge', kind: 'ALGI', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: (F.sentences as Record<string, Record<string, string>>)[lang] ?? {} }
const NOW = Date.now()
const sefer = (extra: Record<string, unknown>) =>
  parseCampaign({ id: 'vitrin', dersId: 'P04', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, acildi: new Date(NOW - 600_000).toISOString(), turlar: [], karne: null, araKarne: null, siradakiTur: null, ...extra })!
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
// The waiting zone's end: the fixture's distance from its lock, shown against now (display only).
const raw = (F.zones as Array<Record<string, unknown>>).map((z) => (z.bitisMs == null ? z : { ...z, bitisMs: NOW + (Number(z.bitisMs) - Number(z.lockT)) }))
const g = readVisible({ bolgeler: raw, turYeri: null, canli: { fiyat: 64600, zamanMs: NOW } })!
const num = (k: string) => Number((F.constants as Record<string, { deger: number }>)[k]!.deger)
const round: Round = { id: 'k', seq: 1, pattern: 'bolge', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '5m', decision: {}, result: { bolgeler: F.table }, netP1x: 0, feeP1x: 0, createdAt: '', closedAt: '', fills: [], visible: null }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Refusals() {
  const w = useTrainWords()
  return (
    <div className="flex flex-col gap-2" data-section="refusals">
      {['FIYATA_YAKIN', 'FIYATI_KAPSIYOR', 'MAXZ', 'TUR_DOLU', 'ESZAMANLI'].map((r) => (
        <DrawFailure key={r} failure="INVALID_DECISION" reason={r} minGap={num('MINGAP')} words={w} />
      ))}
    </div>
  )
}

function Vitrin() {
  const f = focus(g.bolgeler)
  const events = (F.events as unknown as CumleSatiri[]).map((e) => sentenceText(e, lesson.resultSentences)).filter((x): x is string => x != null)
  // The toast closes itself after 4.5 s; the vitrin re-issues it every 4 s so a frame at any moment shows it.
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 4000)
    return () => clearInterval(id)
  }, [])
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`W-4 · LIVE · signed out: no campaign read; a drag draws the draft band (${lang})`)}
      <div data-section="live">
        <PatternSlot lesson={lesson} campaign={sefer({})} player={player} />
      </div>
      {label('W-4 · FIXTURE · the event toast · iOS 536-i example 1 event rows (Server catalog sentences)')}
      <div className="flex flex-col gap-2" data-section="toast">
        {events.map((e, i) => (
          <TrainToast key={i} content={{ id: `e${i}·${tick}`, text: e }} onDone={() => {}} />
        ))}
      </div>
      {label('W-4 · FIXTURE · focus + zones · iOS 545 fixture (Server BolgeGorunurDurum shape): waiting · scoring · held · void')}
      {f && <FocusCard zone={f} far={num('FAR')} away={num('AWAY')} />}
      <Card label={<span aria-hidden />}>
        <div className="flex flex-col gap-3" data-section="zones">
          {g.bolgeler.map((z) => (
            <div key={z.id} className="rounded-lg border border-line px-2.5 py-1.5">
              <ZoneRows zone={z} live={g.canli} far={num('FAR')} away={num('AWAY')} closesOf={num('K')} sentences={lesson.resultSentences} />
            </div>
          ))}
        </div>
      </Card>
      {label('W-4 · FIXTURE · K4 round table · Server vector tur.beklenen (the pilot on real BTCUSDT candles, Sep 2026)')}
      <Card label={<span aria-hidden />}>
        <ZoneRoundTable round={round} />
      </Card>
      {label('W-4 · FIXTURE · the refusal lines (Server BolgeRetNedeni + TUR_DOLU + ESZAMANLI)')}
      <Refusals />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
