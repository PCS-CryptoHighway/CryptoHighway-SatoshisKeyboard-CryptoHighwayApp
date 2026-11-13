import { PatternSkeleton, type PatternProps } from '..'
import { p14SetupOf } from './kip'
import { P06 } from './P06'
import { P14 } from './P14'
import { p14Kip, setupOf } from './sunum'

// Pattern `zamana-yayma` (P06 · P14): the kip is read from the lesson's constants only (iOS SKKalipZamanaYayma.body ·
// SKP14Kip.p14Mu, KARAR 149), never the lesson id; each kip is its own file (TRAIN-ESLIK K2). Written: P06 (W-5) · P14 (W-14).
// P14's constants that do not read (SKP14Kurulumu nil) and constants that read as neither → the honest skeleton (SKKalipIskeleti).
export function ZamanaYayma(props: PatternProps) {
  const keys = Object.keys(props.lesson.constants)
  if (p14Kip(keys)) {
    const p14 = p14SetupOf(props.lesson.constants)
    return p14 ? <P14 {...props} setup={p14} /> : <PatternSkeleton />
  }
  const setup = setupOf(props.lesson.constants)
  return setup ? <P06 {...props} setup={setup} /> : <PatternSkeleton />
}

