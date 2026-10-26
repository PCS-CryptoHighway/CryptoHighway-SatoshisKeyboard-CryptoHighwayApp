// Web Blok 475 (orkestra local_0aa15dd8): TR read 118 (DENETIM-TR-ONAY-118-IOS-469-LFK-2026-10-24 §B + §E) on the web
// lines with no iOS / RN twin. dice (the object) → «zar» · roll (the number, the event) → «atış»; EN names Quantum
// Reforge, not the bare forge (KARAR 57 f, 121 b). Web Blok 471 wrote the twinned rows; these are the rest.
//   Z1 the seven rows, byte for byte (EN + TR)
//   Z2 m4 EN has no bare «forge»
//   Z3 the roll rows say «atış», none «zar»; the dice rows still say «zar»
//   Z4 the four new TR rows wait in the unapproved ledger (BLOK_475_ROWS) for the independent read
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLOK_475_ROWS } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)[k]
}

const ROWS: Record<string, { en: string; tr: string }> = {
  'm4:code.FORGE_NOT_OPEN': {
    en: "this needs Quantum Reforge's verifiable dice",
    tr: "bunun için Quantum Reforge'un doğrulanabilir zarı gerekir",
  },
  'm4:mf.dropsPending': {
    en: 'Cosmetic drops recorded: {{n}}. They reach your inventory when the Quantum Reforge opens.',
    tr: 'Kaydedilen kozmetik düşüşler: {{n}}. Quantum Reforge açılınca envanterine ulaşırlar.',
  },
  'm4:items.log.checked': {
    en: 'Revealed rolls recomputed in this browser: {{valid}}/{{checked}} valid',
    tr: 'Açıklanan atışlar bu tarayıcıda yeniden hesaplandı: {{valid}}/{{checked}} geçerli',
  },
  'packs:recent.meta': { en: 'roll {{roll}} · nonce {{nonce}}', tr: 'atış {{roll}} · nonce {{nonce}}' },
  'packs:recent.meta.soldBack': {
    en: 'roll {{roll}} · nonce {{nonce}} · sold back',
    tr: 'atış {{roll}} · nonce {{nonce}} · geri satıldı',
  },
  'liveForge:dice.untilReveal': { en: 'Rolls until the seed is revealed', tr: 'Tohum açıklanana dek kalan atış' },
}
const ROLL = ['m4:items.log.checked', 'packs:recent.meta', 'packs:recent.meta.soldBack', 'liveForge:dice.untilReveal']
const DICE = ['m4:code.FORGE_NOT_OPEN', 'lfk:detail.dice', 'forge:fairness.title']
// «zar» as a word stem, not «zarar» (loss)
const ZAR = /(?<!\p{L})zar(?!ar)/iu

describe('Z · Web Blok 475: roll is «atış», EN says Quantum Reforge', () => {
  it('Z1 the rows, byte for byte (EN + TR)', () => {
    for (const [id, v] of Object.entries(ROWS)) {
      expect(value('en', id), `en ${id}`).toBe(v.en)
      expect(value('tr', id), `tr ${id}`).toBe(v.tr)
    }
  })
  it('Z2 m4 EN has no bare «forge»', () => {
    const m4 = json<Record<string, string>>('src/i18n/en/m4.json')
    const bare = Object.entries(m4).filter(([, v]) => /(?<![A-Za-z])forge(?![A-Za-z])/i.test(v.replace(/Quantum Reforge|QUANTUM REFORGE/g, '')))
    expect(bare.map(([k]) => k)).toEqual([])
  })
  it('Z3 the roll rows say «atış», none «zar»; the dice rows still say «zar»', () => {
    for (const id of ROLL) {
      // JS case folding maps I to i, not ı: both cases spelled out
      expect(value('tr', id), id).toMatch(/atış|Atış|ATIŞ/u)
      expect(value('tr', id), id).not.toMatch(ZAR)
    }
    for (const id of DICE) expect(value('tr', id), id).toMatch(ZAR)
  })
  it('Z4 the new TR rows wait in the unapproved ledger', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    expect([...BLOK_475_ROWS].sort()).toEqual([...ROLL].sort())
    for (const id of BLOK_475_ROWS) {
      const [ns, k] = id.split(':') as [string, string]
      expect(ledger[ns] ?? [], id).toContain(k)
    }
  })
})
