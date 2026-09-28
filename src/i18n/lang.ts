// Interface language: one rule shared with the server.
// Server `middleware/resolveLocale.ts`: language prefix `tr` -> 'tr', anything else -> 'en'
// (region ignored, unknown languages are never guessed). The web resolves the same way
// and sends the same value back as `Accept-Language` (read by `src/api/client.ts`).
// Order: `?lang=` beats the stored choice, which beats the browser language.

export const LANGS = ['en', 'tr'] as const
export type Lang = (typeof LANGS)[number]
export const FALLBACK_LANG: Lang = 'en'
export const LANG_STORAGE_KEY = 'sk.lang'

export function normalizeLang(input: string | null | undefined): Lang {
  const first = (input ?? '').split(',')[0]!.trim().toLowerCase()
  return first.split(/[-_]/)[0] === 'tr' ? 'tr' : 'en'
}

function readQuery(): string | null {
  try {
    return typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang')
  } catch {
    return null
  }
}

function readStored(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(LANG_STORAGE_KEY)
  } catch {
    return null
  }
}

function readBrowser(): string | null {
  try {
    return typeof navigator === 'undefined' ? null : (navigator.languages?.[0] ?? navigator.language ?? null)
  } catch {
    return null
  }
}

export function detectLang(): Lang {
  const chosen = readQuery() ?? readStored() ?? readBrowser()
  return chosen ? normalizeLang(chosen) : FALLBACK_LANG
}

export function storeLang(lang: Lang): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // private mode or blocked storage: the choice lives for this page only
  }
}

// The live language, kept in step by `src/i18n/index.ts` on every change.
let current: Lang = FALLBACK_LANG

export function currentLang(): Lang {
  return current
}

export function setCurrentLang(lang: Lang): void {
  current = lang
}

export const ACCEPT_LANGUAGE = 'Accept-Language'

export function acceptLanguageHeader(): Record<typeof ACCEPT_LANGUAGE, Lang> {
  return { [ACCEPT_LANGUAGE]: current }
}
