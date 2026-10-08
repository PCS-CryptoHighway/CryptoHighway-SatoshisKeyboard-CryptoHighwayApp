// Places: EN 1st, 2nd · TR 1., 2. (a TR place never reads "5th").
import { fmtInt, fmtOrdinal } from '@ch/sk-core/core/format'
import { currentLang, type Lang } from './lang'

export function ordinal(n: number, lang: Lang = currentLang()): string {
  return lang === 'tr' ? `${fmtInt(n, 'tr')}.` : fmtOrdinal(n)
}
