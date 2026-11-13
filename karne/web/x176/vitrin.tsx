// X176 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · FULL      today's real BTC 15m reads (fikstur.ts: the Server's rejimOnizlemesi · rejimKalibi · rejimGorunurDurum)
//                      with the draft box's «LAST 4H» label inside the band, and below it the real Scorecard with the
//                      Server's own `rejimEki.karne` on the same reads (frame 4 OPEN, frame 5 not ready).
//   SERVER · RESULT    one scored read: the RegimeView + its scorecard.
//   iOS FIXTURE        sk_p09_karne_fikstur.json (the Server's karne on the real vector): DAILY STREAK + frame 5 ready with
//                      the teacher's sentence · VOID · second round open.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import type { Campaign, LessonDetail } from '../../../src/api/train'
import { RegimeView, type RegimeViewProps } from '../../../src/screens/train/patterns/Regime'
import { readPreview, readVisible, type Interval } from '../../../src/screens/train/patterns/regime/sunum'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import REAL from './fikstur.json'
import KARNE from './ios-karne-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const lesson = { id: 'P09', pattern: 'rejim', resultSentences: {}, constants: {} } as unknown as LessonDetail
const scene = (ad: string) => REAL.scenes.find((x) => x.ad === ad)!
const campaignOf = (k: unknown, state = 'ACIK') => ({ id: 'vitrin', lessonId: 'P09', state, rounds: [], scorecard: state === 'ACIK' ? null : k, interimScorecard: state === 'ACIK' ? k : null }) as unknown as Campaign
const noop = () => {}
const base: RegimeViewProps = {
  maxo: Number(REAL.constants.MAXO.deger), symbol: String(REAL.constants.SYM.deger), campaignOpen: true, hasRound: true, g: null, preview: null, unreadable: false, serverFail: null,
  interval: '15m', onInterval: noop, busy: false, onLock: noop, failure: null, refusal: null, refusalDetails: null, toast: null, onToastDone: noop, nowMs: REAL.kaynak.cekildiMs,
}
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
function Live({ ad }: { ad: string }) {
  const [interval, setInterval_] = useState<Interval>('15m')
  const s = scene(ad)
  return <RegimeView {...base} preview={readPreview(s.onizleme)} g={s.gorunur ? readVisible(s.gorunur) : null} interval={interval} onInterval={setInterval_} />
}
const iosKarne = (ad: string) => KARNE.durumlar.find((x) => x.ad === ad)!.karne

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="full">
        {label(`SERVER · FULL · Binance BTC 15m ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server} · rejimEki.karne`)}
        <Live ad="turDolu" />
        <Scorecard lesson={lesson} campaign={campaignOf(scene('turDolu').karne)} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="result">
        {label('SERVER · RESULT · one scored read')}
        <Live ad="birSonuc" />
        <Scorecard lesson={lesson} campaign={campaignOf(scene('birSonuc').karne)} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="seri">
        {label('iOS FIXTURE · seri · campaign over, DAILY STREAK, frame 5 ready + sentence')}
        <Scorecard lesson={lesson} campaign={campaignOf(iosKarne('seri'), 'BITTI')} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="void">
        {label('iOS FIXTURE · void')}
        <Scorecard lesson={lesson} campaign={campaignOf(iosKarne('void'), 'BITTI')} round={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="ikinci">
        {label('iOS FIXTURE · ikinci-acik · second round open')}
        <Scorecard lesson={lesson} campaign={campaignOf(iosKarne('ikinci-acik'))} round={null} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
