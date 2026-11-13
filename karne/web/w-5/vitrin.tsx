// W-5 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   LIVE     the real P06 view (through the pattern registry) with the Server's P06 constants: the setup, its 1h BTC chart
//            from the local API. This browser has no session: the preview answers «account» → the summary stays «—», and
//            START (after a pick) asks the server, which answers «account» (the capture script clicks with CDP)
//   FIXTURE  kare 3 and kare 4 from fikstur.json — the Server's OWN functions on its real vector S3 (karne/web/w-5/fikstur.ts):
//            gorunurDurum halfway (slice 8/14) and the finished campaign's scorecard
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail } from '../../../src/api/train'
import type { Player } from '../../../src/store/sunucu/train'
import { Card } from '../../../src/screens/train/parts'
import { PatternSlot } from '../../../src/screens/train/patterns'
import { P06Scorecard } from '../../../src/screens/train/patterns/zamana-yayma/IkiPlanTablosu'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P06', title: 'P06', promise: '', pattern: 'zamana-yayma', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: (F.sentences as Record<string, Record<string, string>>)[lang] ?? {} }
const sefer = (turlar: unknown[], extra: Record<string, unknown> = {}) =>
  parseCampaign({ id: 'vitrin', dersId: 'P06', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 1, bitenTur: 0, acildi: '2026-09-30T18:20:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const tur = { id: 'k3', sira: 1, kalip: 'zamana-yayma', durum: 'ACIK', sembol: 'SOLUSDT', aralik: '1m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: F.gorunur }
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Vitrin() {
  const done = sefer([], { durum: 'BITTI', karne: F.karne })
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`W-5 · LIVE · signed out: the setup with the Server's P06 constants; the preview answers account (${lang})`)}
      <div data-section="live">
        <PatternSlot lesson={lesson} campaign={sefer([])} player={player} />
      </div>
      {label('W-5 · FIXTURE · kare 3 · Server zamanaYaymaGorunurDurum on its real vector S3 (SOL · $10,000 · 14 × 1m), slice 8/14')}
      <div data-section="run">
        <PatternSlot lesson={lesson} campaign={sefer([tur])} player={player} />
      </div>
      {label('W-5 · FIXTURE · kare 4 · the Server campaign scorecard (zamanaYaymaEki.karne) on the same vector, finished')}
      <div data-section="scorecard">
        <Card label={<span aria-hidden />}>
          <P06Scorecard lesson={lesson} campaign={done} scorecard={F.karne as Record<string, unknown>} />
        </Card>
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
