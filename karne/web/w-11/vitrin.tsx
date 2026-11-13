// W-11 vitrin (not shipped: outside src/, served by the dev server only). P11 is `denetimli` on the Server: `GET /dersler`
// does not list it, so no live campaign can be opened (TRAIN-ESLIK K3 · R9: «ölçülemedi: ders yayında değil»). Each section is
// labelled:
//   VIEW     the real P11 view (through the pattern registry) with the Server's P11 constants; this browser has no session,
//            so its preview answers «account» → the rows stay «—» and START is closed. Its 15m BTC chart is live (local API).
//   FIXTURE  kare 2 from the Server's own `p11Onizleme` on its real candles (fikstur.json › onizleme1m, choice 1M · 1x ATR),
//            drawn by the view's own parts; kare 3 the Server's running round (its dolum fixture TurDto) through the view;
//            kare 4–5 the Server's scorecard halfway (4 closed + 1 VOID, the round running) and finished.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail } from '../../../src/api/train'
import { readPreview } from '../../../src/api/train/tp-sl-tur'
import type { Player } from '../../../src/store/sunucu/train'
import { Card, lang as appLang } from '../../../src/screens/train/parts'
import { PatternSlot } from '../../../src/screens/train/patterns'
import { CandleRow, P11PreviewRows, P11Scorecard, SameFeeTable, p11Words, previewLines, sameFeeRows } from '../../../src/screens/train/patterns/tp-sl-tur/P11Parts'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P11', title: 'P11', promise: '', pattern: 'tp-sl-tur', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: (F.sentences as Record<string, Record<string, string>>)[lang] ?? {} }
const sefer = (turlar: unknown[], extra: Record<string, unknown> = {}) =>
  parseCampaign({ id: 'vitrin', dersId: 'P11', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 10, bitenTur: 0, acildi: '2026-11-05T07:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const o = readPreview.P11(F.onizleme1m)!

function Vitrin() {
  const w = p11Words(appLang())
  const halfway = sefer([F.acikTur], { bitenTur: 4, araKarne: F.ara })
  const done = sefer([], { durum: 'BITTI', bitenTur: 10, karne: F.bitti })
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`W-11 · VIEW · P11 is denetimli on the Server (not listed): signed out, the Server's P11 constants; the preview answers account (${lang})`)}
      <div data-section="view">
        <PatternSlot lesson={lesson} campaign={sefer([])} player={player} />
      </div>
      {label('W-11 · FIXTURE · kare 2 · Server p11Onizleme on its real vector candles (1M · 1x ATR), drawn by the view parts')}
      <div data-section="preview">
        <Card label={<span aria-hidden />}>
          <div className="flex flex-col gap-3">
            <CandleRow intervals={['1m', '15m']} selected={o.iv} open onSelect={() => {}} />
            <P11PreviewRows lines={previewLines(o, o, w.lang)} failure={null} />
            <SameFeeTable rows={sameFeeRows(o.ayniUcret, w)} />
          </div>
        </Card>
      </div>
      {label('W-11 · FIXTURE · kare 3 · the Server running round (p11-dolum-fikstur.json, real BTCUSDT fill) through the view')}
      <div data-section="run">
        <PatternSlot lesson={lesson} campaign={halfway} player={player} />
      </div>
      {label('W-11 · FIXTURE · kare 4 · the Server scorecard halfway (tpSlEki.karne: 4 closed + 1 VOID), the round running')}
      <div data-section="scorecard">
        <Card label={<span aria-hidden />}>
          <P11Scorecard lesson={lesson} campaign={halfway} scorecard={F.ara as Record<string, unknown>} />
        </Card>
      </div>
      {label('W-11 · FIXTURE · kare 5 · the same Server scorecard, the campaign finished (10 rounds + 1 VOID)')}
      <div data-section="done">
        <Card label={<span aria-hidden />}>
          <P11Scorecard lesson={lesson} campaign={done} scorecard={F.bitti as Record<string, unknown>} />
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
