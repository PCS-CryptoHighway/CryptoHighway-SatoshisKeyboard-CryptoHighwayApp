// The live rows' words come from the catalog in the interface language, and every number is written in that language
// (KARAR 52 i, KARAR 62). Each live file has its own namespace, `src/i18n/{en,tr}/live<File>.json`, so the Turkish
// arrives through the same review as every other line (KARAR 23) and is never written into code.

import { fmtInt, fmtOrdinal } from '@ch/sk-core/core/format'
import { t } from '../../../i18n'
import { currentLang } from '../../../i18n/lang'

export const lang = () => currentLang()

// A row text from one live namespace: `const L = liveT('liveAgent')` then `L('panel.scope')`.
export const liveT =
  (ns: string) =>
  (key: string, params?: Record<string, unknown>): string =>
    String(t(`${ns}:${key}`, params as never))

// Places: EN 1st, 2nd · TR 1., 2.
export const ordinal = (n: number): string => (currentLang() === 'tr' ? `${fmtInt(n, 'tr')}.` : fmtOrdinal(n))
