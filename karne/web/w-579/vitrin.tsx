// Blok 579 vitrin (not shipped: outside src/, served by the dev server only). Two kinds of section, each labelled:
//   LIVE     the real P01 view (through the tp-sl-tur kip selector) against the local API: live candles and prices; this
//            browser has no session, so the preview answers «account» and the key stays closed (the honest signed-out state)
//   FIXTURE  P01's pieces drawn from fikstur.json (written from Server cf94ee4a by git show: p01.json + the P01 vectors;
//            September 2026 prices, not today's) — the states a signed-out browser cannot reach
// Labels here are technical (the iOS DEBUG vitrin precedent); the pieces' own words come from the catalog.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { i18n, setLang } from '../../../src/i18n'
import type { Campaign, LessonDetail, Round } from '../../../src/api/train'
import type { P01OnizlemeDto, TpSlGorunurDurum } from '../../../src/api/train-sozlesme'
import { readPreview, readVisible } from '../../../src/api/train/tp-sl-tur'
import type { Player } from '../../../src/store/sunucu/train'
import { Card } from '../../../src/screens/train/parts'
import { TpSlTur } from '../../../src/screens/train/patterns/tp-sl-tur'
import { PreviewRows } from '../../../src/screens/train/patterns/tp-sl-tur/P01'
import { OpenRound } from '../../../src/screens/train/patterns/tp-sl-tur/shared'
import { P01Key, P01Scorecard, RoundTrail, TicketBar, roundTrail, ticket, timesAtr } from '../../../src/screens/train/patterns/tp-sl-tur/P01Parts'
import { tpSlKip } from '../../../src/screens/train/patterns/tp-sl-tur/kip'
import { Stepper } from '../../../src/screens/train/widgets/Stepper'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P01', title: 'P01', promise: '', pattern: 'tp-sl-tur', kind: 'KARAR', path: null, length: { interval: '15m', rounds: 10 }, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: {} }
const kip = tpSlKip(constants)
if (kip?.kind !== 'p01') throw new Error('P01 constants → p01 kip')
const grid = kip.grid
const preview = readPreview.P01(F.preview) as P01OnizlemeDto
if (!preview) throw new Error('the fixture preview does not pass the generated reader')

const closed = (F.rounds as Array<{ seq: number; netP1x: number; sonuc: Record<string, unknown> }>).map(
  (r): Round => ({ id: `r${r.seq}`, seq: r.seq, pattern: 'tp-sl-tur', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P01', tpAtr: 1, slAtr: 1 }, result: r.sonuc, netP1x: r.netP1x, feeP1x: 0, createdAt: '', closedAt: '', fills: [], visible: null }),
)
const campaign = (rounds: Round[], state = 'ACIK', scorecard: Record<string, unknown> | null = null): Campaign => ({ id: 'vitrin', lessonId: 'P01', state, startP1x: 0, balanceP1x: 0, targetRounds: 10, roundsDone: rounds.filter((r) => r.state === 'KAPANDI').length, rounds, scorecard, interimScorecard: null, nextRoundAt: null })
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }

const O = F.open as typeof F.open
const visible = readVisible({
  ders: 'P01', faz: 'pozisyon', sembol: 'BTCUSDT', yon: 'LONG', atr: O.atr, giris: O.giris, girisMs: Date.now() - 754_000, tp: O.tp, sl: O.sl, bitisMs: null, pencereBitisMs: null, baslangic: null, iz: null,
  plan: { hedefNetP1x: O.hedefNetP1x, stopNetP1x: O.stopNetP1x, rrBrut: O.rrBrut, rrNet: O.rrNet, basaBas: O.basaBas },
  canli: { fiyat: O.live.fiyat, zamanMs: O.entryMs, acik: O.live.acik, simdiGirersen: null, birakSonrasiAtr: null },
  iv: null, ucretOrani: null, kapatIstegiMs: null, olay: null,
}) as TpSlGorunurDurum
const openRound: Round = { id: 'open', seq: 4, pattern: 'tp-sl-tur', state: 'ACIK', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P01', tpAtr: O.tpAtr ?? 1, slAtr: 1, atr: O.atr }, result: null, netP1x: null, feeP1x: 0, createdAt: '', closedAt: null, fills: [{ at: '', price: String(O.giris), amount: O.adet.toFixed(8), side: 'BUY', feeP1x: Math.round(O.ucretSlP1x / 2), source: 'vitrin' }], visible }

const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Vitrin() {
  const idx = grid.defaultIndex
  const nets = closed.map((r) => r.netP1x!)
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`579 · LIVE · local API · signed out (${lang})`)}
      <div data-section="live">
        <TpSlTur lesson={lesson} campaign={campaign([])} player={player} />
      </div>
      {label('579 · FIXTURE · before a round · Server p01.json case 1 (Sep 2026 prices)')}
      <Card label={<span aria-hidden />}>
        <div className="flex flex-col gap-3" data-section="before">
          <RoundTrail trail={roundTrail(10, nets.slice(0, 3), false)} />
          <Stepper label={i18n.t('trainScreen:tp')} values={grid.values.map(timesAtr)} index={idx} onIndex={() => {}} valueClass="text-gold" />
          <Stepper label={i18n.t('trainScreen:sl')} values={grid.values.map(timesAtr)} index={idx} onIndex={() => {}} valueClass="text-ember" />
          <PreviewRows preview={preview} failure={null} tpKat={grid.values[idx]!} slKat={grid.values[idx]!} step={grid.step} atrN={14} />
          <TicketBar ticket={ticket(preview.canli?.fiyat, preview.plan?.tp, preview.plan?.sl, null)!} />
          <P01Key state={{ kind: 'baslat', n: 4 }} busy={false} onPress={() => {}} />
        </div>
      </Card>
      {label('579 · FIXTURE · a running round · gorunurDurum, live price = the vector exit')}
      <Card label={<span aria-hidden />}>
        <div className="flex flex-col gap-3" data-section="open">
          <RoundTrail trail={roundTrail(10, nets.slice(0, 3), true)} />
          <OpenRound round={openRound} visible={visible} atrN={14} />
          <TicketBar ticket={ticket(visible.giris, visible.tp, visible.sl, visible.canli?.fiyat)!} />
          <P01Key state={{ kind: 'acik', n: 4, entryMs: visible.girisMs }} busy={false} onPress={() => {}} />
        </div>
      </Card>
      {label('579 · FIXTURE · campaign end · the vector campaign (pilot stats in P1X)')}
      <Card label={<span aria-hidden />}>
        <div className="flex flex-col gap-3" data-section="end">
          <RoundTrail trail={roundTrail(10, nets, false)} />
          <TicketBar ticket={ticket(closed[9]!.result!.entry as number, closed[9]!.result!.tp as number, closed[9]!.result!.sl as number, closed[9]!.result!.cikis as number)!} />
          <P01Key state={{ kind: 'seferBitti' }} busy={false} onPress={() => {}} />
          <P01Scorecard lesson={lesson} campaign={campaign(closed, 'BITTI')} scorecard={F.karne as Record<string, unknown>} />
        </div>
      </Card>
      {label('579 · FIXTURE · the key states')}
      <div className="flex flex-col gap-2" data-section="keys">
        <P01Key state={{ kind: 'baglaniyor' }} busy={false} onPress={() => {}} />
        <P01Key state={{ kind: 'cevrimdisi' }} busy={false} onPress={() => {}} />
        <P01Key state={{ kind: 'kapali', n: 1 }} busy={false} onPress={() => {}} />
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
