import type { ComponentType } from 'react'
import type { Campaign, LessonDetail } from '../../../api/train'
import { Line, playableLesson, useTrainWords } from '../parts'
import { P17Scorecard } from '../patterns/AcceptRejectParts'
import { P10Scorecard } from '../patterns/BinaryScorecard'
import { P03Scorecard } from '../patterns/BreakoutParts'
import { P18Scorecard } from '../patterns/FlowParts'
import { P16Scorecard } from '../patterns/ImpulseParts'
import { P07Scorecard } from '../patterns/LiquidityScorecard'
import { P09Scorecard } from '../patterns/RegimeScorecard'
import { P02Scorecard } from '../patterns/SignalParts'
import { P01Scorecard } from '../patterns/tp-sl-tur/P01Parts'
import { P05Scorecard } from '../patterns/tp-sl-tur/P05Parts'
import { P11Scorecard } from '../patterns/tp-sl-tur/P11Parts'
import { P12Scorecard } from '../patterns/tp-sl-tur/P12Parts'
import { P06Scorecard } from '../patterns/zamana-yayma/IkiPlanTablosu'
import { P14Scorecard } from '../patterns/zamana-yayma/P14'

// TRAIN · the pattern's scorecard section — the key of iOS SKKalipKarnesi: the lesson's own numbers in its pilot's
// order, drawn from the server's scorecard (`karne ?? araKarne`). One entry per lesson iOS draws a section for (P04's is in
// the round part, not here); each pattern slice fills its own entry and nothing else (TRAIN-ESLIK K1 · K2). An entry not
// written yet is the honest line: the lesson is not playable in the browser, so its numbers are not drawn here either.
export type PatternScorecardProps = { lesson: LessonDetail; campaign: Campaign; scorecard: Record<string, unknown> }

export const SCORECARD_SECTIONS: Readonly<Record<string, ComponentType<PatternScorecardProps> | null>> = {
  P17: P17Scorecard,
  P01: P01Scorecard,
  P02: P02Scorecard,
  P03: P03Scorecard,
  P05: P05Scorecard,
  P06: P06Scorecard,
  P07: P07Scorecard,
  P08: null,
  P09: P09Scorecard,
  P10: P10Scorecard,
  P11: P11Scorecard,
  P12: P12Scorecard,
  P14: P14Scorecard,
  P15: null,
  P16: P16Scorecard,
  P18: P18Scorecard,
}
export const hasSection = (lessonId: string) => lessonId in SCORECARD_SECTIONS

export function PatternScorecard(props: PatternScorecardProps) {
  const w = useTrainWords()
  const Section = SCORECARD_SECTIONS[props.lesson.id]
  if (Section) return <Section {...props} />
  // a playable lesson without its section yet shows the common scorecard only
  return playableLesson(props.lesson) ? null : <Line>{w.t('trainScreen:kart.oynanmiyor')}</Line>
}
