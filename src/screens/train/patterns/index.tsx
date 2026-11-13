import { type Campaign, type LessonDetail, type PATTERNS, knownPattern } from '../../../api/train'
import type { Player } from '../../../store/sunucu/train'
import { Line, useTrainWords } from '../parts'
import { AcceptReject } from './AcceptReject'
import { Binary } from './Binary'
import { Breakout } from './Breakout'
import { Flow } from './Flow'
import { Impulse } from './Impulse'
import { Zones } from './Zones'
import { Liquidity } from './Liquidity'
import { Liquidation } from './Liquidation'
import { Regime } from './Regime'
import { SignalCampaign } from './SignalCampaign'
import { TpSlTur } from './tp-sl-tur'
import { ZamanaYayma } from './zamana-yayma'

// The player's decision slot (iOS SKKalipGorunumu · SKKalipKaydi): the lesson's pattern picks the view. Thirteen patterns
// = Server `TRAIN_KALIPLARI` (generated, api/train-sozlesme.ts). A pattern view computes nothing (§3.11, KARAR 61): it puts the player's decision in the
// body and calls the player's action; fees, nets, stops and the scorecard come from the server.
export type PatternProps = { lesson: LessonDetail; campaign: Campaign; player: Player }

// Written today: P02 `sinyal-seferi` (iOS TI-3b) · `tp-sl-tur` (its kips one file each; P01 today, tp-sl-tur/kip.ts) · P03 `cagri` (W-3) · P04 `bolge` (W-4) · `zamana-yayma` (its kips one file each; P06 today, zamana-yayma/kip.ts, W-5) · P07 `likidite` (W-6, recognition round) · P08 `tasfiye` (W-7, frames 1–3) · P09 `rejim` (W-8, frames 1–3) · P10 `ikili` (W-10, frames 1–3; the Server keeps it `denetimli`, so it is not in PLAYABLE_PATTERNS, K3). The other seven, and a pattern this build doesn't know, are the honest
// fallback: one line, no sample card, until their own slice fills them.
export const PATTERN_VIEWS: Record<(typeof PATTERNS)[number], ((p: PatternProps) => React.ReactNode) | null> = {
  'tp-sl-tur': TpSlTur,
  'sinyal-seferi': SignalCampaign,
  cagri: Breakout,
  bolge: Zones,
  'zamana-yayma': ZamanaYayma,
  likidite: Liquidity,
  tasfiye: Liquidation,
  rejim: Regime,
  ikili: Binary,
  sikisma: null,
  itki: Impulse,
  'kabul-ret': AcceptReject,
  akis: Flow,
}

export function PatternSlot(props: PatternProps) {
  const View = knownPattern(props.lesson.pattern) ? PATTERN_VIEWS[props.lesson.pattern as keyof typeof PATTERN_VIEWS] : null
  return View ? <View {...props} /> : <PatternSkeleton />
}

// iOS SKKalipIskeleti, RN X66: drawn while a campaign is open (opened elsewhere), so it says not playable here, not «no lesson».
export function PatternSkeleton() {
  const w = useTrainWords()
  return (
    <div className="rounded-lg border border-line bg-panel p-3" data-train-pattern-skeleton>
      <Line>{w.t('trainScreen:kart.oynanmiyor')}</Line>
    </div>
  )
}
