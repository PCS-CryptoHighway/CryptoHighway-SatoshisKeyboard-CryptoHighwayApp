// Web Blok 481 (orkestra local_8eeff0df): TR read 120 Y-1 (DENETIM-TR-ONAY-120-WEB-475-ZAR-2026-10-26 §C) on the Packs
// screen. The roll (EN «roll» / «rolls») said «zar», the dice noun, in three web lines and in the three Server paket lines
// the web mirrors verbatim (Server Blok 481, sk-server-zar-481). dice (the object) → «zar» · roll → «atış» (KARAR 57 eki,
// onay 118 §B). EN unchanged.
//   Z1 the six rows, byte for byte (EN + TR)
//   Z2 packs and paket TR say no «zar»: neither EN group names the dice
//   Z3 TR read 124 approved the six rows (KARAR 81 c): the record is what ships; the ledger is empty, the exception gone
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listedOrRead, ledgerButX151 } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}

export const ROWS_481: Record<string, { en: string; tr: string }> = {
  'packs:header.blurb': {
    en: "Public odds, verifiable rolls, and 85% back at the moment of opening if you don't want what you got.",
    tr: 'Açık oranlar, doğrulanabilir atışlar ve çıkanı istemezsen açılış anında %85 geri.',
  },
  'packs:header.blurbServer': {
    en: "Public odds, a roll the game server commits to before you open, and 85% back within 60 seconds if you don't want what you got.",
    tr: 'Açık oranlar, oyun sunucusunun sen açmadan önce taahhüt ettiği bir atış ve çıkanı istemezsen 60 saniye içinde %85 geri.',
  },
  'packs:recent.empty': {
    en: 'Your openings appear here with their roll and nonce.',
    tr: "Açılışların atışı ve nonce'uyla burada görünür.",
  },
  'paket:alt': { en: 'Public odds, verifiable rolls, 85% back at opening.', tr: 'Açık oranlar, doğrulanabilir atışlar, açılışta %85 geri.' },
  'paket:defterBos': { en: 'Your openings appear here with their roll and nonce.', tr: "Açılışların atışı ve nonce'uyla burada görünür." },
  'paket:defterBosKapi': { en: 'How rolls are checked ›', tr: 'Atışlar nasıl doğrulanır ›' },
}
// «zar» as a word stem, not «zarar» (loss), as w-laser-349 Z2
const ZAR = /(?<!\p{L})zar(?!ar)/iu

describe('Web Blok 481 · Packs: the roll is «atış»', () => {
  it('Z1 the six rows, byte for byte (EN + TR)', () => {
    for (const [id, v] of Object.entries(ROWS_481)) {
      expect(value('en', id), `en ${id}`).toBe(v.en)
      expect(value('tr', id), `tr ${id}`).toBe(v.tr)
    }
  })

  it('Z2 packs and paket name no dice in EN, so TR says no «zar»', () => {
    for (const ns of ['packs', 'paket']) {
      expect(Object.values(cat('en', ns)).filter((v) => /\bdice\b/i.test(v)), `en ${ns}`).toEqual([])
      expect(Object.entries(cat('tr', ns)).filter(([, v]) => ZAR.test(v)).map(([k]) => `${ns}:${k}`)).toEqual([])
    }
  })

  it('Z3 TR read 124 approved the six rows: the record is what ships; the ledger is empty, the exception gone', () => {
    const r = json<{ kaynak: string; satirlar: Array<{ id: string; hukum: string; en: string; tr: string; sha256: string }> }>('karne/web/w-zar-481/okuma.json')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-124-SERVER-WEB-481-ZAR-2026-10-26\.md/)
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(ROWS_481).sort())
    const sha12 = (v: string) => createHash('sha256').update(v, 'utf8').digest('hex').slice(0, 12)
    for (const x of r.satirlar) {
      expect(x.hukum, x.id).toBe('ONAY')
      expect(value('en', x.id), x.id).toBe(x.en)
      expect(value('tr', x.id), x.id).toBe(x.tr)
      expect(sha12(value('tr', x.id) ?? ''), x.id).toBe(x.sha256)
      const [ns, k] = x.id.split(':') as [string, string]
      expect(listedOrRead(ns, k), x.id).toBe(true)
    }
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
    expect(readFileSync(join(ROOT, 'tests/helpers/tr-onay.ts'), 'utf8')).not.toMatch(/BLOK_481_ROWS|ledgerBut481/)
  })
})
