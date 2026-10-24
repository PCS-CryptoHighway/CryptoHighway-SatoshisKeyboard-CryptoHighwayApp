// "How long ago" in the interface language: EN 42s · 7m · 3h 05m (as @ch/sk-core's fmtAgo, which stays English for
// builders with no language) · TR 42 sn · 7 dk · 3 sa 05 dk, the units the web and iOS already write ("1 sa", "15 dk").
// The words come from the catalog (`common:ago.*`), so the Turkish arrives through the same review as every other line.
import { t } from './index'

export function fmtAgoT(ms: number): string {
  const s = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0
  if (s < 60) return t('common:ago.s', { s })
  const m = Math.floor(s / 60)
  if (m < 60) return t('common:ago.m', { m })
  return t('common:ago.hm', { h: Math.floor(m / 60), m: (m % 60).toString().padStart(2, '0') })
}
