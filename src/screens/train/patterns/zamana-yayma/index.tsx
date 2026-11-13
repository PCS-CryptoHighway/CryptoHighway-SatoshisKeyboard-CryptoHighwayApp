import { PatternSkeleton, type PatternProps } from '..'
import { P06 } from './P06'
import { p14Kip, setupOf } from './sunum'

// Pattern `zamana-yayma` (P06 · P14): the kip is read from the lesson's constants only (iOS SKKalipZamanaYayma.body ·
// SKP14Kip.p14Mu, KARAR 149), never the lesson id; each kip is its own file (TRAIN-ESLIK K2). Written: P06 (W-5). P14's
// constants → the honest skeleton until its own slice; constants that read as neither → the skeleton too (iOS SKKalipIskeleti).
export function ZamanaYayma(props: PatternProps) {
  const keys = Object.keys(props.lesson.constants)
  if (p14Kip(keys)) return <PatternSkeleton />
  const setup = setupOf(props.lesson.constants)
  return setup ? <P06 {...props} setup={setup} /> : <PatternSkeleton />
}

