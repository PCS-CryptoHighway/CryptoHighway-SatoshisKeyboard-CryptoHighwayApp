// The agent rule speaks through the shared i18next instance (peer dependency), so its vectors need the catalogs the
// client ships. In this repo they are the web app's (src/i18n/{en,tr}/<namespace>.json); SK_I18N_DIR points
// elsewhere (React Native, a Server copy). Same options as the web app: flat keys, `ns:key`, English first.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import i18next from 'i18next'

const DIR = resolve(process.env.SK_I18N_DIR ?? join(__dirname, '../../../../src/i18n'))
if (!existsSync(join(DIR, 'en'))) throw new Error(`sk-core tests: no catalogs at ${DIR} (set SK_I18N_DIR)`)

type Catalog = Record<string, string>
const resources: Record<string, Record<string, Catalog>> = {}
for (const lang of readdirSync(DIR).filter((name) => /^[a-z]{2}$/.test(name))) {
  resources[lang] = {}
  for (const file of readdirSync(join(DIR, lang)).filter((name) => name.endsWith('.json'))) {
    resources[lang][file.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(DIR, lang, file), 'utf8')) as Catalog
  }
}

void i18next.init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  ns: Object.keys(resources.en ?? {}),
  defaultNS: 'common',
  keySeparator: false,
  nsSeparator: ':',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
})
