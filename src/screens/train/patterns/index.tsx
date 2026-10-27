import type { Campaign, LessonDetail, Pattern } from '../../../api/train'
import type { Player } from '../../../store/sunucu/train'
import { Line, useTrainWords } from '../parts'
import { SignalCampaign } from './SignalCampaign'

// The player's decision slot (iOS SKKalipGorunumu · SKKalipKaydi): the lesson's pattern picks the view. Seven patterns
// = Server `TRAIN_KALIPLARI`. A pattern view computes nothing (§3.11, KARAR 61): it puts the player's decision in the
// body and calls the player's action; fees, nets, stops and the scorecard come from the server.
export type PatternProps = { lesson: LessonDetail; campaign: Campaign; player: Player }

// Written today: P02 `sinyal-seferi` (iOS TI-3b). The others are iOS's honest skeleton — one line, no sample card —
// until their own slice fills them.
export const PATTERN_VIEWS: Record<Pattern, ((p: PatternProps) => React.ReactNode) | null> = {
  'tp-sl-tur': null,
  'sinyal-seferi': SignalCampaign,
  cagri: null,
  bolge: null,
  'zamana-yayma': null,
  likidite: null,
  tasfiye: null,
}

export function PatternSlot(props: PatternProps) {
  const View = PATTERN_VIEWS[props.lesson.pattern]
  return View ? <View {...props} /> : <PatternSkeleton />
}

// iOS SKKalipIskeleti: the same line as an empty Train.
export function PatternSkeleton() {
  const w = useTrainWords()
  return (
    <div className="rounded-lg border border-line bg-panel p-3" data-train-pattern-skeleton>
      <Line>{w.t('kok.kapali')}</Line>
    </div>
  )
}
