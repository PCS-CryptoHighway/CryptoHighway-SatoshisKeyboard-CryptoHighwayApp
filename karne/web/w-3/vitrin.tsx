// W-3 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   LIVE     the real P03 view (through the pattern registry): this browser has no session, so no campaign is read and the
//            server's watch rows are absent → the honest OFFLINE waiting body over the LIVE 15m chart from the local API
//   FIXTURE  P03's pieces from fikstur.json (written from Server cf94ee4a + iOS 730bf32d by git show): the watch rows are
//            the Server's real p03Izleme output; the call and the paths are the Server vector's pilot run (Sep 2026 Binance)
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
import { CallBadge, CallWindow, ChoiceRows, PathsNotTaken, awaitingCall, scoredCall, watchRows } from '../../../src/screens/train/patterns/Breakout'
import { P03Scorecard, PriceTriple, SymbolTabs, WaitingBody, short } from '../../../src/screens/train/patterns/BreakoutParts'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P03', title: 'P03', promise: '', pattern: 'cagri', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: {} }
const NOW = Date.now()
const sefer = (extra: Record<string, unknown>, turlar: unknown[] = []) =>
  parseCampaign({ id: 'vitrin', dersId: 'P03', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: 5, bitenTur: 0, acildi: new Date(NOW - 192_000).toISOString(), turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const tur = (o: Record<string, unknown>) => ({ id: 't', sira: 1, kalip: 'cagri', durum: 'BEKLIYOR', sembol: 'BTCUSDT', aralik: '15m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: new Date(NOW - 600_000).toISOString(), kapandi: null, kararAni: null, dolumlar: [], gorunurDurum: null, ...o })
const vis = (o: Record<string, unknown>) => ({ secim: null, sonKararMs: NOW + 42_000, puanlanan: 0, puanMumu: Number(F.constants.M.deger), dogrulandi: null, turYeri: null, ...o })
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

// The watch: the Server's rows + their calls (BTC break awaiting · ETH scored GIR), with each row's own range.
const watchRow = (s: string) => (F.watch as Array<Record<string, number | string>>).find((r) => r.sembol === s)!
const watchCampaign = sefer(
  { p03Izleme: F.watch },
  (F.watchCalls as Array<{ sembol: string; yon: number; secim: string | null }>).map((c, i) => {
    const r = watchRow(c.sembol)
    return tur({ id: `w${i}`, sira: i + 1, sembol: c.sembol, karar: { yon: c.yon, ust: r.ust, alt: r.alt, seviye: c.yon > 0 ? r.ust : r.alt }, gorunurDurum: vis(c.secim ? { secim: c.secim, puanlanan: r.puanlanan ?? 0 } : {}) })
  }),
)
const W = watchRows(watchCampaign)!
const calls = watchCampaign.rounds.map((r) => ({ symbol: short(r.symbol), dir: Number(r.decision.yon), choice: (r.visible?.secim as string | null) ?? null }))
// The vector's v01: the break call awaiting the decision, then the same call scored after ENTER NOW.
const callCampaign = sefer({}, [tur({ id: 'v01', sembol: F.call.symbol, karar: F.call.decision, gorunurDurum: vis({}) })])
const scoredCampaign = sefer({}, [
  tur({ id: 'v01s', durum: 'ACIK', sembol: F.call.symbol, karar: F.call.decision, gorunurDurum: vis({ ...F.scored, sonKararMs: NOW - 60_000 }), dolumlar: [{ zaman: new Date(NOW - 60_000).toISOString(), fiyat: F.fill.price, adet: F.fill.amount, yon: 'BUY', ucretP1x: F.fill.feeP1x, kaynak: 'CANLI' }] }),
])
const endedRounds = sefer(
  {},
  (F.ended as Array<{ id: string; seq: number; symbol: string; tuttu: boolean; secim: string; karsiNetP1x: number | null }>).map((e) => tur({ id: e.id, sira: e.seq, durum: 'KAPANDI', sembol: e.symbol, sonuc: { tuttu: e.tuttu, secim: e.secim, karsiOlgu: e.karsiNetP1x == null ? null : { netP1x: e.karsiNetP1x } } })),
).rounds.sort((a, b) => b.seq - a.seq)

function Vitrin() {
  const a = awaitingCall(callCampaign)!
  const s = scoredCall(scoredCampaign)!
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`W-3 · LIVE · signed out: no campaign read, watch rows absent (${lang})`)}
      <div data-section="live">
        <PatternSlot lesson={lesson} campaign={sefer({})} player={player} />
      </div>
      {label('W-3 · FIXTURE · watching · p03Izleme = the Server’s real output (iOS 549 fixture «kirilimPuan»)')}
      <div className="flex flex-col gap-3" data-section="watch">
        <SymbolTabs rows={W} calls={calls} shown="SOL" onSelect={() => {}} />
        <PriceTriple row={W.find((r) => r.symbol === 'SOL') ?? null} />
        <Card label={<span aria-hidden />}>
          <WaitingBody rows={W} calls={calls} shown="SOL" waitStart={NOW - 192_000} counted={2} round={Number(F.constants.ROUND.deger)} />
        </Card>
      </div>
      {label('W-3 · FIXTURE · the call window · Server vector v01 (BTC break up, Sep 2026)')}
      <Card label={<span aria-hidden />} badge={<CallBadge open round={a} />} className="!border-gold">
        <div data-section="call">
          <CallWindow round={a} callSec={Number(F.constants.CALL_S.deger)} candlesN={Number(F.constants.N.deger)} closed={false} busy={false} failureLine={null} onDecide={() => {}} />
        </div>
      </Card>
      {label('W-3 · FIXTURE · the 409 WINDOW_CLOSED line in the keys’ place')}
      <Card label={<span aria-hidden />} badge={<CallBadge open round={a} />} className="!border-gold">
        <CallWindow round={a} callSec={Number(F.constants.CALL_S.deger)} candlesN={Number(F.constants.N.deger)} closed busy={false} failureLine={null} onDecide={() => {}} />
      </Card>
      {label('W-3 · FIXTURE · scored after ENTER NOW · v01 fill (the pilot entry, $1,000 virtual)')}
      <Card label={<span aria-hidden />} badge={<CallBadge open round={s} />}>
        <div data-section="scored">
          <ChoiceRows round={s} candlesN={Number(F.constants.N.deger)} />
        </div>
      </Card>
      {label('W-3 · FIXTURE · paths not taken · the vector’s nine scenarios (pilot karsiOlgu in P1X)')}
      <div data-section="paths">
        <PathsNotTaken rounds={endedRounds} info={undefined} />
      </div>
      {label('W-3 · FIXTURE · scorecard · Server cagriKarnesi (iOS 549 fixture «bes»), campaign ended')}
      <Card label={<span aria-hidden />}>
        <div data-section="scorecard">
          <P03Scorecard lesson={lesson} campaign={sefer({ durum: 'BITTI' })} scorecard={F.karne as Record<string, unknown>} />
        </div>
      </Card>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
