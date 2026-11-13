// X170 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled; the data is iOS's
// fixture sk_p07_karne_fikstur.json = the Server S-P07 pattern's own output on REAL Binance vector books (2026-10-01):
//   SCORECARD   the real Scorecard card of a campaign whose round 1 closed: the P07 round book + trace above gross → fee →
//               net, the TOTAL SCORE section (the fixture's scorecard), the common rows.
//   BOOK OUT    the last fixture round (the real A1 book, a large amount): BOOK OUT, ≥ slip, break-even «—», ≥ $100 whole.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { i18n, setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail } from '../../../src/api/train'
import { ladderOf, roundBook } from '../../../src/screens/train/patterns/liquidity/karne'
import { RoundBookView } from '../../../src/screens/train/patterns/LiquidityScorecard'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import F from './ios-karne-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang
const S = F.sabitler as Record<string, unknown>
const lesson = { id: 'P07', title: 'P07', promise: '', pattern: 'likidite', kind: 'ALGI', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { value: v, trace: 'iOS fixture' }])), resultSentences: F.sonucCumleleri[lang] } as unknown as LessonDetail
const t1 = F.turlar[0]!
const round = { id: 'r1', sira: 1, kalip: 'likidite', durum: 'KAPANDI', sembol: t1.sembol, aralik: '-', karar: {}, sonuc: t1.sonuc, netP1x: t1.netP1x, ucretP1x: t1.ucretP1x, olusturuldu: new Date(t1.sonuc.kilitMs).toISOString(), kapandi: new Date(t1.sonuc.dolumMs).toISOString(), dolumlar: [], gorunurDurum: null }
const campaign = parseCampaign({ id: 'vitrin', dersId: 'P07', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000 + t1.netP1x, hedefTur: S.TUR, bitenTur: 1, acildi: new Date(t1.sonuc.kilitMs - 60_000).toISOString(), turlar: [round], karne: null, araKarne: { ...F.karne, cumle: t1.cumle }, siradakiTur: null })!
const last = F.turlar.at(-1)!
const t = i18n.getFixedT(lang, 'train')
const out = roundBook(last.sonuc, { seq: last.sira, symbol: last.sembol, targetRounds: S.TUR as number, campaignScores: [last.sonuc.puan as number], slipFloor: S.KAYMA_TABAN as number, lockSec: S.KILIT_SN as number, steps: ladderOf(S.MERDIVEN) }, { lang, t: (k, o) => t(k, o) as string })!
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="scorecard">
        {label('iOS FIXTURE · Server S-P07 on real Binance books (2026-10-01) · round 1 closed · the real Scorecard')}
        <Scorecard lesson={lesson} campaign={campaign} round={campaign.rounds[0]!} />
      </section>
      <section className="flex flex-col gap-2" data-section="bookout">
        {label(`iOS FIXTURE · ${last.ad} · the real A1 book, a large amount`)}
        <div className="rounded-lg border border-line bg-panel p-3">
          <RoundBookView d={out} score={out.overview[0]?.parts[0]?.text ?? null} />
        </div>
      </section>
    </div>
  </StrictMode>,
)
