// X210 vitrin (not shipped: outside src/, dev server only). The REAL P18 screen (`Flow` → `Akis`, the component that owns the
// NEXT choice and its local record) on the Server's own WINDOW scene (karne/web/w-18/fikstur.json: a BTC card in PENCERE,
// today's real trades), so a tap on ETH is the NEXT choice (X200) and a reload shows whether it survives (X210).
// `?sefer=<id>` names the run, `?durum=BITTI` shows the finished run's P18 scorecard instead (it removes the record).
// The player asks nothing (openRound → offline, refresh → true): P18 is `denetimli` on the Server, no live run exists.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Campaign, LessonDetail, Round } from '../../../src/api/train'
import { setLang } from '../../../src/i18n'
import type { Player } from '../../../src/store/sunucu/train'
import { Flow } from '../../../src/screens/train/patterns/Flow'
import { P18Scorecard } from '../../../src/screens/train/patterns/FlowParts'
import REAL from '../w-18/fikstur.json'

const q = new URLSearchParams(location.search)
const lang = q.get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang
const runId = q.get('sefer') ?? 'vitrin-sf-1'
const state = q.get('durum') === 'BITTI' ? 'BITTI' : 'ACIK'

const scene = REAL.scenes.find((x) => x.ad === 'pencere')!
const lesson = {
  id: 'P18-T095',
  constants: Object.fromEntries(Object.entries(REAL.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])),
} as unknown as LessonDetail
const round = { id: 'r1', seq: 1, pattern: 'akis', state: 'ACIK', symbol: 'BTCUSDT', interval: '1m', decision: {}, result: null, netP1x: null, feeP1x: 0, createdAt: '', closedAt: null, fills: [], visible: scene.gorunur } as unknown as Round
const campaign = {
  id: runId, lessonId: 'P18-T095', state, startP1x: 0, balanceP1x: 0, targetRounds: null, roundsDone: 0, rounds: [round],
  scorecard: state === 'BITTI' ? scene.karne : null, interimScorecard: null, nextRoundAt: null, watch: { p18Izleme: scene.izleme },
} as unknown as Campaign
const player = {
  lesson: undefined, campaign, failure: null, lockedCondition: null, refusal: null,
  openRound: async () => 'offline', decide: async () => 'offline', refresh: async () => true, refusalNow: () => null,
} as unknown as Player

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <p className="text-[10px] tracking-[0.15em] text-amber-dim">{`X210 · run ${runId} · ${state} · SERVER WINDOW scene (${REAL.kaynak.cekildi})`}</p>
      <section className="flex flex-col gap-2" data-section="run">
        {state === 'ACIK' ? <Flow lesson={lesson} campaign={campaign} player={player} /> : <P18Scorecard campaign={campaign} scorecard={(scene.karne ?? {}) as Record<string, unknown>} lesson={lesson} />}
      </section>
    </div>
  </StrictMode>,
)
