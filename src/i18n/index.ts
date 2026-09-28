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

type Catalog = Record<string, string>

const files = import.meta.glob<Catalog>('./*/*.json', { eager: true, import: 'default' })

export const resources: Record<Lang, Record<string, Catalog>> = { en: {}, tr: {} }
for (const [path, catalog] of Object.entries(files)) {
  const m = /^\.\/(en|tr)\/([^/]+)\.json$/.exec(path)
  if (m) resources[m[1] as Lang][m[2]!] = catalog
}

export const NAMESPACES = Object.keys(resources.en).sort()
export const DEFAULT_NS = 'common'

const initial = detectLang()
setCurrentLang(initial)

void i18next.use(initReactI18next).init({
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
})

i18next.on('languageChanged', (lng) => setCurrentLang(normalizeLang(lng)))

export function setLang(lang: Lang): void {
  storeLang(lang)
  void i18next.changeLanguage(lang)
}

export const i18n = i18next
export const t = i18next.t.bind(i18next)
export { useTranslation }
export { LANGS, type Lang, currentLang, acceptLanguageHeader } from './lang'
