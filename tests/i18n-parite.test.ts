import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { NAMESPACES, PENDING, i18n, pendingCount, resources, setLang, t } from '../src/i18n'
import { acceptLanguageHeader, normalizeLang } from '../src/i18n/lang'
import { serverNote, serverPresent } from './helpers/server'

// Keys still waiting for an approved Turkish text: `{ "<ns>": ["key", ...] }`.
// They fall back to English and are counted here, never hidden. Same list the TR gate reads.

// Group names owned by the server SK catalog (`Server/src/content/sk/i18n/{en,tr}/<group>.json`,
// seeded from the iOS `sk.*` keys). A web namespace may use one only as a verbatim copy.
const SERVER_GROUPS = ['arcade', 'bar', 'bilgi', 'birim', 'boards', 'bolum', 'cekmece', 'cip', 'events', 'iz', 'kabuk', 'kesimKayit', 'ors', 'paket', 'pending', 'pil', 'rail', 'sekme', 'terminal', 'train', 'm3']
const SERVER_I18N = join(resolve(process.env.SK_SERVER_DIR ?? '../Server'), 'src/content/sk/i18n')
// CI'da kardeş Server deposu yok → ⚪ ölçülemedi (atlanır); Server kökü VARSA grup dosyası eksikliği kırmızıdır.
const SERVER_DIR = resolve(process.env.SK_SERVER_DIR ?? '../Server')
const SERVER_ROOT_PRESENT = serverPresent(SERVER_DIR) && existsSync(join(SERVER_DIR, 'src/content/sk'))
// This test reads the checkout's files (its branch), so the note asks about HEAD (Web Blok 160).
const NOTE = SERVER_ROOT_PRESENT ? serverNote(SERVER_DIR, 'HEAD') : ''

const placeholders = (s: string) => [...s.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)].map((m) => m[1]).sort()

describe('i18n catalogs: EN and TR parity', () => {
  it('has catalogs and the common namespace', () => {
    expect(NAMESPACES.length).toBeGreaterThan(0)
    expect(NAMESPACES).toContain('common')
  })

  it('EN and TR ship the same namespaces', () => {
    expect(Object.keys(resources.tr).sort()).toEqual(Object.keys(resources.en).sort())
  })

  it('keys are flat strings, never nested objects, never empty', () => {
    for (const lang of ['en', 'tr'] as const) {
      for (const [ns, catalog] of Object.entries(resources[lang])) {
        for (const [key, value] of Object.entries(catalog)) {
          expect(typeof value, `${lang}/${ns}:${key}`).toBe('string')
          expect(value.trim(), `${lang}/${ns}:${key}`).not.toBe('')
        }
      }
    }
  })

  it('TR keys plus pending keys equal EN keys exactly', () => {
    for (const ns of NAMESPACES) {
      const en = Object.keys(resources.en[ns] ?? {}).sort()
      const tr = Object.keys(resources.tr[ns] ?? {})
      const pending = PENDING[ns] ?? []
      for (const key of pending) {
        expect(en, `pending ${ns}:${key} is not an EN key`).toContain(key)
        expect(tr, `pending ${ns}:${key} also has a TR text`).not.toContain(key)
      }
      expect([...tr, ...pending].sort(), ns).toEqual(en)
    }
    for (const ns of Object.keys(PENDING)) expect(NAMESPACES, `pending namespace ${ns}`).toContain(ns)
  })

  it('TR keeps the same placeholders as EN', () => {
    for (const ns of NAMESPACES) {
      for (const [key, tr] of Object.entries(resources.tr[ns] ?? {})) {
        expect(placeholders(tr), `${ns}:${key}`).toEqual(placeholders(resources.en[ns]![key]!))
      }
    }
  })

  it.skipIf(!SERVER_ROOT_PRESENT)('server group names are used only as verbatim copies of the server catalog', () => {
    for (const ns of NAMESPACES.filter((n) => SERVER_GROUPS.includes(n))) {
      for (const lang of ['en', 'tr'] as const) {
        const file = join(SERVER_I18N, lang, `${ns}.json`)
        expect(existsSync(file), `${ns} is a server group; ${file} not found, so the copy cannot be checked`).toBe(true)
        expect(resources[lang][ns], `${lang}/${ns} differs from the server. ${NOTE}`).toEqual(JSON.parse(readFileSync(file, 'utf8')))
      }
    }
  })

  afterAll(() => {
    const total = NAMESPACES.reduce((n, ns) => n + Object.keys(resources.en[ns] ?? {}).length, 0)
    const pending = pendingCount('tr')
    // KARAR 23 (b): strings kept in English on purpose (asset codes, VIRTUAL $, Fun/Ranked…) are
    // TR keys with the EN text; they are not pending, and they are counted apart.
    const same = NAMESPACES.reduce((n, ns) => n + Object.entries(resources.tr[ns] ?? {}).filter(([k, v]) => v === resources.en[ns]?.[k]).length, 0)
    console.info(`i18n parity: ${NAMESPACES.length} namespaces, ${total} EN keys, ${pending} TR pending (fall back to EN), ${same} TR same as EN on purpose`)
  })
})

describe('i18n runtime', () => {
  it('t switches language with the same key', () => {
    setLang('en')
    expect(t('common:close')).toBe('Close')
    expect(t('close')).toBe('Close')
    setLang('tr')
    expect(t('common:close')).toBe('Kapat')
    expect(t('close')).toBe('Kapat')
    setLang('en')
    expect(t('common:close')).toBe('Close')
  })

  it('dotted keys are one key, not a path', () => {
    expect(t('common:language.tr')).toBe('Türkçe')
  })

  it('Accept-Language follows the live language', () => {
    setLang('tr')
    expect(acceptLanguageHeader()).toEqual({ 'Accept-Language': 'tr' })
    setLang('en')
    expect(acceptLanguageHeader()).toEqual({ 'Accept-Language': 'en' })
    expect(i18n.language).toBe('en')
  })

  it('resolves languages by the server rule', () => {
    expect(normalizeLang('tr')).toBe('tr')
    expect(normalizeLang('tr-CY')).toBe('tr')
    expect(normalizeLang('TR_tr,en;q=0.8')).toBe('tr')
    expect(normalizeLang('en-US')).toBe('en')
    expect(normalizeLang('de')).toBe('en')
    expect(normalizeLang('')).toBe('en')
    expect(normalizeLang(null)).toBe('en')
  })
})
