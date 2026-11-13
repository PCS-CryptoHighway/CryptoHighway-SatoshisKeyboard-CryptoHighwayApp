// X183 + X184 vitrin (not shipped: outside src/, served by the dev server only).
//   STRIP     the player's round strip + live badge in a P10 round (iOS fixture SKP10GenislikFiksturu `gorunur`, the Server
//             shape): ROUND olculen / boyu · the played pair · the badge on the pair's first leg; no round yet → 0 / ROUND.
//   SCORECARD the P10 section (frames 4–5) for iOS's Server fixture states (sk_p10_karne_fikstur.json = the Server's own
//             `ikiliEki.karne`): kazanan (ended, won) · berabere (ended, not won) · ara (running: no ledger, Z1) ·
//             sure (expired) · void · bos.
// P10 is `denetimli` on the Server (K3): no live campaign can be opened — the frames come from the fixtures. The app's own
// components draw every section; nothing here computes a number.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import type { Campaign, LessonDetail, Round } from '../../../src/api/train'
import { Card } from '../../../src/screens/train/parts'
import { LiveHead, RoundStrip, liveSymbol } from '../../../src/screens/train/LessonPlayer'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import KARNE from './ios-karne.json'
import G from './ios-gorunur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const lesson = { id: 'P10', pattern: 'ikili', title: 'Correlation', resultSentences: {}, constants: { ROUND: { value: 5, trace: '' }, SYM: { value: 'BTCUSDT', trace: '' } } } as unknown as LessonDetail
const state = (ad: string) => (KARNE.durumlar as { ad: string; karne: Record<string, unknown> }[]).find((d) => d.ad === ad)!.karne
const campaignOf = (k: Record<string, unknown>, s: string, gold: number | null = null) =>
  ({ id: `vitrin-${s}`, lessonId: 'P10', state: s, startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: s === 'ACIK' ? 0 : 1, rounds: [], scorecard: s === 'ACIK' ? null : k, interimScorecard: s === 'ACIK' ? k : null, nextRoundAt: null, reward: gold == null ? null : { gold } }) as unknown as Campaign
const round = { id: 'r', seq: 1, pattern: 'ikili', state: 'ACIK', symbol: 'BTCUSDT', interval: '1d', decision: {}, result: null, netP1x: null, feeP1x: 0, createdAt: '', closedAt: null, fills: [], visible: G.gorunur } as unknown as Round
const openCampaign = { ...campaignOf({}, 'ACIK'), rounds: [round] } as Campaign
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const noop = () => undefined

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="serit">
        {label('iOS FIXTURE · SKP10GenislikFiksturu gorunur · the strip: ROUND olculen/boyu · the played pair · the live badge on its first leg')}
        <LiveHead symbol={liveSymbol(round, lesson)} />
        <Card dense>
          <RoundStrip campaign={openCampaign} round={round} roundSize={5} failure={null} onDue={noop} />
        </Card>
        {label('no round yet → 0 / ROUND, no label, the badge on the lesson constant')}
        <LiveHead symbol={liveSymbol(null, lesson)} />
        <Card dense>
          <RoundStrip campaign={campaignOf({}, 'ACIK')} round={null} roundSize={5} failure={null} onDue={noop} />
        </Card>
      </section>
      {(
        [
          ['kazanan', 'BITTI', null],
          ['berabere', 'BITTI', null],
          ['ara', 'ACIK', null],
          ['sure', 'SURESI_DOLDU', null],
          ['void', 'BITTI', null],
          ['bos', 'ACIK', null],
        ] as const
      ).map(([ad, s, gold]) => (
        <section key={ad} className="flex flex-col gap-2" data-section={ad}>
          {label(`iOS FIXTURE (Server ikiliEki.karne) · ${ad} · campaign ${s}${gold != null ? ` · gold ${gold}` : ''}`)}
          <Scorecard lesson={lesson} campaign={campaignOf(state(ad), s, gold)} round={null} />
        </section>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
