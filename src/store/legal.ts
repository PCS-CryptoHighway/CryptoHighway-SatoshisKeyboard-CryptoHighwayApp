// The first-launch notice (iOS `DisclaimerViewModel` · RN `uyanis/yasal/yasal.ts`). The text is the game server's
// (GET /app-disclaimer); when no answer comes, the fallback is the server's static text byte for byte
// (`src/content/legal/disclaimer.mirror.json`, `scripts/yasal-ayna.mjs`). Nothing here edits the legal text.
//
// LANGUAGE (iOS and RN rule): a Turkish player gets the server's answer only when it says `locale: 'tr'`; otherwise
// (an older server that does not know Turkish) the Turkish fallback wins, so the notice is read in the player's language.
// FIRST LAUNCH: `hasSeenFirstLaunchDisclaimer` (the iOS and RN key). It opens before anything else, synchronously from
// storage, so the awakening never starts under it.
// POLICY VERSION: no stamp yet → adopted silently; a larger version → shown again until accepted.
// WHILE IT IS OPEN THE TEXT IS NOT SWAPPED (the iOS rule I-11): an answer that arrives then is applied on close.
import { create } from 'zustand'
import mirror from '../content/legal/disclaimer.mirror.json'
import { fetchDisclaimer, type Disclaimer } from '../api/legal'
// From the i18n entry, not `lang.ts`: the first showing reads the language, so i18n must be initialised first.
import { currentLang, i18n, type Lang } from '../i18n'
import { normalizeLang } from '../i18n/lang'

export const SEEN_KEY = 'hasSeenFirstLaunchDisclaimer'
export const VERSION_KEY = 'policy.seenVersion'

export const FALLBACK: Record<Lang, Disclaimer> = {
  en: { firstLaunch: mirror.en.firstLaunch, locale: 'en', policyVersion: null },
  tr: { firstLaunch: mirror.tr.firstLaunch, locale: 'tr', policyVersion: null },
}

// The text to show: the server's (with its language) over the fallback. Pure.
export function shownText(server: Disclaimer | null, lang: Lang): Disclaimer {
  if (lang === 'tr') return server?.locale === 'tr' ? server : FALLBACK.tr
  return server && server.locale !== 'tr' ? server : FALLBACK.en
}

// The policy version decision (iOS `politikaSurumunuDegerlendir`). Pure.
export function policyDecision(incoming: number | null, seen: number): 'none' | 'adopt' | 'show' {
  if (incoming == null) return 'none'
  if (seen === 0) return 'adopt'
  return incoming > seen ? 'show' : 'none'
}

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value)
  } catch {
    // private mode or blocked storage: the acceptance lives for this page only
  }
}

type LegalState = {
  // The server's last answer per language; the open sheet reads a frozen copy (`open`).
  server: Partial<Record<Lang, Disclaimer>>
  // The text on screen while the notice is open, or null when it is closed.
  open: Disclaimer | null
  // The policy version this showing accepts (a re-acceptance), or null.
  pendingVersion: number | null
}

const firstShow = (): Disclaimer | null => (read(SEEN_KEY) === 'true' ? null : shownText(null, currentLang()))

export const useLegal = create<LegalState>()(() => ({ server: {}, open: firstShow(), pendingVersion: null }))

export const legal = {
  // Asks the server for the text in the interface language; opens again when the policy grew.
  async load(lang: Lang = currentLang()): Promise<void> {
    const r = await fetchDisclaimer()
    if (!r.ok) return
    useLegal.setState((s) => ({ server: { ...s.server, [lang]: r.data } }))
    const decision = policyDecision(r.data.policyVersion, Number(read(VERSION_KEY) ?? 0) || 0)
    if (decision === 'adopt') write(VERSION_KEY, String(r.data.policyVersion))
    if (decision === 'show') {
      const s = useLegal.getState()
      useLegal.setState({ pendingVersion: r.data.policyVersion, open: s.open ?? shownText(r.data, lang) })
    }
  },

  // The profile reopens it; reading it again accepts nothing new.
  reopen(lang: Lang = currentLang()): void {
    useLegal.setState((s) => ({ open: shownText(s.server[lang] ?? null, lang) }))
  },

  // The only way out: accept.
  accept(): void {
    write(SEEN_KEY, 'true')
    const { pendingVersion } = useLegal.getState()
    if (pendingVersion != null) write(VERSION_KEY, String(pendingVersion))
    useLegal.setState({ open: null, pendingVersion: null })
  },

  // The open text follows a language change only while it is closed; the first showing reads the language it opened in.
  text(lang: Lang = currentLang()): Disclaimer {
    const s = useLegal.getState()
    return s.open ?? shownText(s.server[lang] ?? null, lang)
  },

  // Startup: the text in the interface language now, and again after every language change (the profile reopens it).
  start(): void {
    void legal.load()
    i18n.on('languageChanged', (lng: string) => void legal.load(normalizeLang(lng)))
  },

  // Tests.
  reset(): void {
    useLegal.setState({ server: {}, open: firstShow(), pendingVersion: null })
  },
}
