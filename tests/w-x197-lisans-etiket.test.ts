// X197-web (Onay 279) — the origin label beside each component on the Open Source Licenses page, in the app's language.
// The data (src/content/lisanslar/lisanslar.json, tools/lisans/uret.mjs) keeps the generator's bytes; Licenses.tsx maps
// a label with a word in the app's language (KIND_KEYS) through i18n and marks it with that `lang`. RN/iOS twins:
// sk-x197 (RN `etiketBetigi`, iOS `LisansSayfasi.etiketBetigi`).
//   E1 every label in the data is a tool's own name kept as written (npm · css: KARAR 121 a·d) or in KIND_KEYS — a new
//      kind does not stay English silently.
//   E2 KIND_KEYS' EN word is the data's byte (EN page byte for byte); TR is the Onay 279 byte, on record
//      (karne/web/x197-onay-279/okuma.json), the ledger empty.
//   E3 the page: TR shows «yazı tipi» with lang="tr" and whitespace-nowrap on every font row, npm/css as written without lang, «font» 0; EN
//      shows every label exactly as before (no lang attribute); the list stays lang="en".
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { i18n } from '../src/i18n'
import { KIND_KEYS } from '../src/screens/Licenses'
import { listedOrRead } from './helpers/tr-onay'

vi.mock('../src/components/layout/AppBar', () => ({ AppBar: () => null }))

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const veri = json<{ bilesenler: { ad: string; tur: string }[] }>('src/content/lisanslar/lisanslar.json')
const en = json<Record<string, string>>('src/i18n/en/account.json')
const tr = json<Record<string, string>>('src/i18n/tr/account.json')
const TOOL_NAMES = ['npm', 'css']
const ONAY_279: Record<string, string> = { font: 'yazı tipi' }
const LABEL = 'uppercase text-[10px] tracking-[0.15em] text-amber-dim/70' // X201: capitals as iOS / RN, the bytes unchanged
const sha12 = (v: string) => createHash('sha256').update(v, 'utf8').digest('hex').slice(0, 12)
const count = (s: string, x: string) => s.split(x).length - 1

describe('E1 · every origin label is a tool name or a named kind', () => {
  it('the data names no kind outside npm · css · KIND_KEYS', () => {
    const kinds = [...new Set(veri.bilesenler.map((b) => b.tur))].sort()
    expect(kinds.filter((k) => !TOOL_NAMES.includes(k) && !(KIND_KEYS as readonly string[]).includes(k))).toEqual([])
    for (const k of KIND_KEYS) expect(kinds, k).toContain(k)
  })
})

describe('E2 · the words', () => {
  it('EN is the data byte; TR is the Onay 279 byte, on record, the ledger empty', () => {
    expect([...KIND_KEYS]).toEqual(Object.keys(ONAY_279))
    type Row = { id: string; hukum: string; en: string; tr: string; sha256: string; sha256_en: string }
    const r = json<{ kaynak: string; satirlar: Row[] }>('karne/web/x197-onay-279/okuma.json')
    expect(r.kaynak).toMatch(/^ONAY-279-ONERI-2026-11-13\.md /)
    expect(r.satirlar.map((x) => x.id)).toEqual(KIND_KEYS.map((k) => `account:legal.licensesKind.${k}`))
    for (const k of KIND_KEYS) {
      const key = `legal.licensesKind.${k}`
      const row = r.satirlar.find((x) => x.id === `account:${key}`)!
      expect(en[key], key).toBe(k)
      expect(tr[key], key).toBe(ONAY_279[k])
      expect(row.hukum).toBe('ONAY')
      expect([row.en, row.tr, row.sha256_en, row.sha256]).toEqual([en[key], tr[key], sha12(en[key]!), sha12(tr[key]!)])
      expect(listedOrRead('account', key), key).toBe(true)
      // TR capitals follow TR (KARAR 110 e): «YAZI TİPİ» on an uppercase surface, never a dotless «TIPI».
      expect(tr[key]!.toLocaleUpperCase('tr')).not.toMatch(/TIPI/)
    }
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).toEqual({})
  })
})

describe('E3 · the page', () => {
  const render = async (lang: 'en' | 'tr') => {
    await i18n.changeLanguage(lang)
    const { Licenses } = await import('../src/screens/Licenses')
    return renderToStaticMarkup(createElement(Licenses))
  }
  afterAll(() => void i18n.changeLanguage('en'))
  const n = (tur: string) => veri.bilesenler.filter((b) => b.tur === tur).length

  it('TR: «yazı tipi» lang="tr" on every font row; npm and css as written, without lang; «font» 0', async () => {
    const h = await render('tr')
    expect(n('font')).toBeGreaterThan(0)
    // A translated label never splits (whitespace-nowrap); EN keeps the class as before.
    expect(count(h, `<span class="${LABEL} whitespace-nowrap" lang="tr">yazı tipi</span>`)).toBe(n('font'))
    for (const k of TOOL_NAMES) expect(count(h, `<span class="${LABEL}">${k}</span>`), k).toBe(n(k))
    expect(count(h, `>font</span>`)).toBe(0)
    expect(h.match(/<div lang="en"/g)?.length).toBe(2)
  })

  it('EN: every label exactly the data byte, no lang attribute (the page as before)', async () => {
    const h = await render('en')
    const labels = [...h.matchAll(new RegExp(`<span class="${LABEL.replace(/[.[\]/]/g, '\\$&')}"([^>]*)>([^<]*)</span>`, 'g'))]
    expect(labels.map((m) => m[2])).toEqual(veri.bilesenler.map((b) => b.tur))
    expect(labels.filter((m) => m[1] !== '')).toEqual([])
  })
})
