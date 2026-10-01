// Which palette the page wears. CryptoHighway ('ch') is the default; the prototype's amber
// stays whole for the presenter. The choice is read once, before the first render, so the
// CSS tokens (tokens.css) and the canvas/SVG palette (palette.ts) can never disagree.

import type { ThemeId } from '@ch/sk-core/theme/palette'

export { THEME_IDS, type ThemeId } from '@ch/sk-core/theme/palette'
export const THEME_STORAGE_KEY = 'sk:theme'

function stored(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(THEME_STORAGE_KEY)
  } catch {
    return null
  }
}

export function readTheme(): ThemeId {
  return stored() === 'amber' ? 'amber' : 'ch'
}

export const THEME: ThemeId = readTheme()

// tokens.css keys the amber overrides on <html data-theme="amber">; 'ch' needs no attribute.
if (typeof document !== 'undefined') {
  if (THEME === 'ch') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = THEME
}

// Switching reloads: charts and canvases read their colours once, at creation.
export function setTheme(next: ThemeId): void {
  try {
    if (next === 'ch') localStorage.removeItem(THEME_STORAGE_KEY)
    else localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    return
  }
  if (typeof location !== 'undefined') location.reload()
}
