import { useTrainWords, Line } from '../../parts'
import { PatternSkeleton, type PatternProps } from '..'
import { tpSlKip } from './kip'
import { P01 } from './P01'
import { P05 } from './P05'
import { P11 } from './P11'
import { P12 } from './P12'

// Pattern `tp-sl-tur` (P01 · P05 · P11 · P12): the kip is read from the lesson's constants only (kip.ts, KARAR 149); each
// kip is its own file (TRAIN-ESLIK K2: no 77 KB single file). Written: P01 (Blok 579) · P05 (Blok 580) · P11 (W-11) · P12 (W-12). A kip not written yet is the honest
// skeleton line (the same as a pattern without a view); constants that say no kip → iOS SKTpSlKipYok's one line.
export function TpSlTur(props: PatternProps) {
  const w = useTrainWords()
  const kip = tpSlKip(props.lesson.constants)
  if (!kip) return <Line>{w.t('kok.kapali')}</Line>
  switch (kip.kind) {
    case 'p01':
      return <P01 {...props} grid={kip.grid} />
    case 'p05':
      return <P05 {...props} />
    case 'p11':
      return <P11 {...props} kip={kip} />
    case 'p12':
      return <P12 {...props} />
    default:
      return <PatternSkeleton />
  }
}
