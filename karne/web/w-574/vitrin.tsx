// Blok 574 vitrin (not shipped: outside src/, served by the dev server only). The four shared pieces drawn with the iOS
// contract fixtures (fikstur.json, written from IOS eeedea9d + Server cf94ee4a by git show; no number typed by hand).
// Labels here are technical (the iOS DEBUG vitrin precedent); the pieces' own words come from the catalog.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { fmtMultiplier } from '@ch/sk-core/core/format'
import { setLang, i18n } from '../../../src/i18n'
import type { Campaign, LessonDetail, Round } from '../../../src/api/train'
import { Ledger } from '../../../src/screens/train/ledger/Ledger'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import { Chips } from '../../../src/screens/train/widgets/Chips'
import { Gauge } from '../../../src/screens/train/widgets/Gauge'
import { Segments } from '../../../src/screens/train/widgets/Segments'
import { Slider } from '../../../src/screens/train/widgets/Slider'
import { Stepper } from '../../../src/screens/train/widgets/Stepper'
import { Tabs } from '../../../src/screens/train/widgets/Tabs'
import { TrainToast } from '../../../src/screens/train/widgets/TrainToast'
import { Card } from '../../../src/screens/train/parts'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang
const t = (k: string, o?: Record<string, unknown>) => i18n.t(k, { ns: 'train', ...o })

type Tur = { sira: number; sembol: string; aralik: string; durum: string; kalip: string; netP1x: number | null; ucretP1x?: number; karar: Record<string, unknown>; sonuc: Record<string, unknown> | null }
const round = (g: Tur, id: string): Round => ({ id, seq: g.sira, pattern: g.kalip, state: g.durum, symbol: g.sembol, interval: g.aralik, decision: g.karar, result: g.sonuc, netP1x: g.netP1x, feeP1x: g.ucretP1x ?? 0, createdAt: '', closedAt: null, fills: [], visible: null })
const ledgerCases = (F.ledger as Record<string, Array<{ ad: string; turSuresiMs: number | null; kararSuresiMs: number | null; tur: Tur }>>)[lang]!
const rounds = ledgerCases.map((c, i) => ({ ...round(c.tur, c.ad), seq: ledgerCases.length - i }))
const constants = { ROUND_MS: { value: 900000, trace: 'P05' }, FLAG_MS: { value: 120000, trace: 'P05' } }

const p08 = F.p08 as { sonucCumleleri: Record<string, Record<string, string>>; tur: { netP1x: number; ucretP1x: number; sonuc: Record<string, unknown>; karne: Record<string, unknown> } }
const p08Round: Round = { id: 'p08', seq: 1, pattern: 'tasfiye', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '1m', decision: {}, result: p08.tur.sonuc, netP1x: p08.tur.netP1x, feeP1x: p08.tur.ucretP1x, createdAt: '', closedAt: null, fills: [], visible: null }
const p08Lesson: LessonDetail = { id: 'P08', title: 'P08', promise: '', pattern: 'tasfiye', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants: {}, resultSentences: p08.sonucCumleleri[lang]! }
const p08Campaign: Campaign = { id: 'c08', lessonId: 'P08', state: 'BITTI', startP1x: 0, balanceP1x: p08.tur.netP1x, targetRounds: null, roundsDone: 1, rounds: [p08Round], scorecard: p08.tur.karne, interimScorecard: null, nextRoundAt: null }
const p09Lesson: LessonDetail = { ...p08Lesson, id: 'P09', pattern: 'rejim', resultSentences: {} }

const s01 = F.p01 as Record<string, { deger: number | string }>
const grid: string[] = []
for (let x = s01.TP_SL_MIN!.deger as number; x <= (s01.TP_SL_MAX!.deger as number) + 1e-9; x += s01.TP_SL_ADIM!.deger as number) grid.push(fmtMultiplier(x, lang, { min: 2, max: 2 }))
const s08 = F.p08Sabit as Record<string, { deger: number | string }>
const margins = String(s08.TEMINATLAR!.deger)
  .split(',')
  .map((v) => ({ value: Number(v), label: `$${v}` }))
const oran = F.oran as Array<{ ad: string; girdi: number | string | null }>
const tabs = (F.sekme as Array<{ sembol: string; dil: string; beklenen: string; rol: string }>).filter((s) => s.dil === lang)

function Vitrin() {
  const [margin, setMargin] = useState(Number(s08.TEMINAT_VARSAYILAN!.deger))
  const [plan, setPlan] = useState<'now' | 'spread'>('spread')
  const [tab, setTab] = useState(tabs[0]?.sembol ?? null)
  const [lev, setLev] = useState(Number(s08.KALDIRAC_VARSAYILAN!.deger))
  const [step, setStep] = useState(2)
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      <p className="text-[10px] tracking-[0.15em] text-amber-dim">574 · W-C · iOS sk_defter_sunum_534 ({lang})</p>
      <Ledger rounds={rounds} constants={constants} />
      <p className="text-[10px] tracking-[0.15em] text-amber-dim">574 · W-D · iOS sk_p08_karne tekil[3] · P09 rejim (no money)</p>
      <Scorecard lesson={p08Lesson} campaign={p08Campaign} round={p08Round} />
      <Scorecard lesson={p09Lesson} campaign={{ ...p08Campaign, id: 'c09' }} round={p08Round} />
      <p className="text-[10px] tracking-[0.15em] text-amber-dim">574 · W-F · Server P08/P01 sabitleri · iOS 543 oran · iOS 549 sekme</p>
      <Card label={t('p08.tasfiyeye')}>
        <div className="flex flex-col gap-3">
          <Chips items={margins} selected={margin} onSelect={setMargin} />
          <Segments items={[{ value: 'now', label: t('ikiplan.simdi') }, { value: 'spread', label: t('ikiplan.parcali') }]} selected={plan} onSelect={(v) => setPlan(v as 'now' | 'spread')} />
          <Tabs items={tabs.map((s) => ({ id: s.sembol, label: s.sembol.replace('USDT', ''), word: s.beklenen.split('|')[1]!, wordClass: s.rol === 'veri' ? 'text-data' : 'text-gold' }))} shown={tab} onSelect={setTab} />
          <Slider value={lev} min={Number(s08.KALDIRAC_MIN!.deger)} max={Number(s08.KALDIRAC_MAX!.deger)} step={Number(s08.KALDIRAC_ADIM!.deger)} label="LEVERAGE" valueText={`${lev}x`} onChange={setLev} onRelease={setLev} />
          <Stepper label="TP" values={grid} index={step} onIndex={setStep} valueClass="text-gold" />
          {oran.map((o, i) => (
            <Gauge key={i} ratio={o.girdi === 'nan' ? NaN : o.girdi === 'inf' ? Infinity : (o.girdi as number | null)} role={(['veri', 'amber', 'kazanc'] as const)[i % 3]} size={(['ince', 'orta', 'buyuk'] as const)[i % 3]} mark={i === 2 ? 0.5 : null} />
          ))}
        </div>
      </Card>
      <TrainToast content={{ id: 'v', text: t('p04.durum.eval') }} onDone={() => {}} />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
