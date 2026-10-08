import { fmtInt } from '@ch/sk-core/core/format'
import { t } from './index'
import { currentLang } from './lang'

// "N days" in the interface language. @ch/sk-core's fmtDays writes English only (it is shared with builders that have
// no language); a screen showing a day count uses this: the words come from the catalog (`common:days_one/_other`), so
// the Turkish arrives through the same review as every other string (KARAR 23) and is never written into code.
export function fmtDaysT(n: number): string {
  return t('common:days', { count: n, n: fmtInt(n, currentLang()) })
}
