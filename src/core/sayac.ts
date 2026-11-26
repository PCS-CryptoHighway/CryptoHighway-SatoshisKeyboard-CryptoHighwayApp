// The live countdown's one gate (iOS TimeWindow.sayac · uzak · sesli, X341 · X347; CountdownCadence.saniyeBasilir):
// a countdown prints seconds only while it ticks every second (≤ 5 min left); before that it prints the far form at
// minute resolution — under an hour minutes only, then `ledger` hours + minutes / days + hours (KARAR 58 d, iOS
// SureBirimi; Onay 291 B: no zero-hour prefix, rounds down). The screen reader hears the same number
// without abbreviations from the platform formatter (Intl; no catalog key), as iOS takes DateComponentsFormatter.
import type { MoneyLang } from '@ch/sk-core/core/format'
import { i18n } from '../i18n'

/** iOS CountdownCadence.mediumThreshold: at or under it the countdown ticks every second. */
export const SECONDS_SHOWN_S = 300

export const secondsShown = (secs: number) => Math.max(0, secs) <= SECONDS_SHOWN_S

// iOS SureBirimi (KARAR 58 d) through the catalog: minutes (common:ago.m) · hours + minutes (common:ago.hm)
// · days + hours (common:sure.gunSaat) — the same bytes as iOS SureBirimi.dakika / saat / gun.
const minutes = (m: number, l: MoneyLang) => i18n.t('common:ago.m', { m, lng: l })

/** iOS TimeWindow.ledger: days → days + hours; otherwise hours + minutes. */
export function ledgerText(secs: number, l: MoneyLang): string {
  const s = Math.max(0, Math.floor(secs))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  if (d > 0) return i18n.t('common:sure.gunSaat', { d, h, lng: l })
  return i18n.t('common:ago.hm', { h, m: Math.floor((s % 3_600) / 60), lng: l })
}

/** iOS TimeWindow.uzak: under an hour only minutes, otherwise `ledgerText`. */
export const farText = (secs: number, l: MoneyLang) => (secs < 3_600 ? minutes(Math.floor(Math.max(0, secs) / 60), l) : ledgerText(secs, l))

/** iOS TimeWindow.sayac: the surface's own seconds text while seconds are shown, before that `farText`. */
export const countdownText = (secs: number, l: MoneyLang, near: (secs: number) => string) => (secondsShown(secs) ? near(secs) : farText(secs, l))

type Part = [number, 'day' | 'hour' | 'minute' | 'second']
const spokenParts = (parts: Part[], l: MoneyLang) => {
  const shown = parts.filter(([n]) => n > 0)
  const use = shown.length ? shown : [parts[parts.length - 1]!]
  return new Intl.ListFormat(l, { type: 'unit', style: 'long' }).format(use.map(([n, u]) => new Intl.NumberFormat(l, { style: 'unit', unit: u, unitDisplay: 'long' }).format(n)))
}

/** iOS TimeWindow.sesli: the screen-reader text at the visible resolution, unabbreviated («7 saat 3 dakika» ·
 *  «7 hours, 3 minutes»); the last 5 minutes minutes + seconds. */
export function spokenCountdown(secs: number, l: MoneyLang): string {
  const s = Math.max(0, Math.floor(secs))
  if (secondsShown(s)) return spokenParts([[Math.floor(s / 60), 'minute'], [s % 60, 'second']], l)
  if (s >= 86_400) return spokenParts([[Math.floor(s / 86_400), 'day'], [Math.floor((s % 86_400) / 3_600), 'hour']], l)
  return spokenParts([[Math.floor(s / 3_600), 'hour'], [Math.floor((s % 3_600) / 60), 'minute']], l)
}
