// W-12 vitrin (not shipped: outside src/, served by the dev server only). P12 is `denetimli` on the Server: `GET /dersler`
// does not list it, so no live campaign can be opened (TRAIN-ESLIK K3 · R9: «ölçülemedi: ders yayında değil»). Sections:
//   VIEW      the real P12 view (pattern registry), the Server's P12 constants, signed out: the preview answers «account»
//   FIXTURE   fikstur.json = the Server's own P12 flow (p12Onizleme on real candles · the hand round played by its engine ·
//             its fill DTO · tpSlEki.karne): kare 2 rows · kare 3 open / CLOSING / OFFLINE · the closed ticket + afterwards ·
//             kare 4 the scorecard; ios-karne.json = the iOS fixture's «karisik» case (also the Server's p12Karne output)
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
import { p11Words } from '../../../src/screens/train/patterns/tp-sl-tur/P11Parts'
import { P12PreviewRows, P12Scorecard, previewLines } from '../../../src/screens/train/patterns/tp-sl-tur/P12Parts'
import F from './fikstur.json'
import I from './ios-karne.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P12', title: 'P12', promise: '', pattern: 'tp-sl-tur', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: (F.sentences as Record<string, Record<string, string>>)[lang] ?? {} }
const sefer = (turlar: unknown[], extra: Record<string, unknown> = {}) =>
  parseCampaign({ id: 'vitrin', dersId: 'P12', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 10, bitenTur: 0, acildi: '2026-11-04T00:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const tur = (o: Record<string, unknown>) => ({ id: 'k', sira: 1, kalip: 'tp-sl-tur', durum: 'ACIK', sembol: 'BTCUSDT', aralik: '1s', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: null, ...o })
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const K = F.kapanan
const closed = (k: (typeof K)['sonraCozuldu'], extra: Record<string, unknown> = {}) => tur({ id: 'closed', sira: 1, durum: 'KAPANDI', netP1x: k.tur.netP1x, sonuc: k.tur.sonuc, dolumlar: k.tur.dolumlar, ...extra })
const open = (g: unknown) => tur({ id: 'open', sira: 2, gorunurDurum: g, dolumlar: [F.girisDolumu] })

function Vitrin() {
  const w = p11Words(appLang())
  const full = readPreview.P12(F.onizleme.dolu)
  const running = sefer([closed(K.sonraCozuldu), open(F.gorunur.acik)], { bitenTur: 1, araKarne: K.sonraCozuldu.karne })
  const closing = sefer([closed(K.sonraCozuldu), open(F.gorunur.kapatIstegi)], { bitenTur: 1, araKarne: K.sonraCozuldu.karne })
  const offline = sefer([closed(K.sonraCozuldu), open(F.gorunur.offline)], { bitenTur: 1, araKarne: K.sonraCozuldu.karne })
  const after = sefer([closed(K.izleniyor)], { bitenTur: 1, araKarne: K.izleniyor.karne })
  const mix = sefer([], { durum: 'BITTI', bitenTur: 10, karne: I.karisik })
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`W-12 · VIEW · P12 is denetimli on the Server (not listed): signed out, the Server's P12 constants (${lang})`)}
      <div data-section="view">
        <PatternSlot lesson={lesson} campaign={sefer([])} player={player} />
      </div>
      {label('W-12 · FIXTURE · kare 2 · Server p12Onizleme on real 15m candles, drawn by the view part')}
      <div data-section="preview">
        <Card label={<span aria-hidden />}>
          <P12PreviewRows lines={previewLines(full, 0.001, 14, w)} />
        </Card>
      </div>
      {label('W-12 · FIXTURE · kare 3 · the Server engine’s hand round open (live P/L), 1 closed before it')}
      <div data-section="run">
        <PatternSlot lesson={lesson} campaign={running} player={player} />
      </div>
      {label('W-12 · FIXTURE · kare 3 · after CLOSE NOW (the Server’s kapatIstegiMs): CLOSING')}
      <div data-section="closing">
        <PatternSlot lesson={lesson} campaign={closing} player={player} />
      </div>
      {label('W-12 · FIXTURE · kare 3 · no server live price: OFFLINE / read from the record (this browser’s feed)')}
      <div data-section="offline">
        <PatternSlot lesson={lesson} campaign={offline} player={player} />
      </div>
      {label('W-12 · FIXTURE · the last closed hand round + «afterwards» (TP and SL still on watch)')}
      <div data-section="after">
        <PatternSlot lesson={lesson} campaign={after} player={player} />
      </div>
      {label('W-12 · FIXTURE · kare 4 · the Server scorecard: 1 hand round closed, the next one running')}
      <div data-section="scorecard">
        <Card label={<span aria-hidden />}>
          <P12Scorecard lesson={lesson} campaign={running} scorecard={K.sonraCozuldu.karne as Record<string, unknown>} />
        </Card>
      </div>
      {label('W-12 · FIXTURE · kare 5 · the Server p12Karne «karisik» case (iOS fixture), the campaign finished')}
      <div data-section="done">
        <Card label={<span aria-hidden />}>
          <P12Scorecard lesson={lesson} campaign={mix} scorecard={I.karisik as Record<string, unknown>} />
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
