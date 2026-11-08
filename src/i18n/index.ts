// i18n: i18next + react-i18next, catalogs in `src/i18n/{en,tr}/<namespace>.json`.
// Key format matches the server's SK catalog (`Server/src/content/sk/i18n/`):
// flat keys (dots are part of the key, keySeparator off), namespace = file name,
// `ns:key` addresses another namespace, placeholders `{{name}}`.
// Server group names are reserved: a web namespace with one of those names must be
// a verbatim copy of the server file (guarded by tests/i18n-parite.test.ts).
// Every catalog file is picked up by the glob below: a new namespace = a new JSON pair.
// Import from here (not from 'react-i18next') so the instance is always initialised.

import i18next from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import { FALLBACK_LANG, LANGS, type Lang, detectLang, normalizeLang, setCurrentLang, storeLang } from './lang'
import { applySurface } from './surface'
import { applyServerLines, buildFlags } from './sunucuSatirlari'
import pendingFile from './tr-pending.json'
import { SAYI_EKI, sayiEkiPostProcessor } from './sayiEki'

type Catalog = Record<string, string>

const files = import.meta.glob<Catalog>('./*/*.json', { eager: true, import: 'default' })

export const resources: Record<Lang, Record<string, Catalog>> = { en: {}, tr: {} }
for (const [path, catalog] of Object.entries(files)) {
  const m = /^\.\/(en|tr)\/([^/]+)\.json$/.exec(path)
  if (m) resources[m[1] as Lang][m[2]!] = { ...catalog }
}

// A line true only when this build's flag opens the server read follows the flag (X78b).
applyServerLines(resources, buildFlags())

// Brand names and "prototype" leave the product surface here, for every catalog (KARAR 22, 24).
export const SURFACE_CHANGED = applySurface(resources)

export const NAMESPACES = Object.keys(resources.en).sort()
export const DEFAULT_NS = 'common'

// TR language gate (KARAR 23): a language is listed only when none of its keys is pending.
// Pending keys fall back to English; the parity test counts them from this same list.
// An unlisted language still opens with `?lang=` (tests and frames), never on its own.
export const PENDING: Readonly<Record<string, readonly string[]>> = pendingFile

export function pendingCount(lang: Lang, pending: Readonly<Record<string, readonly string[]>> = PENDING): number {
  if (lang === FALLBACK_LANG) return 0
  return NAMESPACES.reduce((n, ns) => n + (pending[ns]?.length ?? 0), 0)
}

export function listedLangs(pending: Readonly<Record<string, readonly string[]>> = PENDING): Lang[] {
  return LANGS.filter((lang) => pendingCount(lang, pending) === 0)
}

export const LISTED_LANGS: readonly Lang[] = listedLangs()

const initial = detectLang(LISTED_LANGS)
setCurrentLang(initial)

// TR number suffix (Blok 112, src/i18n/sayiEki.ts): a TR line `{{n}}'e` reads "3'e", "6'ya" — the post-processor
// rebuilds the suffix from how the value is read; the catalog text stays as written.
void i18next.use(initReactI18next).use(sayiEkiPostProcessor).init({
  resources,
  lng: initial,
  fallbackLng: FALLBACK_LANG,
  supportedLngs: [...LANGS],
  ns: NAMESPACES,
  defaultNS: DEFAULT_NS,
  keySeparator: false,
  nsSeparator: ':',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
  postProcess: [SAYI_EKI],
  postProcessPassResolved: true,
})

function followLang(lang: Lang): void {
  setCurrentLang(lang)
  // Screen readers and CSS `uppercase` read the page language (TR dotted I).
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}

followLang(initial)
i18next.on('languageChanged', (lng) => followLang(normalizeLang(lng)))

export function setLang(lang: Lang): void {
  storeLang(lang)
  void i18next.changeLanguage(lang)
}

export const i18n = i18next
export const t = i18next.t.bind(i18next)
export { useTranslation }
export { LANGS, type Lang, currentLang, acceptLanguageHeader } from './lang'
