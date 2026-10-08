import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// W-tr-ayna-2 (2026-10-08): the info mirror (`scripts/info-tr-al.ts`) now reads Server `sk-tr-kusan-yaldiz`
// (= `sk-birlesim-5` + KARAR 59 b kuşan). The Turkish info text the web shows says each role the way the TR screen
// does. The sheets are the Server's; this guard reads the mirrored copy, so a mirror from an older Server goes red.
//   (a) KARAR 59 a: battery is "batarya"; "pil" (any suffix: pili, pillerini, Pil'i) is 0 in Turkish info.
//   (b) KARAR 59 h: launch is "lansman", its verb "piyasaya sür-"; "torba", "çıkış kuralları", "token çıkar-",
//       "çıkardığı token", "kimse token çıkarma-" are 0.
//   (c) KARAR 59 b: equip is "kuşan · KUŞANILI"; "tak / takılı / taktığın / giy / giydiğin" in the equip sense are 0.
//       Not equip, left alone: "takıl-" stuck, "takma ad" nickname, "takas", "takip", "takım", "takvim"; "altını
//       giymez" (gold finish) and "taç giyer" (crown) do not match.
//   (d) KARAR 57 K1/K3 + 73 b′: the four LFK sheets (`lfa.page|drops|items|board`) name the page LFK in both languages;
//       "Laser Focus Again" and "LFA" are 0 there, except the one sentence that names CH's game as a separate game.
//   (e) Anchors: the decision words stand where they belong.
// Every Turkish text is lowered with `toLocaleLowerCase('tr')` before matching: JS `/i` does not fold the Turkish
// I/ı and İ/i pairs ("ÇIKAR", "SERMAYE", "TAKILI" escaped once), so no rule here relies on the `i` flag.

const ROOT = resolve(import.meta.dirname, '..')
type Catalog = Record<string, string>
const read = (lang: string): Catalog => JSON.parse(readFileSync(resolve(ROOT, 'src/i18n', lang, 'info.json'), 'utf8'))
const EN = read('en')
const TR = read('tr')
const trLower = (s: string) => s.toLocaleLowerCase('tr')

const L = 'a-zçğıöşüâîû'
const word = (forms: string) => new RegExp(`(^|[^${L}])(${forms})(?![${L}])`)
const PIL = word(`pil(?:['’]?(?:i|in|e|de|den|le|ler|leri|lerin|lerini|lerine|lerle|lerde|lerden|ini|ine|inde|inden))?`)
const LAUNCH_OLD = [/torba/, /çıkış\s+kural/, /token\S*\s+çıkar/, /çıkardığı\s+(sanal\s+)?token/, /kimse\s+(token\s+)?çıkarma/]
const EQUIP = word(
  [
    'tak',
    `takılı[${L}]*`,
    `taktığ[${L}]*`,
    'takt[ıi]',
    'takmak',
    `takar[${L}]*`,
    'takınca',
    'takıp',
    `takabil[${L}]*`,
    'takmadan',
    'takılmış',
    'takılmamış',
    'giy',
    `giydiğ[${L}]*`,
    'giydi',
    'giymelisin',
    `giyili[${L}]*`,
  ].join('|'),
)
const LFK_SHEETS = ['lfa.page.', 'lfa.drops.', 'lfa.items.', 'lfa.board.']
// The one sentence that names CH's own game (Server `tests/sk/lfk-ad.test.ts` ISTISNA, by name).
const CH_GAME = { en: 'CryptoHighway’s own Laser Focus Again is a separate game.', tr: "CryptoHighway'in kendi Laser Focus Again'i ayrı bir oyundur." }

function hits(test: (lower: string) => string | null): string[] {
  const out: string[] = []
  for (const [key, value] of Object.entries(TR)) {
    const why = test(trLower(value))
    if (why) out.push(`${key} [${why}]: ${value.slice(0, 100)}`)
  }
  return out
}

describe('W-tr-ayna-2: the mirrored Turkish info says each role as the TR screen does', () => {
  it('(a) battery: "pil" is 0 in Turkish info (KARAR 59 a)', () => {
    expect(hits((s) => (PIL.test(s) ? 'pil' : null))).toEqual([])
  })

  it('(b) launch: the old words are 0 in Turkish info (KARAR 59 h)', () => {
    expect(hits((s) => LAUNCH_OLD.find((r) => r.test(s))?.source ?? null)).toEqual([])
  })

  it('(c) equip: "tak-/takılı/giy-" in the equip sense are 0 in Turkish info (KARAR 59 b)', () => {
    expect(hits((s) => EQUIP.exec(s)?.[2] ?? null)).toEqual([])
  })

  it('(d) the four LFK sheets name the page LFK in EN and TR; "Laser Focus Again"/"LFA" only in the CH sentence', () => {
    const bad: string[] = []
    for (const [lang, cat] of [['en', EN], ['tr', TR]] as const) {
      for (const [key, value] of Object.entries(cat)) {
        if (!LFK_SHEETS.some((p) => key.startsWith(p))) continue
        const rest = value.split(CH_GAME[lang]).join('')
        if (/laser focus again|(^|[^a-z])lfa([^a-z]|$)/.test(trLower(rest))) bad.push(`${lang} ${key}: ${value.slice(0, 100)}`)
      }
    }
    expect(bad).toEqual([])
    expect([EN['lfa.page.title'], EN['lfa.items.title'], EN['lfa.board.title']]).toEqual(['LFK', 'LFK items', 'LFK board'])
    expect([TR['lfa.page.title'], TR['lfa.items.title'], TR['lfa.board.title']]).toEqual(['LFK', 'LFK eşyaları', 'LFK tablosu'])
    expect([EN['lfa.page.connects.here'].includes(CH_GAME.en), TR['lfa.page.connects.here'].includes(CH_GAME.tr)]).toEqual([true, true])
  })

  it('(e) anchors: the decision words stand where they belong', () => {
    expect(TR['terminal.battery.title']).toBe('Batarya · AI Token Credit')
    expect(TR['overlay.achievement.how.1'].startsWith('Kuşandığın doktrinin')).toBe(true)
    expect(Object.values(TR).some((v) => v.includes('lansman çantası'))).toBe(true)
  })

  it('vacuum: the Turkish info catalog is the full mirror', () => {
    expect(Object.keys(TR).length).toBeGreaterThanOrEqual(1800)
    expect(Object.keys(TR).length).toBe(Object.keys(EN).length)
  })
})
