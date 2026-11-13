// W-9 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · TODAY   today's real BTC 15m (fikstur.ts: the Server's sinyalBul · girisOnizlemesi · p02GorunurDurum): the
//                    chart with the signal's channel top/dip (data dashed) and the open trade's ENTRY · TP · SL, the open
//                    trade strip (TIME LEFT · SL · TP · RISK · entry · LIVE RESULT); the result sequence = the iOS fixture's `yedi-karisik`.
//   iOS FIXTURE      sk_p02_parcalari_548_fikstur.json (the Server's p02Karnesi): mini campaign card · «Day done 5/5» ·
//                    the scorecard open (96 px) / bust (140 px) / ended up.
// The app's own components draw every section; nothing here computes a number.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang, useTranslation } from '../../../src/i18n'
import type { Campaign, LessonDetail, Round } from '../../../src/api/train'
import { readVisible } from '../../../src/api/train/sinyal-seferi'
import { TrainChart } from '../../../src/screens/train/chart/TrainChart'
import { Card } from '../../../src/screens/train/parts'
import { OpenTradeStrip, Waiting, signalLines } from '../../../src/screens/train/patterns/SignalCampaign'
import { MiniCampaignCard, ResultSequence, resultSequence } from '../../../src/screens/train/patterns/SignalParts'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import REAL from './fikstur.json'
import IOS from './ios-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const lesson = { id: 'P02', pattern: 'sinyal-seferi', resultSentences: {}, constants: { TOTAL: { value: 30, trace: '' }, SYM: { value: 'BTCUSDT', trace: '' }, IV: { value: '15m', trace: '' } } } as unknown as LessonDetail
const K = IOS.karneler as Record<string, Record<string, unknown>>
const campaignOf = (k: Record<string, unknown>, open = k.durum === 'ACIK') =>
  ({ id: 'vitrin', lessonId: 'P02', state: open ? 'ACIK' : k.durum, startP1x: 1_000_000, balanceP1x: k.bakiyeP1x, targetRounds: 30, roundsDone: k.n, rounds: [], scorecard: open ? null : k, interimScorecard: open ? k : null, nextRoundAt: null }) as unknown as Campaign
const round: Round = {
  id: 'vitrin', seq: 1, pattern: 'sinyal-seferi', state: 'ACIK', symbol: REAL.sabitler.SYM, interval: '15m', decision: { yon: REAL.sinyal.yon, riskYuzde: 2 },
  result: null, netP1x: null, feeP1x: REAL.fill.ucretP1x, createdAt: new Date(REAL.sinyal.kapanisMs).toISOString(), closedAt: null,
  fills: [{ price: REAL.fill.fiyat, amount: REAL.fill.adet, feeP1x: REAL.fill.ucretP1x }], visible: REAL.gorunur,
} as unknown as Round
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Vitrin() {
  const { t } = useTranslation('train')
  const lines = signalLines(REAL.sinyal.kural, readVisible(REAL.gorunur), t)
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="today">
        {label(`SERVER · TODAY · Binance BTC 15m ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server} · signal ${new Date(REAL.sinyal.kapanisMs).toISOString().slice(11, 16)}Z ${REAL.sinyal.yon} · ${REAL.kaynak.karar}`)}
        <TrainChart symbol={REAL.sabitler.SYM} interval="15m" lines={lines} />
        <Card label={t('trainScreen:signal')}>
          <OpenTradeStrip round={round} />
        </Card>
        <Card>
          <ResultSequence results={resultSequence(IOS.dizi.find((d) => d.ad === 'yedi-karisik')!.kapanan.map(([seq, netP1x]) => ({ seq: seq!, netP1x: netP1x! })))} />
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="mini">
        {label('iOS FIXTURE · acik-3 · mini campaign card + waiting (no day limit yet)')}
        <MiniCampaignCard campaign={campaignOf(K['acik-3']!)} total={30} />
        <Card label={t('trainScreen:signal')}>
          <Waiting campaign={campaignOf(K['acik-5-gun']!)} />
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="open">
        {label('iOS FIXTURE · acik-5-gun · scorecard while the campaign runs (96 px)')}
        <Scorecard lesson={lesson} campaign={campaignOf(K['acik-5-gun']!)} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="bust">
        {label('iOS FIXTURE · iflas-7 · bust (140 px, day dividers)')}
        <Scorecard lesson={lesson} campaign={campaignOf(K['iflas-7']!)} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="up">
        {label('iOS FIXTURE · bitti-yukari · ended up')}
        <Scorecard lesson={lesson} campaign={campaignOf(K['bitti-yukari']!)} round={null} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
